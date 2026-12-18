import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  DoorOpen,
  FlaskConical,
  Monitor,
  Orbit,
  ShieldCheck,
  Sparkles,
  Syringe,
  TestTube2,
} from 'lucide-react';
import type { SaveState } from '../types/game';
import {
  playBiometricSync,
  playLabError,
  playLabInteract,
  playLabSuccess,
  playMonitorSwallow,
  playUiClick,
} from '../utils/audio';
import {
  afterDraw,
  buildKaelFirstPersonRig,
  buildLiftUmbraCube3D,
  detectSoftwareWebGL,
  drawMainframeScreen,
  MemoryChromaticShader,
  type LabStationId,
} from '../utils/kaelLab3d';
import { buildSpaceshipLabEnvironment } from '../utils/kaelLabEnvironment';

interface KaelLabScreenProps {
  save: SaveState;
  onComplete: () => void;
  onSkipToMenu?: () => void;
}

type LabStage =
  | 'need_blood'
  | 'has_tube'
  | 'need_suit'
  | 'eva_meteorites'
  | 'return_to_lab'
  | 'has_flask'
  | 'swallowing'
  | 'lift_cinematic';

type MeteorKey = 'meteor1' | 'meteor2' | 'meteor3';

const CHAMFER_STYLE = {
  clipPath:
    'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px))',
};

const STATION_LABELS: Record<LabStationId, string> = {
  knife: 'Mesa Quirúrgica · Cuchillo',
  flask: 'Mesa del Frasco Reactivo',
  suit: 'Casillero · Traje Espacial EVA',
  airlock: 'Esclusa al Exterior',
  meteor1: 'Resto de Meteorito',
  meteor2: 'Resto de Meteorito',
  meteor3: 'Resto de Meteorito',
  monitor: 'Monitor Bio-Neural',
};

export function KaelLabScreen({
  save,
  onComplete,
  onSkipToMenu,
}: KaelLabScreenProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  const [stage, setStage] = useState<LabStage>('need_blood');
  const stageRef = useRef<LabStage>('need_blood');
  stageRef.current = stage;

  const [wearingSuit, setWearingSuit] = useState(false);
  const wearingSuitRef = useRef(false);
  wearingSuitRef.current = wearingSuit;

  const [collectedMeteors, setCollectedMeteors] = useState<MeteorKey[]>([]);
  const collectedMeteorsRef = useRef<MeteorKey[]>([]);
  collectedMeteorsRef.current = collectedMeteors;

  const [isOutsideShip, setIsOutsideShip] = useState(false);
  const [nearStation, setNearStation] = useState<LabStationId | null>(null);
  const [aimedStation, setAimedStation] = useState<LabStationId | null>(null);
  const [minigameOpen, setMinigameOpen] = useState(false);
  const [pouringOverlay, setPouringOverlay] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isSoftwareRenderer, setIsSoftwareRenderer] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [zoomWhiteout, setZoomWhiteout] = useState(0);
  const [missionMinimized, setMissionMinimized] = useState(false);

  // Blood extraction knife minigame state
  const [pressure, setPressure] = useState(14);
  const [bloodFill, setBloodFill] = useState(0);
  const [cutFailedMsg, setCutFailedMsg] = useState<string | null>(null);
  const holdingCutRef = useRef(false);
  const pressureRef = useRef(14);
  const bloodFillRef = useRef(0);
  const cutCooldownRef = useRef(0);

  // First-person player state
  const playerRef = useRef({
    x: 0.0,
    z: 2.25,
    yaw: 0.0,
    pitch: -0.05,
    walkCycle: 0,
    bobSpeed: 0,
  });
  const joystickVecRef = useRef({ x: 0, y: 0 });
  const joystickBaseRef = useRef<HTMLDivElement>(null);
  const joystickPtrIdRef = useRef<number | null>(null);
  const [joystickKnob, setJoystickKnob] = useState({ x: 0, y: 0, active: false });
  const autoWalkTargetRef = useRef<{ x: number; z: number; station: LabStationId } | null>(null);

  const minigameOpenRef = useRef(false);
  minigameOpenRef.current = minigameOpen;
  const pouringOverlayRef = useRef<string | null>(null);
  pouringOverlayRef.current = pouringOverlay;

  const swallowTimerRef = useRef(0);
  const cinematicTimerRef = useRef(0);
  const completedRef = useRef(false);
  const noticeTimerRef = useRef<number | null>(null);

  const triggerNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setStatusNotice((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  // Interact with nearby or tapped 3D station
  const interactWithStation = useCallback(
    (stationOverride?: LabStationId) => {
      const target = stationOverride ?? nearStation ?? aimedStation;
      const curStage = stageRef.current;
      if (!target || curStage === 'swallowing' || curStage === 'lift_cinematic') return;

      if (target === 'knife') {
        if (curStage !== 'need_blood') {
          triggerNotice('Ya recolectaste la muestra de sangre.');
          return;
        }
        playLabInteract();
        pressureRef.current = 14;
        bloodFillRef.current = 0;
        holdingCutRef.current = false;
        setPressure(14);
        setBloodFill(0);
        setCutFailedMsg(null);
        setMinigameOpen(true);
      } else if (target === 'flask') {
        if (curStage === 'need_blood') {
          triggerNotice('Primero extrae tu sangre en la mesa quirúrgica.');
          return;
        }
        if (curStage === 'has_tube') {
          playLabInteract();
          setPouringOverlay('Vertiendo sangre en el frasco...');
          window.setTimeout(() => {
            playLabSuccess();
            setPouringOverlay(null);
            setStage('need_suit');
            triggerNotice('Falta mineral cósmico: ponte el traje EVA en el casillero.');
          }, 1100);
          return;
        }
        if (curStage === 'need_suit' || curStage === 'eva_meteorites') {
          triggerNotice('Trae 3 restos de meteoritos del espacio exterior.');
          return;
        }
        if (curStage === 'return_to_lab') {
          playLabInteract();
          setPouringOverlay('Fusionando sangre y restos de meteorito...');
          window.setTimeout(() => {
            playLabSuccess();
            setPouringOverlay(null);
            setStage('has_flask');
            triggerNotice('¡Frasco bio-cósmico listo! Insértalo en el monitor.');
          }, 1250);
          return;
        }
        triggerNotice('El frasco ya está listo para el monitor.');
      } else if (target === 'suit') {
        if (curStage === 'need_blood' || curStage === 'has_tube') {
          triggerNotice('Completa primero la muestra de sangre en el frasco.');
          return;
        }
        if (!wearingSuitRef.current) {
          playBiometricSync();
          setWearingSuit(true);
          if (curStage === 'need_suit') {
            setStage('eva_meteorites');
            triggerNotice('Traje EVA equipado. Sal por la esclusa al espacio exterior.');
          } else {
            triggerNotice('Traje EVA presurizado.');
          }
        } else {
          triggerNotice('Ya llevas puesto el traje espacial EVA.');
        }
      } else if (target === 'airlock') {
        if (!wearingSuitRef.current) {
          triggerNotice('Ponte el traje espacial EVA antes de salir al espacio.');
          return;
        }
        playLabInteract();
        const p = playerRef.current;
        if (p.z < 4.55) {
          // Move outside onto exterior ship catwalk
          p.x = 0;
          p.z = 5.55;
          p.yaw = Math.PI;
          p.pitch = -0.05;
          triggerNotice('Exterior espacial: busca los 3 meteoritos brillantes.');
        } else {
          // Move back inside spaceship lab
          p.x = 0;
          p.z = 3.55;
          p.yaw = 0;
          p.pitch = -0.04;
          triggerNotice(
            collectedMeteorsRef.current.length >= 3
              ? 'De vuelta en la nave: ve a la mesa del frasco.'
              : 'De vuelta dentro del laboratorio.',
          );
        }
      } else if (target === 'meteor1' || target === 'meteor2' || target === 'meteor3') {
        if (!wearingSuitRef.current) {
          triggerNotice('Necesitas el traje espacial para recoger meteoritos.');
          return;
        }
        if (collectedMeteorsRef.current.includes(target)) return;
        playLabSuccess();
        const nextList = [...collectedMeteorsRef.current, target];
        setCollectedMeteors(nextList);
        if (nextList.length >= 3) {
          setStage('return_to_lab');
          triggerNotice('¡3/3 meteoritos recogidos! Regresa a la nave.');
        } else {
          triggerNotice(`Resto de meteorito recogido (${nextList.length}/3).`);
        }
      } else if (target === 'monitor') {
        if (curStage === 'need_blood') {
          triggerNotice('Extrae tu sangre en la mesa quirúrgica.');
          return;
        }
        if (curStage === 'has_tube') {
          triggerNotice('Vierte primero la sangre en el frasco.');
          return;
        }
        if (curStage === 'need_suit' || curStage === 'eva_meteorites' || curStage === 'return_to_lab') {
          triggerNotice('Necesitas fusionar los 3 restos de meteoritos con el frasco.');
          return;
        }
        if (curStage === 'has_flask') {
          playMonitorSwallow();
          swallowTimerRef.current = 0;
          setStage('swallowing');
        }
      }
    },
    [aimedStation, nearStation, triggerNotice],
  );

  const interactRef = useRef(interactWithStation);
  interactRef.current = interactWithStation;

  // Knife Blood Extraction Minigame loop
  useEffect(() => {
    if (!minigameOpen) return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (cutCooldownRef.current > 0) {
        cutCooldownRef.current = Math.max(0, cutCooldownRef.current - dt);
        setPressure(pressureRef.current);
        setBloodFill(bloodFillRef.current);
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (holdingCutRef.current) {
        const wobble = Math.sin(now * 0.011) * 14;
        pressureRef.current += (54 + wobble) * dt;
      } else {
        pressureRef.current -= 42 * dt;
      }
      pressureRef.current = Math.max(5, Math.min(100, pressureRef.current));

      if (pressureRef.current >= 30 && pressureRef.current <= 78) {
        bloodFillRef.current = Math.min(100, bloodFillRef.current + 36 * dt);
      } else if (pressureRef.current > 82) {
        holdingCutRef.current = false;
        playLabError();
        bloodFillRef.current = 0;
        pressureRef.current = 14;
        cutCooldownRef.current = 1.05;
        setCutFailedMsg('¡Te pasaste! Corte demasiado profundo. Vuelve a intentarlo con cuidado.');
      }

      setPressure(pressureRef.current);
      setBloodFill(bloodFillRef.current);

      if (bloodFillRef.current >= 100) {
        holdingCutRef.current = false;
        playLabSuccess();
        setMinigameOpen(false);
        setStage('has_tube');
        triggerNotice('Obtuviste: Tubo de ensayo con sangre.');
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [minigameOpen, triggerNotice]);

  // Main Three.js 3D First-Person Laboratory + Exterior EVA Space Loop
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const softwareGl = detectSoftwareWebGL();
    setIsSoftwareRenderer(softwareGl);

    let width = mount.clientWidth || window.innerWidth;
    let height = mount.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !softwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x02060f);
    scene.fog = new THREE.FogExp2(0x030a18, 0.024);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(66, width / Math.max(1, height), 0.08, 130);
    camera.rotation.order = 'YXZ';

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const env = buildSpaceshipLabEnvironment(scene, maxAnisotropy, softwareGl);

    // 1st-Person Kael Viewmodel attached to camera
    const kaelRig = buildKaelFirstPersonRig();
    camera.add(kaelRig.root);
    scene.add(camera);

    // Lift Umbra 3D Cube (hidden until final monitor cinematic)
    const liftUmbra3D = buildLiftUmbraCube3D(save.characterColor);
    liftUmbra3D.position.copy(env.monitorFrontAnchorPos);
    liftUmbra3D.position.y = 0.72;
    liftUmbra3D.lookAt(
      env.monitorFocalWorldPos.x,
      0.72,
      env.monitorFocalWorldPos.z,
    );
    liftUmbra3D.visible = false;
    scene.add(liftUmbra3D);

    let composer: EffectComposer | null = null;
    let chromaPass: ShaderPass | null = null;

    if (!softwareGl) {
      composer = new EffectComposer(renderer);
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      composer.setSize(width, height);
      const renderPass = new RenderPass(scene, camera);
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.34,
        0.55,
        0.78,
      );
      chromaPass = new ShaderPass(MemoryChromaticShader);
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(chromaPass);
    }

    const raycaster = new THREE.Raycaster();
    const ndcPointer = new THREE.Vector2();
    let isDragging = false;
    let dragDist = 0;
    let lastPtrX = 0;
    let lastPtrY = 0;

    const findStationId = (obj: THREE.Object3D | null): LabStationId | null => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (cur.userData && cur.userData.stationId) {
          return cur.userData.stationId as LabStationId;
        }
        cur = cur.parent;
      }
      return null;
    };

    const dom = renderer.domElement;
    dom.style.touchAction = 'none';

    const onPointerDown = (e: PointerEvent) => {
      if (
        minigameOpenRef.current ||
        pouringOverlayRef.current ||
        stageRef.current === 'swallowing' ||
        stageRef.current === 'lift_cinematic'
      ) {
        return;
      }
      isDragging = true;
      dragDist = 0;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      dragDist += Math.hypot(dx, dy);

      const p = playerRef.current;
      p.yaw -= dx * 0.0046;
      p.pitch = Math.max(-0.68, Math.min(0.75, p.pitch - dy * 0.0038));
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;

      if (dragDist < 8 && stageRef.current !== 'swallowing' && stageRef.current !== 'lift_cinematic') {
        const rect = dom.getBoundingClientRect();
        ndcPointer.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        ndcPointer.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
        raycaster.setFromCamera(ndcPointer, camera);
        const hits = raycaster.intersectObjects(scene.children, true);
        let hitStation: LabStationId | null = null;
        for (const h of hits) {
          const sid = findStationId(h.object);
          if (sid) {
            if (
              (sid === 'meteor1' || sid === 'meteor2' || sid === 'meteor3') &&
              collectedMeteorsRef.current.includes(sid)
            ) {
              continue;
            }
            hitStation = sid;
            break;
          }
        }
        if (hitStation) {
          const st = env.stations[hitStation];
          const p = playerRef.current;
          const dist = Math.hypot(p.x - st.pos.x, p.z - st.pos.z);
          if (dist <= st.interactRadius + 0.4) {
            interactRef.current(hitStation);
          } else {
            // Walk smoothly toward tapped 3D station / meteorite (unless blocked across closed airlock)
            const curIsOut = p.z > 4.65;
            const targetIsOut = st.pos.z > 4.65;
            if (curIsOut !== targetIsOut && !wearingSuitRef.current) {
              triggerNotice('Ponte el traje espacial EVA primero.');
              return;
            }
            const approachDir = new THREE.Vector2(p.x - st.pos.x, p.z - st.pos.z).normalize();
            autoWalkTargetRef.current = {
              x: st.pos.x + approachDir.x * 1.4,
              z: st.pos.z + approachDir.y * 1.4,
              station: hitStation,
            };
            triggerNotice(`Yendo a ${STATION_LABELS[hitStation]}...`);
          }
        }
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    dom.addEventListener('webglcontextlost', onContextLost);
    dom.addEventListener('webglcontextrestored', onContextRestored);

    const onResize = () => {
      width = mount.clientWidth || window.innerWidth;
      height = mount.clientHeight || window.innerHeight;
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      composer?.setSize(width, height);
    };
    window.addEventListener('resize', onResize);

    let disposed = false;
    let rafId = 0;
    let elapsed = 0;
    let last = performance.now();
    let lastScreenRedraw = 0;
    let lastNearSent: LabStationId | null = null;
    let lastAimSent: LabStationId | null = null;
    let lastOutsideSent = false;

    const stationColliders = [
      { x: env.stations.knife.pos.x, z: env.stations.knife.pos.z, r: 0.92 },
      { x: env.stations.flask.pos.x, z: env.stations.flask.pos.z, r: 0.95 },
      { x: env.stations.monitor.pos.x, z: env.stations.monitor.pos.z, r: 1.15 },
      { x: env.stations.suit.pos.x, z: env.stations.suit.pos.z, r: 0.85 },
    ];

    const cinematicStartCamPos = new THREE.Vector3();
    let cinematicCaptured = false;

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      elapsed += dt;

      const curStage = stageRef.current;
      const hasSuit = wearingSuitRef.current;
      const colMeteors = collectedMeteorsRef.current;

      // 1. Ambient world animations
      env.planetGroup.rotation.y += dt * 0.03;
      env.starsInstanced.rotation.y = Math.sin(elapsed * 0.02) * 0.025;
      env.shuttleProbe.position.x = ((elapsed * 1.15 + 14) % 30) - 15;
      env.shuttleProbe.position.y = 2.6 + Math.sin(elapsed * 0.7) * 0.35;

      env.dnaHelixGroups.forEach((h, i) => {
        h.rotation.y = elapsed * (i === 0 ? 1.1 : -1.1);
      });
      env.serverLedMeshes.forEach((led) => {
        const phase = Number(led.userData.phase || 0);
        led.visible = Math.sin(elapsed * 4.2 + phase) > -0.15;
      });

      // Animate floating outer-space meteorites & hide collected ones
      (['meteor1', 'meteor2', 'meteor3'] as MeteorKey[]).forEach((mk, idx) => {
        const collected = colMeteors.includes(mk);
        const mg = env.meteorGroups[mk];
        const st = env.stations[mk];
        mg.visible = !collected;
        st.ring.visible = !collected && hasSuit;
        st.beacon.intensity = !collected && hasSuit ? 2.2 : 0;
        if (!collected) {
          mg.rotation.y = elapsed * (0.9 + idx * 0.25);
          mg.position.y = Math.sin(elapsed * 2.1 + idx * 1.7) * 0.14;
        }
      });

      // Suit locker & sliding airlock blast door state
      env.suitDummyGroup.visible = !hasSuit;
      kaelRig.setSuitMode(hasSuit);

      const airlockOpen = hasSuit;
      const targetDoorX = airlockOpen ? 1.55 : 0.59;
      env.airlockDoorL.position.x = THREE.MathUtils.lerp(env.airlockDoorL.position.x, -targetDoorX, dt * 4);
      env.airlockDoorR.position.x = THREE.MathUtils.lerp(env.airlockDoorR.position.x, targetDoorX, dt * 4);
      env.airlockLight.color.setHex(airlockOpen ? 0x22d3ee : 0xf97316);

      // Held 3D items
      kaelRig.heldTube.visible = curStage === 'has_tube';
      kaelRig.heldFlask.visible = curStage === 'has_flask';
      kaelRig.heldMeteor.visible =
        colMeteors.length > 0 && curStage !== 'has_flask' && curStage !== 'swallowing';
      env.tableFlaskLiquid.visible = curStage === 'has_flask' || curStage === 'swallowing';
      env.tableFlaskRing.emissive.setHex(
        curStage === 'has_tube' || curStage === 'return_to_lab' ? 0xf97316 : 0x0ea5e9,
      );

      // Monitor Live CanvasTexture
      if (elapsed - lastScreenRedraw > 0.04) {
        lastScreenRedraw = elapsed;
        const mode =
          curStage === 'lift_cinematic'
            ? 'lift_cinematic'
            : curStage === 'swallowing'
              ? 'swallowing'
              : curStage === 'has_flask'
                ? 'has_flask'
                : 'idle';
        drawMainframeScreen(
          env.monitorScreenCtx,
          env.monitorScreenCanvas.width,
          env.monitorScreenCanvas.height,
          mode,
          elapsed,
          save.characterColor,
        );
        env.monitorScreenTexture.needsUpdate = true;
      }

      // 2. First-Person Movement & Cinematics
      const p = playerRef.current;

      if (curStage === 'swallowing') {
        swallowTimerRef.current += dt;
        const st = swallowTimerRef.current;

        const lookAtPos = new THREE.Vector3(
          env.stations.monitor.pos.x,
          1.12,
          env.stations.monitor.pos.z,
        );
        const standPos = new THREE.Vector3(
          env.monitorFrontAnchorPos.x,
          1.56,
          env.monitorFrontAnchorPos.z + 0.35,
        );
        camera.position.lerp(standPos, Math.min(1, dt * 4.5));
        camera.lookAt(lookAtPos);
        kaelRig.root.visible = true;
        kaelRig.rightArm.position.y = THREE.MathUtils.lerp(kaelRig.rightArm.position.y, -0.35, dt * 4);

        const jawOpen = Math.sin(Math.min(1, st / 1.55) * Math.PI) * 0.12;
        env.monitorJawTop.position.y = 0.94 + jawOpen;
        env.monitorJawBottom.position.y = 0.78 - jawOpen;

        const pull = Math.min(1, st / 1.45);
        env.swallowFlask.visible = pull < 0.96;
        env.swallowFlask.position.z = THREE.MathUtils.lerp(0.88, 0.30, pull);
        env.swallowFlask.position.y = 0.86 + Math.sin(pull * Math.PI) * 0.05;
        env.swallowFlask.scale.setScalar(Math.max(0.15, 1 - pull * 0.72));
        env.monitorGlowLight.color.setHex(0xf97316);
        env.monitorGlowLight.intensity = 2.6 + Math.sin(elapsed * 14) * 0.9;

        if (st >= 2.25) {
          env.swallowFlask.visible = false;
          env.monitorJawTop.position.y = 0.94;
          env.monitorJawBottom.position.y = 0.78;
          env.monitorGlowLight.color.setHex(0x38bdf8);
          env.monitorGlowLight.intensity = 2.4;
          cinematicTimerRef.current = 0;
          cinematicCaptured = false;
          setStage('lift_cinematic');
        }
      } else if (curStage === 'lift_cinematic') {
        kaelRig.root.visible = false;
        liftUmbra3D.visible = true;
        liftUmbra3D.position.y = 0.72 + Math.sin(elapsed * 2.1) * 0.03;

        if (!cinematicCaptured) {
          cinematicStartCamPos.copy(camera.position);
          cinematicCaptured = true;
        }

        cinematicTimerRef.current += dt;
        const ct = cinematicTimerRef.current;

        const dirToAnchor = new THREE.Vector3()
          .subVectors(env.monitorFrontAnchorPos, env.monitorFocalWorldPos)
          .normalize();
        const overShoulderPos = env.monitorFrontAnchorPos
          .clone()
          .addScaledVector(dirToAnchor, 1.55);
        overShoulderPos.y = 1.48;

        const screenEntryPos = env.monitorFocalWorldPos
          .clone()
          .addScaledVector(dirToAnchor, 0.24);
        screenEntryPos.y = env.monitorFocalWorldPos.y;

        if (ct < 1.35) {
          const t1 = Math.min(1, ct / 0.85);
          const e1 = 1 - Math.pow(1 - t1, 3);
          camera.position.lerpVectors(cinematicStartCamPos, overShoulderPos, e1);
          camera.lookAt(env.monitorFocalWorldPos);
        } else {
          const zProg = Math.max(0, Math.min(1, (ct - 1.35) / 2.85));
          const ez = zProg * zProg * (3 - 2 * zProg);
          camera.position.lerpVectors(overShoulderPos, screenEntryPos, ez);
          camera.lookAt(env.monitorFocalWorldPos);
          if (zProg > 0.76) {
            setZoomWhiteout(Math.min(1, (zProg - 0.76) / 0.24));
          }
        }

        if (ct >= 4.28 && !completedRef.current) {
          completedRef.current = true;
          onComplete();
          return;
        }
      } else {
        kaelRig.root.visible = true;
        liftUmbra3D.visible = false;

        const moveF = joystickVecRef.current.y;
        const moveR = joystickVecRef.current.x;

        let moving = false;
        const outside = p.z > 4.65;
        const walkSpeed = outside ? 2.75 : 3.15;
        const inputMag = Math.hypot(moveF, moveR);

        if (inputMag > 0.06 && !minigameOpenRef.current && !pouringOverlayRef.current) {
          const fwdX = -Math.sin(p.yaw);
          const fwdZ = -Math.cos(p.yaw);
          const rightX = Math.cos(p.yaw);
          const rightZ = -Math.sin(p.yaw);

          const vx = fwdX * moveF + rightX * moveR;
          const vz = fwdZ * moveF + rightZ * moveR;
          const len = Math.hypot(vx, vz) || 1;
          const speedScale = Math.min(1, inputMag);
          p.x += (vx / len) * walkSpeed * speedScale * dt;
          p.z += (vz / len) * walkSpeed * speedScale * dt;
          moving = true;
        } else if (autoWalkTargetRef.current && !minigameOpenRef.current && !pouringOverlayRef.current) {
          const aw = autoWalkTargetRef.current;
          const dx = aw.x - p.x;
          const dz = aw.z - p.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.28) {
            p.x += (dx / d) * (walkSpeed * 0.92) * dt;
            p.z += (dz / d) * (walkSpeed * 0.92) * dt;
            const targetYaw = Math.atan2(
              -(env.stations[aw.station].pos.x - p.x),
              -(env.stations[aw.station].pos.z - p.z),
            );
            let yawDiff = targetYaw - p.yaw;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            p.yaw += yawDiff * Math.min(1, dt * 4.5);
            moving = true;
          } else {
            const arrivedStation = aw.station;
            autoWalkTargetRef.current = null;
            interactRef.current(arrivedStation);
          }
        }

        // Room & Exterior EVA Catwalk Collision Boundaries
        if (!hasSuit) {
          p.x = Math.max(-4.85, Math.min(4.85, p.x));
          p.z = Math.max(-3.65, Math.min(4.05, p.z));
        } else if (p.z <= 4.15) {
          p.x = Math.max(-4.85, Math.min(4.85, p.x));
          p.z = Math.max(-3.65, p.z);
        } else if (p.z > 4.15 && p.z < 5.05) {
          // Inside Airlock doorway corridor (walkable right out into outer space!)
          p.x = Math.max(-0.88, Math.min(0.88, p.x));
        } else {
          // Exterior Spaceship Catwalk
          p.x = Math.max(-2.35, Math.min(2.35, p.x));
          p.z = Math.min(13.85, p.z);
        }

        for (const col of stationColliders) {
          const dx = p.x - col.x;
          const dz = p.z - col.z;
          const dist = Math.hypot(dx, dz);
          if (dist < col.r && dist > 0.001) {
            p.x = col.x + (dx / dist) * col.r;
            p.z = col.z + (dz / dist) * col.r;
          }
        }

        const nowOutside = p.z > 4.65;
        if (nowOutside !== lastOutsideSent) {
          lastOutsideSent = nowOutside;
          setIsOutsideShip(nowOutside);
        }

        if (moving) {
          p.walkCycle += dt * (nowOutside ? 6.8 : 9.5);
          p.bobSpeed = THREE.MathUtils.lerp(p.bobSpeed, 1, dt * 8);
        } else {
          p.bobSpeed = THREE.MathUtils.lerp(p.bobSpeed, 0, dt * 8);
        }

        const headBobY = Math.sin(p.walkCycle) * (nowOutside ? 0.025 : 0.042) * p.bobSpeed;
        camera.position.set(p.x, 1.62 + headBobY, p.z);
        camera.rotation.set(p.pitch, p.yaw, 0);

        const swayX = Math.cos(p.walkCycle * 0.5) * 0.015 * p.bobSpeed;
        const swayY = Math.abs(Math.sin(p.walkCycle * 0.5)) * 0.018 * p.bobSpeed + Math.sin(elapsed * 1.9) * 0.005;
        kaelRig.leftArm.position.set(-0.30 + swayX, -0.26 - swayY, -0.14);
        kaelRig.rightArm.position.set(0.30 + swayX, -0.25 - swayY, -0.14);

        // Proximity & Crosshair check across all 8 interactive stations
        let bestNear: LabStationId | null = null;
        let bestDist = Infinity;
        (Object.keys(env.stations) as LabStationId[]).forEach((sid) => {
          if (
            (sid === 'meteor1' || sid === 'meteor2' || sid === 'meteor3') &&
            colMeteors.includes(sid)
          ) {
            return;
          }
          const st = env.stations[sid];
          const d = Math.hypot(p.x - st.pos.x, p.z - st.pos.z);
          if (d <= st.interactRadius && d < bestDist) {
            bestDist = d;
            bestNear = sid;
          }
          const isHighlight = d <= st.interactRadius;
          const ringMat = st.ring.material as THREE.MeshBasicMaterial;
          ringMat.opacity = isHighlight ? 0.68 + Math.sin(elapsed * 5) * 0.2 : 0.25;
          st.ring.scale.setScalar(isHighlight ? 1.07 : 1.0);
        });

        if (bestNear !== lastNearSent) {
          lastNearSent = bestNear;
          setNearStation(bestNear);
        }

        ndcPointer.set(0, 0);
        raycaster.setFromCamera(ndcPointer, camera);
        const centerHits = raycaster.intersectObjects(scene.children, true);
        let centerStation: LabStationId | null = null;
        for (const h of centerHits) {
          if (h.distance > 3.4) break;
          const sid = findStationId(h.object);
          if (sid) {
            if (
              (sid === 'meteor1' || sid === 'meteor2' || sid === 'meteor3') &&
              colMeteors.includes(sid)
            ) {
              continue;
            }
            centerStation = sid;
            break;
          }
        }
        if (centerStation !== lastAimSent) {
          lastAimSent = centerStation;
          setAimedStation(centerStation);
        }
      }

      if (chromaPass) {
        chromaPass.uniforms.uTime.value = elapsed;
        composer!.render();
        rafId = requestAnimationFrame(tick);
      } else {
        renderer.render(scene, camera);
        afterDraw(renderer, () => {
          rafId = requestAnimationFrame(tick);
        });
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);

      composer?.dispose();
      env.monitorScreenTexture.dispose();
      envTex.dispose();
      roomEnv.dispose();
      pmrem.dispose();

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry?.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m?.dispose());
        }
      });

      renderer.dispose();
      if (dom.parentNode === mount) {
        mount.removeChild(dom);
      }
    };
  }, [onComplete, save.characterColor, triggerNotice]);

  const activeItemLabel =
    stage === 'need_blood'
      ? 'Ninguno'
      : stage === 'has_tube'
        ? 'Tubo de ensayo con sangre'
        : stage === 'need_suit'
          ? 'Frasco con muestra base'
          : stage === 'eva_meteorites'
            ? `Traje EVA · Meteoritos (${collectedMeteors.length}/3)`
            : stage === 'return_to_lab'
              ? '3/3 Restos de meteorito'
              : stage === 'has_flask'
                ? 'Frasco ADN + Meteorito'
                : 'Muestra absorbida';

  const activeTargetStation = nearStation ?? aimedStation;

  let primaryActionLabel: string | null = null;
  if (activeTargetStation === 'knife') primaryActionLabel = 'Extraer sangre';
  else if (activeTargetStation === 'flask') {
    primaryActionLabel =
      stage === 'return_to_lab' ? 'Sintetizar mezcla' : 'Verter en frasco';
  } else if (activeTargetStation === 'suit') primaryActionLabel = 'Ponerse traje EVA';
  else if (activeTargetStation === 'airlock') {
    primaryActionLabel = isOutsideShip ? 'Entrar a la nave' : 'Salir al espacio';
  } else if (
    activeTargetStation === 'meteor1' ||
    activeTargetStation === 'meteor2' ||
    activeTargetStation === 'meteor3'
  ) {
    primaryActionLabel = 'Recoger meteorito';
  } else if (activeTargetStation === 'monitor') {
    primaryActionLabel = 'Insertar en monitor';
  }

  const completedStepsCount =
    stage === 'need_blood'
      ? 0
      : stage === 'has_tube'
        ? 1
        : stage === 'need_suit'
          ? 2
          : stage === 'eva_meteorites'
            ? 3
            : stage === 'return_to_lab'
              ? 4
              : stage === 'has_flask'
                ? 5
                : 6;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#02050c] text-slate-100 select-none">
      {/* Dedicated Empty Three.js WebGL Mount */}
      <div ref={mountRef} className="h-full w-full touch-none" />

      {/* Fallback Memory Chromatic Fringe Overlay for Software WebGL */}
      {isSoftwareRenderer && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 mix-blend-screen"
          style={{
            background:
              'radial-gradient(circle at 46% 50%, transparent 56%, rgba(34, 211, 238, 0.16) 90%, rgba(6, 182, 212, 0.32) 100%), radial-gradient(circle at 54% 50%, transparent 56%, rgba(244, 63, 94, 0.16) 90%, rgba(225, 29, 72, 0.30) 100%)',
            boxShadow:
              'inset 8px 0 26px rgba(34, 211, 238, 0.25), inset -8px 0 26px rgba(244, 63, 94, 0.25)',
          }}
        />
      )}

      {/* Subtle First-Person Memory Scanline Film */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 opacity-[0.07]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(to bottom, transparent 0px, transparent 3px, rgba(0, 0, 0, 0.85) 3px, rgba(0, 0, 0, 0.85) 5px)',
        }}
      />

      {/* EVA Helmet Visor Rim when wearing space suit */}
      {wearingSuit && stage !== 'lift_cinematic' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 border-[6px] border-sky-400/20 shadow-[inset_0_0_45px_rgba(14,165,233,0.18)]"
        />
      )}

      {/* WebGL Context Lost Notice */}
      {contextLost && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/90 text-center">
          <div className="border border-sky-500/40 bg-[#050d1a] px-6 py-4 font-mono-tech text-xs uppercase tracking-[0.16em] text-sky-300">
            Restaurando visor 3D del laboratorio...
          </div>
        </div>
      )}

      {/* Final Monitor Zoom-In Entry Transition */}
      {zoomWhiteout > 0 && (
        <div
          aria-hidden="true"
          style={{ opacity: zoomWhiteout }}
          className="pointer-events-none absolute inset-0 z-40 bg-[#041426]"
        />
      )}

      {/* Lab First-Person HUD (hidden during Lift Umbra monitor cinematic) */}
      {stage !== 'lift_cinematic' && (
        <>
          {/* Center First-Person Reticle Crosshair */}
          {!minigameOpen && !pouringOverlay && stage !== 'swallowing' && (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center">
              <div
                className={`h-2.5 w-2.5 rounded-full border transition-transform ${
                  activeTargetStation
                    ? 'scale-150 border-orange-400 bg-orange-400/70'
                    : 'border-sky-300/65 bg-sky-200/35'
                }`}
              />
              {activeTargetStation && (
                <div className="mt-3 border border-sky-400/35 bg-[#040c1a]/90 px-2.5 py-0.5 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-sky-200">
                  {STATION_LABELS[activeTargetStation]}
                </div>
              )}
            </div>
          )}

          {/* Collapsible / Hideable Side Mission Tracker */}
          {missionMinimized ? (
            <button
              type="button"
              onClick={() => {
                playUiClick();
                setMissionMinimized(false);
              }}
              className="absolute top-4 left-4 z-20 flex items-center gap-2 border border-sky-400/35 bg-[#040b18]/92 px-3.5 py-2 text-left transition hover:border-orange-400/70"
            >
              <ClipboardList className="h-4 w-4 text-orange-400" />
              <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-slate-100">
                Misión ({completedStepsCount}/6)
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-sky-400" />
            </button>
          ) : (
            <aside className="absolute top-3 left-3 z-20 max-h-[54vh] w-[240px] overflow-y-auto border border-sky-400/30 bg-[#040b18]/92 p-2.5 sm:top-4 sm:left-4 sm:w-[285px] sm:p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono-tech text-[9.5px] uppercase tracking-[0.2em] text-orange-400">
                    {isOutsideShip ? 'Exterior · Espacio EVA' : 'Recuerdo · Kael'}
                  </div>
                  <h2 className="font-display mt-0.5 text-base font-semibold uppercase tracking-[0.06em] text-slate-50 sm:text-lg">
                    Misión actual
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playUiClick();
                    setMissionMinimized(true);
                  }}
                  aria-label="Ocultar tablero de misiones"
                  className="flex items-center gap-1 border border-slate-700/80 bg-[#071122] px-2 py-1 font-mono-tech text-[9px] uppercase tracking-[0.14em] text-slate-300 transition hover:border-sky-400 hover:text-white"
                >
                  <span>Ocultar</span>
                  <ChevronUp className="h-3 w-3" />
                </button>
              </div>
              <p className="mt-1 text-[11.5px] leading-relaxed text-slate-300">
                Extrae tu sangre, ponte el traje EVA para salir al espacio por meteoritos y sintetiza la muestra para el monitor.
              </p>

              <div className="my-2 h-px w-full bg-slate-800" />

              <ul className="space-y-1 text-[11.5px]">
                <li className="flex items-center gap-2">
                  <Check
                    className={`h-3.5 w-3.5 shrink-0 ${
                      completedStepsCount >= 1 ? 'text-emerald-400' : 'text-slate-600'
                    }`}
                  />
                  <span className={completedStepsCount >= 1 ? 'text-slate-400 line-through' : 'text-slate-100'}>
                    Extraer sangre con el cuchillo
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Check
                    className={`h-3.5 w-3.5 shrink-0 ${
                      completedStepsCount >= 2 ? 'text-emerald-400' : 'text-slate-600'
                    }`}
                  />
                  <span
                    className={
                      completedStepsCount >= 2
                        ? 'text-slate-400 line-through'
                        : stage === 'has_tube'
                          ? 'text-orange-300'
                          : 'text-slate-500'
                    }
                  >
                    Verter tubo en el frasco
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Check
                    className={`h-3.5 w-3.5 shrink-0 ${
                      completedStepsCount >= 3 ? 'text-emerald-400' : 'text-slate-600'
                    }`}
                  />
                  <span
                    className={
                      completedStepsCount >= 3
                        ? 'text-slate-400 line-through'
                        : stage === 'need_suit'
                          ? 'text-orange-300'
                          : 'text-slate-500'
                    }
                  >
                    Ponerse el traje espacial EVA
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Check
                    className={`h-3.5 w-3.5 shrink-0 ${
                      completedStepsCount >= 4 ? 'text-emerald-400' : 'text-slate-600'
                    }`}
                  />
                  <span
                    className={
                      completedStepsCount >= 4
                        ? 'text-slate-400 line-through'
                        : stage === 'eva_meteorites'
                          ? 'text-orange-300'
                          : 'text-slate-500'
                    }
                  >
                    Salir y recoger meteoritos ({collectedMeteors.length}/3)
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Check
                    className={`h-3.5 w-3.5 shrink-0 ${
                      completedStepsCount >= 5 ? 'text-emerald-400' : 'text-slate-600'
                    }`}
                  />
                  <span
                    className={
                      completedStepsCount >= 5
                        ? 'text-slate-400 line-through'
                        : stage === 'return_to_lab'
                          ? 'text-orange-300'
                          : 'text-slate-500'
                    }
                  >
                    Volver y sintetizar en frasco
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Check
                    className={`h-3.5 w-3.5 shrink-0 ${
                      completedStepsCount >= 6 ? 'text-emerald-400' : 'text-slate-600'
                    }`}
                  />
                  <span
                    className={
                      stage === 'has_flask' ? 'text-orange-300' : 'text-slate-500'
                    }
                  >
                    Insertar frasco en el monitor
                  </span>
                </li>
              </ul>

              <div className="mt-2.5 flex items-center gap-2 border-t border-slate-800/80 pt-2 text-xs">
                {stage === 'has_tube' ? (
                  <TestTube2 className="h-4 w-4 shrink-0 text-rose-400" />
                ) : stage === 'has_flask' ? (
                  <FlaskConical className="h-4 w-4 shrink-0 text-sky-400" />
                ) : stage === 'eva_meteorites' || stage === 'return_to_lab' ? (
                  <Orbit className="h-4 w-4 shrink-0 text-purple-400" />
                ) : (
                  <Syringe className="h-4 w-4 shrink-0 text-slate-500" />
                )}
                <span className="font-mono-tech text-[9.5px] uppercase tracking-[0.12em] text-slate-300">
                  {activeItemLabel}
                </span>
              </div>
            </aside>
          )}

          {/* Top-Right EVA Suit Status + Skip Button */}
          <div className="absolute top-4 right-4 z-20 flex flex-col items-end gap-2">
            {onSkipToMenu && (
              <button
                type="button"
                onClick={() => {
                  playUiClick();
                  onSkipToMenu();
                }}
                className="font-mono-tech border border-slate-700/75 bg-black/85 px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-slate-300 transition hover:border-orange-500 hover:text-white"
              >
                Saltar al menú
              </button>
            )}
            {wearingSuit && (
              <div className="flex items-center gap-1.5 border border-sky-400/40 bg-[#041022]/90 px-2.5 py-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-sky-300">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span>Traje EVA · O₂ OK</span>
              </div>
            )}
          </div>

          {/* Toast Status Notice */}
          {statusNotice && (
            <div className="pointer-events-none absolute top-4 left-1/2 z-30 -translate-x-1/2 border border-sky-400/50 bg-[#051020]/95 px-4 py-2 font-mono-tech text-[11px] uppercase tracking-[0.14em] text-sky-200">
              {statusNotice}
            </div>
          )}

          {/* Bottom Mobile Touch Virtual Analog Joystick + Tap Action */}
          <div className="pointer-events-none absolute inset-x-4 bottom-5 z-20 flex items-end justify-between gap-4 sm:inset-x-6 sm:bottom-6">
            <div className="pointer-events-auto flex items-end gap-3.5">
              <div
                ref={joystickBaseRef}
                role="slider"
                aria-label="Joystick de movimiento"
                aria-valuetext="Control táctil de movimiento"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  joystickPtrIdRef.current = e.pointerId;
                  autoWalkTargetRef.current = null;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const maxR = rect.width * 0.36;
                  const dx = e.clientX - (rect.left + rect.width / 2);
                  const dy = e.clientY - (rect.top + rect.height / 2);
                  const dist = Math.hypot(dx, dy);
                  const clamped = dist > maxR ? maxR / dist : 1;
                  const kx = dx * clamped;
                  const ky = dy * clamped;
                  joystickVecRef.current = { x: kx / maxR, y: -ky / maxR };
                  setJoystickKnob({ x: kx, y: ky, active: true });
                }}
                onPointerMove={(e) => {
                  if (joystickPtrIdRef.current !== e.pointerId) return;
                  e.stopPropagation();
                  const base = joystickBaseRef.current;
                  if (!base) return;
                  const rect = base.getBoundingClientRect();
                  const maxR = rect.width * 0.36;
                  const dx = e.clientX - (rect.left + rect.width / 2);
                  const dy = e.clientY - (rect.top + rect.height / 2);
                  const dist = Math.hypot(dx, dy);
                  const clamped = dist > maxR ? maxR / dist : 1;
                  const kx = dx * clamped;
                  const ky = dy * clamped;
                  joystickVecRef.current = { x: kx / maxR, y: -ky / maxR };
                  setJoystickKnob({ x: kx, y: ky, active: true });
                }}
                onPointerUp={(e) => {
                  if (joystickPtrIdRef.current !== e.pointerId) return;
                  joystickPtrIdRef.current = null;
                  joystickVecRef.current = { x: 0, y: 0 };
                  setJoystickKnob({ x: 0, y: 0, active: false });
                }}
                onPointerCancel={() => {
                  joystickPtrIdRef.current = null;
                  joystickVecRef.current = { x: 0, y: 0 };
                  setJoystickKnob({ x: 0, y: 0, active: false });
                }}
                className={`relative flex h-24 w-24 touch-none items-center justify-center rounded-full border-2 transition-colors sm:h-28 sm:w-28 ${
                  joystickKnob.active
                    ? 'border-orange-400/80 bg-[#07152a]/92'
                    : 'border-sky-400/35 bg-[#040c1a]/88'
                }`}
              >
                <div className="pointer-events-none absolute inset-x-4 h-px bg-sky-400/20" />
                <div className="pointer-events-none absolute inset-y-4 w-px bg-sky-400/20" />
                <div className="pointer-events-none absolute h-14 w-14 rounded-full border border-sky-400/20" />

                <div
                  style={{
                    transform: `translate(${joystickKnob.x}px, ${joystickKnob.y}px)`,
                  }}
                  className={`pointer-events-none flex h-11 w-11 items-center justify-center rounded-full border-2 transition-colors ${
                    joystickKnob.active
                      ? 'border-orange-200 bg-orange-500 shadow-[0_0_14px_rgba(249,115,22,0.55)]'
                      : 'border-sky-300/75 bg-[#0d2240]'
                  }`}
                >
                  <div className="h-2.5 w-2.5 rounded-full bg-white/80" />
                </div>
              </div>

              <span className="hidden pb-2 font-mono-tech text-[10px] uppercase tracking-[0.14em] text-slate-400 sm:inline">
                Desliza para mirar · Toca objetos o usa el joystick
              </span>
            </div>

            {primaryActionLabel && stage !== 'swallowing' && (
              <button
                type="button"
                onClick={() => interactWithStation()}
                style={CHAMFER_STYLE}
                className="pointer-events-auto flex items-center gap-2 bg-[#f97316] px-5 py-3.5 font-mono-tech text-[11px] font-medium uppercase tracking-[0.16em] text-[#070b12] transition hover:bg-[#fb923c] active:scale-[0.97]"
              >
                {activeTargetStation === 'monitor' ? (
                  <Monitor className="h-4 w-4" />
                ) : activeTargetStation === 'flask' ? (
                  <FlaskConical className="h-4 w-4" />
                ) : activeTargetStation === 'suit' ? (
                  <ShieldCheck className="h-4 w-4" />
                ) : activeTargetStation === 'airlock' ? (
                  <DoorOpen className="h-4 w-4" />
                ) : activeTargetStation?.startsWith('meteor') ? (
                  <Sparkles className="h-4 w-4" />
                ) : (
                  <Syringe className="h-4 w-4" />
                )}
                <span>{primaryActionLabel}</span>
              </button>
            )}
          </div>
        </>
      )}

      {/* MINIGAME OVERLAY: Touch-First Careful Blood Extraction with Knife */}
      {minigameOpen && (
        <div className="nx-anim-fade absolute inset-0 z-30 flex items-center justify-center bg-black/82 p-4">
          <div className="nx-anim-modal-in w-full max-w-md border border-rose-500/55 bg-[#070c16]/98 p-6 text-slate-100">
            <div className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-rose-400">
              Extracción manual
            </div>
            <h3 className="font-display mt-1 text-2xl font-semibold uppercase tracking-[0.05em]">
              Cuidado con el corte
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Mantén presionado el botón táctil para mantener la presión del cuchillo dentro de la{' '}
              <span className="font-medium text-emerald-400">zona segura</span>. Si llegas a la zona roja te pasarás y fallarás.
            </p>

            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px] uppercase tracking-[0.14em]">
                <span className="text-slate-400">Presión del cuchillo</span>
                <span
                  className={
                    pressure > 78
                      ? 'text-rose-400'
                      : pressure >= 30
                        ? 'text-emerald-400'
                        : 'text-slate-300'
                  }
                >
                  {Math.round(pressure)}%
                </span>
              </div>
              <div className="relative h-6 w-full overflow-hidden border border-slate-700 bg-[#030710]">
                <div
                  className="absolute inset-y-0 border-x border-emerald-400/60 bg-emerald-500/25"
                  style={{ left: '30%', width: '48%' }}
                />
                <div
                  className="absolute inset-y-0 right-0 border-l border-rose-500/70 bg-rose-600/35"
                  style={{ width: '18%' }}
                />
                <div
                  className={`absolute inset-y-0 w-1.5 transition-none ${
                    pressure > 78
                      ? 'bg-rose-400 shadow-[0_0_10px_#fb7185]'
                      : pressure >= 30
                        ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]'
                        : 'bg-slate-200'
                  }`}
                  style={{ left: `calc(${pressure}% - 3px)` }}
                />
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px] uppercase tracking-[0.14em]">
                <span className="text-slate-400">Tubo de ensayo</span>
                <span className="text-rose-400">{Math.round(bloodFill)}%</span>
              </div>
              <div className="h-3.5 w-full overflow-hidden border border-slate-700 bg-[#030710]">
                <div
                  className="h-full bg-gradient-to-r from-rose-700 to-rose-500 transition-[width] duration-75"
                  style={{ width: `${bloodFill}%` }}
                />
              </div>
            </div>

            {cutFailedMsg && (
              <div className="mt-3 flex items-center gap-2 border border-rose-500/50 bg-rose-950/55 px-3 py-2 text-xs text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{cutFailedMsg}</span>
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onPointerDown={() => {
                  holdingCutRef.current = true;
                  setCutFailedMsg(null);
                }}
                onPointerUp={() => {
                  holdingCutRef.current = false;
                }}
                onPointerLeave={() => {
                  holdingCutRef.current = false;
                }}
                onPointerCancel={() => {
                  holdingCutRef.current = false;
                }}
                style={CHAMFER_STYLE}
                className="w-full touch-none bg-rose-600 py-3.5 font-mono-tech text-xs font-medium uppercase tracking-[0.18em] text-white transition hover:bg-rose-500 active:scale-[0.985]"
              >
                Mantener presionado para cortar
              </button>

              <button
                type="button"
                onClick={() => {
                  holdingCutRef.current = false;
                  setMinigameOpen(false);
                }}
                className="w-full border border-slate-700 py-2 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-slate-300 hover:border-slate-500 hover:text-white"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POURING / SYNTHESIS OVERLAY */}
      {pouringOverlay && (
        <div className="nx-anim-fade pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/70">
          <div className="border border-sky-400/50 bg-[#050d1c]/98 px-6 py-5 text-center">
            <FlaskConical className="mx-auto h-9 w-9 animate-pulse text-rose-400" />
            <div className="font-mono-tech mt-2.5 text-xs uppercase tracking-[0.18em] text-sky-200">
              {pouringOverlay}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
