// @ts-check
// Voxel ships built in code: a hull, a deck with a stern castle, masts, yards, square sails (their own meshes, so they furl when the anchor drops),
// a flag and gun ports. One model per kind, team and weapon (the Cluckerbuss: flared brass barrels and a coop on deck; the Hellmouth: dragon heads and a brazier); the ship code asks for it by name and never touches the voxels.
import { THREE } from 'threedog';
import { VoxelGrid, meshVoxels } from './voxel.js';
import { MeshLambertNodeMaterial } from 'three/webgpu';
import { attribute, vec3, positionWorld } from 'three/tsl';
import { cloudShadow } from 'threedog/tsl';
import { GLASS, WOOD, SAIL, TEAMS, HEN, BRASS, DRAGON } from './palette.js';
import { VOXEL, HULLS, halfWidth, hull as hullOf } from '../sim/hulls.js';

export { VOXEL };

const SKULL = ['01110', '11111', '10101', '01110'];
const LAYER = { '-1': 0.35, 0: 0.68, 1: 0.88, 2: 1.0, 3: 1.0 };

/**
 * @param {keyof typeof HULLS} kind
 * @param {'player' | 'enemy'} team
 * @param {THREE.Material} material  the shared voxel material (vertex colors)
 * @param {string} [weapon]  sim/weapons.js
 */
export function buildShip(kind, team, material, weapon = 'cannon') {
  const H = HULLS[kind], L = H.length, hw = (H.beam - 1) / 2, colors = TEAMS[team];
  const hull = new VoxelGrid();
  const edge = new Map();   // z -> outermost x on the deck layer
  const castleEnd = Math.round(L * 0.2), foreStart = Math.round(L * 0.86);

  for (let z = 0; z < L; z++) {
    const u = z / (L - 1), w = halfWidth(u, hw + 0.45);
    for (let y = -1; y <= 3; y++) {
      const lim = w * LAYER[y];
      const xe = Math.floor(lim);
      if (lim < 0.35 && y < 3) continue;
      for (let x = -xe; x <= xe; x++) {
        const outer = Math.abs(x) === xe;
        let c = y <= 0 ? WOOD.hullDark : y === 1 ? WOOD.hull : WOOD.hullLight;
        if (y === 1 && outer) c = WOOD.waterline;
        if (y === 3) c = outer ? WOOD.trim : (x & 1 ? WOOD.deck : WOOD.deckDark);
        hull.set(x, y, z, c);
      }
      if (y === 3) edge.set(z, xe);
    }
    const xe = edge.get(z) ?? 0;
    // rails along the edge
    if (xe > 0) { hull.set(xe, 4, z, WOOD.hull); hull.set(-xe, 4, z, WOOD.hull); }
    // stern castle: a raised deck with its own rail
    if (z < castleEnd) {
      for (let x = -xe; x <= xe; x++) hull.set(x, 4, z, Math.abs(x) === xe ? WOOD.trim : WOOD.deck);
      if (xe > 0) { hull.set(xe, 5, z, WOOD.hull); hull.set(-xe, 5, z, WOOD.hull); }
    }
    // fore deck
    if (z >= foreStart && xe > 0) for (let x = -xe + 1; x <= xe - 1; x++) hull.set(x, 4, z, WOOD.deck);
  }
  // stern windows and transom rail
  for (let x = -(edge.get(0) ?? 1) + 1; x <= (edge.get(0) ?? 1) - 1; x++) { hull.set(x, 5, 0, WOOD.hull); hull.set(x, 3, 0, x % 2 === 0 ? GLASS : WOOD.port); }
  for (const side of [-1, 1]) {
    const x = side * edge.get(1);
    hull.set(x, 6, 1, GLASS);
    hull.set(x, 7, 1, WOOD.mast);
    for (let z = 2; z < L - 3; z += 5) hull.set(side * edge.get(z), 4, z, WOOD.trim);
  }
  hull.box(-1, 5, 2, 1, 5, 3, WOOD.hullDark);
  hull.set(0, 6, 3, WOOD.trim);
  // bowsprit
  for (let i = 0; i < 6; i++) hull.set(0, 4 + Math.floor(i / 3), L + i - 1, WOOD.mast);

  // gun ports where the sim's guns are (sim/hulls.js): evenly spaced on the topsides (layer 2)
  const guns = hullOf(kind).guns;
  for (const g of guns) {
    const z = Math.round(g.z / VOXEL + L / 2 - 0.5), xe = Math.round(Math.abs(g.x) / VOXEL - 0.9), s = g.side;
    hull.set(s * xe, 2, z, WOOD.port);
    hull.set(s * (xe + 1), 2, z, weapon === 'cluckerbuss' ? BRASS.barrel : weapon === 'hellmouth' ? DRAGON.neck : 0x38354a);
    hull.set(s * xe, 4, z, WOOD.port);
    if (weapon === 'cluckerbuss') hull.box(s * (xe + 2), 1, z, s * (xe + 2), 3, z, BRASS.bell);
    if (weapon === 'hellmouth') {
      // a dragon's head: two jaws around a glowing throat, horns swept back
      const jaw = s * (xe + 2);
      for (const y of [1, 3]) hull.set(jaw, y, z, DRAGON.jaw);
      hull.set(jaw, 2, z, GLASS);
      hull.set(s * (xe + 1), 3, z, DRAGON.horn);
    }
  }
  if (weapon === 'hellmouth') {
    // the brazier between the first two masts: an iron tub of glowing pitch
    const z = Math.round(L * (H.masts[0] + H.masts[1]) / 2);
    hull.box(-1, 4, z - 1, 1, 5, z + 1, 0x38354a);
    hull.box(-1, 6, z - 1, 1, 6, z + 1, DRAGON.neck);
    hull.set(0, 6, z, GLASS);
    for (const x of [-1, 1]) hull.set(x, 7, z, DRAGON.horn);
  }
  if (weapon === 'cluckerbuss') {
    // the coop between the first two masts: slats, hens looking out, a lid
    const z = Math.round(L * (H.masts[0] + H.masts[1]) / 2);
    hull.box(-2, 4, z - 1, 2, 5, z + 1, WOOD.port);
    for (const x of [-2, 0, 2]) hull.box(x, 4, z - 1, x, 5, z + 1, WOOD.trim);
    for (const x of [-1, 1]) hull.set(x, 5, z + 1, HEN.body);
    hull.box(-2, 6, z - 1, 2, 6, z + 1, WOOD.hullLight);
    hull.set(1, 7, z, HEN.body); hull.set(1, 8, z, HEN.comb);
  }

  // masts and yards
  const sailGrids = [];
  H.masts.forEach((f, mi) => {
    const zm = Math.round(L * f), top = H.mastTop - (mi === 0 ? 0 : 2);
    for (let y = 4; y <= top; y++) hull.set(0, y, zm, WOOD.mast);
    const span = hw + (mi === 0 ? 3 : 2);
    const mid = Math.round((top + 6) / 2);
    for (const [yard, bottom, wide] of [[top - 1, mid + 1, span - 2], [mid, 6, span]]) {
      const g = new VoxelGrid();
      for (let x = -wide; x <= wide; x++) {
        const edge = Math.abs(x) / wide;
        const z = zm + 1 - Math.round(edge * edge * 2);
        hull.set(x, yard, z, edge === 1 ? WOOD.trim : WOOD.mast);
        for (let y = bottom; y < yard; y++) {
          const row = yard - 1 - y;
          const fold = row > 0 && y > bottom ? 1 : 0;
          let c = edge === 1 || y === bottom ? SAIL.shade : SAIL.cloth;
          if (wide === span) {
            if (team === 'enemy' && Math.abs(Math.abs(x) - Math.abs(y - (yard + bottom - 1) / 2) * 2) < 1.1) c = colors.emblem;
            if (team === 'player' && Math.abs(x) <= 2 && SKULL[row]?.[x + 2] === '1') c = colors.emblem;
          }
          g.set(x, y, z + fold, c);
          if (fold) g.set(x, y, z, c);
        }
      }
      sailGrids.push({ grid: g, yTop: yard });
    }
    // signal flag on the foremast, clear of the main course
    if (mi === H.masts.length - 1) {
      const fg = new VoxelGrid();
      for (let x = 1; x <= 8; x++) for (let y = 0; y < 4; y++) {
        if (x === 8 && (y === 1 || y === 2)) continue;
        const mark = (x === 3 || x === 4) && (y === 1 || y === 2);
        fg.set(x, y, Math.round(Math.sin(x * 0.8)), mark ? colors.mark : colors.flag);
      }
      sailGrids.push({ grid: fg, yTop: top + 1, flag: { z: zm, y: top - 1 } });
    }
  });

  const origin = /** @type {[number, number, number]} */ ([0.5, 1, L / 2]);
  const group = new THREE.Group();
  group.name = `ship-${kind}-${team}`;
  const hullMesh = new THREE.Mesh(meshVoxels(hull, { size: VOXEL, origin }), material);
  hullMesh.name = 'hull'; hullMesh.castShadow = true; hullMesh.receiveShadow = true;
  group.add(hullMesh);
  /** @type {THREE.Mesh[]} */ const sails = [];
  /** @type {THREE.Mesh | null} */ let flag = null;
  for (const s of sailGrids) {
    if (s.flag) {
      const m = new THREE.Mesh(meshVoxels(s.grid, { size: VOXEL, origin: [0.5, 0, 0.5] }), material);
      m.position.set(0, (s.flag.y - origin[1]) * VOXEL + 0.5 * VOXEL, (s.flag.z + 0.5 - origin[2]) * VOXEL);
      m.name = 'flag'; m.castShadow = true;
      group.add(m); flag = m;
      continue;
    }
    // pivot at the yard: scale.y shrinks the sail up toward it (furled)
    const m = new THREE.Mesh(meshVoxels(s.grid, { size: VOXEL, origin: [0.5, s.yTop, L / 2] }), material);
    m.position.y = (s.yTop - origin[1]) * VOXEL;
    m.name = 'sail'; m.castShadow = true;
    group.add(m); sails.push(m);
  }
  return { group, sails, flag, guns, length: L * VOXEL, beam: H.beam * VOXEL, height: (H.mastTop + 1) * VOXEL };
}

/** The voxel material every ship shares: lit, vertex colored */
export function voxelMaterial(engine) {
  const material = new MeshLambertNodeMaterial({ vertexColors: true });
  material.colorNode = cloudShadow(positionWorld).mul(vec3(1, 1, 1));
  material.emissiveNode = vec3(2.4, 0.98, 0.19).mul(attribute('lamp', 'float')).mul(engine.gfx.uniforms.uNight);
  return material;
}
