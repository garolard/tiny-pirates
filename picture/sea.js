// @ts-check
// The sea: one subdivided plane that follows the view, lifted by the same wave sum the ships float on (game/waves.js), shaded in TSL:
// deep blue to turquoise shallows over sand in banded zones, reef blobs, moving caustic lines, crest foam and sun glints.
import { THREE } from 'threedog';
import { MeshLambertNodeMaterial } from 'three/webgpu';
import {
  uniform, float, vec2, vec3, positionLocal, positionWorld, sin, cos, mix, smoothstep, normalize, dot, floor, step, clamp, reflect,
  transformNormalToView, mx_noise_float, mx_fractal_noise_float, mx_worley_noise_vec2, mx_cell_noise_float,
} from 'three/tsl';
import { WAVES, WAVE_MAX, seaState } from '../game/waves.js';
import { SEA, LIGHT } from './palette.js';

const SIZE = 280, SEG = 280, CELL = SIZE / SEG;   // meters; one quad per meter (the snap step that keeps vertices still under the moving plane)

/** The wave sum as TSL nodes, term for term the same as waveSample() in game/waves.js */
function waveNodes(p, t, s) {
  let h = float(0), gx = float(0), gz = float(0);
  for (const w of WAVES) {
    const ph = p.x.mul(w.k * w.dx).add(p.y.mul(w.k * w.dz)).sub(t.mul(w.w)).add(w.p);
    h = h.add(sin(ph).mul(w.a));
    const c = cos(ph).mul(w.a * w.k);
    gx = gx.add(c.mul(w.dx)); gz = gz.add(c.mul(w.dz));
  }
  return { h: h.mul(s), gx: gx.mul(s), gz: gz.mul(s) };
}

const col = hex => vec3(...new THREE.Color().setHex(hex, THREE.SRGBColorSpace).toArray());

/** @param {any} engine @param {any} ctx */
export function createSea(engine, ctx) {
  const uT = uniform(0), uSea = uniform(1), uOffset = uniform(new THREE.Vector2());
  const uView = uniform(new THREE.Vector3(0, -1, 0)), uSun = uniform(new THREE.Vector3(...LIGHT.sunDir).normalize());

  const mat = new MeshLambertNodeMaterial();
  mat.name = 'sea';

  // vertices: lifted by the waves (world xz = local xz + the plane's offset)
  const wp = positionLocal.xz.add(uOffset);
  mat.positionNode = vec3(positionLocal.x, positionLocal.y.add(waveNodes(wp, uT, uSea).h), positionLocal.z);

  // pixels: the same waves again for an exact normal, plus small ripples that only shade
  const p = positionWorld.xz;
  const W = waveNodes(p, uT, uSea);
  const crest = W.h.div(uSea.mul(WAVE_MAX));
  // Steepen the optical normal near the lip, leaving the buoyancy surface intact.
  const steep = float(1.25).add(smoothstep(-0.2, 0.8, crest).mul(0.65));
  const r1 = cos(p.x.mul(1.7).add(p.y.mul(0.9)).sub(uT.mul(2.3))).mul(0.033);
  const r2 = cos(p.x.mul(-0.6).add(p.y.mul(2.1)).sub(uT.mul(2.9))).mul(0.027);
  const n = normalize(vec3(W.gx.mul(steep).add(r1.mul(1.7)).add(r2.mul(-0.6)).negate(), 1, W.gz.mul(steep).add(r1.mul(0.9)).add(r2.mul(2.1)).negate()));
  mat.normalNode = transformNormalToView(n);

  // Bend the view of the bottom as each wave passes.
  const bed = p.add(n.xz.mul(2.4));
  // depth zones: a slow fractal field decides deep, mid, shallow, sand; banded into steps like painted pixel art
  const field = mx_fractal_noise_float(vec3(bed.mul(0.0095), 0.0), 3, 2.0, 0.5);
  const shallowRaw = smoothstep(0.1, 0.5, field);
  const shallow = floor(shallowRaw.mul(5).add(mx_cell_noise_float(vec3(floor(bed.mul(1.5)), 0)).mul(0.35))).div(5);   // dithered band edges
  let base = mix(col(SEA.deep), col(SEA.mid), smoothstep(-0.35, -0.02, field));
  base = mix(base, col(SEA.shallow), clamp(shallow.mul(1.6), 0, 1));
  base = mix(base, col(SEA.sand), clamp(shallow.sub(0.6).mul(2.5), 0, 1));
  // reef and weed blobs on the sand
  const reefN = mx_noise_float(vec3(bed.mul(0.3), 3.7));
  const reef = step(0.38, reefN).mul(step(0.55, shallowRaw));
  base = mix(base, col(SEA.reef), reef.mul(0.6));
  base = mix(base, col(SEA.coral), step(0.3, mx_noise_float(vec3(bed.mul(0.5), 9.1))).mul(reef).mul(step(0.75, shallowRaw)).mul(0.5));
  // Dark lee faces, transmitted light through the thin upper ridge.
  const lee = smoothstep(-0.04, 0.29, W.gx.mul(uSun.x).add(W.gz.mul(uSun.z)));
  base = mix(base, col(0x102957), smoothstep(0, 0.85, crest.negate()).mul(0.55));
  base = base.mul(lee.mul(0.57).oneMinus());
  const rim = smoothstep(0.22, 0.85, crest).mul(lee.mul(0.65).oneMinus());
  base = mix(base, col(0x42e1cb), rim.mul(0.64));

  // caustics: thin lines of a moving cell pattern, strongest in the shallows
  const cA = mx_worley_noise_vec2(vec3(bed.mul(0.13).add(vec2(uT.mul(0.02), uT.mul(0.012))), uT.mul(0.12)));
  const cB = mx_worley_noise_vec2(vec3(bed.mul(0.19).sub(vec2(uT.mul(0.015), 0)), uT.mul(0.09).add(7)));
  const caustic = smoothstep(0, 0.03, cA.y.sub(cA.x)).oneMinus()
    .max(smoothstep(0, 0.025, cB.y.sub(cB.x)).oneMinus().mul(0.6))
    .mul(float(0.012).add(shallowRaw.mul(shallowRaw).mul(0.36)));

  // The travelling ridge crosses zero slope along the main swell direction.
  const grain = mx_noise_float(vec3(p.mul(1.4), uT.mul(0.6)));
  const slope = W.gz.sub(W.gx.mul(0.36)).add(grain.mul(0.05));
  const lip = smoothstep(0.004, 0.036, slope.abs()).oneMinus();
  const foam = lip.mul(smoothstep(0.43, 0.88, crest.add(grain.mul(0.21))));

  // Grazing faces reflect a bright strip of sky. Sun flecks follow the tilting facets.
  const reflected = reflect(uView, n);
  const horizon = smoothstep(0.06, 0.36, reflected.y).oneMinus();
  const sky = col(0x90dafa).mul(horizon.mul(0.32));
  const spec = dot(reflected, uSun).max(0);
  const glint = spec.pow(48).mul(0.24).add(spec.pow(320).mul(1.2));

  mat.colorNode = mix(base, col(SEA.foam), foam);
  mat.emissiveNode = sky.add(col(SEA.caustic).mul(caustic.mul(0.42)))
    .add(col(SEA.foam).mul(foam.mul(0.28).add(glint)));

  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'sea';
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;   // the waves move vertices past the flat box
  engine.scene.add(mesh);
  ctx.track({ remove() { engine.scene.remove(mesh); geo.dispose(); mat.dispose(); } });

  const fwd = new THREE.Vector3();
  return {
    mesh,
    /** Each drawn frame: follow the view in whole cells, advance the waves' clock, aim the glints @param {THREE.Camera} camera @param {THREE.Vector3} sunDir */
    update(camera, sunDir) {
      const f = engine.view?.focus;
      if (f) mesh.position.set(Math.round(f.x / CELL) * CELL, 0, Math.round(f.z / CELL) * CELL);
      uOffset.value.set(mesh.position.x, mesh.position.z);
      const t = engine.time.now('world');
      uT.value = t; uSea.value = seaState(t);
      camera.getWorldDirection(fwd); uView.value.copy(fwd);
      uSun.value.copy(sunDir);
    },
  };
}
