// @ts-check
import { THREE } from 'threedog';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { positionLocal, smoothstep } from 'three/tsl';
import { QUAY_LAMPS } from './harbor.js';
import { LIGHTHOUSE } from '../game/coast.js';

export function createBeacon(engine, ctx) {
  const { x, z } = LIGHTHOUSE;
  const pool = engine.gfx.lightPool;
  const target = new THREE.Vector3();
  ctx.track(pool.add([x, 12, z], { name: 'lighthouse', type: 'spot', target, angle: 0.145,
    penumbra: 0.84, color: 0xffe6a3, intensity: 2700, distance: 52, dusk: true }));
  for (const lamp of QUAY_LAMPS) {
    ctx.track(pool.add([lamp.x, 4.8, lamp.z], { name: 'quay-' + lamp.x, color: 0xff8929, intensity: 19, distance: 8, dusk: true }));
  }

  // A small amount of scattered light makes the sweep visible above the water.
  const geo = new THREE.ConeGeometry(5.5, 40, 12, 1, true).translate(0, -20, 0).rotateX(-Math.PI / 2);
  const mat = new MeshBasicNodeMaterial({ color: 0xffdc83, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  mat.name = 'beacon-haze';
  mat.opacityNode = smoothstep(0, 40, positionLocal.z).oneMinus().mul(engine.gfx.uniforms.uNight).mul(0.21);
  const beam = new THREE.Mesh(geo, mat);
  beam.name = 'beacon-beam';
  beam.position.set(x, 12, z);
  engine.scene.add(beam);
  ctx.track(engine.onFrame(() => {
    const angle = engine.time.now('world') * 0.53 - 1.65;
    target.set(x + 32 * Math.sin(angle), 0, z + 32 * Math.cos(angle));
    beam.lookAt(target);
    beam.visible = engine.gfx.uniforms.uNight.value > 0;
  }));
  ctx.track({ remove() { beam.removeFromParent(); geo.dispose(); mat.dispose(); } });
}
