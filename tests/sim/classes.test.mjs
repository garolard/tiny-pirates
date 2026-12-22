// Bigger ships through the room (sim/hulls.js CLASSES, sim/ports.js port.ship). Run: npm run test:sim
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, HULLS, KINDS } from '../../sim/hulls.js';
import { mooredAt } from '../../sim/ports.js';
import { makeRoom, join, duel, broadsides, haul, snaps, bagSent } from './rooms.mjs';

const ship = (w, id) => w.room.sea.ships.get(id);
const buy = (w, a, kind) => {
  a.say({ t: 'op', seq: 1, name: 'port.ship', args: { port: mooredAt(ship(w, a.c.id))?.id ?? 'gull', kind } });
  return a.l.last('result');
};
const levelSent = (l, id) => snaps(l).at(-1).ships.find(s => s[0] === id)[16];

test('three ships, 500 then 2000, each with one more gun a side', () => {
  assert.deepEqual(CLASSES.map(c => c.price), [0, 500, 2000]);
  assert.deepEqual(CLASSES.map(c => HULLS[c.kind].guns), [4, 5, 6]);
});

test('the shipwright sells the next size only, moored, for gold; hull sound, weapon and cargo kept', () => {
  const w = makeRoom();
  const a = join(w.room, 'ca');
  w.room.sea.loot.clear();
  assert.equal(buy(w, a, 'brigantine').code, 'noGold');
  haul(w, 'ca', { gold: 2600, rum: 2 });
  const A = ship(w, 'ca');
  Object.assign(A, { hp: 20, weapon: 'cluckerbuss' });
  assert.equal(buy(w, a, 'flagship').code, 'tooBig');
  assert.equal(buy(w, a, 'galleon').code, 'notSold', "the enemy's kind");
  assert.equal(buy(w, a, 'sloop').code, 'owned');
  A.anchored = false;
  assert.equal(buy(w, a, 'brigantine').code, 'notMoored');
  A.anchored = true;
  assert.equal(buy(w, a, 'brigantine').value, 500);
  assert.equal(buy(w, a, 'brigantine').code, 'owned');
  assert.deepEqual([A.kind, A.hp, A.maxHp, A.weapon, A.guns.length], ['brigantine', 140, 140, 'cluckerbuss', 10]);
  assert.equal(buy(w, a, 'flagship').value, 2000);
  w.run(0.1);
  assert.deepEqual([A.kind, A.hp, A.guns.length], ['flagship', 180, 12]);
  assert.deepEqual(bagSent(a.l), { gold: 100, rum: 2 });
  assert.equal(levelSent(a.l, 'ca'), 2);
  assert.equal(w.store.rows.get('ca').ship, 'flagship', 'written at once');
});

test('a bigger ship fires a bigger broadside', async () => {
  for (const { kind } of CLASSES) {
    const w = makeRoom();
    const { a, A, B } = await duel(w);
    w.room.sea.ships.refit(A, kind); A.shield = 0; B.shield = 0;
    a.say({ t: 'op', seq: 9, name: 'ship.fire', args: { ship: 'ca', x: B.x, z: B.z } });
    w.run(1.5);
    const shots = snaps(a.l).flatMap(m => m.ev ?? []).filter(([n]) => n === 'ball:launch').length;
    assert.equal(shots, HULLS[kind].guns);
  }
});

test('sunk, the captain is back in a sloop with iron cannons, in the row while it sinks and on waking', async () => {
  const w = makeRoom();
  const { a, b, A, B } = await duel(w);
  A.shield = 0; B.shield = 0;
  w.room.sea.ships.refit(B, 'flagship'); B.weapon = 'cluckerbuss';
  broadsides(w, a, B, 90);
  assert.equal(B.alive, false);
  const row = w.store.rows.get('cb');
  assert.deepEqual([row.ship, row.weapon, row.hp], ['sloop', 'cannon', 50]);
  w.run(9);
  assert.deepEqual([ship(w, 'cb').kind, ship(w, 'cb').hp, ship(w, 'cb').guns.length], ['sloop', 50, 8]);
  assert.equal(levelSent(b.l, 'cb'), 0);
});

test('a bought ship survives leaving, a restart, and a crash right after it was bought, with its hull', () => {
  const w = makeRoom();
  const a = join(w.room, 'ca');
  w.room.sea.loot.clear();
  haul(w, 'ca', { gold: 500 });
  w.run(31);   // the world row still has the sloop
  assert.equal(buy(w, a, 'brigantine').ok, true);
  w.advance(10);
  const crashed = makeRoom({ store: w.store, at: w.ms + 4000 });
  const back = join(crashed.room, 'ca');
  crashed.run(0.2);
  assert.deepEqual([ship(crashed, 'ca').kind, ship(crashed, 'ca').hp], ['brigantine', 140]);
  assert.deepEqual(bagSent(back.l), {});
  ship(crashed, 'ca').hp = 130;   // more than a sloop has
  crashed.room.leave(back.c);
  const later = makeRoom({ store: w.store, at: crashed.ms + 3600_000 });
  join(later.room, 'ca');
  assert.deepEqual([ship(later, 'ca').kind, ship(later, 'ca').hp], ['brigantine', 130]);
});

test('every captain ship has a berth at every port, and rows from before (or broken) are sloops', () => {
  const w = makeRoom();
  for (let i = 0; i < 20; i++) {
    w.store.rows.set(`c${i}`, { name: 'A', bag: {}, hp: KINDS.flagship.hp, ship: 'flagship', sinks: 0, lastSeen: 1 });
    join(w.room, `c${i}`);
  }
  w.run(3);
  for (let i = 0; i < 20; i++) assert.ok(mooredAt(ship(w, `c${i}`)), `c${i} is still inside the buoys`);
  w.store.rows.set('old', { name: 'O', bag: {}, hp: 80, sinks: 0, lastSeen: 1 });
  w.store.rows.set('bad', { name: 'B', bag: {}, hp: 80, ship: 'galleon', sinks: 0, lastSeen: 1 });
  for (const id of ['old', 'bad']) { join(w.room, id); assert.equal(ship(w, id).kind, 'sloop'); }
});
