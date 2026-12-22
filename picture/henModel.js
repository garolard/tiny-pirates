// @ts-check
// A voxel hen, beak toward +Z: what the Cluckerbuss fires (game/cannons.js) and what runs about on the deck it hit (game/ships.js).
import { VoxelGrid, meshVoxels } from './voxel.js';
import { HEN } from './palette.js';

const SIZE = 0.15;   // meters per voxel: a big hen, so it reads at 8 art pixels a meter

/** The hen's geometry, its feet at y = 0 (or its middle, for one in flight) @param {{ flying?: boolean }} [o] */
export function henGeometry({ flying = false } = {}) {
  const g = new VoxelGrid();
  g.box(-1, 1, -1, 1, 2, 1, HEN.body);
  g.box(0, 3, -2, 0, 3, -2, HEN.wing);           // tail, cocked up
  g.box(-1, 2, -2, 1, 2, -2, HEN.wing);
  g.box(0, 3, 1, 0, 4, 1, HEN.body);             // neck and head
  g.set(0, 5, 1, HEN.comb);
  g.set(0, 4, 2, HEN.beak);
  g.set(0, 3, 2, HEN.comb);
  if (flying) for (const s of [-1, 1]) g.box(s * 2, 2, -1, s * 3, 2, 0, HEN.wing);   // wings out
  else for (const s of [-1, 1]) { g.set(s * 2, 2, 0, HEN.wing); g.set(s, 0, 0, HEN.beak); }
  return meshVoxels(g, { size: SIZE, origin: [0.5, flying ? 2.5 : 0, 0.5] });
}
