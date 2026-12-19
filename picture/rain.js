// @ts-check
import { LineBasicNodeMaterial } from 'three/webgpu';
import {
  Fn, If, color, float, floor, fract, length, mix, mod, mx_cell_noise_float, positionWorld,
  smoothstep, varying, vec2, vec3, vec4, vertexIndex,
} from 'three/tsl';
import { windDir } from './wind.js';

// One line per patch of sea. The margin around the 280 m sea covers the wind drift and camera tilt.
const SIDE = 80, CELL = 4.25;
export const rain = { count: SIDE * SIDE, density: () => 1, color: 0x9cc8e7, opacity: 0.2, length: 0.7 };

// Both the airborne streak and the ripple use this impact point and clock.
function drop(cell, time, amount) {
  const phase = mx_cell_noise_float(vec3(cell, 0));
  const tick = time.mul(phase.mul(0.33).add(0.62)).add(fract(phase.mul(37)));
  const seed = mx_cell_noise_float(vec3(cell, floor(tick).add(1)));
  const centre = fract(vec2(seed.mul(17), seed.mul(43))).mul(0.7).add(0.15);
  const strength = smoothstep(0, 0.25, amount.sub(seed.mul(0.75)));
  return { centre, age: fract(tick).sub(0.78), strength, seed };
}

export function createRain(engine, ctx, offset, time, waveHeight) {
  const system = engine.gfx.weather.systems.get('rain');
  const { uRain, uWind } = engine.gfx.uniforms;
  const mat = new LineBasicNodeMaterial({ transparent: true, depthWrite: false });
  mat.name = 'sea-rain';

  // Moving the camera only recycles cells outside the view. Each drop keeps its world trajectory.
  const id = floor(float(vertexIndex).mul(0.5));
  const cell = vec2(mod(id, SIDE), floor(id.div(SIDE))).sub(SIDE / 2).add(floor(offset.div(CELL)));
  const { centre, age, strength, seed } = drop(cell, time, uRain);
  const hit = cell.add(centre).mul(CELL);
  const tail = mod(float(vertexIndex), 2);
  const height = age.mul(-20).add(tail.mul(rain.length).mul(seed.mul(0.6).add(0.7)));
  // Streaks lean back against the wind: drops fall downwind (game/wind.js).
  const lean = windDir.mul(seed.mul(0.09).add(0.12)).negate().add(vec2(windDir.y, windDir.x.negate()).mul(seed.sub(0.5).mul(0.09))).mul(uWind);
  const xz = hit.add(lean.mul(height));
  mat.positionNode = vec3(xz.x, waveHeight(hit).add(height), xz.y);
  const fade = smoothstep(-0.78, -0.63, age).mul(smoothstep(-0.04, 0, age).oneMinus());
  const alpha = strength.mul(fade).mul(mix(1, 0.25, tail)).mul(rain.opacity);
  mat.colorNode = vec4(color(rain.color), varying(alpha));
  system.material = mat;
  ctx.track({ remove() { system.material = null; mat.dispose(); } });

  return Fn(() => {
    const rings = float(0).toVar();
    If(uRain.greaterThan(0.02), () => {
      const uv = positionWorld.xz.div(CELL);
      const splash = drop(floor(uv), time, uRain);
      const radius = splash.age.mul(0.54);
      const d = length(fract(uv).sub(splash.centre)).sub(radius).abs();
      const life = smoothstep(0, 0.025, splash.age).mul(smoothstep(0.03, 0.22, splash.age).oneMinus());
      rings.assign(smoothstep(0.006, 0.036, d).oneMinus().mul(life).mul(splash.strength));
    });
    return rings;
  })();
}
