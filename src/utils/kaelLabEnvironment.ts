import * as THREE from 'three';
import {
  createDeckFloorTexture,
  createHullWallTexture,
  createPlanetTexture,
  createTelemetryPanelTexture,
  type LabStationId,
  type LabStationMeta,
} from './kaelLab3d';

export interface LabEnvironmentHandles {
  stations: Record<LabStationId, LabStationMeta>;
  tableFlaskLiquid: THREE.Mesh;
  tableFlaskRing: THREE.MeshStandardMaterial;
  swallowFlask: THREE.Group;
  monitorJawTop: THREE.Mesh;
  monitorJawBottom: THREE.Mesh;
  monitorScreenCanvas: HTMLCanvasElement;
  monitorScreenCtx: CanvasRenderingContext2D;
  monitorScreenTexture: THREE.CanvasTexture;
  monitorGlowLight: THREE.PointLight;
  monitorFocalWorldPos: THREE.Vector3;
  monitorFrontAnchorPos: THREE.Vector3;
  suitDummyGroup: THREE.Group;
  airlockDoorL: THREE.Mesh;
  airlockDoorR: THREE.Mesh;
  airlockLight: THREE.PointLight;
  meteorGroups: Record<'meteor1' | 'meteor2' | 'meteor3', THREE.Group>;
  planetGroup: THREE.Group;
  shuttleProbe: THREE.Group;
  dnaHelixGroups: THREE.Group[];
  serverLedMeshes: THREE.Mesh[];
  starsInstanced: THREE.InstancedMesh;
}

function tagStation(root: THREE.Object3D, id: LabStationId): void {
  root.traverse((obj) => {
    obj.userData.stationId = id;
  });
}

export function buildSpaceshipLabEnvironment(
  scene: THREE.Scene,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): LabEnvironmentHandles {
  const floorTex = createDeckFloorTexture(maxAnisotropy);
  const wallTex = createHullWallTexture(maxAnisotropy);
  const planetTex = createPlanetTexture(maxAnisotropy);
  const panelTexA = createTelemetryPanelTexture(maxAnisotropy, 'BIO-SCAN // ADN', '#38bdf8');
  const panelTexB = createTelemetryPanelTexture(maxAnisotropy, 'EVA // ESCLUSA 04', '#f97316');

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x101c2e,
    roughness: 0.48,
    metalness: 0.72,
  });
  const trimMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1f3047,
    roughness: 0.36,
    metalness: 0.82,
  });
  const hullWallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.55,
    metalness: 0.52,
  });
  const cyanEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.65,
    roughness: 0.2,
  });
  const orangeEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xfb923c,
    emissive: 0xf97316,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });

  // 1. DECK FLOOR + RIVET STUDS + FLOOR CABLE CONDUITS
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.42,
    metalness: 0.65,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 9.6), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = !isSoftwareGl;
  scene.add(floor);

  const studGeo = new THREE.CylinderGeometry(0.035, 0.04, 0.02, 8);
  const studMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.3 });
  const studCount = 64;
  const studs = new THREE.InstancedMesh(studGeo, studMat, studCount);
  const dummy = new THREE.Object3D();
  let sIdx = 0;
  for (let gx = -5; gx <= 5; gx += 1.42) {
    for (let gz = -4; gz <= 4; gz += 1.14) {
      if (sIdx >= studCount) break;
      dummy.position.set(gx, 0.01, gz);
      dummy.updateMatrix();
      studs.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  studs.count = sIdx;
  studs.instanceMatrix.needsUpdate = true;
  studs.computeBoundingSphere();
  scene.add(studs);

  const conduitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.2, 0.02, -1.6),
    new THREE.Vector3(-1.8, 0.02, -1.2),
    new THREE.Vector3(0.0, 0.02, -2.1),
    new THREE.Vector3(1.8, 0.02, -1.3),
    new THREE.Vector3(3.2, 0.02, -1.35),
  ]);
  const floorConduit = new THREE.Mesh(
    new THREE.TubeGeometry(conduitCurve, 44, 0.028, 8, false),
    orangeEmissiveMat,
  );
  scene.add(floorConduit);

  // 2. PANORAMIC SPACESHIP BULKHEAD WITH 3 WINDOWS (z = -4.6)
  const frontLowerWall = new THREE.Mesh(new THREE.BoxGeometry(12.8, 1.25, 0.38), hullWallMat);
  frontLowerWall.position.set(0, 0.625, -4.6);
  scene.add(frontLowerWall);

  const frontTopWall = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.85, 0.38), hullWallMat);
  frontTopWall.position.set(0, 3.875, -4.6);
  scene.add(frontTopWall);

  [-5.75, -1.9, 1.9, 5.75].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.25, 0.44), darkMetalMat);
    pillar.position.set(px, 2.35, -4.6);
    scene.add(pillar);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.9, 0.06), cyanEmissiveMat);
    trim.position.set(px, 2.35, -4.36);
    scene.add(trim);
  });

  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.14,
    roughness: 0.06,
    metalness: 0.1,
  });
  [-3.82, 0.0, 3.82].forEach((wx) => {
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.2), windowGlassMat);
    glass.position.set(wx, 2.35, -4.55);
    scene.add(glass);

    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.08, 0.48), trimMetalMat);
    sill.position.set(wx, 1.26, -4.56);
    scene.add(sill);

    const topBezel = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.08, 0.48), trimMetalMat);
    topBezel.position.set(wx, 3.45, -4.56);
    scene.add(topBezel);
  });

  // 3. LEFT, RIGHT & PASSABLE REAR AIRLOCK BULKHEAD (z = 4.6)
  const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 4.3, 9.6), hullWallMat);
  sideWallL.position.set(-6.1, 2.15, 0);
  scene.add(sideWallL);

  const sideWallR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 4.3, 9.6), hullWallMat);
  sideWallR.position.set(6.1, 2.15, 0);
  scene.add(sideWallR);

  // Rear bulkhead split around a central 2.4m walkable Airlock Portal
  const rearWallL = new THREE.Mesh(new THREE.BoxGeometry(5.1, 4.3, 0.38), hullWallMat);
  rearWallL.position.set(-3.75, 2.15, 4.7);
  scene.add(rearWallL);

  const rearWallR = new THREE.Mesh(new THREE.BoxGeometry(5.1, 4.3, 0.38), hullWallMat);
  rearWallR.position.set(3.75, 2.15, 4.7);
  scene.add(rearWallR);

  const rearTopHeader = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 0.42), hullWallMat);
  rearTopHeader.position.set(0, 3.6, 4.7);
  scene.add(rearTopHeader);

  // Airlock Interactive Portal Frame + Dual Sliding Blast Doors
  const airlockPos = new THREE.Vector3(0, 0, 4.55);
  const airlockGroup = new THREE.Group();
  airlockGroup.position.copy(airlockPos);

  const airlockFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.0, 0.54), trimMetalMat);
  airlockFrameL.position.set(-1.32, 1.5, 0.14);
  const airlockFrameR = airlockFrameL.clone();
  airlockFrameR.position.x = 1.32;
  const airlockHeader = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.24, 0.58), trimMetalMat);
  airlockHeader.position.set(0, 2.95, 0.14);

  const airlockDoorL = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.78, 0.16), darkMetalMat);
  airlockDoorL.position.set(-0.59, 1.4, 0.14);
  const airlockDoorR = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.78, 0.16), darkMetalMat);
  airlockDoorR.position.set(0.59, 1.4, 0.14);

  const airlockBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xf97316,
    emissiveIntensity: 1.5,
  });
  const airlockBeaconTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.08), airlockBeaconMat);
  airlockBeaconTop.position.set(0, 2.86, -0.14);
  const airlockBeaconOut = airlockBeaconTop.clone();
  airlockBeaconOut.position.z = 0.44;

  const airlockLight = new THREE.PointLight(0xf97316, 1.8, 5.0);
  airlockLight.position.set(0, 2.4, 4.1);
  scene.add(airlockLight);

  airlockGroup.add(
    airlockFrameL,
    airlockFrameR,
    airlockHeader,
    airlockDoorL,
    airlockDoorR,
    airlockBeaconTop,
    airlockBeaconOut,
  );
  tagStation(airlockGroup, 'airlock');
  scene.add(airlockGroup);

  // Ceiling + Structural Ship Ribs
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(12.8, 9.6),
    new THREE.MeshStandardMaterial({ color: 0x050a14, roughness: 0.75, metalness: 0.45 }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 4.28;
  scene.add(ceiling);

  [-3.8, -1.6, 0.6, 2.8].forEach((rz) => {
    const beamTop = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.26, 0.36), darkMetalMat);
    beamTop.position.set(0, 4.15, rz);
    scene.add(beamTop);

    const beamLight = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.05, 0.12), cyanEmissiveMat);
    beamLight.position.set(0, 4.01, rz);
    scene.add(beamLight);

    [-5.82, 5.82].forEach((sx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.2, 0.36), trimMetalMat);
      col.position.set(sx, 2.1, rz);
      scene.add(col);
    });
  });

  [-2.6, 2.6].forEach((px) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 9.2, 12), trimMetalMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(px, 3.92, 0);
    scene.add(pipe);
  });

  const wallScreenL = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.05),
    new THREE.MeshBasicMaterial({ map: panelTexA }),
  );
  wallScreenL.position.set(-5.86, 2.1, -0.5);
  wallScreenL.rotation.y = Math.PI / 2;
  scene.add(wallScreenL);

  const wallScreenR = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.05),
    new THREE.MeshBasicMaterial({ map: panelTexB }),
  );
  wallScreenR.position.set(5.86, 2.1, -0.5);
  wallScreenR.rotation.y = -Math.PI / 2;
  scene.add(wallScreenR);

  // 4. EXTERIOR HULL EVA CATWALK & DEEP OUTER SPACE SURROUNDING SHIP (z = 4.8..14.6)
  const catwalkDeck = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.24, 9.6),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      color: 0x64748b,
      roughness: 0.48,
      metalness: 0.72,
    }),
  );
  catwalkDeck.position.set(0, -0.12, 9.6);
  scene.add(catwalkDeck);

  // Glowing navigation strips along exterior EVA catwalk edges
  [-2.7, 2.7].forEach((ex) => {
    const edgeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 9.4), cyanEmissiveMat);
    edgeStrip.position.set(ex, 0.04, 9.6);
    scene.add(edgeStrip);

    // Exterior handrail posts
    [5.6, 7.6, 9.6, 11.6, 13.8].forEach((ez) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.75, 8), trimMetalMat);
      post.position.set(ex, 0.37, ez);
      scene.add(post);
    });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 8.4), trimMetalMat);
    topRail.position.set(ex, 0.74, 9.7);
    scene.add(topRail);
  });

  // Far end bumper bar & exterior spaceship hull wing struts
  const farEndStrip = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.08, 0.14), orangeEmissiveMat);
  farEndStrip.position.set(0, 0.06, 14.3);
  scene.add(farEndStrip);

  [-4.4, 4.4].forEach((wx) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 5.2), darkMetalMat);
    wing.position.set(wx, -0.1, 7.6);
    wing.rotation.z = wx < 0 ? 0.14 : -0.14;
    scene.add(wing);
  });

  // Full 360-degree outer-space starfield visible from both interior windows and outside EVA deck
  const spaceStarsCount = 1100;
  const starGeo = new THREE.SphereGeometry(0.085, 6, 6);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const starsInstanced = new THREE.InstancedMesh(starGeo, starMat, spaceStarsCount);
  for (let i = 0; i < spaceStarsCount; i++) {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const radius = 26 + ((i * 0.6180339) % 1) * 48;
    const sy = ((i * 0.381966) % 1) * 54 - 18;
    const sx = Math.cos(angle) * radius;
    const sz = Math.sin(angle) * radius + 3;
    const scale = i % 9 === 0 ? 1.85 : 0.75 + (i % 4) * 0.25;
    dummy.position.set(sx, sy, sz);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    starsInstanced.setMatrixAt(i, dummy.matrix);
  }
  starsInstanced.instanceMatrix.needsUpdate = true;
  starsInstanced.computeBoundingSphere();
  scene.add(starsInstanced);

  const planetGroup = new THREE.Group();
  planetGroup.position.set(-4.2, 3.2, -24);
  const planetMesh = new THREE.Mesh(
    new THREE.SphereGeometry(4.4, 36, 24),
    new THREE.MeshStandardMaterial({
      map: planetTex,
      roughness: 0.7,
      metalness: 0.08,
      emissive: 0x082f49,
      emissiveIntensity: 0.45,
    }),
  );
  planetGroup.add(planetMesh);

  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(5.6, 8.1, 48),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    }),
  );
  ringMesh.rotation.x = Math.PI * 0.42;
  ringMesh.rotation.y = 0.25;
  planetGroup.add(ringMesh);
  scene.add(planetGroup);

  const shuttleProbe = new THREE.Group();
  const shuttleHull = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.75, 6),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 }),
  );
  shuttleHull.rotation.z = -Math.PI / 2;
  const shuttleThruster = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 8),
    cyanEmissiveMat,
  );
  shuttleThruster.position.x = -0.38;
  shuttleProbe.add(shuttleHull, shuttleThruster);
  shuttleProbe.position.set(-14, 2.7, -14);
  scene.add(shuttleProbe);

  // 5. CRYOGENIC DNA STASIS COLUMNS & SERVER RACKS
  const dnaHelixGroups: THREE.Group[] = [];
  const serverLedMeshes: THREE.Mesh[] = [];

  [new THREE.Vector3(-4.7, 0, -2.9), new THREE.Vector3(4.7, 0, 2.8)].forEach((pos) => {
    const cryo = new THREE.Group();
    cryo.position.copy(pos);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.42, 16), darkMetalMat);
    base.position.y = 0.21;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.52, 0.35, 16), darkMetalMat);
    cap.position.y = 2.68;
    const glassTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 2.1, 20),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.25,
        roughness: 0.1,
      }),
    );
    glassTube.position.y = 1.46;

    const ringBot = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.03, 8, 24), cyanEmissiveMat);
    ringBot.rotation.x = Math.PI / 2;
    ringBot.position.y = 0.43;
    const ringTop = ringBot.clone();
    ringTop.position.y = 2.51;

    const helix = new THREE.Group();
    helix.position.y = 1.46;
    const beadMatA = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.8,
    });
    const beadMatB = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.6,
    });
    for (let h = -4; h <= 4; h++) {
      const a = h * 0.65;
      const y = h * 0.18;
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), beadMatA);
      b1.position.set(Math.cos(a) * 0.19, y, Math.sin(a) * 0.19);
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), beadMatB);
      b2.position.set(-Math.cos(a) * 0.19, y, -Math.sin(a) * 0.19);
      helix.add(b1, b2);
    }
    dnaHelixGroups.push(helix);
    cryo.add(base, cap, glassTube, ringBot, ringTop, helix);
    scene.add(cryo);
  });

  [new THREE.Vector3(-5.25, 0, -0.2), new THREE.Vector3(5.25, 0, 0.8)].forEach((pos, rIdx) => {
    const rack = new THREE.Group();
    rack.position.copy(pos);
    rack.rotation.y = rIdx === 0 ? Math.PI / 2 : -Math.PI / 2;

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.55, 0.62), darkMetalMat);
    cab.position.y = 1.275;
    rack.add(cab);

    for (let row = 0; row < 7; row++) {
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.045, 0.04),
        new THREE.MeshBasicMaterial({ color: row % 3 === 0 ? 0xf97316 : 0x22d3ee }),
      );
      led.position.set(-0.34 + (row % 2) * 0.18, 0.42 + row * 0.28, 0.32);
      led.userData.phase = row * 0.9 + rIdx * 2.1;
      serverLedMeshes.push(led);
      rack.add(led);
    }
    scene.add(rack);
  });

  // =========================================================================
  // 6. INTERACTIVE MULTI-PART 3D STATIONS (Interior + EVA Locker + Airlock + Meteorites)
  // =========================================================================
  const makeStationRing = (pos: THREE.Vector3, colorHex: number): THREE.Mesh => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.82, 32),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.03, pos.z);
    scene.add(ring);
    return ring;
  };

  // --- STATION 1: MESA QUIRÚRGICA / CUCHILLO ---
  const knifePos = new THREE.Vector3(-3.2, 0, -1.6);
  const knifeGroup = new THREE.Group();
  knifeGroup.position.copy(knifePos);
  knifeGroup.rotation.y = 0.35;

  const kPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.86, 0.54), darkMetalMat);
  kPedestal.position.y = 0.43;
  const kTop = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.1, 0.78), trimMetalMat);
  kTop.position.y = 0.91;
  const kTray = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.03, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 }),
  );
  kTray.position.set(0, 0.975, 0.04);

  const knifeModel = new THREE.Group();
  const kHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.034, 0.042),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 }),
  );
  kHandle.position.x = -0.09;
  const kGuard = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.04, 0.068), trimMetalMat);
  kGuard.position.x = -0.015;
  const kBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.21, 0.012, 0.046),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.12 }),
  );
  kBlade.position.x = 0.095;
  const kBlood = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.014, 0.022),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.7 }),
  );
  kBlood.position.set(0.11, 0.002, 0.006);
  knifeModel.add(kHandle, kGuard, kBlade, kBlood);
  knifeModel.position.set(0, 1.005, 0.04);
  knifeModel.rotation.y = -0.28;

  const kArmPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.95, 10), trimMetalMat);
  kArmPost.position.set(-0.42, 1.38, -0.24);
  const kArmBoom = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.055, 0.06), trimMetalMat);
  kArmBoom.position.set(-0.18, 1.82, -0.1);
  kArmBoom.rotation.y = -0.4;
  const kLampHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.15, 0.08, 14),
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xf43f5e,
      emissiveIntensity: 1.5,
    }),
  );
  kLampHead.position.set(0.02, 1.75, 0.04);

  const knifeBeacon = new THREE.PointLight(0xf43f5e, 1.8, 3.8);
  knifeBeacon.position.set(-3.2, 1.65, -1.55);
  scene.add(knifeBeacon);

  knifeGroup.add(kPedestal, kTop, kTray, knifeModel, kArmPost, kArmBoom, kLampHead);
  tagStation(knifeGroup, 'knife');
  scene.add(knifeGroup);
  const knifeRing = makeStationRing(knifePos, 0xf43f5e);

  // --- STATION 2: MESA DEL FRASCO REACTIVO ---
  const flaskPos = new THREE.Vector3(0.0, 0, -2.1);
  const flaskGroup = new THREE.Group();
  flaskGroup.position.copy(flaskPos);

  const fPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.86, 0.56), darkMetalMat);
  fPedestal.position.y = 0.43;
  const fTop = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.1, 0.82), trimMetalMat);
  fTop.position.y = 0.91;
  const fPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.26, 0.04, 24),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 }),
  );
  fPad.position.set(0, 0.98, 0.05);

  const tableFlaskRingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
  });
  const fPadRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.015, 8, 28), tableFlaskRingMat);
  fPadRing.rotation.x = Math.PI / 2;
  fPadRing.position.set(0, 1.0, 0.05);

  const tableFlaskGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.15, 0.30, 20),
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.4,
      roughness: 0.08,
    }),
  );
  tableFlaskGlass.position.set(0, 1.15, 0.05);
  const tableFlaskNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.1, 16),
    trimMetalMat,
  );
  tableFlaskNeck.position.set(0, 1.34, 0.05);
  const tableFlaskLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.132, 0.16, 18),
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.6,
    }),
  );
  tableFlaskLiquid.position.set(0, 1.09, 0.05);
  tableFlaskLiquid.visible = false;

  const centrifuge = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 16), darkMetalMat);
  centrifuge.position.set(-0.38, 1.07, -0.08);
  const reagentScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.22, 0.04),
    new THREE.MeshBasicMaterial({ map: panelTexA }),
  );
  reagentScreen.position.set(0.38, 1.12, -0.18);
  reagentScreen.rotation.y = -0.35;

  const flaskBeacon = new THREE.PointLight(0x38bdf8, 1.7, 3.8);
  flaskBeacon.position.set(0, 1.68, -2.0);
  scene.add(flaskBeacon);

  flaskGroup.add(
    fPedestal,
    fTop,
    fPad,
    fPadRing,
    tableFlaskGlass,
    tableFlaskNeck,
    tableFlaskLiquid,
    centrifuge,
    reagentScreen,
  );
  tagStation(flaskGroup, 'flask');
  scene.add(flaskGroup);
  const flaskRing = makeStationRing(flaskPos, 0x38bdf8);

  // --- STATION 3: MONITOR PRINCIPAL BIO-ABSORBENTE ---
  const monitorPos = new THREE.Vector3(3.2, 0, -1.35);
  const monitorGroup = new THREE.Group();
  monitorGroup.position.copy(monitorPos);
  monitorGroup.rotation.y = -0.44;

  const mBase = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.96, 0.95), darkMetalMat);
  mBase.position.y = 0.48;
  const mPillarL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.55, 0.56), trimMetalMat);
  mPillarL.position.set(-0.68, 1.7, -0.12);
  const mPillarR = mPillarL.clone();
  mPillarR.position.x = 0.68;

  const mScreenChassis = new THREE.Mesh(new THREE.BoxGeometry(1.54, 1.12, 0.26), darkMetalMat);
  mScreenChassis.position.set(0, 1.75, -0.08);
  const mTopArch = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.16, 0.44), trimMetalMat);
  mTopArch.position.set(0, 2.38, -0.08);

  const monitorScreenCanvas = document.createElement('canvas');
  monitorScreenCanvas.width = 512;
  monitorScreenCanvas.height = 320;
  const monitorScreenCtx = monitorScreenCanvas.getContext('2d')!;
  const monitorScreenTexture = new THREE.CanvasTexture(monitorScreenCanvas);
  monitorScreenTexture.colorSpace = THREE.SRGBColorSpace;
  monitorScreenTexture.anisotropy = maxAnisotropy;

  const mScreenPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.30, 0.86),
    new THREE.MeshBasicMaterial({ map: monitorScreenTexture }),
  );
  mScreenPlane.position.set(0, 1.75, 0.06);
  monitorGroup.add(mScreenPlane);

  const intakeRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.34, 0.26),
    new THREE.MeshStandardMaterial({ color: 0x020409, roughness: 0.85 }),
  );
  intakeRecess.position.set(0, 0.86, 0.38);
  const intakeRim = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.06), orangeEmissiveMat);
  intakeRim.position.set(0, 1.05, 0.49);
  const monitorJawTop = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.12), trimMetalMat);
  monitorJawTop.position.set(0, 0.94, 0.48);
  const monitorJawBottom = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.12), trimMetalMat);
  monitorJawBottom.position.set(0, 0.78, 0.48);

  const swallowFlask = new THREE.Group();
  const sfBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.09, 0.18, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45, roughness: 0.1 }),
  );
  const sfLiq = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.075, 0.11, 14),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.8 }),
  );
  sfLiq.position.y = -0.02;
  swallowFlask.add(sfBody, sfLiq);
  swallowFlask.position.set(0, 0.86, 0.78);
  swallowFlask.visible = false;

  const monitorGlowLight = new THREE.PointLight(0x38bdf8, 2.4, 5.5);
  monitorGlowLight.position.set(0, 1.75, 0.55);
  monitorGroup.add(monitorGlowLight);

  monitorGroup.add(
    mBase,
    mPillarL,
    mPillarR,
    mScreenChassis,
    mTopArch,
    intakeRecess,
    intakeRim,
    monitorJawTop,
    monitorJawBottom,
    swallowFlask,
  );
  tagStation(monitorGroup, 'monitor');
  scene.add(monitorGroup);
  const monitorRing = makeStationRing(monitorPos, 0x38bdf8);

  // --- STATION 4: CASILLERO DE TRAJE ESPACIAL EVA ---
  const suitPos = new THREE.Vector3(-4.2, 0, 2.35);
  const suitGroup = new THREE.Group();
  suitGroup.position.copy(suitPos);
  suitGroup.rotation.y = 0.85;

  const sCab = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.35, 0.76), darkMetalMat);
  sCab.position.y = 1.175;
  const sFrame = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.14, 0.84), trimMetalMat);
  sFrame.position.y = 2.36;
  const sStrip = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.05), orangeEmissiveMat);
  sStrip.position.set(0, 2.25, 0.41);

  // Visible 3D EVA Spacesuit inside locker alcove
  const suitDummyGroup = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.25 });
  const suitAccentMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35, metalness: 0.5 });
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), suitMat);
  helmet.position.set(0, 1.72, 0.42);
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.7, roughness: 0.15, metalness: 0.85 }),
  );
  visor.position.set(0, 1.72, 0.49);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.3), suitMat);
  torso.position.set(0, 1.18, 0.4);
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.34), suitAccentMat);
  chestPlate.position.set(0, 1.24, 0.41);
  suitDummyGroup.add(helmet, visor, torso, chestPlate);

  const suitBeacon = new THREE.PointLight(0xf97316, 1.8, 4.2);
  suitBeacon.position.set(-4.0, 1.9, 2.35);
  scene.add(suitBeacon);

  suitGroup.add(sCab, sFrame, sStrip, suitDummyGroup);
  tagStation(suitGroup, 'suit');
  scene.add(suitGroup);
  const suitRing = makeStationRing(suitPos, 0xf97316);

  const airlockRing = makeStationRing(airlockPos, 0xf97316);

  // --- STATIONS 6, 7, 8: 3 FLOATING METEORITE FRAGMENTS OUTSIDE THE SHIP ---
  const buildMeteorStation = (id: 'meteor1' | 'meteor2' | 'meteor3', pos: THREE.Vector3) => {
    const g = new THREE.Group();
    g.position.copy(pos);

    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.36, 0),
      new THREE.MeshStandardMaterial({
        color: 0x3b1d68,
        emissive: 0x4c1d95,
        emissiveIntensity: 0.65,
        roughness: 0.7,
        metalness: 0.35,
      }),
    );
    rock.position.y = 1.25;

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.21, 0),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 2.0,
        roughness: 0.15,
      }),
    );
    crystal.position.set(0.14, 1.38, 0.1);

    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.02, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.75 }),
    );
    haloRing.position.y = 1.25;
    haloRing.rotation.x = 0.85;

    const mBeacon = new THREE.PointLight(0xa855f7, 2.2, 4.5);
    mBeacon.position.set(pos.x, 1.35, pos.z);
    scene.add(mBeacon);

    g.add(rock, crystal, haloRing);
    tagStation(g, id);
    scene.add(g);

    const fRing = makeStationRing(pos, 0xa855f7);
    return {
      group: g,
      meta: { id, pos, interactRadius: 2.15, ring: fRing, beacon: mBeacon } as LabStationMeta,
    };
  };

  const m1 = buildMeteorStation('meteor1', new THREE.Vector3(-1.95, 0, 7.6));
  const m2 = buildMeteorStation('meteor2', new THREE.Vector3(2.05, 0, 9.8));
  const m3 = buildMeteorStation('meteor3', new THREE.Vector3(-0.25, 0, 12.6));

  monitorGroup.updateMatrixWorld(true);
  const monitorFocalWorldPos = new THREE.Vector3(0, 1.75, 0.06).applyMatrix4(monitorGroup.matrixWorld);
  const monitorFrontAnchorPos = new THREE.Vector3(0, 0, 1.65).applyMatrix4(monitorGroup.matrixWorld);

  const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x0b1322, 0.88);
  scene.add(hemi);

  const overheadDir = new THREE.DirectionalLight(0xe0f2fe, 1.25);
  overheadDir.position.set(2.5, 6.5, 2.0);
  scene.add(overheadDir);

  const windowSpaceFill = new THREE.DirectionalLight(0x38bdf8, 0.95);
  windowSpaceFill.position.set(-2.0, 2.8, -6.0);
  scene.add(windowSpaceFill);

  return {
    stations: {
      knife: { id: 'knife', pos: knifePos, interactRadius: 2.1, ring: knifeRing, beacon: knifeBeacon },
      flask: { id: 'flask', pos: flaskPos, interactRadius: 2.1, ring: flaskRing, beacon: flaskBeacon },
      suit: { id: 'suit', pos: suitPos, interactRadius: 2.25, ring: suitRing, beacon: suitBeacon },
      airlock: { id: 'airlock', pos: airlockPos, interactRadius: 2.35, ring: airlockRing, beacon: airlockLight },
      meteor1: m1.meta,
      meteor2: m2.meta,
      meteor3: m3.meta,
      monitor: { id: 'monitor', pos: monitorPos, interactRadius: 2.45, ring: monitorRing, beacon: monitorGlowLight },
    },
    tableFlaskLiquid,
    tableFlaskRing: tableFlaskRingMat,
    swallowFlask,
    monitorJawTop,
    monitorJawBottom,
    monitorScreenCanvas,
    monitorScreenCtx,
    monitorScreenTexture,
    monitorGlowLight,
    monitorFocalWorldPos,
    monitorFrontAnchorPos,
    suitDummyGroup,
    airlockDoorL,
    airlockDoorR,
    airlockLight,
    meteorGroups: {
      meteor1: m1.group,
      meteor2: m2.group,
      meteor3: m3.group,
    },
    planetGroup,
    shuttleProbe,
    dnaHelixGroups,
    serverLedMeshes,
    starsInstanced,
  };
}
