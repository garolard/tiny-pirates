// The armory and the Cluckerbuss through the room (sim/weapons.js, sim/ports.js port.fit). Run: npm run test:sim
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, HENS } from '../../sim/weapons.js';
import { mooredAt } from '../../sim/ports.js';
import { makeRoom, join, duel, broadsides, haul, snaps, bagSent } from './rooms.mjs';

const PRICE = WEAPONS.cluckerbuss.price;
const ship = (w, id) => w.room.sea.ships.get(id);
const fit = (w, a, weapon = 'cluckerbuss') => {
  a.say({ t: 'op', seq: 1, name: 'port.fit', args: { port: mooredAt(ship(w, a.c.id))?.id ?? 'gull', weapon } });
  return a.l.last('result');
};
/** The guns a captain was last told its own ship has */
const gunsSent = (l, id) => snaps(l).at(-1).ships.find(s => s[0] === id)[15] || 'cannon';

test('the armory: gold for new guns, moored only, once, and only what it sells', () => {
  const w = makeRoom();
  const a = join(w.room, 'ca');
  w.room.sea.loot.clear();
  assert.equal(fit(w, a).code, 'noGold');
  haul(w, 'ca', { gold: PRICE * 2 + 5 });
  assert.equal(fit(w, a, 'cannon').code, 'notSold');
  assert.equal(fit(w, a, 'constructor').code, 'notSold');
  ship(w, 'ca').anchored = false;
  assert.equal(fit(w, a).code, 'notMoored');
  ship(w, 'ca').anchored = true;
  assert.equal(fit(w, a).ok, true);
  assert.equal(fit(w, a).code, 'fitted');
  w.run(0.1);
  assert.deepEqual(bagSent(a.l), { gold: PRICE + 5 });
  assert.equal(gunsSent(a.l, 'ca'), 'cluckerbuss');
  assert.equal(w.store.rows.get('ca').weapon, 'cluckerbuss', 'written at once');
});

test('hens replace the cannonballs, hit softer, and slow the crew they land on', async () => {
  const w = makeRoom();
  const { a, A, B } = await duel(w);
  A.shield = 0; B.shield = 0; A.weapon = 'cluckerbuss';
  const sound = B.hp;
  a.say({ t: 'op', seq: 9, name: 'ship.fire', args: { ship: 'ca', x: B.x, z: B.z } });
  for (let i = 0; i < 90 && !B.hens; i++) w.run(1 / 30);
  assert.ok(B.hens > 0, 'hens on deck');
  const hurt = sound - B.hp;   // one hen, or two that landed in the same step
  assert.ok(hurt > 0 && hurt <= 2 * 10 * WEAPONS.cluckerbuss.damage, `softer than iron (${hurt})`);
  const launched = snaps(a.l).flatMap(m => m.ev ?? []).filter(([n]) => n === 'ball:launch');
  assert.equal(launched.length, A.guns.length / 2);
  assert.ok(launched.every(([, d]) => d.shot === 'hen'));
  w.run(1.5);   // the rest of the volley is over
  assert.ok(B.hens > 0);
  B.reload['1'] = 2;
  const before = B.hens;
  w.run(1);
  assert.ok(Math.abs(B.reload['1'] - (2 - HENS.RELOAD)) < 0.05, `half the reload pace (${B.reload['1']})`);
  assert.ok(B.hens < before);
  w.run(HENS.SECONDS);
  assert.equal(B.hens, 0, 'all caught');
});

test('a hen that falls short skips off the water, twice at most, and the captains near it are told', async () => {
  const w = makeRoom();
  const { a, A, B } = await duel(w);
  A.shield = 0; A.weapon = 'cluckerbuss'; B.x += 200;
  a.say({ t: 'op', seq: 9, name: 'ship.fire', args: { ship: 'ca', x: A.x + 20, z: A.z } });
  w.run(7);
  const ev = snaps(a.l).flatMap(m => m.ev ?? []);
  const ends = ev.filter(([n]) => n === 'ball:end');
  assert.equal(ends.length, A.guns.length / 2);
  for (const [, end] of ends) {
    const skips = ev.filter(([n, d]) => n === 'ball:skip' && d.id === end.id).length;
    assert.ok(end.kind === 'splash' ? skips === 2 : skips <= 2, `${end.kind} after ${skips} skips`);
  }
  assert.ok(ev.some(([n]) => n === 'ball:skip'));
});

test('safe waters and the spawn shield keep hens off the deck', async () => {
  const w = makeRoom();
  const { a, A, B } = await duel(w);
  A.shield = 0; A.weapon = 'cluckerbuss'; B.shield = 60;
  broadsides(w, a, B, 6);
  assert.equal(B.hp, 100);
  assert.equal(B.hens, 0);
});

test('a sunk ship loses its guns: iron cannons on waking, in the row while it sinks, and for the captains who see it', async () => {
  const w = makeRoom();
  const { a, b, A, B } = await duel(w);
  A.shield = 0; B.shield = 0; B.weapon = 'cluckerbuss';
  broadsides(w, a, B, 60);
  assert.equal(B.alive, false);
  assert.equal(w.store.rows.get('cb').weapon, 'cannon', 'a captain who quits while sinking keeps nothing');
  w.run(9);
  assert.equal(ship(w, 'cb').alive, true);
  assert.equal(ship(w, 'cb').weapon, 'cannon');
  assert.equal(gunsSent(b.l, 'cb'), 'cannon');
});

test('fitted guns survive leaving, a restart, and a crash right after they were bought', () => {
  const w = makeRoom();
  const a = join(w.room, 'ca');
  w.room.sea.loot.clear();
  haul(w, 'ca', { gold: PRICE });
  w.run(31);                        // the world row still has iron cannons
  assert.equal(w.store.world.row.ships.ships.find(s => s.id === 'ca').weapon, 'cannon');
  assert.equal(fit(w, a).ok, true);
  w.advance(10);
  // the object dies without a goodbye: gold and guns both come from the captain's newer row
  const crashed = makeRoom({ store: w.store, at: w.ms + 4000 });
  const back = join(crashed.room, 'ca');
  crashed.run(0.2);
  assert.equal(ship(crashed, 'ca').weapon, 'cluckerbuss');
  assert.deepEqual(bagSent(back.l), {});
  crashed.room.leave(back.c);
  const later = makeRoom({ store: w.store, at: crashed.ms + 3600_000 });
  join(later.room, 'ca');
  assert.equal(ship(later, 'ca').weapon, 'cluckerbuss');
});

test('a captain\'s row from before there were weapons has iron cannons', () => {
  const w = makeRoom();
  w.store.rows.set('ca', { name: 'Ana', bag: {}, hp: 80, sinks: 0, lastSeen: 1 });
  join(w.room, 'ca');
  assert.equal(ship(w, 'ca').weapon, 'cannon');
});
