// @ts-check
import { THREE } from 'threedog';

// Sheet lightning. The ambient flash fades before the rolling thunder reaches the ship.
export function createLightning(engine, ctx) {
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const ice = new THREE.Color(0xd0e6ff);
  let charge = 0, glow = 0;
  ctx.track(engine.events.on('state:replaced', () => { charge = glow = 0; }));
  ctx.track(engine.onFixed(dt => {
    glow = Math.max(0, glow - dt / 0.46);
    if (engine.weather.current.rain < 0.82) { charge = 0; return; }
    charge += dt;
    if (charge < 1.2 || engine.time.left('storm-thunder')) return;
    const t = engine.time.now('world');
    charge = -7 - 2.4 * Math.sin(t * 0.57);
    const distance = 0.5 + 0.5 * Math.sin(t * 1.31);
    glow = 1 - distance * 0.22;
    engine.time.after(0.7 + distance * 1.3, 'storm:thunder', {
      name: 'storm-thunder', channel: 'world', data: { distance },
    });
  }));
  return (sun, hemi, fog) => {
    if (!glow || reduced?.matches) return;
    const flash = glow ** 2;
    sun.intensity += 2.8 * flash;
    hemi.intensity += 1.35 * flash;
    sun.color.lerp(ice, flash);
    fog.color.lerp(ice, flash * 0.42);
  };
}
