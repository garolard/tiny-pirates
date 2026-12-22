// Shared by the room's Node tests (tests/sim/*.test.mjs): a room on a hand-moved clock, fake captain links, two captains at sea.
import { createRoom, memoryCounter, memoryStore } from '../../worker/room.js';

/** A room on a clock we move by hand */
export function makeRoom({ counts = {}, fleet = () => 0, shoreGuns = false, store = memoryStore(), at = Date.UTC(2026, 11, 21, 12) } = {}) {
  let ms = at;
  const storage = memoryCounter(counts);
  const room = createRoom({ now: () => ms, seed: 3, storage, store, fleet, shoreGuns });
  const run = seconds => { for (let i = 0; i < seconds * 60; i++) { ms += 1000 / 60; room.tick(); } };
  const advance = msMore => { ms += msMore; };
  return { room, run, advance, storage, store, get ms() { return ms; } };
}

/** A captain's link that keeps what it was sent */
export function link() {
  const l = { got: [], closed: null, send: text => l.got.push(JSON.parse(text)), close: (code, reason) => { l.closed = { code, reason }; } };
  l.last = type => l.got.filter(m => m.t === type).at(-1);
  return l;
}

export function join(room, id, name = id) {
  const l = link();
  const r = room.join({ id, name, link: l });
  return { l, r, c: r.ok ? r.captain : null, say: msg => room.message(r.captain, JSON.stringify(msg)) };
}

/** Open water away from ports, batteries and land, with room for two sloops side by side */
export async function openWater() {
  const { safeWaters } = await import('../../sim/ports.js');
  const { createLand } = await import('../../sim/land.js');
  const { ROUTES } = await import('../../sim/routes.js');
  const land = createLand();
  for (const [x, z] of ROUTES.flat()) {
    const clear = [[0, 0], [24, 0], [-24, 0], [0, 24], [0, -24]].every(([dx, dz]) => !land.overlap([x + dx, 0.5, z + dz], { radius: 8 }) && !safeWaters(x + dx, z + dz));
    if (clear) return { x, z };
  }
  throw new Error('no open water');
}

/** A and B at sea, B 22 m off A's starboard beam, both anchored */
export async function duel(w) {
  const a = join(w.room, 'ca', 'Ana'), b = join(w.room, 'cb', 'Bea');
  const { x, z } = await openWater();
  const A = w.room.sea.ships.get('ca'), B = w.room.sea.ships.get('cb');
  Object.assign(A, { x, z, h: 0, anchored: true, speed: 0 });
  Object.assign(B, { x: x + 22, z, h: 0, anchored: true, speed: 0 });
  return { a, b, A, B };
}

/** A fires at B whenever its guns are ready, for up to `seconds` @returns the results of each request */
export function broadsides(w, a, B, seconds) {
  const results = [];
  for (let i = 0; i < seconds * 2 && B.alive; i++) {
    a.say({ t: 'op', seq: 100 + i, name: 'ship.fire', args: { ship: 'ca', x: B.x, z: B.z } });
    results.push(a.l.last('result'));
    w.run(0.5);
  }
  return results;
}

export const snaps = l => l.got.filter(m => m.t === 'snap');
/** The bag the captain was last sent */
export const bagSent = l => snaps(l).filter(m => m.bag).at(-1)?.bag;

/** Put goods in a captain's bag the way the sea does: a piece of loot under its hull */
export function haul(w, id, goods) {
  const sh = w.room.sea.ships.get(id);
  w.room.sea.loot.add({ kind: 'chest', goods, x: sh.x, z: sh.z });
  w.run(0.2);
}
