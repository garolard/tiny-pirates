// @ts-check
// Ship kinds as data: sailing numbers (KINDS) and hull shapes in voxels (HULLS), with what the sim needs from a hull: length, beam, height and
// where each gun's muzzle sits. picture/shipModel.js builds the voxel model from the same HULLS, so the guns fire from the gun ports drawn.

export const VOXEL = 0.25;   // meters per voxel

/** Ship kinds: speeds in m/s, turn in rad/s at speed, reload in seconds per side */
export const KINDS = {
  sloop: { hp: 100, maxSpeed: 9, turn: 0.75, reload: 2.6, accel: 1.4 },
  brigantine: { hp: 140, maxSpeed: 8.4, turn: 0.64, reload: 2.8, accel: 1.25 },
  flagship: { hp: 180, maxSpeed: 7.8, turn: 0.52, reload: 3, accel: 1.1 },
  brig: { hp: 70, maxSpeed: 7.6, turn: 0.6, reload: 3.8, accel: 1.1 },
  galleon: { hp: 140, maxSpeed: 6.2, turn: 0.42, reload: 4.6, accel: 0.8 },
};

/**
 * What a captain may sail, smallest first: a port's shipwright sells the next one up (sim/ports.js, op port.ship). Every step has one more gun a
 * side. A sunk captain is back at the first. ('flagship' is the captains' galleon; the enemy's own kind is 'galleon'.)
 * @type {{ kind: 'sloop' | 'brigantine' | 'flagship', name: string, price: number }[]}
 */
export const CLASSES = [
  { kind: 'sloop', name: 'Sloop', price: 0 },
  { kind: 'brigantine', name: 'Brigantine', price: 500 },
  { kind: 'flagship', name: 'Galleon', price: 2000 },
];
/** A captain's ship level, 0 to 2; -1 for any other kind @param {any} kind */
export const levelOf = kind => CLASSES.findIndex(c => c.kind === kind);
/** A captain's ship kind from saved data, which is not trusted: the sloop if unknown @param {any} kind */
export const shipOf = kind => CLASSES[Math.max(0, levelOf(kind))].kind;

/** Hull shapes in voxels. length along +Z (bow at +Z), beam across X (odd), masts as fractions of the length, sails' heights */
export const HULLS = {
  sloop: { length: 28, beam: 9, masts: [0.32, 0.7], mastTop: 19, guns: 4 },
  brigantine: { length: 34, beam: 11, masts: [0.32, 0.7], mastTop: 22, guns: 5 },
  flagship: { length: 42, beam: 13, masts: [0.28, 0.54, 0.79], mastTop: 25, guns: 6 },
  brig: { length: 30, beam: 9, masts: [0.32, 0.7], mastTop: 18, guns: 4 },
  galleon: { length: 38, beam: 11, masts: [0.3, 0.55, 0.78], mastTop: 21, guns: 5 },
};

/** Half width (voxels) at a fraction u along the hull (0 stern, 1 bow) @param {number} u @param {number} hw */
export function halfWidth(u, hw) {
  if (u < 0.12) return hw * (0.78 + (u / 0.12) * 0.22);
  if (u < 0.58) return hw;
  const t = (u - 0.58) / 0.42;
  return hw * Math.pow(Math.cos(t * Math.PI / 2), 0.75);
}

/** Deck edge (voxels from the keel line) at row z of a hull @param {keyof typeof HULLS} kind @param {number} z */
export function deckEdge(kind, z) {
  const H = HULLS[kind];
  return Math.floor(halfWidth(z / (H.length - 1), (H.beam - 1) / 2 + 0.45));
}

/** @typedef {{ x: number, y: number, z: number, side: number }} Gun */
/** @type {Record<string, { length: number, beam: number, height: number, guns: Gun[] }>} */
const made = {};

/** A hull in meters: its size and its guns, evenly spaced on the topsides (both sides, starboard first per row) @param {keyof typeof HULLS} kind */
export function hull(kind) {
  if (made[kind]) return made[kind];
  const H = HULLS[kind], L = H.length;
  /** @type {Gun[]} */ const guns = [];
  for (let i = 0; i < H.guns; i++) {
    const z = Math.round(L * (0.24 + (0.56 * i) / Math.max(1, H.guns - 1)));
    const xe = deckEdge(kind, z);
    for (const s of [1, -1]) guns.push({ x: s * (xe + 0.9) * VOXEL, y: 1.6 * VOXEL, z: (z + 0.5 - L / 2) * VOXEL, side: s });
  }
  return (made[kind] = { length: L * VOXEL, beam: H.beam * VOXEL, height: (H.mastTop + 1) * VOXEL, guns });
}
