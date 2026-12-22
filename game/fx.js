// @ts-check
// Voxel effects: foam that rides the waves (wakes, sinking bubbles) and flying cubes (splashes, cannon smoke, muzzle flashes, wood splinters, hen feathers, flames).
// Only the eyes read these; they live in three swarms (flames are unlit, so they burn as bright at night) because a swarm is a cheap instanced pool that steps on the fixed clock and stops while paused.
// hint-off(particles): voxel cubes, not sprites, are the look (DESIGN.md "Picture and controls")
import { THREE } from 'threedog';
import { waveHeight } from '../sim/waves.js';
import { seaClock } from './clock.js';

const KIND = { splash: 0, smoke: 1, splinter: 2, flash: 3, feather: 4 };

/** @param {any} engine @param {{ lift?: (x: number, z: number, t: number) => number }} [o] lift: what else shapes the water (a whirlpool) */
export function createFx(engine, { lift = () => 0 } = {}) {
  const level = (x, z) => { const t = seaClock.now(engine); return waveHeight(engine.weather, x, z, t) + lift(x, z, t); };
  const foamGeo = new THREE.BoxGeometry(1, 0.25, 1), cubeGeo = new THREE.BoxGeometry(1, 1, 1);
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cubeMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  foamMat.name = 'foam'; cubeMat.name = 'fx-cubes';

  const foam = engine.swarm({ name: 'foam', capacity: 2400, geometry: foamGeo, material: foamMat, fields: ['vx', 'vz', 'life', 'max', 'size', 'scale', 'yaw'], color: true });
  const cubes = engine.swarm({ name: 'fx', capacity: 1200, geometry: cubeGeo, material: cubeMat, fields: ['vx', 'vy', 'vz', 'life', 'max', 'size', 'kind', 'spin', 'scale', 'yaw', 'roll'], color: true });
  if (cubes.mesh) cubes.mesh.castShadow = true;

  foam.onStep((d, i, dt) => {
    d.x[i] += d.vx[i] * dt; d.z[i] += d.vz[i] * dt;
    const k = Math.max(0, 1 - 0.74 * dt); d.vx[i] *= k; d.vz[i] *= k;
    d.y[i] = level(d.x[i], d.z[i]) + 0.02;
    const left = (d.life[i] -= dt) / d.max[i];
    d.scale[i] = d.size[i] * Math.min(1, left * 1.4);
    return left > 0;
  });

  cubes.onStep((d, i, dt) => {
    const kind = d.kind[i];
    const left = (d.life[i] -= dt) / d.max[i];
    if (kind === KIND.smoke) {
      const k = Math.max(0, 1 - 1.8 * dt); d.vx[i] *= k; d.vz[i] *= k; d.vy[i] = d.vy[i] * k + 0.9 * dt;
      d.scale[i] = d.size[i] * (0.36 * left + Math.sin(Math.PI * (1 - left)) * 0.94);
    } else if (kind === KIND.feather) {
      // it stops in the air, then rocks slowly down
      const k = Math.max(0, 1 - 3 * dt); d.vx[i] *= k; d.vz[i] *= k; d.vy[i] = d.vy[i] * k - 2.4 * dt;
      d.scale[i] = d.size[i] * Math.min(1, left * 3);
    } else if (kind === KIND.flash) {
      d.scale[i] = d.size[i] * left;
    } else {
      d.vy[i] -= 9.8 * dt;
      d.scale[i] = d.size[i] * Math.min(1, left * 3);
    }
    d.x[i] += d.vx[i] * dt; d.y[i] += d.vy[i] * dt; d.z[i] += d.vz[i] * dt;
    d.yaw[i] += d.spin[i] * dt; d.roll[i] += d.spin[i] * 0.7 * dt;
    if (kind === KIND.splash || kind === KIND.splinter) {
      const w = level(d.x[i], d.z[i]);
      if (d.vy[i] < 0 && d.y[i] < w) {
        if (kind === KIND.splinter) { foamAt(d.x[i], d.z[i], 0, 0, 0.3, 0x8a5428, 6); }
        return false;
      }
    }
    return left > 0;
  });

  const fireMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  fireMat.name = 'fx-flames';
  const fire = engine.swarm({ name: 'flames', capacity: 900, geometry: cubeGeo, material: fireMat, fields: ['vx', 'vy', 'vz', 'life', 'max', 'size', 'spin', 'scale', 'yaw', 'roll'], color: true });
  fire.onStep((d, i, dt) => {
    // it slows in the air, then licks upward, shrinking
    const left = (d.life[i] -= dt) / d.max[i], k = Math.max(0, 1 - 4 * dt);
    d.vx[i] *= k; d.vz[i] *= k; d.vy[i] = d.vy[i] * k + 9 * dt;
    d.scale[i] = d.size[i] * Math.min(1, left * 1.6);
    d.x[i] += d.vx[i] * dt; d.y[i] += d.vy[i] * dt; d.z[i] += d.vz[i] * dt;
    d.yaw[i] += d.spin[i] * dt; d.roll[i] += d.spin[i] * 0.7 * dt;
    return left > 0;
  });

  // Keep the flash in world time so a paused salvo stays lit until play resumes.
  const flashes = new Set();
  const reflection = engine.picture.sea.flash;
  const hot = new THREE.Color(0xffcb72), ember = new THREE.Color(0xff4915);
  const color = new THREE.Color();
  const FLAMES = [0xffd23c, 0xff9a1c, 0xff5a0c, 0xd92a08];
  engine.onFixed(dt => {
    reflection.w = 0;
    for (const f of flashes) {
      f.life -= dt;
      if (f.life <= 0) {
        f.source.remove();
        flashes.delete(f);
      } else {
        const heat = Math.min(1, f.life / 0.21);
        if (f.shore) reflection.w = heat ** 3;
        f.source.set({ intensity: f.peak * heat ** 3, color: color.lerpColors(ember, hot, heat ** 4) });
      }
    }
  });

  const R = () => engine.random.next();
  /** @param {number} x @param {number} z @param {number} vx @param {number} vz @param {number} [size] @param {number} [color] @param {number} [life] */
  function foamAt(x, z, vx, vz, size = 0.3 + R() * 0.2, color = 0xf0fbff, life = 2.2 + R() * 1.6) {
    foam.spawn({ x, y: level(x, z), z, vx, vz, life, max: life, size, scale: size, yaw: R() * 0.3, color });
  }

  return {
    /** wake and bubbles: foam that rides the surface */
    foam(x, z, vx, vz) {
      const size = 0.22 + R() * 0.32;
      foamAt(x, z, vx, vz, size, size < 0.34 ? 0xe9fffa : size < 0.45 ? 0x94edea : 0x4abed6);
    },
    /** water torn off the surface and thrown along (vx, vz) @param {number} x @param {number} z @param {number} vx @param {number} vz */
    spray(x, z, vx, vz) {
      const life = 0.8 + R() * 0.7;
      cubes.spawn({ x, y: level(x, z) + 0.2, z, vx, vz, vy: 2.5 + R() * 5, life, max: life, size: 0.14 + R() * 0.26, kind: KIND.splash,
        spin: (R() - 0.5) * 8, color: R() < 0.6 ? 0xf4ffff : 0x8fdcee });
    },
    /** a ball hits the water @param {number} x @param {number} z @param {number} [big] */
    splash(x, z, big = 1) {
      const y = level(x, z);
      for (let i = 0; i < 14 * big; i++) {
        const a = R() * Math.PI * 2, r = R() * 2.3;
        const life = 0.9 + R() * 0.6;
        cubes.spawn({ x: x + Math.cos(a) * 0.3, y, z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * r, vz: Math.sin(a) * r, vy: (7 - r * 2 + R() * 2) * big,
          life, max: life, size: 0.15 + R() * 0.24, kind: KIND.splash, spin: (R() - 0.5) * 6, color: R() < 0.5 ? 0xeefcff : 0x9fe2f0 });
      }
      for (let i = 0; i < 10 * big; i++) {
        const a = (i + R() * 0.35) * Math.PI / (5 * big), r = 0.22 + R() * 0.18;
        foamAt(x + Math.cos(a) * r, z + Math.sin(a) * r, Math.cos(a) * 2.4, Math.sin(a) * 2.4);
      }
    },
    /** cannon smoke at a gun port, pushed outward @param {number} x @param {number} y @param {number} z @param {number} dx @param {number} dz @param {boolean} shore */
    smoke(x, y, z, dx, dz, shore) {
      const peak = shore ? 210 : 78;
      const origin = [x + dx * 0.55, y, z + dz * 0.55];
      const source = engine.gfx.lightPool.add(origin,
        { name: 'cannon-flash', color: hot, intensity: peak, distance: 11 });
      if (shore) reflection.set(...origin, 1);
      flashes.add({ source, peak, shore, life: 0.24 });
      const size = shore ? 1.55 : 1;
      for (let i = 0; i < 6; i++) {
        const life = 1.2 + R() * 1.1, sp = (2 + R() * 4) * size;
        cubes.spawn({ x, y, z, vx: dx * sp + (R() - 0.5), vy: 0.3 + R() * 0.6, vz: dz * sp + (R() - 0.5), life, max: life, size: size * (0.38 + R() * 0.44),
          kind: KIND.smoke, spin: (R() - 0.5) * 2, color: R() < 0.5 ? 0xe9e6df : 0xc9c5bc });
      }
      const life = 0.21;
      for (let i = -2; i <= 2; i++) {
        cubes.spawn({ x, y, z, vx: dx * 8 - dz * i * 2, vy: 1 + Math.abs(i), vz: dz * 8 + dx * i * 2,
          life, max: life, size: 0.32 * size, kind: KIND.flash, r: 4, g: 0.6, b: 0.04 });
      }
      // Linear colors above white keep the powder jet luminous under the barrel's shadow.
      cubes.spawn({ x: x + dx * 0.5, y, z: z + dz * 0.5, vx: dx * 3, vz: dz * 3,
        life, max: life, size, kind: KIND.flash, spin: 4, r: 7, g: 2, b: 0.15 });
      cubes.spawn({ x: x + dx * size, y, z: z + dz * size, vx: dx * 6, vz: dz * 6,
        life, max: life, size: size * 0.73, kind: KIND.flash, spin: -6, r: 10, g: 6, b: 2 });
    },
    /** a ball hits a hull: splinters and a puff of dark smoke @param {number} x @param {number} y @param {number} z */
    hit(x, y, z) {
      for (let i = 0; i < 12; i++) {
        const a = R() * Math.PI * 2, r = 2 + R() * 4, life = 1.2 + R() * 0.8;
        cubes.spawn({ x, y, z, vx: Math.cos(a) * r, vz: Math.sin(a) * r, vy: 3 + R() * 4, life, max: life, size: 0.12 + R() * 0.14,
          kind: KIND.splinter, spin: (R() - 0.5) * 14, color: R() < 0.6 ? 0x8a5428 : 0xd9a23a });
      }
      for (let i = 0; i < 4; i++) {
        const life = 1.8 + R();
        cubes.spawn({ x, y: y + 0.3, z, vx: (R() - 0.5) * 1.5, vy: 0.6, vz: (R() - 0.5) * 1.5, life, max: life, size: 0.6 + R() * 0.4, kind: KIND.smoke, spin: 1, color: 0x55504a });
      }
      const life = 0.15;
      cubes.spawn({ x, y, z, life, max: life, size: 0.8, kind: KIND.flash, color: 0xffb030 });
    },
    /** hen feathers in a puff, drifting down @param {number} x @param {number} y @param {number} z @param {number} n */
    feathers(x, y, z, n) {
      for (let i = 0; i < n; i++) {
        const a = R() * Math.PI * 2, r = 1.5 + R() * 4, life = 1.4 + R() * 1.4;
        cubes.spawn({ x, y: y + 0.3, z, vx: Math.cos(a) * r, vz: Math.sin(a) * r, vy: 3 + R() * 4, life, max: life, size: 0.14 + R() * 0.12,
          kind: KIND.feather, spin: (R() - 0.5) * 8, color: R() < 0.7 ? 0xfffaf0 : 0xd9b07a });
      }
    },
    /**
     * n flames within `spread` meters of a point, blown along (vx, vz) if given
     * @param {number} x @param {number} y @param {number} z @param {number} n @param {number} [spread] @param {number} [vx] @param {number} [vz]
     */
    flames(x, y, z, n, spread = 0.3, vx = 0, vz = 0) {
      const off = () => (R() - 0.5) * 2 * spread;
      for (let i = 0; i < n; i++) {
        const life = 0.35 + R() * 0.45, push = 0.3 + R() * 0.9;
        fire.spawn({ x: x + off(), y: y + off() * 0.5, z: z + off(), vx: vx * push + off() * 2, vy: 0.4 + R(), vz: vz * push + off() * 2,
          life, max: life, size: 0.2 + R() * 0.3, spin: (R() - 0.5) * 8, color: FLAMES[Math.floor(R() * FLAMES.length)] });
      }
    },
    /** a puff of the dark smoke of a burning deck @param {number} x @param {number} y @param {number} z */
    soot(x, y, z) {
      const life = 1.4 + R() * 1.2;
      cubes.spawn({ x, y, z, vx: (R() - 0.5) * 0.8, vy: 1.4 + R(), vz: (R() - 0.5) * 0.8, life, max: life, size: 0.45 + R() * 0.45, kind: KIND.smoke, spin: 1, color: R() < 0.5 ? 0x3b3634 : 0x55504a });
    },
    clear() {
      for (const f of flashes) f.source.remove();
      flashes.clear();
      reflection.w = 0;
      foam.each((d, i) => { foam.free(d.id[i]); });
      cubes.each((d, i) => { cubes.free(d.id[i]); });
      fire.each((d, i) => { fire.free(d.id[i]); });
    },
  };
}
