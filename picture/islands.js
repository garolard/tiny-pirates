// @ts-check
import { THREE } from 'threedog';
import { VoxelGrid, meshVoxels, meshColumns } from './voxel.js';

import { buildHarbor } from './harbor.js';
import { HARBOR, ISLANDS } from '../game/coast.js';
import { inside } from '../game/archipelago.js';

function palm(grid, x, z, height, lean, base = 5) {
  for (let y = 0; y <= height; y++) {
    grid.set(x + Math.round(lean * (y / height) ** 2), base + y, z, y % 3 ? 0x975028 : 0xcf8240);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + x;
    const length = i < 6 ? 8 : 5;
    for (let j = 0; j <= length; j++) {
      const px = x + lean + Math.round(Math.cos(a) * j), pz = z + Math.round(Math.sin(a) * j);
      const py = base + height + Math.round(j * 0.78 - j * j * 0.12);
      const color = [0x118348, 0x5dc434, 0x269538, 0x99db39][i % 4];
      grid.box(px, py, pz, px, py - 1, pz, color);
      if (j > 1 && j < length - 1) {
        for (const sign of [-1, 1]) grid.set(px + Math.round(Math.sin(a)) * sign, py - 1, pz - Math.round(Math.cos(a)) * sign, color);
      }
    }
  }
}

const SIZE = 0.4, PLATEAU = 6;
const SAND = 0xffdc89, WET = 0xe7a364, EARTH = 0x9b7448, ROCK = 0x8a7576, STONE = 0xb3a38a;
const GRASS = [0x74b336, 0x69b936, 0x5aa532, 0x86c13e];

/** A small seeded random source per island, so its palms and rocks are the same in every game */
function rng(seed) {
  let s = seed * 9301 + 49297;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

/** Rolling hills in 0..1, unique per island */
const hills = (x, z, seed) => 0.5 + 0.25 * Math.sin(x * 0.11 + seed) * Math.cos(z * 0.09 - seed * 0.7)
  + 0.17 * Math.sin(x * 0.23 - z * 0.19 + seed * 1.3) + 0.08 * Math.sin(z * 0.41 + x * 0.07);

/** One island's terrain and its palms and rocks, in world coordinates @param {import('../game/archipelago.js').Island} isle */
function island(isle) {
  const x0 = Math.floor((isle.x - isle.reach - 2) / SIZE), z0 = Math.floor((isle.z - isle.reach - 2) / SIZE);
  const w = Math.ceil((2 * isle.reach + 4) / SIZE), d = w;
  const heights = new Float32Array(w * d).fill(NaN);
  const rise = isle.peak - PLATEAU;
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i, z = z0 + j, wx = x * SIZE, wz = z * SIZE;
    const depth = inside(isle, wx, wz) + 0.36 * Math.sin(x * 0.43 + isle.seed) + 0.28 * Math.sin(z * 0.61 - isle.seed);
    if (depth < -1.6) continue;
    let h = Math.min(PLATEAU, Math.floor(depth * 2.3));
    if (h === PLATEAU && rise > 0) {
      // Hills rise only well inland and stay low around a battery, so its guns see over the beach.
      const guard = Math.min(1, ...isle.batteries.map(b => Math.max(0, Math.hypot(wx - b.x, wz - b.z) - 5) / 6));
      const inland = Math.min(1, Math.max(0, (depth - 3) / 10));
      h += Math.floor(inland * guard * rise * hills(wx, wz, isle.seed));
    }
    heights[i + j * w] = h;
  }
  const height = (x, z) => (x < x0 || z < z0 || x >= x0 + w || z >= z0 + d ? NaN : heights[(x - x0) + (z - z0) * w]);
  const top = isle.peak - Math.max(2, rise * 0.25);
  const geo = meshColumns({
    // shortcut: one quad per column top (~270k over the archipelago); greedy-merge equal tops if low-end GPUs struggle.
    x0, z0, w, d, heights, bottom: -3, size: SIZE, jitter: 0.12,   // -1.2 m: below the troughs that expose a beach
    color(x, y, z, cap) {
      const h = height(x, z);
      if (h < PLATEAU) return y < 2 ? WET : SAND;
      if (cap) {
        if (h >= top && rise > 3) return STONE;
        const pick = (x * 73856093 ^ z * 19349663 ^ isle.seed) >>> 0;
        if (pick % 173 === 0) return pick % 2 ? 0xff5e39 : 0xffcc34;   // wildflowers
        return GRASS[Math.floor(hills(x * 2.1, z * 2.1, isle.seed + 4) * 3.99) % 4];
      }
      return y < PLATEAU ? SAND : y > PLATEAU + 3 ? ROCK : EARTH;
    },
  });

  // Palms on the grass, rocks on the larger islands; none on a battery.
  const grid = new VoxelGrid(), rand = rng(isle.seed + 7);
  const free = (x, z, r) => isle.batteries.every(b => Math.hypot(x * SIZE - b.x, z * SIZE - b.z) > r);
  // Palms by grassy area, mostly in groves: a new palm often starts next to one already planted.
  let grass = 0;
  for (const h of heights) if (h >= PLATEAU) grass++;
  const palms = isle.kind === 'small' ? 1 + (isle.seed % 3) : Math.min(70, Math.round((grass * SIZE * SIZE) / 55));
  const planted = [];
  for (let tries = 0; planted.length < palms && tries < palms * 40; tries++) {
    const near = planted.length && rand() < 0.65 ? planted[Math.floor(rand() * planted.length)] : null;
    const x = near ? near[0] + Math.round((rand() - 0.5) * 24) : x0 + Math.floor(rand() * w);
    const z = near ? near[1] + Math.round((rand() - 0.5) * 24) : z0 + Math.floor(rand() * d);
    const h = height(x, z);
    if (!(h >= PLATEAU && h <= PLATEAU + 5) || !free(x, z, 6) || planted.some(p => Math.hypot(p[0] - x, p[1] - z) < 8)) continue;
    planted.push([x, z]);
    palm(grid, x, z, 9 + Math.floor(rand() * 6), Math.round((rand() - 0.5) * 8), h - 1);
  }
  const rocks = { small: 0, medium: 2, large: 7 }[isle.kind];
  for (let n = 0, tries = 0; n < rocks && tries < 80; tries++) {
    const x = x0 + Math.floor(rand() * w), z = z0 + Math.floor(rand() * d), h = height(x, z);
    if (!(h >= PLATEAU) || !free(x, z, 6)) continue;
    n++;
    const r = 2 + Math.floor(rand() * 3);
    for (let i = 0; i <= r; i++) {
      const k = r - Math.floor(i * 0.6);
      grid.box(x - k, h + i * 2, z - k, x + k, h + i * 2 + 1, z + k, i === r ? STONE : ROCK);
    }
  }
  return { terrain: geo, props: grid.cells.size ? meshVoxels(grid, { size: SIZE, jitter: 0.12 }) : null };
}

export function createIslands(engine, ctx, material) {
  const group = new THREE.Group();
  group.name = 'islands';
  engine.scene.add(group);
  ctx.track({ remove() { group.removeFromParent(); } });

  // The camera supplies the ground in view. Allow for 8 m between stream checks, tall palms and a longer lead on larger devices.
  const margin = engine.host.memoryGB() <= 4 || engine.gfx.quality.preset === 'low' ? 16 : 32;
  function mesh(parent, name, geometry) {
    const obj = new THREE.Mesh(geometry, material);
    obj.name = name;
    obj.castShadow = obj.receiveShadow = true;
    // Already in the scene, the shared voxel material needs no separate WebGPU precompile during camera changes.
    parent.add(obj);
    return obj;
  }
  function dispose(land) {
    land.removeFromParent();
    land.traverse(obj => {
      obj.geometry.dispose();
      obj.dispatchEvent({ type: 'dispose' });   // Release the renderer's mesh record now, before its periodic sweep.
    });
  }
  for (const isle of ISLANDS) {
    ctx.track(engine.stream.add({
      position: isle, radius: isle.reach + margin, distance: 24, dispose,
      build() {
        const { terrain, props } = island(isle);
        const land = mesh(group, `island-${isle.id}`, terrain);
        if (props) mesh(land, `${land.name}-props`, props);
        return land;
      },
    }));
  }
  ctx.track(engine.stream.add({
    position: HARBOR[0], radius: 24 + margin, distance: 24, dispose,
    build: () => mesh(group, 'harbor', buildHarbor(palm)),
  }));
}
