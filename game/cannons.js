// @ts-check
// Cannons in the picture and sound: swarms draw every ball, hen and burning glob of the sim (sim/cannons.js) where it is, smoke and a bang at each launch, splinters,
// impacts and splashes where balls end, and each shore gun's barrel turned and recoiling as the sim aims it. It never moves a ball.
import { THREE } from 'threedog';
import { SHORE } from '../sim/cannons.js';
import { henGeometry } from '../picture/henModel.js';

/** @param {any} engine @param {{ sea: any, fx: any }} deps */
export function createCannons(engine, { sea, fx }) {
  const cannons = sea.cannons;
  const drawn = new Set();
  /** One swarm per kind of shot @param {string} name @param {any} geometry @param {any} material @param {(d: any, i: number, b: any, dt: number) => void} turn */
  function shots(name, geometry, material, turn) {
    const swarm = engine.swarm({ name, capacity: 256, geometry, material, fields: ['sid', 'yaw', 'roll'] });
    if (swarm.mesh) swarm.mesh.castShadow = true;
    swarm.onStep((d, i, dt) => {
      const b = cannons.balls.get(d.sid[i]);
      if (!b) { drawn.delete(d.sid[i]); return false; }
      d.x[i] = b.x; d.y[i] = b.y; d.z[i] = b.z;
      turn(d, i, b, dt);
      return true;
    });
    return swarm;
  }
  const swarms = {
    ball: shots('balls', new THREE.BoxGeometry(0.28, 0.28, 0.28), Object.assign(new THREE.MeshLambertMaterial({ color: 0x1a1a1e }), { name: 'cannonball' }),
      (d, i, _b, dt) => { d.yaw[i] += dt * 9; }),
    // burning pitch tumbles, trailing flames
    fire: shots('fireballs', new THREE.BoxGeometry(0.42, 0.42, 0.42), Object.assign(new THREE.MeshBasicMaterial({ color: 0xffc02e }), { name: 'fireball' }),
      (d, i, b, dt) => { d.yaw[i] += dt * 11; d.roll[i] += dt * 7; fx.flames(b.x, b.y, b.z, 1, 0.15); }),
    // a hen flies beak first, rocking from wing to wing
    hen: shots('hens', henGeometry({ flying: true }), Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true }), { name: 'hen' }),
      (d, i, b) => { d.yaw[i] = Math.atan2(b.vx, b.vz); d.roll[i] = Math.sin(b.life * 40 + b.id + b.y * 5) * 0.6; }),
  };
  /** A drawn shot for every one the sim has in the air */
  function sync() {
    for (const b of cannons.balls.list) {
      if (drawn.has(b.id)) continue;
      (swarms[b.shot] ?? swarms.ball).spawn({ x: b.x, y: b.y, z: b.z, sid: b.id, yaw: 0, roll: 0 });
      drawn.add(b.id);
    }
  }

  engine.events.on('ball:launch', ({ x, y, z, dx, dz, shore, shot }) => {
    engine.audio.playSfx(shot === 'fire' ? 'flame' : 'cannon', { at: [x, y, z] });
    fx.smoke(x, y, z, dx, dz, shore);
    if (shot === 'fire') fx.flames(x + dx * 0.5, y, z + dz * 0.5, 14, 0.4, dx * 9, dz * 9);
    if (shot === 'hen') { fx.feathers(x + dx, y, z + dz, 4); engine.audio.playSfx('cluck', { at: [x, y, z] }); }
  });
  engine.events.on('ball:skip', ({ x, y, z }) => {
    fx.splash(x, z, 0.5);
    fx.feathers(x, y, z, 3);
    engine.audio.playSfx('splash', { at: [x, y, z], volume: 0.5 });
  });
  engine.events.on('ball:end', ({ x, y, z, kind, shot }) => {
    if (shot === 'hen' && kind !== 'cleared') { fx.feathers(x, y, z, kind === 'hit' ? 14 : 6); engine.audio.playSfx('cluck', { at: [x, y, z] }); }
    if (shot === 'fire' && kind !== 'cleared') fx.flames(x, y, z, kind === 'hit' ? 18 : 7, 0.8);
    if (kind === 'hit' || kind === 'land') { fx.hit(x, y, z); engine.audio.playSfx('impact', { at: [x, y, z] }); }
    if (kind === 'splash') { fx.splash(x, z); engine.audio.playSfx('splash', { at: [x, y, z] }); }
  });

  // shore guns: the picture's barrels (picture/batteries.js), one per battery in the same order
  const guns = engine.picture.guns;
  function frame() {
    cannons.shore.forEach((b, i) => {
      const gun = guns[i];
      if (!gun) return;
      gun.rotation.set(-b.pitch, b.yaw - b.bearing, 0, 'YXZ');
      gun.position.z = -0.38 * Math.max(0, 1 - (SHORE.RELOAD - b.reload) / 0.4);
    });
  }
  engine.describe.add('batteries', () => cannons.shore.map((b, i) => ({ name: guns[i]?.name, x: b.x, z: b.z, reload: b.reload })));

  return { fixed: sync, frame };
}
