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

// shortcut: pack signed 16-bit cells to avoid six neighbor strings per voxel, widen the key if the map outgrows that range.
const cellKey = (x, y, z) => (x * 65536 + y) * 65536 + z;

/** A grid of voxels keyed by integer cell. set() overwrites, so later layers paint over earlier ones. */
export class VoxelGrid {
  constructor() { /** @type {Map<number, {x: number, y: number, z: number, color: number}>} */ this.cells = new Map(); }
  /** @param {number} x @param {number} y @param {number} z @param {number} color */
  set(x, y, z, color) { this.cells.set(cellKey(x, y, z), { x, y, z, color }); }
  /** @param {number} x @param {number} y @param {number} z */
  has(x, y, z) { return this.cells.has(cellKey(x, y, z)); }
  /** @param {number} x @param {number} y @param {number} z */
  remove(x, y, z) { this.cells.delete(cellKey(x, y, z)); }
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

// Keep one record per exposed face until we know the exact vertex count, then write straight into the final buffers.
function meshFaces(faces, size, origin, jitter) {
  const count = faces.length * 4;
  const pos = new THREE.Float32BufferAttribute(count * 3, 3);
  const nor = new THREE.Float32BufferAttribute(count * 3, 3);
  const col = new THREE.Float32BufferAttribute(count * 3, 3);
  const lamps = new THREE.Float32BufferAttribute(count, 1);
  const Index = count > 65535 ? Uint32Array : Uint16Array;
  const idx = new Index(faces.length * 6);
  const c = new THREE.Color();
  let i = 0, j = 0;
  for (const { f, x, y, z, color } of faces) {
    c.setHex(color, THREE.SRGBColorSpace);
    const k = f.shade * (1 + (hash3(x, y, z) - 0.5) * 2 * jitter);
    idx[j++] = i; idx[j++] = i + 1; idx[j++] = i + 2;
    idx[j++] = i; idx[j++] = i + 2; idx[j++] = i + 3;
    for (const v of f.c) {
      pos.setXYZ(i, (x + v[0] - origin[0]) * size, (y + v[1] - origin[1]) * size, (z + v[2] - origin[2]) * size);
      nor.setXYZ(i, f.n[0], f.n[1], f.n[2]);
      col.setXYZ(i, c.r * k, c.g * k, c.b * k);
      lamps.setX(i, color === GLASS ? 1 : color === WINDOW ? 0.62 : 0);
      i++;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', pos);
  g.setAttribute('normal', nor);
  g.setAttribute('color', col);
  g.setAttribute('lamp', lamps);
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * @param {VoxelGrid} grid
 * @param {{ size: number, origin?: [number, number, number], jitter?: number }} opts  size: meters per voxel; origin: the cell that lands at (0,0,0)
 */
export function meshVoxels(grid, { size, origin = [0, 0, 0], jitter = 0.06 }) {
  const faces = [];
  for (const { x, y, z, color } of grid.cells.values()) {
    for (const f of FACES) {
      if (!grid.has(x + f.n[0], y + f.n[1], z + f.n[2])) faces.push({ f, x, y, z, color });
    }
  }
  return meshFaces(faces, size, origin, jitter);
}

/**
 * Columns of voxels from a height map, for terrain too large for VoxelGrid: one top face per column and side faces only where a neighbor is lower.
 * heights[i + j * w] is the top cell (y) of column (x0 + i, z0 + j), or NaN for no column; every column starts at `bottom`.
 * color(x, y, z, top) picks a cell's color (top: the cell is the column's highest).
 * @param {{ x0: number, z0: number, w: number, d: number, heights: Float32Array, bottom: number, size: number, jitter?: number,
 *   color: (x: number, y: number, z: number, top: boolean) => number }} o
 */
export function meshColumns({ x0, z0, w, d, heights, bottom, size, jitter = 0.1, color }) {
  const faces = [];
  const sides = [FACES[0], FACES[1], FACES[4], FACES[5]];
  const at = (i, j) => (i < 0 || j < 0 || i >= w || j >= d ? NaN : heights[i + j * w]);
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
    const h = heights[i + j * w];
    if (Number.isNaN(h)) continue;
    const x = x0 + i, z = z0 + j;
    faces.push({ f: FACES[2], x, y: h, z, color: color(x, h, z, true) });
    for (const f of sides) {
      const n = at(i + f.n[0], j + f.n[2]);
      for (let y = Math.max(bottom, Number.isNaN(n) ? bottom : n + 1); y <= h; y++) {
        faces.push({ f, x, y, z, color: color(x, y, z, y === h) });
      }
    }
  }
  return meshFaces(faces, size, [0, 0, 0], jitter);
}
