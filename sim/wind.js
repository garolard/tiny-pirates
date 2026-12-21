// @ts-check
// Wind: the one owner of the wind's direction. Strength comes from the weather's `wind` field (0.65 fog .. 2.4 storm), read through `strength`.
// `dir` is a heading like ship.h: the wind blows toward (sin dir, cos dir). It shifts every 25-40 s (and on a new weather front) by 60-120°,
// turning at 8° per second. game/wind.js runs it inside the engine; the server's sea runs it directly.

const TURN = 8 * Math.PI / 180;   // eight degrees per second
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** @param {{ random: import('./rand.js').Random, strength: () => number }} deps */
export function createWind({ random, strength }) {
  const wind = {
    dir: 0.7, target: 0.7, shiftIn: 30,
    /** Online in the browser: the server picks the shifts (load() brings them); this wind only turns toward the target */
    follow: false,
    get strength() { return strength(); },
    get x() { return Math.sin(wind.dir); },
    get z() { return Math.cos(wind.dir); },
    /**
     * Top-speed factor for a ship heading `h`: running before the wind is fastest, beating into it slowest; a beam reach is unchanged.
     * @param {number} h
     */
    sailing(h) {
      const along = Math.sin(h) * wind.x + Math.cos(h) * wind.z;
      return Math.max(0.5, 1 + along * (0.12 + 0.12 * wind.strength));
    },
    /** A shift: a new target 60-120° either way */
    veer() {
      const angle = random.range(Math.PI / 3, 2 * Math.PI / 3);
      wind.target = wrap(wind.dir + (random.chance(0.5) ? angle : -angle));
      wind.shiftIn = random.range(25, 40);
    },
    /** @param {number} dt */
    advance(dt) {
      wind.shiftIn -= dt;
      if (wind.shiftIn <= 0 && !wind.follow) wind.veer();
      const d = wrap(wind.target - wind.dir);
      wind.dir = wrap(wind.dir + Math.sign(d) * Math.min(Math.abs(d), TURN * dt));
    },
    save: () => ({ dir: wind.dir, target: wind.target, shiftIn: wind.shiftIn }),
    /** @param {any} d */
    load(d) {
      if (!Number.isFinite(d?.dir)) return;
      wind.dir = d.dir;
      wind.target = Number.isFinite(d.target) ? d.target : d.dir;
      wind.shiftIn = Number.isFinite(d.shiftIn) && d.shiftIn > 0 && d.shiftIn <= 40 ? d.shiftIn : 30;
    },
    describe() {
      const deg = Math.round(((wind.dir * 180) / Math.PI + 360) % 360);
      return { toward: deg, strength: +wind.strength.toFixed(2), turning: Math.abs(wrap(wind.target - wind.dir)) > 0.01 };
    },
  };
  return wind;
}
