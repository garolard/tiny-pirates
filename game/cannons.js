// @ts-check
// Cannons in the picture and sound: a swarm draws every ball of the sim (sim/cannons.js) where it is, smoke and a bang at each launch, splinters,
// impacts and splashes where balls end, and each shore gun's barrel turned and recoiling as the sim aims it. It never moves a ball.
import { THREE } from 'threedog';
import { SHORE } from '../sim/cannons.js';

/** @param {any} engine @param {{ sea: any, fx: any }} deps */
export function createCannons(engine, { sea, fx }) {
  const cannons = sea.cannons;
  const swarm = engine.swarm({
    name: 'balls', capacity: 256, geometry: new THREE.BoxGeometry(0.28, 0.28, 0.28),
    material: Object.assign(new THREE.MeshLambertMaterial({ color: 0x1a1a1e }), { name: 'cannonball' }),
    fields: ['sid', 'yaw'],
  });
  if (swarm.mesh) swarm.mesh.castShadow = true;
  const drawn = new Set();
  swarm.onStep((d, i, dt) => {
    const b = cannons.balls.get(d.sid[i]);
    if (!b) { drawn.delete(d.sid[i]); return false; }
    d.x[i] = b.x; d.y[i] = b.y; d.z[i] = b.z;
    d.yaw[i] += dt * 9;
    return true;
  });
  /** A drawn ball for every ball the sim has in the air */
  function sync() {
    for (const b of cannons.balls.list) if (!drawn.has(b.id)) { swarm.spawn({ x: b.x, y: b.y, z: b.z, sid: b.id, yaw: 0 }); drawn.add(b.id); }
  }

  engine.events.on('ball:launch', ({ x, y, z, dx, dz, shore }) => {
    engine.audio.playSfx('cannon', { at: [x, y, z] });
    fx.smoke(x, y, z, dx, dz, shore);
  });
  engine.events.on('ball:end', ({ x, y, z, kind }) => {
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
