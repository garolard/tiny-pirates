// @ts-check
// Ships: the one owner of every ship's state. Controllers (player.js, bots.js) only write ship.ctrl { throttle, turn };
// this file moves the ships, floats them on the waves (heave, pitch, roll, surfing down slopes), keeps them apart, sinks them and saves them.
import { THREE } from 'threedog';
import { waveSample, waveHeight } from './waves.js';
import { ARENA, PIERS, beach } from './coast.js';
import { buildShip } from '../picture/shipModel.js';

/** Ship kinds: speeds in m/s, turn in rad/s at speed, reload in seconds per side */
export const KINDS = {
  sloop: { hp: 100, maxSpeed: 9, turn: 0.75, reload: 2.6, accel: 1.4 },
  brig: { hp: 70, maxSpeed: 7.6, turn: 0.6, reload: 3.8, accel: 1.1 },
  galleon: { hp: 140, maxSpeed: 6.2, turn: 0.42, reload: 4.6, accel: 0.8 },
};
const SINK_SECONDS = 7;

/**
 * @typedef {{ id: string, kind: keyof typeof KINDS, team: 'player' | 'enemy', name: string,
 *   x: number, z: number, h: number, speed: number, sail: number, rudder: number, anchored: boolean,
 *   hp: number, maxHp: number, uid: number, route: number, leg: number, alive: boolean, sinkT: number, reload: { [side: string]: number },
 *   vx: number, vz: number, heave: number, pitch: number, roll: number, pitchV: number, rollV: number, heaveV: number,
 *   ctrl: { throttle: number, turn: number },
 *   model: ReturnType<typeof buildShip>, length: number, beam: number }} Ship
 */

/** @param {any} engine @param {{ fx: any }} deps */
export function createShips(engine, { fx: effects }) {
  /** @type {Ship[]} */ const list = [];
  const previous = new Map();
  let deckLight;
  const s = { h: 0, gx: 0, gz: 0 };
  let uid = 0;
  // ships saved before patrol loops travelled with them
  const OLD_ROUTES = { 'brig-1': 0, 'brig-2': 1, galleon: 2 };

  /** @param {{ id: string, kind: keyof typeof KINDS, team: 'player' | 'enemy', name: string, x: number, z: number, h: number, hp?: number, sail?: number, anchored?: boolean, speed?: number, route?: number, leg?: number }} o */
  function spawn(o) {
    const K = KINDS[o.kind];
    const model = buildShip(o.kind, o.team, engine.picture.materials.voxel);
    model.group.name = o.id;
    engine.scene.add(model.group);
    /** @type {Ship} */
    const ship = {
      id: o.id, kind: o.kind, team: o.team, name: o.name,
      uid: uid++, route: o.route ?? OLD_ROUTES[o.id] ?? 0, leg: o.leg ?? 0,
      x: o.x, z: o.z, h: o.h, speed: o.speed ?? 0, sail: o.sail ?? 0.5, rudder: 0, anchored: o.anchored ?? false,
      hp: o.hp ?? K.hp, maxHp: K.hp, alive: (o.hp ?? K.hp) > 0, sinkT: 0, reload: { '1': 0, '-1': 0 },
      vx: 0, vz: 0, heave: 0, pitch: 0, roll: 0, pitchV: 0, rollV: 0, heaveV: 0,
      ctrl: { throttle: 0, turn: 0 }, model, length: model.length, beam: model.beam,
    };
    // A ship saved before the harbor existed may be deep inside the quay.
    if (!beach(ship)) {
      // Follow the piers out toward their open ends.
      ship.z = PIERS[0].z + PIERS[0].halfLength + ship.length / 2 + 1;
      ship.speed = 0;
    }
    ship.heave = waveHeight(engine.weather, ship.x, ship.z, engine.time.now('world'));
    if (ship.team === 'player' && ship.alive) {
      // A warm stern light keeps the captain's deck readable against dark troughs.
      const lamp = new THREE.Object3D();
      lamp.name = 'stern-lamp';
      lamp.position.set(0, 2.45, -ship.length * 0.39);
      model.group.add(lamp);
      deckLight = engine.gfx.lightPool.add(lamp, {
        name: 'sloop-lantern', color: 0xffaa4c, distance: 5.5, intensity: 10, priority: 6, dusk: true,
      });
    }
    list.push(ship);
    place(ship);
    return ship;
  }

  function clear() {
    deckLight?.remove();
    deckLight = null;
    for (const sh of list) drop(sh);
    list.length = 0; previous.clear(); uid = 0;
  }

  function drop(sh) {
    engine.scene.remove(sh.model.group);
    sh.model.group.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  }

  /** Take one ship off the sea (an enemy wreck that has gone under) @param {string} id */
  function remove(id) {
    const i = list.findIndex(sh => sh.id === id);
    if (i < 0) return;
    drop(list[i]);
    previous.delete(list[i]);
    list.splice(i, 1);
  }

  /** Forward unit vector (x, z) of a heading */
  const fwdX = h => Math.sin(h), fwdZ = h => Math.cos(h);

  /** The drawn pose from the sim state */
  function place(sh) {
    const g = sh.model.group;
    g.position.set(sh.x, sh.heave, sh.z);
    g.rotation.set(-sh.pitch, sh.h, sh.roll, 'YXZ');
  }

  /** Damage: the one place hp goes down @param {Ship} sh @param {number} amount @param {string} by */
  function damage(sh, amount, by) {
    if (!sh.alive) return;
    sh.hp = Math.max(0, sh.hp - amount);
    engine.events.emit('ship:hit', { id: sh.id, amount, by, hp: sh.hp });
    if (sh.hp <= 0) {
      sh.alive = false; sh.sinkT = 0;
      if (sh.team === 'player') deckLight?.remove();
      engine.events.emit('ship:sunk', { id: sh.id, by });
    }
  }

  /** Repair: the one place hp goes up; returns how much was patched @param {Ship} sh @param {number} amount */
  function repair(sh, amount) {
    if (!sh.alive) return 0;
    const before = sh.hp;
    sh.hp = Math.min(sh.maxHp, sh.hp + amount);
    engine.events.emit('ship:repaired', { id: sh.id, amount: sh.hp - before, hp: sh.hp });
    return sh.hp - before;
  }

  /** One fixed step for every ship @param {number} dt */
  function fixed(dt) {
    const t = engine.time.now('world');
    const air = engine.weather;
    for (const sh of list) {
      previous.set(sh, { x: sh.x, z: sh.z, h: sh.h });
      const K = KINDS[sh.kind];
      for (const side of ['1', '-1']) sh.reload[side] = Math.max(0, sh.reload[side] - dt);

      if (sh.alive) {
        // sails: the throttle trims them; anchor down keeps them furled
        sh.sail = Math.min(1, Math.max(0, sh.sail + sh.ctrl.throttle * 0.6 * dt));
        const healthy = 0.55 + 0.45 * Math.min(1, sh.hp / sh.maxHp);
        // wind: running before it is fastest, beating into it slowest (game/wind.js)
        const target = sh.anchored ? 0 : sh.sail * K.maxSpeed * healthy * engine.wind.sailing(sh.h);
        const rate = sh.anchored ? 3.2 : target > sh.speed ? K.accel : 0.9;
        sh.speed += Math.sign(target - sh.speed) * Math.min(Math.abs(target - sh.speed), rate * dt);
        // rudder bites with speed; an anchored ship only swings slowly on its cable
        sh.rudder += (sh.ctrl.turn - sh.rudder) * Math.min(1, 4 * dt);
        const bite = sh.anchored ? 0.3 : 0.28 + 0.72 * Math.min(1, Math.abs(sh.speed) / 3.5);
        sh.h -= sh.rudder * K.turn * bite * dt;
      } else {
        sh.speed *= Math.max(0, 1 - 1.5 * dt);
        sh.sinkT += dt;
      }

      // waves: slopes push the hull (surfing down a crest, slowing up one); anchored ships hold their place
      waveSample(air, sh.x, sh.z, t, s);
      const fx = fwdX(sh.h), fz = fwdZ(sh.h);
      const hold = sh.anchored ? 0.25 : 1;
      sh.vx += -s.gx * 2.2 * hold * dt; sh.vz += -s.gz * 2.2 * hold * dt;
      const damp = Math.max(0, 1 - (sh.anchored ? 2.5 : 0.7) * dt);
      sh.vx *= damp; sh.vz *= damp;
      sh.speed -= (fx * s.gx + fz * s.gz) * 1.6 * dt * (sh.anchored ? 0 : 1);

      // the edge of the map: the current turns ships back
      const r = Math.hypot(sh.x, sh.z);
      if (r > ARENA) {
        const push = Math.min(12, (r - ARENA) * 0.6);
        sh.x -= (sh.x / r) * push * dt; sh.z -= (sh.z / r) * push * dt;
      }

      sh.x += (fx * sh.speed + sh.vx) * dt;
      sh.z += (fz * sh.speed + sh.vz) * dt;

      // float: heave, pitch and roll follow the surface under bow, stern and both sides, through springs so a big hull lags a little
      const half = sh.length * 0.4, side = sh.beam * 0.5, rx = Math.cos(sh.h), rz = -Math.sin(sh.h);
      const hb = waveHeight(air, sh.x + fx * half, sh.z + fz * half, t), hs = waveHeight(air, sh.x - fx * half, sh.z - fz * half, t);
      const hr = waveHeight(air, sh.x + rx * side, sh.z + rz * side, t), hl = waveHeight(air, sh.x - rx * side, sh.z - rz * side, t);
      const sinking = sh.alive ? 0 : Math.min(1, sh.sinkT / SINK_SECONDS);
      const heaveT = (s.h * 2 + hb + hs + hr + hl) / 6 - 0.05 - sinking * sinking * 4.5;
      const pitchT = Math.atan2(hb - hs, half * 2) * 0.85 - sinking * 0.35;
      const heel = -sh.rudder * Math.min(1, Math.abs(sh.speed) / K.maxSpeed) * 0.07;
      const rollT = Math.atan2(hr - hl, side * 2) * 0.8 + heel + sinking * 0.55;
      const k = 26, c = 7;
      sh.heaveV += ((heaveT - sh.heave) * k - sh.heaveV * c) * dt; sh.heave += sh.heaveV * dt;
      sh.pitchV += ((pitchT - sh.pitch) * k - sh.pitchV * c) * dt; sh.pitch += sh.pitchV * dt;
      sh.rollV += ((rollT - sh.roll) * 18 - sh.rollV * 4) * dt; sh.roll += sh.rollV * dt;

      // wake: foam off the bow and stern, more with speed
      if (sh.alive && Math.abs(sh.speed) > 0.6) {
        const n = Math.abs(sh.speed) * dt * 9;
        const count = Math.floor(n) + (engine.random.next() < n - Math.floor(n) ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const sgn = engine.random.next() < 0.5 ? -1 : 1, back = engine.random.next() < 0.55;
          const along = back ? -sh.length * 0.48 : sh.length * (0.3 + 0.12 * engine.random.next());
          const out = sgn * sh.beam * (back ? engine.random.next() * 0.42 : 0.43);
          const spread = sgn * (back ? 0.9 : 2.4) * Math.min(1, Math.abs(sh.speed) / 5);
          effects.foam(sh.x + fx * along + rx * out, sh.z + fz * along + rz * out, spread * rx, spread * rz);
        }
      }
      if (!sh.alive && sh.sinkT < SINK_SECONDS && engine.random.next() < 0.5) effects.foam(sh.x + (engine.random.next() - 0.5) * sh.beam * 2, sh.z + (engine.random.next() - 0.5) * sh.length, 0, 0);
    }
    collide();
    for (const sh of list) {
      // A long hull cannot turn broadside inside a narrow berth.
      if (sh.sinkT < 2 && !beach(sh)) Object.assign(sh, previous.get(sh), { speed: 0 });
    }
  }

  /** Hulls as three circles each; overlapping hulls push apart and scrape */
  function collide() {
    const pts = sh => {
      const fx = fwdX(sh.h), fz = fwdZ(sh.h), q = sh.length / 3;
      return [-1, 0, 1].map(i => [sh.x + fx * q * i, sh.z + fz * q * i]);
    };
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.sinkT > 2 || b.sinkT > 2) continue;
      if (Math.hypot(a.x - b.x, a.z - b.z) > (a.length + b.length) / 2) continue;
      const pa = pts(a), pb = pts(b), rad = (a.beam + b.beam) / 2 * 0.9;
      for (const [ax, az] of pa) for (const [bx, bz] of pb) {
        const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz);
        if (d >= rad || d < 1e-4) continue;
        const push = (rad - d) / 2, nx = dx / d, nz = dz / d;
        a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
        const closing = (a.speed * (fwdX(a.h) * nx + fwdZ(a.h) * nz)) - (b.speed * (fwdX(b.h) * nx + fwdZ(b.h) * nz));
        if (closing > 2.5 && a.team !== b.team) { damage(a, closing * 0.4, b.id); damage(b, closing * 0.6, a.id); }   // ramming hurts; allies only bump
        a.speed *= 0.96; b.speed *= 0.96;
      }
    }
  }

  /** Each drawn frame: the pose, sails, flag */
  function frame() {
    const t = engine.time.now('world');
    for (const sh of list) {
      place(sh);
      const furl = sh.anchored || !sh.alive ? 0.22 : 0.35 + 0.65 * sh.sail;
      for (const m of sh.model.sails) m.scale.y += (furl - m.scale.y) * 0.08;
      if (sh.model.flag) sh.model.flag.rotation.y = Math.sin(t * 7 + sh.x) * 0.35;
      sh.model.group.visible = sh.sinkT < SINK_SECONDS;
    }
  }

  // saves: the battle as it stands
  engine.saves.define('ships', {
    version: 1,
    save: () => ({ ships: list.map(sh => ({ id: sh.id, kind: sh.kind, team: sh.team, name: sh.name, x: sh.x, z: sh.z, h: sh.h, speed: sh.speed, sail: sh.sail, anchored: sh.anchored, hp: sh.hp, route: sh.route, leg: sh.leg, sunk: !sh.alive })) }),
    load: data => {
      clear();
      for (const o of data.ships ?? []) {
        const sh = spawn(o);
        if (o.sunk) { sh.alive = false; sh.sinkT = SINK_SECONDS; }
      }
      engine.events.emit('ships:loaded', { count: list.length });
    },
  });

  return {
    list, spawn, remove, clear, damage, repair, fixed, frame,
    /** @param {string} id */ get: id => list.find(sh => sh.id === id) ?? null,
    get player() { return list.find(sh => sh.team === 'player') ?? null; },
    fwd: h => [fwdX(h), fwdZ(h)],
    SINK_SECONDS,
  };
}
