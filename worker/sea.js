// @ts-nocheck (Workers runtime module: cloudflare:workers has no types in this project)
// The Sea: one Durable Object holds the shared world (docs/design/online.md). It owns the sockets, the timer and SQLite; worker/room.js owns
// everything that happens at sea. The timer runs only while captains are aboard (or a sloop waits at sea for one), so an empty sea costs nothing
// and the object may sleep. SQLite holds the day's message count, each captain's row and the world's row; a new object (after sleeping or a
// deploy) builds its room on them.
import { DurableObject } from 'cloudflare:workers';
import { createRoom, captainIdOf, cleanName, validToken } from './room.js';

export class Sea extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS usage (day TEXT PRIMARY KEY, messages INTEGER NOT NULL)');
    // id: captainIdOf(token), never the token
    sql.exec(`CREATE TABLE IF NOT EXISTS captains (id TEXT PRIMARY KEY, name TEXT NOT NULL, gold INTEGER NOT NULL, hold_json TEXT NOT NULL,
      hp REAL NOT NULL, sinks INTEGER NOT NULL, last_seen INTEGER NOT NULL)`);
    // added after the first captains sailed: a table from before gets the columns, with the ship and guns they had
    const columns = new Set(sql.exec('PRAGMA table_info(captains)').toArray().map(c => c.name));
    if (!columns.has('weapon')) sql.exec("ALTER TABLE captains ADD COLUMN weapon TEXT NOT NULL DEFAULT 'cannon'");
    if (!columns.has('ship')) sql.exec("ALTER TABLE captains ADD COLUMN ship TEXT NOT NULL DEFAULT 'sloop'");
    sql.exec('CREATE TABLE IF NOT EXISTS world (key TEXT PRIMARY KEY, json TEXT NOT NULL)');
    const parse = text => { try { return JSON.parse(text); } catch { return null; } };
    this.room = createRoom({
      storage: {
        get: day => sql.exec('SELECT messages FROM usage WHERE day = ?', day).toArray()[0]?.messages ?? 0,
        put: (day, n) => sql.exec('INSERT INTO usage (day, messages) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET messages = excluded.messages', day, n),
      },
      store: {
        captains: {
          load: id => {
            const r = sql.exec('SELECT * FROM captains WHERE id = ?', id).toArray()[0];
            return r ? { name: r.name, bag: { ...(parse(r.hold_json) ?? {}), ...(r.gold > 0 ? { gold: r.gold } : {}) }, hp: r.hp, ship: r.ship, weapon: r.weapon, sinks: r.sinks, lastSeen: r.last_seen } : null;
          },
          save: (id, row) => {
            const { gold = 0, ...hold } = row.bag;
            sql.exec(`INSERT INTO captains (id, name, gold, hold_json, hp, ship, weapon, sinks, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET name = excluded.name, gold = excluded.gold, hold_json = excluded.hold_json, hp = excluded.hp,
              ship = excluded.ship, weapon = excluded.weapon, sinks = excluded.sinks, last_seen = excluded.last_seen`, id, row.name, gold, JSON.stringify(hold), row.hp, row.ship, row.weapon, row.sinks, row.lastSeen);
          },
        },
        world: {
          load: () => parse(sql.exec("SELECT json FROM world WHERE key = 'sea'").toArray()[0]?.json ?? 'null'),
          save: w => sql.exec("INSERT INTO world (key, json) VALUES ('sea', ?) ON CONFLICT(key) DO UPDATE SET json = excluded.json", JSON.stringify(w)),
        },
      },
    });
    this.timer = null;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/stats')) return Response.json(this.room.report());
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('expected a WebSocket', { status: 426 });
    const token = url.searchParams.get('token');
    const { 0: client, 1: server } = new WebSocketPair();
    server.accept();
    // refusals travel on the socket, so the browser can show why (a failed handshake only says "error")
    const refuse = (code, text) => { server.send(JSON.stringify({ t: 'refused', code, text })); server.close(4003, code); };
    if (!validToken(token)) refuse('badToken', 'Bad captain token');
    else {
      const id = await captainIdOf(token);
      const link = { send: text => { try { server.send(text); } catch { /* closing */ } }, close: (code, reason) => { try { server.close(code, reason); } catch { /* closed */ } } };
      const r = this.room.join({ id, name: cleanName(url.searchParams.get('name')), link });
      if (!r.ok) refuse(r.code, r.text);
      else {
        const gone = () => { this.room.leave(r.captain); if (this.room.idle) this.stop(); };
        server.addEventListener('message', e => this.room.message(r.captain, typeof e.data === 'string' ? e.data : ''));
        server.addEventListener('close', gone);
        server.addEventListener('error', gone);
        this.start();
      }
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  start() {
    if (this.timer) return;   // the room fast-forwards by the time it slept when the first captain joins (room.js join)
    this.timer = setInterval(() => { this.room.tick(); if (this.room.idle) this.stop(); }, 1000 / 60);   // hint-off(timers): the server has no engine; the room's steps follow Date.now   // hint-off(timers): the server has no engine; the room's steps follow Date.now
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
    this.room.save();
  }
}
