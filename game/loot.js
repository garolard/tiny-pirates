// @ts-check
// Floating loot: barrels, crates and chests that ride the waves until the sloop sails through them. It is the one owner of loot on the sea:
// flotsam scattered over the channels on a new game, the cargo a sunk enemy spills and what the player jettisons. Taking one is the op
// `loot.take` (sailing into it runs it); what fits goes into the hold (engine.inventory, the player's bag) and the rest keeps floating.
// Hand-rolled on purpose instead of the engine's pickups: the takers are hulls, not walking characters, and loot floats on the shared wave sum, not at a fixed lift above ground
import { waveSample } from './waves.js';
import { ARENA, FIELD, coastField } from './coast.js';
import { prng } from './archipelago.js';
import { buildLoot } from '../picture/lootModel.js';

const REACH = 1.3;   // meters past the hull's side at which a piece is taken
const DRIFT = 0.18;  // meters per second downwind, per unit of wind strength

/**
 * @typedef {{ id: string, kind: 'barrel' | 'crate' | 'chest', goods: Record<string, number>, x: number, z: number, yaw: number, armed: boolean,
 *   mesh: import('threedog').THREE.Mesh, glint: number }} Loot
 */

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

/** @param {any} engine @param {{ ships: any, fx: any }} deps */
export function createLoot(engine, { ships, fx }) {
  /** @type {Loot[]} */ const list = [];
  const s = { h: 0, gx: 0, gz: 0 };
  const state = { fullAt: -10 };
  let serial = 0;

  /** Put a piece on the sea @param {{ id?: string, kind: Loot['kind'], goods: Record<string, number>, x: number, z: number, yaw?: number, armed?: boolean }} o */
  function add(o) {
    const mesh = buildLoot(o.kind, engine.picture.materials.voxel);
    const piece = { id: o.id ?? `loot-${++serial}`, kind: o.kind, goods: { ...o.goods }, x: o.x, z: o.z, yaw: o.yaw ?? engine.random.next() * 6.283,
      armed: o.armed ?? true, mesh, glint: engine.random.next() * 2 };
    mesh.name = piece.id;
    engine.scene.add(mesh);
    list.push(piece);
    place(piece, engine.time.now('world'));
    return piece;
  }

  /** @param {Loot} piece */
  function remove(piece) {
    engine.scene.remove(piece.mesh);
    piece.mesh.geometry.dispose();
    list.splice(list.indexOf(piece), 1);
  }

  function clear() { while (list.length) remove(list[0]); serial = 0; }

  /** @param {Loot} piece @param {number} t */
  function place(piece, t) {
    waveSample(engine.weather, piece.x, piece.z, t, s);
    piece.mesh.position.set(piece.x, s.h - 0.15, piece.z);
    piece.mesh.rotation.set(Math.atan(s.gz) * 0.9, piece.yaw, -Math.atan(s.gx) * 0.9, 'YXZ');
  }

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
    const R = () => engine.random.next(), fx = Math.sin(sh.h), fz = Math.cos(sh.h);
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
  engine.events.on('ship:sunk', ({ id }) => {
    const sh = ships.get(id);
    if (sh && sh.team === 'enemy') spill(sh);
  });

  engine.ops.define('loot.take', {
    desc: 'Haul a floating barrel, crate or chest aboard the sloop: whatever fits in the hold',
    args: { id: 'string' },
    can(e, { id }, ctx) {
      const piece = list.find(p => p.id === id), sh = ships.player;
      if (!piece) return 'gone';
      if (!sh || !sh.alive) return 'noShip';
      if (!piece.armed || gap(sh, piece) > REACH) return 'far';
      const bag = e.inventory.of(ctx.actor);
      return Object.keys(piece.goods).some(item => bag.room(item) > 0) || 'holdFull';
    },
    run(e, { id }, ctx) {
      const piece = /** @type {Loot} */ (list.find(p => p.id === id)), bag = e.inventory.of(ctx.actor);
      /** @type {Record<string, number>} */ const got = {};
      for (const [item, n] of Object.entries(piece.goods)) {
        const r = bag.change(item, n);
        const added = r.ok ? (r.added ?? n) : 0;
        if (added) got[item] = added;
        if (added >= n) delete piece.goods[item]; else piece.goods[item] = n - added;
      }
      e.events.emit('loot:take', { id, got, x: piece.x, z: piece.z, left: Object.keys(piece.goods).length > 0 });
      if (!Object.keys(piece.goods).length) remove(piece);
      return got;
    },
    reasons: { gone: 'Nothing floats there', noShip: 'No ship to haul it aboard', far: 'Out of reach', holdFull: 'The hold is full' },
  });

  /** One fixed step: drift with the wind, foam rings that catch the eye, and the sloop hauling in what it touches @param {number} dt */
  function fixed(dt) {
    const t = engine.time.now('world'), sh = ships.player, drift = DRIFT * engine.wind.strength;
    for (const piece of [...list]) {
      const nx = piece.x + engine.wind.x * drift * dt, nz = piece.z + engine.wind.z * drift * dt;
      if (shore(nx, nz) > 2 && Math.hypot(nx, nz) < ARENA) { piece.x = nx; piece.z = nz; }
      piece.yaw += 0.12 * dt;
      piece.glint -= dt;
      if (piece.glint <= 0) {
        piece.glint = 1.6;
        for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; fx.foam(piece.x + Math.cos(a) * 1.1, piece.z + Math.sin(a) * 1.1, Math.cos(a) * 0.6, Math.sin(a) * 0.6); }
      }
      if (!sh || !sh.alive) continue;
      const g = gap(sh, piece);
      if (!piece.armed) { if (g > REACH + 2) piece.armed = true; continue; }
      if (g > REACH) continue;
      const r = engine.ops.run('loot.take', { id: piece.id }, { source: 'player' });
      if (!r.ok && r.code === 'holdFull') state.fullAt = engine.time.now('real');
    }
    for (const piece of list) place(piece, t);
  }

  /** Throw goods overboard astern of the sloop: they float as a piece the sloop cannot take until it has sailed clear @param {Record<string, number>} goods */
  function jettison(goods) {
    const sh = ships.player;
    if (!sh) return null;
    const back = sh.length / 2 + 1.5;
    return add({ kind: goods.gold ? 'chest' : goods.rum ? 'barrel' : 'crate', goods, x: sh.x - Math.sin(sh.h) * back, z: sh.z - Math.cos(sh.h) * back, armed: false });
  }

  function setup() { clear(); for (const o of flotsam(ships.player ?? { x: 0, z: 0, h: Math.PI })) add(o); }

  let loaded = false;
  engine.saves.define('loot', {
    version: 1,
    save: () => ({ serial, pieces: list.map(p => ({ id: p.id, kind: p.kind, goods: p.goods, x: p.x, z: p.z, yaw: p.yaw, armed: p.armed })) }),
    load: data => {
      clear();
      for (const o of data.pieces ?? []) add(o);
      serial = data.serial ?? list.length;
      loaded = true;
    },
  });
  engine.events.on('session:end', () => { clear(); loaded = false; });
  // A new game scatters fresh flotsam; a save from before loot existed gets it too.
  engine.events.on('session:start', ({ kind }) => { if (kind === 'new' || !loaded) setup(); loaded = false; });

  engine.describe.add('loot', () => ({
    floating: list.length,
    nearest: (() => {
      const sh = ships.player;
      if (!sh || !list.length) return null;
      const p = list.reduce((a, b) => Math.hypot(a.x - sh.x, a.z - sh.z) < Math.hypot(b.x - sh.x, b.z - sh.z) ? a : b);
      return { id: p.id, kind: p.kind, goods: p.goods, x: Math.round(p.x), z: Math.round(p.z), m: Math.round(Math.hypot(p.x - sh.x, p.z - sh.z)) };
    })(),
  }));

  return { list, add, clear, setup, fixed, jettison, state, get: id => list.find(p => p.id === id) ?? null };
}
