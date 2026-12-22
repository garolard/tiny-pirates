// @ts-check
// A ship's guns as data. Every hull starts with iron cannons; a port's armory (sim/ports.js, op port.fit) replaces them. The weapon is on the ship
// (ship.weapon), so it goes down with it: a respawned sloop is a new ship with iron cannons.

/** How iron cannons shoot, and the Cluckerbuss with them */
const IRON = { speed: 27, range: { min: 8, max: 58 }, life: 6, reload: 1 };

/**
 * shot: what flies (the picture and sound pick by it); damage: times a cannonball's; skips: times a shot bounces off the water before it is spent;
 * speed: at the muzzle, m/s; range: how near and far it can be aimed, meters; life: seconds a shot flies at most; reload: times the hull's
 * @typedef {{ name: string, desc: string, price: number, shot: 'ball' | 'hen' | 'fire', damage: number, skips: number, speed: number,
 *   range: { min: number, max: number }, life: number, reload: number }} Weapon
 * @type {Record<string, Weapon>}
 */
export const WEAPONS = {
  cannon: { ...IRON, name: 'Iron cannons', desc: 'Honest iron.', price: 0, shot: 'ball', damage: 1, skips: 0 },
  cluckerbuss: {
    ...IRON, name: 'Cluckerbuss', price: 300, shot: 'hen', damage: 0.6, skips: 2,
    desc: 'Fires live hens. They skip off the water, hit softer than iron, then run amok on deck: the crew reloads and sails slower while it chases them.',
  },
  hellmouth: {
    name: 'Hellmouth', price: 800, shot: 'fire', damage: 0.5, skips: 0, speed: 20, range: { min: 5, max: 24 }, life: 1.5, reload: 2.5,
    desc: 'Spits burning pitch. Very short reach and the slowest reload, but every hit starts a fire that eats the hull for 8 seconds, and fires add up. Safe waters put them out.',
  },
};

/** Hens loose on a deck: for how many seconds after the last hit, and what is left of the reload pace and the top speed meanwhile */
export const HENS = { SECONDS: 5, RELOAD: 0.5, SAIL: 0.75 };

/** A fire on board (one per burning shot that hit): hull points it takes, every how many seconds, and how many times before it is out */
export const FIRE = { DAMAGE: 2, EVERY: 1, TICKS: 8 };

/** A known weapon's key, or the standard one (saved data and requests are not trusted) @param {any} key */
export const weaponOf = key => typeof key === 'string' && Object.hasOwn(WEAPONS, key) ? key : 'cannon';
