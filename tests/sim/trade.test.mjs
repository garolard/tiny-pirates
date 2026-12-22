// The shared sea's market, repairs and loot through the room (docs/design/online.md phase 4). Run: npm run test:sim
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRoom, join, duel, broadsides, openWater, haul, snaps, bagSent } from './rooms.mjs';

test('two captains touch one crate in the same step: exactly one hauls it in', async () => {
  const w = makeRoom();
  const { a, b, A, B } = await duel(w);
  w.room.sea.loot.clear();
  // the crate between the two hulls, touching both
  Object.assign(B, { x: A.x + A.beam + 0.5 });
  const piece = w.room.sea.loot.add({ kind: 'crate', goods: { silk: 1 }, x: (A.x + B.x) / 2, z: A.z });
  w.run(0.5);
  assert.equal(w.room.sea.loot.get(piece.id), null, 'taken');
  const silk = [bagSent(a.l)?.silk ?? 0, bagSent(b.l)?.silk ?? 0];
  assert.deepEqual(silk.sort(), [0, 1], `one bag got the silk (${silk})`);
  // only the taker hears its haul, and both are told the piece is gone
  const takers = [a, b].filter(x => snaps(x.l).some(m => m.ev?.some(([n]) => n === 'loot:take')));
  assert.equal(takers.length, 1);
  for (const id of ['ca', 'cb']) assert.ok(!w.room.captains.get(id).loot.has(piece.id), 'nobody is left thinking it floats');
});

test('loot reaches the captains near it: whole when it comes in view, positions each second, gone when out of view', async () => {
  const w = makeRoom();
  const { a, A } = await duel(w);
  // the flotsam stays (the join's snapshot already told of the pieces by the port): only these two are watched
  const near = w.room.sea.loot.add({ kind: 'chest', goods: { gold: 5 }, x: A.x + 40, z: A.z });
  const far = w.room.sea.loot.add({ kind: 'crate', goods: { rum: 1 }, x: A.x + 400, z: A.z });
  w.run(1.2);
  const added = snaps(a.l).flatMap(m => m.lootAdd ?? []).filter(p => p[0] === near.id || p[0] === far.id);
  assert.deepEqual(added.map(p => p[0]), [near.id], 'only the piece in view');
  assert.equal(added[0][1], 'chest');
  assert.ok(snaps(a.l).some(m => m.lootAt?.some(p => p[0] === near.id)), 'its position refreshed');
  A.x += 300;
  w.run(0.2);
  assert.ok(snaps(a.l).some(m => m.lootGone?.includes(near.id)));
  assert.ok(snaps(a.l).flatMap(m => m.lootAdd ?? []).some(p => p[0] === far.id), 'the far piece comes in view');
});

test('the market and the shipwright through room.message: sell, buy, repair, a plank patch, and refusals', async () => {
  const { PORTS, sellPrice, buyPrice } = await import('../../sim/ports.js');
  const w = makeRoom();
  const a = join(w.room, 'ca');
  const sh = w.room.sea.ships.get('ca');
  const p = PORTS.find(q => Math.hypot(sh.x - q.anchor.x, sh.z - q.anchor.z) < 14);
  assert.ok(p, 'moored at a port');
  w.room.sea.loot.clear();
  const op = (seq, name, args) => { a.say({ t: 'op', seq, name, args }); return a.l.last('result'); };
  // nothing to sell, no gold to buy with
  assert.equal(op(1, 'port.sell', { port: p.id, item: 'silk', n: 1 }).code, 'notInHold');
  assert.equal(op(2, 'port.buy', { port: p.id, item: p.stocks[1], n: 1 }).code, 'noGold');
  // a haul of silk, sold here
  w.room.sea.loot.add({ kind: 'crate', goods: { silk: 3 }, x: sh.x, z: sh.z });
  w.run(0.3);
  assert.equal(bagSent(a.l).silk, 3, 'the haul is sent');
  const sold = op(3, 'port.sell', { port: p.id, item: 'silk', n: 3 });
  assert.equal(sold.ok, true);
  assert.equal(sold.value, sellPrice(p, 'silk') * 3);
  w.run(0.1);
  assert.deepEqual(bagSent(a.l), { gold: sellPrice(p, 'silk') * 3 });
  // buy planks, then patch the hull with one; the shipwright does the rest
  const cost = buyPrice(p, 'planks');
  assert.equal(op(4, 'port.buy', { port: p.id, item: 'planks', n: 2 }).ok, true);
  sh.hp = 30;
  assert.equal(op(5, 'ship.repair', {}).value, 20);
  assert.equal(op(6, 'port.repair', { port: p.id, amount: 10 }).value, 10 * p.yard);
  w.run(0.1);
  assert.deepEqual(bagSent(a.l), { gold: sellPrice(p, 'silk') * 3 - cost * 2 - 10 * p.yard, planks: 1 });
  assert.equal(sh.hp, 60);
  // away from the port, trade is refused
  Object.assign(sh, { anchored: false });
  assert.equal(op(8, 'port.sell', { port: p.id, item: 'planks', n: 1 }).code, 'notMoored');
});

test('a full hold is refused at the market', async () => {
  const { PORTS } = await import('../../sim/ports.js');
  const w = makeRoom();
  const a = join(w.room, 'ca');
  const sh = w.room.sea.ships.get('ca');
  const p = PORTS.find(q => Math.hypot(sh.x - q.anchor.x, sh.z - q.anchor.z) < 14);
  w.room.sea.loot.clear();
  w.room.sea.loot.add({ kind: 'chest', goods: { gold: 5000 }, x: sh.x, z: sh.z });
  for (let i = 0; i < 4; i++) w.room.sea.loot.add({ kind: 'crate', goods: { silk: 5 }, x: sh.x, z: sh.z });
  w.run(0.3);
  assert.equal(bagSent(a.l).silk, 20);
  a.say({ t: 'op', seq: 1, name: 'port.buy', args: { port: p.id, item: 'planks', n: 1 } });
  assert.equal(a.l.last('result').code, 'holdFull');
});

test('a sunk captain spills the whole hold as crates and half the gold as a chest; the sinker can haul it in', async () => {
  const w = makeRoom();
  const { a, b, A, B } = await duel(w);
  w.room.sea.loot.clear();
  // B carries 101 gold, 7 rum and 2 silk
  for (const goods of [{ gold: 101 }, { rum: 7 }, { silk: 2 }]) w.room.sea.loot.add({ kind: 'crate', goods, x: B.x, z: B.z });
  w.run(0.3);
  assert.deepEqual(bagSent(b.l), { gold: 101, rum: 7, silk: 2 });
  A.shield = 0; B.shield = 0;
  broadsides(w, a, B, 60);
  assert.equal(B.alive, false);
  const spilled = w.room.sea.loot.list;
  const total = item => spilled.reduce((n, p) => n + (p.goods[item] ?? 0), 0);
  assert.equal(total('gold'), 50, 'half the gold, rounded down');
  assert.equal(total('rum'), 7);
  assert.equal(total('silk'), 2);
  assert.ok(spilled.filter(p => !p.goods.gold).every(p => Object.values(p.goods).every(n => n <= 5)), 'crates of at most five');
  assert.ok(spilled.some(p => p.kind === 'barrel' && p.goods.rum), 'rum floats in barrels');
  // the wreck goes under; B wakes with nothing, A sails through the spill
  w.run(8);
  assert.deepEqual(bagSent(b.l), {});
  for (const p of [...spilled]) { Object.assign(A, { x: p.x, z: p.z }); w.run(0.1); }
  assert.deepEqual(bagSent(a.l), { gold: 50, rum: 7, silk: 2 });
});

