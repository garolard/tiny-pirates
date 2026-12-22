// @ts-check
// The wind inside the engine: engine.wind is sim/wind.js (direction, shifts, sailing factor), fed by the weather's strength. On the shared sea it
// follows the server's wind (game/net.js sets `follow` and loads each env message); nothing of it is saved here. Ships, the picture
// (picture/wind.js) and the HUD read it.
import { createWind } from '../sim/wind.js';

/** @returns {import('threedog').ModuleDef} */
export function wind() {
  let api = /** @type {ReturnType<typeof createWind> | null} */ (null);
  return {
    name: 'wind', type: 'world', stage: 'environment', requires: ['weather'], skipKind: 'approx',
    install(engine, ctx) {
      api = createWind({ random: engine.random, strength: () => engine.weather.current.wind ?? 1 });
      ctx.track(engine.events.on('weather:change', () => { if (!api.follow) api.veer(); }));
      return api;
    },
    fixed: dt => api.advance(dt), skip: dt => api.advance(dt),
    describe: () => api.describe(),
  };
}
