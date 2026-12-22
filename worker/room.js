// @ts-check
// The shared sea's server logic, without Cloudflare: captains join and leave, send helm inputs and op requests, and get snapshots of the ships near
// them (and the loot near them, and their own bag of gold and cargo whenever it changes). It runs sim/ at 30 steps a second on its own seeded
// random, wind, sky, land and bags. worker/sea.js (the Durable Object) gives it sockets,
// a timer and SQLite; Node tests give it fakes. Protocol and budget: docs/design/online.md.
//
// Persistence (`store`, SQLite in the Durable Object): each captain's row (name, gold and hold, ship, hull, guns, sinks), keyed by the captain's id (a hash of
// the token, never the token), and one world row (clock, sky, wind, ships, enemy orders, loot). A captain whose link closes outside safe waters
// leaves the sloop at sea, anchored and open to fire, for GRACE seconds; coming back in time takes it back. A room built on a saved world
// fast-forwards the clock, sky and wind by the time it slept; after a long sleep the old fleet is gone and a fresh one puts out.
//
// Free plan guard: incoming messages are counted per UTC day (a join counts as one request = 20 messages). At 80% of the daily budget every
// captain's input cap halves; at 95% new captains are turned away until 00:00 UTC and those sailing keep sailing.
import { createSea, ONLINE_OPS } from '../sim/index.js';
import { createRandom } from '../sim/rand.js';
import { createWind } from '../sim/wind.js';
import { createSky } from '../sim/weather.js';
import { createLand } from '../sim/land.js';
import { createBag } from '../sim/bag.js';
import { safeWaters } from '../sim/ports.js';
import { KINDS, levelOf, shipOf } from '../sim/hulls.js';
import { memoryCounter, memoryStore, cleanRow, cleanName } from './store.js';

export const STEP = 1 / 30;
export const SNAP_EVERY = 2;             // steps per snapshot: 15 Hz
export const MAX_CAPTAINS = 25;
export const VIEW = 160;                 // meters: ships farther than this from a captain are not sent to it
export const BUDGET = 2_000_000;         // incoming messages a day: the free plan's 100,000 requests at 20 messages each
export const CAP = 10, CAP_SAVING = 5;   // messages a second per captain, normally and above 80% of the budget
const SILENT_MS = 180_000;               // a captain heard from for this long is dropped
const ENV_EVERY = 10;                    // seconds between env refreshes (clock and wind drift)
const FLUSH_EVERY = 60_000;              // ms between writes of the day's count
export const GRACE = 30;                 // seconds a sloop stays at sea, anchored, after its captain's link closed outside safe waters
const WORLD_EVERY = 30_000;              // ms between world rows while awake (and one when the timer stops)
const CAPTAIN_EVERY = 60_000;            // ms: a changed captain is written at most this often; sinks, respawns, trades and leaving write at once
const KEEP_FLEET = 120;                  // seconds asleep after which the old fleet is gone (a fresh one puts out at the next join)
/** Ops whose captain is written at once */
const SAVE_NOW = new Set(['port.sell', 'port.buy', 'port.repair', 'port.fit', 'port.ship', 'ship.repair', 'hold.jettison']);
const LOOT_EVERY = 15;                   // snapshots between positions of the loot a captain knows (1 s; the browser drifts it between)
/** The enemy fleet for this many captains: none for an empty sea, then 3 and one more for every 3 captains, at most 8 (user's cap) @param {number} n */
export const fleetFor = n => n ? Math.min(8, 3 + Math.floor(n / 3)) : 0;
/** Sim events the captains near them are told, in their snapshot's `ev` list */
const FORWARD = ['ball:launch', 'ball:skip', 'ball:end', 'ship:hit', 'ship:sunk', 'player:respawn', 'loot:take', 'loot:full'];
/** Of those, the ones only the captain who did it hears (data.actor) */
const OWN = new Set(['loot:take', 'loot:full']);
export { ONLINE_OPS, memoryCounter, memoryStore, cleanName };

/** A captain's public id from its secret token: never the token itself, which travels only in the join @param {string} token */
export async function captainIdOf(token) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
  return 'c' + [...bytes.slice(0, 5)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export const validToken = t => typeof t === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(t);

const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
/** An event's data with numbers to the millimetre (arrays too): a third of the bytes of full doubles @param {any} d */
const roundAll = d => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === 'number' ? r3(v) : Array.isArray(v) ? v.map(r3) : v]));

/**
 * @typedef {{ send(text: string): void, close(code: number, reason: string): void }} Link
 * @typedef {{ id: string, name: string, link: Link, known: Set<string>, ack: number, echo: number | null, heardAt: number,
 *   echoAt?: number, window: number, count: number, dropped: number, open: boolean, ev: any[], balls: Set<number>, loot: Set<string>,
 *   bag: string, snaps: number }} Captain
 *   loot: the pieces this captain was told of; bag: its bag as last sent (JSON); snaps: snapshots sent
 */

/**
 * @param {{ now?: () => number, seed?: number, storage?: { get(day: string): number, put(day: string, n: number): void }, store?: import('./store.js').Store,
 *   fleet?: (captains: number) => number, shoreGuns?: boolean }} [o]
 *   now: wall-clock ms; storage: the day's message count; store: captains and the world (both SQLite in the Durable Object); fleet, shoreGuns:
 *   tests turn the enemies off
 */
export function createRoom({ now = () => Date.now(), seed = now() % 2 ** 31, storage = memoryCounter(), store = memoryStore(), fleet = fleetFor, shoreGuns = true } = {}) {
  // the sea, on its own clock: `t` seconds since this room began
  let t = 0;
  const subs = {};
  const events = {
    on: (name, fn) => { (subs[name] ||= []).push(fn); },
    emit: (name, data) => { for (const fn of subs[name] || []) fn(data); },
  };
  const random = createRandom(seed);
  /** @type {Map<string, Captain>} */ const captains = new Map();
  const bags = new Map();
  const bagOf = actor => bags.get(actor) ?? bags.set(actor, createBag()).get(actor);
  let seeded = false;   // the start-of-sea flotsam is scattered once, when the first captain comes aboard
  const sky = createSky({ random, onChange: (name, seconds) => { wind.veer(); broadcastEnv({ weather: { name, seconds } }); } });
  const wind = createWind({ random, strength: () => sky.current.wind });
  const sea = createSea({
    random, whirlRandom: createRandom(seed ^ 0x5717), now: () => t, dt: () => STEP, weather: sky, wind, events, land: createLand(),
    bag: bagOf,
  }, { fleet: () => fleet(captains.size), shoreGuns, pvp: true });
  /** Sinks per captain id, loaded with the captain and saved in its row */
  const tally = new Map();
  /** Captains whose link closed while their sloop is still at sea: id -> wall ms when it leaves @type {Map<string, number>} */
  const away = new Map();
  /** The rows as last loaded or written, so unchanged ones are not written again @type {Map<string, { row: import('./store.js').CaptainRow, text: string, at: number }>} */
  const rows = new Map();
  const writes = { captains: 0, world: 0 };

  /** A captain's row, from the store once, with a bag of known items only (a row is data, not trusted shape) @param {string} id */
  function rowOf(id) {
    if (!rows.has(id)) {
      const r = store.captains.load(id);
      if (!r) return null;
      const row = cleanRow(r);
      rows.set(id, { row, text: JSON.stringify({ ...row, lastSeen: 0 }), at: now() });
    }
    return rows.get(id)?.row ?? null;
  }

  /** A captain's bag and sinks as the store has them (a captain coming aboard, or a sloop found in a saved world) @param {string} id */
  function loadCaptain(id) {
    const row = rowOf(id);
    if (!bags.has(id)) bags.set(id, createBag({ contents: row?.bag ?? {} }));
    if (!tally.has(id)) tally.set(id, row?.sinks ?? 0);
    return row;
  }

  /** Write a captain's row if it changed; a sinking ship as its captain will wake (a sloop, half a hull, empty hold, iron cannons) @param {string} id @param {boolean} [force] */
  function saveCaptain(id, force = true) {
    const sh = sea.ships.get(id), last = rows.get(id);
    if (!force && last && now() - last.at < CAPTAIN_EVERY) return;
    const sunk = sh && !sh.alive;
    const row = {
      name: captains.get(id)?.name ?? sh?.name ?? last?.row.name ?? 'Captain',
      bag: sunk ? {} : bags.get(id)?.save() ?? last?.row.bag ?? {},
      hp: sunk ? KINDS.sloop.hp / 2 : sh ? r2(sh.hp) : last?.row.hp ?? KINDS.sloop.hp,
      ship: sunk ? 'sloop' : sh ? shipOf(sh.kind) : last?.row.ship ?? 'sloop',
      weapon: sunk ? 'cannon' : sh?.weapon ?? last?.row.weapon ?? 'cannon',
      sinks: tally.get(id) ?? last?.row.sinks ?? 0, lastSeen: now(),
    };
    const text = JSON.stringify({ ...row, lastSeen: 0 });
    if (last?.text === text) return;
    store.captains.save(id, row);
    rows.set(id, { row, text, at: now() });
    writes.captains++;
  }

  events.on('ship:sunk', ({ id, credit }) => {
    if (credit) { tally.set(credit, (tally.get(credit) ?? 0) + 1); saveCaptain(credit); }
    if (shipAt(id)?.captain) saveCaptain(id);
  });
  events.on('player:respawn', ({ id }) => saveCaptain(id));

  // events go to the captains who can see them; a ball's end only to those told of its launch
  const near = (c, x, z) => { const own = sea.ships.get(c.id); return !own || Math.hypot(own.x - x, own.z - z) <= VIEW + 40; };
  const shipAt = id => sea.ships.get(id);
  for (const name of FORWARD) events.on(name, data => {
    const d = roundAll(data);
    // a sink names both sides, so the feed can tell captains out of view
    if (name === 'ship:sunk') Object.assign(d, { name: shipAt(data.id)?.name ?? '', creditName: data.credit ? captains.get(data.credit)?.name ?? shipAt(data.credit)?.name ?? '' : '' });
    for (const c of captains.values()) {
      if (OWN.has(name)) { if (data.actor !== c.id) continue; }
      else if (name === 'ball:launch') { if (!near(c, data.x, data.z)) continue; c.balls.add(data.id); }
      else if (name === 'ball:skip') { if (!c.balls.has(data.id)) continue; }
      else if (name === 'ball:end') { if (!c.balls.delete(data.id)) continue; }
      else if (name === 'ship:sunk') {   // everyone hears of a captain's sink (the feed); other sinks only nearby
        const sh = shipAt(data.id);
        if (!sh?.captain && !data.credit && (!sh || !near(c, sh.x, sh.z))) continue;
      } else {
        const sh = shipAt(data.id);
        if (data.id !== c.id && (!sh || !near(c, sh.x, sh.z))) continue;
      }
      c.ev.push([name, d]);
    }
  });

  events.on('whirl:open', () => broadcastEnv({}));

  // the free-plan guard
  const guard = { day: '', messages: 0, flushedAt: now(), dirty: false };
  const dayOf = ms => new Date(ms).toISOString().slice(0, 10);
  function rollDay() {
    const day = dayOf(now());
    if (day === guard.day) return;
    if (guard.day && guard.dirty) storage.put(guard.day, guard.messages);
    guard.day = day; guard.messages = storage.get(day); guard.dirty = false;
  }
  rollDay();
  const used = () => guard.messages / BUDGET;
  const level = () => used() >= 0.95 ? 'calm' : used() >= 0.8 ? 'saving' : 'normal';
  const cap = () => level() === 'normal' ? CAP : CAP_SAVING;
  let lastLevel = level();
  function count(n) {
    rollDay();
    guard.messages += n; guard.dirty = true;
    const l = level();
    if (l !== lastLevel) { lastLevel = l; broadcastEnv({}); }
  }
  function flush() {
    if (!guard.dirty) return;
    storage.put(guard.day, guard.messages);
    guard.dirty = false; guard.flushedAt = now();
  }

  const stats = { steps: 0, startedAt: now(), lastWake: now(), worstGapMs: 0, inMessages: 0, dropped: 0, refused: 0 };
  let clock = now(), envIn = ENV_EVERY, lastTarget = wind.target;

  function envMessage(extra = {}) {
    return { t: 'env', time: r3(t), day: r3(sky.timeOfDay), wind: { dir: r3(wind.dir), target: r3(wind.target), shiftIn: r2(wind.shiftIn) },
      weather: { name: sky.name, wind: r3(sky.current.wind) }, whirl: sea.whirl.current, cap: cap(), level: level(), ...extra };
  }
  function broadcastEnv(extra) {
    const text = JSON.stringify(envMessage(extra));
    for (const c of captains.values()) c.link.send(text);
  }

  /** Can one more captain come aboard now? null, or why not */
  function refusal() {
    rollDay();
    if (level() === 'calm') return { code: 'calm', text: 'The sea is calm until 00:00 UTC' };
    if (captains.size >= MAX_CAPTAINS) return { code: 'full', text: 'The sea is full' };
    return null;
  }

  /**
   * A captain comes aboard (or back, on a new link: the old link is closed). The id comes from captainIdOf(token).
   * @param {{ id: string, name: string, link: Link }} o
   * @returns {{ ok: true, captain: Captain } | { ok: false, code: string, text: string }}
   */
  function join({ id, name, link }) {
    count(20);
    const back = captains.get(id);
    const no = back ? null : refusal();
    if (no) { stats.refused++; return { ok: false, ...no }; }
    if (back) { back.open = false; back.link.close(4000, 'replaced'); }
    if (idle()) resume();   // the timer was stopped: owe the sea the time it slept
    /** @type {Captain} */
    const c = { id, name, link, known: new Set(), ack: 0, echo: null, heardAt: now(), window: now(), count: 0, dropped: 0, open: true, ev: [], balls: new Set(),
      loot: new Set(), bag: '', snaps: 0 };
    captains.set(id, c);
    away.delete(id);   // back inside the grace: the sloop at sea is the captain's again
    const row = loadCaptain(id);
    const kind = row?.ship ?? 'sloop', { hp } = KINDS[kind];
    if (!sea.ships.get(id)) sea.battle.moor(id, name, { kind, hp: Math.min(hp, Math.max(1, row?.hp ?? hp)), weapon: row?.weapon });
    if (!seeded) { seeded = true; sea.loot.setup(sea.ships.get(id)); }
    // a fresh sea puts its fleet out at once; after that it grows one ship every 30 s (sim/battle.js)
    const enemies = () => sea.ships.list.filter(s => s.team === 'enemy' && s.alive).length;
    if (!enemies()) while (enemies() < fleet(captains.size) && sea.battle.reinforce()) { /* one more */ }
    link.send(JSON.stringify({ ...envMessage(), t: 'welcome', id, name, view: VIEW, step: STEP }));
    link.send(snapshot(c));   // the own sloop and what is near now, not a step later
    return { ok: true, captain: c };
  }

  /** A captain's link closed @param {Captain} c */
  function leave(c) {
    if (!c.open) return;
    c.open = false;
    if (captains.get(c.id) !== c) return;   // replaced by a newer link
    captains.delete(c.id);
    linger(c.id);
  }

  /** A captain is gone: a sloop outside safe waters (or going down) stays GRACE seconds, anchored; any other leaves now @param {string} id */
  function linger(id) {
    const sh = sea.ships.get(id);
    if (!sh || (sh.alive && safeWaters(sh.x, sh.z))) return release(id);
    Object.assign(sh.ctrl, { throttle: 0, turn: 0 });
    if (sh.alive) sh.anchored = true;
    away.set(id, now() + GRACE * 1000);
    saveCaptain(id);
  }

  /** The sloop leaves the sea with its captain's row written @param {string} id */
  function release(id) {
    saveCaptain(id);
    sea.ships.remove(id);
    bags.delete(id);
    away.delete(id);
  }

  /** No captain aboard and no sloop waiting for one: the timer may stop */
  const idle = () => captains.size === 0 && away.size === 0;

  /** Check an op's arguments against its declared shape @param {Record<string, string>} shape @param {any} args */
  function argsOk(shape, args) {
    if (!args || typeof args !== 'object' || Array.isArray(args)) return false;
    for (const [key, type] of Object.entries(shape)) {
      const v = args[key];
      if (type === 'string' && (typeof v !== 'string' || v.length > 64)) return false;
      if (type === 'number' && !Number.isFinite(v)) return false;
    }
    return Object.keys(args).every(k => k in shape);
  }

  /** A message from a captain @param {Captain} c @param {string} text */
  function message(c, text) {
    if (!c.open) return;
    stats.inMessages++;
    count(1);
    const ms = now();
    c.heardAt = ms;
    if (ms - c.window >= 1000) { c.window = ms; c.count = 0; c.dropped = Math.max(0, c.dropped - cap()); }
    const over = ++c.count > cap();
    if (over) {
      stats.dropped++;
      if (++c.dropped > cap() * 3) { c.link.close(4008, 'too many messages'); leave(c); return; }
    }
    let msg;
    try { msg = typeof text === 'string' && text.length <= 2048 ? JSON.parse(text) : null; } catch { msg = null; }
    // Past the cap only the helm still counts: the browser sends it just when it changes (game/net.js), so dropping the newest one
    // (a network stall delivers a burst) would leave the ship turning until the player moved the helm again.
    if (!msg || typeof msg !== 'object' || (over && msg.t !== 'in')) return;
    if (Number.isFinite(msg.ct)) { c.echo = msg.ct; c.echoAt = ms; }
    const sh = sea.ships.get(c.id);
    if (msg.t === 'in') {
      if (Number.isInteger(msg.seq) && msg.seq > c.ack) c.ack = msg.seq;
      if (sh) {
        sh.ctrl.throttle = Math.max(-1, Math.min(1, Number(msg.throttle) || 0));
        sh.ctrl.turn = Math.max(-1, Math.min(1, Number(msg.turn) || 0));
      }
    } else if (msg.t === 'op') {
      const reply = r => c.link.send(JSON.stringify({ t: 'result', seq: msg.seq, name: msg.name, ...r }));
      const op = ONLINE_OPS.has(msg.name) ? sea.ops[msg.name] : null;
      if (!op) return reply({ ok: false, code: 'notOnline' });
      if (!argsOk(op.args, msg.args)) return reply({ ok: false, code: 'badArgs' });
      const ok = op.can(msg.args, c.id);
      if (ok !== true) return reply({ ok: false, code: ok });
      reply({ ok: true, value: op.run(msg.args, c.id) ?? null });
      if (SAVE_NOW.has(msg.name)) saveCaptain(c.id);
    }
  }

  /** The ships one captain may see: its own, and every other within VIEW @param {Captain} c */
  function snapshot(c) {
    const own = sea.ships.get(c.id);
    const add = [], ships = [], gone = [];
    const seen = new Set();
    for (const sh of sea.ships.list) {
      if (sh !== own && (!own || Math.hypot(sh.x - own.x, sh.z - own.z) > VIEW)) continue;
      seen.add(sh.id);
      if (!c.known.has(sh.id)) { c.known.add(sh.id); add.push({ id: sh.id, kind: sh.kind, team: sh.team, captain: sh.captain, name: sh.name }); }
      ships.push([sh.id, r2(sh.x), r2(sh.z), r3(sh.h), r3(sh.speed), r3(sh.sail), r3(sh.rudder), r2(sh.hp), sh.anchored ? 1 : 0, sh.alive ? 1 : 0,
        r2(sh.sinkT), r3(sh.vx), r3(sh.vz), Math.ceil(sh.shield),
        r2(sh.hens), sh.weapon === 'cannon' ? 0 : sh.weapon, Math.max(0, levelOf(sh.kind)), sh.fires.length]);
    }
    for (const id of c.known) if (!seen.has(id)) { c.known.delete(id); gone.push(id); }
    // loot near the own sloop: new pieces whole, then every LOOT_EVERY snapshots where the known ones drifted to
    const lootAdd = [], lootAt = [], lootGone = [], here = new Set(), drifted = ++c.snaps % LOOT_EVERY === 0;
    for (const p of own ? sea.loot.list : []) {
      if (Math.hypot(p.x - own.x, p.z - own.z) > VIEW) continue;
      here.add(p.id);
      if (!c.loot.has(p.id)) { c.loot.add(p.id); lootAdd.push([p.id, p.kind, r2(p.x), r2(p.z), r2(p.yaw)]); }
      else if (drifted) lootAt.push([p.id, r2(p.x), r2(p.z)]);
    }
    for (const id of c.loot) if (!here.has(id)) { c.loot.delete(id); lootGone.push(id); }
    // the captain's own gold and cargo, when they changed
    const held = bagOf(c.id).save(), bagText = JSON.stringify(held), bag = bagText !== c.bag ? held : null;
    c.bag = bagText;
    const echo = c.echo === null ? null : [c.echo, now() - (c.echoAt ?? now())];
    const ev = c.ev.splice(0);
    return JSON.stringify({ t: 'snap', time: r3(t), ack: c.ack, echo, ships, ...(add.length ? { add } : {}), ...(gone.length ? { gone } : {}),
      ...(ev.length ? { ev } : {}), ...(lootAdd.length ? { lootAdd } : {}), ...(lootAt.length ? { lootAt } : {}), ...(lootGone.length ? { lootGone } : {}),
      ...(bag ? { bag } : {}) });
  }

  /** One sim step, and the clock, wind and weather the captains follow */
  function step() {
    t += STEP;
    stats.steps++;
    sky.advance(STEP);
    wind.advance(STEP);
    sea.fixed(STEP);
    if (wind.target !== lastTarget) { lastTarget = wind.target; broadcastEnv({}); }
    if ((envIn -= STEP) <= 0) { envIn = ENV_EVERY; broadcastEnv({}); }
    if (stats.steps % SNAP_EVERY) return;
    for (const c of captains.values()) c.link.send(snapshot(c));
  }

  /** Called by the timer, as often as it likes: runs the steps the wall clock owes, at most five (a stall drops the backlog) */
  function tick() {
    const ms = now();
    stats.worstGapMs = Math.max(stats.worstGapMs, ms - stats.lastWake);
    stats.lastWake = ms;
    let n = 0;
    while (ms - clock >= STEP * 1000 && n < 5) { clock += STEP * 1000; step(); n++; }
    if (n === 5) clock = ms;
    for (const c of [...captains.values()]) if (ms - c.heardAt > SILENT_MS) { c.link.close(4001, 'silent'); leave(c); }
    // a waiting sloop leaves when its grace is up, or once afloat in safe waters (a sunk one wakes in port)
    for (const [id, until] of [...away]) {
      const sh = sea.ships.get(id);
      if (!sh) away.delete(id);
      else if (sh.alive && (ms >= until || safeWaters(sh.x, sh.z))) release(id);
    }
    if (ms - guard.flushedAt >= FLUSH_EVERY) flush();
    if (ms - worldAt >= WORLD_EVERY) saveWorld();
    if (ms - captainsAt >= 1000) { captainsAt = ms; for (const id of [...captains.keys(), ...away.keys()]) saveCaptain(id, false); }
  }

  /** The timer starts again after a pause: the sea moves on by the time it slept */
  function resume() {
    const slept = (now() - clock) / 1000;
    clock = now(); stats.lastWake = clock;
    fastForward(slept);
  }

  /** Time passes with nobody aboard: clock, sky and wind move on (one step each); after KEEP_FLEET s the old fleet is gone @param {number} slept */
  function fastForward(slept) {
    if (!(slept > 1)) return;
    t += slept;
    sky.advance(slept);
    wind.advance(slept);
    if (slept > KEEP_FLEET) {
      for (const sh of [...sea.ships.list]) if (sh.team === 'enemy') sea.ships.remove(sh.id);
      sea.bots.clear();
      sea.battle.state.wait = 0;
    }
  }

  let worldAt = now(), captainsAt = now();
  /**
   * The world's row: clock, sky, wind, every ship (captains' sloops too, so a restart can give them back) with their captains' bags (a haul
   * waits up to a minute for the captain's own row), enemy orders, loot
   */
  function saveWorld() {
    worldAt = now();
    const held = Object.fromEntries(sea.ships.captains.map(sh => [sh.captain, bags.get(sh.captain)?.save() ?? {}]));
    store.world.save({ v: 1, savedAt: worldAt, t, sky: sky.save(), wind: wind.save(), ships: sea.ships.save(), bags: held, bots: sea.bots.save(),
      loot: sea.loot.save(), battle: { ...sea.battle.state }, seeded });
    writes.world++;
  }

  /** Build the sea from a saved world: captains' sloops wait GRACE for their captains if the room was down only briefly (a deploy) @param {any} w */
  function restore(w) {
    if (w?.v !== 1) return;
    t = Number.isFinite(w.t) ? w.t : 0;
    sky.load(w.sky); wind.load(w.wind);
    sea.ships.load(w.ships); sea.bots.load(w.bots); sea.loot.load(w.loot);
    Object.assign(sea.battle.state, w.battle ?? {});
    seeded = !!w.seeded;
    const slept = Math.max(0, (now() - (w.savedAt ?? 0)) / 1000);
    for (const sh of sea.ships.captains) {
      const row = loadCaptain(sh.captain);
      // the newer of the two: the captain's row, or the bag the world row carried
      if (w.bags?.[sh.captain] && (w.savedAt ?? 0) > (row?.lastSeen ?? 0)) bags.set(sh.captain, createBag({ contents: cleanRow({ bag: w.bags[sh.captain] }).bag }));
      else if (row && sh.alive) {   // bought (paid from that bag), or lost, since the world was last written
        sh.weapon = row.weapon;
        if (sh.kind !== row.ship) { sea.ships.refit(sh, row.ship); sh.hp = Math.min(sh.maxHp, row.hp); }
      }
      if (slept < GRACE + WORLD_EVERY / 1000) linger(sh.captain);
      else release(sh.captain);
    }
    fastForward(slept);
  }
  restore(store.world.load());

  /** Write what is unsaved: the world, changed captains, the day's message count (the timer stopped) */
  function save() {
    saveWorld();
    for (const id of [...captains.keys(), ...away.keys()]) saveCaptain(id);
    flush();
  }

  function report() {
    const secs = (now() - stats.startedAt) / 1000;
    return {
      captains: captains.size, away: away.size, writes: { ...writes }, enemies: sea.ships.list.filter(s => s.team === 'enemy' && s.alive).length, sinks: Object.fromEntries([...tally].filter(([, n]) => n > 0)), seaSeconds: +t.toFixed(2), stepsPerSecond: secs ? +(stats.steps / secs).toFixed(1) : 0, worstGapMs: stats.worstGapMs,
      inMessages: stats.inMessages, dropped: stats.dropped, refused: stats.refused,
      guard: { day: guard.day, messages: guard.messages, budget: BUDGET, used: +used().toFixed(4), level: level(), cap: cap() },
      weather: sky.name, day: +sky.timeOfDay.toFixed(4), wind: wind.describe(),
    };
  }

  return { join, leave, message, tick, resume, flush, save, report, refusal, sea, sky, wind, bagOf, get empty() { return captains.size === 0; }, get idle() { return idle(); }, captains, away };
}
