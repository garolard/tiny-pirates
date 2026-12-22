// The shared sea keeps captains and the world, and wakes (docs/design/online.md phase 5). Run: npm run test:sim
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRACE } from '../../worker/room.js';
import { makeRoom, join, duel, broadsides, openWater, haul, snaps, bagSent } from './rooms.mjs';

test('a captain leaves in port and comes back, even to a restarted sea, with the same gold, hold, hull and sinks', () => {
  const w = makeRoom();
  const a = join(w.room, 'ca', 'Ana');
  w.room.sea.loot.clear();
  haul(w, 'ca', { gold: 77, silk: 2 });
  const sh = w.room.sea.ships.get('ca');
  sh.hp = 64;
  w.room.leave(a.c);
  assert.equal(w.room.sea.ships.get('ca'), null, 'in safe waters the sloop leaves at once');
  assert.deepEqual(w.store.rows.get('ca').bag, { gold: 77, silk: 2 });
  // the same room
  const again = join(w.room, 'ca', 'Ana');
  w.run(0.2);
  assert.deepEqual(bagSent(again.l), { gold: 77, silk: 2 });
  assert.equal(w.room.sea.ships.get('ca').hp, 64);
  w.room.leave(again.c);
  // a new room on the same store (the object slept, or a deploy)
  const w2 = makeRoom({ store: w.store, at: w.ms + 3600_000 });
  const back = join(w2.room, 'ca', 'Ana');
  w2.run(0.2);
  assert.deepEqual(bagSent(back.l), { gold: 77, silk: 2 });
  assert.equal(w2.room.sea.ships.get('ca').hp, 64);
});

test('disconnect grace: a sloop at sea stays anchored and open to fire for 30 s; its captain can take it back; then it leaves', async () => {
  const w = makeRoom();
  const { a, b, A, B } = await duel(w);
  A.shield = 0; B.shield = 0;
  B.anchored = false; B.sail = 1;
  w.room.leave(b.c);
  assert.ok(w.room.sea.ships.get('cb'), 'still at sea');
  assert.equal(B.anchored, true, 'anchored');
  const hp = B.hp;
  broadsides(w, a, B, 6);
  assert.ok(B.hp < hp, 'it can be hit');
  // back within the grace: the same sloop, where it was
  const at = { x: B.x, z: B.z, hp: B.hp };
  const again = join(w.room, 'cb', 'Bea');
  assert.equal(w.room.away.size, 0);
  assert.equal(w.room.sea.ships.get('cb'), B, 'the same hull');
  assert.deepEqual({ x: B.x, z: B.z, hp: B.hp }, at);
  // gone again, and this time past the grace
  w.room.leave(again.c);
  w.run(GRACE - 1);
  assert.ok(w.room.sea.ships.get('cb'), 'still waiting');
  w.run(2);
  assert.equal(w.room.sea.ships.get('cb'), null, 'gone after the grace');
  assert.equal(w.store.rows.get('cb').hp, Math.round(B.hp * 100) / 100);
});

test('a waiting sloop that is sunk spills, wakes in port and leaves; its captain returns with half a hull and an empty hold', async () => {
  const w = makeRoom();
  const { a, b, A, B } = await duel(w);
  w.room.sea.loot.clear();
  haul(w, 'cb', { gold: 40, rum: 3 });
  A.shield = 0; B.shield = 0;
  w.room.leave(b.c);
  broadsides(w, a, B, 60);
  assert.equal(B.alive, false);
  assert.ok(w.room.sea.loot.list.length >= 2, 'the hold spilled');
  w.run(9);
  assert.equal(w.room.sea.ships.get('cb'), null, 'woke in port and left');
  assert.deepEqual(w.store.rows.get('cb'), { ...w.store.rows.get('cb'), bag: {}, hp: 50 });
  assert.equal(w.store.rows.get('ca').sinks, 1, 'the sinker\'s sink is saved');
});

test('a deploy mid-fight: the new room has the same sea, and each captain that reconnects gets its sloop back where it was', async () => {
  const w = makeRoom({ fleet: () => 2 });
  const { a, b, A, B } = await duel(w);
  w.room.sea.loot.clear();
  haul(w, 'ca', { gold: 12 });
  w.run(31);   // the world row is written every 30 s
  haul(w, 'cb', { rum: 2 });   // after its row was last written: the world row carries it
  w.run(30);
  const rowA = w.store.world.row.ships.ships.find(s => s.id === 'ca');   // where the last world row has it
  const was = { A: { x: rowA.x, z: rowA.z, hp: rowA.hp }, enemies: w.room.sea.ships.list.filter(s => s.team === 'enemy').map(s => s.id).sort(), t: w.room.report().seaSeconds };
  // the old object dies without a goodbye (no save); a new one starts 4 s later
  const w2 = makeRoom({ fleet: () => 2, store: w.store, at: w.ms + 4000 });
  assert.equal(w2.room.away.size, 2, 'both sloops wait for their captains');
  assert.deepEqual(w2.room.sea.ships.list.filter(s => s.team === 'enemy').map(s => s.id).sort(), was.enemies, 'the same fleet');
  assert.ok(w2.room.report().seaSeconds >= was.t + 4, 'the clock moved on');
  const a2 = join(w2.room, 'ca', 'Ana');
  const A2 = w2.room.sea.ships.get('ca');
  assert.deepEqual({ x: A2.x, z: A2.z, hp: A2.hp }, was.A, 'the same place and hull');
  w2.run(0.2);
  assert.deepEqual(bagSent(a2.l), { gold: 12 });
  // the captain who did not come back: its sloop leaves after the grace, and its row keeps the late haul
  w2.run(GRACE + 1);
  assert.equal(w2.room.sea.ships.get('cb'), null);
  assert.deepEqual(w.store.rows.get('cb').bag, { rum: 2 });
  assert.ok(w2.room.sea.ships.get('ca'));
});

test('a long sleep: the clock, sky and wind move on, waiting sloops are gone, and a fresh fleet puts out for the next captain', async () => {
  const w = makeRoom({ fleet: () => 2 });
  const { b } = await duel(w);
  w.room.leave(b.c);
  w.room.save();
  const before = w.store.world.row;
  const w2 = makeRoom({ fleet: () => 2, store: w.store, at: w.ms + 600_000 });
  assert.equal(w2.room.away.size, 0);
  assert.equal(w2.room.sea.ships.get('cb'), null);
  assert.equal(w2.room.sea.ships.list.filter(s => s.team === 'enemy').length, 0, 'the old fleet is gone');
  assert.ok(w2.room.report().seaSeconds >= before.t + 600);
  join(w2.room, 'cc');
  assert.equal(w2.room.sea.ships.list.filter(s => s.team === 'enemy').length, 2, 'a fresh fleet');
  // the same in one object that only paused: the timer restarts with the next join
  const w3 = makeRoom({ fleet: () => 2 });
  const c = join(w3.room, 'ca');
  w3.run(1);
  w3.room.leave(c.c);
  const t0 = w3.room.report().seaSeconds;
  w3.advance(300_000);
  join(w3.room, 'ca');
  assert.ok(w3.room.report().seaSeconds >= t0 + 300, 'fast-forwarded on the join');
});

test('writes stay inside the free plan: a captain sailing ten minutes writes its row at most once a minute, the world every 30 s', async () => {
  const w = makeRoom({ fleet: () => 2, shoreGuns: true });
  const { a, A } = await duel(w);
  A.anchored = false; A.sail = 1;
  for (let i = 0; i < 20; i++) { A.ctrl.turn = i % 2 ? 0.5 : -0.5; w.run(30); }
  const { writes } = w.room.report();
  assert.ok(writes.world >= 19 && writes.world <= 21, `world ${writes.world}`);
  // two captains: each at most 10 timed writes plus their sinks and respawns
  assert.ok(writes.captains <= 2 * 11 + 10, `captains ${writes.captains}`);
});
