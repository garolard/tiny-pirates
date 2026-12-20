// @ts-check
// pirates picture: a pixel-art sea. Rendered at low resolution (createEngine pixelSize) under an orthographic tilted camera, so voxel ships and
// the wave-lit sea read as "pseudo-3D" pixel art. Parts: palette.js (colors), sea.js (the water), rain.js, wind.js (trails over the sea), shipModel.js + voxel.js (models), this file (lights, post).
import { THREE } from 'threedog';
import { createLightning } from './lightning.js';
import { createBeacon } from './beacon.js';
import { daylight } from './daylight.js';
import { createTitleScene } from './title.js';
import { createBatteries } from './batteries.js';
import { createIslands } from './islands.js';
import { createSea } from './sea.js';
import { createWindTrails } from './wind.js';
import { voxelMaterial } from './shipModel.js';
import { createPorts } from './ports.js';
import { LIGHT, SEA, POSTERIZE } from './palette.js';

const SHADOW_BOX = 40, SHADOW_SNAP = 0.5;

/** @returns {import('threedog').ModuleDef} */
export function createPicture() {
  return {
    name: 'picture', type: 'picture', provides: ['picture', 'tone', 'sun', 'background'],
    /** @param {any} engine @param {any} ctx */
    install(engine, ctx) {
      ctx.borrow(engine.renderer, { toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.0 });
      if (engine.gfx.lights?.sun) ctx.borrow(engine.gfx.lights.sun, { visible: false });

      const sunDir = new THREE.Vector3(...LIGHT.sunDir).normalize();
      const sun = new THREE.DirectionalLight(LIGHT.sun, LIGHT.sunStrength);
      sun.name = 'sun';
      sun.castShadow = true;
      const fit = () => engine.gfx.shadows.setMapSize(sun, engine.gfx.shadows.mapSizeForLevel());
      fit(); ctx.track(engine.gfx.quality.watchRunning('gfx.shadows', fit));
      Object.assign(sun.shadow.camera, { left: -SHADOW_BOX, right: SHADOW_BOX, bottom: -SHADOW_BOX, top: SHADOW_BOX, near: 1, far: 200 });
      sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 1;   // hard pixel shadows
      const hemi = new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.hemiStrength);
      hemi.name = 'skyfill';
      engine.scene.add(sun, sun.target, hemi);
      ctx.track({ remove() { engine.scene.remove(sun, sun.target, hemi); sun.dispose(); hemi.dispose(); } });
      ctx.borrow(engine.scene, { background: new THREE.Color(SEA.background), fog: new THREE.Fog(0xbcd8e4, 60, 1000) });

      // pixel art: no AO or bloom smearing across hard pixels; a light posterize bands the gradients into flat steps
      if (engine.gfx.post?.add && POSTERIZE > 0) {
        ctx.track(engine.gfx.post.add({
          name: 'posterize', slot: 'ldr', params: { levels: POSTERIZE },
          node: (c, { tsl: T, p }) => T.vec4(T.floor(c.rgb.mul(p.levels).add(0.5)).div(p.levels), c.a),
        }));
      }

      ctx.borrow(engine.gfx.uniforms.uCloudShadow, { value: 0.32 });
      ctx.borrow(engine.gfx.uniforms.uCloudShadowScale, { value: 0.042 });
      const sea = createSea(engine, ctx);
      const voxel = voxelMaterial(engine);
      voxel.name = 'voxel';
      createIslands(engine, ctx, voxel);
      createBeacon(engine, ctx);
      createWindTrails(engine, ctx);
      const lightning = createLightning(engine, ctx);
      const guns = createBatteries(engine, ctx, voxel);
      createPorts(engine, ctx, voxel);
      createTitleScene(engine, ctx, voxel);
      ctx.track({ remove() { voxel.dispose(); } });

      ctx.track(engine.onRender(({ camera }) => {
        const light = daylight(engine, camera, sun, hemi, sunDir);
        lightning(sun, hemi, engine.scene.fog);
        const focus = engine.view?.focus ?? sun.target.position;
        sun.target.position.set(focus.x, 0, focus.z).divideScalar(SHADOW_SNAP).round().multiplyScalar(SHADOW_SNAP);
        sun.position.copy(sunDir).multiplyScalar(100).add(sun.target.position);
        sea.update(camera, sunDir, light);
      }));
      return { guns, lights: { sun, hemi }, materials: { voxel, sea: sea.mesh.material }, sea };
    },
  };
}
