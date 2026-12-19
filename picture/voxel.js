// @ts-check
// A tiny voxel mesher: a set of colored cells -> one BufferGeometry with only the outer faces, flat normals and vertex colors.
// meshColumns does the same for a height map (island terrain), far faster than a VoxelGrid of that size.
import { THREE } from 'threedog';
import { GLASS, WINDOW } from './palette.js';

const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], shade: 0.92 },
  { n: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], shade: 0.92 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1.0 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.7 },
  { n: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], shade: 0.96 },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], shade: 0.96 },
];

/** A grid of voxels keyed by integer cell. set() overwrites, so later layers paint over earlier ones. */
export class VoxelGrid {
  constructor() { /** @type {Map<string, number>} */ this.cells = new Map(); }
  /** @param {number} x @param {number} y @param {number} z @param {number} color */
  set(x, y, z, color) { this.cells.set(`${x},${y},${z}`, color); }
  /** @param {number} x @param {number} y @param {number} z */
  has(x, y, z) { return this.cells.has(`${x},${y},${z}`); }
  /** @param {number} x @param {number} y @param {number} z */
  remove(x, y, z) { this.cells.delete(`${x},${y},${z}`); }
  /** Fill a box (inclusive) */
  box(x0, y0, z0, x1, y1, z1, color) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) this.set(x, y, z, color);
  }
}

/** Small stable hash for per-voxel color jitter */
function hash3(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/**
 * @param {VoxelGrid} grid
 * @param {{ size: number, origin?: [number, number, number], jitter?: number }} opts  size: meters per voxel; origin: the cell that lands at (0,0,0)
 */
export function meshVoxels(grid, { size, origin = [0, 0, 0], jitter = 0.06 }) {
  const pos = [], nor = [], col = [], lamps = [], idx = [];
  const c = new THREE.Color();
  for (const [key, color] of grid.cells) {
    const [x, y, z] = key.split(',').map(Number);
    const j = 1 + (hash3(x, y, z) - 0.5) * 2 * jitter;
    for (const f of FACES) {
      if (grid.has(x + f.n[0], y + f.n[1], z + f.n[2])) continue;
      c.setHex(color, THREE.SRGBColorSpace);
      const k = f.shade * j;
      const base = pos.length / 3;
      for (const v of f.c) {
        pos.push((x + v[0] - origin[0]) * size, (y + v[1] - origin[1]) * size, (z + v[2] - origin[2]) * size);
        nor.push(...f.n);
        lamps.push(color === GLASS ? 1 : color === WINDOW ? 0.62 : 0);
        col.push(c.r * k, c.g * k, c.b * k);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('lamp', new THREE.Float32BufferAttribute(lamps, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/**
 * Columns of voxels from a height map, for terrain too large for VoxelGrid: one top face per column and side faces only where a neighbor is lower.
 * heights[i + j * w] is the top cell (y) of column (x0 + i, z0 + j), or NaN for no column; every column starts at `bottom`.
 * color(x, y, z, top) picks a cell's color (top: the cell is the column's highest).
 * @param {{ x0: number, z0: number, w: number, d: number, heights: Float32Array, bottom: number, size: number, jitter?: number,
 *   color: (x: number, y: number, z: number, top: boolean) => number }} o
 */
export function meshColumns({ x0, z0, w, d, heights, bottom, size, jitter = 0.1, color }) {
  const pos = [], nor = [], col = [], idx = [];
  const c = new THREE.Color();
  const at = (i, j) => (i < 0 || j < 0 || i >= w || j >= d ? NaN : heights[i + j * w]);
  const quad = (f, x, y, z, hex) => {
    c.setHex(hex, THREE.SRGBColorSpace);
    const k = f.shade * (1 + (hash3(x, y, z) - 0.5) * 2 * jitter);
    const base = pos.length / 3;
    for (const v of f.c) {
      pos.push((x + v[0]) * size, (y + v[1]) * size, (z + v[2]) * size);
      nor.push(...f.n);
      col.push(c.r * k, c.g * k, c.b * k);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
    const h = heights[i + j * w];
    if (Number.isNaN(h)) continue;
    const x = x0 + i, z = z0 + j;
    quad(FACES[2], x, h, z, color(x, h, z, true));
    for (const f of [FACES[0], FACES[1], FACES[4], FACES[5]]) {
      const n = at(i + f.n[0], j + f.n[2]);
      for (let y = Math.max(bottom, Number.isNaN(n) ? bottom : n + 1); y <= h; y++) quad(f, x, y, z, color(x, y, z, y === h));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('lamp', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
