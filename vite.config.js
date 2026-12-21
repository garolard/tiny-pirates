// The threedog preset: every *.html is a page, Workers build as ES modules (worker: { format: 'es' }, which the engine's Workers need), dev bridge and error relay.
// Without @threedog/tools, a plain vite config must set worker: { format: 'es' } itself or vite build fails.
// /api goes to `wrangler dev` (npm run sea, port 8787) in development, WebSockets included: the shared sea (?online) runs there.
import { gameConfig } from '@threedog/tools/vite';

export default gameConfig(import.meta.dirname, {
  server: { proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true } } },
});
