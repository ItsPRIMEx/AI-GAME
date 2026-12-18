import * as THREE from 'three';
import { AtmosphereSystem } from './atmosphere';
import {
  CollisionWorld,
  WATER_LEVEL,
  WORLD_PLAYABLE_RADIUS,
  bridgeDeckHeightAt,
  groundHeightAt,
  riverCenterZ,
  roadProximity,
  terrainHeightAt,
} from './terrain';
import { ProceduralTextures } from './textures';
import { QualityPreset } from './types';

export interface WorldRefs {
  radarDish: THREE.Group;
  towerBeaconMat: THREE.MeshStandardMaterial;
  towerBeaconLight: THREE.PointLight;
  waterWheel: THREE.Group;
  shrineCrystal: THREE.Mesh;
  shrineRing: THREE.Mesh;
  shrineLight: THREE.PointLight;
  shrineMat: THREE.MeshStandardMaterial;
  waterMaterial: THREE.MeshPhysicalMaterial;
  waterUniforms: { uTime: { value: number } };
  smokeParticles: THREE.Mesh[];
  pineTrunkMesh: THREE.InstancedMesh;
  pineCanopyLower: THREE.InstancedMesh;
  pineCanopyMid: THREE.InstancedMesh;
  pineCanopyTop: THREE.InstancedMesh;
  boulderMesh: THREE.InstancedMesh;
  birdFlock: THREE.Group[];
  setFoliageQuality: (q: QualityPreset) => void;
  dispose: () => void;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 91.3458) * 47453.5453;
  return x - Math.floor(x);
}

export function buildWorld(
  scene: THREE.Scene,
  textures: ProceduralTextures,
  collision: CollisionWorld,
  atmosphere: AtmosphereSystem,
  isSoftwareGl: boolean,
): WorldRefs {
  const disposables: Array<{ dispose: () => void }> = [];

  // Shared PBR Materials
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone.map,
    bumpMap: textures.stone.bumpMap,
    bumpScale: 0.06,
    roughnessMap: textures.stone.roughnessMap,
    roughness: 0.85,
    metalness: 0.05,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.wood.map,
    bumpMap: textures.wood.bumpMap,
    bumpScale: 0.04,
    roughnessMap: textures.wood.roughnessMap,
    roughness: 0.78,
    metalness: 0.04,
  });
  const darkTimberMat = new THREE.MeshStandardMaterial({
    map: textures.wood.map,
    bumpMap: textures.wood.bumpMap,
    bumpScale: 0.04,
    color: 0x5c4738,
    roughness: 0.82,
    metalness: 0.05,
  });
  const slateRoofMat = new THREE.MeshStandardMaterial({
    map: textures.stone.map,
    bumpMap: textures.stone.bumpMap,
    bumpScale: 0.03,
    color: 0x2f3a45,
    roughness: 0.65,
    metalness: 0.14,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    map: textures.metal.map,
    bumpMap: textures.metal.bumpMap,
    bumpScale: 0.025,
    roughnessMap: textures.metal.roughnessMap,
    color: 0x8d97a3,
    roughness: 0.34,
    metalness: 0.88,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.metal.map,
    roughnessMap: textures.metal.roughnessMap,
    color: 0xc2934b,
    roughness: 0.28,
    metalness: 0.9,
  });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: 0xffd194,
    emissive: 0xff9b38,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  disposables.push(stoneMat, woodMat, darkTimberMat, slateRoofMat, metalMat, brassMat, warmWindowMat);

  // 1. Sculpted Valley Terrain
  const terrainSize = 260;
  const segs = 136;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cGrass = new THREE.Color(0x3a4f36);
  const cLush = new THREE.Color(0x4a5e39);
  const cRoad = new THREE.Color(0x6b5c4a);
  const cRock = new THREE.Color(0x565c62);
  const cSand = new THREE.Color(0x625a4d);
  const cSnow = new THREE.Color(0xd7e1ea);
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = terrainHeightAt(x, z);
    posAttr.setY(i, y);

    const hx = terrainHeightAt(x + 0.8, z);
    const hz = terrainHeightAt(x, z + 0.8);
    const slope = Math.hypot(hx - y, hz - y) / 0.8;

    const road = roadProximity(x, z);
    const riverDist = Math.abs(z - riverCenterZ(x));

    cTmp.copy(cGrass).lerp(cLush, 0.5 + 0.5 * Math.sin(x * 0.1 + z * 0.12));
    if (y < WATER_LEVEL + 0.45 || riverDist < 5.5) {
      const bankT = THREE.MathUtils.clamp(1 - Math.max(0, y - WATER_LEVEL) / 0.8, 0, 1);
      cTmp.lerp(cSand, bankT);
    }
    if (road > 0.05 && y > WATER_LEVEL + 0.25) {
      cTmp.lerp(cRoad, road * 0.85);
    }
    if (slope > 0.42) {
      const rockT = THREE.MathUtils.clamp((slope - 0.42) / 0.45, 0, 1);
      cTmp.lerp(cRock, rockT);
    }
    if (y > 8.5) {
      const snowT = THREE.MathUtils.clamp((y - 8.5) / 5.5, 0, 1);
      cTmp.lerp(cSnow, snowT);
    }

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.terrain.map,
    bumpMap: textures.terrain.bumpMap,
    bumpScale: 0.08,
    roughnessMap: textures.terrain.roughnessMap,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // 2. Animated PBR River Water (extended via onBeforeCompile)
  const waterUniforms = { uTime: { value: 0 } };
  const waterGeo = new THREE.PlaneGeometry(240, 120, 96, 48);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x1b4f5c,
    roughness: 0.14,
    metalness: 0.12,
    transmission: isSoftwareGl ? 0 : 0.45,
    thickness: 1.4,
    ior: 1.333,
    transparent: true,
    opacity: isSoftwareGl ? 0.78 : 0.9,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  waterMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float waveA = sin(transformed.x * 0.45 + uTime * 2.1) * 0.045;
        float waveB = cos(transformed.z * 0.7 - uTime * 1.6 + transformed.x * 0.2) * 0.035;
        transformed.y += waveA + waveB;
        `,
      );
  };
  const waterMesh = new THREE.Mesh(waterGeo, waterMaterial);
  waterMesh.position.set(0, WATER_LEVEL, 0);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);
  disposables.push(waterGeo, waterMaterial);

  // Helper to create wrought-iron lantern
  const addLantern = (parent: THREE.Group, lx: number, ly: number, lz: number, addPointLight = true) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 8), metalMat);
    post.position.set(lx, ly + 1.2, lz);
    post.castShadow = true;
    parent.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 0.06), metalMat);
    arm.position.set(lx + 0.15, ly + 2.35, lz);
    parent.add(arm);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 6), metalMat);
    cap.position.set(lx + 0.28, ly + 2.32, lz);
    parent.add(cap);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffd79e,
      emissive: 0xff9f3b,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    atmosphere.lanternEmissives.push(bulbMat);
    disposables.push(bulbMat);

    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.26, 6), bulbMat);
    glass.position.set(lx + 0.28, ly + 2.12, lz);
    parent.add(glass);

    if (addPointLight) {
      const pl = new THREE.PointLight(0xffaa55, 0, 14, 1.8);
      pl.position.set(lx + 0.28, ly + 2.05, lz);
      parent.add(pl);
      atmosphere.lanternLights.push(pl);
    }
  };

  // 3. Landmark 1: Arched Stone Bridge across the River (x=0, z=-5.6..9.6)
  const bridgeGroup = new THREE.Group();
  const deckSegs = 16;
  for (let i = 0; i < deckSegs; i++) {
    const z0 = -5.6 + (i / deckSegs) * 15.2;
    const z1 = -5.6 + ((i + 1) / deckSegs) * 15.2;
    const zm = (z0 + z1) * 0.5;
    const h = bridgeDeckHeightAt(0, zm) ?? 0.9;
    const segMesh = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.55, 1.08), stoneMat);
    segMesh.position.set(0, h - 0.27, zm);
    segMesh.castShadow = true;
    segMesh.receiveShadow = true;
    bridgeGroup.add(segMesh);

    // Side parapets
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 1.06), stoneMat);
    leftWall.position.set(-2.22, h + 0.36, zm);
    leftWall.castShadow = true;
    bridgeGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 1.06), stoneMat);
    rightWall.position.set(2.22, h + 0.36, zm);
    rightWall.castShadow = true;
    bridgeGroup.add(rightWall);
  }
  // Bridge stone piers in river
  [-4.2, 4.2].forEach((pz) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(4.9, 3.6, 1.5), stoneMat);
    pier.position.set(0, -0.6, pz);
    pier.castShadow = true;
    pier.receiveShadow = true;
    bridgeGroup.add(pier);
  });
  addLantern(bridgeGroup, -2.2, bridgeDeckHeightAt(0, -4.5) ?? 1.0, -4.5, true);
  addLantern(bridgeGroup, 2.2, bridgeDeckHeightAt(0, 8.5) ?? 1.0, 8.5, true);
  scene.add(bridgeGroup);
  // Colliders for bridge parapets so player stays on deck
  collision.addBox(-2.45, -2.02, -5.6, 9.6);
  collision.addBox(2.02, 2.45, -5.6, 9.6);

  // 4. Landmark 2: Outpost Watchtower & Comms Relay at (18, -14)
  const towerGroup = new THREE.Group();
  const towerBaseY = terrainHeightAt(18, -14);
  towerGroup.position.set(18, towerBaseY, -14);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.9, 6.2), stoneMat);
  plinth.position.y = 0.45;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  towerGroup.add(plinth);

  // 4 sturdy corner timber legs
  [
    [-2.1, -2.1],
    [2.1, -2.1],
    [-2.1, 2.1],
    [2.1, 2.1],
  ].forEach(([cx, cz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 8.6, 0.42), darkTimberMat);
    post.position.set(cx, 4.7, cz);
    post.castShadow = true;
    towerGroup.add(post);
  });

  // Cross-bracing & mid-deck
  const midDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 5.2), woodMat);
  midDeck.position.y = 4.5;
  midDeck.castShadow = true;
  midDeck.receiveShadow = true;
  towerGroup.add(midDeck);

  // Top cabin deck & cabin enclosure
  const topDeck = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.4, 5.8), woodMat);
  topDeck.position.y = 8.4;
  topDeck.castShadow = true;
  towerGroup.add(topDeck);

  const cabinWalls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 4.2), darkTimberMat);
  cabinWalls.position.y = 9.75;
  cabinWalls.castShadow = true;
  towerGroup.add(cabinWalls);

  const windowBand = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.75, 4.3), warmWindowMat);
  windowBand.position.y = 10.0;
  towerGroup.add(windowBand);

  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.1, 4), slateRoofMat);
  towerRoof.position.y = 12.0;
  towerRoof.rotation.y = Math.PI / 4;
  towerRoof.castShadow = true;
  towerGroup.add(towerRoof);

  // Rotating Radar Dish on Watchtower roof
  const radarDish = new THREE.Group();
  radarDish.position.set(0, 13.15, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.4, 8), metalMat);
  mast.position.y = 0.7;
  radarDish.add(mast);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.25, 0.38, 12), metalMat);
  dish.rotation.x = Math.PI / 3;
  dish.position.set(0, 1.35, 0.25);
  radarDish.add(dish);
  towerGroup.add(radarDish);

  // Aviation Beacon Light (red when offline, cyan-emerald when online!)
  const towerBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xff3b3b,
    emissive: 0xff2222,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  disposables.push(towerBeaconMat);
  const beaconOrb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), towerBeaconMat);
  beaconOrb.position.set(0, 14.9, 0);
  towerGroup.add(beaconOrb);

  const towerBeaconLight = new THREE.PointLight(0xff3333, 4.5, 22, 1.8);
  towerBeaconLight.position.set(0, 15.1, 0);
  towerGroup.add(towerBeaconLight);

  // Relay Console on plinth front
  const relayConsole = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, 0.9), metalMat);
  relayConsole.position.set(0, 1.55, 2.8);
  relayConsole.castShadow = true;
  towerGroup.add(relayConsole);

  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xf59e0b, emissiveIntensity: 0.8 }),
  );
  screenMesh.position.set(0, 1.8, 3.26);
  towerGroup.add(screenMesh);

  addLantern(towerGroup, -2.6, 0.9, 2.8, true);
  scene.add(towerGroup);
  collision.addBox(18 - 2.6, 18 + 2.6, -14 - 2.6, -14 + 2.6, towerBaseY + 12);
  collision.addBox(18 - 0.8, 18 + 0.8, -14 + 2.3, -14 + 3.4, towerBaseY + 3);

  // 5. Landmark 3: Timber & Stone Research Lodge at (-24, 18)
  const lodgeGroup = new THREE.Group();
  const lodgeY = terrainHeightAt(-24, 18);
  lodgeGroup.position.set(-24, lodgeY, 18);
  lodgeGroup.rotation.y = 0.35;

  const lodgeBase = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.8, 7.2), stoneMat);
  lodgeBase.position.y = 0.4;
  lodgeBase.receiveShadow = true;
  lodgeBase.castShadow = true;
  lodgeGroup.add(lodgeBase);

  const lodgeBody = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.4, 5.8), woodMat);
  lodgeBody.position.set(0, 2.5, -0.3);
  lodgeBody.castShadow = true;
  lodgeBody.receiveShadow = true;
  lodgeGroup.add(lodgeBody);

  // Gabled pitched roof (using extruded prism)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-4.8, 0);
  roofShape.lineTo(0, 2.35);
  roofShape.lineTo(4.8, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 7.4, bevelEnabled: false });
  roofGeo.translate(0, 4.15, -3.9);
  const lodgeRoof = new THREE.Mesh(roofGeo, slateRoofMat);
  lodgeRoof.castShadow = true;
  lodgeGroup.add(lodgeRoof);
  disposables.push(roofGeo);

  // Stone Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.8, 1.1), stoneMat);
  chimney.position.set(2.8, 4.8, -1.8);
  chimney.castShadow = true;
  lodgeGroup.add(chimney);

  // Porch & Glowing Windows
  const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.3, 2.1), darkTimberMat);
  porchFloor.position.set(0, 0.85, 3.3);
  porchFloor.receiveShadow = true;
  lodgeGroup.add(porchFloor);

  [-2.5, 2.5].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 0.18), warmWindowMat);
    win.position.set(wx, 2.6, 2.62);
    lodgeGroup.add(win);
  });
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.2, 0.2), darkTimberMat);
  door.position.set(0, 2.0, 2.62);
  lodgeGroup.add(door);

  // Chimney smoke particles
  const smokeParticles: THREE.Mesh[] = [];
  const smokeGeo = new THREE.SphereGeometry(0.32, 8, 8);
  const smokeMat = new THREE.MeshStandardMaterial({
    color: 0xd0d7e0,
    transparent: true,
    opacity: 0.36,
    roughness: 1,
    depthWrite: false,
  });
  disposables.push(smokeGeo, smokeMat);
  for (let s = 0; s < 8; s++) {
    const puff = new THREE.Mesh(smokeGeo, smokeMat);
    puff.position.set(2.8, 7.5 + s * 0.9, -1.8);
    puff.userData.phase = s / 8;
    lodgeGroup.add(puff);
    smokeParticles.push(puff);
  }
  addLantern(lodgeGroup, -3.9, 0.85, 4.1, true);
  scene.add(lodgeGroup);
  collision.addCylinder(-24, 18, 4.7, lodgeY + 8);

  // 6. Landmark 4: Hydro-Turbine Station & Wooden Pier at (-28, 3)
  const hydroGroup = new THREE.Group();
  const pierY = 0.45;
  // Wooden pier deck
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.3, 5.0), woodMat);
  pierDeck.position.set(-28, pierY - 0.15, 3.7);
  pierDeck.castShadow = true;
  pierDeck.receiveShadow = true;
  hydroGroup.add(pierDeck);

  // Pier support pilings
  [-32.5, -28, -23.5].forEach((px) => {
    [1.4, 5.9].forEach((pz) => {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 2.6, 8), darkTimberMat);
      piling.position.set(px, -0.75, pz);
      piling.castShadow = true;
      hydroGroup.add(piling);
    });
  });

  // Generator housing
  const genHouse = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 2.6), stoneMat);
  genHouse.position.set(-30.2, pierY + 1.1, 4.2);
  genHouse.castShadow = true;
  hydroGroup.add(genHouse);

  const genCoil = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.8, 12), brassMat);
  genCoil.rotation.z = Math.PI / 2;
  genCoil.position.set(-27.8, pierY + 0.9, 4.2);
  genCoil.castShadow = true;
  hydroGroup.add(genCoil);

  // Rotating Waterwheel dipping into river
  const waterWheel = new THREE.Group();
  waterWheel.position.set(-27.5, -0.05, 0.85);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.12, 8, 20), metalMat);
  waterWheel.add(wheelRim);
  for (let b = 0; b < 8; b++) {
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.7, 0.85), woodMat);
    paddle.rotation.z = (b / 8) * Math.PI;
    waterWheel.add(paddle);
  }
  hydroGroup.add(waterWheel);
  addLantern(hydroGroup, -24.2, pierY, 5.6, true);
  scene.add(hydroGroup);
  collision.addBox(-31.9, -27.0, 2.8, 5.6, pierY + 4);

  // 7. Landmark 5: Ancient Northern Monolith Shrine at (-6, -48)
  const shrineGroup = new THREE.Group();
  const shrineY = terrainHeightAt(-6, -48);
  shrineGroup.position.set(-6, shrineY, -48);

  const dais = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.4, 0.7, 8), stoneMat);
  dais.position.y = 0.35;
  dais.receiveShadow = true;
  shrineGroup.add(dais);

  const daisInner = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.0, 0.4, 8), slateRoofMat);
  daisInner.position.y = 0.9;
  daisInner.receiveShadow = true;
  shrineGroup.add(daisInner);

  for (let p = 0; p < 5; p++) {
    const ang = (p / 5) * Math.PI * 2;
    const px = Math.cos(ang) * 4.7;
    const pz = Math.sin(ang) * 4.7;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.2 + (p % 2) * 0.9, 0.85), stoneMat);
    pillar.position.set(px, 2.2, pz);
    pillar.rotation.y = -ang;
    pillar.castShadow = true;
    shrineGroup.add(pillar);
    collision.addCylinder(-6 + px, -48 + pz, 0.65, shrineY + 6);
  }

  const shrineMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.18,
    metalness: 0.35,
  });
  disposables.push(shrineMat);

  const shrineCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), shrineMat);
  shrineCrystal.position.y = 2.6;
  shrineGroup.add(shrineCrystal);

  const shrineRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 8, 28), brassMat);
  shrineRing.position.y = 2.6;
  shrineGroup.add(shrineRing);

  const shrineLight = new THREE.PointLight(0x38bdf8, 4.2, 20, 1.8);
  shrineLight.position.set(0, 3.0, 0);
  shrineGroup.add(shrineLight);
  scene.add(shrineGroup);

  // 8. Landmark 6: Ruined Eastern Bastion at (36, -34)
  const ruinsGroup = new THREE.Group();
  const ruinsY = terrainHeightAt(36, -34);
  ruinsGroup.position.set(36, ruinsY, -34);
  const wallA = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.8, 0.9), stoneMat);
  wallA.position.set(0, 1.4, -3.5);
  wallA.castShadow = true;
  wallA.receiveShadow = true;
  ruinsGroup.add(wallA);

  const wallB = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 5.0), stoneMat);
  wallB.position.set(-3.2, 1.1, 0);
  wallB.castShadow = true;
  ruinsGroup.add(wallB);

  const wallC = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.4, 4.2), stoneMat);
  wallC.position.set(3.2, 1.7, 0.4);
  wallC.castShadow = true;
  ruinsGroup.add(wallC);
  scene.add(ruinsGroup);
  collision.addBox(36 - 2.8, 36 + 2.8, -34 - 4.0, -34 - 3.0);
  collision.addBox(36 - 3.7, 36 - 2.7, -34 - 2.5, -34 + 2.5);
  collision.addBox(36 + 2.7, 36 + 3.7, -34 - 1.8, -34 + 2.5);

  // Road Lanterns connecting landmarks
  const roadLanternSpots: Array<[number, number]> = [
    [-12, 13],
    [9, -8],
    [3, -24],
    [-3, -38],
  ];
  roadLanternSpots.forEach(([lx, lz]) => {
    const g = new THREE.Group();
    const ly = terrainHeightAt(lx, lz);
    addLantern(g, lx, ly, lz, false); // emissive road markers without heavy extra point lights
    scene.add(g);
  });

  // 9. Instanced Composite Alpine Pine Forest + Granite Boulders
  const maxTrees = 185;
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 2.8, 7);
  trunkGeo.translate(0, 1.4, 0);
  const lowerGeo = new THREE.ConeGeometry(1.95, 3.1, 8);
  lowerGeo.translate(0, 3.3, 0);
  const midGeo = new THREE.ConeGeometry(1.48, 2.7, 8);
  midGeo.translate(0, 4.9, 0);
  const topGeo = new THREE.ConeGeometry(0.96, 2.2, 8);
  topGeo.translate(0, 6.4, 0);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.92 });
  const needleMat = new THREE.MeshStandardMaterial({ color: 0x26422c, roughness: 0.85, metalness: 0.02 });
  disposables.push(trunkGeo, lowerGeo, midGeo, topGeo, trunkMat, needleMat);

  const pineTrunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
  const pineCanopyLower = new THREE.InstancedMesh(lowerGeo, needleMat, maxTrees);
  const pineCanopyMid = new THREE.InstancedMesh(midGeo, needleMat, maxTrees);
  const pineCanopyTop = new THREE.InstancedMesh(topGeo, needleMat, maxTrees);

  [pineTrunkMesh, pineCanopyLower, pineCanopyMid, pineCanopyTop].forEach((m) => {
    m.castShadow = !isSoftwareGl;
    m.receiveShadow = true;
  });

  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  let placedTrees = 0;
  let attempt = 0;
  while (placedTrees < maxTrees && attempt < 2200) {
    attempt++;
    const angle = seededRand(attempt * 3.1) * Math.PI * 2;
    const rad = 10 + seededRand(attempt * 7.7) * (WORLD_PLAYABLE_RADIUS + 18);
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;

    const ty = terrainHeightAt(tx, tz);
    if (ty < WATER_LEVEL + 0.55) continue; // not in river
    if (roadProximity(tx, tz) > 0.08) continue; // not on roads
    if (Math.hypot(tx - 18, tz + 14) < 11) continue; // clear watchtower
    if (Math.hypot(tx + 24, tz - 18) < 11.5) continue; // clear lodge
    if (Math.hypot(tx + 6, tz + 48) < 11) continue; // clear shrine
    if (Math.hypot(tx - 36, tz + 34) < 9.5) continue; // clear ruins
    if (Math.hypot(tx + 28, tz - 3) < 9) continue; // clear pier
    if (Math.abs(tx) < 5 && tz > -8 && tz < 12) continue; // clear bridge

    const scale = 0.78 + seededRand(attempt * 11.3) * 0.55;
    dummy.position.set(tx, ty - 0.15, tz);
    dummy.rotation.set(0, seededRand(attempt * 5.9) * Math.PI * 2, 0);
    dummy.scale.set(scale, scale * (0.92 + seededRand(attempt * 2.3) * 0.2), scale);
    dummy.updateMatrix();

    pineTrunkMesh.setMatrixAt(placedTrees, dummy.matrix);
    pineCanopyLower.setMatrixAt(placedTrees, dummy.matrix);
    pineCanopyMid.setMatrixAt(placedTrees, dummy.matrix);
    pineCanopyTop.setMatrixAt(placedTrees, dummy.matrix);

    const shade = 0.78 + seededRand(attempt * 17.1) * 0.42;
    tintColor.setRGB(shade * 0.92, shade, shade * 0.9);
    pineCanopyLower.setColorAt(placedTrees, tintColor);
    pineCanopyMid.setColorAt(placedTrees, tintColor);
    pineCanopyTop.setColorAt(placedTrees, tintColor);

    if (rad < WORLD_PLAYABLE_RADIUS - 1) {
      collision.addCylinder(tx, tz, 0.42 * scale);
    }
    placedTrees++;
  }
  pineTrunkMesh.count = placedTrees;
  pineCanopyLower.count = placedTrees;
  pineCanopyMid.count = placedTrees;
  pineCanopyTop.count = placedTrees;
  [pineTrunkMesh, pineCanopyLower, pineCanopyMid, pineCanopyTop].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    scene.add(m);
  });

  // Instanced Granite Boulders
  const maxBoulders = 85;
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const boulderMat = new THREE.MeshStandardMaterial({
    map: textures.stone.map,
    bumpMap: textures.stone.bumpMap,
    bumpScale: 0.05,
    color: 0x676f78,
    roughness: 0.88,
    metalness: 0.06,
  });
  disposables.push(boulderGeo, boulderMat);

  const boulderMesh = new THREE.InstancedMesh(boulderGeo, boulderMat, maxBoulders);
  boulderMesh.castShadow = !isSoftwareGl;
  boulderMesh.receiveShadow = true;

  let placedBoulders = 0;
  let bAttempt = 0;
  while (placedBoulders < maxBoulders && bAttempt < 1200) {
    bAttempt++;
    const ang = seededRand(bAttempt * 13.7 + 99) * Math.PI * 2;
    const rad = 7 + seededRand(bAttempt * 19.1 + 33) * (WORLD_PLAYABLE_RADIUS + 6);
    const bx = Math.cos(ang) * rad;
    const bz = Math.sin(ang) * rad;
    if (roadProximity(bx, bz) > 0.12) continue;
    if (Math.hypot(bx - 18, bz + 14) < 9 || Math.hypot(bx + 24, bz - 18) < 9.5) continue;
    if (Math.hypot(bx + 6, bz + 48) < 9.5 || Math.abs(bx) < 4.5 && bz > -7 && bz < 11) continue;

    const by = terrainHeightAt(bx, bz);
    const sx = 0.65 + seededRand(bAttempt * 4.1) * 1.15;
    const sy = sx * (0.55 + seededRand(bAttempt * 8.3) * 0.45);
    const sz = sx * (0.75 + seededRand(bAttempt * 6.2) * 0.45);

    dummy.position.set(bx, by + sy * 0.3, bz);
    dummy.rotation.set(
      seededRand(bAttempt * 2.1) * 0.4,
      seededRand(bAttempt * 5.2) * Math.PI * 2,
      seededRand(bAttempt * 3.7) * 0.4,
    );
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    boulderMesh.setMatrixAt(placedBoulders, dummy.matrix);

    const bShade = 0.78 + seededRand(bAttempt * 21.3) * 0.35;
    tintColor.setRGB(bShade, bShade * 0.99, bShade * 1.02);
    boulderMesh.setColorAt(placedBoulders, tintColor);

    if (rad < WORLD_PLAYABLE_RADIUS - 1 && by > WATER_LEVEL - 0.3) {
      collision.addCylinder(bx, bz, Math.max(sx, sz) * 0.75);
    }
    placedBoulders++;
  }
  boulderMesh.count = placedBoulders;
  boulderMesh.instanceMatrix.needsUpdate = true;
  if (boulderMesh.instanceColor) boulderMesh.instanceColor.needsUpdate = true;
  boulderMesh.computeBoundingSphere();
  scene.add(boulderMesh);

  // 10. Ambient Wildlife: Circling High-Valley Birds
  const birdFlock: THREE.Group[] = [];
  const birdMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.7 });
  disposables.push(birdMat);
  for (let i = 0; i < 8; i++) {
    const bird = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 5), birdMat);
    body.rotation.x = Math.PI / 2;
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.16), birdMat);
    wingL.position.x = -0.22;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.16), birdMat);
    wingR.position.x = 0.22;
    bird.add(body, wingL, wingR);
    bird.userData = {
      radius: 18 + (i % 4) * 7,
      speed: 0.22 + (i % 3) * 0.06,
      phase: (i / 8) * Math.PI * 2,
      altitude: 22 + (i % 3) * 4,
      wingL,
      wingR,
    };
    scene.add(bird);
    birdFlock.push(bird);
  }

  return {
    radarDish,
    towerBeaconMat,
    towerBeaconLight,
    waterWheel,
    shrineCrystal,
    shrineRing,
    shrineLight,
    shrineMat,
    waterMaterial,
    waterUniforms,
    smokeParticles,
    pineTrunkMesh,
    pineCanopyLower,
    pineCanopyMid,
    pineCanopyTop,
    boulderMesh,
    birdFlock,
    setFoliageQuality: (q: QualityPreset) => {
      const ratio = q === 'low' ? 0.45 : q === 'medium' ? 0.7 : q === 'high' ? 0.9 : 1.0;
      const tCount = Math.floor(placedTrees * ratio);
      pineTrunkMesh.count = tCount;
      pineCanopyLower.count = tCount;
      pineCanopyMid.count = tCount;
      pineCanopyTop.count = tCount;
      boulderMesh.count = Math.floor(placedBoulders * Math.min(1, ratio + 0.15));
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
