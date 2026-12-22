// @ts-check
// The shared sea inside the page, for the dev server, tests, shots and the dev bridge (docs/design/online.md, Offline): worker/room.js runs here
// on the engine's fixed step, and game/net.js talks to it through `open`, a socket with the WebSocket shape it already uses. Everything else is the
// online game: the same snapshots, prediction, mirrors and ops. The room's clock is the steps it was given, so `engine.dev.step` and `threedog step`
// stay reproducible, and a halted engine halts the sea. Nothing is kept: a reload is a fresh sea.
// A tool that sets the engine's weather or time of day (a shot's --weather / --time, a test) sets the room's sky, which every captain follows.
// Extra captains (`addCaptain`) sail with a link that only listens: shots with several captains, PvP checks. Tests reach the server's side
// through `sea` (the authoritative sim), `me` (this page's sloop there) and `bag()` (its captain's gold and cargo there).
import { createRoom } from '../worker/room.js';
import { DAY } from '../sim/weather.js';

/** A captain id from a token, without crypto.subtle (which is async): any stable hash will do for a sea no one else joins @param {string} token */
const idOf = token => 'c' + [...token].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 7).toString(16).padStart(8, '0');

/**
 * @param {any} engine
 * @param {{ captains?: number, whirl?: boolean }} [o] whirl: a whirlpool every few seconds once out of port (?whirl); captains: this many more captains come aboard with the page's first, sailing around it (?captains=3: shot
 *   views and checks with several captains)
 */
export function createLocalSea(engine, { captains = 0, whirl = false } = {}) {
  let ms = 0;
  const room = createRoom({ now: () => ms, seed: engine.random.int(1, 2 ** 31 - 2) });
  /** @type {{ to: any, text?: string, close?: { code: number, reason: string } }[]} */ const queue = [];
  /** The captain of the last socket opened: this page's @type {any} */ let own = null;
  let flushing = false;

  /** Deliver what the room said (in order) to the sockets that are still open */
  function flush() {
    if (flushing) return;
    flushing = true;
    while (queue.length) {
      const m = /** @type {any} */ (queue.shift());
      if (m.close) { if (m.to.readyState !== 3) { m.to.readyState = 3; m.to.onclose?.(m.close); } }
      else if (m.to.readyState === 1) m.to.onmessage?.({ data: m.text });
    }
    flushing = false;
    look();
  }
  const later = () => queueMicrotask(flush);

  /** The page's sky as the room last left it (after a flush): a page that changed since was changed by a tool (?weather=, --time, a test) */
  let seen = { name: '', day: -1 };
  const look = () => { seen = { name: engine.weather.name, day: engine.calendar.timeOfDay }; };
  /** The room takes the page's sky where a tool changed it; on a join, all of it (the page's sky is then the tool's or the default) @param {boolean} [all] */
  function adoptSky(all = false) {
    const { sky } = room;
    if ((all || engine.weather.name !== seen.name) && engine.weather.name !== sky.name) sky.set(engine.weather.name, 0);
    const day = engine.calendar.timeOfDay, jumped = Math.abs(((day - seen.day) % 1 + 1.5) % 1 - 0.5) > 0.02;
    const off = ((day - sky.timeOfDay) % 1 + 1.5) % 1 - 0.5;
    if ((all || jumped) && Math.abs(off) > 0.02) sky.seconds += off * DAY;
  }

  /**
   * A socket to the room, as `new WebSocket(url)` would give: the captain comes aboard at once (token and name from the url) and hears the room
   * from the next microtask on, or at the next fixed step, whichever comes first.
   * @param {string} url
   */
  function open(url) {
    const q = new URL(url, 'http://local').searchParams;
    const sock = {
      readyState: 1, /** @type {((ev: { data: string }) => void) | null} */ onmessage: null, /** @type {((ev: { code: number, reason: string }) => void) | null} */ onclose: null,
      captain: /** @type {any} */ (null),
      send(/** @type {string} */ text) { if (sock.readyState === 1 && sock.captain) { room.message(sock.captain, text); later(); } },
      close(code = 1000, reason = '') {
        if (sock.readyState === 3) return;
        sock.readyState = 3;
        if (sock.captain) room.leave(sock.captain);
        queue.push({ to: sock, close: { code, reason } }); later();
      },
    };
    const link = {
      send: text => queue.push({ to: sock, text }),
      close: (code, reason) => { queue.push({ to: sock, close: { code, reason } }); },
    };
    adoptSky(true);
    const r = room.join({ id: idOf(q.get('token') ?? ''), name: q.get('name') ?? 'Captain', link });
    if (r.ok) { sock.captain = own = r.captain; if (captains) crew(captains); captains = 0; }
    else { link.send(JSON.stringify({ t: 'refused', code: r.code, text: r.text })); link.close(4003, r.code); }
    later();
    return sock;
  }

  /** Another captain, at a free berth like anyone joining; returns its sloop's id, or null if the sea turned it away @param {string} name */
  function addCaptain(name) {
    const r = room.join({ id: idOf(`extra-${name}-${room.captains.size}`), name, link: { send() {}, close() {} } });
    if (!r.ok) return null;
    extras.push(r.captain);
    return r.captain.id;
  }
  /** @type {any[]} */ const extras = [];

  /** `n` captains sailing in company with the page's sloop, on open water beside it (in a shot's frame: the camera looks north) @param {number} n */
  function crew(n) {
    const me = room.sea.ships.get(own.id);
    const spots = [[19, -4], [2, -13], [21, 10], [-18, 5], [-20, -9], [-6, 14], [12, 15], [-12, -16]];
    for (const [dx, dz] of spots) {
      if (n <= 0) return;
      const x = me.x + dx, z = me.z + dz;
      if (engine.colliders.overlap([x, 1, z], { radius: 6 })) continue;
      const id = addCaptain(`Captain ${String.fromCharCode(65 + extras.length)}`);
      if (!id) return;
      Object.assign(room.sea.ships.get(id), { x, z, h: me.h + (n % 2 ? 0.5 : -0.4), anchored: false, sail: 0.3, shield: 0 });
      n--;
    }
  }
  let heardAt = 0;

  /** One engine step: the room runs the steps it owes, and the captains hear the snapshots before the browser's fixed step reads them @param {number} dt */
  function fixed(dt) {
    ms += dt * 1000;
    adoptSky();
    if (ms - heardAt > 60_000) { heardAt = ms; for (const c of extras) room.message(c, '{"t":"idle"}'); }   // the room drops a captain silent for 3 minutes
    if (whirl) room.sea.whirl.wait = Math.min(room.sea.whirl.wait ?? 8, 8);
    room.tick();
    flush();
  }

  /** The wall clock game/net.js measures round trips on: the room's own, so a local round trip is 0 */
  const clock = () => ms;

  // the server's side for tools: who is aboard, the whole fleet and its orders (the page sees only the ships near its sloop)
  engine.describe.add('server', () => ({
    captains: [...room.captains.keys()], away: room.away.size,
    enemies: room.sea.ships.list.filter(s => s.team === 'enemy').map(s => ({ id: s.id, alive: s.alive, x: Math.round(s.x), z: Math.round(s.z) })),
    bots: room.sea.bots.orders(), loot: room.sea.loot.list.length,
  }));

  return { open, fixed, clock, addCaptain, room, sea: room.sea, get me() { return own ? room.sea.ships.get(own.id) ?? null : null; },
    bag: () => room.bagOf(own?.id ?? '') };
}
