// @ts-check
// The sea's shape: one wave function read by the ships (CPU, here) and drawn by the sea shader (picture/sea.js builds the same sum in TSL).
// A sum of directional sines with deep-water speeds (omega = sqrt(g k)), scaled by a slow "sea state" so swells come in sets.
// Both sides read seconds from engine.time.now('world'), so ships and the drawn water agree, and both stop while the game is paused.

const G = 9.81;
/** dir: degrees the crests travel toward; len: wavelength (m); amp: height (m); phase: radians */
const SPEC = [
  { dir: 20, len: 34, amp: 0.55, phase: 0.0 },
  { dir: -15, len: 19, amp: 0.38, phase: 1.7 },
  { dir: 55, len: 12, amp: 0.22, phase: 4.1 },
  { dir: -60, len: 7.5, amp: 0.11, phase: 2.3 },
  { dir: 95, len: 4.6, amp: 0.06, phase: 5.2 },
];

/** Precomputed wave rows: dx, dz (unit), k (rad/m), w (rad/s), a (m), p (rad) */
export const WAVES = SPEC.map(s => {
  const r = (s.dir * Math.PI) / 180, k = (2 * Math.PI) / s.len;
  return { dx: Math.sin(r), dz: -Math.cos(r), k, w: Math.sqrt(G * k), a: s.amp, p: s.phase };
});

/** The highest the sum can reach at sea state 1 (foam thresholds are fractions of it) */
export const WAVE_MAX = WAVES.reduce((s, w) => s + w.a, 0);

/** Wind amplifies the slow swell sets. The sea shader reads the same scale. */
export function seaState(weather, t) {
  const swell = 1 + 0.22 * Math.sin(t * 0.052) + 0.12 * Math.sin(t * 0.137 + 1.3);
  return swell * (1 + 0.32 * (weather.current.wind - 1));
}

/** Surface height at (x, z) at time t, meters above sea level */
export function waveHeight(weather, x, z, t) {
  let h = 0;
  for (const w of WAVES) h += w.a * Math.sin(w.k * (w.dx * x + w.dz * z) - w.w * t + w.p);
  return h * seaState(weather, t);
}

/** Height and slope at once: { h, gx, gz } where gx = dh/dx, gz = dh/dz */
export function waveSample(weather, x, z, t, out = { h: 0, gx: 0, gz: 0 }) {
  let h = 0, gx = 0, gz = 0;
  for (const w of WAVES) {
    const ph = w.k * (w.dx * x + w.dz * z) - w.w * t + w.p;
    h += w.a * Math.sin(ph);
    const c = w.a * w.k * Math.cos(ph);
    gx += c * w.dx; gz += c * w.dz;
  }
  const s = seaState(weather, t);
  out.h = h * s; out.gx = gx * s; out.gz = gz * s;
  return out;
}
