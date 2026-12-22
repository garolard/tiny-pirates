// @ts-check
// Ships in the picture: one voxel model per ship of the sim (sim/ships.js), posed from its state each frame (heave, pitch, roll, sails, flag),
// the local captain's stern lantern, hens loose on a deck, flames on a burning one, and foam off every moving hull. It never changes a ship; the sim owns them.
import { THREE } from 'threedog';
import { buildShip } from '../picture/shipModel.js';
import { henGeometry } from '../picture/henModel.js';

const DECK = 0.75;   // meters: the main deck over the keel line (picture/shipModel.js layer 3)

/** @param {any} engine @param {{ sea: any, fx: any }} deps */
export function createShips(engine, { sea, fx }) {
  const ships = sea.ships;
  /** @type {Map<any, ReturnType<typeof buildShip> & { kind: string, weapon: string, hens: THREE.Group | null, blaze: any }>} */ const models = new Map();
  let lantern = /** @type {{ ship: any, light: any } | null} */ (null);

  function place(sh, m) {
    // online, the own sloop is drawn eased over a server correction (game/net.js)
    const v = sh.vis;
    m.group.position.set(sh.x + (v?.x ?? 0), sh.heave, sh.z + (v?.z ?? 0));
    m.group.rotation.set(-sh.pitch, sh.h + (v?.h ?? 0), sh.roll, 'YXZ');
  }

  function build(sh) {
    const m = { ...buildShip(sh.kind, sh.team, engine.picture.materials.voxel, sh.weapon), kind: sh.kind, weapon: sh.weapon, hens: null, blaze: null };
    m.group.name = sh.id;
    engine.scene.add(m.group);
    models.set(sh, m);
    if (sh.captain === ships.local && sh.alive) {
      // A warm stern light keeps the captain's deck readable against dark troughs.
      const lamp = new THREE.Object3D();
      lamp.name = 'stern-lamp';
      lamp.position.set(0, 2.45, -sh.length * 0.39);
      m.group.add(lamp);
      lantern?.light.remove();
      lantern = { ship: sh, light: engine.gfx.lightPool.add(lamp, {
        name: 'sloop-lantern', color: 0xffaa4c, distance: 5.5, intensity: 10, priority: 6, dusk: true,
      }) };
    }
    place(sh, m);
  }

  function drop(sh, m) {
    if (lantern?.ship === sh) { lantern.light.remove(); lantern = null; }
    m.blaze?.remove();
    engine.scene.remove(m.group);
    m.group.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    models.delete(sh);
  }

  /** Hens loose on deck: three of them dash about, hopping, until the crew has caught them */
  function chase(sh, m, t) {
    const loose = sh.hens > 0 && sh.alive;
    if (loose && !m.hens) {
      const geometry = henGeometry();
      m.hens = new THREE.Group();
      m.hens.name = 'hens';
      for (let i = 0; i < 3; i++) {
        const hen = new THREE.Mesh(geometry, engine.picture.materials.voxel);
        hen.name = 'hen'; hen.castShadow = true;
        m.hens.add(hen);
      }
      m.group.add(m.hens);
    }
    if (!m.hens) return;
    m.hens.visible = loose;
    if (!loose) return;
    m.hens.children.forEach((hen, i) => {
      // each keeps to a stretch of deck the sails leave open (one forward, two amidships), circling and facing where it runs
      const fore = i === 0, pace = 4 + i, a = t * pace + i * 2.1, wide = sh.beam * (fore ? 0.14 : 0.34), long = sh.length * (fore ? 0.04 : 0.09);
      hen.position.set(Math.sin(a) * wide, DECK + Math.abs(Math.sin(t * 9 + i)) * 0.6, sh.length * (fore ? 0.37 : 0.02) + Math.cos(a) * long);
      hen.rotation.y = Math.atan2(Math.cos(a) * wide, -Math.sin(a) * long);
    });
  }

  /** Flames and dark smoke along a burning deck, more with every fire up to eight @param {any} sh @param {number} dt */
  function flare(sh, dt) {
    const n = Math.min(8, sh.fires.length), R = () => engine.random.next();
    if (!n || !sh.alive) return;
    const spot = () => {
      const along = (R() - 0.5) * sh.length * 0.7, out = (R() - 0.5) * sh.beam * 0.7;
      return /** @type {const} */ ([sh.x + Math.sin(sh.h) * along + Math.cos(sh.h) * out, sh.heave + DECK + 0.3 + R() * R() * sh.height * 0.7, sh.z + Math.cos(sh.h) * along - Math.sin(sh.h) * out]);
    };
    if (R() < dt * (12 + n * 6)) fx.flames(...spot(), 3, 0.25);
    if (R() < dt * (2 + n)) fx.soot(...spot());
  }

  /** The glow of the fires on board, flickering @param {any} sh @param {any} m @param {number} t */
  function glow(sh, m, t) {
    const lit = sh.alive && sh.fires.length > 0;
    if (!lit) { m.blaze?.remove(); m.blaze = null; return; }
    if (!m.blaze) {
      const at = m.group.getObjectByName('blaze') ?? new THREE.Object3D();
      at.name = 'blaze'; at.position.set(0, 2, 0);
      m.group.add(at);
      m.blaze = engine.gfx.lightPool.add(at, { name: 'ship-fire', color: 0xff7a2a, distance: 11, intensity: 12 });
    }
    m.blaze.set({ intensity: 9 + Math.min(8, sh.fires.length) + Math.sin(t * 23 + sh.x) * 2.5 + Math.sin(t * 37) * 2 });
  }

  /** Models for new ships and ones with new guns or a new hull, none for ships gone */
  function sync() {
    for (const [sh, m] of models) if (!ships.list.includes(sh) || m.weapon !== sh.weapon || m.kind !== sh.kind) drop(sh, m);
    for (const sh of ships.list) if (!models.has(sh)) build(sh);
  }
  engine.events.on('ship:spawn', ({ id }) => { const sh = ships.get(id); if (sh && !models.has(sh)) build(sh); });
  engine.events.on('ship:sunk', ({ id }) => { if (lantern?.ship.id === id) { lantern.light.remove(); lantern = null; } });

  /** After the sim's step: wake foam off the bow and stern, more with speed; bubbles over a sinking hull @param {number} dt */
  function fixed(dt) {
    sync();
    const R = () => engine.random.next();
    for (const sh of ships.list) {
      flare(sh, dt);
      const fx0 = Math.sin(sh.h), fz0 = Math.cos(sh.h), rx = Math.cos(sh.h), rz = -Math.sin(sh.h);
      if (sh.alive && Math.abs(sh.speed) > 0.6) {
        const n = Math.abs(sh.speed) * dt * 9;
        const count = Math.floor(n) + (R() < n - Math.floor(n) ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const sgn = R() < 0.5 ? -1 : 1, back = R() < 0.55;
          const along = back ? -sh.length * 0.48 : sh.length * (0.3 + 0.12 * R());
          const out = sgn * sh.beam * (back ? R() * 0.42 : 0.43);
          const spread = sgn * (back ? 0.9 : 2.4) * Math.min(1, Math.abs(sh.speed) / 5);
          fx.foam(sh.x + fx0 * along + rx * out, sh.z + fz0 * along + rz * out, spread * rx, spread * rz);
        }
      }
      if (!sh.alive && sh.sinkT < ships.SINK_SECONDS && R() < 0.5) fx.foam(sh.x + (R() - 0.5) * sh.beam * 2, sh.z + (R() - 0.5) * sh.length, 0, 0);
    }
  }

  /** Each drawn frame: the pose, sails, flag */
  function frame() {
    sync();
    const t = engine.time.now('world');
    for (const [sh, m] of models) {
      place(sh, m);
      const furl = sh.anchored || !sh.alive ? 0.22 : 0.35 + 0.65 * sh.sail;
      for (const s of m.sails) s.scale.y += (furl - s.scale.y) * 0.08;
      if (m.flag) m.flag.rotation.y = Math.sin(t * 7 + sh.x) * 0.35;
      chase(sh, m, t);
      glow(sh, m, t);
      m.group.visible = sh.sinkT < ships.SINK_SECONDS;
    }
  }

  return { fixed, frame, model: sh => models.get(sh) ?? null };
}
