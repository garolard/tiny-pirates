// @ts-check
// The whirlpool: a rare, short battle event. Every few minutes a vortex as wide as an island opens by a captain (between two ships when there
// are two close by), drags every hull inside it round a small ring for ten seconds and dissolves. It does no damage: it forces a close fight.
// The server picks when and where; a ship's motion in it depends only on the pool and the sea time, so a browser predicting its own sloop
// (sim/ships.js stepOne) gets the same path.
import { ARENA } from './coast.js';
import { PORTS, SAFE, safeWaters } from './ports.js';

export const WHIRL = {
  RADIUS: 28,          // meters: how far it reaches
  RING: 11,            // meters: where it gathers the ships, so two opposite each other are a short broadside apart
  SPIN: 0.65,          // radians a second round the eye at full strength: about one turn in its life
  SECONDS: 10,
  RISE: 1.5, FADE: 2,  // seconds to open and to dissolve
  FIRST: [120, 240], EVERY: [240, 420],   // seconds of sailing before the first one and between two
  DEPTH: 6.5,          // meters the eye sinks at full strength
  LIP: 0.9,            // meters the water heaps up round the rim
  RIDGE: 0.75,         // meters: the three spiral ridges winding down into it
  CHURN: 2.2,          // radians a second the ridges and their foam turn (picture/sea.js)
  TWIST: 13,           // how tightly the ridges wind, radians from eye to rim
};
/** Land this close to the eye would have ships ground on the ring */
const CLEAR = 20;
/** A second ship this close to the captain picked: the eye opens between them */
const PARTNER = 55;
const RETRY = 20;

/** @typedef {{ x: number, z: number, t0: number }} Pool */

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** How strong a pool is at sea time t, 0..1 @param {Pool | null} pool @param {number} t */
export function whirlStrength(pool, t) {
  if (!pool) return 0;
  const age = t - pool.t0;
  return Math.max(0, Math.min(1, age / WHIRL.RISE, (WHIRL.SECONDS - age) / WHIRL.FADE));
}

const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

/**
 * Meters the pool adds to the sea surface at (x, z): a funnel, a heaped lip and spiral ridges. Ships, balls, loot and foam ride it;
 * picture/sea.js builds the same shape in TSL, so change both together.
 * @param {Pool | null} pool @param {number} x @param {number} z @param {number} t
 */
export function whirlHeight(pool, x, z, t) {
  const k = whirlStrength(pool, t);
  if (!pool || !k) return 0;
  const dx = x - pool.x, dz = z - pool.z, far = Math.hypot(dx, dz) / WHIRL.RADIUS;
  if (far >= 1.2) return 0;
  const funnel = Math.max(0, 1 - far) ** 2 * WHIRL.DEPTH;
  const lip = (1 - smooth(0, 0.22, Math.abs(far - 0.9))) * WHIRL.LIP;
  const ridge = Math.sin((Math.atan2(dz, dx) - t * WHIRL.CHURN) * 3 + far * WHIRL.TWIST) * WHIRL.RIDGE * smooth(0.08, 0.35, far) * (1 - smooth(0.65, 1, far));
  return (lip + ridge - funnel) * k;
}

/** @param {import('./index.js').Env} env */
export function createWhirlpool(env) {
  // its own stream where the host has one, so the event does not shift the battle's dice
  const random = env.whirlRandom ?? env.random;

  /** The pull on a ship at time t, 0..1: strength, fading out toward the rim @param {{ x: number, z: number }} sh @param {number} t */
  function grip(sh, t) {
    const pool = whirl.current, k = whirlStrength(pool, t);
    if (!pool || !k) return 0;
    return k * Math.max(0, Math.min(1, (WHIRL.RADIUS - Math.hypot(sh.x - pool.x, sh.z - pool.z)) / (WHIRL.RADIUS * 0.3)));
  }

  /** One step of a caught ship: round the eye, in toward the ring, bow along the flow, sails useless @param {import('./ships.js').Ship} sh @param {number} dt @param {number} t */
  function pull(sh, dt, t) {
    const w = grip(sh, t);
    if (!w) return;
    const { x, z } = /** @type {Pool} */ (whirl.current);
    const dx = sh.x - x, dz = sh.z - z, d = Math.hypot(dx, dz) || 1;
    const turn = WHIRL.SPIN * w * dt, c = Math.cos(turn), s = Math.sin(turn);
    const to = (d + (WHIRL.RING - d) * Math.min(1, 0.6 * w * dt)) / d;
    const nx = (dx * c - dz * s) * to, nz = (dx * s + dz * c) * to;
    sh.x = x + nx; sh.z = z + nz;
    // the hull turns with the water (the helm still works against it), and settles bow-first along the flow: a broadside faces the eye
    sh.h -= turn;
    sh.h += wrap(Math.atan2(-nz, nx) - sh.h) * Math.min(1, 0.6 * w * dt);
    sh.speed *= 1 - Math.min(1, 2.5 * w * dt);
  }

  /** May the eye open here? Open water, inside the sea, its whole reach clear of every safe port @param {number} x @param {number} z */
  const fits = (x, z) => Math.hypot(x, z) < ARENA - WHIRL.RADIUS && !env.land.overlap([x, 0.5, z], { radius: CLEAR })
    && PORTS.every(p => Math.hypot(x - p.anchor.x, z - p.anchor.z) > SAFE + WHIRL.RADIUS);

  /** Open one with its eye at (x, z) now @param {number} x @param {number} z */
  function open(x, z) {
    whirl.current = { x, z, t0: env.now() };
    env.events.emit('whirl:open', { x, z });
  }

  /** A spot by a random captain out of safe waters: between it and its nearest neighbour, else a random point near it @param {import('./ships.js').Ship[]} ships */
  function spawn(ships) {
    const captains = ships.filter(s => s.captain && s.alive && !safeWaters(s.x, s.z));
    if (!captains.length) return false;
    const c = random.pick(captains);
    const gap = s => Math.hypot(s.x - c.x, s.z - c.z);
    const other = ships.filter(s => s !== c && s.alive && gap(s) < PARTNER).sort((a, b) => gap(a) - gap(b))[0];
    for (let i = 0; i < 12; i++) {
      const a = random.range(0, Math.PI * 2), r = other ? random.range(0, 8) : random.range(8, 24);
      const x = (other ? (c.x + other.x) / 2 : c.x) + Math.sin(a) * r, z = (other ? (c.z + other.z) / 2 : c.z) + Math.cos(a) * r;
      if (!fits(x, z)) continue;
      open(x, z);
      return true;
    }
    return false;
  }

  /** The server's clock of the event: it only runs while a captain sails @param {number} dt @param {import('./ships.js').Ship[]} ships */
  function fixed(dt, ships) {
    if (whirl.current) {
      if (env.now() - whirl.current.t0 >= WHIRL.SECONDS) whirl.current = null;
      return;
    }
    if (!ships.some(s => s.captain && s.alive)) return;
    whirl.wait ??= random.range(WHIRL.FIRST[0], WHIRL.FIRST[1]);
    if ((whirl.wait -= dt) > 0) return;
    whirl.wait = spawn(ships) ? random.range(WHIRL.EVERY[0], WHIRL.EVERY[1]) : RETRY;
  }

  const whirl = {
    /** The pool open now, or null @type {Pool | null} */ current: null,
    /** Seconds of sailing until the next one (drawn when the first captain sails) @type {number | null} */ wait: null,
    grip, pull, open, fixed, fits,
    /** @param {number} x @param {number} z @param {number} t */
    lift: (x, z, t) => whirlHeight(whirl.current, x, z, t),
    clear() { whirl.current = null; },
  };
  return whirl;
}
