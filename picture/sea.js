// @ts-check
// The sea: one subdivided plane that follows the view, lifted by the same wave sum the ships float on (sim/waves.js), shaded in TSL:
// deep blue to turquoise shallows over sand in banded zones, reef blobs, moving caustic lines, crest foam and sun glints.
import { THREE } from 'threedog';
import { MeshLambertNodeMaterial } from 'three/webgpu';
import {
  uniform, texture, atan, length, float, vec2, vec3, positionLocal, positionWorld, sin, cos, mix, smoothstep, normalize, dot, floor, step, clamp, reflect,
  transformNormalToView, mx_noise_float, mx_fractal_noise_float, mx_cell_noise_float, varying,
} from 'three/tsl';
import { cloudShadow } from 'threedog/tsl';
import { createRain } from './rain.js';
import { titleTime } from './title.js';
import { ARENA, FIELD, coastField } from '../sim/coast.js';
import { WAVES, WAVE_RMS, seaState } from '../sim/waves.js';
import { WHIRL } from '../sim/whirlpool.js';
import { SEA, LIGHT } from './palette.js';
import { seaClock } from '../game/clock.js';

// One quad per metre, always centred on a whole metre so the same vertices survive a resize.
const plane = size => new THREE.PlaneGeometry(size, size, size, size).rotateX(-Math.PI / 2);

/** The wave sum as TSL nodes, term for term the same as waveSample() in sim/waves.js */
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

/** The whirlpool's shape as TSL nodes, term for term the same as whirlHeight() in sim/whirlpool.js. pool: eye x, z, radius, strength */
function whirlNode(p, t, pool) {
  const d = p.sub(pool.xy), far = length(d).div(pool.z);
  const funnel = far.oneMinus().max(0).pow(2).mul(WHIRL.DEPTH);
  const lip = smoothstep(0, 0.22, far.sub(0.9).abs()).oneMinus().mul(WHIRL.LIP);
  // atan is undefined at the very eye, where the ridges are flat anyway
  const ridge = sin(atan(d.y, d.x.add(0.0001)).sub(t.mul(WHIRL.CHURN)).mul(3).add(far.mul(WHIRL.TWIST))).mul(WHIRL.RIDGE)
    .mul(smoothstep(0.08, 0.35, far)).mul(smoothstep(0.65, 1, far).oneMinus());
  return lip.add(ridge).sub(funnel).mul(pool.w);
}

// The coast field as an 8-bit texture: NEAR m on land .. ENCODE - NEAR m out to sea, filtered between cells.
const NEAR = 16, ENCODE = 64;
function coastTexture(ctx) {
  const field = coastField(), n = (2 * FIELD.HALF) / FIELD.RES, bytes = new Uint8Array(n * n);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.round(Math.min(1, Math.max(0, (field[i] + NEAR) / ENCODE)) * 255);
  const tex = new THREE.DataTexture(bytes, n, n, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  ctx.track({ remove() { tex.dispose(); } });
  return tex;
}

// Caustic lines: the gap between the two nearest cell points (Worley F2 - F1) baked once into a tiling texture. Computed per pixel it was the
// sea's largest cost. One tile is CELLS noise cells wide; the stored 0..255 is a gap of 0..GAP cells.
const CELLS = 16, TEXELS = 512, GAP = 0.25;
function cellTexture(ctx) {
  let seed = 1;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const pts = Array.from({ length: CELLS * CELLS }, () => [rnd(), rnd()]);
  const bytes = new Uint8Array(TEXELS * TEXELS);
  for (let j = 0; j < TEXELS; j++) for (let i = 0; i < TEXELS; i++) {
    const x = ((i + 0.5) / TEXELS) * CELLS, y = ((j + 0.5) / TEXELS) * CELLS;
    let a = 9, b = 9;
    for (let cy = Math.floor(y) - 1; cy <= Math.floor(y) + 1; cy++) for (let cx = Math.floor(x) - 1; cx <= Math.floor(x) + 1; cx++) {
      const q = pts[((cy + CELLS) % CELLS) * CELLS + ((cx + CELLS) % CELLS)];
      const d = Math.hypot(cx + q[0] - x, cy + q[1] - y);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    bytes[j * TEXELS + i] = Math.round(Math.min(1, (b - a) / GAP) * 255);
  }
  const tex = new THREE.DataTexture(bytes, TEXELS, TEXELS, THREE.RedFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  ctx.track({ remove() { tex.dispose(); } });
  return tex;
}

const col = hex => vec3(...new THREE.Color().setHex(hex, THREE.SRGBColorSpace).toArray());

/** @param {any} engine @param {any} ctx */
export function createSea(engine, ctx) {
  const uT = uniform(0), uSea = uniform(1), uOffset = uniform(new THREE.Vector2());
  const uView = uniform(new THREE.Vector3(0, -1, 0)), uSun = uniform(new THREE.Vector3(...LIGHT.sunDir).normalize());

  const day = uniform(1), gold = uniform(0);
  const flash = uniform(new THREE.Vector4(0, 5, 0, 0));
  const mat = new MeshLambertNodeMaterial();
  mat.name = 'sea';

  // vertices: lifted by the waves (world xz = local xz + the plane's offset)
  const wp = positionLocal.xz.add(uOffset);
  const V = waveNodes(wp, uT, uSea);
  const uWhirl = uniform(new THREE.Vector4(0, 0, 1, 0));   // eye x, z, radius, strength (game/whirlpool.js)
  const sunk = whirlNode(wp, uT, uWhirl);
  mat.positionNode = vec3(positionLocal.x, positionLocal.y.add(V.h).add(sunk), positionLocal.z);

  // pixels: height, slope and the broad noises come interpolated from the vertices (one per metre), plus small ripples that only shade
  const p = positionWorld.xz;
  const wave = varying(vec3(V.h, V.gx, V.gz));
  const W = { h: wave.x, gx: wave.y, gz: wave.z };
  // Keep the foam line tied to typical swell height even when many waves overlap.
  const crest = W.h.div(uSea.mul(2.6 * WAVE_RMS));
  // Steepen the optical normal near the lip, leaving the buoyancy surface intact.
  const steep = float(1.25).add(smoothstep(-0.2, 0.8, crest).mul(0.65));
  const bend = varying(mx_noise_float(vec3(wp.mul(0.24), uT.mul(0.35))).mul(3));
  const r1 = cos(p.x.mul(1.7).add(p.y.mul(0.9)).sub(uT.mul(2.3)).add(bend)).mul(0.033);
  const r2 = cos(p.x.mul(-0.6).add(p.y.mul(2.1)).sub(uT.mul(2.9)).sub(bend)).mul(0.027);
  const n = normalize(vec3(W.gx.mul(steep).add(r1.mul(1.7)).add(r2.mul(-0.6)).negate(), 1, W.gz.mul(steep).add(r1.mul(0.9)).add(r2.mul(2.1)).negate()));
  // The whirlpool: the funnel's slope tilts the normals, and the water inside it is churned dark and white.
  const slopeAt = varying(vec2(whirlNode(wp.add(vec2(0.4, 0)), uT, uWhirl).sub(sunk), whirlNode(wp.add(vec2(0, 0.4)), uT, uWhirl).sub(sunk)).div(0.4));
  const depth = varying(sunk);
  const eye = p.sub(uWhirl.xy);
  const far = length(eye).div(uWhirl.z);
  const pool = smoothstep(0.65, 1.1, far).oneMinus().mul(uWhirl.w);
  mat.normalNode = transformNormalToView(normalize(n.sub(vec3(slopeAt.x, 0, slopeAt.y).mul(n.y))));

  // Bend the view of the bottom as each wave passes.
  const ripple = mx_noise_float(vec3(p.mul(vec2(0.85, 2.8)).sub(vec2(uT.mul(0.4), uT)), uT.mul(0.35)));
  const bed = p.add(n.xz.mul(1.65)).add(ripple.mul(0.2));
  // depth zones: a slow fractal field decides deep, mid, shallow, sand; banded into steps like painted pixel art
  // Every beach gets a lagoon and a broken surf line: the distance to the nearest shore comes from the baked coast field (sim/coast.js).
  const coast = texture(coastTexture(ctx), p.add(FIELD.HALF).div(FIELD.HALF * 2)).r.mul(ENCODE).sub(NEAR).add(7.6);
  const shore = coast.add(ripple.mul(0.5));
  const lagoon = smoothstep(7, 24, shore).oneMinus();
  const field = varying(mx_fractal_noise_float(vec3(wp.mul(0.012), 0.0), 3, 2.0, 0.5)).add(lagoon.mul(0.8));
  const shallowRaw = smoothstep(0.04, 0.53, field);
  const shallow = floor(shallowRaw.mul(7).add(mx_cell_noise_float(vec3(floor(bed.mul(1.5)), 0)).mul(0.35))).div(7);   // dithered band edges
  let base = mix(col(SEA.deep), col(SEA.mid), smoothstep(-0.42, 0.08, field));
  base = mix(base, col(SEA.shallow), clamp(shallow.mul(1.6), 0, 1));
  base = mix(base, col(SEA.sand), clamp(shallow.sub(0.6).mul(2.5), 0, 1));
  // reef and weed blobs on the sand
  const reefN = mx_noise_float(bed.mul(0.3).add(3.7));
  const reef = step(0.3, reefN).mul(step(0.55, shallowRaw));
  base = mix(base, col(SEA.reef), reef.mul(0.6));
  base = mix(base, col(SEA.coral), step(0.3, mx_noise_float(bed.mul(0.5).add(9.1))).mul(reef).mul(step(0.75, shallowRaw)).mul(0.5));
  // Dark lee faces, transmitted light through the thin upper ridge.
  const lee = smoothstep(-0.04, 0.29, W.gx.mul(uSun.x).add(W.gz.mul(uSun.z)));
  base = mix(base, col(0x102957), smoothstep(0, 0.85, crest.negate()).mul(0.34));
  base = base.mul(lee.mul(0.38).oneMinus());
  const rim = smoothstep(0.22, 0.85, crest).mul(lee.mul(0.65).oneMinus());
  base = mix(base, col(0x42e1cb), rim.mul(0.46));

  // caustics: thin lines of a moving cell pattern, strongest in the shallows
  const cells = cellTexture(ctx);
  const gap = uv => texture(cells, uv.div(CELLS)).r.mul(GAP);
  const cA = gap(bed.mul(0.13).add(vec2(uT.mul(0.05), uT.mul(0.03))));
  const cB = gap(bed.mul(0.19).sub(vec2(uT.mul(0.04), uT.mul(0.025))).add(7.3));
  const caustic = smoothstep(0, 0.03, cA).oneMinus()
    .max(smoothstep(0, 0.025, cB).oneMinus().mul(0.6))
    .mul(float(0.009).add(shallowRaw.mul(shallowRaw).mul(0.21)));

  // The travelling ridge crosses zero slope along the main swell direction.
  const grain = mx_noise_float(vec3(p.mul(1.4), uT.mul(0.6)));
  const slope = W.gz.sub(W.gx.mul(0.36)).add(grain.mul(0.09));
  const { uWeatherLight, uRain, uWind } = engine.gfx.uniforms;
  const gale = smoothstep(1, 2.4, uWind);
  const lip = smoothstep(0.005, mix(0.048, 0.11, gale), slope.abs()).oneMinus();
  const spray = crest.add(grain.mul(0.28)).add(ripple.mul(0.18));
  const surf = smoothstep(0.12, 0.65, shore.add(grain).add(W.h).sub(8.4).abs()).oneMinus();
  const foam = smoothstep(0.28, 0.68, lip.mul(smoothstep(mix(0.32, 0.16, gale), mix(0.85, 0.62, gale), spray))).max(surf);

  // Slivers of sky break up across wind ripples. Only the smallest facets flash white.
  const reflected = reflect(uView, n);
  const horizon = smoothstep(-0.2, 0.4, reflected.y.add(ripple.mul(0.24))).oneMinus();
  // A warm reflected fill keeps the red channel above zero through tone mapping and posterization.
  const sky = col(0x74c9ff).mul(horizon.mul(0.14)).add(col(0x2a120d));
  const glitterDir = normalize(vec3(uSun.x, uSun.y, uSun.z.negate()));
  const spec = dot(reflected, glitterDir).add(ripple.mul(0.12));
  const glint = smoothstep(0.90, 1.08, spec).mul(0.13)
    .add(step(1.035, spec).mul(0.8))
    .add(smoothstep(0.58, 0.72, ripple).mul(smoothstep(-0.25, 0.5, crest)).mul(0.65));

  // The shore flash breaks into warm streaks on wave facets facing the camera.
  const toGun = flash.xyz.sub(positionWorld);
  const alignment = dot(reflected, normalize(toGun)).add(ripple.mul(0.1));
  const shine = smoothstep(0.76, 1, alignment).add(smoothstep(0.955, 1.02, alignment).mul(3));
  const falloff = smoothstep(2, 11, length(toGun)).oneMinus().mul(flash.w);
  const fire = col(0xff7822).mul(shine.add(0.1).mul(falloff));

  const drops = createRain(engine, ctx, uOffset, uT, hit => waveNodes(hit, uT, uSea).h.add(whirlNode(hit, uT, uWhirl)));
  // Open ocean past the edge of the sailable sea (where the current turns ships back) darkens.
  base = mix(base, col(SEA.deep).mul(0.55), smoothstep(ARENA - 15, ARENA + 25, length(p)).mul(0.6));
  const overcast = mix(base, col(0x3e6080), uRain.mul(0.42));
  // The whirlpool's water: storm-dark over the whole reach, black in the throat, torn foam riding the ridges and the lip.
  const around = smoothstep(0.75, 1.5, far).oneMinus().mul(uWhirl.w);
  const spin = atan(eye.y, eye.x.add(0.0001)).sub(uT.mul(WHIRL.CHURN));
  const tear = mx_noise_float(vec3(vec2(spin.mul(4), far.mul(14).sub(uT.mul(3))), uT.mul(1.5)));
  const fine = mx_noise_float(vec3(p.mul(1.9), uT.mul(3)));
  const crestArm = sin(spin.mul(3).add(far.mul(WHIRL.TWIST))).add(tear.mul(0.55)).add(fine.mul(0.3));
  const thread = sin(spin.mul(9).add(far.mul(31)).add(tear.mul(2.5)));
  const body = smoothstep(0.1, 0.24, far).mul(pool);
  const swirl = smoothstep(0.55, 0.8, crestArm).add(smoothstep(0.86, 0.98, thread).mul(0.7))
    .add(smoothstep(0, 0.14, far.sub(0.92).add(tear.mul(0.1)).abs()).oneMinus().mul(smoothstep(-0.1, 0.4, fine)))
    .mul(body).clamp(0, 1);
  const throat = smoothstep(0.05, 0.6, far).oneMinus().mul(uWhirl.w);
  const rough = mix(mix(overcast, col(SEA.foam), foam.mul(around.oneMinus())), col(0x0a2f5c), around.mul(0.6));
  const deep = mix(rough, col(0x020a1f), throat.max(smoothstep(0.3, WHIRL.DEPTH * 0.8, depth.negate()).mul(0.7)));
  mat.colorNode = mix(deep, col(SEA.foam), swirl).mul(cloudShadow(positionWorld));
  // Moonlit foam, fading caustics and broken sunset reflections along the exposed wave faces.
  const gleam = mix(col(0x82c9ff), mix(col(SEA.foam), col(0xffa34f), gold), day);
  const rose = smoothstep(0.14, 0.87, reflected.x.mul(uSun.x).add(ripple.mul(0.3)).add(crest.mul(0.34)));
  const sunset = col(0xff6339).mul(rose.mul(gold).mul(0.42));
  mat.emissiveNode = mix(col(0x291e45), sky, day).mul(throat.mul(0.8).oneMinus()).add(fire).add(sunset)
    .add(col(0x83ccff).mul(drops.mul(0.075)))
    .add(col(SEA.caustic).mul(caustic.mul(0.42).mul(day).mul(uWeatherLight).mul(around.oneMinus())))
    .add(gleam.mul(foam.mul(around.oneMinus()).max(swirl).mul(0.22).add(glint.mul(uWeatherLight).mul(throat.oneMinus())).mul(mix(0.42, 1, day))));

  const mesh = new THREE.Mesh(plane(128), mat);
  mesh.name = 'sea';
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;   // the waves move vertices past the flat box
  engine.scene.add(mesh);
  ctx.track({ remove() { engine.scene.remove(mesh); mesh.geometry.dispose(); mat.dispose(); } });

  const fwd = new THREE.Vector3();
  return {
    mesh, flash: flash.value, whirl: uWhirl.value,
    /** Each drawn frame: follow the view in whole cells, advance the waves' clock, aim the glints @param {THREE.Camera} camera @param {THREE.Vector3} sunDir @param {{day:number, gold:number}} light */
    update(camera, sunDir, light) {
      day.value = light.day; gold.value = light.gold;
      camera.getWorldDirection(fwd); uView.value.copy(fwd);
      // On a camera cut the stream focus moves one frame before the camera. Keep water under the actual view.
      const ortho = camera instanceof THREE.OrthographicCamera && fwd.y < -0.001;
      if (ortho) {
        mesh.position.setFromMatrixPosition(camera.matrixWorld);
        mesh.position.addScaledVector(fwd, -mesh.position.y / fwd.y).round();
      } else {
        const f = engine.view.focus;
        mesh.position.set(Math.round(f.x), 0, Math.round(f.z));
      }
      uOffset.value.set(mesh.position.x, mesh.position.z);
      const t = engine.ui.isOpen('title') ? titleTime(engine) : seaClock.now(engine);
      uT.value = t; uSea.value = seaState(engine.weather, t);
      // Round the ground diagonal up in blocks with 8 m spare on each edge for wave height and snapping.
      const span = ortho
        ? Math.hypot(camera.right - camera.left, (camera.top - camera.bottom) / fwd.y) / camera.zoom : 280;
      const size = Math.min(280, Math.ceil((span + 16) / 32) * 32);
      if (engine.ready && size !== mesh.geometry.parameters.width) {
        mesh.geometry.dispose();
        mesh.geometry = plane(size);
      }
      uSun.value.copy(sunDir);
    },
  };
}
