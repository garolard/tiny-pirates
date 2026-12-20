// @ts-check
// Floating loot as voxels: a rum barrel, a cargo crate and a treasure chest, at the ships' voxel size. game/loot.js asks for one by kind and only moves it.
import { THREE } from 'threedog';
import { VoxelGrid, meshVoxels } from './voxel.js';
import { VOXEL } from './shipModel.js';

const C = {
  stave: 0x8a4a26, staveDark: 0x5c2c1d, hoop: 0x3a2a2e, lid: 0xb0683a,
  crate: 0xc98b4c, crateDark: 0x8f5530, brand: 0x3c1f1c,
  chest: 0x6f3022, chestLight: 0xaa4e28, trim: 0xffbf4b, coin: 0xffe27a,
};

/** @param {VoxelGrid} g */
function barrel(g) {
  // A barrel floating on its side, staves along x, two dark hoops and lighter heads.
  for (let x = 0; x < 7; x++) for (let y = 0; y < 5; y++) for (let z = 0; z < 5; z++) {
    const dy = y - 2, dz = z - 2;
    const bulge = x === 0 || x === 6 ? 1.6 : 2.4;
    if (dy * dy + dz * dz > bulge * bulge) continue;
    const head = x === 0 || x === 6, hoop = x === 1 || x === 5;
    g.set(x, y, z, head ? C.lid : hoop ? C.hoop : (z + y) % 2 ? C.stave : C.staveDark);
  }
  return [3, 1, 2];
}

/** @param {VoxelGrid} g */
function crate(g) {
  g.box(0, 0, 0, 5, 4, 5, C.crate);
  // Dark edge battens and a branded lid.
  for (const [x, z] of [[0, 0], [5, 0], [0, 5], [5, 5]]) g.box(x, 0, z, x, 4, z, C.crateDark);
  g.box(0, 4, 0, 5, 4, 0, C.crateDark); g.box(0, 4, 5, 5, 4, 5, C.crateDark);
  g.box(0, 4, 0, 0, 4, 5, C.crateDark); g.box(5, 4, 0, 5, 4, 5, C.crateDark);
  g.box(2, 4, 2, 3, 4, 3, C.brand);
  return [2.5, 1, 2.5];
}

/** @param {VoxelGrid} g */
function chest(g) {
  g.box(0, 0, 0, 6, 2, 4, C.chest);
  g.box(0, 3, 0, 6, 4, 4, C.chestLight);   // the lid
  g.box(1, 5, 1, 5, 5, 3, C.chestLight);   // its rounded top
  for (const x of [0, 6]) g.box(x, 0, 0, x, 4, 4, C.trim);   // brass corners
  g.box(3, 2, 0, 3, 3, 0, C.trim);   // the lock
  g.box(2, 5, 2, 4, 5, 2, C.coin);   // coins spilling from the lid
  return [3, 1, 2];
}

const BUILD = { barrel, crate, chest };

/** One loot model, centered on its waterline @param {'barrel' | 'crate' | 'chest'} kind @param {THREE.Material} material */
export function buildLoot(kind, material) {
  const g = new VoxelGrid();
  const origin = /** @type {[number, number, number]} */ (BUILD[kind](g));
  const mesh = new THREE.Mesh(meshVoxels(g, { size: VOXEL, origin, jitter: 0.08 }), material);
  mesh.castShadow = true;
  mesh.name = 'loot-' + kind;
  return mesh;
}
