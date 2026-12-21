// @ts-nocheck (Workers runtime module: cloudflare:workers has no types in this project)
// The Sea: one Durable Object holds the shared world (docs/design/online.md). It owns the sockets, the timer and SQLite; worker/room.js owns
// everything that happens at sea. The timer runs only while captains are aboard, so an empty sea costs nothing and the object may sleep.
import { DurableObject } from 'cloudflare:workers';
import { createRoom, captainIdOf, cleanName, validToken } from './room.js';

export class Sea extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec('CREATE TABLE IF NOT EXISTS usage (day TEXT PRIMARY KEY, messages INTEGER NOT NULL)');
    this.room = createRoom({
      storage: {
        get: day => sql.exec('SELECT messages FROM usage WHERE day = ?', day).toArray()[0]?.messages ?? 0,
        put: (day, n) => sql.exec('INSERT INTO usage (day, messages) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET messages = excluded.messages', day, n),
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
        const gone = () => { this.room.leave(r.captain); if (this.room.empty) this.stop(); };
        server.addEventListener('message', e => this.room.message(r.captain, typeof e.data === 'string' ? e.data : ''));
        server.addEventListener('close', gone);
        server.addEventListener('error', gone);
        this.start();
      }
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  start() {
    if (this.timer) return;
    this.room.resume();
    this.timer = setInterval(() => this.room.tick(), 1000 / 60);   // hint-off(timers): the server has no engine; the room's steps follow Date.now
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
    this.room.flush();
  }
}
