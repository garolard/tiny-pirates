// @ts-check
// The archipelago: every island's shape, made once from a fixed seed (the same world in every game, so it needs no save).
// An island is a union of overlapping circles: a main body plus lobes, which reads as headlands and bays and stays exact for
// the engine's circle colliders (ship grounding, bot steering, cannon cover). Large, medium and small islands are scattered
// with open channels between them, clear of the harbor and the middle channels. Some carry a shore battery.

/** The edge of the sailable sea: past it a current turns ships back */
export const ARENA = 440;

const SEED = 20261219, GAP = 13;
/** Waters kept open: the harbor and the middle channels (moving these reshapes the whole world) */
const CLEAR = [
  { x: 22, z: -18, r: 42 }, { x: 0, z: 0, r: 26 },
  { x: -42, z: -78, r: 22 }, { x: 58, z: -66, r: 22 }, { x: 8, z: -128, r: 24 },
];
// radius: the first lobe; lobes: how many more it grows; walk: true = each lobe grows off the last, along a drifting heading (long, winding islands)
const KINDS = {
  large: { count: 6, radius: [21, 28], lobes: [12, 16], walk: true, peak: [16, 21], armed: 2, cluster: 0 },
  medium: { count: 15, radius: [10, 15], lobes: [4, 7], walk: true, peak: [9, 12], armed: 4, cluster: 0.6 },
  small: { count: 36, radius: [3.5, 7], lobes: [0, 2], walk: false, peak: [5, 7], armed: 0, cluster: 0.75 },
};

/** A seeded random stream in [0, 1), for anything placed the same in every game @param {number} seed */
export function prng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @typedef {{ x: number, z: number, r: number }} Circle
 * @typedef {{ id: string, kind: 'large' | 'medium' | 'small', atoll: boolean, x: number, z: number, reach: number, peak: number, seed: number,
 *   circles: Circle[], batteries: { x: number, z: number, bearing: number }[] }} Island
 */

/** The lobes of one island around (0, 0) */
function shape(K, rand, atoll) {
  const span = (a, b) => a + (b - a) * rand();
  if (atoll) {
    // A ring of low lobes around a lagoon, open on one side so a ship can sail in.
    const R = span(34, 40), gap = rand() * Math.PI * 2, out = [];
    for (let a = 0; a < Math.PI * 2; a += 0.34) {
      if (Math.abs(Math.atan2(Math.sin(a - gap), Math.cos(a - gap))) < 0.42) continue;
      out.push({ x: Math.sin(a) * R, z: Math.cos(a) * R, r: span(5.5, 8.5) });
    }
    return out;
  }
  const circles = [{ x: 0, z: 0, r: span(K.radius[0], K.radius[1]) }];
  let heading = rand() * Math.PI * 2;
  const lobes = Math.round(span(K.lobes[0], K.lobes[1]));
  for (let i = 0; i < lobes; i++) {
    const side = !K.walk || rand() < 0.3;   // a side lobe off any earlier one: bays and headlands
    const from = side ? circles[Math.floor(rand() * circles.length)] : circles[circles.length - 1];
    const a = side ? rand() * Math.PI * 2 : (heading += (rand() - 0.5) * 1.3);
    const d = from.r * span(0.6, 0.95);
    const r = Math.min(K.radius[1] * 1.1, Math.max(3, from.r * span(side ? 0.4 : 0.7, side ? 0.75 : 1.05)));
    circles.push({ x: from.x + Math.sin(a) * d, z: from.z + Math.cos(a) * d, r });
  }
  // Centre the island on its own mass, so placement and the chart read it where it is.
  const cx = circles.reduce((s, c) => s + c.x * c.r * c.r, 0) / circles.reduce((s, c) => s + c.r * c.r, 0);
  const cz = circles.reduce((s, c) => s + c.z * c.r * c.r, 0) / circles.reduce((s, c) => s + c.r * c.r, 0);
  return circles.map(c => ({ x: c.x - cx, z: c.z - cz, r: c.r }));
}

/** Open water between two sets of circles, meters */
const between = (a, b) => Math.min(...a.flatMap(p => b.map(q => Math.hypot(p.x - q.x, p.z - q.z) - p.r - q.r)));

/** @returns {Island[]} */
function generate() {
  const rand = prng(SEED);
  const span = (a, b) => a + (b - a) * rand();
  /** @type {Island[]} */ const list = [];
  for (const [kind, K] of Object.entries(KINDS)) {
    let placed = 0;
    for (let attempt = 0; placed < K.count && attempt < 6000; attempt++) {
      const atoll = kind === 'large' && placed === 0;
      const local = shape(K, rand, atoll);
      const reach = Math.max(...local.map(c => Math.hypot(c.x, c.z) + c.r));
      let x, z;
      if (list.length && rand() < K.cluster) {
        // Gather near an island already placed: island groups with channels between them.
        const near = list[Math.floor(rand() * list.length)], a = rand() * Math.PI * 2, d = near.reach + reach + GAP + rand() * 30;
        x = near.x + Math.sin(a) * d; z = near.z + Math.cos(a) * d;
      } else {
        const a = rand() * Math.PI * 2, dist = Math.sqrt(rand()) * (ARENA - reach - 18);
        x = Math.sin(a) * dist; z = Math.cos(a) * dist;
      }
      if (Math.hypot(x, z) > ARENA - reach - 18) continue;
      const circles = local.map(c => ({ x: x + c.x, z: z + c.z, r: c.r }));
      if (CLEAR.some(c => between(circles, [c]) < 0)) continue;
      if (list.some(o => Math.hypot(x - o.x, z - o.z) < reach + o.reach + GAP && between(circles, o.circles) < GAP)) continue;
      list.push({
        id: `${kind}-${placed}`, kind: /** @type {Island['kind']} */ (kind), atoll, x, z, reach, seed: Math.floor(rand() * 1000),
        peak: atoll ? 7 : Math.round(span(K.peak[0], K.peak[1])), circles, batteries: [],
      });
      placed++;
    }
  }
  // Batteries: on a few large and medium islands, 5 m inside a beach that faces open water.
  for (const [kind, K] of Object.entries(KINDS)) {
    for (const isle of list.filter(i => i.kind === kind && !i.atoll).slice(0, K.armed)) {
      const want = kind === 'large' ? 2 : 1;
      for (let tries = 0; isle.batteries.length < want && tries < 200; tries++) {
        const c = isle.circles[Math.floor(rand() * isle.circles.length)], a = rand() * Math.PI * 2;
        const fx = Math.sin(a), fz = Math.cos(a);
        const x = c.x + fx * (c.r - 5), z = c.z + fz * (c.r - 5);
        if (inside(isle, x, z) < 4.2 || inside(isle, x, z) > 5.5) continue;
        if ([8, 14, 22].some(d => inside(isle, x + fx * d, z + fz * d) > 0)) continue;
        if (isle.batteries.some(b => Math.hypot(b.x - x, b.z - z) < 30)) continue;
        isle.batteries.push({ x, z, bearing: Math.atan2(fx, fz) });
      }
    }
  }
  return list;
}

/** How far (x, z) is inside the island's outline, meters (negative outside) */
export function inside(isle, x, z) {
  let d = -Infinity;
  for (const c of isle.circles) d = Math.max(d, c.r - Math.hypot(x - c.x, z - c.z));
  return d;
}

export const ISLANDS = generate();
