// The whirlpool on the server's room (sim/whirlpool.js): it opens rarely, gathers ships without hurting them and dissolves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WHIRL } from '../../sim/whirlpool.js';
import { makeRoom, duel } from './rooms.mjs';

test('a whirlpool gathers two ships into a close circle without damage, the captains are told, and it dissolves', async () => {
  const w = makeRoom();
  const { a, A, B } = await duel(w);
  A.shield = B.shield = 0;
  const eye = { x: A.x + 11, z: A.z };
  Object.assign(A, { x: eye.x - 20 });
  Object.assign(B, { x: eye.x + 20 });
  const hp = [A.hp, B.hp], bearing = () => Math.atan2(A.z - eye.z, A.x - eye.x);
  w.room.sea.whirl.open(eye.x, eye.z);
  assert.equal(a.l.last('env').whirl.x, eye.x);
  let swept = 0;
  for (let i = 0, last = bearing(); i < (WHIRL.SECONDS - 1) * 10; i++) {
    w.run(0.1);
    swept += Math.atan2(Math.sin(bearing() - last), Math.cos(bearing() - last));
    last = bearing();
  }
  for (const sh of [A, B]) {
    const d = Math.hypot(sh.x - eye.x, sh.z - eye.z);
    assert.ok(d < 15, `gathered toward the eye, though anchored (${d})`);
  }
  assert.ok(swept > 3, `carried round the eye (${swept})`);
  assert.deepEqual([A.hp, B.hp], hp);
  w.run(2);
  assert.equal(w.room.sea.whirl.current, null);
});

test('it is rare: none in the first two minutes of sailing, one within the next four and a half', async () => {
  const w = makeRoom();
  await duel(w);
  let opened = 0;
  const run = seconds => { for (let i = 0; i < seconds; i++) { w.run(1); if (w.room.sea.whirl.current && w.room.sea.whirl.current.t0 !== last) { last = w.room.sea.whirl.current.t0; opened++; } } };
  let last = null;
  run(119);
  assert.equal(opened, 0);
  for (let i = 0; i < 270 && !opened; i++) { for (const c of w.room.captains.values()) c.heardAt = w.ms; run(1); }
  assert.equal(opened, 1);
});
