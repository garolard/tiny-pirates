// The sea without a browser: sim/ runs on its own seeded random, wind, land and bags, as on the server (docs/design/online.md phase 1).
// Run: npm run test:sim
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSea } from '../../sim/index.js';
import { createRandom } from '../../sim/rand.js';
import { createWind } from '../../sim/wind.js';
import { createLand } from '../../sim/land.js';
import { COLLIDERS } from '../../sim/coast.js';
import { createBag } from '../../sim/bag.js';
import { safeWaters } from '../../sim/ports.js';
import { hostile } from '../../sim/ships.js';

const DT = 1 / 30;

/** A sea on plain JS, with every event recorded */
function makeSea({ seed = 7, fleet, land = createLand() } = {}) {
  let t = 0;
  const subs = {}, log = [];
  const events = {
    on: (name, fn) => (subs[name] ||= []).push(fn),
    emit: (name, data) => { log.push([name, data]); for (const fn of subs[name] || []) fn(data); },
  };
  const random = createRandom(seed);
  const weather = { current: { wind: 1 } };
  const wind = createWind({ random, strength: () => weather.current.wind });
  const bags = new Map();
  const env = { random, now: () => t, dt: () => DT, weather, wind, events, land,
    bag: actor => bags.get(actor) ?? bags.set(actor, createBag()).get(actor) };
  const sea = createSea(env, fleet ? { fleet } : {});
  const step = seconds => { for (let i = 0; i < seconds / DT; i++) { wind.advance(DT); t += DT; sea.fixed(DT); } };
  return { sea, env, step, log, bags, get time() { return t; } };
}

const count = (log, name) => log.filter(([n]) => n === name).length;

test('ten minutes of sea: the fleet patrols, fights a sloop out at sea and is kept up', () => {
  const w = makeSea();
  w.sea.battle.setup('Ana');
  w.sea.loot.setup();
  assert.equal(w.sea.ships.list.filter(s => s.team === 'enemy').length, 5);
  // the sloop waits on the middle channel, out of safe waters, where patrols pass
  const sloop = w.sea.ships.get('player');
  Object.assign(sloop, { x: -60, z: 30, anchored: false, sail: 0 });
  w.step(600);
  const fired = count(w.log, 'ship:fire'), hits = count(w.log, 'ship:hit');
  assert.ok(fired > 0, `enemies fired (${fired})`);
  assert.ok(hits > 0, `balls hit something (${hits})`);
  const afloat = w.sea.ships.list.filter(s => s.team === 'enemy' && s.alive).length;
  assert.ok(afloat >= 4 && afloat <= 5, `the fleet is kept near its size (${afloat})`);
  for (const sh of w.sea.ships.list) {
    assert.ok(Number.isFinite(sh.x) && Number.isFinite(sh.z) && Number.isFinite(sh.heave), `${sh.id} stays finite`);
    assert.ok(Math.hypot(sh.x, sh.z) < 470, `${sh.id} stays on the sea`);
  }
});

test('the same seed sails the same sea', () => {
  const run = () => {
    const w = makeSea({ seed: 99 });
    w.sea.battle.setup();
    w.step(60);
    return JSON.stringify(w.sea.ships.save());
  };
  assert.equal(run(), run());
});

test('full PvP: a captain can hit another captain but not itself; enemies spare each other', () => {
  const w = makeSea({ fleet: () => 0 });
  w.sea.battle.setup();
  const a = w.sea.ships.get('player');
  const b = w.sea.battle.moor('bea', 'Bea');
  Object.assign(a, { x: 0, z: 60, h: 0, anchored: true, speed: 0 });
  Object.assign(b, { x: 25, z: 60, h: 0, anchored: true, speed: 0 });
  const { x, z } = b;
  assert.equal(w.sea.ops['ship.fire'].can({ ship: 'player', x, z }, 'bea'), 'notYours');
  assert.equal(w.sea.ops['ship.fire'].can({ ship: 'player', x, z }, 'player'), true);
  w.sea.ops['ship.fire'].run({ ship: 'player', x, z }, 'player');
  w.step(4);
  const hitBea = w.log.filter(([n, d]) => n === 'ship:hit' && d.id === 'bea' && d.by === 'player');
  assert.ok(hitBea.length > 0, 'the broadside hit the other captain');
  assert.ok(!w.log.some(([n, d]) => n === 'ship:hit' && d.id === 'player'), 'never its own ship');
  assert.equal(hostile({ team: 'enemy' }, { team: 'enemy' }), false, 'enemies spare enemies');
  assert.equal(hostile(null, b), true, 'shore guns fire on captains');
});

test('a sunk captain respawns moored in a safe port with half a hull and an empty hold', () => {
  const w = makeSea({ fleet: () => 0 });
  w.sea.battle.setup();
  w.env.bag('player').change('gold', 50);
  w.env.bag('player').change('rum', 3);
  const sh = w.sea.ships.get('player');
  Object.assign(sh, { x: 0, z: 80, anchored: false });
  w.sea.ships.damage(sh, 500, 'test');
  w.step(8);
  const again = w.sea.ships.get('player');
  assert.ok(again.alive && again.anchored);
  assert.equal(again.hp, again.maxHp / 2);
  assert.ok(safeWaters(again.x, again.z));
  assert.equal(w.env.bag('player').list().length, 0);
});

test('a captain hauls in floating cargo; another cannot take a piece the first threw until it is clear', () => {
  const w = makeSea({ fleet: () => 0 });
  w.sea.battle.setup();
  const sh = w.sea.ships.get('player');
  Object.assign(sh, { x: 0, z: 70, h: 0, anchored: false, sail: 0, speed: 0 });
  const piece = w.sea.loot.add({ kind: 'crate', goods: { silk: 1 }, x: 0, z: 70 + sh.length * 0.3 });
  w.step(DT * 2);
  assert.equal(w.sea.loot.get(piece.id), null);
  assert.equal(w.env.bag('player').count('silk'), 1);
  assert.equal(w.sea.ops['hold.jettison'].can({ item: 'silk' }, 'player'), true);
  const id = w.sea.ops['hold.jettison'].run({ item: 'silk' }, 'player');
  w.step(1);
  assert.ok(w.sea.loot.get(id), 'still floating astern while the ship is close');
});

test('ports trade only with a captain moored at them', () => {
  const w = makeSea({ fleet: () => 0 });
  w.sea.battle.setup();
  const sh = w.sea.ships.get('player');
  const port = w.sea.ports.mooredAt(sh);
  assert.ok(port, 'a new sloop starts moored');
  w.env.bag('player').change('gold', 100);
  const item = port.stocks.find(s => s !== 'planks') ?? 'planks';
  assert.equal(w.sea.ops['port.buy'].can({ port: port.id, item, n: 1 }, 'player'), true);
  assert.equal(w.sea.ops['port.buy'].can({ port: port.id, item, n: 1 }, 'bea'), 'notMoored');
  w.sea.ops['port.buy'].run({ port: port.id, item, n: 1 }, 'player');
  assert.equal(w.env.bag('player').count(item), 1);
});

test('the harbor gun fires on an exposed sloop and holds fire behind cover', () => {
  const shots = land => {
    const w = makeSea({ fleet: () => 0, land });
    w.sea.ships.spawn({ id: 'ana', kind: 'sloop', team: 'player', captain: 'ana', name: 'Ana', x: 0, z: 0, h: Math.PI, anchored: true });
    w.step(6);
    return w.log.filter(([n, d]) => n === 'ball:launch' && d.shore).length;
  };
  assert.ok(shots(createLand()) > 0, 'the gun fires on the open water');
  // a wall between the harbor gun and the sloop (the browser check this replaced: tests/specs/batteries.mjs)
  assert.equal(shots(createLand([...COLLIDERS, { shape: 'box', x: 4, z: -5, size: [2, 8, 8], y: 0 }])), 0);
});
