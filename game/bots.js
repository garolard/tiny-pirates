// @ts-check
// Enemy captains: each steers its own ship with the same controls the player has (throttle, rudder, 'ship.fire').
// Far away it closes in; near it turns to bring a broadside to bear at its preferred range, fires with a lead on the target and an error that grows
// with distance and with how hard its own deck is rolling, and runs from the edge of the sea.
import { ARENA } from './coast.js';
import { RANGE } from './cannons.js';

/** @param {any} engine @param {{ ships: any }} deps */
export function createBots(engine, { ships }) {
  /** per-ship captain memory: preferred range, which side it likes, a think timer */
  const minds = new Map();
  const R = () => engine.random.next();

  function mind(sh) {
    let m = minds.get(sh.id);
    if (!m) { m = { tack: 0, range: 17 + R() * 9, side: R() < 0.5 ? 1 : -1, think: R(), aim: 0.9 + R() * 0.6 }; minds.set(sh.id, m); }
    return m;
  }

  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  function fixed(dt) {
    const target = ships.player;
    for (const sh of ships.list) {
      if (sh.team !== 'enemy' || !sh.alive) continue;
      const m = mind(sh);
      if (sh.anchored) sh.anchored = false;
      let want = sh.h, sail = 0.8;
      const r = Math.hypot(sh.x, sh.z);
      if (r > ARENA + 5 && !(target && target.alive && Math.hypot(target.x, target.z) > ARENA - 20)) {
        want = Math.atan2(-sh.x, -sh.z);   // back toward the middle
      } else if (target && target.alive) {
        const dx = target.x - sh.x, dz = target.z - sh.z, dist = Math.hypot(dx, dz);
        const toT = Math.atan2(dx, dz);
        if (dist > m.range + 18) {
          want = toT + m.side * 0.25;       // close in, slightly off the line
          sail = 1;
        } else {
          // circle at the preferred range with the target on the beam; lean in or out to hold the range
          const off = Math.max(-0.6, Math.min(0.6, (dist - m.range) / 18));
          want = toT - m.side * (Math.PI / 2 - off);
          sail = dist < m.range * 0.6 ? 1 : 0.7;
        }
        // keep clear of other hulls
        for (const o of ships.list) {
          if (o === sh || o.sinkT > 2) continue;
          const ox = o.x - sh.x, oz = o.z - sh.z, od = Math.hypot(ox, oz);
          if (od < (sh.length + o.length) * 0.9) {
            const away = Math.atan2(-ox, -oz);
            want = want + wrap(away - want) * 0.5;
          }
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
              engine.colliders.lineClear([sh.x, 1, sh.z], [tx, 1, tz]) && engine.ops.can('ship.fire', { ship: sh.id, x: tx, z: tz }).ok) engine.ops.run('ship.fire', { ship: sh.id, x: tx, z: tz }, { source: 'game' });
        }
      }
      // Pick a side once and follow the shore until the intended course clears it.
      const reach = sh.length + Math.max(0, sh.speed) * 1.8;
      const hit = engine.colliders.sweep([sh.x, 1, sh.z],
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

  return { fixed, clear: () => minds.clear() };
}
