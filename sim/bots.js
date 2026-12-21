// @ts-check
// Enemy captains: each steers its own ship with the same controls a captain has (throttle, rudder, a broadside through cannons.fire).
// Each ship patrols its own route until a captain comes close (the nearest one outside a port's safe waters), and leaves captains in safe waters
// be. Give chase a wider radius so crossing the lookout line doesn't flip the helm back and forth.
import { ROUTES } from './routes.js';
import { ARENA } from './coast.js';
import { RANGE } from './cannons.js';
import { safeWaters } from './ports.js';

const SPOT = RANGE.max, BREAK_OFF = 76;

/**
 * @param {import('./index.js').Env} env
 * @param {{ ships: ReturnType<typeof import('./ships.js').createShips>, cannons: ReturnType<typeof import('./cannons.js').createCannons> }} deps
 */
export function createBots(env, { ships, cannons }) {
  const minds = new Map();
  const R = () => env.random.next();

  function mind(sh) {
    let m = minds.get(sh.id);
    if (!m) {
      m = { waypoint: sh.leg, chasing: false, tack: 0, range: 17 + R() * 9, side: R() < 0.5 ? 1 : -1, think: R(), aim: 0.9 + R() * 0.6 };
      minds.set(sh.id, m);
    }
    return m;
  }

  const orders = () => Object.fromEntries([...minds].map(([id, { waypoint, chasing }]) => [id, { waypoint, chasing }]));
  env.events.on('ship:sunk', ({ id }) => minds.delete(id));
  env.events.on('ships:loaded', () => minds.clear());

  /** @param {any} data */
  function load(data) {
    for (const sh of ships.list) {
      const order = data?.[sh.id];
      if (sh.team !== 'enemy' || !order) continue;
      const m = mind(sh);
      m.chasing = order.chasing === true;
      if (Number.isInteger(order.waypoint) && ROUTES[sh.route][order.waypoint]) m.waypoint = order.waypoint;
    }
  }

  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  /** The nearest captain this ship may chase: afloat and outside every port's safe waters @param {any} sh */
  function quarry(sh) {
    let best = null, dist = Infinity;
    for (const c of ships.list) {
      if (!c.captain || !c.alive || safeWaters(c.x, c.z) || c.shield > 0) continue;
      const d = Math.hypot(c.x - sh.x, c.z - sh.z);
      if (d < dist) { best = c; dist = d; }
    }
    return { target: best, dist };
  }

  /** @param {number} dt */
  function fixed(dt) {
    for (const sh of ships.list) {
      if (sh.team !== 'enemy' || !sh.alive) continue;
      const m = mind(sh);
      if (sh.anchored) sh.anchored = false;
      // A captain in a port's safe waters is left alone: no chase, no fire.
      const { target, dist } = quarry(sh);
      m.chasing = dist <= (m.chasing ? BREAK_OFF : SPOT);
      let want, sail = 1 / 3;
      const r = Math.hypot(sh.x, sh.z);
      if (r > ARENA + 5 && !(m.chasing && Math.hypot(target.x, target.z) > ARENA - 20)) {
        want = Math.atan2(-sh.x, -sh.z);   // back toward the middle
      } else if (!m.chasing) {
        const route = ROUTES[sh.route];
        let [x, z] = route[m.waypoint];
        if (Math.hypot(x - sh.x, z - sh.z) < sh.length * 1.5) {
          m.waypoint = (m.waypoint + 1) % route.length;
          [x, z] = route[m.waypoint];
        }
        want = Math.atan2(x - sh.x, z - sh.z);
      } else {
        const toT = Math.atan2(target.x - sh.x, target.z - sh.z);
        if (dist > m.range + 18) {
          want = toT + m.side * 0.25;       // close in, slightly off the line
          sail = 0.85;
        } else {
          // circle at the preferred range with the target on the beam; lean in or out to hold the range
          const off = Math.max(-0.6, Math.min(0.6, (dist - m.range) / 18));
          want = toT - m.side * (Math.PI / 2 - off);
          sail = dist < m.range * 0.6 ? 1 : 0.7;
        }
        // fire when a broadside bears: lead the target by the ball's flight time, miss by more far away and on a rolling deck
        m.think -= dt;
        if (m.think <= 0 && dist < RANGE.max - 14) {
          m.think = 0.25;
          const flight = dist / 24;
          const err = (2.5 + dist * 0.16 + Math.abs(sh.roll) * 30) * m.aim;
          const tx = target.x + Math.sin(target.h) * target.speed * flight + (R() - 0.5) * 2 * err;
          const tz = target.z + Math.cos(target.h) * target.speed * flight + (R() - 0.5) * 2 * err;
          const bearing = Math.abs(wrap(toT - sh.h));
          if (bearing > 0.75 && bearing < Math.PI - 0.75 &&
              env.land.lineClear([sh.x, 1, sh.z], [tx, 1, tz]) && cannons.canFire(sh, tx, tz) === true) cannons.fire(sh, tx, tz);
        }
      }
      // Keep clear of other hulls on patrol and in combat.
      for (const o of ships.list) {
        if (o === sh || o.sinkT > 2) continue;
        const ox = o.x - sh.x, oz = o.z - sh.z, od = Math.hypot(ox, oz);
        if (od < (sh.length + o.length) * 0.9) {
          const away = Math.atan2(-ox, -oz);
          want = want + wrap(away - want) * 0.5;
        }
      }
      // Pick a side once and follow the shore until the intended course clears it.
      const reach = sh.length + Math.max(0, sh.speed) * 1.8;
      const hit = env.land.sweep([sh.x, 1, sh.z],
        [sh.x + reach * Math.sin(want), 1, sh.z + reach * Math.cos(want)], { radius: sh.beam / 2 });
      if (hit) {
        const outward = Math.atan2(hit.normal.x, hit.normal.z);
        m.tack ||= Math.sign(wrap(want - outward)) || m.side;
        want = outward + m.tack * 1.24;
        if (hit.distance < sh.length) sail = 0.35;
      } else m.tack = 0;
      const turn = wrap(want - sh.h);
      sh.ctrl.turn = Math.max(-1, Math.min(1, -turn * 2.2));
      sh.ctrl.throttle = Math.max(-1, Math.min(1, (sail - sh.sail) * 4));
    }
  }

  return { fixed, clear: () => minds.clear(), save: orders, load, orders };
}
