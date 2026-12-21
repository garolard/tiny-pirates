// @ts-check
// Floating loot: barrels, crates and chests that drift downwind until a captain sails through them. The one owner of loot on the sea: flotsam
// scattered over the channels on a new game, the cargo a sunk enemy spills and what captains jettison. Taking one is the op `loot.take`; the sea
// runs it for every captain whose hull touches a piece, and what fits goes into that captain's bag while the rest keeps floating. On the shared
// sea (pvp) a sunk captain spills the whole hold as crates and half its doubloons as a chest; the rest of the gold goes down with the sloop.
// game/loot.js draws each piece riding the waves.
import { ARENA, FIELD, coastField } from './coast.js';
import { prng } from './rand.js';

const REACH = 1.3;   // meters past the hull's side at which a piece is taken
const DRIFT = 0.18;  // meters per second downwind, per unit of wind strength

/** from: the captain who threw it overboard, until it floats free
 * @typedef {{ id: string, kind: 'barrel' | 'crate' | 'chest', goods: Record<string, number>, x: number, z: number, yaw: number, armed: boolean, from?: string | null }} Loot */

/** Distance to the nearest shore in meters (negative on land), from the baked coast field */
function shore(x, z) {
  const n = (2 * FIELD.HALF) / FIELD.RES;
  const i = Math.floor((x + FIELD.HALF) / FIELD.RES), j = Math.floor((z + FIELD.HALF) / FIELD.RES);
  return i < 0 || j < 0 || i >= n || j >= n ? FIELD.FAR : coastField()[j * n + i];
}

/** What a crate holds: mostly planks and rum, sometimes spices or silk @param {() => number} R */
function cargo(R) {
  const roll = R();
  return roll < 0.35 ? { planks: 2 + Math.floor(R() * 3) } : roll < 0.65 ? { rum: 2 + Math.floor(R() * 2) }
    : roll < 0.88 ? { spices: 1 + Math.floor(R() * 2) } : { silk: 1 };
}

/** The flotsam of a new game: the same pieces in the same channels every time, one dead ahead of the sloop to show how it works
 * @param {{ x: number, z: number, h: number }} start */
function flotsam(start) {
  const R = prng(0x10f7);
  /** @type {{ kind: Loot['kind'], goods: Record<string, number>, x: number, z: number }[]} */
  const list = [{ kind: 'barrel', goods: { rum: 2 }, x: start.x + Math.sin(start.h) * 16, z: start.z + Math.cos(start.h) * 16 }];
  while (list.length < 18) {
    const a = R() * Math.PI * 2, r = 40 + Math.sqrt(R()) * (ARENA - 70);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (shore(x, z) < 7 || list.some(p => Math.hypot(p.x - x, p.z - z) < 45)) continue;
    const roll = R();
    list.push(roll < 0.25 ? { kind: 'chest', goods: { gold: 15 + Math.floor(R() * 25) }, x, z }
      : roll < 0.55 ? { kind: 'barrel', goods: { rum: 1 + Math.floor(R() * 2) }, x, z }
      : { kind: 'crate', goods: cargo(R), x, z });
  }
  return list;
}

/** What each enemy kind spills when it sinks: a pay chest and some crates */
const SPILL = { brig: { gold: [40, 70], crates: 2 }, galleon: { gold: [160, 240], crates: 3 } };
/** Pieces of one good in a crate a sunk captain spills */
const CRATE = 5;

/**
 * @param {import('./index.js').Env} env
 * @param {{ ships: ReturnType<typeof import('./ships.js').createShips>, pvp?: boolean, mirror?: boolean }} deps  pvp: captains' wrecks spill;
 *   mirror: a browser on the shared sea, whose loot is the server's (game/net.js): nothing spills here
 */
export function createLoot(env, { ships, pvp = false, mirror = false }) {
  /** @type {Loot[]} */ const list = [];
  let serial = 0;

  /** Put a piece on the sea @param {{ id?: string, kind: Loot['kind'], goods: Record<string, number>, x: number, z: number, yaw?: number, armed?: boolean, from?: string | null }} o */
  function add(o) {
    /** @type {Loot} */
    const piece = { id: o.id ?? `loot-${++serial}`, kind: o.kind, goods: { ...o.goods }, x: o.x, z: o.z, yaw: o.yaw ?? env.random.next() * 6.283,
      armed: o.armed ?? true, from: o.from ?? null };
    list.push(piece);
    env.events.emit('loot:add', { id: piece.id });
    return piece;
  }

  /** @param {Loot} piece */
  function remove(piece) { const i = list.indexOf(piece); if (i >= 0) list.splice(i, 1); }

  function clear() { list.length = 0; serial = 0; }

  /** How far a piece lies outside the hull's side (negative inside): the hull as a segment along its keel */
  function gap(sh, piece) {
    const fx = Math.sin(sh.h), fz = Math.cos(sh.h), half = sh.length * 0.42;
    const along = Math.max(-half, Math.min(half, (piece.x - sh.x) * fx + (piece.z - sh.z) * fz));
    return Math.hypot(piece.x - sh.x - fx * along, piece.z - sh.z - fz * along) - sh.beam / 2;
  }

  /** Spill a ship's cargo around where it went down */
  function spill(sh) {
    const S = SPILL[sh.kind];
    if (!S) return;
    const R = () => env.random.next(), fx = Math.sin(sh.h), fz = Math.cos(sh.h);
    const at = k => {
      const along = (k - S.crates / 2) * sh.length * 0.3, out = (R() - 0.5) * sh.beam * 2.4;
      return { x: sh.x + fx * along + fz * out, z: sh.z + fz * along - fx * out };
    };
    add({ kind: 'chest', goods: { gold: S.gold[0] + Math.floor(R() * (S.gold[1] - S.gold[0])) }, ...at(S.crates / 2) });
    for (let k = 0; k < S.crates; k++) {
      const goods = cargo(R);
      add({ kind: goods.rum ? 'barrel' : 'crate', goods, ...at(k < S.crates / 2 ? k : k + 1) });
    }
  }
  /** A sunk captain's hold: every piece of cargo in crates (rum in barrels) of up to CRATE, half the doubloons in a chest, around the wreck */
  function spillHold(sh) {
    const bag = env.bag(sh.captain), R = () => env.random.next();
    const at = () => { const a = R() * 6.283, r = sh.beam * (0.8 + R()); return { x: sh.x + Math.cos(a) * r, z: sh.z + Math.sin(a) * r }; };
    const gold = Math.floor(bag.count('gold') / 2);
    if (gold > 0) add({ kind: 'chest', goods: { gold }, ...at() });
    for (const { key, count } of bag.list()) {
      if (key === 'gold') continue;
      for (let left = count; left > 0; left -= CRATE) add({ kind: key === 'rum' ? 'barrel' : 'crate', goods: { [key]: Math.min(CRATE, left) }, ...at() });
    }
  }
  if (!mirror) env.events.on('ship:sunk', ({ id }) => {
    const sh = ships.get(id);
    if (sh?.team === 'enemy') spill(sh);
    else if (pvp && sh?.captain) spillHold(sh);
  });

  /** @type {Record<string, import('./index.js').Op>} */
  const ops = {
    'loot.take': {
      desc: 'Haul a floating barrel, crate or chest aboard: whatever fits in the hold',
      args: { id: 'string' },
      can({ id }, actor) {
        const piece = list.find(p => p.id === id), sh = ships.get(actor);
        if (!piece) return 'gone';
        if (!sh || !sh.alive) return 'noShip';
        if (!piece.armed || gap(sh, piece) > REACH) return 'far';
        const bag = env.bag(actor);
        return Object.keys(piece.goods).some(item => bag.room(item) > 0) || 'holdFull';
      },
      run({ id }, actor) {
        const piece = /** @type {Loot} */ (list.find(p => p.id === id)), bag = env.bag(actor);
        /** @type {Record<string, number>} */ const got = {};
        for (const [item, n] of Object.entries(piece.goods)) {
          const r = bag.change(item, n);
          const added = r.ok ? (r.added ?? n) : 0;
          if (added) got[item] = added;
          if (added >= n) delete piece.goods[item]; else piece.goods[item] = n - added;
        }
        env.events.emit('loot:take', { id, actor, got, x: piece.x, z: piece.z, left: Object.keys(piece.goods).length > 0 });
        if (!Object.keys(piece.goods).length) remove(piece);
        return got;
      },
      reasons: { gone: 'Nothing floats there', noShip: 'No ship to haul it aboard', far: 'Out of reach', holdFull: 'The hold is full' },
    },
  };

  /** Run an op as a captain: through the engine's ops in the browser (logged, atomic), directly on the server */
  const take = (id, actor) => (env.run ?? ((name, args, a) => {
    const op = ops[name], ok = op.can(args, a);
    return ok === true ? { ok: true, value: op.run(args, a) } : { ok: false, code: ok };
  }))('loot.take', { id }, actor);

  /** Every piece drifts downwind and turns slowly (a browser on the shared sea runs only this, between the server's positions) @param {number} dt */
  function drift(dt) {
    const d = DRIFT * env.wind.strength;
    for (const piece of list) {
      const nx = piece.x + env.wind.x * d * dt, nz = piece.z + env.wind.z * d * dt;
      if (shore(nx, nz) > 2 && Math.hypot(nx, nz) < ARENA) { piece.x = nx; piece.z = nz; }
      piece.yaw += 0.12 * dt;
    }
  }

  /** One fixed step: drift with the wind, and every captain hauling in what its hull touches @param {number} dt */
  function fixed(dt) {
    drift(dt);
    const takers = ships.list.filter(sh => sh.captain && sh.alive);
    for (const piece of [...list]) {
      // jettisoned cargo floats free once the ship that threw it is clear (or gone)
      if (!piece.armed) {
        const from = piece.from ? ships.get(piece.from) : null;
        const clear = from ? !from.alive || gap(from, piece) > REACH + 2 : takers.every(sh => gap(sh, piece) > REACH + 2);
        if (!clear) continue;
        piece.armed = true;
      }
      for (const sh of takers) {
        if (gap(sh, piece) > REACH) continue;
        const r = take(piece.id, sh.captain);
        if (!r.ok && r.code === 'holdFull') env.events.emit('loot:full', { actor: sh.captain });
        if (!list.includes(piece)) break;
      }
    }
  }

  /** Throw goods overboard astern of a ship: they float as a piece nobody can take until that ship has sailed clear @param {any} sh @param {Record<string, number>} goods */
  function jettison(sh, goods) {
    if (!sh) return null;
    const back = sh.length / 2 + 1.5;
    return add({ kind: goods.gold ? 'chest' : goods.rum ? 'barrel' : 'crate', goods, x: sh.x - Math.sin(sh.h) * back, z: sh.z - Math.cos(sh.h) * back, armed: false, from: sh.captain });
  }

  /** Fresh flotsam, the first piece ahead of `start` @param {{ x: number, z: number, h: number }} [start] */
  function setup(start = ships.player ?? { x: 0, z: 0, h: Math.PI }) { clear(); for (const o of flotsam(start)) add(o); }

  return {
    list, add, clear, setup, fixed, drift, jettison, ops, get: id => list.find(p => p.id === id) ?? null,
    /** Take a piece off the sea by id (a browser on the shared sea, when the server says it is gone) @param {string} id */
    remove: id => { const p = list.find(q => q.id === id); if (p) remove(p); },
    save: () => ({ serial, pieces: list.map(p => ({ id: p.id, kind: p.kind, goods: p.goods, x: p.x, z: p.z, yaw: p.yaw, armed: p.armed, from: p.from })) }),
    /** @param {any} data */
    load(data) {
      clear();
      for (const o of data?.pieces ?? []) add(o);
      serial = data?.serial ?? list.length;
    },
  };
}
