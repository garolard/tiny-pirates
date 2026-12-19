// @ts-check
// Wind: the one owner of the wind's direction. Strength is the weather's `wind` field (0.65 fog .. 2.4 storm).
// `dir` is a heading like ship.h: the wind blows toward (sin dir, cos dir). Each new weather front veers it up to ~70°,
// and it turns there over about half a minute. Ships read `sailing()` for their top speed; the picture reads `x`, `z` and `strength`.

const VEER = 1.2, TURN = 0.045;   // largest veer per front (rad); turn rate (rad/s)
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** @returns {import('threedog').ModuleDef} */
export function wind() {
  let e = /** @type {any} */ (null);
  const api = {
    dir: 0.7, target: 0.7,
    get strength() { return e?.weather.current.wind ?? 1; },
    get x() { return Math.sin(api.dir); },
    get z() { return Math.cos(api.dir); },
    /**
     * Top-speed factor for a ship heading `h`: running before the wind is fastest, beating into it slowest; a beam reach is unchanged.
     * @param {number} h
     */
    sailing(h) {
      const along = Math.sin(h) * api.x + Math.cos(h) * api.z;
      return Math.max(0.5, 1 + along * (0.12 + 0.12 * api.strength));
    },
  };
  return {
    name: 'wind', type: 'world', stage: 'environment', requires: ['weather'], skipKind: 'approx',
    install(engine, ctx) {
      e = engine;
      ctx.track(engine.events.on('weather:change', () => {
        api.target = wrap(api.dir + (engine.random.next() * 2 - 1) * VEER);
      }));
      engine.saves.define('wind', {
        version: 1,
        save: () => ({ dir: api.dir, target: api.target }),
        load: d => { if (typeof d?.dir === 'number') { api.dir = d.dir; api.target = d.target ?? d.dir; } },
      });
      return api;
    },
    fixed(dt) {
      const d = wrap(api.target - api.dir);
      api.dir = wrap(api.dir + Math.sign(d) * Math.min(Math.abs(d), TURN * dt));
    },
    skip() { api.dir = api.target; },
    describe() {
      const deg = Math.round(((api.dir * 180) / Math.PI + 360) % 360);
      return { toward: deg, strength: +api.strength.toFixed(2), turning: Math.abs(wrap(api.target - api.dir)) > 0.01 };
    },
  };
}
