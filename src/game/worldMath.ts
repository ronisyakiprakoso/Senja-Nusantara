import type { IslandDef } from './types';

export const WORLD_BOUND_RADIUS = 235;
export const WATER_LEVEL = 0;

export const ISLANDS: IslandDef[] = [
  {
    id: 'mercusuar',
    name: 'Pulau Mercusuar',
    biome: 'harbor',
    x: 0,
    z: 0,
    radius: 30,
    height: 11.5,
    roughness: 0.35,
    ridgeAngle: 0.4,
    beaconOffset: [-6, -9],
    beaconTitle: 'Suar Pelabuhan',
    colorTint: 0x5ea66b,
  },
  {
    id: 'candi',
    name: 'Bukit Candi',
    biome: 'candi',
    x: 96,
    z: -62,
    radius: 36,
    height: 20,
    roughness: 0.4,
    ridgeAngle: 1.15,
    beaconOffset: [4, -3],
    beaconTitle: 'Suar Bukit Candi',
    colorTint: 0x6c9c56,
  },
  {
    id: 'kawah',
    name: 'Kawah Merah',
    biome: 'volcano',
    x: -102,
    z: -80,
    radius: 40,
    height: 30,
    roughness: 0.55,
    ridgeAngle: 2.3,
    beaconOffset: [16, 15],
    beaconTitle: 'Suar Kawah Merah',
    colorTint: 0x4f4847,
  },
  {
    id: 'bakau',
    name: 'Teluk Bakau',
    biome: 'lagoon',
    x: 92,
    z: 88,
    radius: 33,
    height: 13.5,
    roughness: 0.32,
    ridgeAngle: -0.65,
    beaconOffset: [-9, -8],
    beaconTitle: 'Suar Teluk Bakau',
    colorTint: 0x4e9b77,
  },
  {
    id: 'puncak',
    name: 'Puncak Awan',
    biome: 'highland',
    x: -88,
    z: 96,
    radius: 35,
    height: 26,
    roughness: 0.45,
    ridgeAngle: 0.85,
    beaconOffset: [10, -10],
    beaconTitle: 'Suar Puncak Awan',
    colorTint: 0x6a9d76,
  },
];

export interface SeaStackDef {
  x: number;
  z: number;
  radius: number;
  height: number;
  seed: number;
}

// Natural boundary & scenic rock stacks around the open archipelago
export const SEA_STACKS: SeaStackDef[] = [
  // Scenic inner rock stacks
  { x: 46, z: -28, radius: 7.5, height: 11, seed: 11 },
  { x: -46, z: -42, radius: 8.5, height: 14, seed: 23 },
  { x: 44, z: 54, radius: 6.5, height: 9.5, seed: 37 },
  { x: -48, z: 48, radius: 7.8, height: 12.5, seed: 51 },
  { x: 12, z: -102, radius: 9.5, height: 17, seed: 67 },
  { x: -6, z: 108, radius: 8.8, height: 14.5, seed: 83 },
  { x: 142, z: 12, radius: 11, height: 19, seed: 97 },
  { x: -145, z: 8, radius: 12, height: 22, seed: 113 },
  // Outer natural perimeter ring of jagged sea karsts
  ...Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2 + Math.sin(i * 2.17) * 0.14;
    const dist = 248 + Math.sin(i * 3.13) * 18;
    return {
      x: Math.cos(a) * dist,
      z: Math.sin(a) * dist,
      radius: 14 + (i % 4) * 5.5,
      height: 18 + (i % 5) * 8.5,
      seed: 200 + i * 17,
    };
  }),
];

export const ROCK_ARCH = {
  x: 50,
  z: 18,
  angle: -1.14, // Exact perpendicular span across the escape corridor (24.5m clear opening!)
  span: 32,
  height: 19,
};

export interface PearlSpawn {
  id: string;
  x: number;
  z: number;
}

// 12 scenic Sun Pearls strung across sea lanes, through the rock arch, and near coves
export const PEARL_SPAWNS: PearlSpawn[] = [
  { id: 'p1', x: 24, z: 24 },
  { id: 'p2', x: 50, z: 18 }, // Right inside the Rock Arch!
  { id: 'p3', x: 66, z: -24 },
  { id: 'p4', x: 122, z: -30 },
  { id: 'p5', x: 62, z: -92 },
  { id: 'p6', x: 12, z: -76 },
  { id: 'p7', x: -58, z: -84 },
  { id: 'p8', x: -132, z: -36 },
  { id: 'p9', x: -56, z: 6 },
  { id: 'p10', x: -48, z: 86 },
  { id: 'p11', x: 28, z: 96 },
  { id: 'p12', x: 62, z: 66 },
];

/** Deterministic fast 2D pseudo-noise */
function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x: number, z: number, octaves = 3): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return value;
}

/** Exact shared terrain heightfield (seabed is negative, land is positive). */
export function islandHeightContribution(x: number, z: number, isl: IslandDef): number {
  const dx = x - isl.x;
  const dz = z - isl.z;
  const ca = Math.cos(isl.ridgeAngle);
  const sa = Math.sin(isl.ridgeAngle);
  const lx = dx * ca - dz * sa;
  const lz = dx * sa + dz * ca;

  const warp = (fbm(dx * 0.045 + isl.x * 0.1, dz * 0.045 + isl.z * 0.1, 2) - 0.5) * 0.34;
  const nd = Math.hypot(lx * 0.96, lz * 1.04) / (isl.radius * (1 + warp));

  if (nd > 1.45) return -14;

  const falloff = Math.max(0, 1 - nd * nd);
  let h = Math.pow(falloff, 1.38) * isl.height;

  const ridge = fbm(x * 0.08 + 13.7, z * 0.08 - 7.3, 3) - 0.45;
  h += ridge * isl.roughness * isl.height * Math.max(0, 1 - nd * 0.9);

  if (isl.biome === 'volcano' && nd < 0.36) {
    const bowl = 1 - nd / 0.36;
    h -= bowl * bowl * 9.5;
  }

  if (isl.biome === 'candi') {
    if (h > 3.5) {
      const step = 3.2;
      const quant = Math.floor(h / step) * step;
      h = quant + (h - quant) * 0.42;
    }
  }

  if (isl.biome === 'lagoon') {
    const coveDx = x - (isl.x - 15);
    const coveDz = z - (isl.z - 12);
    const coveD = Math.hypot(coveDx, coveDz);
    if (coveD < 14) {
      const t = 1 - coveD / 14;
      h -= t * t * 7.5;
    }
  }

  const sub = nd > 0.92 ? -((nd - 0.92) * 18) : 0;
  return h + sub - 0.8;
}

export function groundHeightAt(x: number, z: number): number {
  let maxH = -10.5;
  for (let i = 0; i < ISLANDS.length; i++) {
    const h = islandHeightContribution(x, z, ISLANDS[i]);
    if (h > maxH) maxH = h;
  }
  return maxH;
}

/** Smooth normalized water shallowness (0 = deep ocean, 1 = shore/beach) */
export function shoreFactorAt(x: number, z: number): number {
  const h = groundHeightAt(x, z);
  return Math.max(0, Math.min(1, (h + 7.5) / 8.0));
}

/** Multi-directional wave elevation synced with the ocean GLSL shader */
export function seaWaveHeightAt(x: number, z: number, time: number): number {
  const w1 = Math.sin(x * 0.055 + z * 0.032 + time * 1.15) * 0.32;
  const w2 = Math.sin(-x * 0.038 + z * 0.068 + time * 0.88 + 1.4) * 0.24;
  const w3 = Math.cos(x * 0.11 - z * 0.09 + time * 1.55 + 0.7) * 0.11;
  return w1 + w2 + w3;
}

/** Estimate surface normal of waves for pitch/roll buoyancy */
export function seaWaveNormalAt(
  x: number,
  z: number,
  time: number
): { nx: number; nz: number } {
  const e = 1.1;
  const hx = seaWaveHeightAt(x + e, z, time) - seaWaveHeightAt(x - e, z, time);
  const hz = seaWaveHeightAt(x, z + e, time) - seaWaveHeightAt(x, z - e, time);
  return { nx: -hx / (2 * e), nz: -hz / (2 * e) };
}

/** Find nearest named island region */
export function nearestIslandName(x: number, z: number): string {
  let best = ISLANDS[0];
  let bestDist = Infinity;
  for (let i = 0; i < ISLANDS.length; i++) {
    const isl = ISLANDS[i];
    const d = Math.hypot(x - isl.x, z - isl.z) - isl.radius;
    if (d < bestDist) {
      bestDist = d;
      best = isl;
    }
  }
  return bestDist < 34 ? best.name : 'Lautan Nusantara';
}

export interface BeaconAnchor {
  island: IslandDef;
  x: number;
  y: number;
  z: number;
  activateDist: number;
}

export function getBeaconAnchors(): BeaconAnchor[] {
  return ISLANDS.map((isl) => {
    const bx = isl.x + isl.beaconOffset[0];
    const bz = isl.z + isl.beaconOffset[1];
    const by = Math.max(2.2, groundHeightAt(bx, bz));
    return {
      island: isl,
      x: bx,
      y: by,
      z: bz,
      activateDist: isl.radius + 17,
    };
  });
}

/** Smooth collision pushback matching exact Three.js world transforms (no invisible hitboxes!) */
export function resolveBoatObstacles(
  x: number,
  z: number,
  boatRadius: number
): { x: number; z: number; hit: boolean; nx: number; nz: number } {
  let px = x;
  let pz = z;
  let hit = false;
  let outNx = 0;
  let outNz = 0;

  // Keep off shallow beach edge (tight match to visible waterline)
  const h = groundHeightAt(px, pz);
  const minClearH = 0.05;
  if (h > minClearH) {
    const e = 1.2;
    const gx = groundHeightAt(px + e, pz) - groundHeightAt(px - e, pz);
    const gz = groundHeightAt(px, pz + e) - groundHeightAt(px, pz - e);
    const len = Math.hypot(gx, gz) || 1;
    const nx = -gx / len;
    const nz = -gz / len;
    const push = (h - minClearH) * 1.15 + 0.18;
    px += nx * push;
    pz += nz * push;
    outNx += nx;
    outNz += nz;
    hit = true;
  }

  // Tight sea-stack rock collisions matching visible shoreline base
  for (let i = 0; i < SEA_STACKS.length; i++) {
    const s = SEA_STACKS[i];
    const dx = px - s.x;
    const dz = pz - s.z;
    const d = Math.hypot(dx, dz);
    const minD = s.radius * 0.72 + boatRadius;
    if (d < minD) {
      const nx = d > 0.001 ? dx / d : 1;
      const nz = d > 0.001 ? dz / d : 0;
      px = s.x + nx * minD;
      pz = s.z + nz * minD;
      outNx += nx;
      outNz += nz;
      hit = true;
    }
  }

  // FIXED: Exact Three.js rotation.y transform of local (+X, 0, 0) is (cos(angle), 0, -sin(angle))!
  // Previously used (-sin, cos), which put invisible cylinders right inside the open channel!
  const archAxisX = Math.cos(ROCK_ARCH.angle);
  const archAxisZ = -Math.sin(ROCK_ARCH.angle);
  for (const side of [-1, 1]) {
    const pilX = ROCK_ARCH.x + archAxisX * (ROCK_ARCH.span * 0.54) * side;
    const pilZ = ROCK_ARCH.z + archAxisZ * (ROCK_ARCH.span * 0.54) * side;
    const dx = px - pilX;
    const dz = pz - pilZ;
    const d = Math.hypot(dx, dz);
    const minD = 3.5 + boatRadius; // Matches actual visual rock column radius cleanly!
    if (d < minD) {
      const nx = d > 0.001 ? dx / d : archAxisX * side;
      const nz = d > 0.001 ? dz / d : archAxisZ * side;
      px = pilX + nx * minD;
      pz = pilZ + nz * minD;
      outNx += nx;
      outNz += nz;
      hit = true;
    }
  }

  // Soft outer horizon boundary
  const distFromCenter = Math.hypot(px, pz);
  if (distFromCenter > WORLD_BOUND_RADIUS) {
    const nx = -px / distFromCenter;
    const nz = -pz / distFromCenter;
    px = -nx * WORLD_BOUND_RADIUS;
    pz = -nz * WORLD_BOUND_RADIUS;
    outNx += nx;
    outNz += nz;
    hit = true;
  }

  const nLen = Math.hypot(outNx, outNz);
  return {
    x: px,
    z: pz,
    hit,
    nx: nLen > 0.001 ? outNx / nLen : 0,
    nz: nLen > 0.001 ? outNz / nLen : 0,
  };
}
