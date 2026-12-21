// @ts-check
// Land questions without the engine: the same three the sim asks engine.colliders in the browser (overlap, lineClear, sweep), answered over
// sim/coast.js COLLIDERS. The server and Node tests use this; tests/specs/land.mjs checks it agrees with the engine's colliders.
import { COLLIDERS } from './coast.js';

/** @typedef {[number, number, number]} Vec3 */

/** @param {typeof COLLIDERS} [colliders] */
export function createLand(colliders = COLLIDERS) {
  const list = colliders.map(c => c.shape === 'circle'
    ? { circle: true, x: c.x, z: c.z, r: c.radius, hx: 0, hz: 0, y0: 0, y1: c.height }
    : { circle: false, x: c.x, z: c.z, r: 0, hx: c.size[0] / 2, hz: c.size[2] / 2, y0: c.y, y1: c.y + c.size[1] });

  /** Where along a->b (t in 0..1, 2D) the segment is inside the piece grown by `grow`: [t0, t1] or null */
  function span(c, ax, az, bx, bz, grow) {
    const dx = bx - ax, dz = bz - az;
    if (c.circle) {
      const R = c.r + grow, fx = ax - c.x, fz = az - c.z;
      const A = dx * dx + dz * dz, B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - R * R;
      if (A < 1e-12) return C < 0 ? [0, 1] : null;
      const disc = B * B - 4 * A * C;
      if (disc < 0) return null;
      const q = Math.sqrt(disc), t0 = (-B - q) / (2 * A), t1 = (-B + q) / (2 * A);
      return t1 < 0 || t0 > 1 ? null : [Math.max(0, t0), Math.min(1, t1)];
    }
    let t0 = 0, t1 = 1;
    for (const [a, d, lo, hi] of [[ax, dx, c.x - c.hx - grow, c.x + c.hx + grow], [az, dz, c.z - c.hz - grow, c.z + c.hz + grow]]) {
      if (Math.abs(d) < 1e-12) { if (a < lo || a > hi) return null; continue; }
      let ta = (lo - a) / d, tb = (hi - a) / d;
      if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
      if (t0 > t1) return null;
    }
    return [t0, t1];
  }

  return {
    /** Does a circle of `radius` at p touch land? Like the engine: the radius reaches sideways; p's height must lie within the piece @param {Vec3} p @param {{ radius?: number }} [o] */
    overlap([x, y, z], { radius = 0 } = {}) {
      for (const c of list) {
        if (y < c.y0 || y > c.y1) continue;
        if (c.circle) { if (Math.hypot(x - c.x, z - c.z) < c.r + radius) return true; continue; }
        const dx = Math.max(0, Math.abs(x - c.x) - c.hx), dz = Math.max(0, Math.abs(z - c.z) - c.hz);
        if (dx === 0 && dz === 0) return true;
        if (dx * dx + dz * dz < radius * radius) return true;
      }
      return false;
    },

    /** Is the straight line a->b free of land? @param {Vec3} a @param {Vec3} b */
    lineClear(a, b) {
      for (const c of list) {
        const s = span(c, a[0], a[2], b[0], b[2], 0);
        if (!s) continue;
        const ya = a[1] + (b[1] - a[1]) * s[0], yb = a[1] + (b[1] - a[1]) * s[1];
        if (Math.max(ya, yb) >= c.y0 && Math.min(ya, yb) <= c.y1) return false;
      }
      return true;
    },

    /**
     * Sweep a circle of `radius` from a to b at a's height: the first land it meets, or null
     * @param {Vec3} a @param {Vec3} b @param {{ radius?: number }} [o]
     * @returns {{ distance: number, normal: { x: number, z: number }, point: { x: number, z: number } } | null}
     */
    sweep(a, b, { radius = 0 } = {}) {
      const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz);
      let best = null;
      for (const c of list) {
        if (a[1] < c.y0 || a[1] > c.y1) continue;
        const s = span(c, a[0], a[2], b[0], b[2], radius);
        if (!s || (best && s[0] >= best.t)) continue;
        const px = a[0] + dx * s[0], pz = a[2] + dz * s[0];
        let nx, nz;
        if (c.circle) { nx = px - c.x; nz = pz - c.z; }
        else {
          // the face of the grown box the point sits on
          const ox = (px - c.x) / (c.hx + radius), oz = (pz - c.z) / (c.hz + radius);
          if (Math.abs(ox) >= Math.abs(oz)) { nx = Math.sign(ox) || 1; nz = 0; } else { nx = 0; nz = Math.sign(oz) || 1; }
        }
        const n = Math.hypot(nx, nz) || 1;
        best = { t: s[0], distance: s[0] * len, normal: { x: nx / n, z: nz / n }, point: { x: px, z: pz } };
      }
      return best && { distance: best.distance, normal: best.normal, point: best.point };
    },
  };
}
