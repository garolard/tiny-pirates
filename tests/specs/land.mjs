// The server answers land questions with sim/land.js; the browser with the engine's colliders. Both must agree, or a ball that hits a rock on
// the server would fly through it on screen (docs/design/online.md). Sampled near shores, piers, stores and batteries, where answers flip.
import { createLand } from '../../sim/land.js';
import { COLLIDERS } from '../../sim/coast.js';
import { prng } from '../../sim/rand.js';

const R = prng(0x1a4d);
const near = () => {
  const c = COLLIDERS[Math.floor(R() * COLLIDERS.length)];
  const reach = (c.shape === 'circle' ? c.radius : Math.max(c.size[0], c.size[2]) / 2) + 3;
  const a = R() * Math.PI * 2, d = R() * reach;
  return [c.x + Math.sin(a) * d, -2.5 + R() * 9, c.z + Math.cos(a) * d];
};
const points = Array.from({ length: 1500 }, () => ({ p: near(), r: R() < 0.5 ? 0.14 : 1 + R() * 2 }));
const lines = Array.from({ length: 400 }, () => {
  const a = near(), ang = R() * Math.PI * 2, len = 5 + R() * 40;
  return { a, b: [a[0] + Math.sin(ang) * len, R() * 3, a[2] + Math.cos(ang) * len] };
});
const sweeps = lines.slice(0, 200).map(({ a, b }) => ({ a: [a[0], 1, a[2]], b: [b[0], 1, b[2]], r: 1 + R() * 1.5 }));

export const specs = [{
  name: 'Server land (sim/land.js) agrees with the engine colliders',
  url: '/?fresh=1&play=1&weather=clear',
  async run({ check, ev }) {
    const land = createLand();
    const mine = {
      overlap: points.map(({ p, r }) => land.overlap(p, { radius: r })),
      clear: lines.map(({ a, b }) => land.lineClear(a, b)),
      sweep: sweeps.map(({ a, b, r }) => land.sweep(a, b, { radius: r })?.distance ?? null),
    };
    const theirs = await ev(({ points, lines, sweeps }) => ({
      overlap: points.map(({ p, r }) => engine.colliders.overlap(p, { radius: r })),
      clear: lines.map(({ a, b }) => engine.colliders.lineClear(a, b)),
      sweep: sweeps.map(({ a, b, r }) => engine.colliders.sweep(a, b, { radius: r })?.distance ?? null),
    }), { points, lines, sweeps });
    const differ = (x, y) => x.map((v, i) => [i, v, y[i]]).filter(([, v, w]) => v !== w);
    const overlap = differ(mine.overlap, theirs.overlap), clear = differ(mine.clear, theirs.clear);
    const sweep = mine.sweep.map((v, i) => [i, v, theirs.sweep[i]])
      .filter(([, v, w]) => (v === null) !== (w === null) || (v !== null && Math.abs(v - w) > 0.05));
    check('Overlap answers match on 1500 points near land', overlap.length === 0, JSON.stringify({ count: overlap.length, first: overlap.slice(0, 6).map(([i, v, w]) => ({ ...points[i], sim: v, engine: w })) }));
    check('Line-of-fire answers match on 400 lines', clear.length === 0, JSON.stringify({ count: clear.length, first: clear.slice(0, 6).map(([i, v, w]) => ({ ...lines[i], sim: v, engine: w })) }));
    check('Sweeps hit the same land at the same distance (5 cm)', sweep.length === 0, JSON.stringify({ count: sweep.length, first: sweep.slice(0, 6).map(([i, v, w]) => ({ ...sweeps[i], sim: v, engine: w })) }));
  },
}];
