// @ts-check
// The whirlpool in the picture and the ears: hands the open pool (sim/whirlpool.js, the server's on the shared sea) to the sea shader, tears
// spray and foam off it, shakes the view and rumbles for captains near it. It never moves a ship.
import { THREE } from 'threedog';
import { seaClock } from './clock.js';
import { WHIRL, whirlStrength } from '../sim/whirlpool.js';

const SHAKE = 0.45;   // meters the view jolts at the worst of it

/** @param {any} engine @param {{ sea: any, fx: any }} deps */
export function createWhirlpoolView(engine, { sea, fx }) {
  const { whirl, ships } = sea;
  const strength = () => whirlStrength(whirl.current, seaClock.now(engine));
  /** How close this captain is to it, 0..1, times its strength */
  const nearness = () => {
    const sh = ships.player, pool = whirl.current;
    return sh && pool ? strength() * Math.max(0, Math.min(1, 2 - Math.hypot(sh.x - pool.x, sh.z - pool.z) / WHIRL.RADIUS)) : 0;
  };

  engine.audio.ambience.add({ sound: 'whirl', fade: 0.4, volume: () => 0.5 * nearness() });
  engine.describe.add('whirlpool', () => whirl.current
    ? { x: Math.round(whirl.current.x), z: Math.round(whirl.current.z), strength: +strength().toFixed(2),
      caught: ships.list.filter(s => whirl.grip(s, seaClock.now(engine)) > 0).map(s => s.id) }
    : null);

  const R = () => engine.random.next();
  /** How many times this step, for a rate that need not be whole @param {number} n */
  const times = n => Math.floor(n + R());

  /** One blob of water torn off at distance r from the eye, flying with the flow @param {number} r @param {boolean} flies */
  function tear(r, flies) {
    const { x, z } = /** @type {any} */ (whirl.current), a = R() * Math.PI * 2, v = WHIRL.SPIN * r * 0.7;
    (flies ? fx.spray : fx.foam)(x + Math.cos(a) * r, z + Math.sin(a) * r, -Math.sin(a) * v - Math.cos(a) * 1.5, Math.cos(a) * v - Math.sin(a) * 1.5);
  }

  let opened = -1;
  /** Foam down the funnel, spray off the lip and the throat @param {number} dt */
  function fixed(dt) {
    const k = strength();
    if (!k) return;
    if (opened !== whirl.current.t0) {
      opened = whirl.current.t0;
      if (nearness() > 0) engine.audio.playSfx('thunder', { bus: 'ambience', params: { distance: 0.1 } });
    }
    for (let n = times(k * dt * 150); n > 0; n--) tear(3 + R() * WHIRL.RADIUS * 0.85, false);
    for (let n = times(k * dt * 110); n > 0; n--) tear(WHIRL.RADIUS * (0.82 + R() * 0.16), true);
    for (let n = times(k * dt * 40); n > 0; n--) tear(1 + R() * 5, true);
  }

  // The view jolts: an offset on the drawn frame only. Off for reduced motion. The exact pose is copied back afterwards: the engine compares it
  // bit for bit, and one that differs by a rounding error (adding and subtracting the offset) makes it give up the camera for good.
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const pose = new THREE.Vector3();
  engine.onRender(({ camera }) => {
    pose.copy(camera.position);
    const k = reduced?.matches || !engine.input.enabled ? 0 : nearness() * SHAKE, t = engine.time.now('world');
    camera.position.x += k * (Math.sin(t * 37) * 0.6 + Math.sin(t * 61) * 0.4);
    camera.position.y += k * (Math.sin(t * 43) * 0.6 + Math.sin(t * 71) * 0.4);
    camera.updateMatrixWorld();
  });
  engine.onRender(({ camera }) => {
    camera.position.copy(pose);
    camera.updateMatrixWorld();
  }, { when: 'after' });

  /** Each drawn frame: the pool the water shows */
  function frame() {
    const pool = whirl.current;
    engine.picture.sea.whirl.set(pool?.x ?? 0, pool?.z ?? 0, WHIRL.RADIUS, strength());
  }

  return { fixed, frame };
}
