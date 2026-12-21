// @ts-check
// Online play in the browser (docs/design/online.md, Netcode): one WebSocket to the shared sea (worker/room.js). The server owns every ship;
// this file mirrors them into the local sim's ship list, which the picture, HUD and sound already follow.
// - Clock: seaClock.offset tracks the server's sea time (each snapshot's time plus half the round trip), so waves match the server's.
// - Own sloop: predicted with sim/ships.js stepOne from the helm, running half a round trip ahead (when its inputs land on the server). Each
//   snapshot resets it to the server's state and replays the inputs since; the drawn hull eases over the difference (`vis`) instead of jumping.
// - Others: drawn INTERP seconds in the past, blended between snapshots, floated on the local swell.
// - Sends: the helm only when it changes, within the server's cap (messages a second, lower near the free plan's daily budget); one idle
//   message a minute when quiet. Ops (ship.anchor so far) go as requests; their result comes back as `result`.
import { seaClock } from './clock.js';

const STEP = 1 / 30;      // the server's step: the own sloop is predicted with the same one
const INTERP = 0.1;       // seconds others are drawn in the past
const HISTORY = 3;        // seconds of helm inputs kept for replays
const SNAP_DIST = 6;      // meters: a correction larger than this jumps instead of easing
const EASE = 0.12;        // seconds for an eased correction to fade by e
const IDLE_MS = 60_000;   // quiet this long: send one idle message (keeps the server's CPU budget and our link)

/** A captain's secret token, kept on this machine; slot 1 is the browser's captain, slots 2+ the captains of more tabs @param {any} store @param {string} slot */
function tokenOf(store, slot) {
  const key = slot && slot !== '1' ? `pirates.captain.${slot}` : 'pirates.captain';
  let token = store?.getItem(key);
  if (!token) {
    const bytes = crypto.getRandomValues(new Uint8Array(18));
    token = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    store?.setItem(key, token);
  }
  return token;
}

/**
 * Which captain this tab plays: the lowest slot no other open tab of this browser holds. A tab renews its claim while its socket hears the
 * server (hidden tabs too) and keeps its slot across a reload (the tab's id lives in sessionStorage); a closed tab's claim lapses after CLAIM_MS.
 * @param {any} store localStorage
 */
const CLAIM_MS = 10_000;
function tabSlot(store) {
  const session = globalThis.sessionStorage;
  let tab = session?.getItem('pirates.tab');
  if (!tab) { tab = [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join(''); session?.setItem('pirates.tab', tab); }   // an identity, not game randomness
  const read = n => { try { return JSON.parse(store?.getItem(`pirates.claim.${n}`) ?? 'null'); } catch { return null; } };
  let slot = 1;
  for (; slot < 25; slot++) {
    const c = read(slot);
    if (!c || c.tab === tab || Date.now() - c.at > CLAIM_MS) break;
  }
  const renew = () => store?.setItem(`pirates.claim.${slot}`, JSON.stringify({ tab, at: Date.now() }));
  const release = () => { if (read(slot)?.tab === tab) store?.removeItem(`pirates.claim.${slot}`); };
  renew();
  return { slot: String(slot), renew, release };
}

const lerpAngle = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const quant = v => Math.round(Math.max(-1, Math.min(1, v)) * 2) / 2;   // five steps: a wobbling touch stick sends nothing new

/**
 * @param {any} engine
 * @param {{ sea: any, url: string, lag?: number, as?: string }} o  url: the sea's WebSocket address; lag: ms of round trip added for testing
 *   (?lag=150); as: another captain on this machine (?as=2)
 */
export function createNet(engine, { sea, url, lag = 0, as = '' }) {
  const ships = sea.ships;
  const state = {
    status: /** @type {'idle' | 'connecting' | 'open' | 'refused' | 'closed'} */ ('idle'),
    id: /** @type {string | null} */ (null), name: '', notice: '', rtt: 0, cap: 10, level: 'normal',
    snaps: 0, sent: 0, corrections: { n: 0, sum: 0, max: 0, jumps: 0 },
  };
  /** @type {WebSocket | null} */ let ws = null;
  // predT: the sea time the own sloop has been stepped to; predEnd: how far ahead it runs (when an input made now lands on the server)
  let seq = 0, opSeq = 0, predT = /** @type {number | null} */ (null), predEnd = 0, lastSentMs = 0, wanted = false, retry = 0;
  /** @type {{ L: number, throttle: number, turn: number }[]} */ const inputs = [];
  /** @type {Map<number, { name: string, args: any, L: number, applied: boolean }>} */ const pending = new Map();
  /** @type {Map<string, { T: number, x: number, z: number, h: number, speed: number, sail: number, rudder: number }[]>} */ const remote = new Map();
  const sentAt = [];
  let last = { throttle: 0, turn: 0 };

  /** @type {ReturnType<typeof tabSlot> | null} */ let claim = null;
  let renewedAt = 0;
  // Date.now for the network only: round trips are wall-clock, and the game clock stops while a tab is hidden
  const wall = () => Date.now();
  const later = (fn, ms) => (ms > 0 ? setTimeout(fn, ms) : fn());   // hint-off(timers): simulated network lag and reconnect backoff, not game timing

  function send(msg) {
    if (!ws || ws.readyState !== 1) return false;
    const text = JSON.stringify({ ...msg, ct: wall() });
    const socket = ws;
    later(() => { if (socket.readyState === 1) socket.send(text); }, lag / 2);
    lastSentMs = wall();
    sentAt.push(lastSentMs);
    state.sent++;
    return true;
  }
  const roomToSend = () => { const ms = wall(); while (sentAt.length && ms - sentAt[0] > 1000) sentAt.shift(); return sentAt.length < state.cap; };

  /** Sea seconds at which an input made now lands on the server */
  const leadTime = () => seaClock.now(engine) + state.rtt / 2000;

  /** Come aboard as `name`; reconnects keep trying until leave() @param {string} name */
  function join(name) {
    state.name = name;
    wanted = true;
    claim ??= as ? { slot: as, renew() {}, release() {} } : tabSlot(engine.host.storage());
    connect();
  }

  function connect() {
    if (!wanted) return;
    state.status = 'connecting';
    state.notice = retry ? 'Reconnecting…' : 'Setting sail…';
    const socket = new WebSocket(`${url}${url.includes('?') ? '&' : '?'}token=${encodeURIComponent(tokenOf(engine.host.storage(), /** @type {any} */ (claim).slot))}&name=${encodeURIComponent(state.name)}`);
    ws = socket;
    socket.onmessage = ev => {
      if (wall() - renewedAt > CLAIM_MS / 4) { renewedAt = wall(); claim?.renew(); }
      later(() => { if (ws === socket) receive(JSON.parse(ev.data)); }, lag / 2);
    };
    socket.onclose = ev => {
      if (ws !== socket) return;
      ws = null;
      if (ev.code === 4000) {   // the same captain came aboard elsewhere (a copy of this tab): let that one sail
        Object.assign(state, { status: 'refused', notice: 'Your captain sails in another tab' });
        wanted = false;
        return;
      }
      if (state.status === 'refused' || !wanted) return;
      state.status = 'closed';
      state.notice = 'Reconnecting…';
      later(connect, Math.min(10_000, 1000 * 2 ** retry++));
    };
  }

  /** Leave the sea (the session ended) */
  function leave() {
    wanted = false;
    ws?.close(1000, 'left');
    ws = null;
    claim?.release(); claim = null;
    Object.assign(state, { status: 'idle', id: null, notice: '' });
    ships.local = 'player';
    engine.wind.follow = false;
    seaClock.offset = 0;
    remote.clear(); pending.clear(); inputs.length = 0; predT = null;
  }

  function followSky(m) {
    engine.wind.load(m.wind);
    if (m.weather && m.weather.name !== engine.weather.name) engine.weather.set(m.weather.name, { seconds: m.weather.seconds ?? 0 });
    if (Number.isFinite(m.day) && Math.abs(m.day - engine.calendar.timeOfDay) > 0.003) engine.calendar.timeOfDay = m.day;
    if (m.cap) state.cap = m.cap;
    if (m.level) state.level = m.level;
  }

  /** @param {any} m */
  function receive(m) {
    if (m.t === 'welcome') {
      retry = 0;
      Object.assign(state, { status: 'open', id: m.id, notice: '' });
      sea.battle.clear(); sea.loot.clear(); remote.clear(); pending.clear(); inputs.length = 0; predT = null;
      ships.local = m.id;
      engine.wind.follow = true;
      seaClock.offset = m.time - engine.time.now('world');
      followSky({ ...m, weather: { name: m.weather.name, seconds: 0 } });
    } else if (m.t === 'env') followSky(m);
    else if (m.t === 'snap') snapshot(m);
    else if (m.t === 'result') {
      pending.delete(m.seq);
      if (!m.ok) engine.events.emit('net:refused', { name: m.name, code: m.code });
    } else if (m.t === 'refused') {
      Object.assign(state, { status: 'refused', notice: m.text });
      wanted = false;
    }
  }

  /** @param {any} m */
  function snapshot(m) {
    state.snaps++;
    if (m.echo) {
      const rtt = Math.max(0, wall() - m.echo[0] - m.echo[1]);
      state.rtt = state.rtt ? state.rtt * 0.8 + rtt * 0.2 : rtt;
    }
    const target = m.time + state.rtt / 2000 - engine.time.now('world');
    seaClock.offset = Math.abs(target - seaClock.offset) > 0.5 ? target : seaClock.offset + (target - seaClock.offset) * 0.05;
    for (const id of m.gone ?? []) { ships.remove(id); remote.delete(id); }
    const added = new Map((m.add ?? []).map(a => [a.id, a]));
    for (const e of m.ships) {
      const [id, x, z, h, speed, sail, rudder, hp, anchored, alive, sinkT, vx, vz] = e;
      let sh = ships.get(id);
      if (!sh) {
        const a = added.get(id);
        if (!a) continue;
        sh = ships.spawn({ id, kind: a.kind, team: a.team, captain: a.captain, name: a.name, x, z, h, sail, hp });
      }
      Object.assign(sh, { hp, anchored: !!anchored, alive: !!alive, sinkT });
      if (id === state.id) reconcile(sh, { x, z, h, speed, sail, rudder, vx, vz }, m.time);
      else {
        const list = remote.get(id) ?? remote.set(id, []).get(id);
        list.push({ T: m.time, x, z, h, speed, sail, rudder });
        while (list.length > 2 && list[1].T < m.time - 1) list.shift();
      }
    }
  }

  /** The helm in force at sea time t: the last input made before it */
  function helmAt(t) {
    let at = last;
    for (const i of inputs) { if (i.L <= t) at = i; else break; }
    return at;
  }

  /** Step the own sloop from predT up to sea time `to`, with the helm and anchor drops each step had */
  function advance(sh, to, replay) {
    while (predT !== null && predT + STEP <= to + 1e-9) {
      const t1 = predT + STEP;
      const helm = inputs.length ? helmAt(predT) : null;
      if (helm) { sh.ctrl.throttle = helm.throttle; sh.ctrl.turn = helm.turn; }
      for (const p of pending.values()) {
        if (p.name !== 'ship.anchor' || p.L <= predT || p.L > t1) continue;
        sh.anchored = !sh.anchored;
        if (!replay && !p.applied) { p.applied = true; engine.events.emit('ship:anchor', { id: sh.id, anchored: sh.anchored }); }
      }
      ships.stepOne(sh, STEP, t1);
      predT = t1;
    }
  }

  /** The server's word on the own sloop at sea time T: take it, replay since, ease the drawn hull over the difference */
  function reconcile(sh, s, T) {
    if (predT === null) { Object.assign(sh, s); predT = T; return; }
    const was = { x: sh.x, z: sh.z, h: sh.h };
    const bob = { heave: sh.heave, pitch: sh.pitch, roll: sh.roll, heaveV: sh.heaveV, pitchV: sh.pitchV, rollV: sh.rollV };
    Object.assign(sh, s);
    predT = T;
    advance(sh, Math.max(T, predEnd), true);
    Object.assign(sh, bob);   // the float is the picture's: keep it continuous
    const dx = was.x - sh.x, dz = was.z - sh.z, d = Math.hypot(dx, dz);
    const c = state.corrections;
    c.n++; c.sum += d; c.max = Math.max(c.max, d);
    sh.vis ??= { x: 0, z: 0, h: 0 };
    if (d > SNAP_DIST) { c.jumps++; Object.assign(sh.vis, { x: 0, z: 0, h: 0 }); return; }
    sh.vis.x += dx; sh.vis.z += dz;
    sh.vis.h += Math.atan2(Math.sin(was.h - sh.h), Math.cos(was.h - sh.h));
  }

  /** The fixed step online, instead of the local sim's @param {number} dt */
  function fixed(dt) {
    const sh = state.id ? ships.get(state.id) : null;
    const now = seaClock.now(engine);
    if (sh) {
      // the helm the player holds now (game/player.js wrote it): send it if it changed and the cap allows
      const want = { throttle: quant(sh.ctrl.throttle), turn: quant(sh.ctrl.turn) };
      const L = leadTime();
      if ((want.throttle !== last.throttle || want.turn !== last.turn) && roomToSend() && send({ t: 'in', seq: ++seq, ...want })) {
        last = want;
        inputs.push({ L, ...want });
      }
      while (inputs.length > 1 && inputs[1].L < now - HISTORY) inputs.shift();
      predEnd = L;
      if (predT === null || L - predT > 1) predT = L - STEP;   // first step, or back from a hidden tab: no catching up a second of steps
      advance(sh, L, false);
      const k = Math.exp(-dt / EASE);
      if (sh.vis) { sh.vis.x *= k; sh.vis.z *= k; sh.vis.h *= k; }
    }
    // the others: blended between the two snapshots around (now - INTERP), floated on the local swell
    const t = now - INTERP;
    for (const [id, list] of remote) {
      const o = ships.get(id);
      if (!o || !list.length) continue;
      let a = list[0], b = list[list.length - 1];
      for (let i = 0; i < list.length - 1; i++) if (list[i].T <= t && list[i + 1].T >= t) { a = list[i]; b = list[i + 1]; break; }
      if (t >= b.T) {
        const ahead = Math.min(0.25, t - b.T);   // late snapshot: run on for a moment, then hold
        Object.assign(o, { x: b.x + Math.sin(b.h) * b.speed * ahead, z: b.z + Math.cos(b.h) * b.speed * ahead, h: b.h, speed: b.speed, sail: b.sail, rudder: b.rudder });
      } else {
        const k = b.T > a.T ? Math.max(0, Math.min(1, (t - a.T) / (b.T - a.T))) : 1;
        Object.assign(o, { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, h: lerpAngle(a.h, b.h, k), speed: a.speed + (b.speed - a.speed) * k,
          sail: a.sail + (b.sail - a.sail) * k, rudder: a.rudder + (b.rudder - a.rudder) * k });
      }
      ships.float(o, dt, now);
    }
    if (state.status === 'open' && wall() - lastSentMs > IDLE_MS) send({ t: 'idle' });
  }

  /**
   * Ask the server to run an op as this captain. Anchor drops are also predicted, at the time they land.
   * @param {string} name @param {any} args
   */
  function request(name, args) {
    if (!roomToSend()) return { ok: false, code: 'busy' };
    const s = ++opSeq;
    if (!send({ t: 'op', seq: s, name, args })) return { ok: false, code: 'offline' };
    pending.set(s, { name, args, L: leadTime(), applied: false });
    return { ok: true, pending: true, seq: s };
  }

  engine.describe.add('net', () => {
    const c = state.corrections;
    return { status: state.status, id: state.id, rtt: Math.round(state.rtt), offset: +seaClock.offset.toFixed(3), cap: state.cap, level: state.level,
      others: remote.size, snaps: state.snaps, sent: state.sent, notice: state.notice,
      corrections: { n: c.n, avg: c.n ? +(c.sum / c.n).toFixed(3) : 0, max: +c.max.toFixed(3), jumps: c.jumps } };
  });

  return { join, leave, fixed, request, state, get active() { return state.status !== 'idle'; } };
}
