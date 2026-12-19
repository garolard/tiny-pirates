// @ts-check
// Wind: the one owner of the wind's direction. Strength is the weather's `wind` field (0.65 fog .. 2.4 storm).
// `dir` is a heading like ship.h: the wind blows toward (sin dir, cos dir). Ships and the picture share the same gradual turn.

const TURN = 8 * Math.PI / 180;   // eight degrees per second
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** @returns {import('threedog').ModuleDef} */
export function wind() {
  let e = /** @type {any} */ (null);
  let shiftIn = 30;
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

  function veer() {
    const angle = e.random.range(Math.PI / 3, 2 * Math.PI / 3);
    api.target = wrap(api.dir + (e.random.chance(0.5) ? angle : -angle));
    shiftIn = e.random.range(25, 40);
  }

  function advance(dt) {
    shiftIn -= dt;
    if (shiftIn <= 0) veer();
    const d = wrap(api.target - api.dir);
    api.dir = wrap(api.dir + Math.sign(d) * Math.min(Math.abs(d), TURN * dt));
  }

  return {
    name: 'wind', type: 'world', stage: 'environment', requires: ['weather'], skipKind: 'approx',
    install(engine, ctx) {
      e = engine;
      ctx.track(engine.events.on('weather:change', veer));
      engine.saves.define('wind', {
        version: 1,
        save: () => ({ dir: api.dir, target: api.target, shiftIn }),
        load(d) {
          if (!Number.isFinite(d?.dir)) return;
          api.dir = d.dir;
          api.target = Number.isFinite(d.target) ? d.target : d.dir;
          shiftIn = Number.isFinite(d.shiftIn) && d.shiftIn > 0 && d.shiftIn <= 40 ? d.shiftIn : 30;
        },
      });
      return api;
    },
    fixed: advance, skip: advance,
    describe() {
      const deg = Math.round(((api.dir * 180) / Math.PI + 360) % 360);
      return { toward: deg, strength: +api.strength.toFixed(2), turning: Math.abs(wrap(api.target - api.dir)) > 0.01 };
    },
  };
}
