// The server's room without Cloudflare: fake links and a fake wall clock (docs/design/online.md phase 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoom, memoryCounter, captainIdOf, cleanName, BUDGET, CAP, CAP_SAVING, MAX_CAPTAINS, VIEW } from '../../worker/room.js';

/** A room on a clock we move by hand */
function makeRoom({ counts = {} } = {}) {
  let ms = Date.UTC(2026, 11, 21, 12);
  const storage = memoryCounter(counts);
  const room = createRoom({ now: () => ms, seed: 3, storage });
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

test('ops: anchor answers to its captain only; other ops wait for later phases; bad args are refused', () => {
  const w = makeRoom();
  const a = join(w.room, 'ca');
  join(w.room, 'cb');
  a.say({ t: 'op', seq: 1, name: 'ship.anchor', args: { ship: 'cb' } });
  assert.deepEqual(a.l.last('result'), { t: 'result', seq: 1, name: 'ship.anchor', ok: false, code: 'notYours' });
  a.say({ t: 'op', seq: 2, name: 'ship.anchor', args: { ship: 'ca' } });
  assert.equal(a.l.last('result').ok, true);
  assert.equal(w.room.sea.ships.get('ca').anchored, false);
  a.say({ t: 'op', seq: 3, name: 'ship.fire', args: { ship: 'ca', x: 0, z: 0 } });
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

test('captains joining together get berths of their own, inside the mooring radius, at the port where the others are', async () => {
  const { MOOR, PORTS } = await import('../../sim/ports.js');
  const w = makeRoom();
  for (let i = 0; i < 25; i++) join(w.room, `c${i}`);
  const list = w.room.sea.ships.list;
  for (const a of list) {
    for (const b of list) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 9.9, `${a.id} and ${b.id} share a berth`);
    assert.ok(PORTS.some(p => Math.hypot(a.x - p.anchor.x, a.z - p.anchor.z) < MOOR), `${a.id} moored`);
  }
  // the first seven fill the first captain's port (seven berths), so two players always start in sight of each other
  const portOf = s => PORTS.findIndex(p => Math.hypot(s.x - p.anchor.x, s.z - p.anchor.z) < MOOR);
  const first = portOf(list[0]);
  assert.ok(list.slice(0, 7).every(s => portOf(s) === first), 'the first seven share a port');
  assert.ok(Math.hypot(list[0].x - list[1].x, list[0].z - list[1].z) < 160, 'the second captain sees the first');
});
