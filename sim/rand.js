// @ts-check
// Seeded randomness for the sim. prng: one stream in [0, 1). createRandom: the same shape as engine.random (next, range, chance, pick), so the
// sea runs on the engine's random in the browser and on its own seeded stream on the server and in Node tests.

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

/** @typedef {{ next(): number, range(a: number, b: number): number, chance(p: number): boolean, pick<T>(list: T[]): T }} Random */

/** @param {number} seed @returns {Random} */
export function createRandom(seed) {
  const next = prng(seed);
  return {
    next,
    range: (a, b) => a + (b - a) * next(),
    chance: p => next() < p,
    pick: list => list[Math.floor(next() * list.length)],
  };
}
