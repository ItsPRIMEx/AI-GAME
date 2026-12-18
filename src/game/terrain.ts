export type SurfaceType = 'grass' | 'road' | 'stone' | 'wood' | 'water';

export interface CylinderCollider {
  x: number;
  z: number;
  radius: number;
  maxY?: number;
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY?: number;
}

export const WORLD_PLAYABLE_RADIUS = 76;
export const WATER_LEVEL = -0.75;

/**
 * Computes distance from a point (x, z) to the winding mountain river centerline.
 * River flows roughly from West (-90, 12) across the valley to East (90, -14).
 */
export function riverCenterZ(x: number): number {
  return Math.sin(x * 0.045) * 8.5 - x * 0.08 + 2.0;
}

/**
 * Road path factor (0 = far from road, 1 = on road).
 * Connects Research Lodge (-24, 18) -> Stone Bridge (0, 2) -> Watchtower (18, -14) -> Ridge Shrine (-6, -48).
 */
export function roadProximity(x: number, z: number): number {
  const segments: Array<[number, number, number, number]> = [
    [-24, 18, -6, 10],
    [-6, 10, 0, 2],
    [0, 2, 8, -7],
    [8, -7, 18, -14],
    [8, -7, 2, -28],
    [2, -28, -6, -48],
    [-24, 18, -28, 3],
  ];

  let minDist = 999;
  for (const [ax, az, bx, bz] of segments) {
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
    const px = ax + t * dx;
    const pz = az + t * dz;
    const d = Math.hypot(x - px, z - pz);
    if (d < minDist) minDist = d;
  }

  return Math.max(0, 1 - Math.max(0, minDist - 1.6) / 2.2);
}

/**
 * Analytical terrain height (without bridge deck override).
 */
export function terrainHeightAt(x: number, z: number): number {
  // Gentle rolling valley floor
  let h =
    Math.sin(x * 0.042) * Math.cos(z * 0.038) * 1.45 +
    Math.sin(x * 0.09 + 1.2) * Math.sin(z * 0.08) * 0.45 +
    Math.cos((x + z) * 0.03) * 0.65;

  // Flatten Outpost Watchtower plateau around (18, -14)
  const dTower = Math.hypot(x - 18, z + 14);
  if (dTower < 14) {
    const blend = Math.max(0, Math.min(1, (14 - dTower) / 6));
    h = h * (1 - blend) + 1.35 * blend;
  }

  // Flatten Research Lodge plateau around (-24, 18)
  const dLodge = Math.hypot(x + 24, z - 18);
  if (dLodge < 14) {
    const blend = Math.max(0, Math.min(1, (14 - dLodge) / 6));
    h = h * (1 - blend) + 1.1 * blend;
  }

  // Elevate Northern Monolith Shrine ridge around (-6, -48)
  const dShrine = Math.hypot(x + 6, z + 48);
  if (dShrine < 22) {
    const ridgeBoost = Math.max(0, Math.cos((dShrine / 22) * (Math.PI * 0.5))) * 5.2;
    h += ridgeBoost;
  }

  // Flatten Ruined Bastion outcrop around (36, -34)
  const dRuins = Math.hypot(x - 36, z + 34);
  if (dRuins < 13) {
    const blend = Math.max(0, Math.min(1, (13 - dRuins) / 5));
    h = h * (1 - blend) + 2.4 * blend;
  }

  // Carve central river gorge
  const rz = riverCenterZ(x);
  const riverDist = Math.abs(z - rz);
  if (riverDist < 9.5) {
    const carve = Math.cos((riverDist / 9.5) * (Math.PI * 0.5));
    h -= carve * carve * 3.1;
  }

  // Raise perimeter alpine mountain ring beyond playable radius
  const radial = Math.hypot(x, z);
  if (radial > WORLD_PLAYABLE_RADIUS - 6) {
    const rimT = (radial - (WORLD_PLAYABLE_RADIUS - 6)) / 42;
    const mountainNoise =
      1 + 0.35 * Math.sin(Math.atan2(z, x) * 7 + radial * 0.05) + 0.2 * Math.cos(x * 0.08 - z * 0.07);
    h += rimT * rimT * 24 * mountainNoise;
  }

  return h;
}

/**
 * Checks whether (x, z) is on the Arched Stone Bridge spanning the river at x in [-4.2, 4.2], z in [-5.8, 9.8]
 */
export function bridgeDeckHeightAt(x: number, z: number): number | null {
  // Bridge runs roughly along Z from z = -5.5 to z = 9.5 centered at x = 0, width 4.6
  if (Math.abs(x) <= 2.35 && z >= -5.6 && z <= 9.6) {
    const t = (z - 2.0) / 7.6; // -1 to 1 around z=2 (river center at x=0 is z=2)
    const arch = Math.max(0, 1 - t * t) * 1.15;
    return 0.85 + arch;
  }
  return null;
}

/**
 * Checks whether (x, z) is on the Hydro-Station Wooden Pier around (-28, 3)
 */
export function pierDeckHeightAt(x: number, z: number): number | null {
  if (x >= -33 && x <= -23 && z >= 1.2 && z <= 6.2) {
    return 0.45;
  }
  return null;
}

/**
 * Returns authoritative walkable ground height at (x, z).
 */
export function groundHeightAt(x: number, z: number): number {
  const th = terrainHeightAt(x, z);
  const bh = bridgeDeckHeightAt(x, z);
  if (bh !== null && bh > th) return bh;
  const ph = pierDeckHeightAt(x, z);
  if (ph !== null && ph > th) return ph;
  return th;
}

export function getSurfaceAt(x: number, z: number): SurfaceType {
  if (bridgeDeckHeightAt(x, z) !== null) return 'stone';
  if (pierDeckHeightAt(x, z) !== null) return 'wood';
  const h = terrainHeightAt(x, z);
  if (h < WATER_LEVEL + 0.08) return 'water';
  if (roadProximity(x, z) > 0.38) return 'road';
  if (Math.hypot(x - 18, z + 14) < 5.5 || Math.hypot(x + 6, z + 48) < 7.5 || Math.hypot(x - 36, z + 34) < 6) {
    return 'stone';
  }
  if (Math.hypot(x + 24, z - 18) < 5.5) return 'wood';
  return 'grass';
}

export class CollisionWorld {
  public cylinders: CylinderCollider[] = [];
  public boxes: BoxCollider[] = [];

  public addCylinder(x: number, z: number, radius: number, maxY?: number) {
    this.cylinders.push({ x, z, radius, maxY });
  }

  public addBox(minX: number, maxX: number, minZ: number, maxZ: number, maxY?: number) {
    this.boxes.push({ minX, maxX, minZ, maxZ, maxY });
  }

  /**
   * Resolves horizontal sliding collisions against trees, rocks, buildings, and playable perimeter.
   */
  public resolvePlayer(pos: { x: number; y: number; z: number }, playerRadius = 0.45) {
    // 1. Playable valley perimeter
    const dist = Math.hypot(pos.x, pos.z);
    if (dist > WORLD_PLAYABLE_RADIUS) {
      const s = WORLD_PLAYABLE_RADIUS / dist;
      pos.x *= s;
      pos.z *= s;
    }

    // 2. Cylinder colliders (trees, rocks, pillars, NPCs)
    for (let i = 0; i < this.cylinders.length; i++) {
      const c = this.cylinders[i];
      if (c.maxY !== undefined && pos.y > c.maxY) continue;
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minD = c.radius + playerRadius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.00001) {
        const d = Math.sqrt(dSq);
        const push = (minD - d) / d;
        pos.x += dx * push;
        pos.z += dz * push;
      }
    }

    // 3. AABB colliders (buildings, walls, bridge parapets)
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (b.maxY !== undefined && pos.y > b.maxY) continue;
      const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < playerRadius * playerRadius) {
        if (dSq > 0.00001) {
          const d = Math.sqrt(dSq);
          const overlap = playerRadius - d;
          pos.x += (dx / d) * overlap;
          pos.z += (dz / d) * overlap;
        } else {
          // Inside box fallback: push out along nearest edge
          const left = Math.abs(pos.x - b.minX);
          const right = Math.abs(b.maxX - pos.x);
          const front = Math.abs(pos.z - b.minZ);
          const back = Math.abs(b.maxZ - pos.z);
          const minEdge = Math.min(left, right, front, back);
          if (minEdge === left) pos.x = b.minX - playerRadius;
          else if (minEdge === right) pos.x = b.maxX + playerRadius;
          else if (minEdge === front) pos.z = b.minZ - playerRadius;
          else pos.z = b.maxZ + playerRadius;
        }
      }
    }
  }
}
