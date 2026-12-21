// @ts-check
// Land: the archipelago's islands (sim/archipelago.js) and the harbor at the middle of the sea. Plain data shared by the server and the browser:
// COLLIDERS is every solid piece (game/coast.js gives it to the engine's colliders, sim/land.js answers the same questions without the engine).
import { ISLANDS, ARENA } from './archipelago.js';

export { ARENA, ISLANDS };

// A sheltered inlet between two headlands. Piers run north-south, with a clear berth between them.
export const HARBOR = [
  { x: 22, z: -21, radius: 11.6 },
  { x: 11.6, z: -14, radius: 7.6 },
  { x: 32.4, z: -14, radius: 7.6 },
];
export const LIGHTHOUSE = { x: 22.4, z: -25.6 };
export const STORES = [
  { x: 18, z: -20, roof: 0xc3462c, wall: 0xffde9d },
  { x: 25.6, z: -18.4, roof: 0x23818c, wall: 0xf5c871 },
  { x: 27.2, z: -24.4, roof: 0xb43e2d, wall: 0xffedbd },
];
export const PIERS = [17.2, 26.8].map(x => ({ x, z: -6, radius: 1.2, halfLength: 5.6 }));
export const GUN_HEIGHT = 4.875;
export const BATTERIES = [
  { x: 8.4, z: -10, bearing: -1.05 },
  { x: 35.6, z: -10, bearing: 1.05 },
  ...ISLANDS.flatMap(isle => isle.batteries),
];
/** Every circle of land: islands, then the harbor's headlands */
export const SHORES = [...ISLANDS.flatMap(isle => isle.circles.map(({ x, z, r }) => ({ x, z, radius: r, height: isle.kind === 'small' ? 2.8 : 3.6 }))),
  ...HARBOR.map(l => ({ ...l, height: 2.8 }))];
const LAND = [...SHORES.map(({ x, z, radius }) => ({ x, z, radius, halfLength: 0 })), ...PIERS];

/**
 * Every solid piece of the world: circles stand on y = 0 and rise `height`; boxes are axis-aligned, `size` = [x, height, z], from y up.
 * @type {({ shape: 'circle', x: number, z: number, radius: number, height: number } | { shape: 'box', x: number, z: number, size: number[], y: number })[]}
 */
export const COLLIDERS = [
  ...SHORES.map(({ x, z, radius, height }) => ({ shape: /** @type {'circle'} */ ('circle'), x, z, radius, height })),
  { shape: 'circle', ...LIGHTHOUSE, radius: 1.5, height: 14 },
  ...BATTERIES.map(({ x, z }) => ({ shape: /** @type {'circle'} */ ('circle'), x, z, radius: 2.35, height: 3.75 })),
  ...STORES.map(({ x, z }) => ({ shape: /** @type {'box'} */ ('box'), x, z, size: [5.2, 6.8, 3.6], y: 0 })),
  ...PIERS.map(({ x, z, radius, halfLength }) => ({ shape: /** @type {'box'} */ ('box'), x, z, size: [2 * radius, 3.6, 2 * halfLength], y: -2 })),
];

// Project the hull out along the beach normal. Keep tangential drift so glancing blows slide.
export function beach(sh) {
  const fx = Math.sin(sh.h), fz = Math.cos(sh.h);
  // An old save can overlap several parts of the inlet. Resolve those together before drawing.
  for (let pass = 0; pass < 6; pass++) {
    let moved = false;
    for (const land of LAND) {
      const radius = land.radius + sh.beam / 2;
      const half = Math.max(0, land.halfLength - land.radius);
      if (Math.abs(sh.x - land.x) > radius + sh.length / 2 || Math.abs(sh.z - land.z) > radius + half + sh.length / 2) continue;
      for (const along of [0, sh.length / 3, -sh.length / 3]) {
        const dx = sh.x + along * fx - land.x;
        const offset = sh.z + along * fz - land.z;
        const dz = offset - Math.max(-half, Math.min(half, offset));
        const d = Math.hypot(dx, dz);
        if (d >= radius) continue;
        moved = true;
        const nx = d ? dx / d : 1, nz = d ? dz / d : 0;
        sh.x += nx * (radius - d + 0.001);
        sh.z += nz * (radius - d + 0.001);
        const closing = Math.min(0, sh.vx * nx + sh.vz * nz);
        sh.vx -= closing * nx;
        sh.vz -= closing * nz;
        const into = fx * nx + fz * nz;
        if (into * sh.speed < 0) sh.speed *= 1 - into * into;
      }
    }
    if (!moved) return true;
  }
  return false;
}

/** Distance to the nearest beach over the whole sea, baked once: meters, negative on land, capped at FAR. One cell per RES meters, rows along z. */
export const FIELD = { HALF: 512, RES: 2, FAR: 48 };
let field = /** @type {Float32Array | null} */ (null);
export function coastField() {
  if (field) return field;
  const { HALF, RES, FAR } = FIELD, n = (2 * HALF) / RES;
  field = new Float32Array(n * n).fill(FAR);
  for (const { x, z, radius } of SHORES) {
    const i0 = Math.max(0, Math.floor((x - radius - FAR + HALF) / RES)), i1 = Math.min(n - 1, Math.ceil((x + radius + FAR + HALF) / RES));
    const j0 = Math.max(0, Math.floor((z - radius - FAR + HALF) / RES)), j1 = Math.min(n - 1, Math.ceil((z + radius + FAR + HALF) / RES));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(i * RES - HALF - x, j * RES - HALF - z) - radius;
      if (d < field[j * n + i]) field[j * n + i] = d;
    }
  }
  return field;
}
