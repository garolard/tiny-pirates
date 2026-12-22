// @ts-check
// A ship's guns as data. Every hull starts with iron cannons; a port's armory (sim/ports.js, op port.fit) replaces them. The weapon is on the ship
// (ship.weapon), so it goes down with it: a respawned sloop is a new ship with iron cannons.

/**
 * shot: what flies (the picture and sound pick by it); damage: times a cannonball's; skips: times a shot bounces off the water before it is spent
 * @typedef {{ name: string, desc: string, price: number, shot: 'ball' | 'hen', damage: number, skips: number }} Weapon
 * @type {Record<string, Weapon>}
 */
export const WEAPONS = {
  cannon: { name: 'Iron cannons', desc: 'Honest iron.', price: 0, shot: 'ball', damage: 1, skips: 0 },
  cluckerbuss: {
    name: 'Cluckerbuss', price: 300, shot: 'hen', damage: 0.6, skips: 2,
    desc: 'Fires live hens. They skip off the water, hit softer than iron, then run amok on deck: the crew reloads and sails slower while it chases them.',
  },
};

/** Hens loose on a deck: for how many seconds after the last hit, and what is left of the reload pace and the top speed meanwhile */
export const HENS = { SECONDS: 5, RELOAD: 0.5, SAIL: 0.75 };

/** A known weapon's key, or the standard one (saved data and requests are not trusted) @param {any} key */
export const weaponOf = key => typeof key === 'string' && Object.hasOwn(WEAPONS, key) ? key : 'cannon';
