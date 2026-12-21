// @ts-check
// The safe ports' picture: a trading post on stilts at the beach (a hut roofed in the port's color, a lantern, crates, a flag) with a short
// jetty toward the anchorage, and a ring of buoys riding the waves around where the sloop may moor. Positions come from game/ports.js.
import { THREE } from 'threedog';
import { PORTS, MOOR } from '../sim/ports.js';
import { waveHeight } from '../sim/waves.js';
import { GLASS, WINDOW } from './palette.js';
import { VoxelGrid, meshVoxels } from './voxel.js';
import { seaClock } from '../game/clock.js';

const V = 0.25;   // meters per voxel, as the ships
const C = { timber: 0x683923, plank: 0xc98b4c, plankDark: 0x9a6236, wall: 0xffe8b8, trim: 0x502726, crate: 0xc98b4c, pole: 0x4a2a20,
  buoy: 0xe8463a, band: 0xfff3d4, top: 0xffbe4b };

/** One post in local cells: +z points from the beach toward the anchorage, y = 0 is the sea's rest level @param {number} roof @param {number} flag */
function post(roof, flag) {
  const g = new VoxelGrid();
  // Stilts and the deck (1 m above the water).
  for (const x of [-12, 11]) for (const z of [-8, 0, 11]) g.box(x, -8, z, x, 3, z, C.timber);
  for (let x = -12; x <= 11; x++) for (let z = -8; z <= 11; z++) g.set(x, 4, z, (x + 40) % 3 ? C.plank : C.plankDark);
  // The jetty toward the anchorage, on its own posts.
  for (let z = 12; z <= 30; z++) for (let x = -3; x <= 2; x++) g.set(x, 3, z, z % 3 ? C.plank : C.plankDark);
  for (const z of [18, 24, 30]) for (const x of [-3, 2]) g.box(x, -8, z, x, 2, z, C.timber);
  g.box(2, 4, 30, 2, 7, 30, C.pole); g.set(2, 8, 30, GLASS);   // the jetty's lamp
  // The hut: cream walls, shuttered lamp-lit windows, a gabled roof in the port's color.
  g.box(-9, 5, -6, 4, 12, 4, C.wall);
  for (const x of [-9, 4]) g.box(x, 5, -6, x, 12, 4, C.trim);
  g.box(-4, 5, 4, -1, 10, 4, C.trim);                  // door
  for (const x of [-7, 1]) g.box(x, 8, 4, x + 1, 9, 4, GLASS);
  g.box(-9, 8, -2, -9, 9, 0, WINDOW);
  for (let i = 0; i <= 6; i++) g.box(-10, 13 + i, -7 + i, 5, 13 + i, 5 - i, i === 6 ? C.trim : roof);
  // Cargo on the deck and the port's flag.
  g.box(6, 5, 6, 8, 7, 8, C.crate); g.box(8, 5, 2, 9, 6, 3, C.plankDark); g.box(-11, 5, 7, -9, 7, 9, C.crate);
  g.box(9, 5, 9, 9, 26, 9, C.pole);
  g.box(10, 21, 9, 16, 25, 9, flag); g.box(10, 23, 9, 16, 23, 9, C.band);
  return g;
}

function buoy() {
  const g = new VoxelGrid();
  g.box(-1, -1, -1, 1, 0, 1, C.buoy); g.box(-1, 1, -1, 1, 1, 1, C.band); g.box(0, 2, 0, 0, 3, 0, C.top);
  return meshVoxels(g, { size: V, jitter: 0.05 });
}

/** @param {any} engine @param {any} ctx @param {THREE.Material} material */
export function createPorts(engine, ctx, material) {
  const group = new THREE.Group(); group.name = 'ports';
  const buoyGeo = buoy();
  const buoys = [];
  for (const p of PORTS) {
    const mesh = new THREE.Mesh(meshVoxels(post(p.flag, p.flag), { size: V, jitter: 0.07 }), material);
    mesh.name = 'port-' + p.id;
    mesh.position.set(p.shore.x, 0, p.shore.z);
    mesh.rotation.y = Math.atan2(p.anchor.x - p.shore.x, p.anchor.z - p.shore.z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2, b = new THREE.Mesh(buoyGeo, material);
      b.name = `buoy-${p.id}-${k}`;
      b.position.set(p.anchor.x + Math.sin(a) * MOOR, 0, p.anchor.z + Math.cos(a) * MOOR);
      b.castShadow = true;
      group.add(b); buoys.push(b);
    }
  }
  engine.scene.add(group);
  // Buoys ride the shared wave sum and nod.
  ctx.track(engine.onFrame(() => {
    const t = seaClock.now(engine);
    buoys.forEach((b, k) => {
      b.position.y = waveHeight(engine.weather, b.position.x, b.position.z, t) + 0.12;
      b.rotation.z = Math.sin(t * 1.4 + k) * 0.14;
    });
  }));
  ctx.track({ remove() { engine.scene.remove(group); buoyGeo.dispose(); group.traverse(o => { if (o instanceof THREE.Mesh && o.geometry !== buoyGeo) o.geometry.dispose(); }); } });
}
