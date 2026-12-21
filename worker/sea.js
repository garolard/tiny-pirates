// @ts-nocheck (Workers runtime module: cloudflare:workers has no types in this project)
// The Sea: one Durable Object holds the shared world (docs/design/online.md). Phase 0 spike: it accepts captains over WebSocket, runs a 30 Hz
// tick only while someone is connected, sends 15 Hz snapshots and counts what the free plan bills (incoming messages, tick timing).
// shortcut: the tick moves stand-in hulls with the real wave function instead of the game's ship sim; phase 1 replaces it with sim/ships.js.
import { DurableObject } from 'cloudflare:workers';
import { waveSample, waveHeight } from '../sim/waves.js';
import { createRandom } from '../sim/rand.js';

const random = createRandom(Date.now() % 2 ** 31);

const TICK_MS = 1000 / 30;
const SNAP_EVERY = 2;          // ticks per snapshot: 15 Hz
const MAX_CAPTAINS = 25;
const STAND_INS = 8;           // enemy hulls the spike moves alongside the captains
const RATE = 10;               // incoming messages per second per socket before excess is dropped

export class Sea extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.timer = null;
    this.ships = new Map();
    this.weather = { current: { wind: 1 } };
    this.t0 = Date.now();
    this.stats = { ticks: 0, late: 0, worstGapMs: 0, gaps: [0, 0, 0, 0], inMessages: 0, dropped: 0, outBytes: 0, startedAt: 0 };
    this.lastTick = 0;
    for (let i = 0; i < STAND_INS; i++) this.ships.set(`enemy-${i}`, standIn(i * 40 - 140, 60));
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/stats')) return Response.json(this.report());
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('expected a WebSocket', { status: 426 });
    if (this.ctx.getWebSockets().length >= MAX_CAPTAINS) return new Response('The sea is full', { status: 503 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    const id = `captain-${crypto.randomUUID().slice(0, 8)}`;
    server.serializeAttachment({ id, window: Date.now(), count: 0 });
    this.ships.set(id, standIn((random.next() - 0.5) * 300, (random.next() - 0.5) * 300));
    server.send(JSON.stringify({ t: 'welcome', id, time: this.now() }));
    this.start();
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, data) {
    this.stats.inMessages++;
    const a = ws.deserializeAttachment();
    const now = Date.now();
    if (now - a.window >= 1000) { a.window = now; a.count = 0; }
    if (++a.count > RATE) { this.stats.dropped++; ws.serializeAttachment(a); return; }
    ws.serializeAttachment(a);
    let msg;
    try { msg = JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data)); } catch { return; }
    const sh = this.ships.get(a.id);
    if (msg?.t === 'in' && sh) {
      sh.throttle = clamp(Number(msg.throttle) || 0);
      sh.turn = clamp(Number(msg.turn) || 0);
    }
  }

  webSocketClose(ws) { this.leave(ws); }
  webSocketError(ws) { this.leave(ws); }

  leave(ws) {
    const a = ws.deserializeAttachment();
    if (a) this.ships.delete(a.id);
    if (this.ctx.getWebSockets().filter(s => s !== ws).length === 0) this.stop();
  }

  now() { return (Date.now() - this.t0) / 1000; }

  start() {
    if (this.timer) return;
    this.lastTick = this.lastWake = Date.now();
    this.stats.startedAt ||= this.lastTick;
    this.timer = setInterval(() => this.tick(), TICK_MS / 2);   // hint-off(timers): the server has no engine; the tick follows Date.now
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }

  /** The timer only wakes us; the fixed steps follow the clock, so a late or early timer neither slows nor speeds the sea */
  tick() {
    const now = Date.now(), s = this.stats;
    const gap = now - (this.lastWake ?? now);
    this.lastWake = now;
    s.worstGapMs = Math.max(s.worstGapMs, gap);
    s.gaps[gap < 40 ? 0 : gap < 60 ? 1 : gap < 100 ? 2 : 3]++;
    let steps = 0;
    while (now - this.lastTick >= TICK_MS && steps < 5) {
      this.lastTick += TICK_MS;
      this.step();
      steps++;
    }
    if (steps === 5) { this.lastTick = now; s.late++; }   // far behind (a stall): drop the backlog instead of spiralling
  }

  step() {
    const s = this.stats;
    s.ticks++;
    const dt = TICK_MS / 1000, t = this.now();
    for (const sh of this.ships.values()) step(sh, this.weather, t, dt);
    if (s.ticks % SNAP_EVERY) return;
    const ships = [...this.ships].map(([id, sh]) => [id, round(sh.x), round(sh.z), round(sh.h, 1000), round(sh.speed)]);
    const snap = JSON.stringify({ t: 'snap', time: t, ships });
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(snap); s.outBytes += snap.length; } catch { /* closing */ }
    }
  }

  report() {
    const s = this.stats, secs = s.startedAt ? (Date.now() - s.startedAt) / 1000 : 0;
    return {
      captains: this.ctx.getWebSockets().length, ticking: !!this.timer, seconds: Math.round(secs),
      ticks: s.ticks, ticksPerSecond: secs ? +(s.ticks / secs).toFixed(1) : 0,
      gapsMs: { under40: s.gaps[0], '40-60': s.gaps[1], '60-100': s.gaps[2], over100: s.gaps[3] }, worstGapMs: s.worstGapMs,
      inMessages: s.inMessages, dropped: s.dropped, billedRequestsFromMessages: Math.ceil(s.inMessages / 20),
      outKBps: secs ? +(s.outBytes / 1024 / secs).toFixed(1) : 0,
    };
  }
}

const clamp = v => Math.max(-1, Math.min(1, v));
const round = (v, k = 100) => Math.round(v * k) / k;

function standIn(x, z) {
  return { x, z, h: random.next() * 6.28, speed: 0, sail: 0.6, throttle: 0, turn: 0, heave: 0, pitch: 0, roll: 0, s: { h: 0, gx: 0, gz: 0 } };
}

/** Roughly the per-ship work of game/ships.js fixed(): one wave sample with slope and four heights for the float */
function step(sh, weather, t, dt) {
  sh.sail = Math.min(1, Math.max(0, sh.sail + sh.throttle * 0.6 * dt));
  sh.speed += (sh.sail * 8 - sh.speed) * 0.5 * dt;
  sh.h -= sh.turn * 0.7 * dt;
  waveSample(weather, sh.x, sh.z, t, sh.s);
  const fx = Math.sin(sh.h), fz = Math.cos(sh.h);
  sh.speed -= (fx * sh.s.gx + fz * sh.s.gz) * 1.6 * dt;
  sh.x += fx * sh.speed * dt; sh.z += fz * sh.speed * dt;
  const r = Math.hypot(sh.x, sh.z);
  if (r > 440) { sh.x *= 440 / r; sh.z *= 440 / r; sh.h += Math.PI; }
  const hb = waveHeight(weather, sh.x + fx * 6, sh.z + fz * 6, t), hs = waveHeight(weather, sh.x - fx * 6, sh.z - fz * 6, t);
  const hr = waveHeight(weather, sh.x + fz * 2, sh.z - fx * 2, t), hl = waveHeight(weather, sh.x - fz * 2, sh.z + fx * 2, t);
  sh.heave = (sh.s.h * 2 + hb + hs + hr + hl) / 6;
  sh.pitch = Math.atan2(hb - hs, 12);
  sh.roll = Math.atan2(hr - hl, 4);
}
