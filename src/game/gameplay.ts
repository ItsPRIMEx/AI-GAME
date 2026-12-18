import * as THREE from 'three';
import { groundHeightAt } from './terrain';
import { ProceduralTextures } from './textures';
import { InventoryItem, MissionObjective } from './types';

export interface CollectibleItem {
  id: string;
  name: string;
  category: 'quest' | 'consumable' | 'relic';
  description: string;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  collected: boolean;
}

export interface SupplyCrate {
  id: string;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  opened: boolean;
}

export interface DebrisParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

export interface PulseWaveVfx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export function createCollectibles(scene: THREE.Scene, textures: ProceduralTextures): CollectibleItem[] {
  const cellMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.6,
    roughness: 0.2,
    metalness: 0.4,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc2934b,
    map: textures.metal.map,
    roughness: 0.3,
    metalness: 0.88,
  });
  const relicMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.7,
  });

  const defs: Array<{
    id: string;
    name: string;
    category: 'quest' | 'consumable' | 'relic';
    description: string;
    x: number;
    z: number;
  }> = [
    {
      id: 'cell_bridge',
      name: 'Hydro Power Cell (Alpha)',
      category: 'quest',
      description: 'High-capacity lithium capacitor salvaged near the Arched Stone Bridge.',
      x: 3.4,
      z: 10.6,
    },
    {
      id: 'cell_pier',
      name: 'Hydro Power Cell (Beta)',
      category: 'quest',
      description: 'Sealed auxiliary cell found beside the river hydro dock.',
      x: -24.5,
      z: 4.8,
    },
    {
      id: 'cell_lodge',
      name: 'Hydro Power Cell (Gamma)',
      category: 'quest',
      description: 'Reserve power core stored outside the Research Lodge porch.',
      x: -19.2,
      z: 16.2,
    },
    {
      id: 'transponder_core',
      name: 'Relay Transponder Core',
      category: 'quest',
      description: 'Encrypted orbital transceiver recovered from the Eastern Bastion ruins.',
      x: 36.0,
      z: -33.5,
    },
    {
      id: 'relic_compass',
      name: 'Surveyor Brass Astrolabe',
      category: 'relic',
      description: 'Pre-storm brass valley alignment instrument.',
      x: -16.5,
      z: -24.0,
    },
  ];

  return defs.map((d) => {
    const group = new THREE.Group();
    const gy = groundHeightAt(d.x, d.z);
    group.position.set(d.x, gy + 0.55, d.z);

    if (d.id === 'transponder_core' || d.category === 'relic') {
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), d.category === 'relic' ? relicMat : cellMat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 20), brassMat);
      group.add(core, ring);
    } else {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.44, 10), cellMat);
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 10), brassMat);
      capTop.position.y = 0.24;
      const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 10), brassMat);
      capBot.position.y = -0.24;
      group.add(body, capTop, capBot);
    }

    scene.add(group);
    return {
      id: d.id,
      name: d.name,
      category: d.category,
      description: d.description,
      mesh: group,
      pos: new THREE.Vector3(d.x, gy + 0.55, d.z),
      collected: false,
    };
  });
}

export function createSupplyCrates(scene: THREE.Scene, textures: ProceduralTextures): SupplyCrate[] {
  const crateMat = new THREE.MeshStandardMaterial({
    map: textures.wood.map,
    bumpMap: textures.wood.bumpMap,
    bumpScale: 0.04,
    roughness: 0.8,
  });
  const braceMat = new THREE.MeshStandardMaterial({
    color: 0x3b444f,
    map: textures.metal.map,
    roughness: 0.4,
    metalness: 0.8,
  });

  const coords: Array<[string, number, number]> = [
    ['crate_tower', 13.5, -16.5],
    ['crate_lodge', -20.5, 22.8],
    ['crate_road', 6.5, -19.5],
    ['crate_ruins', 33.2, -31.8],
    ['crate_ridge', -12.0, -39.5],
  ];

  return coords.map(([id, x, z]) => {
    const group = new THREE.Group();
    const gy = groundHeightAt(x, z);
    group.position.set(x, gy, z);

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), crateMat);
    box.position.y = 0.475;
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 1.0), braceMat);
    strap.position.y = 0.475;
    group.add(strap);

    scene.add(group);
    return {
      id,
      mesh: group,
      pos: new THREE.Vector3(x, gy, z),
      opened: false,
    };
  });
}

export function spawnCrateDebris(
  pos: THREE.Vector3,
  scene: THREE.Scene,
  debris: DebrisParticle[],
  colorHex = 0x6b4b32,
) {
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85 });
  const geo = new THREE.BoxGeometry(0.18, 0.14, 0.18);
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos.x + (Math.random() - 0.5) * 0.6, pos.y + 0.5, pos.z + (Math.random() - 0.5) * 0.6);
    scene.add(m);
    debris.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 5.5, 2.5 + Math.random() * 3.5, (Math.random() - 0.5) * 5.5),
      life: 1.4,
    });
  }
}

export function spawnPulseWave(pos: THREE.Vector3, scene: THREE.Scene, waves: PulseWaveVfx[]) {
  const geo = new THREE.RingGeometry(0.25, 0.55, 28);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos.x, pos.y + 0.45, pos.z);
  scene.add(mesh);
  waves.push({ mesh, life: 0.38, maxLife: 0.38 });
}

export function getActiveObjective(state: {
  missionStage: number;
  cellsCollected: number;
  turbineOnline: boolean;
  hasTransponder: boolean;
  shrineAligned: boolean;
  relayOnline: boolean;
}): MissionObjective {
  if (state.missionStage === 0) {
    return {
      id: 'obj_vance',
      act: 1,
      title: 'Report to Outpost Seven',
      description: 'Speak with Commander Elena Vance near the Watchtower.',
      targetLabel: 'Commander Vance',
      targetPosition: [15.5, 1.5, -11.0],
      completed: false,
    };
  }
  if (!state.turbineOnline && state.cellsCollected < 3) {
    return {
      id: 'obj_cells',
      act: 1,
      title: `Salvage Power Cells (${state.cellsCollected}/3)`,
      description: 'Search the Arched Bridge, Hydro Pier, and Research Lodge for 3 Power Cells.',
      targetLabel: 'Hydro Pier / Valley Cells',
      targetPosition: [-24.5, 0.8, 4.8],
      completed: false,
    };
  }
  if (!state.turbineOnline) {
    return {
      id: 'obj_turbine',
      act: 1,
      title: 'Restart Hydro-Turbine',
      description: 'Deliver the 3 Power Cells to Engineer Kira Sato on the Hydro Pier.',
      targetLabel: 'Kira Sato (Hydro Pier)',
      targetPosition: [-26.0, 0.6, 4.5],
      completed: false,
    };
  }
  if (!state.hasTransponder) {
    return {
      id: 'obj_transponder',
      act: 2,
      title: 'Recover Transponder Core',
      description: 'Retrieve the Relay Transponder Core from the Eastern Bastion ruins (avoid or stun Sentinel Drones).',
      targetLabel: 'Eastern Bastion Ruins',
      targetPosition: [36.0, 2.5, -33.5],
      completed: false,
    };
  }
  if (!state.shrineAligned) {
    return {
      id: 'obj_shrine',
      act: 3,
      title: 'Align Northern Monolith Shrine',
      description: 'Ascend the northern ridge and harmonize the Monolith Shrine [E].',
      targetLabel: 'Monolith Shrine',
      targetPosition: [-6.0, 6.2, -48.0],
      completed: false,
    };
  }
  if (!state.relayOnline) {
    return {
      id: 'obj_relay',
      act: 3,
      title: 'Activate Watchtower Comms Relay',
      description: 'Return to Outpost Watchtower and activate the Comms Relay Console [E].',
      targetLabel: 'Watchtower Relay Console',
      targetPosition: [18.0, 2.0, -11.0],
      completed: false,
    };
  }
  return {
    id: 'obj_complete',
    act: 3,
    title: 'Outpost Seven Restored',
    description: 'All valley systems operational. Continue exploring Ashenvale or adjust time & weather.',
    targetLabel: 'Free Roam',
    targetPosition: [18.0, 2.0, -14.0],
    completed: true,
  };
}

export function createStarterInventory(): InventoryItem[] {
  return [
    {
      id: 'medkit',
      name: 'Alpine Field Medkit',
      category: 'consumable',
      description: 'Restores +45 Health immediately. Press [Q] in the field.',
      quantity: 2,
    },
  ];
}
