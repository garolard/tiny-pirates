// The game's Worker: static files come straight from dist/ (wrangler.jsonc assets); only /api/* runs here.
// Online play will be added here (a Durable Object per room, joined over WebSockets).
export default {
  /** @param {Request} request @param {{ ASSETS: { fetch: (r: Request) => Promise<Response> } }} env */
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/health') return Response.json({ ok: true, service: 'tiny-pirates' });
    if (pathname.startsWith('/api/')) return Response.json({ error: 'not found' }, { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
