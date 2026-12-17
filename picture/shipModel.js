// @ts-check
// Voxel ships built in code: a hull, a deck with a stern castle, masts, yards, square sails (their own meshes, so they furl when the anchor drops),
// a flag and gun ports. One model per kind and team; the ship code asks for it by name and never touches the voxels.
import { THREE } from 'threedog';
import { VoxelGrid, meshVoxels } from './voxel.js';
import { WOOD, SAIL, TEAMS } from './palette.js';

export const VOXEL = 0.25;   // meters per voxel

/** Hull shapes in voxels. length along +Z (bow at +Z), beam across X (odd), masts as fractions of the length, sails' heights */
export const HULLS = {
  sloop: { length: 28, beam: 9, masts: [0.38, 0.66], mastTop: 19, guns: 4 },
  brig: { length: 30, beam: 9, masts: [0.36, 0.66], mastTop: 18, guns: 4 },
  galleon: { length: 38, beam: 11, masts: [0.3, 0.55, 0.78], mastTop: 21, guns: 5 },
};

/** Half width (voxels) at a fraction u along the hull (0 stern, 1 bow) */
function halfWidth(u, hw) {
  if (u < 0.12) return hw * (0.78 + (u / 0.12) * 0.22);
  if (u < 0.58) return hw;
  const t = (u - 0.58) / 0.42;
  return hw * Math.pow(Math.cos(t * Math.PI / 2), 0.75);
}

const LAYER = { '-1': 0.35, 0: 0.68, 1: 0.88, 2: 1.0, 3: 1.0 };

/**
 * @param {keyof typeof HULLS} kind
 * @param {'player' | 'enemy'} team
 * @param {THREE.Material} material  the shared voxel material (vertex colors)
 */
export function buildShip(kind, team, material) {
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
  for (let x = -(edge.get(0) ?? 1) + 1; x <= (edge.get(0) ?? 1) - 1; x++) { hull.set(x, 5, 0, WOOD.hull); if (x % 2 === 0) hull.set(x, 3, 0, WOOD.trim); }
  // bowsprit
  for (let i = 0; i < 6; i++) hull.set(0, 4 + Math.floor(i / 3), L + i - 1, WOOD.mast);

  // gun ports, evenly spaced on the topsides (layer 2)
  /** @type {{ x: number, y: number, z: number, side: number }[]} */
  const guns = [];
  for (let i = 0; i < H.guns; i++) {
    const z = Math.round(L * (0.24 + (0.56 * i) / Math.max(1, H.guns - 1)));
    const xe = edge.get(z) ?? hw;
    for (const s of [1, -1]) {
      hull.set(s * xe, 2, z, WOOD.port);
      guns.push({ x: s * (xe + 0.9) * VOXEL, y: 1.6 * VOXEL, z: (z + 0.5 - L / 2) * VOXEL, side: s });
    }
  }

  // masts and yards
  const sailGrids = [];
  H.masts.forEach((f, mi) => {
    const zm = Math.round(L * f), top = H.mastTop - (mi === 0 || mi === H.masts.length - 1 ? 2 : 0);
    for (let y = 4; y <= top; y++) hull.set(0, y, zm, WOOD.mast);
    const span = hw + 1;
    const yards = [top - 1, Math.round((top + 6) / 2), 7];
    for (const yy of [yards[0], yards[1]]) for (let x = -span; x <= span; x++) hull.set(x, yy, zm, WOOD.mast);
    // two sails per mast: top sail between yards 0 and 1, course below yard 1 down to layer 7
    for (const [yTop, yBot, wide] of [[yards[0] - 1, yards[1] + 1, span - 1], [yards[1] - 1, yards[2], span]]) {
      const g = new VoxelGrid();
      const rows = yTop - yBot + 1;
      for (let y = yBot; y <= yTop; y++) {
        const r = (yTop - y) / Math.max(1, rows - 1);          // 0 at the yard, 1 at the foot
        for (let x = -wide; x <= wide; x++) {
          const belly = Math.round(r * 2.6 * (1 - Math.pow(x / (wide + 1), 2)));   // the cloth bellies forward in the wind, most at the foot
          const shade = (Math.abs(x) === wide || r > 0.85) ? SAIL.shade : SAIL.cloth;
          let c = shade;
          const cx = x / wide, cy = r * 2 - 1;   // -1..1 across and down the cloth
          if (team === 'enemy' && wide >= span && (Math.abs(cx - cy) < 0.24 || Math.abs(cx + cy) < 0.24)) c = colors.emblem;   // a red saltire
          if (team === 'player' && wide >= span && Math.abs(cy) < 0.45 && Math.abs(cx) < 0.3) c = Math.abs(cy) < 0.15 && x === 0 ? colors.mark : colors.emblem;   // a black patch
          for (let b = 0; b <= Math.min(1, belly); b++) g.set(x, y, zm + 1 + belly - b, c);   // two voxels deep where it curves, so it reads from above
        }
      }
      sailGrids.push({ grid: g, yTop: yTop + 1 });
    }
    // flag at the top of the tallest mast
    if (mi === Math.floor(H.masts.length / 2)) {
      const fg = new VoxelGrid();
      for (let x = 1; x <= 4; x++) for (let y = 0; y < 3; y++) fg.set(x, y, 0, (x === 2 && y === 1) ? colors.mark : colors.flag);
      sailGrids.push({ grid: fg, yTop: top + 1, flag: { z: zm, y: top - 2 } });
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
export function voxelMaterial() {
  return new THREE.MeshLambertMaterial({ vertexColors: true });
}
