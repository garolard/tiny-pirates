// The Hellmouth through the room: short reach, slow reload, fires that burn the hull down (sim/weapons.js FIRE). Run: npm run test:sim
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS, FIRE } from '../../sim/weapons.js';
import { KINDS } from '../../sim/hulls.js';
import { reloadOf } from '../../sim/ships.js';
import { SHORE } from '../../sim/cannons.js';
import { PORTS } from '../../sim/ports.js';
import { makeRoom, duel, snaps } from './rooms.mjs';

const H = WEAPONS.hellmouth, others = Object.values(WEAPONS).filter(w => w !== H);
const BURN = FIRE.DAMAGE * FIRE.TICKS;   // hull points one fire takes
const fireAt = (a, x, z) => { a.say({ t: 'op', seq: 9, name: 'ship.fire', args: { ship: 'ca', x, z } }); return a.l.last('result'); };
const events = l => snaps(l).flatMap(m => m.ev ?? []);
/** A duel with A carrying the Hellmouth, B `d` meters off its beam */
async function burner(d = 14) {
  const w = makeRoom(), s = await duel(w);
  s.A.shield = 0; s.B.shield = 0; s.A.weapon = 'hellmouth'; s.B.x = s.A.x + d;
  return { w, ...s };
}

test('the closest range, the slowest reload and the most damage of any weapon', () => {
  const iron = 8;   // a cannonball's mean damage
  const shot = w => w.damage * iron + (w === H ? BURN : 0);
  for (const o of others) {
    assert.ok(H.range.max < o.range.max && H.reload > o.reload);
    assert.ok(shot(H) > 2 * shot(o), 'a shot');
    assert.ok(shot(H) / H.reload >= shot(o) / o.reload, 'and no less over time, reload counted');
  }
  for (const kind of ['sloop', 'brigantine', 'flagship']) {
    const own = reloadOf({ kind, weapon: 'hellmouth' });
    assert.ok(own > SHORE.RELOAD && Object.values(KINDS).every(k => own > k.reload), kind);
  }
});

test('a volley sets the hull on fire; it burns after the hits, to the captain\'s credit, until the fires are out', async () => {
  const { w, a, A, B } = await burner();
  B.hp = B.maxHp = 1000;
  assert.equal(fireAt(a, B.x, B.z).ok, true);
  assert.ok(Math.abs(Math.max(...Object.values(A.reload)) - reloadOf(A)) < 0.1);
  w.run(1.8);   // every shot has landed or burned out
  const lit = events(a.l).filter(([n, d]) => n === 'ball:end' && d.kind === 'hit').length;
  assert.ok(lit > 0, 'hits');
  assert.equal(B.fires.length, lit, 'one fire a hit, and they add up');
  assert.equal(snaps(a.l).at(-1).ships.find(s => s[0] === 'cb')[17], lit, 'the captains near it are told');
  w.run(FIRE.EVERY * FIRE.TICKS + 1);
  assert.equal(B.fires.length, 0, 'burned out');
  const ticks = events(a.l).filter(([n, d]) => n === 'ship:hit' && d.burn);
  assert.ok(ticks.length >= FIRE.TICKS, `${ticks.length} ticks`);
  assert.ok(ticks.every(([, d]) => d.by === 'ca'));
  assert.ok(Math.abs(ticks.reduce((n, [, d]) => n + d.amount, 0) - lit * BURN) < 1e-6);
  const end = B.hp;
  w.run(3);
  assert.equal(B.hp, end);
});

test('a ship can burn down after the shooting stopped, and the sink is the shooter\'s', async () => {
  const { w, a, A, B } = await burner();
  B.hp = 30;
  fireAt(a, B.x, B.z);
  w.run(1.8);
  assert.ok(B.alive && B.fires.length > 0);
  A.weapon = 'cannon';
  w.run(FIRE.TICKS + 1);
  assert.equal(B.alive, false);
  assert.equal(B.fires.length, 0);
  assert.equal(events(a.l).find(([n]) => n === 'ship:sunk')[1].credit, 'ca');
});

test('nothing lands beyond its reach, however far it is aimed', async () => {
  const { w, a, A, B } = await burner(40);
  fireAt(a, B.x, B.z);
  w.run(3);
  assert.equal(B.hp, 100);
  assert.equal(B.fires.length, 0);
  const ends = events(a.l).filter(([n]) => n === 'ball:end');
  assert.equal(ends.length, A.guns.length / 2);
  for (const [, d] of ends) assert.ok(Math.hypot(d.x - A.x, d.z - A.z) < H.range.max + 8, `${d.kind} at ${Math.hypot(d.x - A.x, d.z - A.z)}`);
});

test('safe waters put the fires out, and the spawn shield lights none', async () => {
  const { w, a, B } = await burner();
  B.shield = 60;
  fireAt(a, B.x, B.z);
  w.run(2);
  assert.equal(B.hp, 100);
  assert.equal(B.fires.length, 0);
  B.shield = 0;
  w.room.sea.ships.ignite(B, 'ca');
  w.run(1.5);
  assert.equal(B.hp, 100 - FIRE.DAMAGE);
  Object.assign(B, PORTS[0].anchor);
  w.run(3);
  assert.equal(B.hp, 100 - FIRE.DAMAGE);
  assert.equal(B.fires.length, 0);
});
