// Phase 0 load check for the shared sea (docs/design/online.md): N captains join /api/sea, change helm about once a second and count the
// snapshots they receive. Prints client-side snapshot rate and gaps, then the Durable Object's own /api/sea/stats.
// Usage: node tests/online/load.mjs [baseUrl=http://localhost:8787] [captains=25] [seconds=60]
const [base = 'http://localhost:8787', n = '25', secs = '60'] = process.argv.slice(2);
const wsUrl = base.replace(/^http/, 'ws') + '/api/sea';
const captains = Number(n), seconds = Number(secs);

const clients = await Promise.all(Array.from({ length: captains }, (_, i) => new Promise((resolve, reject) => {
  const ws = new WebSocket(wsUrl);
  const c = { ws, snaps: 0, bytes: 0, last: 0, gaps: [], sent: 0, id: null };
  ws.addEventListener('open', () => resolve(c));
  ws.addEventListener('error', e => reject(new Error(`captain ${i}: ${e.message ?? 'socket error'}`)));
  ws.addEventListener('message', ev => {
    const now = performance.now();
    const msg = JSON.parse(ev.data);
    if (msg.t === 'welcome') c.id = msg.id;
    if (msg.t !== 'snap') return;
    c.snaps++; c.bytes += ev.data.length;
    if (c.last) c.gaps.push(now - c.last);
    c.last = now;
  });
})));
console.log(`${clients.length} captains joined ${wsUrl}; sailing ${seconds} s`);

// helm changes about once a second, at random moments, like a captain holding and releasing keys
const timers = clients.map(c => setInterval(() => {
  if (Math.random() < 0.5) return;
  c.ws.send(JSON.stringify({ t: 'in', throttle: Math.round(Math.random() * 2 - 1), turn: Math.round(Math.random() * 2 - 1) }));
  c.sent++;
}, 500));

await new Promise(r => setTimeout(r, seconds * 1000));
timers.forEach(clearInterval);

const gaps = clients.flatMap(c => c.gaps).sort((a, b) => a - b);
const pct = p => gaps.length ? gaps[Math.min(gaps.length - 1, Math.floor(p * gaps.length))].toFixed(0) : '-';
const snaps = clients.reduce((s, c) => s + c.snaps, 0), sent = clients.reduce((s, c) => s + c.sent, 0);
const bytes = clients.reduce((s, c) => s + c.bytes, 0);
console.log(JSON.stringify({
  snapshotsPerCaptainPerSecond: +(snaps / captains / seconds).toFixed(1),
  snapshotGapMs: { p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), max: gaps.at(-1)?.toFixed(0) },
  inKBpsPerCaptain: +(bytes / 1024 / captains / seconds).toFixed(1),
  sentPerCaptainPerSecond: +(sent / captains / seconds).toFixed(2),
}, null, 1));

const stats = await (await fetch(base + '/api/sea/stats')).json();
console.log('server', JSON.stringify(stats, null, 1));
clients.forEach(c => c.ws.close());
