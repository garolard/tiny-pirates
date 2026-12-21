// @ts-check
// The sea in the browser: sim/ (ships, cannons, enemy captains, fleet, loot, ports, hold) runs on the engine's random, world clock, weather,
// wind, colliders and inventory. This file is the only bridge: it registers the sim's ops as engine ops, saves the sea with the game, reports
// it in describe(), and starts or clears it with the session. The picture and sound follow the sim through game/ships.js, cannons.js, loot.js.
import { createSea } from '../sim/index.js';
import { seaClock } from './clock.js';

/**
 * @param {any} engine
 * @param {{ online?: boolean }} [o] online: the server runs the sea (game/net.js mirrors it): nothing here is saved or set up, and ops go to
 *   the server through `sea.remote` once it is connected
 */
export function createSeaInEngine(engine, { online = false } = {}) {
  const sea = createSea({
    random: engine.random,
    now: () => seaClock.now(engine),
    dt: () => engine.time.dt('world'),
    weather: engine.weather,
    wind: engine.wind,
    events: engine.events,
    land: engine.colliders,
    // online the local captain's bag is the engine's own (game/net.js copies the server's into it), whatever id the server gave the captain
    bag: actor => engine.inventory.of(online && actor === ships.local ? undefined : actor),
    run: (name, args) => engine.ops.run(name, args, { source: 'player' }),
  }, { pvp: online, mirror: online });
  const { ships, bots, battle, loot } = sea;

  // ops: the sim decides, the engine logs, checks argument shapes and rolls back atomic ones; single-player acts as captain 'player'
  // online, the local check runs first (on the mirror) and the server has the last word
  /** @type {{ ops: Set<string>, request(name: string, args: any): any } | null} */
  let remote = null;
  // the engine's actor for the player's own requests is 'player': online that is this machine's captain
  const who = ctx => (!ctx?.actor || ctx.actor === 'player') ? ships.local : ctx.actor;
  for (const [name, op] of Object.entries(sea.ops)) {
    engine.ops.define(name, {
      desc: op.desc, args: op.args, ...(op.atomic ? { atomic: true } : {}),
      reasons: { ...op.reasons, offline: 'Not at sea yet', notOnline: 'Not on the shared sea yet' },
      can: (_e, args, ctx) => {
        if (online && !remote) return 'offline';
        if (remote && !remote.ops.has(name)) return 'notOnline';
        return op.can(args, who(ctx));
      },
      run: (_e, args, ctx) => remote ? remote.request(name, args) : op.run(args, who(ctx)),
    });
  }

  let lootLoaded = false;
  engine.events.on('session:end', () => { sea.clear(); lootLoaded = false; });
  if (!online) {
    engine.saves.define('ships', { version: 1, save: ships.save, load: ships.load });
    engine.saves.define('bots', { version: 1, save: bots.save, load: bots.load });
    engine.saves.define('loot', { version: 1, save: loot.save, load: d => { loot.load(d); lootLoaded = true; } });

    engine.events.on('session:start', ({ kind }) => {
      if (kind === 'new' || ships.list.length === 0) battle.setup();
      else Object.assign(battle.state, { wait: 30, spawned: ships.list.length - 1 });
      // A new game scatters fresh flotsam; a save from before loot existed gets it too.
      if (kind === 'new' || !lootLoaded) loot.setup();
      lootLoaded = false;
    });
  }

  engine.describe.add('battle', () => ({
    ships: ships.list.map(s => ({ id: s.id, hp: Math.round(s.hp), alive: s.alive, x: Math.round(s.x), z: Math.round(s.z), speed: +s.speed.toFixed(1), anchored: s.anchored })),
  }));
  engine.describe.add('bots', bots.orders);
  engine.describe.add('loot', () => ({
    floating: loot.list.length,
    nearest: (() => {
      const sh = ships.player;
      if (!sh || !loot.list.length) return null;
      const p = loot.list.reduce((a, b) => Math.hypot(a.x - sh.x, a.z - sh.z) < Math.hypot(b.x - sh.x, b.z - sh.z) ? a : b);
      return { id: p.id, kind: p.kind, goods: p.goods, x: Math.round(p.x), z: Math.round(p.z), m: Math.round(Math.hypot(p.x - sh.x, p.z - sh.z)) };
    })(),
  }));

  return Object.assign(sea, { online, /** Online: route ops to the server (game/net.js) @param {typeof remote} r */ connect: r => { remote = r; } });
}
