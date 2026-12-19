// @ts-check
import { THREE } from 'threedog';
import { VoxelGrid, meshVoxels } from './voxel.js';

import { buildHarbor } from './harbor.js';
import { ISLETS, SPACING } from '../game/coast.js';

function palm(grid, x, z, height, lean) {
  for (let y = 0; y <= height; y++) {
    grid.set(x + Math.round(lean * (y / height) ** 2), 5 + y, z, y % 3 ? 0x975028 : 0xcf8240);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + x;
    const length = i < 6 ? 8 : 5;
    for (let j = 0; j <= length; j++) {
      const px = x + lean + Math.round(Math.cos(a) * j), pz = z + Math.round(Math.sin(a) * j);
      const py = 5 + height + Math.round(j * 0.78 - j * j * 0.12);
      const color = [0x118348, 0x5dc434, 0x269538, 0x99db39][i % 4];
      grid.box(px, py, pz, px, py - 1, pz, color);
      if (j > 1 && j < length - 1) {
        for (const sign of [-1, 1]) grid.set(px + Math.round(Math.sin(a)) * sign, py - 1, pz - Math.round(Math.cos(a)) * sign, color);
      }
    }
  }
}

function island(seed, armed = false) {
  const grid = new VoxelGrid();
  for (let x = -24; x <= 24; x++) for (let z = -24; z <= 24; z++) {
    const d = Math.hypot(x, z * 1.18) + 1.6 * Math.sin(z * 0.47 + seed) + Math.cos(x * 0.53 - seed);
    if (d > 22) continue;
    const h = Math.min(6, Math.floor((19 - d) * 0.70));
    const sand = h < 2 ? 0xe7a364 : 0xffdc89;
    grid.box(x, -5, z, x, h, z, sand);
    if (h >= 6 && d < 9.5) {
      grid.set(x, h, z, d < 8 ? 0x69b936 : 0xb7d746);
      if ((x * 19 + z * 7 + seed) % 17 === 0) {
        grid.set(x, h + 1, z, 0x369436);
        if (x % 2) grid.set(x, h + 2, z, x < 0 ? 0xff5e39 : 0xffcc34);
      }
    }
  }
  for (const [x, z, r] of [[-11, -2, 4], [-8, -4, 5], [12, 4, 3], [16, 5, 2], [-14, 6, 2]]) {
    for (let i = 0; i <= r; i++) {
      const w = r - Math.floor(i * 0.6);
      grid.box(x - w, i * 2, z - w, x + w, i * 2 + 1, z + w, i === r ? 0xb3a38a : 0x796467);
    }
  }
  if (armed) {
    // The local +Z beach is occupied by a gun. Keep the canopy behind its pennant.
    palm(grid, -5, -5, 10, -3);
    palm(grid, 5, -5, 13, 3);
  } else {
    if (seed !== 1) palm(grid, -4, 3, 10 + seed, -3);
    palm(grid, 1, -3, 15, 2);
    palm(grid, 6, 2, 9 + seed, 4);
    if (seed === 3) palm(grid, -6, -6, 12, -1);
    if (!seed) {
      grid.box(-1, 7, 5, 2, 8, 6, 0x933d21);
      for (const x of [-1, 2]) grid.box(x, 7, 5, x, 8, 6, 0xffba39);
      grid.set(0, 7, 6, 0x422535);
    }
  }
  return meshVoxels(grid, { size: 0.4, jitter: 0.12 });
}

export function createIslands(engine, ctx, material) {
  const group = new THREE.Group();
  group.name = 'outer-islands';
  const shapes = [island(0), island(3), island(1)];
  const fort = island(2, true);
  for (const [i, { x, z, armed }] of ISLETS.entries()) {
    const mesh = new THREE.Mesh(armed ? fort : shapes[i % shapes.length], material);
    mesh.name = 'island-' + i;
    mesh.position.set(x, 0, z);
    mesh.rotation.y = armed ? -i * SPACING : i * 2.4;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  const harbor = new THREE.Mesh(buildHarbor(palm), material);
  harbor.name = 'harbor';
  harbor.castShadow = harbor.receiveShadow = true;
  group.add(harbor);
  shapes.push(fort, harbor.geometry);
  engine.scene.add(group);
  ctx.track({ remove() { group.removeFromParent(); shapes.forEach(g => g.dispose()); } });
}
