// @ts-check
// The sea in the browser: a mirror of the shared sea (docs/design/online.md). sim/ (ships, cannons, enemy captains, fleet, loot, ports, hold)
// runs here on the engine's random, the server's clock, weather, wind, colliders and inventory, but the server owns it: game/net.js moves the
// ships, flies the balls and hands over the loot and the captain's bag. This file registers the sim's ops as engine ops (checked here on the
// mirror, decided by the server), reports the sea in describe(), and clears it when the session ends. Nothing of the sea is saved here.
// The picture and sound follow the sim through game/ships.js, cannons.js, loot.js.
import { createSea } from '../sim/index.js';
import { seaClock } from './clock.js';

/** @param {any} engine */
export function createSeaInEngine(engine) {
  const sea = createSea({
    random: engine.random,
    now: () => seaClock.now(engine),
    dt: () => engine.time.dt('world'),
    weather: engine.weather,
    wind: engine.wind,
    events: engine.events,
    land: engine.colliders,
    // the local captain's bag is the engine's own (game/net.js copies the server's into it), whatever id the server gave the captain
    bag: actor => engine.inventory.of(actor === ships.local ? undefined : actor),
    run: (name, args) => engine.ops.run(name, args, { source: 'player' }),
  }, { pvp: true, mirror: true });
  const { ships, loot } = sea;

  // ops: the local check runs first (on the mirror), the engine logs and checks argument shapes, the server has the last word
  /** @type {{ ops: Set<string>, request(name: string, args: any): any } | null} */
  let remote = null;
  // the engine's actor for the player's own requests is 'player': that is this machine's captain
  const who = ctx => (!ctx?.actor || ctx.actor === 'player') ? ships.local : ctx.actor;
  for (const [name, op] of Object.entries(sea.ops)) {
    engine.ops.define(name, {
      desc: op.desc, args: op.args, ...(op.atomic ? { atomic: true } : {}),
      reasons: { ...op.reasons, offline: 'Not at sea yet', notOnline: 'Not on the shared sea yet' },
      can: (_e, args, ctx) => {
        if (!remote) return 'offline';
        if (!remote.ops.has(name)) return 'notOnline';
        return op.can(args, who(ctx));
      },
      run: (_e, args) => /** @type {any} */ (remote).request(name, args),
    });
  }

  engine.events.on('session:end', () => sea.clear());

  engine.describe.add('battle', () => ({
    ships: ships.list.map(s => ({ id: s.id, hp: Math.round(s.hp), alive: s.alive, x: Math.round(s.x), z: Math.round(s.z), speed: +s.speed.toFixed(1), anchored: s.anchored })),
  }));
  engine.describe.add('loot', () => ({
    floating: loot.list.length,
    nearest: (() => {
      const sh = ships.player;
      if (!sh || !loot.list.length) return null;
      const p = loot.list.reduce((a, b) => Math.hypot(a.x - sh.x, a.z - sh.z) < Math.hypot(b.x - sh.x, b.z - sh.z) ? a : b);
      return { id: p.id, kind: p.kind, goods: p.goods, x: Math.round(p.x), z: Math.round(p.z), m: Math.round(Math.hypot(p.x - sh.x, p.z - sh.z)) };
    })(),
  }));

  return Object.assign(sea, { /** Route ops to the server (game/net.js) @param {typeof remote} r */ connect: r => { remote = r; } });
}
