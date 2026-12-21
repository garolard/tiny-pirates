// The game's Worker: static files come straight from dist/ (wrangler.jsonc assets); only /api/* runs here.
// /api/sea is the shared sea: one Durable Object (worker/sea.js), joined over WebSocket; /api/sea/stats reports its tick and message counts.
export { Sea } from './sea.js';

export default {
  /** @param {Request} request @param {{ ASSETS: { fetch: (r: Request) => Promise<Response> }, SEA: any }} env */
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/health') return Response.json({ ok: true, service: 'tiny-pirates' });
    if (pathname === '/api/sea' || pathname === '/api/sea/stats') return env.SEA.getByName('main').fetch(request);
    if (pathname.startsWith('/api/')) return Response.json({ error: 'not found' }, { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
