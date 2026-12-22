// @ts-check
// Floating loot in the picture: one voxel barrel, crate or chest per piece of the sim (sim/loot.js), riding and tilting with the waves, with a
// ring of foam now and then to catch the eye. Remembers when the local captain's hold was too full to haul one in, for the HUD.
// Hand-rolled on purpose instead of the engine's pickups: the takers are hulls, not walking characters, and loot floats on the shared wave sum, not at a fixed lift above ground
import { waveSample } from '../sim/waves.js';
import { buildLoot } from '../picture/lootModel.js';
import { seaClock } from './clock.js';

/** @param {any} engine @param {{ sea: any, fx: any }} deps */
export function createLoot(engine, { sea, fx }) {
  const loot = sea.loot;
  /** @type {Map<any, { mesh: any, glint: number }>} */ const drawn = new Map();
  const s = { h: 0, gx: 0, gz: 0 };
  const state = { fullAt: -10 };
  engine.events.on('loot:full', ({ actor }) => { if (actor === sea.ships.local) state.fullAt = engine.time.now('real'); });

  function sync() {
    for (const [piece, d] of drawn) {
      if (loot.list.includes(piece)) continue;
      engine.scene.remove(d.mesh);
      d.mesh.geometry.dispose();
      drawn.delete(piece);
    }
    for (const piece of loot.list) {
      if (drawn.has(piece)) continue;
      const mesh = buildLoot(piece.kind, engine.picture.materials.voxel);
      mesh.name = piece.id;
      engine.scene.add(mesh);
      drawn.set(piece, { mesh, glint: engine.random.next() * 2 });
      place(piece, mesh, seaClock.now(engine));
    }
  }
  engine.events.on('loot:add', sync);

  function place(piece, mesh, t) {
    waveSample(engine.weather, piece.x, piece.z, t, s);
    const at = (x, z) => sea.whirl.lift(x, z, t), lift = at(piece.x, piece.z);
    s.gx += at(piece.x + 0.5, piece.z) - at(piece.x - 0.5, piece.z);
    s.gz += at(piece.x, piece.z + 0.5) - at(piece.x, piece.z - 0.5);
    mesh.position.set(piece.x, s.h + lift - 0.15, piece.z);
    mesh.rotation.set(Math.atan(s.gz) * 0.9, piece.yaw, -Math.atan(s.gx) * 0.9, 'YXZ');
  }

  /** After the sim's step: foam rings that catch the eye @param {number} dt */
  function fixed(dt) {
    sync();
    for (const [piece, d] of drawn) {
      d.glint -= dt;
      if (d.glint > 0) continue;
      d.glint = 1.6;
      for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; fx.foam(piece.x + Math.cos(a) * 1.1, piece.z + Math.sin(a) * 1.1, Math.cos(a) * 0.6, Math.sin(a) * 0.6); }
    }
  }

  function frame() {
    sync();
    const t = seaClock.now(engine);
    for (const [piece, d] of drawn) place(piece, d.mesh, t);
  }

  return { fixed, frame, state };
}
