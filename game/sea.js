// @ts-check
// The sea in the browser: sim/ (ships, cannons, enemy captains, fleet, loot, ports, hold) runs on the engine's random, world clock, weather,
// wind, colliders and inventory. This file is the only bridge: it registers the sim's ops as engine ops, saves the sea with the game, reports
// it in describe(), and starts or clears it with the session. The picture and sound follow the sim through game/ships.js, cannons.js, loot.js.
import { createSea } from '../sim/index.js';

/** @param {any} engine */
export function createSeaInEngine(engine) {
  const sea = createSea({
    random: engine.random,
    now: () => engine.time.now('world'),
    dt: () => engine.time.dt('world'),
    weather: engine.weather,
    wind: engine.wind,
    events: engine.events,
    land: engine.colliders,
    bag: actor => engine.inventory.of(actor),
    run: (name, args) => engine.ops.run(name, args, { source: 'player' }),
  });
  const { ships, bots, battle, loot } = sea;

  // ops: the sim decides, the engine logs, checks argument shapes and rolls back atomic ones; single-player acts as captain 'player'
  for (const [name, op] of Object.entries(sea.ops)) {
    engine.ops.define(name, {
      desc: op.desc, args: op.args, reasons: op.reasons, ...(op.atomic ? { atomic: true } : {}),
      can: (_e, args, ctx) => op.can(args, ctx?.actor ?? 'player'),
      run: (_e, args, ctx) => op.run(args, ctx?.actor ?? 'player'),
    });
  }

  engine.saves.define('ships', { version: 1, save: ships.save, load: ships.load });
  engine.saves.define('bots', { version: 1, save: bots.save, load: bots.load });
  let lootLoaded = false;
  engine.saves.define('loot', { version: 1, save: loot.save, load: d => { loot.load(d); lootLoaded = true; } });

  engine.events.on('session:end', () => { sea.clear(); lootLoaded = false; });
  engine.events.on('session:start', ({ kind }) => {
    if (kind === 'new' || ships.list.length === 0) battle.setup();
    else Object.assign(battle.state, { wait: 30, spawned: ships.list.length - 1 });
    // A new game scatters fresh flotsam; a save from before loot existed gets it too.
    if (kind === 'new' || !lootLoaded) loot.setup();
    lootLoaded = false;
  });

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

  return sea;
}
