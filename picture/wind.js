// @ts-check
// Wind trails: now and then a bold white ribbon shoots downwind high over the sea (game/wind.js), throws one curl partway along, and unwinds:
// a clear hint of which way to sail, a little more often as the wind strengthens. One mesh of ribbons; every vertex is placed in TSL from
// its index (trail, point along it, left or right edge), wrapped around the view.
import { THREE } from 'threedog';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { uniform, float, floor, fract, mod, sin, cos, clamp, smoothstep, step, mix, normalize, vec2, vec3, vec4, color, varying, vertexIndex, mx_cell_noise_float } from 'three/tsl';

// AREA: the square around the view (about 60 x 45 m) that trails wrap in. ACTIVE: the share of each trail's cycle it is drawn.
const TRAILS = 18, POINTS = 56, AREA = 90, HEIGHT = 13, ACTIVE = 0.4;
const LENGTH = 16, CURL_AT = 0.5, CURL_SPAN = 0.2, CURL_R = 1.3, SHOWN = 0.55, WIDTH = 0.18;   // SHOWN: share of the path drawn at once
const VERTS = POINTS * 2;

/** Unit vector the wind blows toward (x, z); rain and cloud shadows lean with it too */
export const windDir = uniform(new THREE.Vector2(Math.sin(0.7), Math.cos(0.7)));

/** The path in the wind's frame: x downwind, y across. Straight with a gentle ripple, one full curl between CURL_AT and CURL_AT + CURL_SPAN. */
function path(s, seed, turn) {
  const curl = clamp(s.sub(CURL_AT).div(CURL_SPAN), 0, 1);
  const ahead = s.sub(curl.mul(CURL_SPAN)).mul(LENGTH / (1 - CURL_SPAN));
  const a = curl.mul(Math.PI * 2);
  const ripple = sin(s.mul(Math.PI * 3).add(seed.mul(20))).mul(0.25);
  return vec2(ahead.add(sin(a).mul(CURL_R)), float(1).sub(cos(a)).mul(CURL_R).mul(turn).add(ripple));
}

/** @param {any} engine @param {any} ctx */
export function createWindTrails(engine, ctx) {
  const uT = uniform(0), uFocus = uniform(new THREE.Vector2()), uDrift = uniform(new THREE.Vector2());
  const { uWind, uWeatherLight } = engine.gfx.uniforms;

  const v = float(vertexIndex);
  const id = floor(v.div(VERTS));
  const s = floor(mod(v, VERTS).div(2)).div(POINTS - 1);   // 0 at the tail end of the path, 1 at its far end
  const edge = mod(v, 2).mul(2).sub(1);                      // -1 left, +1 right
  const seed = mx_cell_noise_float(vec3(id, 0, 0));
  const phase = uT.mul(seed.mul(0.03).add(0.09)).add(seed.mul(13));   // an 8-11 s cycle per trail
  const cycle = floor(phase), life = fract(phase);
  const start = vec2(mx_cell_noise_float(vec3(id, cycle, 1)), mx_cell_noise_float(vec3(id, cycle, 2))).mul(AREA);
  const turn = step(0.5, mx_cell_noise_float(vec3(id, cycle, 3))).mul(2).sub(1);   // curls either way
  // The whole field slides with the accumulated drift, so a gust change speeds every trail without jumps.
  const centre = mod(start.add(uDrift).sub(uFocus), AREA).sub(AREA / 2).add(uFocus);

  // The drawn part runs along the path: its head from 0 to 1 + SHOWN over the active span, its tail SHOWN behind.
  const head = life.div(ACTIVE).mul(1 + SHOWN);
  const behind = head.sub(s).div(SHOWN);   // 0 at the head, 1 at the tail
  const body = smoothstep(0, 0.12, behind).mul(float(1).sub(smoothstep(0.55, 1, behind)));
  const live = step(life, float(ACTIVE)).mul(step(seed.mul(1.4), uWind));   // fewer in calm air, all in a gale

  const here = path(s, seed, turn), next = path(s.add(0.004), seed, turn);
  const tangent = normalize(next.sub(here));
  const local = here.add(vec2(tangent.y.negate(), tangent.x).mul(edge.mul(body).mul(live).mul(WIDTH)));
  const across = vec2(windDir.y.negate(), windDir.x);
  const p = centre.add(windDir.mul(local.x.sub(LENGTH / 2))).add(across.mul(local.y));

  const mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  mat.name = 'wind-trails';
  mat.positionNode = vec3(p.x, seed.mul(4).add(HEIGHT), p.y);
  const alpha = step(0.02, body.mul(live)).mul(mix(0.6, 0.95, uWeatherLight.min(1)));
  mat.colorNode = vec4(color(0xf6fcff), varying(alpha));

  const index = [];
  for (let t = 0; t < TRAILS; t++) for (let k = 0; k < POINTS - 1; k++) {
    const a = t * VERTS + k * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAILS * VERTS * 3), 3));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'wind-trails';
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  engine.scene.add(mesh);
  ctx.track({ remove() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); } });

  let last = engine.time.now('world');
  const cloudSpeed = engine.gfx.uniforms.uCloudShadowSpeed;
  ctx.track(engine.onRender(() => {
    const w = engine.wind;
    if (!w) return;
    const t = engine.time.now('world'), dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    windDir.value.set(w.x, w.z);
    uDrift.value.addScaledVector(windDir.value, (1.5 + 1.5 * w.strength) * dt);
    uDrift.value.set(uDrift.value.x % AREA, uDrift.value.y % AREA);
    uT.value = t;
    const f = engine.view?.focus;
    if (f) uFocus.value.set(f.x, f.z);
    // Cloud shadows travel with the same wind (the phase is added to the noise position, so it runs against the drift).
    cloudSpeed?.value.set(-w.x, -w.z).multiplyScalar(0.01 * w.strength);
    mesh.visible = !engine.ui.isOpen('title');
  }));
}
