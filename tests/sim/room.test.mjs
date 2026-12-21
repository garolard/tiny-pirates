// The server's room without Cloudflare: fake links and a fake wall clock (docs/design/online.md phase 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoom, memoryCounter, captainIdOf, cleanName, BUDGET, CAP, CAP_SAVING, MAX_CAPTAINS, VIEW } from '../../worker/room.js';

/** A room on a clock we move by hand */
function makeRoom({ counts = {}, fleet = () => 0, shoreGuns = false } = {}) {
  let ms = Date.UTC(2026, 11, 21, 12);
  const storage = memoryCounter(counts);
  const room = createRoom({ now: () => ms, seed: 3, storage, fleet, shoreGuns });
  const run = seconds => { for (let i = 0; i < seconds * 60; i++) { ms += 1000 / 60; room.tick(); } };
  const advance = msMore => { ms += msMore; };
  return { room, run, advance, storage, get ms() { return ms; } };
}

/** A captain's link that keeps what it was sent */
function link() {
  const l = { got: [], closed: null, send: text => l.got.push(JSON.parse(text)), close: (code, reason) => { l.closed = { code, reason }; } };
  l.last = type => l.got.filter(m => m.t === type).at(-1);
  return l;
}

function join(room, id, name = id) {
  const l = link();
  const r = room.join({ id, name, link: l });
  return { l, r, c: r.ok ? r.captain : null, say: msg => room.message(r.captain, JSON.stringify(msg)) };
}

test('two captains join, get a welcome and see each other in snapshots, with names', () => {
  const w = makeRoom();
  const a = join(w.room, 'ca', 'Ana'), b = join(w.room, 'cb', 'Bea');
  assert.equal(a.l.got[0].t, 'welcome');
  assert.equal(a.l.got[0].id, 'ca');
  // put both in the same channel
  Object.assign(w.room.sea.ships.get('ca'), { x: 0, z: 80, h: 0, anchored: false });
  Object.assign(w.room.sea.ships.get('cb'), { x: 30, z: 80, h: 0, anchored: false });
  w.run(1);
  const snap = a.l.last('snap');
  assert.ok(snap.ships.some(s => s[0] === 'cb'));
  const added = a.l.got.filter(m => m.t === 'snap').flatMap(m => m.add ?? []);
  assert.deepEqual(added.find(s => s.id === 'cb'), { id: 'cb', kind: 'sloop', team: 'player', captain: 'cb', name: 'Bea' });
  const perSecond = a.l.got.filter(m => m.t === 'snap').length;
  assert.ok(perSecond >= 14 && perSecond <= 16, `15 snapshots a second (${perSecond})`);
});

test('inputs steer only the sender\'s ship; a far ship leaves the snapshot', () => {
  const w = makeRoom();
  const a = join(w.room, 'ca'), b = join(w.room, 'cb');
  const A = w.room.sea.ships.get('ca'), B = w.room.sea.ships.get('cb');
  Object.assign(A, { x: 0, z: 80, h: 0, anchored: false, sail: 0 });
  Object.assign(B, { x: 20, z: 80, h: 0, anchored: false, sail: 0 });
  a.say({ t: 'in', seq: 1, throttle: 1, turn: 0, ct: 5 });
  w.run(3);
  assert.ok(A.sail > 0.9 && A.speed > 1, `A sails (${A.sail}, ${A.speed})`);
  assert.equal(B.sail, 0);
  assert.equal(a.l.last('snap').ack, 1);
  assert.equal(a.l.last('snap').echo[0], 5);
  B.x = A.x + VIEW + 50;
  w.run(0.2);
  assert.ok(a.l.got.filter(m => m.t === 'snap').some(m => m.gone?.includes('cb')));
});

test('ops: anchor answers to its captain only; ops of later phases are refused; bad args are refused', () => {
  const w = makeRoom();
  const a = join(w.room, 'ca');
  join(w.room, 'cb');
  a.say({ t: 'op', seq: 1, name: 'ship.anchor', args: { ship: 'cb' } });
  assert.deepEqual(a.l.last('result'), { t: 'result', seq: 1, name: 'ship.anchor', ok: false, code: 'notYours' });
  a.say({ t: 'op', seq: 2, name: 'ship.anchor', args: { ship: 'ca' } });
  assert.equal(a.l.last('result').ok, true);
  assert.equal(w.room.sea.ships.get('ca').anchored, false);
  a.say({ t: 'op', seq: 3, name: 'port.repair', args: { ship: 'ca' } });
  assert.equal(a.l.last('result').code, 'notOnline');
  a.say({ t: 'op', seq: 4, name: 'ship.anchor', args: { ship: 'ca', extra: 1 } });
  assert.equal(a.l.last('result').code, 'badArgs');
});

test('the sea holds 25 captains; the 26th is turned away; a captain coming back replaces its old link', () => {
  const w = makeRoom();
  const all = Array.from({ length: MAX_CAPTAINS }, (_, i) => join(w.room, `c${i}`));
  assert.ok(all.every(x => x.r.ok));
  const extra = join(w.room, 'late');
  assert.equal(extra.r.ok, false);
  assert.equal(extra.r.code, 'full');
  const again = join(w.room, 'c0');
  assert.ok(again.r.ok);
  assert.equal(all[0].l.closed.reason, 'replaced');
  assert.equal(w.room.captains.size, MAX_CAPTAINS);
});

test('a captain flooding messages is dropped past the cap and then cut off', () => {
  const w = makeRoom();
  const a = join(w.room, 'ca');
  for (let i = 0; i < CAP * 5; i++) a.say({ t: 'in', seq: i + 1, throttle: 1, turn: 0 });
  assert.equal(a.l.closed?.reason, 'too many messages');
  assert.equal(w.room.captains.size, 0);
});

test('guard: at 80% of the day\'s budget the cap halves; at 95% new captains are turned away; a new UTC day resets', () => {
  const day = new Date(Date.UTC(2026, 11, 21, 12)).toISOString().slice(0, 10);
  const w = makeRoom({ counts: { [day]: Math.ceil(BUDGET * 0.8) } });
  const a = join(w.room, 'ca');
  assert.equal(a.l.got[0].cap, CAP_SAVING);
  assert.equal(a.l.got[0].level, 'saving');
  // push the count over 95%: the captain sailing is told, a newcomer is refused
  w.room.message(a.c, JSON.stringify({ t: 'idle' }));
  const r = w.room.report();
  assert.equal(r.guard.level, 'saving');
  const big = makeRoom({ counts: { [day]: Math.ceil(BUDGET * 0.95) } });
  const late = join(big.room, 'cz');
  assert.equal(late.r.ok, false);
  assert.equal(late.r.code, 'calm');
  assert.equal(late.r.text, 'The sea is calm until 00:00 UTC');
  big.advance(13 * 3600 * 1000);   // past midnight UTC
  const fresh = join(big.room, 'cy');
  assert.ok(fresh.r.ok, 'a new day opens the sea again');
  assert.equal(fresh.l.got[0].cap, CAP);
});

test('the day\'s count is written to storage once a minute, not on every message', () => {
  const w = makeRoom();
  const a = join(w.room, 'ca');
  const day = w.room.report().guard.day;
  for (let i = 0; i < 5; i++) { a.say({ t: 'idle' }); w.run(1); }
  assert.equal(w.storage.days[day] ?? 0, 0);
  w.run(60);
  assert.equal(w.storage.days[day], 20 + 5);
});

test('captain ids hide the token; names are cleaned', async () => {
  const id = await captainIdOf('a-secret-token-0123456789');
  assert.match(id, /^c[0-9a-f]{10}$/);
  assert.ok(!id.includes('secret'));
  assert.equal(cleanName('  <b>Jack</b>\n Sparrowwwwwwwwwwwwwww '), 'bJack/b Sparroww');
  assert.equal(cleanName(''), 'Captain');
});

test('captains joining together get berths of their own, inside the mooring radius, each at the port with fewest rivals near', async () => {
  const { MOOR, PORTS } = await import('../../sim/ports.js');
  const portOf = s => PORTS.findIndex(p => Math.hypot(s.x - p.anchor.x, s.z - p.anchor.z) < MOOR);
  const w = makeRoom();
  for (let i = 0; i < 25; i++) join(w.room, `c${i}`);
  const list = w.room.sea.ships.list.filter(s => s.captain);
  for (const a of list) {
    for (const b of list) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 9.9, `${a.id} and ${b.id} share a berth`);
    assert.ok(portOf(a) >= 0, `${a.id} moored`);
  }
  // the first four take a port each, so nobody wakes in sight of a rival while a port is empty
  assert.equal(new Set(list.slice(0, PORTS.length).map(portOf)).size, PORTS.length, 'one captain per port while ports are empty');
  for (let i = 0; i < PORTS.length; i++) for (let j = 0; j < i; j++)
    assert.ok(Math.hypot(list[i].x - list[j].x, list[i].z - list[j].z) > 160, `${list[i].id} wakes out of sight of ${list[j].id}`);
  // after that they spread evenly: no port holds two more than another
  const counts = PORTS.map((_, i) => list.filter(s => portOf(s) === i).length);
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `even spread ${counts}`);
});

test('a captain moors away from rivals at sea; with every port watched, at the one with fewest near, then the farthest', async () => {
  const { MOOR, PORTS } = await import('../../sim/ports.js');
  const portOf = s => PORTS.findIndex(p => Math.hypot(s.x - p.anchor.x, s.z - p.anchor.z) < MOOR);
  const w = makeRoom();
  // one rival sails off each port but the last, close enough to see it
  for (let i = 0; i < PORTS.length - 1; i++) {
    join(w.room, `r${i}`);
    Object.assign(w.room.sea.ships.get(`r${i}`), { x: PORTS[i].anchor.x + 60, z: PORTS[i].anchor.z });
  }
  join(w.room, 'new');
  assert.equal(portOf(w.room.sea.ships.get('new')), PORTS.length - 1, 'the one unwatched port');
  // now every port has one rival near; two near port 0, and the rival off port 2 hangs back at 150 m: port 2 is the pick
  Object.assign(w.room.sea.ships.get('new'), { x: PORTS[0].anchor.x - 60, z: PORTS[0].anchor.z });
  join(w.room, 'r3');
  Object.assign(w.room.sea.ships.get('r3'), { x: PORTS[3].anchor.x - 60, z: PORTS[3].anchor.z });
  Object.assign(w.room.sea.ships.get('r2'), { x: PORTS[2].anchor.x + 150, z: PORTS[2].anchor.z });
  join(w.room, 'last');
  assert.equal(portOf(w.room.sea.ships.get('last')), 2, 'fewest near, then the farthest rival');
});

// ---- phase 3: fight -------------------------------------------------------------------------------------------------------------------------

/** Open water away from ports, batteries and land, with room for two sloops side by side */
async function openWater() {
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
async function duel(w) {
  const a = join(w.room, 'ca', 'Ana'), b = join(w.room, 'cb', 'Bea');
  const { x, z } = await openWater();
  const A = w.room.sea.ships.get('ca'), B = w.room.sea.ships.get('cb');
  Object.assign(A, { x, z, h: 0, anchored: true, speed: 0 });
  Object.assign(B, { x: x + 22, z, h: 0, anchored: true, speed: 0 });
  return { a, b, A, B };
}

/** A fires at B whenever its guns are ready, for up to `seconds` @returns the results of each request */
function broadsides(w, a, B, seconds) {
  const results = [];
  for (let i = 0; i < seconds * 2 && B.alive; i++) {
    a.say({ t: 'op', seq: 100 + i, name: 'ship.fire', args: { ship: 'ca', x: B.x, z: B.z } });
    results.push(a.l.last('result'));
    w.run(0.5);
  }
  return results;
}

test('PvP: a captain sinks another at sea; both hear it with the credit, and the sunk captain respawns shielded in a port', async () => {
  const w = makeRoom();
  const { a, b, A, B } = await duel(w);
  A.shield = 0; B.shield = 0;
  broadsides(w, a, B, 60);
  assert.equal(B.alive, false, `B sunk (hp ${B.hp})`);
  w.run(0.2);
  const heard = l => l.got.filter(m => m.t === 'snap').flatMap(m => m.ev ?? []).find(([n, d]) => n === 'ship:sunk' && d.id === 'cb');
  assert.deepEqual(heard(a.l)?.[1].credit, 'ca');
  assert.deepEqual(heard(b.l)?.[1].credit, 'ca');
  assert.deepEqual(w.room.report().sinks, { ca: 1 });
  // balls were seen launching and ending by the shooter
  const ev = a.l.got.filter(m => m.t === 'snap').flatMap(m => m.ev ?? []);
  assert.ok(ev.some(([n]) => n === 'ball:launch') && ev.some(([n, d]) => n === 'ball:end' && d.kind === 'hit'));
  w.run(8);   // the wreck goes under; the captain comes back
  const again = w.room.sea.ships.get('cb');
  assert.ok(again.alive && again.anchored && again.shield > 55, 'respawned, moored and shielded');
});

test('safe waters: no firing from them, and no damage inside them', async () => {
  const w = makeRoom();
  const { a, A, B } = await duel(w);
  const { PORTS } = await import('../../sim/ports.js');
  A.shield = 0; B.shield = 0;
  // B sits at an anchorage: A's balls do nothing
  const p = PORTS[0];
  Object.assign(B, { x: p.anchor.x, z: p.anchor.z });
  Object.assign(A, { x: p.anchor.x - 30, z: p.anchor.z });
  const hp = B.hp;
  broadsides(w, a, B, 15);
  assert.equal(B.hp, hp, 'no damage in safe waters');
  // and A, in safe waters itself, is refused
  Object.assign(A, { x: p.anchor.x + 8, z: p.anchor.z });
  w.run(3);
  a.say({ t: 'op', seq: 9, name: 'ship.fire', args: { ship: 'ca', x: p.anchor.x + 40, z: p.anchor.z } });
  assert.equal(a.l.last('result').code, 'safeWaters');
});

test('spawn shield: no damage for 60 s after mooring; after that hits land; firing drops it early', async () => {
  const w = makeRoom();
  const { a, A, B } = await duel(w);
  assert.ok(B.shield > 59 && A.shield > 59);
  const hp = B.hp;
  broadsides(w, a, B, 10);
  assert.equal(A.shield, 0, 'firing gave up the shooter\'s shield');
  assert.equal(B.hp, hp, 'B shielded');
  w.run(Math.max(0, B.shield) + 1);
  assert.equal(B.shield, 0);
  broadsides(w, a, B, 15);
  assert.ok(B.hp < hp, `B hurt once the shield ran out (${B.hp})`);
});

test('the fleet: 3 enemy ships for the first captains, one more for every 3, at most 8, one galleon; the shore guns defend', async () => {
  const { fleetFor } = await import('../../worker/room.js');
  assert.deepEqual([0, 1, 2, 3, 6, 15, 25].map(fleetFor), [0, 3, 3, 4, 5, 8, 8]);
  const w = makeRoom({ fleet: fleetFor, shoreGuns: true });
  join(w.room, 'ca');
  const enemies = () => w.room.sea.ships.list.filter(s => s.team === 'enemy' && s.alive);
  assert.equal(enemies().length, 3, 'a fresh sea puts out 3');
  assert.equal(enemies().filter(s => s.kind === 'galleon').length, 1);
  for (let i = 1; i < 9; i++) join(w.room, `c${i}`);
  w.run(100);
  assert.ok(enemies().length >= 5 && enemies().length <= 6, `grows toward 6 for 9 captains (${enemies().length})`);
});
