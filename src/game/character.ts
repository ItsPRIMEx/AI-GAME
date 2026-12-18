import * as THREE from 'three';
import { ProceduralTextures } from './textures';

export interface HumanoidAppearance {
  coatColor: string;
  pantsColor?: string;
  hairColor: string;
  skinTone: string;
  hasPack?: boolean;
  packStyle?: 'expedition' | 'recon';
  prop?: 'lance' | 'clipboard' | 'wrench' | 'staff' | 'none';
  scale?: number;
}

export interface HumanoidRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  eyelidL: THREE.Mesh;
  eyelidR: THREE.Mesh;
  armL: THREE.Group;
  forearmL: THREE.Group;
  armR: THREE.Group;
  forearmR: THREE.Group;
  legL: THREE.Group;
  shinL: THREE.Group;
  legR: THREE.Group;
  shinR: THREE.Group;
  backpack: THREE.Group;
  bedroll: THREE.Mesh;
  coatMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  lanceTipMat?: THREE.MeshStandardMaterial;
  flashlightSpot?: THREE.SpotLight;
  dispose: () => void;
}

export interface HumanoidAnimInput {
  time: number;
  dt: number;
  speed: number;
  isGrounded: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  attackTimer: number;
  waveTimer: number;
  lookYaw?: number;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHumanoidRig(
  appearance: HumanoidAppearance,
  textures: ProceduralTextures,
  isPlayer = false,
): HumanoidRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  const s = appearance.scale ?? 1.0;
  root.scale.setScalar(s);

  const coatMat = new THREE.MeshStandardMaterial({
    color: appearance.coatColor,
    map: textures.fabric.map,
    bumpMap: textures.fabric.bumpMap,
    bumpScale: 0.015,
    roughness: 0.82,
    metalness: 0.05,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: appearance.pantsColor ?? '#28303b',
    map: textures.fabric.map,
    roughness: 0.88,
    metalness: 0.04,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: '#2c221b',
    roughness: 0.58,
    metalness: 0.1,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#7c8794',
    map: textures.metal.map,
    roughness: 0.3,
    metalness: 0.85,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: appearance.skinTone,
    roughness: 0.62,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: appearance.hairColor,
    roughness: 0.72,
    metalness: 0.05,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.2 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x264866, roughness: 0.15 });
  disposables.push(coatMat, pantsMat, leatherMat, metalMat, skinMat, hairMat, eyeWhiteMat, irisMat);

  // Contact shadow disc
  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  root.add(shadowDisc);
  disposables.push(shadowTex, shadowMat, shadowDisc.geometry);

  // Pelvis (hip pivot at ~0.92m above ground)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.92, 0);
  root.add(pelvis);

  const hipMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.22), pantsMat);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.24), leatherMat);
  belt.position.y = 0.06;
  pelvis.add(belt);

  // Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.1, 0);
  pelvis.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.25), coatMat);
  chest.position.y = 0.24;
  chest.castShadow = true;
  torso.add(chest);

  const jacketSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.24), coatMat);
  jacketSkirt.position.y = -0.02;
  jacketSkirt.castShadow = true;
  torso.add(jacketSkirt);

  const chestStrap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.27), leatherMat);
  chestStrap.position.y = 0.28;
  chestStrap.rotation.z = 0.35;
  torso.add(chestStrap);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.08, 10), coatMat);
  collar.position.y = 0.49;
  torso.add(collar);

  // Backpack
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.25, -0.19);
  backpack.visible = appearance.hasPack !== false;
  const packMain = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.38, 0.16), leatherMat);
  packMain.castShadow = true;
  backpack.add(packMain);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.32, 10), coatMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.22, 0);
  bedroll.visible = appearance.packStyle !== 'recon';
  backpack.add(bedroll);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.38, 6), metalMat);
  antenna.position.set(0.11, 0.3, -0.03);
  backpack.add(antenna);
  torso.add(backpack);

  // Neck & Head (detailed face, nose, jaw, ears, eyes, hair)
  const neck = new THREE.Group();
  neck.position.set(0, 0.5, 0);
  torso.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), skinMat);
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.11, 0.01);
  neck.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 14), skinMat);
  cranium.position.y = 0.11;
  cranium.scale.set(0.92, 1.06, 1.0);
  cranium.castShadow = true;
  head.add(cranium);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.15), skinMat);
  jaw.position.set(0, 0.05, 0.025);
  head.add(jaw);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.05, 0.04), skinMat);
  nose.position.set(0, 0.095, 0.125);
  nose.rotation.x = -0.2;
  head.add(nose);

  [-0.115, 0.115].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), skinMat);
    ear.scale.set(0.5, 1.1, 0.8);
    ear.position.set(ex, 0.1, 0);
    head.add(ear);
  });

  // Eyes & Blink Eyelids
  const makeEye = (ex: number) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), eyeWhiteMat);
    sclera.position.set(ex, 0.115, 0.106);
    sclera.scale.set(1.1, 0.8, 0.6);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), irisMat);
    iris.position.set(ex, 0.115, 0.116);
    head.add(iris);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.011, 0.02), hairMat);
    brow.position.set(ex, 0.142, 0.112);
    head.add(brow);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.024, 0.025), skinMat);
    lid.position.set(ex, 0.126, 0.112);
    lid.scale.y = 0.05;
    head.add(lid);
    return lid;
  };
  const eyelidL = makeEye(-0.042);
  const eyelidR = makeEye(0.042);

  // Hair cap + front swept fringe + back hair
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hairCap.position.set(0, 0.122, -0.008);
  hairCap.rotation.x = -0.18;
  hairCap.castShadow = true;
  head.add(hairCap);

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.09), hairMat);
  hairBack.position.set(0, 0.09, -0.09);
  head.add(hairBack);

  // Arms (left & right articulated shoulder -> upper -> elbow -> forearm -> glove)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.26, 0.43, 0);
    torso.add(shoulder);

    const shoulderPad = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), coatMat);
    shoulder.add(shoulderPad);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.26, 8), coatMat);
    upperArm.position.y = -0.13;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.26, 0);
    shoulder.add(forearm);

    const lowerArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.24, 8), coatMat);
    lowerArmMesh.position.y = -0.12;
    lowerArmMesh.castShadow = true;
    forearm.add(lowerArmMesh);

    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.085, 0.075), leatherMat);
    glove.position.y = -0.26;
    forearm.add(glove);

    return { shoulder, forearm };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Optional Handheld Equipment / NPC Prop
  let lanceTipMat: THREE.MeshStandardMaterial | undefined;
  let flashlightSpot: THREE.SpotLight | undefined;

  if (appearance.prop === 'lance' || isPlayer) {
    const lanceGroup = new THREE.Group();
    lanceGroup.position.set(0, -0.28, 0.06);
    lanceGroup.rotation.x = Math.PI / 2;

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.42, 8), metalMat);
    lanceGroup.add(handle);

    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.08, 8), leatherMat);
    guard.position.y = 0.12;
    lanceGroup.add(guard);

    lanceTipMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    disposables.push(lanceTipMat);
    const emitterHead = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), lanceTipMat);
    emitterHead.position.y = 0.26;
    lanceGroup.add(emitterHead);

    rightArm.forearm.add(lanceGroup);

    // Tactical chest/shoulder flashlight
    flashlightSpot = new THREE.SpotLight(0xfff4de, 0, 28, Math.PI / 5.5, 0.45, 1.5);
    flashlightSpot.position.set(0.15, 0.4, 0.16);
    flashlightSpot.target.position.set(0.15, 0.1, 8.0);
    torso.add(flashlightSpot);
    torso.add(flashlightSpot.target);
  } else if (appearance.prop === 'clipboard') {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.28), leatherMat);
    board.position.set(0, -0.27, 0.1);
    rightArm.forearm.add(board);
  } else if (appearance.prop === 'wrench') {
    const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.035), metalMat);
    wrench.position.set(0, -0.27, 0.12);
    wrench.rotation.x = Math.PI / 2;
    rightArm.forearm.add(wrench);
  } else if (appearance.prop === 'staff') {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.45, 8), leatherMat);
    staff.position.set(0, -0.22, 0.08);
    staff.rotation.x = 0.15;
    rightArm.forearm.add(staff);
  }

  // Legs (hip -> thigh -> knee -> shin -> boot)
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.11, -0.05, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.068, 0.42, 9), pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Group();
    shin.position.set(0, -0.42, 0);
    hip.add(shin);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.12), leatherMat);
    kneePad.position.set(0, 0, 0.02);
    shin.add(kneePad);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.052, 0.36, 9), pantsMat);
    calf.position.y = -0.18;
    calf.castShadow = true;
    shin.add(calf);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.21), leatherMat);
    boot.position.set(0, -0.39, 0.035);
    boot.castShadow = true;
    shin.add(boot);

    return { hip, shin };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  return {
    root,
    pelvis,
    torso,
    neck,
    head,
    eyelidL,
    eyelidR,
    armL: leftArm.shoulder,
    forearmL: leftArm.forearm,
    armR: rightArm.shoulder,
    forearmR: rightArm.forearm,
    legL: leftLeg.hip,
    shinL: leftLeg.shin,
    legR: rightLeg.hip,
    shinR: rightLeg.shin,
    backpack,
    bedroll,
    coatMat,
    hairMat,
    skinMat,
    lanceTipMat,
    flashlightSpot,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function animateHumanoid(rig: HumanoidRig, input: HumanoidAnimInput) {
  const { time, dt, speed, isGrounded, isCrouching, isSprinting, attackTimer, waveTimer, lookYaw = 0 } = input;
  const damp = 1 - Math.exp(-14 * dt);

  // Periodic natural eye blink
  const blinkCycle = time % 4.2;
  const blink = blinkCycle > 4.02 ? Math.sin(((blinkCycle - 4.02) / 0.18) * Math.PI) : 0;
  rig.eyelidL.scale.y = 0.05 + blink * 0.95;
  rig.eyelidR.scale.y = 0.05 + blink * 0.95;

  const moveBlend = THREE.MathUtils.clamp(speed / 4.5, 0, 1);
  const strideFreq = isSprinting ? 11.5 : isCrouching ? 6.2 : 8.5;
  const phase = time * strideFreq;

  // Target poses
  let pelvisY = isCrouching ? 0.68 : 0.92;
  let torsoLean = isCrouching ? 0.34 : isSprinting ? 0.24 : moveBlend * 0.1;

  let legLAngle = 0;
  let legRAngle = 0;
  let shinLAngle = 0;
  let shinRAngle = 0;
  let armLAngle = 0;
  let armRAngle = 0;
  let forearmLAngle = -0.2;
  let forearmRAngle = -0.25;

  if (!isGrounded) {
    // Airborne jump pose
    pelvisY = 0.88;
    torsoLean = 0.15;
    legLAngle = -0.45;
    shinLAngle = 0.75;
    legRAngle = 0.28;
    shinRAngle = 0.45;
    armLAngle = -0.55;
    armRAngle = 0.35;
  } else if (speed > 0.25) {
    const amp = isCrouching ? 0.42 : isSprinting ? 0.82 : 0.56 * moveBlend;
    pelvisY += Math.abs(Math.sin(phase)) * (isSprinting ? 0.065 : 0.038);

    legLAngle = Math.sin(phase) * amp;
    legRAngle = Math.sin(phase + Math.PI) * amp;
    shinLAngle = Math.max(0, -Math.cos(phase)) * (isCrouching ? 0.95 : 0.75) + (isCrouching ? 0.45 : 0.05);
    shinRAngle = Math.max(0, -Math.cos(phase + Math.PI)) * (isCrouching ? 0.95 : 0.75) + (isCrouching ? 0.45 : 0.05);

    armLAngle = Math.sin(phase + Math.PI) * amp * 0.85;
    armRAngle = Math.sin(phase) * amp * 0.85;
    forearmLAngle = -0.35 - Math.max(0, Math.sin(phase + Math.PI)) * 0.45;
    forearmRAngle = -0.35 - Math.max(0, Math.sin(phase)) * 0.45;
  } else {
    // Idle breathing + weight shift
    pelvisY += Math.sin(time * 2.1) * 0.012;
    torsoLean += Math.sin(time * 2.1) * 0.02;
    if (isCrouching) {
      legLAngle = -0.55;
      shinLAngle = 1.05;
      legRAngle = -0.35;
      shinRAngle = 0.85;
    }
    armLAngle = Math.sin(time * 1.4) * 0.03;
    armRAngle = -Math.sin(time * 1.4) * 0.03;
  }

  // Arc Lance strike / pulse overlay
  if (attackTimer > 0) {
    const swing = Math.sin((1 - attackTimer / 0.32) * Math.PI);
    armRAngle = -1.45 * swing;
    forearmRAngle = -0.15;
    torsoLean += 0.18 * swing;
  }

  // NPC wave / gesture overlay
  if (waveTimer > 0) {
    armLAngle = -2.2 + Math.sin(time * 10) * 0.25;
    forearmLAngle = -0.55;
  }

  rig.pelvis.position.y = THREE.MathUtils.lerp(rig.pelvis.position.y, pelvisY, damp);
  rig.torso.rotation.x = THREE.MathUtils.lerp(rig.torso.rotation.x, torsoLean, damp);
  rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, THREE.MathUtils.clamp(lookYaw, -0.7, 0.7), damp);

  rig.legL.rotation.x = THREE.MathUtils.lerp(rig.legL.rotation.x, legLAngle, damp);
  rig.legR.rotation.x = THREE.MathUtils.lerp(rig.legR.rotation.x, legRAngle, damp);
  rig.shinL.rotation.x = THREE.MathUtils.lerp(rig.shinL.rotation.x, shinLAngle, damp);
  rig.shinR.rotation.x = THREE.MathUtils.lerp(rig.shinR.rotation.x, shinRAngle, damp);

  rig.armL.rotation.x = THREE.MathUtils.lerp(rig.armL.rotation.x, armLAngle, damp);
  rig.armR.rotation.x = THREE.MathUtils.lerp(rig.armR.rotation.x, armRAngle, damp);
  rig.forearmL.rotation.x = THREE.MathUtils.lerp(rig.forearmL.rotation.x, forearmLAngle, damp);
  rig.forearmR.rotation.x = THREE.MathUtils.lerp(rig.forearmR.rotation.x, forearmRAngle, damp);
}
