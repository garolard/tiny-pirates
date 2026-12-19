// @ts-check
// The sea's shape: one wave function read by the ships (CPU, here) and drawn by the sea shader (picture/sea.js builds the same sum in TSL).
// A sum of directional sines with deep-water speeds (omega = sqrt(g k)), scaled by a slow "sea state" so swells come in sets.
// Both sides read seconds from engine.time.now('world'), so ships and the drawn water agree, and both stop while the game is paused.

const G = 9.81;
// Spread the same energy across crossing swells and shorter chop so crests build and fade in different places.
/** dir: degrees the crests travel toward; len: wavelength (m); amp: amplitude (m); phase: radians */
const SPEC = [
  { dir: 18, len: 31.8, amp: 0.32, phase: 0.0 },
  { dir: -10, len: 37.7, amp: 0.30, phase: 3.8 },
  { dir: 32, len: 29.7, amp: 0.265, phase: 2.4 },
  { dir: -36, len: 24.2, amp: 0.25, phase: 1.3 },
  { dir: 17, len: 23.2, amp: 0.235, phase: 4.7 },
  { dir: -17, len: 19.3, amp: 0.20, phase: 1.7 },
  { dir: 57, len: 16.4, amp: 0.17, phase: 0.5 },
  { dir: 24, len: 12.5, amp: 0.145, phase: 4.1 },
  { dir: -48, len: 10.4, amp: 0.13, phase: 5.9 },
  { dir: -5, len: 9.2, amp: 0.10, phase: 2.3 },
  { dir: 69, len: 7, amp: 0.08, phase: 1.1 },
  { dir: 3, len: 4.5, amp: 0.055, phase: 5.2 },
];

/** Precomputed wave rows: dx, dz (unit), k (rad/m), w (rad/s), a (m), p (rad) */
export const WAVES = SPEC.map(s => {
  const r = (s.dir * Math.PI) / 180, k = (2 * Math.PI) / s.len;
  return { dx: Math.sin(r), dz: -Math.cos(r), k, w: Math.sqrt(G * k), a: s.amp, p: s.phase };
});

/** Typical height at sea state 1. Each sine contributes half its squared amplitude to the variance. */
export const WAVE_RMS = Math.sqrt(WAVES.reduce((s, w) => s + w.a * w.a, 0) / 2);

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
