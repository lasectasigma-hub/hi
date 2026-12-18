import * as THREE from 'three';
import { deriveCubePalette } from '../data/gameData';

export type LabStationId =
  | 'knife'
  | 'flask'
  | 'suit'
  | 'airlock'
  | 'meteor1'
  | 'meteor2'
  | 'meteor3'
  | 'monitor';

export interface LabStationMeta {
  id: LabStationId;
  pos: THREE.Vector3;
  interactRadius: number;
  ring: THREE.Mesh;
  beacon: THREE.PointLight;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const lose = gl.getExtension('WEBGL_lose_context');
    lose?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return true;
  }
}

export function afterDraw(renderer: THREE.WebGLRenderer, cb: () => void): void {
  const gl = renderer.getContext();
  if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (sync) {
      gl.flush();
      const poll = () => {
        const res = gl.clientWaitSync(sync, 0, 0);
        if (res === gl.TIMEOUT_EXPIRED) {
          requestAnimationFrame(poll);
        } else {
          gl.deleteSync(sync);
          cb();
        }
      };
      requestAnimationFrame(poll);
      return;
    }
  }
  requestAnimationFrame(cb);
}

// Custom Memory Chromatic Aberration + Subtle Dream Vignette Shader
export const MemoryChromaticShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uStrength: { value: 0.0042 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uStrength;
    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      float pulse = 1.0 + 0.16 * sin(uTime * 1.4);
      vec2 dir = dist > 0.0001 ? normalize(centered) : vec2(0.0);

      float shift = uStrength * (0.38 + dist * 2.15) * pulse;
      vec2 offsetR = dir * shift + vec2(uStrength * 0.45, 0.0);
      vec2 offsetB = -dir * shift - vec2(uStrength * 0.45, 0.0);

      float r = texture2D(tDiffuse, clamp(vUv + offsetR, 0.001, 0.999)).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, clamp(vUv + offsetB, 0.001, 0.999)).b;
      vec3 col = vec3(r, g, b);

      float scan = sin(vUv.y * 540.0 + uTime * 3.0) * 0.022;
      col -= scan;

      float vig = smoothstep(0.95, 0.34, dist);
      col *= mix(0.68, 1.0, vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export function createDeckFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#09111e';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#182840';
  ctx.lineWidth = 4;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#122036';
  for (let gx = 16; gx < 512; gx += 32) {
    for (let gy = 16; gy < 512; gy += 32) {
      ctx.fillRect(gx - 3, gy - 1, 6, 2);
      ctx.fillRect(gx - 1, gy - 3, 2, 6);
    }
  }

  ctx.fillStyle = '#2c4466';
  for (let tx = 0; tx < 512; tx += 128) {
    for (let ty = 0; ty < 512; ty += 128) {
      ctx.fillRect(tx + 8, ty + 8, 5, 5);
      ctx.fillRect(tx + 115, ty + 8, 5, 5);
      ctx.fillRect(tx + 8, ty + 115, 5, 5);
      ctx.fillRect(tx + 115, ty + 115, 5, 5);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createHullWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#0a1424');
  grad.addColorStop(0.5, '#111e33');
  grad.addColorStop(1, '#08101d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#1e3350';
  ctx.lineWidth = 3;
  [96, 256, 416].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  });

  ctx.fillStyle = '#060c16';
  for (let vx = 32; vx < 480; vx += 64) {
    for (let s = 0; s < 5; s++) {
      ctx.fillRect(vx, 434 + s * 10, 36, 4);
    }
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 484, 512, 24);
  ctx.clip();
  ctx.fillStyle = '#0b1322';
  ctx.fillRect(0, 484, 512, 24);
  ctx.fillStyle = '#b45309';
  for (let sx = -32; sx < 544; sx += 32) {
    ctx.beginPath();
    ctx.moveTo(sx, 508);
    ctx.lineTo(sx + 16, 484);
    ctx.lineTo(sx + 26, 484);
    ctx.lineTo(sx + 10, 508);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPlanetTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#092440');
  g.addColorStop(0.32, '#0ea5e9');
  g.addColorStop(0.5, '#0369a1');
  g.addColorStop(0.75, '#0c4a6e');
  g.addColorStop(1, '#041326');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 26; i++) {
    const y = (i * 19 + 12) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(186, 230, 253, 0.22)' : 'rgba(12, 74, 110, 0.35)';
    ctx.fillRect(0, y, 512, 5 + (i % 7));
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTelemetryPanelTexture(
  maxAnisotropy: number,
  title: string,
  accent: string,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#030b17';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 248, 152);

  ctx.fillStyle = accent;
  ctx.font = 'bold 14px monospace';
  ctx.fillText(title, 16, 26);

  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.fillRect(16, 42 + i * 17, 224, 9);
    ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : accent;
    const w = 68 + ((i * 53) % 140);
    ctx.fillRect(16, 42 + i * 17, w, 9);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function drawMainframeScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: 'idle' | 'has_flask' | 'swallowing' | 'lift_cinematic',
  elapsed: number,
  charColorHex: string,
): void {
  const palette = deriveCubePalette(charColorHex);

  ctx.fillStyle = '#020914';
  ctx.fillRect(0, 0, w, h);

  if (mode === 'lift_cinematic') {
    const step = 32;
    ctx.strokeStyle = 'rgba(148, 185, 225, 0.22)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.36, 0, Math.PI * 2);
    ctx.stroke();

    const s = 44;
    const cx = w * 0.5 - s * 0.5;
    const cy = h * 0.5 - s * 0.5 + Math.sin(elapsed * 2.8) * 7;
    ctx.fillStyle = palette.front;
    ctx.fillRect(cx, cy, s, s);
    ctx.strokeStyle = palette.innerStroke;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx + 2, cy + 2, s - 4, s - 4);
    ctx.fillStyle = palette.eyeColor;
    ctx.fillRect(cx + 10, cy + 12, 7, 10);
    ctx.fillRect(cx + 27, cy + 12, 7, 10);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('LIFT UMBRA // SIMULACIÓN ACTIVA', 18, 26);
    return;
  }

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < w; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 0; gy < h; gy += 32) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }

  ctx.fillStyle = mode === 'swallowing' ? '#fb923c' : '#38bdf8';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(
    mode === 'swallowing'
      ? 'ABSORBIENDO MUESTRA ADN+MET...'
      : mode === 'has_flask'
        ? 'INSERTE FRASCO EN RANURA'
        : 'BIO-MAINFRAME // ESPERANDO ADN',
    20,
    30,
  );

  ctx.strokeStyle = mode === 'swallowing' ? '#fb7185' : '#22d3ee';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 20; x <= w - 20; x += 6) {
    const freq = mode === 'swallowing' ? 14 : 4;
    const amp = mode === 'swallowing' ? 36 : 22;
    const y = h * 0.56 + Math.sin(x * 0.045 + elapsed * freq) * amp;
    if (x === 20) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 20; x <= w - 20; x += 6) {
    const freq = mode === 'swallowing' ? 10 : 3;
    const y = h * 0.56 + Math.cos(x * 0.038 - elapsed * freq) * 16;
    if (x === 20) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

export interface KaelViewmodelRig {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  heldTube: THREE.Group;
  heldFlask: THREE.Group;
  heldMeteor: THREE.Group;
  setSuitMode: (evaSuit: boolean) => void;
}

// 1st-Person Character Arms & Held Items attached to FPS Camera (supports Kael Lab Coat & EVA Space Suit)
export function buildKaelFirstPersonRig(): KaelViewmodelRig {
  const root = new THREE.Group();

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x0f1a2c,
    roughness: 0.55,
    metalness: 0.45,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.78,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x090f1a,
    roughness: 0.65,
    metalness: 0.2,
  });
  const cuffGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const makeArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.068, 0.42, 12), sleeveMat);
    forearm.rotation.x = Math.PI * 0.42;
    forearm.position.set(0, -0.02, -0.18);
    arm.add(forearm);

    const bracer = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.078, 0.16), armorMat);
    bracer.position.set(0, -0.01, -0.27);
    arm.add(bracer);

    const cuffLed = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.013, 0.045), cuffGlowMat);
    cuffLed.position.set(0, 0.024, -0.27);
    arm.add(cuffLed);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.062, 0.10), gloveMat);
    palm.position.set(0, 0.005, -0.39);
    arm.add(palm);

    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.044, 0.055), armorMat);
    fingers.position.set(-side * 0.012, 0.012, -0.45);
    fingers.rotation.x = 0.28;
    arm.add(fingers);

    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.032, 0.058), gloveMat);
    thumb.position.set(-side * 0.04, 0.028, -0.39);
    thumb.rotation.y = side * 0.45;
    arm.add(thumb);

    arm.position.set(side * 0.30, -0.26, -0.14);
    arm.rotation.set(0.18, -side * 0.18, side * 0.12);
    return arm;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  root.add(leftArm, rightArm);

  // Held Item 1: Test Tube with Blood
  const heldTube = new THREE.Group();
  const tubeGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.15, 16, 1, false),
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.48,
      roughness: 0.08,
      metalness: 0.05,
    }),
  );
  const tubeBlood = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.095, 14),
    new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      emissive: 0xbe123c,
      emissiveIntensity: 1.1,
      roughness: 0.25,
    }),
  );
  tubeBlood.position.y = -0.022;
  const tubeCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.024, 14),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.65 }),
  );
  tubeCap.position.y = 0.082;
  heldTube.add(tubeGlass, tubeBlood, tubeCap);
  heldTube.position.set(-0.02, 0.048, -0.42);
  heldTube.rotation.set(-0.35, 0, 0.18);
  heldTube.visible = false;
  rightArm.add(heldTube);

  // Held Item 2: Conical Bio-Flask
  const heldFlask = new THREE.Group();
  const flaskBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.068, 0.125, 18),
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.42,
      roughness: 0.08,
      metalness: 0.05,
    }),
  );
  const flaskLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.058, 0.075, 16),
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.45,
      roughness: 0.2,
    }),
  );
  flaskLiquid.position.y = -0.02;
  const flaskNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.048, 14),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.8 }),
  );
  flaskNeck.position.y = 0.082;
  const flaskRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.028, 0.005, 8, 20),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.8,
    }),
  );
  flaskRing.rotation.x = Math.PI / 2;
  flaskRing.position.y = 0.065;
  heldFlask.add(flaskBody, flaskLiquid, flaskNeck, flaskRing);
  heldFlask.position.set(-0.02, 0.062, -0.43);
  heldFlask.rotation.set(-0.22, 0, 0.08);
  heldFlask.visible = false;
  rightArm.add(heldFlask);

  // Held Item 3: Glowing Cosmic Meteorite Fragment in left hand
  const heldMeteor = new THREE.Group();
  const mRock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.052, 0),
    new THREE.MeshStandardMaterial({
      color: 0x4c1d95,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.9,
      roughness: 0.65,
      metalness: 0.3,
    }),
  );
  const mCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.03, 0),
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 2.0,
    }),
  );
  mCore.position.set(0.02, 0.02, 0.01);
  heldMeteor.add(mRock, mCore);
  heldMeteor.position.set(0.02, 0.055, -0.42);
  heldMeteor.visible = false;
  leftArm.add(heldMeteor);

  const setSuitMode = (evaSuit: boolean) => {
    if (evaSuit) {
      sleeveMat.color.setHex(0xe2e8f0);
      armorMat.color.setHex(0xea580c);
      gloveMat.color.setHex(0x94a3b8);
      cuffGlowMat.color.setHex(0x22d3ee);
      cuffGlowMat.emissive.setHex(0x22d3ee);
    } else {
      sleeveMat.color.setHex(0x0f1a2c);
      armorMat.color.setHex(0x1e293b);
      gloveMat.color.setHex(0x090f1a);
      cuffGlowMat.color.setHex(0x38bdf8);
      cuffGlowMat.emissive.setHex(0x38bdf8);
    }
  };

  return { root, leftArm, rightArm, heldTube, heldFlask, heldMeteor, setSuitMode };
}

export function buildLiftUmbraCube3D(colorHex: string): THREE.Group {
  const palette = deriveCubePalette(colorHex);
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.76, 0.76),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.front),
      roughness: 0.32,
      metalness: 0.55,
    }),
  );
  group.add(body);

  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.77, 0.77, 0.77)),
    new THREE.LineBasicMaterial({
      color: new THREE.Color(palette.innerStroke),
      transparent: true,
      opacity: 0.75,
    }),
  );
  group.add(edges);

  const emblem = new THREE.Mesh(
    new THREE.RingGeometry(0.14, 0.19, 4),
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.2,
      side: THREE.DoubleSide,
    }),
  );
  emblem.position.set(0, 0, 0.386);
  group.add(emblem);

  const eyeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.eyeColor),
    emissive: new THREE.Color(palette.eyeColor),
    emissiveIntensity: 0.7,
  });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.04), eyeMat);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.04), eyeMat);
  eyeL.position.set(-0.14, 0.06, -0.382);
  eyeR.position.set(0.14, 0.06, -0.382);
  group.add(eyeL, eyeR);

  return group;
}
