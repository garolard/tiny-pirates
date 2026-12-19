// @ts-check
import { HARBOR, PIERS, LIGHTHOUSE, STORES } from '../game/coast.js';
import { GLASS, WINDOW } from './palette.js';
import { VoxelGrid, meshVoxels } from './voxel.js';

const SIZE = 0.4, timber = 0x683923, brass = 0xf6b343, stone = 0x706077;
const cell = n => Math.round(n / SIZE);
export const QUAY_LAMPS = PIERS.map(pier => ({
  x: pier.x + Math.sign(pier.x - LIGHTHOUSE.x) * SIZE * 3, z: pier.z - pier.halfLength - SIZE * 3,
}));

// Whitewashed stores with tiled gables, shutters and a striped market awning.
function storehouse(g, x, z, roof, wall) {
  g.box(x - 6, 6, z - 4, x + 6, 13, z + 4, wall);
  for (const i of [-6, 6]) g.box(x + i, 7, z + 4, x + i, 13, z + 4, timber);
  for (const i of [-4, 4]) g.box(x + i - 1, 9, z + 4, x + i, 11, z + 4, WINDOW);
  g.box(x - 1, 7, z + 4, x + 1, 11, z + 4, timber);
  for (let i = 0; i <= 5; i++) {
    g.box(x - 7, 13 + i, z - 5 + i, x + 7, 13 + i, z + 5 - i, i === 5 ? brass : roof);
  }
  for (const i of [-5, 5]) g.box(x + i, 9, z + 5, x + i, 10, z + 5, GLASS);
  for (let i = -4; i <= 4; i++) {
    const stripe = i & 1 ? 0xfff0ce : roof;
    g.box(x + i, 12, z + 5, x + i, 12, z + 7, stripe);
    g.set(x + i, 11, z + 7, stripe);
  }
}

function lighthouse(g, x, z) {
  for (let y = 7; y <= 34; y++) {
    const r = y < 10 || y === 27 ? 5 : y < 18 ? 4 : y < 28 ? 3 : y < 32 ? 2 : 35 - y;
    const color = y < 10 || y === 27 ? stone : y >= 28 && y < 32 ? GLASS
      : y >= 32 || (y >= 15 && y < 19) || y >= 24 ? 0xd83931 : 0xffedc5;
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      if (i * i + j * j <= r * r + 1) g.set(x + i, y, z + j, color);
    }
  }
  for (const y of [12, 21]) g.box(x, y, z + (y < 18 ? 4 : 3), x, y + 1, z + (y < 18 ? 4 : 3), 0x203042);
  for (const i of [-2, 2]) g.box(x + i, 28, z + 1, x + i, 31, z + 1, timber);
  g.box(x, 35, z, x, 37, z, brass);
}

export function buildHarbor(palm) {
  const g = new VoxelGrid();
  const cx = cell(HARBOR[0].x), cz = cell(HARBOR[0].z);
  for (let i = -49; i <= 49; i++) for (let j = -31; j <= 39; j++) {
    const x = cx + i, z = cz + j;
    let depth = -Infinity;
    for (const l of HARBOR) depth = Math.max(depth, l.radius - Math.hypot(x * SIZE - l.x, z * SIZE - l.z));
    depth += 0.36 * Math.sin(i * 0.43) + 0.28 * Math.sin(j * 0.61);
    if (depth < -1.6) continue;
    const h = Math.min(6, Math.floor(depth * 2.3));
    g.box(x, -5, z, x, h, z, h < 1 ? 0xd99860 : 0xffdc90);
    if (h === 6) g.set(x, h, z, depth < 3.3 ? 0xb9ce4a : 0x74b336);
  }
  lighthouse(g, cell(LIGHTHOUSE.x), cell(LIGHTHOUSE.z));
  for (const { x, z, roof, wall } of STORES) storehouse(g, cell(x), cell(z), roof, wall);
  for (const [x, z, h, lean] of [[-19,-7,11,-3], [-31,11,14,-4], [-24,8,10,3], [26,10,13,4], [31,17,9,3], [-4,-19,10,-3]]) {
    palm(g, cx + x, cz + z, h, lean);
  }
  // Stone quay with stairs down to the wooden fingers.
  g.box(cx - 16, -5, cz + 17, cx + 16, 5, cz + 23, stone);
  g.box(cx - 16, 6, cz + 17, cx + 16, 6, cz + 23, 0xd8b686);
  for (const lamp of QUAY_LAMPS) {
    const x = cell(lamp.x), z = cell(lamp.z);
    g.box(x, 7, z, x, 10, z, timber);
    g.box(x, 11, z, x, 12, z, GLASS);
    g.set(x, 13, z, stone);
  }
  for (const pier of PIERS) {
    const x = cell(pier.x), start = cell(pier.z - pier.halfLength), end = cell(pier.z + pier.halfLength);
    for (let z = start; z < end; z++) {
      const h = Math.max(3, 6 - (z - start));
      g.box(x - 3, h - 1, z, x + 2, h, z, z % 2 ? 0xc88440 : 0xe7a25b);
      if ((end - z) % 6 === 1) for (const edge of [x - 3, x + 2]) {
        g.box(edge, -5, z, edge, h + 1, z, timber);
        g.set(edge, h + 2, z, GLASS);
      }
    }
    for (const [dx, dz] of [[-2, 7], [0, 10], [-2, 15]]) {
      g.box(x + dx, 4, start + dz, x + dx + 1, 5, start + dz + 1, timber);
      g.box(x + dx, 6, start + dz, x + dx + 1, 6, start + dz + 1, brass);
    }
  }
  return meshVoxels(g, { size: SIZE, origin: [0.5, 0, 0.5], jitter: 0.085 });
}
