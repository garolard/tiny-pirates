// @ts-check
// Ships: the one owner of every ship's state. Controllers (the player's helm, sim/bots.js, a captain's inputs on the server) only write
// ship.ctrl { throttle, turn }; this file moves the ships, floats them on the waves (heave, pitch, roll, surfing down slopes), keeps them apart,
// sinks them and saves them. No drawing here: game/ships.js builds and places the models from this state.
import { waveSample, waveHeight } from './waves.js';
import { ARENA, PIERS, beach } from './coast.js';
import { KINDS, hull } from './hulls.js';
import { safeWaters } from './ports.js';
import { HENS, FIRE, WEAPONS, weaponOf } from './weapons.js';

export { KINDS };
export const SINK_SECONDS = 7;
/** PvP rules (the shared sea): seconds a newly moored captain cannot be hurt, and how long a captain's hit earns the credit for a sink */
export const SHIELD = 60, CREDIT = 30;

/**
 * @typedef {{ id: string, kind: keyof typeof KINDS, team: 'player' | 'enemy', captain: string | null, name: string,
 *   x: number, z: number, h: number, speed: number, sail: number, rudder: number, anchored: boolean,
 *   weapon: string, hens: number, fires: { by: string, ticks: number }[], burnIn: number, hp: number, maxHp: number, shield: number, lastHit: { by: string, at: number } | null, uid: number, route: number, leg: number, alive: boolean, sinkT: number, reload: { [side: string]: number },
 *   vx: number, vz: number, heave: number, pitch: number, roll: number, pitchV: number, rollV: number, heaveV: number,
 *   ctrl: { throttle: number, turn: number }, length: number, beam: number, height: number, guns: import('./hulls.js').Gun[] }} Ship
 */

/** Seconds a side takes to reload: the hull's pace times the weapon's @param {{ kind: keyof typeof KINDS, weapon: string }} sh */
export const reloadOf = sh => KINDS[sh.kind].reload * WEAPONS[sh.weapon].reload;

/**
 * May `a`'s guns or ram hurt `b`? Enemies (and the shore) spare each other; a captain spares only its own ship: full PvP.
 * @param {{ team: string, uid?: number } | null | undefined} a @param {Ship} b
 */
export function hostile(a, b) {
  if (!a) return b.team !== 'enemy';
  if (a.uid !== undefined && a.uid === b.uid) return false;
  return !(a.team === 'enemy' && b.team === 'enemy');
}

/**
 * @param {import('./index.js').Env} env
 * @param {{ pvp?: boolean, whirl?: ReturnType<typeof import('./whirlpool.js').createWhirlpool> }} [o] pvp: the shared sea's rules: captains in safe waters or under their spawn shield take no damage
 */
export function createShips(env, { pvp = false, whirl } = {}) {
  /** @type {Ship[]} */ const list = [];
  const previous = new Map();
  const s = { h: 0, gx: 0, gz: 0 };
  let uid = 0;
  // ships saved before patrol loops travelled with them
  const OLD_ROUTES = { 'brig-1': 0, 'brig-2': 1, galleon: 2 };

  /** @param {{ id: string, kind: keyof typeof KINDS, team: 'player' | 'enemy', name: string, x: number, z: number, h: number, captain?: string | null, hp?: number, sail?: number, anchored?: boolean, speed?: number, route?: number, leg?: number, shield?: number, weapon?: string }} o */
  function spawn(o) {
    const K = KINDS[o.kind], H = hull(o.kind);
    /** @type {Ship} */
    const ship = {
      id: o.id, kind: o.kind, team: o.team, name: o.name, captain: o.captain ?? (o.team === 'player' ? o.id : null),
      uid: uid++, route: o.route ?? OLD_ROUTES[o.id] ?? 0, leg: o.leg ?? 0,
      x: o.x, z: o.z, h: o.h, speed: o.speed ?? 0, sail: o.sail ?? 0.5, rudder: 0, anchored: o.anchored ?? false,
      weapon: weaponOf(o.weapon), hens: 0, fires: [], burnIn: 0,
      hp: o.hp ?? K.hp, maxHp: K.hp, shield: o.shield ?? 0, lastHit: null, alive: (o.hp ?? K.hp) > 0, sinkT: 0, reload: { '1': 0, '-1': 0 },
      vx: 0, vz: 0, heave: 0, pitch: 0, roll: 0, pitchV: 0, rollV: 0, heaveV: 0,
      ctrl: { throttle: 0, turn: 0 }, length: H.length, beam: H.beam, height: H.height, guns: H.guns,
    };
    // A ship saved before the harbor existed may be deep inside the quay.
    if (!beach(ship)) {
      // Follow the piers out toward their open ends.
      ship.z = PIERS[0].z + PIERS[0].halfLength + ship.length / 2 + 1;
      ship.speed = 0;
    }
    ship.heave = waveHeight(env.weather, ship.x, ship.z, env.now());
    list.push(ship);
    env.events.emit('ship:spawn', { id: ship.id });
    return ship;
  }

  function clear() {
    list.length = 0; previous.clear(); uid = 0;
  }

  /** Take one ship off the sea (a wreck that has gone under) @param {string} id */
  function remove(id) {
    const i = list.findIndex(sh => sh.id === id);
    if (i < 0) return;
    previous.delete(list[i]);
    list.splice(i, 1);
  }

  /** Forward unit vector (x, z) of a heading */
  const fwdX = h => Math.sin(h), fwdZ = h => Math.cos(h);

  /** Is this ship out of harm's way under the PvP rules (safe waters, spawn shield)? @param {Ship} sh */
  const spared = sh => pvp && !!sh.captain && (sh.shield > 0 || !!safeWaters(sh.x, sh.z));

  /**
   * Damage: the one place hp goes down. `by` is the ship (or 'shore') that did it; a sunk ship's `credit` is the last captain who hit it within
   * CREDIT seconds, so a captain who wore a ship down still gets it when the shore or a bot finishes it.
   * @param {Ship} sh @param {number} amount @param {string} by @param {boolean} [burn] a fire's tick, not a blow
   */
  function damage(sh, amount, by, burn = false) {
    if (!sh.alive || spared(sh)) return;
    sh.hp = Math.max(0, sh.hp - amount);
    const now = env.now();
    if (get(by)?.captain === by && by !== sh.id) sh.lastHit = { by, at: now };
    env.events.emit('ship:hit', { id: sh.id, amount, by, hp: sh.hp, burn });
    if (sh.hp <= 0) {
      sh.alive = false; sh.sinkT = 0; sh.fires = [];
      const credit = sh.lastHit && now - sh.lastHit.at <= CREDIT ? sh.lastHit.by : null;
      env.events.emit('ship:sunk', { id: sh.id, by, credit });
    }
  }

  /** Hens loose on deck (sim/weapons.js): the crew chases them instead of working the ship, for a while @param {Ship} sh */
  function henhouse(sh) {
    if (sh.alive && !spared(sh)) sh.hens = HENS.SECONDS;
  }

  /** One more fire on board (sim/weapons.js FIRE), lit by `by`, who gets the credit for what it burns @param {Ship} sh @param {string} by */
  function ignite(sh, by) {
    if (!sh.alive || spared(sh)) return;
    if (!sh.fires.length) sh.burnIn = FIRE.EVERY;
    sh.fires.push({ by, ticks: FIRE.TICKS });
  }

  /** The fires on board tick together, one blow per captain who lit them; out of harm's way (safe waters) they are put out @param {Ship} sh @param {number} dt */
  function burn(sh, dt) {
    if (!sh.fires.length) return;
    if (spared(sh)) { sh.fires = []; return; }
    if ((sh.burnIn -= dt) > 0) return;
    sh.burnIn += FIRE.EVERY;
    /** @type {Map<string, number>} */ const dealt = new Map();
    for (const f of sh.fires) { dealt.set(f.by, (dealt.get(f.by) ?? 0) + FIRE.DAMAGE); f.ticks--; }
    sh.fires = sh.fires.filter(f => f.ticks > 0);
    for (const [by, amount] of dealt) damage(sh, amount, by, true);
  }

  /** Another hull under the same captain (a bigger ship bought, or the sloop again after a sink): new and sound, the guns' weapon kept @param {Ship} sh @param {keyof typeof KINDS} kind */
  function refit(sh, kind) {
    const { length, beam, height, guns } = hull(kind), { hp } = KINDS[kind];
    Object.assign(sh, { kind, length, beam, height, guns, hp, maxHp: hp });
  }

  /** Repair: beside refit, the one place hp goes up; returns how much was patched @param {Ship} sh @param {number} amount */
  function repair(sh, amount) {
    if (!sh.alive) return 0;
    const before = sh.hp;
    sh.hp = Math.min(sh.maxHp, sh.hp + amount);
    env.events.emit('ship:repaired', { id: sh.id, amount: sh.hp - before, hp: sh.hp });
    return sh.hp - before;
  }

  /** Sails, rudder, wind, waves pushing the hull, the sea's edge: one step of a ship's motion @param {Ship} sh @param {number} dt @param {number} t */
  function move(sh, dt, t) {
    const K = KINDS[sh.kind];
    for (const side of ['1', '-1']) sh.reload[side] = Math.max(0, sh.reload[side] - dt * (sh.hens > 0 ? HENS.RELOAD : 1));
    if (sh.shield > 0) sh.shield = Math.max(0, sh.shield - dt);
    if (sh.hens > 0) sh.hens = Math.max(0, sh.hens - dt);

    if (sh.alive) {
      // sails: the throttle trims them; anchor down keeps them furled
      sh.sail = Math.min(1, Math.max(0, sh.sail + sh.ctrl.throttle * 0.6 * dt));
      const healthy = (0.55 + 0.45 * Math.min(1, sh.hp / sh.maxHp)) * (sh.hens > 0 ? HENS.SAIL : 1);
      // wind: running before it is fastest, beating into it slowest (sim/wind.js)
      const target = sh.anchored ? 0 : sh.sail * K.maxSpeed * healthy * env.wind.sailing(sh.h);
      const rate = sh.anchored ? 3.2 : target > sh.speed ? K.accel : 0.9;
      sh.speed += Math.sign(target - sh.speed) * Math.min(Math.abs(target - sh.speed), rate * dt);
      // rudder bites with speed; an anchored ship only swings slowly on its cable
      sh.rudder += (sh.ctrl.turn - sh.rudder) * Math.min(1, 4 * dt);
      const bite = sh.anchored ? 0.3 : 0.28 + 0.72 * Math.min(1, Math.abs(sh.speed) / 3.5);
      sh.h -= sh.rudder * K.turn * bite * dt;
    } else {
      sh.speed *= Math.max(0, 1 - 1.5 * dt);
      sh.sinkT += dt;
    }

    // waves: slopes push the hull (surfing down a crest, slowing up one); anchored ships hold their place
    waveSample(env.weather, sh.x, sh.z, t, s);
    const fx = fwdX(sh.h), fz = fwdZ(sh.h);
    const hold = sh.anchored ? 0.25 : 1;
    sh.vx += -s.gx * 2.2 * hold * dt; sh.vz += -s.gz * 2.2 * hold * dt;
    const damp = Math.max(0, 1 - (sh.anchored ? 2.5 : 0.7) * dt);
    sh.vx *= damp; sh.vz *= damp;
    sh.speed -= (fx * s.gx + fz * s.gz) * 1.6 * dt * (sh.anchored ? 0 : 1);

    // the edge of the map: the current turns ships back
    const r = Math.hypot(sh.x, sh.z);
    if (r > ARENA) {
      const push = Math.min(12, (r - ARENA) * 0.6);
      sh.x -= (sh.x / r) * push * dt; sh.z -= (sh.z / r) * push * dt;
    }

    sh.x += (fx * sh.speed + sh.vx) * dt;
    sh.z += (fz * sh.speed + sh.vz) * dt;
    whirl?.pull(sh, dt, t);
  }

  /** The sea's surface where a hull sits: the waves, and the funnel of a whirlpool @param {number} x @param {number} z @param {number} t */
  const level = (x, z, t) => waveHeight(env.weather, x, z, t) + (whirl?.lift(x, z, t) ?? 0);

  /** Float: heave, pitch and roll follow the surface under bow, stern and both sides, through springs so a big hull lags a little @param {Ship} sh @param {number} dt @param {number} t */
  function float(sh, dt, t) {
    const K = KINDS[sh.kind];
    const fx = fwdX(sh.h), fz = fwdZ(sh.h);
    const half = sh.length * 0.4, side = sh.beam * 0.5, rx = Math.cos(sh.h), rz = -Math.sin(sh.h);
    const hb = level(sh.x + fx * half, sh.z + fz * half, t), hs = level(sh.x - fx * half, sh.z - fz * half, t);
    const hr = level(sh.x + rx * side, sh.z + rz * side, t), hl = level(sh.x - rx * side, sh.z - rz * side, t);
    const sinking = sh.alive ? 0 : Math.min(1, sh.sinkT / SINK_SECONDS);
    const heaveT = (level(sh.x, sh.z, t) * 2 + hb + hs + hr + hl) / 6 - 0.05 - sinking * sinking * 4.5;
    const pitchT = Math.atan2(hb - hs, half * 2) * 0.85 - sinking * 0.35;
    const heel = -sh.rudder * Math.min(1, Math.abs(sh.speed) / K.maxSpeed) * 0.07;
    const rollT = Math.atan2(hr - hl, side * 2) * 0.8 + heel + sinking * 0.55;
    const k = 26, c = 7;
    sh.heaveV += ((heaveT - sh.heave) * k - sh.heaveV * c) * dt; sh.heave += sh.heaveV * dt;
    sh.pitchV += ((pitchT - sh.pitch) * k - sh.pitchV * c) * dt; sh.pitch += sh.pitchV * dt;
    sh.rollV += ((rollT - sh.roll) * 18 - sh.rollV * 4) * dt; sh.roll += sh.rollV * dt;
  }

  /** One fixed step for every ship @param {number} dt */
  function fixed(dt) {
    const t = env.now();
    for (const sh of list) {
      previous.set(sh, { x: sh.x, z: sh.z, h: sh.h });
      move(sh, dt, t);
      float(sh, dt, t);
      burn(sh, dt);
    }
    collide();
    for (const sh of list) {
      // A long hull cannot turn broadside inside a narrow berth.
      if (sh.sinkT < 2 && !beach(sh)) Object.assign(sh, previous.get(sh), { speed: 0 });
    }
  }

  /** One ship on its own at time t (a captain's own prediction in the browser): motion, float, shore; no hull collisions @param {Ship} sh @param {number} dt @param {number} t */
  function stepOne(sh, dt, t) {
    const before = { x: sh.x, z: sh.z, h: sh.h };
    move(sh, dt, t);
    float(sh, dt, t);
    if (sh.sinkT < 2 && !beach(sh)) Object.assign(sh, before, { speed: 0 });
  }

  /** Hulls as three circles each; overlapping hulls push apart and scrape */
  function collide() {
    const pts = sh => {
      const fx = fwdX(sh.h), fz = fwdZ(sh.h), q = sh.length / 3;
      return [-1, 0, 1].map(i => [sh.x + fx * q * i, sh.z + fz * q * i]);
    };
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.sinkT > 2 || b.sinkT > 2) continue;
      if (Math.hypot(a.x - b.x, a.z - b.z) > (a.length + b.length) / 2) continue;
      const pa = pts(a), pb = pts(b), rad = (a.beam + b.beam) / 2 * 0.9;
      for (const [ax, az] of pa) for (const [bx, bz] of pb) {
        const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz);
        if (d >= rad || d < 1e-4) continue;
        const push = (rad - d) / 2, nx = dx / d, nz = dz / d;
        a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
        const closing = (a.speed * (fwdX(a.h) * nx + fwdZ(a.h) * nz)) - (b.speed * (fwdX(b.h) * nx + fwdZ(b.h) * nz));
        // hulls swirled together by a whirlpool only bump
        if (closing > 2.5 && hostile(a, b) && !whirl?.grip(a, env.now()) && !whirl?.grip(b, env.now())) { damage(a, closing * 0.4, b.id); damage(b, closing * 0.6, a.id); }   // ramming hurts; allies only bump
        a.speed *= 0.96; b.speed *= 0.96;
      }
    }
  }

  const get = /** @param {string} id */ id => list.find(sh => sh.id === id) ?? null;

  /** A captain's own ship, or a refusal code @param {string} ship @param {string} actor */
  function mine(ship, actor) {
    const sh = get(ship);
    return !sh ? 'noShip' : sh.captain !== actor ? 'notYours' : !sh.alive ? 'sunk' : sh;
  }

  /** @type {Record<string, import('./index.js').Op>} */
  const ops = {
    'ship.anchor': {
      desc: 'Drop or weigh a ship\'s anchor',
      args: { ship: 'string' },
      can: ({ ship }, actor) => { const sh = mine(ship, actor); return typeof sh === 'string' ? sh : true; },
      run({ ship }) {
        const sh = /** @type {Ship} */ (get(ship));
        sh.anchored = !sh.anchored;
        env.events.emit('ship:anchor', { id: sh.id, anchored: sh.anchored });
        return sh.anchored;
      },
      reasons: { noShip: 'No such ship', notYours: 'Not your ship', sunk: 'The ship has sunk' },
    },
  };

  const api = {
    list, spawn, remove, clear, damage, henhouse, ignite, refit, repair, fixed, stepOne, float, get, mine, ops, spared,
    /** The captain this machine plays: the captain's id from the server's welcome ('player' before it, and in Node tests). The server has none. */
    local: 'player',
    /** This machine's captain's ship (tools, tests, the HUD, the helm). The server never asks for it. */
    get player() { return list.find(sh => sh.captain === api.local) ?? null; },
    /** Every captain's ship, afloat or sinking */
    get captains() { return list.filter(sh => sh.captain); },
    fwd: h => [fwdX(h), fwdZ(h)],
    SINK_SECONDS,
    save: () => ({ ships: list.map(sh => ({ id: sh.id, kind: sh.kind, team: sh.team, captain: sh.captain, name: sh.name, x: sh.x, z: sh.z, h: sh.h, speed: sh.speed, sail: sh.sail, anchored: sh.anchored, hp: sh.hp, weapon: sh.weapon, route: sh.route, leg: sh.leg, sunk: !sh.alive })) }),
    /** @param {any} data */
    load(data) {
      clear();
      for (const o of data?.ships ?? []) {
        const sh = spawn(o);
        if (o.sunk) { sh.alive = false; sh.sinkT = SINK_SECONDS; }
      }
      env.events.emit('ships:loaded', { count: list.length });
    },
  };
  return api;
}
