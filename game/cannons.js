// @ts-check
// Cannons: broadsides aimed at a point on the water. plan() is the one ballistic solution (the aim preview and the shot both use it);
// the op 'ship.fire' checks and fires a volley; balls are a swarm that falls, hits hulls (local box test) or splashes into the waves.
// Waves matter twice: the ship's roll lifts or drops the barrels at the moment of firing, and a ball is in the water where the waves are, not at y = 0.
import { THREE } from 'threedog';
import { waveHeight } from './waves.js';
import { BATTERIES, GUN_HEIGHT } from './coast.js';
import { KINDS } from './ships.js';

export const MUZZLE = 27;        // m/s
export const RANGE = { min: 8, max: 58 };
const GRAVITY = 9.8, STAGGER = 0.09, BALL_LIFE = 6;
const ARC = { min: (35 * Math.PI) / 180, max: (145 * Math.PI) / 180 };   // the broadside's arc off the bow

/** @param {any} engine @param {{ ships: any, fx: any }} deps */
export function createCannons(engine, { ships, fx }) {
  const balls = engine.swarm({
    name: 'balls', capacity: 256, geometry: new THREE.BoxGeometry(0.28, 0.28, 0.28),
    material: Object.assign(new THREE.MeshLambertMaterial({ color: 0x1a1a1e }), { name: 'cannonball' }),
    fields: ['vx', 'vy', 'vz', 'owner', 'life', 'dmg', 'yaw'],
  });
  if (balls.mesh) balls.mesh.castShadow = true;
  /** @type {{ at: number, ship: any, gun: any, v: number[] }[]} */
  const queue = [];   // staggered gun firing within a volley
  let clock = 0;
  const shore = BATTERIES.map((site, i) => ({ ...site, gun: engine.picture.guns[i], reload: 2.5 }));
  const RELOAD = 6, SPEED = 22, BARREL = 2.75;
  engine.describe.add('batteries', () => shore.map(b => ({ name: b.gun.name, x: b.x, z: b.z, reload: b.reload })));

  function launch(x, y, z, v, owner, dmg, dx, dz) {
    balls.spawn({ x, y, z, vx: v[0], vy: v[1], vz: v[2], owner, life: BALL_LIFE, dmg });
    engine.audio.playSfx('cannon', { at: [x, y, z] });
    fx.smoke(x, y, z, dx, dz, owner === -1);
  }

  function defendCoast(dt) {
    const sh = ships.player;
    if (!sh?.alive) return;
    for (const b of shore) {
      b.reload = Math.max(0, b.reload - dt);
      b.gun.position.z = -0.38 * Math.max(0, 1 - (RELOAD - b.reload) / 0.4);
      const dist = Math.hypot(sh.x - b.x, sh.z - b.z);
      if (dist < 6 || dist > 38) continue;
      const lead = (dist - BARREL) / SPEED * sh.speed * 0.75;
      const tx = sh.x + Math.sin(sh.h) * lead, tz = sh.z + Math.cos(sh.h) * lead;
      const yaw = Math.atan2(tx - b.x, tz - b.z);
      if (Math.cos(yaw - b.bearing) < 0.4) continue;
      // The barrel is part of the sight line. Gravity acts only after the ball clears it.
      const range = Math.hypot(tx - b.x, tz - b.z);
      const flight = (range - BARREL) / SPEED;
      const slope = (1 - GUN_HEIGHT + 0.5 * GRAVITY * flight * flight) / range;
      b.gun.rotation.set(-Math.atan(slope), yaw - b.bearing, 0, 'YXZ');
      if (b.reload > 0) continue;
      const { x, y, z } = b.gun.localToWorld(new THREE.Vector3(0, 0, BARREL));
      if (!engine.colliders.lineClear([x, y, z], [tx, 1, tz])) continue;
      const dx = Math.sin(yaw), dz = Math.cos(yaw);
      launch(x, y, z, [dx * SPEED, slope * SPEED, dz * SPEED], -1, 5, dx, dz);
      b.reload = RELOAD;
    }
  }

  /**
   * The broadside solution for a ship toward a water point: which side fires, where each gun's ball lands, the launch velocity of each.
   * @param {any} sh @param {number} tx @param {number} tz @param {{ spread?: boolean }} [opts]
   */
  function plan(sh, tx, tz, opts = {}) {
    const fx = Math.sin(sh.h), fz = Math.cos(sh.h), rx = Math.cos(sh.h), rz = -Math.sin(sh.h);
    let dx = tx - sh.x, dz = tz - sh.z;
    let dist = Math.hypot(dx, dz) || 1;
    // bearing off the bow, and the side (+1 = the ship's +X side)
    const along = (dx * fx + dz * fz) / dist, across = (dx * rx + dz * rz) / dist;
    const side = across >= 0 ? 1 : -1;
    let b = Math.acos(Math.max(-1, Math.min(1, along)));
    const clamped = b < ARC.min || b > ARC.max;
    b = Math.max(ARC.min, Math.min(ARC.max, b));
    dist = Math.max(RANGE.min, Math.min(RANGE.max, dist));
    const ax = fx * Math.cos(b) + rx * side * Math.sin(b), az = fz * Math.cos(b) + rz * side * Math.sin(b);
    const aimX = sh.x + ax * dist, aimZ = sh.z + az * dist;
    // the roll at this moment: the firing side up sends balls long, down sends them short
    const tilt = sh.roll * side * 0.9;
    const guns = sh.model.guns.filter(g => g.side === side).map((g, index) => {
      const mx = sh.x + rx * g.x + fx * g.z, mz = sh.z + rz * g.x + fz * g.z, my = sh.heave + g.y + Math.sin(sh.roll) * g.x;
      // each gun aims at the point shifted by its place along the hull, so a volley lands in a line
      const gx = aimX + fx * g.z - mx, gz = aimZ + fz * g.z - mz, d = Math.hypot(gx, gz);
      const k = Math.min(1, (d * GRAVITY) / (MUZZLE * MUZZLE));
      let elev = 0.5 * Math.asin(k) + tilt;
      let yaw = Math.atan2(gx, gz);
      if (opts.spread) { elev += (engine.random.next() - 0.5) * 0.03; yaw += (engine.random.next() - 0.5) * 0.04; }
      const hz = Math.cos(elev) * MUZZLE;
      return { gun: g, delay: index * STAGGER, x: mx, y: my, z: mz, v: [Math.sin(yaw) * hz + fx * sh.speed, Math.sin(elev) * MUZZLE, Math.cos(yaw) * hz + fz * sh.speed] };
    });
    return { side, clamped, aimX, aimZ, dist, guns };
  }

  // The beach extends below sea level even when a trough exposes it.
  const hitsLand = (x, y, z) => engine.colliders.overlap([x, Math.max(0, y), z], { radius: 0.14 });

  /** First contact with water or land (for the preview) */
  function trace(x, y, z, v, delay = 0) {
    const pts = [];
    let [vx, vy, vz] = v;
    const t = engine.time.now('world') + delay, dt = engine.time.dt('world');
    const steps = dt > 0 ? Math.ceil(BALL_LIFE / dt) : 0;
    for (let i = 0; i < steps; i++) {
      vy -= GRAVITY * dt;
      x += vx * dt; y += vy * dt; z += vz * dt;
      pts.push([x, y, z]);
      if (hitsLand(x, y, z) || (vy < 0 && y < waveHeight(engine.weather, x, z, t + (i + 1) * dt))) break;
    }
    return pts;
  }

  engine.ops.define('ship.fire', {
    desc: 'Fire a broadside from a ship toward a point on the water',
    args: { ship: 'string', x: 'number', z: 'number' },
    can(e, { ship, x, z }) {
      const sh = ships.get(ship);
      if (!sh) return 'noShip';
      if (!sh.alive) return 'sunk';
      const p = plan(sh, x, z);
      if (sh.reload[String(p.side)] > 0) return 'reloading';
      return true;
    },
    run(e, { ship, x, z }) {
      const sh = ships.get(ship), p = plan(sh, x, z, { spread: true });
      sh.reload[String(p.side)] = KINDS[sh.kind].reload;
      p.guns.forEach(g => queue.push({ at: clock + g.delay + engine.random.next() * 0.04, ship: sh, gun: g.gun, v: g.v }));
      sh.rollV -= p.side * 0.35;   // recoil heels the ship away from the guns
      engine.events.emit('ship:fire', { id: sh.id, side: p.side, x: p.aimX, z: p.aimZ });
      return { side: p.side, guns: p.guns.length };
    },
    reasons: { noShip: 'No such ship', sunk: 'The ship has sunk', reloading: 'That side is still reloading' },
  });

  balls.onStep((d, i, dt) => {
    d.vy[i] -= GRAVITY * dt;
    d.x[i] += d.vx[i] * dt; d.y[i] += d.vy[i] * dt; d.z[i] += d.vz[i] * dt;
    d.yaw[i] += dt * 9;
    if (hitsLand(d.x[i], d.y[i], d.z[i])) {
      fx.hit(d.x[i], d.y[i], d.z[i]);
      engine.audio.playSfx('impact', { at: [d.x[i], d.y[i], d.z[i]] });
      return false;
    }
    // hulls: the ball's position in each ship's own frame against its box (hull and rigging)
    const shooter = ships.list.find(s => s.uid === d.owner[i]);   // -1 is an enemy shore gun
    for (const sh of ships.list) {
      if (!sh.alive || sh.team === (shooter?.team ?? 'enemy')) continue;   // balls pass over allies
      const dx = d.x[i] - sh.x, dz = d.z[i] - sh.z;
      if (dx * dx + dz * dz > sh.length * sh.length) continue;
      const lz = dx * Math.sin(sh.h) + dz * Math.cos(sh.h), lx = dx * Math.cos(sh.h) - dz * Math.sin(sh.h), ly = d.y[i] - sh.heave;
      if (Math.abs(lz) > sh.length / 2 || ly < -0.6 || ly > sh.model.height) continue;
      const hullHit = ly < 1.3 && Math.abs(lx) < sh.beam / 2 + 0.15;
      const rigHit = ly >= 1.3 && Math.abs(lx) < sh.beam / 2 + 0.3;
      if (!hullHit && !rigHit) continue;
      fx.hit(d.x[i], d.y[i], d.z[i]);
      ships.damage(sh, hullHit ? d.dmg[i] : d.dmg[i] * 0.35, shooter?.id ?? 'shore');
      sh.rollV += (lx > 0 ? -1 : 1) * 0.08;
      return false;
    }
    const w = waveHeight(engine.weather, d.x[i], d.z[i], engine.time.now('world'));
    if (d.vy[i] < 0 && d.y[i] < w) {
      fx.splash(d.x[i], d.z[i]);
      engine.audio.playSfx('splash', { at: [d.x[i], w, d.z[i]] });
      return false;
    }
    return (d.life[i] -= dt) > 0;
  });

  /** fixed step: fire the queued guns of a volley */
  function fixed(dt, over) {
    clock += dt;
    if (!over) defendCoast(dt);
    for (let i = queue.length - 1; i >= 0; i--) {
      const q = queue[i];
      if (q.at > clock) continue;
      queue.splice(i, 1);
      const sh = q.ship;
      if (!sh.alive) continue;
      const fx0 = Math.sin(sh.h), fz0 = Math.cos(sh.h), rx = Math.cos(sh.h), rz = -Math.sin(sh.h), g = q.gun;
      const x = sh.x + rx * g.x + fx0 * g.z, z = sh.z + rz * g.x + fz0 * g.z, y = sh.heave + g.y + Math.sin(sh.roll) * g.x;
      const dmg = sh.team === 'player' ? 6 + engine.random.next() * 4 : 3.5 + engine.random.next() * 3;
      launch(x, y, z, q.v, sh.uid, dmg, rx * g.side, rz * g.side);
    }
  }

  function clear() {
    queue.length = 0;
    balls.each((d, i) => { balls.free(d.id[i]); });
    for (const b of shore) {
      b.reload = 2.5;
      b.gun.rotation.set(0, 0, 0);
      b.gun.position.z = 0;
    }
  }

  return { plan, trace, hitsLand, fixed, clear, balls, RANGE };
}
