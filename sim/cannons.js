// @ts-check
// Cannons: broadsides aimed at a point on the water. plan() is the one ballistic solution (the aim preview and the shot both use it);
// fire() sends a staggered volley; balls fall, hit hulls (a box test in each ship's frame), hit land or splash into the waves. Shore batteries
// fire at the nearest captain in range. Waves matter twice: the ship's roll lifts or drops the barrels at the moment of firing, and a ball is
// in the water where the waves are, not at y = 0. A ship's weapon (sim/weapons.js) sets what flies: hens skip off the water and run loose on the deck
// they hit; burning pitch flies a short way and sets the ship it hits on fire. Events for the picture and sound: ball:launch, ball:skip, ball:end (hit / land / splash / spent).
import { waveHeight } from './waves.js';
import { BATTERIES, GUN_HEIGHT } from './coast.js';
import { hostile, reloadOf } from './ships.js';
import { safeWaters } from './ports.js';
import { WEAPONS } from './weapons.js';

/** The iron cannons' reach, meters (the enemy fleet's); each weapon has its own */
export const RANGE = WEAPONS.cannon.range;
const GRAVITY = 9.8, STAGGER = 0.09, BALL_LIFE = WEAPONS.cannon.life;
const ARC = { min: (35 * Math.PI) / 180, max: (145 * Math.PI) / 180 };   // the broadside's arc off the bow
/** Shore guns: seconds between shots, ball speed, barrel length (m), and how close / far they engage */
export const SHORE = { RELOAD: 6, SPEED: 22, BARREL: 2.75, NEAR: 6, FAR: 38 };

/**
 * @typedef {{ id: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, owner: number, team: string, by: string,
 *   life: number, dmg: number, shot: string, skips: number }} Ball
 */

/**
 * @param {import('./index.js').Env} env
 * @param {{ ships: ReturnType<typeof import('./ships.js').createShips>, shoreGuns?: boolean, pvp?: boolean, whirl?: ReturnType<typeof import('./whirlpool.js').createWhirlpool> }} deps  pvp: captains cannot fire from safe waters
 */
export function createCannons(env, { ships, shoreGuns = true, pvp = false, whirl }) {
  /** Where a ball meets the water @param {number} x @param {number} z @param {number} t */
  const level = (x, z, t) => waveHeight(env.weather, x, z, t) + (whirl?.lift(x, z, t) ?? 0);
  /** @type {Ball[]} */ const flying = [];
  let serial = 0;
  const balls = {
    list: flying,
    get count() { return flying.length; },
    /** @param {number} id */ get: id => flying.find(b => b.id === id) ?? null,
    /**
     * A ball in the air. owner: the firing ship's uid (-1 = a shore gun); its team decides whom it can hurt.
     * @param {{ x: number, y: number, z: number, vx: number, vy: number, vz: number, owner: number, life?: number, dmg?: number, shot?: string, skips?: number, id?: number }} o
     */
    spawn(o) {
      const shooter = ships.list.find(s => s.uid === o.owner);
      /** @type {Ball} */
      const b = { id: o.id ?? ++serial, x: o.x, y: o.y, z: o.z, vx: o.vx, vy: o.vy, vz: o.vz, owner: o.owner, team: shooter?.team ?? 'enemy',
        by: shooter?.id ?? 'shore', life: o.life ?? BALL_LIFE, dmg: o.dmg ?? 0, shot: o.shot ?? 'ball', skips: o.skips ?? 0 };
      flying.push(b);
      return b;
    },
  };
  /** @type {{ at: number, ship: any, gun: any, v: number[] }[]} */
  const queue = [];   // staggered gun firing within a volley
  let clock = 0;
  /** Shore guns: where each points (yaw, pitch above level) and its reload; the picture turns its barrel to match */
  const shore = BATTERIES.map(site => ({ ...site, yaw: site.bearing, pitch: 0, reload: 2.5 }));

  function launch(x, y, z, v, owner, dmg, dx, dz, { shot, skips, life } = WEAPONS.cannon) {
    const b = balls.spawn({ x, y, z, vx: v[0], vy: v[1], vz: v[2], owner, dmg, shot, skips, life });
    env.events.emit('ball:launch', { id: b.id, x, y, z, v, dx, dz, shore: owner === -1, shot });
  }

  // The beach extends below sea level even when a trough exposes it.
  /** @param {number} x @param {number} y @param {number} z */
  const hitsLand = (x, y, z) => env.land.overlap([x, Math.max(0, y), z], { radius: 0.14 });

  function defendCoast(dt) {
    const targets = ships.list.filter(sh => sh.captain && sh.alive && hostile(null, sh) && !ships.spared(sh));   // no shots wasted on the spared
    if (!targets.length) return;
    const { RELOAD, SPEED, BARREL, NEAR, FAR } = SHORE;
    for (const b of shore) {
      b.reload = Math.max(0, b.reload - dt);
      let sh = null, dist = Infinity;
      for (const t of targets) { const d = Math.hypot(t.x - b.x, t.z - b.z); if (d < dist) { sh = t; dist = d; } }
      if (!sh || dist < NEAR || dist > FAR) continue;
      const lead = (dist - BARREL) / SPEED * sh.speed * 0.75;
      const tx = sh.x + Math.sin(sh.h) * lead, tz = sh.z + Math.cos(sh.h) * lead;
      const yaw = Math.atan2(tx - b.x, tz - b.z);
      if (Math.cos(yaw - b.bearing) < 0.4) continue;
      // The barrel is part of the sight line. Gravity acts only after the ball clears it.
      const range = Math.hypot(tx - b.x, tz - b.z);
      const flight = (range - BARREL) / SPEED;
      const slope = (1 - GUN_HEIGHT + 0.5 * GRAVITY * flight * flight) / range;
      b.yaw = yaw; b.pitch = Math.atan(slope);
      if (b.reload > 0) continue;
      // the muzzle: the barrel's length along its yaw and pitch from the pivot on the tower
      const reach = BARREL * Math.cos(b.pitch), x = b.x + Math.sin(yaw) * reach, y = GUN_HEIGHT + BARREL * Math.sin(b.pitch), z = b.z + Math.cos(yaw) * reach;
      if (!env.land.lineClear([x, y, z], [tx, 1, tz])) continue;
      const dx = Math.sin(yaw), dz = Math.cos(yaw);
      launch(x, y, z, [dx * SPEED, slope * SPEED, dz * SPEED], -1, 5, dx, dz);
      b.reload = RELOAD;
    }
  }

  /**
   * The broadside solution for a ship toward a water point: which side fires, where each gun's ball lands, the launch velocity of each.
   * @param {any} sh @param {number} tx @param {number} tz @param {{ spread?: boolean }} [opts]
   */
  function plan(sh, tx, tz, opts = {}) {
    const { speed, range } = WEAPONS[sh.weapon];
    const fx = Math.sin(sh.h), fz = Math.cos(sh.h), rx = Math.cos(sh.h), rz = -Math.sin(sh.h);
    let dx = tx - sh.x, dz = tz - sh.z;
    let dist = Math.hypot(dx, dz) || 1;
    // bearing off the bow, and the side (+1 = the ship's +X side)
    const along = (dx * fx + dz * fz) / dist, across = (dx * rx + dz * rz) / dist;
    const side = across >= 0 ? 1 : -1;
    let b = Math.acos(Math.max(-1, Math.min(1, along)));
    const clamped = b < ARC.min || b > ARC.max;
    b = Math.max(ARC.min, Math.min(ARC.max, b));
    dist = Math.max(range.min, Math.min(range.max, dist));
    const ax = fx * Math.cos(b) + rx * side * Math.sin(b), az = fz * Math.cos(b) + rz * side * Math.sin(b);
    const aimX = sh.x + ax * dist, aimZ = sh.z + az * dist;
    // the roll at this moment: the firing side up sends balls long, down sends them short
    const tilt = sh.roll * side * 0.9;
    const guns = sh.guns.filter(g => g.side === side).map((g, index) => {
      const mx = sh.x + rx * g.x + fx * g.z, mz = sh.z + rz * g.x + fz * g.z, my = sh.heave + g.y + Math.sin(sh.roll) * g.x;
      // each gun aims at the point shifted by its place along the hull, so a volley lands in a line
      const gx = aimX + fx * g.z - mx, gz = aimZ + fz * g.z - mz, d = Math.hypot(gx, gz);
      const k = Math.min(1, (d * GRAVITY) / (speed * speed));
      let elev = 0.5 * Math.asin(k) + tilt;
      let yaw = Math.atan2(gx, gz);
      if (opts.spread) { elev += (env.random.next() - 0.5) * 0.03; yaw += (env.random.next() - 0.5) * 0.04; }
      const hz = Math.cos(elev) * speed;
      return { gun: g, delay: index * STAGGER, x: mx, y: my, z: mz, v: [Math.sin(yaw) * hz + fx * sh.speed, Math.sin(elev) * speed, Math.cos(yaw) * hz + fz * sh.speed] };
    });
    return { side, clamped, aimX, aimZ, dist, guns };
  }

  /**
   * First contact with water or land (for the preview)
   * @param {number} x @param {number} y @param {number} z @param {number[]} v @param {number} [delay] @param {number} [dt] the step to trace with @param {number} [life] the shot's
   */
  function trace(x, y, z, v, delay = 0, dt = env.dt?.() ?? 1 / 60, life = BALL_LIFE) {
    const pts = [];
    let [vx, vy, vz] = v;
    const t = env.now() + delay;
    const steps = dt > 0 ? Math.ceil(life / dt) : 0;
    for (let i = 0; i < steps; i++) {
      vy -= GRAVITY * dt;
      x += vx * dt; y += vy * dt; z += vz * dt;
      pts.push([x, y, z]);
      if (hitsLand(x, y, z) || (vy < 0 && y < level(x, z, t + (i + 1) * dt))) break;
    }
    return pts;
  }

  /** Can this ship fire a broadside toward (x, z) now? true or a refusal code @param {any} sh @param {number} x @param {number} z */
  function canFire(sh, x, z) {
    if (!sh) return 'noShip';
    if (!sh.alive) return 'sunk';
    if (pvp && sh.captain && safeWaters(sh.x, sh.z)) return 'safeWaters';
    const p = plan(sh, x, z);
    return sh.reload[String(p.side)] > 0 ? 'reloading' : true;
  }

  /** Fire a broadside (the caller checked canFire) @param {any} sh @param {number} x @param {number} z */
  function fire(sh, x, z) {
    const p = plan(sh, x, z, { spread: true });
    sh.reload[String(p.side)] = reloadOf(sh);
    sh.shield = 0;   // a captain who fires gives up the spawn shield
    p.guns.forEach(g => queue.push({ at: clock + g.delay + env.random.next() * 0.04, ship: sh, gun: g.gun, v: g.v }));
    sh.rollV -= p.side * 0.35;   // recoil heels the ship away from the guns
    env.events.emit('ship:fire', { id: sh.id, side: p.side, x: p.aimX, z: p.aimZ });
    return { side: p.side, guns: p.guns.length };
  }

  /** @type {Record<string, import('./index.js').Op>} */
  const ops = {
    'ship.fire': {
      desc: 'Fire a broadside from a ship toward a point on the water',
      args: { ship: 'string', x: 'number', z: 'number' },
      can({ ship, x, z }, actor) {
        const sh = ships.mine(ship, actor);
        return typeof sh === 'string' ? sh : canFire(sh, x, z);
      },
      run: ({ ship, x, z }) => fire(ships.get(ship), x, z),
      reasons: { noShip: 'No such ship', notYours: 'Not your ship', sunk: 'The ship has sunk', reloading: 'That side is still reloading',
        safeWaters: 'No firing in safe waters' },
    },
  };

  /** A shot with skips left bounces off the water, lower and slower each time; false when it is spent @param {Ball} b */
  function skip(b) {
    if (b.skips <= 0) return false;
    b.skips--;
    b.vx *= 0.75; b.vz *= 0.75;
    b.vy = Math.max(2.5, Math.min(4.5, -b.vy * 0.45));
    env.events.emit('ball:skip', { id: b.id, x: b.x, y: b.y, z: b.z, v: [b.vx, b.vy, b.vz], shot: b.shot });
    return true;
  }

  /** Move every ball one step: land, hulls, water, or spent @param {number} dt */
  function flyBalls(dt) {
    const t = env.now();
    for (let i = flying.length - 1; i >= 0; i--) {
      const b = flying[i];
      b.vy -= GRAVITY * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      let end = null;
      if (hitsLand(b.x, b.y, b.z)) end = 'land';
      else {
        // hulls: the ball's position in each ship's own frame against its box (hull and rigging)
        for (const sh of ships.list) {
          if (!sh.alive || !hostile({ team: b.team, uid: b.owner }, sh)) continue;
          const dx = b.x - sh.x, dz = b.z - sh.z;
          if (dx * dx + dz * dz > sh.length * sh.length) continue;
          const lz = dx * Math.sin(sh.h) + dz * Math.cos(sh.h), lx = dx * Math.cos(sh.h) - dz * Math.sin(sh.h), ly = b.y - sh.heave;
          if (Math.abs(lz) > sh.length / 2 || ly < -0.6 || ly > sh.height) continue;
          const hullHit = ly < 1.3 && Math.abs(lx) < sh.beam / 2 + 0.15;
          const rigHit = ly >= 1.3 && Math.abs(lx) < sh.beam / 2 + 0.3;
          if (!hullHit && !rigHit) continue;
          ships.damage(sh, hullHit ? b.dmg : b.dmg * 0.35, b.by);
          if (b.shot === 'hen') ships.henhouse(sh);
          if (b.shot === 'fire') ships.ignite(sh, b.by);
          sh.rollV += (lx > 0 ? -1 : 1) * 0.08;
          end = 'hit';
          break;
        }
        if (!end) {
          const w = level(b.x, b.z, t);
          if (b.vy < 0 && b.y < w) { b.y = w; if (!skip(b)) end = 'splash'; }
          else if ((b.life -= dt) <= 0) end = 'spent';
        }
      }
      if (!end) continue;
      flying.splice(i, 1);
      env.events.emit('ball:end', { id: b.id, x: b.x, y: b.y, z: b.z, kind: end, shot: b.shot });
    }
  }

  /** fixed step: fly the balls in the air, then fire the queued guns of each volley and the shore guns @param {number} dt */
  function fixed(dt) {
    clock += dt;
    flyBalls(dt);
    if (shoreGuns) defendCoast(dt);
    for (let i = queue.length - 1; i >= 0; i--) {
      const q = queue[i];
      if (q.at > clock) continue;
      queue.splice(i, 1);
      const sh = q.ship;
      if (!sh.alive) continue;
      const fx0 = Math.sin(sh.h), fz0 = Math.cos(sh.h), rx = Math.cos(sh.h), rz = -Math.sin(sh.h), g = q.gun;
      const x = sh.x + rx * g.x + fx0 * g.z, z = sh.z + rz * g.x + fz0 * g.z, y = sh.heave + g.y + Math.sin(sh.roll) * g.x;
      const weapon = WEAPONS[sh.weapon];
      const dmg = (sh.team === 'player' ? 6 + env.random.next() * 4 : 3.5 + env.random.next() * 3) * weapon.damage;
      launch(x, y, z, q.v, sh.uid, dmg, rx * g.side, rz * g.side, weapon);
    }
  }

  function clear() {
    queue.length = 0;
    for (const b of flying.splice(0)) env.events.emit('ball:end', { id: b.id, x: b.x, y: b.y, z: b.z, kind: 'cleared' });
    for (const b of shore) Object.assign(b, { reload: 2.5, yaw: b.bearing, pitch: 0 });
  }

  /**
   * A mirror of the server's balls, for a browser on the shared sea: launched / skipped / ended follow the server's ball:launch / ball:skip / ball:end, and follow(dt)
   * flies them under gravity for the picture. The server alone decides where a ball ends and what it hits.
   */
  const mirror = {
    /** @param {{ id: number, x: number, y: number, z: number, v: number[], shore?: boolean, shot?: string }} e */
    launched(e) {
      if (balls.get(e.id)) return;
      flying.push({ id: e.id, x: e.x, y: e.y, z: e.z, vx: e.v[0], vy: e.v[1], vz: e.v[2], owner: -2, team: 'mirror', by: '', life: BALL_LIFE + 2, dmg: 0, shot: e.shot ?? 'ball', skips: 0 });
      if (!e.shore) return;
      // the battery that fired turns its barrel to the shot and recoils
      const v = e.v, b = shore.reduce((a, s) => Math.hypot(s.x - e.x, s.z - e.z) < Math.hypot(a.x - e.x, a.z - e.z) ? s : a);
      Object.assign(b, { yaw: Math.atan2(v[0], v[2]), pitch: Math.atan2(v[1], Math.hypot(v[0], v[2])), reload: SHORE.RELOAD });
    },
    /** @param {{ id: number, x: number, y: number, z: number, v: number[] }} e */
    skipped(e) {
      const b = balls.get(e.id);
      if (b) Object.assign(b, { x: e.x, y: e.y, z: e.z, vx: e.v[0], vy: e.v[1], vz: e.v[2] });
    },
    /** @param {{ id: number, x: number, y: number, z: number }} e */
    ended(e) {
      const i = flying.findIndex(b => b.id === e.id);
      if (i >= 0) flying.splice(i, 1);
    },
    /** @param {number} dt */
    follow(dt) {
      for (const b of shore) b.reload = Math.max(0, b.reload - dt);
      for (let i = flying.length - 1; i >= 0; i--) {
        const b = flying[i];
        b.vy -= GRAVITY * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if ((b.life -= dt) <= 0 || b.y < -4) flying.splice(i, 1);   // its end never came (out of view): let it go quietly
      }
    },
  };

  return { plan, trace, hitsLand, canFire, fire, fixed, clear, balls, shore, ops, mirror };
}
