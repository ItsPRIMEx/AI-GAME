import * as THREE from 'three';
import { HumanoidRig, animateHumanoid, createHumanoidRig } from './character';
import { CollisionWorld, groundHeightAt } from './terrain';
import { ProceduralTextures } from './textures';
import { DialogueNode } from './types';

export interface NpcActor {
  id: string;
  name: string;
  role: string;
  rig: HumanoidRig;
  homePos: THREE.Vector3;
  waypoints: THREE.Vector3[];
  waypointIndex: number;
  waitTimer: number;
  waveTimer: number;
  currentSpeed: number;
  yaw: number;
  getDialogue: (ctx: {
    missionStage: number;
    cellsCollected: number;
    turbineOnline: boolean;
    dronesDisabled: number;
    shrineAligned: boolean;
    relayOnline: boolean;
  }) => Record<string, DialogueNode>;
}

export interface SentinelDrone {
  id: string;
  group: THREE.Group;
  opticMat: THREE.MeshStandardMaterial;
  scanCone: THREE.Mesh;
  rotorRing: THREE.Mesh;
  waypoints: THREE.Vector3[];
  waypointIndex: number;
  pos: THREE.Vector3;
  disabled: boolean;
  alertLevel: number; // 0 to 1
  fireCooldown: number;
  hitFlash: number;
}

export interface DroneProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
}

export function createNpcs(
  scene: THREE.Scene,
  textures: ProceduralTextures,
  collision: CollisionWorld,
): NpcActor[] {
  const specs: Array<{
    id: string;
    name: string;
    role: string;
    coatColor: string;
    pantsColor: string;
    hairColor: string;
    skinTone: string;
    prop: 'clipboard' | 'wrench' | 'staff' | 'none';
    waypoints: Array<[number, number]>;
    getDialogue: NpcActor['getDialogue'];
  }> = [
    {
      id: 'vance',
      name: 'Commander Elena Vance',
      role: 'Outpost Seven Lead',
      coatColor: '#2d3f4d',
      pantsColor: '#1f262e',
      hairColor: '#3b2820',
      skinTone: '#d9b196',
      prop: 'clipboard',
      waypoints: [
        [15.2, -10.5],
        [18.5, -9.8],
        [14.0, -13.2],
      ],
      getDialogue: (ctx): Record<string, DialogueNode> => {
        if (ctx.relayOnline) {
          return {
            root: {
              id: 'root',
              speaker: 'Commander Elena Vance',
              role: 'Outpost Seven Lead',
              text: 'The valley relay is transmitting clean telemetry across the coast. You brought Outpost Seven back from the dark, Mercer.',
              choices: [{ label: 'Keep patrol steady.', action: 'close' }],
            },
          };
        }
        if (ctx.shrineAligned) {
          return {
            root: {
              id: 'root',
              speaker: 'Commander Elena Vance',
              role: 'Outpost Seven Lead',
              text: 'Signal lock from the northern monolith is registering on my slate! Step up to the Watchtower Relay Console right behind me to bring the array online.',
              choices: [{ label: 'Heading to the console now.', action: 'close' }],
            },
          };
        }
        if (ctx.turbineOnline) {
          return {
            root: {
              id: 'root',
              speaker: 'Commander Elena Vance',
              role: 'Outpost Seven Lead',
              text: 'Power from the hydro-turbine is flowing, but rogue Sentinel Drones on the northern ridge are jamming our frequencies. Disable them with your Arc Pulse or sneak past in crouch, then align the Monolith Shrine.',
              choices: [
                { label: 'Accept ridge recon orders.', action: 'accept_act2' },
                { label: 'Any tactical advice?', nextNodeId: 'advice' },
              ],
            },
            advice: {
              id: 'advice',
              speaker: 'Commander Elena Vance',
              role: 'Outpost Seven Lead',
              text: 'Crouching [C] cuts your optical signature in half. Your Arc Pulse [Left Click] disrupts their core in two clean hits. Check supply crates for spare medkits.',
              choices: [{ label: 'Understood, Commander.', action: 'accept_act2' }],
            },
          };
        }
        return {
          root: {
            id: 'root',
            speaker: 'Commander Elena Vance',
            role: 'Outpost Seven Lead',
            text: 'Glad you made it through the pass, Ranger Mercer. Last night’s geomagnetic surge knocked out our hydro-turbine and scrambled the perimeter drones. Can you salvage 3 Power Cells and help Kira restart the turbine?',
            choices: [
              { label: 'I will recover the Power Cells.', action: 'accept_act1' },
              { label: 'Where were the cells last seen?', nextNodeId: 'locations' },
            ],
          },
          locations: {
            id: 'locations',
            speaker: 'Commander Elena Vance',
            role: 'Outpost Seven Lead',
            text: 'One near the Arched Bridge south of here, one down at the Hydro Pier, and one by the Research Lodge across the river. Kira Sato is waiting on the pier.',
            choices: [{ label: 'On my way.', action: 'accept_act1' }],
          },
        };
      },
    },
    {
      id: 'kira',
      name: 'Kira Sato',
      role: 'Hydro-Power Engineer',
      coatColor: '#a6572b',
      pantsColor: '#262b33',
      hairColor: '#16181f',
      skinTone: '#e0bc9f',
      prop: 'wrench',
      waypoints: [
        [-25.6, 4.2],
        [-27.2, 5.1],
      ],
      getDialogue: (ctx) => {
        if (ctx.turbineOnline) {
          return {
            root: {
              id: 'root',
              speaker: 'Kira Sato',
              role: 'Hydro-Power Engineer',
              text: 'Listen to that waterwheel hum! Grid voltage is steady across the bridge and watchtower. Need a quick battery top-off?',
              choices: [
                { label: 'Patch up my field suit (+Health).', action: 'heal' },
                { label: 'All good, Kira.', action: 'close' },
              ],
            },
          };
        }
        if (ctx.cellsCollected >= 3) {
          return {
            root: {
              id: 'root',
              speaker: 'Kira Sato',
              role: 'Hydro-Power Engineer',
              text: 'You found all three Power Cells! Hand them over and stand clear while I engage the main intake gate.',
              choices: [{ label: 'Install Power Cells and restart turbine.', action: 'complete_turbine' }],
            },
          };
        }
        return {
          root: {
            id: 'root',
            speaker: 'Kira Sato',
            role: 'Hydro-Power Engineer',
            text: `The intake gate seized up when the capacitors blew. I need 3 salvaged Power Cells (${ctx.cellsCollected}/3 found) before I can spin the turbine back up.`,
            choices: [{ label: 'I will bring the remaining cells.', action: 'close' }],
          },
        };
      },
    },
    {
      id: 'thorne',
      name: 'Dr. Marcus Thorne',
      role: 'Atmospheric Researcher',
      coatColor: '#525f52',
      pantsColor: '#31353b',
      hairColor: '#8d949c',
      skinTone: '#d4a98f',
      prop: 'clipboard',
      waypoints: [
        [-21.0, 21.8],
        [-19.0, 19.5],
        [-23.5, 22.4],
      ],
      getDialogue: (ctx) => ({
        root: {
          id: 'root',
          speaker: 'Dr. Marcus Thorne',
          role: 'Atmospheric Researcher',
          text: ctx.shrineAligned
            ? 'Fascinating! The basalt monolith on the northern ridge harmonized with the watchtower harmonics the moment you aligned it.'
            : 'The valley weather shifts rapidly after geomagnetic surges. Watch the mist and rain fronts—and don’t underestimate the basalt shrine north of the river.',
          choices: [
            { label: 'Request field medkit calibration (+Health).', action: 'heal' },
            { label: 'Thank you, Doctor.', action: 'close' },
          ],
        },
      }),
    },
    {
      id: 'rowan',
      name: 'Old Rowan',
      role: 'Valley Pathwarden',
      coatColor: '#69533e',
      pantsColor: '#2e2a26',
      hairColor: '#c4c9cf',
      skinTone: '#cfa184',
      prop: 'staff',
      waypoints: [
        [-3.2, 11.2],
        [4.2, -7.2],
        [1.8, -16.5],
      ],
      getDialogue: (ctx) => ({
        root: {
          id: 'root',
          speaker: 'Old Rowan',
          role: 'Valley Pathwarden',
          text:
            ctx.dronesDisabled > 0
              ? 'Heard the crackle of your Arc Lance echoing down from the ridge. Good—those iron eyes have been stalking the shrine stones all week.'
              : 'Keep low near the eastern ruins and northern ridge, traveler. Automated Sentinel Drones still sweep those hills with red optics.',
          choices: [{ label: 'Safe trails, Rowan.', action: 'close' }],
        },
      }),
    },
  ];

  return specs.map((spec) => {
    const rig = createHumanoidRig(
      {
        coatColor: spec.coatColor,
        pantsColor: spec.pantsColor,
        hairColor: spec.hairColor,
        skinTone: spec.skinTone,
        hasPack: spec.id === 'rowan',
        packStyle: 'recon',
        prop: spec.prop,
      },
      textures,
      false,
    );

    const wps = spec.waypoints.map(([x, z]) => new THREE.Vector3(x, groundHeightAt(x, z), z));
    rig.root.position.copy(wps[0]);
    scene.add(rig.root);

    // Subtle soft collision radius so player walks around NPCs naturally
    collision.addCylinder(wps[0].x, wps[0].z, 0.35);

    return {
      id: spec.id,
      name: spec.name,
      role: spec.role,
      rig,
      homePos: wps[0].clone(),
      waypoints: wps,
      waypointIndex: 1 % wps.length,
      waitTimer: 2,
      waveTimer: 0,
      currentSpeed: 0,
      yaw: 0,
      getDialogue: spec.getDialogue,
    };
  });
}

export function updateNpcs(
  npcs: NpcActor[],
  playerPos: THREE.Vector3,
  isDialogueOpenWithId: string | null,
  dt: number,
  time: number,
) {
  for (const npc of npcs) {
    const pos = npc.rig.root.position;
    const distToPlayer = pos.distanceTo(playerPos);
    const inConversation = isDialogueOpenWithId === npc.id;

    let targetSpeed = 0;
    let targetYaw = npc.yaw;
    let lookYaw = 0;

    if (inConversation || distToPlayer < 4.5) {
      // Turn gently to face player and acknowledge presence
      const dx = playerPos.x - pos.x;
      const dz = playerPos.z - pos.z;
      const faceYaw = Math.atan2(dx, dz);
      targetYaw = faceYaw;
      if (distToPlayer < 6.5 && npc.waveTimer <= 0 && !inConversation && Math.sin(time * 0.7) > 0.992) {
        npc.waveTimer = 1.1;
      }
      lookYaw = 0;
    } else if (npc.waypoints.length > 1) {
      if (npc.waitTimer > 0) {
        npc.waitTimer -= dt;
      } else {
        const target = npc.waypoints[npc.waypointIndex];
        const dx = target.x - pos.x;
        const dz = target.z - pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.45) {
          npc.waypointIndex = (npc.waypointIndex + 1) % npc.waypoints.length;
          npc.waitTimer = 3.0 + Math.random() * 2.5;
        } else {
          targetSpeed = 1.55;
          targetYaw = Math.atan2(dx, dz);
          pos.x += (dx / d) * targetSpeed * dt;
          pos.z += (dz / d) * targetSpeed * dt;
          pos.y = groundHeightAt(pos.x, pos.z);
        }
      }
    }

    if (npc.waveTimer > 0) npc.waveTimer = Math.max(0, npc.waveTimer - dt);
    npc.currentSpeed = THREE.MathUtils.lerp(npc.currentSpeed, targetSpeed, 1 - Math.exp(-8 * dt));

    // Smooth shortest-angle yaw interpolation
    let diff = targetYaw - npc.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    npc.yaw += diff * (1 - Math.exp(-7 * dt));
    npc.rig.root.rotation.y = npc.yaw;

    animateHumanoid(npc.rig, {
      time,
      dt,
      speed: npc.currentSpeed,
      isGrounded: true,
      isCrouching: false,
      isSprinting: false,
      attackTimer: 0,
      waveTimer: npc.waveTimer,
      lookYaw,
    });
  }
}

export function createSentinelDrones(scene: THREE.Scene, textures: ProceduralTextures): SentinelDrone[] {
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x2a313a,
    map: textures.metal.map,
    roughness: 0.35,
    metalness: 0.85,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x5c6672,
    roughness: 0.4,
    metalness: 0.75,
  });

  const patrolDefs: Array<{ id: string; points: Array<[number, number]> }> = [
    {
      id: 'drone_ridge_west',
      points: [
        [-14, -36],
        [-2, -32],
        [-10, -43],
      ],
    },
    {
      id: 'drone_ridge_north',
      points: [
        [2, -46],
        [-14, -47],
        [-6, -39],
      ],
    },
    {
      id: 'drone_ruins_east',
      points: [
        [30, -30],
        [40, -38],
        [26, -24],
      ],
    },
  ];

  return patrolDefs.map((def) => {
    const group = new THREE.Group();

    // Composite 6-part drone silhouette
    const chassis = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 1), hullMat);
    chassis.scale.set(1.2, 0.72, 1.35);
    chassis.castShadow = true;
    group.add(chassis);

    const visorShell = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.45), trimMat);
    visorShell.position.set(0, 0.04, 0.34);
    group.add(visorShell);

    const opticMat = new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xff2a1f,
      emissiveIntensity: 2.4,
      roughness: 0.15,
    });
    const optic = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), opticMat);
    optic.position.set(0, 0.04, 0.54);
    group.add(optic);

    const rotorRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.045, 6, 20), trimMat);
    rotorRing.rotation.x = Math.PI / 2;
    rotorRing.position.y = 0.28;
    group.add(rotorRing);

    [-0.65, 0.65].forEach((fx) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.48), hullMat);
      fin.position.set(fx, -0.05, -0.1);
      fin.rotation.z = fx > 0 ? -0.25 : 0.25;
      group.add(fin);
    });

    const scanMat = new THREE.MeshBasicMaterial({
      color: 0xff4d3b,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const scanCone = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4.2, 12, 1, true), scanMat);
    scanCone.position.set(0, -1.8, 1.3);
    scanCone.rotation.x = -Math.PI / 3.4;
    group.add(scanCone);

    const wps = def.points.map(([x, z]) => new THREE.Vector3(x, groundHeightAt(x, z) + 2.35, z));
    group.position.copy(wps[0]);
    scene.add(group);

    return {
      id: def.id,
      group,
      opticMat,
      scanCone,
      rotorRing,
      waypoints: wps,
      waypointIndex: 1,
      pos: wps[0].clone(),
      disabled: false,
      alertLevel: 0,
      fireCooldown: 1.5,
      hitFlash: 0,
    };
  });
}

export function updateSentinelDrones(
  drones: SentinelDrone[],
  projectiles: DroneProjectile[],
  scene: THREE.Scene,
  playerPos: THREE.Vector3,
  isCrouching: boolean,
  dt: number,
  time: number,
  onPlayerHit: (damage: number) => void,
  onDroneFireAudio: (pos: THREE.Vector3) => void,
) {
  for (const d of drones) {
    if (d.disabled) {
      // Rest on ground tilted with dark optic
      const gy = groundHeightAt(d.pos.x, d.pos.z) + 0.35;
      d.pos.y = THREE.MathUtils.lerp(d.pos.y, gy, 1 - Math.exp(-6 * dt));
      d.group.position.copy(d.pos);
      d.group.rotation.z = THREE.MathUtils.lerp(d.group.rotation.z, 0.55, 1 - Math.exp(-5 * dt));
      d.scanCone.visible = false;
      d.opticMat.emissiveIntensity = 0.05;
      d.opticMat.color.setHex(0x222830);
      continue;
    }

    d.rotorRing.rotation.z += dt * 7.5;
    if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt * 4);

    const dist = d.pos.distanceTo(playerPos);
    const detectRange = isCrouching ? 8.5 : 15.5;

    if (dist < detectRange) {
      d.alertLevel = Math.min(1, d.alertLevel + dt * 1.4);
    } else {
      d.alertLevel = Math.max(0, d.alertLevel - dt * 0.55);
    }

    const hoverBob = Math.sin(time * 2.8 + d.pos.x) * 0.16;

    if (d.alertLevel > 0.35) {
      // Track player and strafe slightly
      const dx = playerPos.x - d.pos.x;
      const dz = playerPos.z - d.pos.z;
      const targetYaw = Math.atan2(dx, dz);
      let diff = targetYaw - d.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      d.group.rotation.y += diff * (1 - Math.exp(-6 * dt));

      if (dist > 7.5) {
        const horizLen = Math.max(0.01, Math.hypot(dx, dz));
        d.pos.x += (dx / horizLen) * 3.1 * dt;
        d.pos.z += (dz / horizLen) * 3.1 * dt;
      }
      d.pos.y = groundHeightAt(d.pos.x, d.pos.z) + 2.3 + hoverBob;

      // Fire warning/plasma bolt when fully alerted
      d.fireCooldown -= dt;
      if (d.alertLevel > 0.85 && d.fireCooldown <= 0 && dist < 17) {
        d.fireCooldown = 2.2;
        const projMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xff5533 }),
        );
        const start = d.pos.clone().add(new THREE.Vector3(0, -0.1, 0));
        const aimTarget = playerPos.clone().add(new THREE.Vector3(0, 1.05, 0));
        const dir = aimTarget.sub(start).normalize();
        projMesh.position.copy(start);
        scene.add(projMesh);
        projectiles.push({
          mesh: projMesh,
          pos: start,
          vel: dir.multiplyScalar(17.5),
          life: 2.2,
        });
        onDroneFireAudio(d.pos);
      }
    } else {
      // Patrol waypoints
      const wp = d.waypoints[d.waypointIndex];
      const dx = wp.x - d.pos.x;
      const dz = wp.z - d.pos.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.8) {
        d.waypointIndex = (d.waypointIndex + 1) % d.waypoints.length;
      } else {
        d.pos.x += (dx / len) * 2.4 * dt;
        d.pos.z += (dz / len) * 2.4 * dt;
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - d.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        d.group.rotation.y += diff * (1 - Math.exp(-4 * dt));
      }
      d.pos.y = groundHeightAt(d.pos.x, d.pos.z) + 2.3 + hoverBob;
    }

    d.group.position.copy(d.pos);
    d.opticMat.emissive.setHex(d.hitFlash > 0 ? 0x38bdf8 : d.alertLevel > 0.35 ? 0xff2200 : 0xf59e0b);
    d.opticMat.emissiveIntensity = 1.6 + d.alertLevel * 1.8 + d.hitFlash * 2.0;
    (d.scanCone.material as THREE.MeshBasicMaterial).color.setHex(
      d.alertLevel > 0.35 ? 0xff3b30 : 0xf59e0b,
    );
  }

  // Update active plasma projectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    p.pos.addScaledVector(p.vel, dt);
    p.mesh.position.copy(p.pos);

    const hitDist = p.pos.distanceTo(
      new THREE.Vector3(playerPos.x, playerPos.y + 1.0, playerPos.z),
    );
    if (hitDist < 0.72) {
      onPlayerHit(14);
      scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
      projectiles.splice(i, 1);
      continue;
    }

    if (p.life <= 0 || p.pos.y < groundHeightAt(p.pos.x, p.pos.z)) {
      scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
      projectiles.splice(i, 1);
    }
  }
}
