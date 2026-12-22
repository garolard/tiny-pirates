// @ts-check
// The sea as a simulation: ships, cannons, enemy captains, the fleet, loot, ports and the hold, with no drawing and no engine. The browser runs it
// on the engine's random, clock, weather, wind, colliders and inventory (game/sea.js); the server's Durable Object (worker/sea.js) and Node tests
// run it on sim/rand.js, sim/wind.js, sim/land.js and sim/bag.js. Everything that may change the sea on a captain's request is an op in `ops`.
// A captain's ship has the captain's id as its own id ('player' in Node tests).
import { createShips } from './ships.js';
import { createCannons } from './cannons.js';
import { createBots } from './bots.js';
import { createBattle } from './battle.js';
import { createLoot } from './loot.js';
import { createPorts } from './ports.js';
import { createHold } from './hold.js';
import { createWhirlpool } from './whirlpool.js';

/**
 * What the sea runs on.
 * @typedef {{
 *   random: import('./rand.js').Random,
 *   now: () => number,
 *   dt?: () => number,
 *   whirlRandom?: import('./rand.js').Random,
 *   weather: { current: { wind: number } },
 *   wind: { x: number, z: number, strength: number, sailing(h: number): number },
 *   events: { emit(name: string, data: any): void, on(name: string, fn: (data: any) => void): any },
 *   land: { overlap(p: number[], o?: { radius?: number }): boolean, lineClear(a: number[], b: number[]): boolean,
 *     sweep(a: number[], b: number[], o?: { radius?: number }): { distance: number, normal: { x: number, z: number } } | null },
 *   bag(actor: string): { has(item: string, n?: number): boolean, count(item: string): number, room(item: string): number,
 *     change(item: string, n: number, o?: { silent?: boolean }): { ok: boolean, added?: number, code?: string }, list(): { key: string, count: number }[] },
 *   run?: (name: string, args: any, actor: string) => { ok: boolean, code?: string, value?: any },
 * }} Env
 */

/**
 * A request a captain may make. can: true or a refusal code; run: only after can said true.
 * @typedef {{ desc: string, args: Record<string, string>, atomic?: boolean, can(args: any, actor: string): true | string, run(args: any, actor: string): any,
 *   reasons: Record<string, string> }} Op
 */

/** The ops a captain may request on the shared sea (worker/room.js); the rest come with later phases (docs/design/online.md) */
export const ONLINE_OPS = new Set(['ship.anchor', 'ship.fire', 'ship.repair', 'hold.jettison', 'port.sell', 'port.buy', 'port.repair', 'port.fit', 'port.ship']);

/**
 * @param {Env} env
 * @param {{ fleet?: () => number, shoreGuns?: boolean, pvp?: boolean, mirror?: boolean }} [opts]  pvp: the shared sea's rules (safe waters, spawn shield; sim/ships.js);
 *   mirror: a browser on the shared sea, where the server spills and takes loot (game/net.js copies it here)
 */
export function createSea(env, opts = {}) {
  const pvp = !!opts.pvp;
  const whirl = createWhirlpool(env);
  const ships = createShips(env, { pvp, whirl });
  const cannons = createCannons(env, { ships, shoreGuns: opts.shoreGuns, pvp, whirl });
  const bots = createBots(env, { ships, cannons });
  const loot = createLoot(env, { ships, pvp, mirror: !!opts.mirror });
  const battle = createBattle(env, { ships, cannons, bots, fleet: opts.fleet, pvp });
  const ports = createPorts(env, { ships });
  const hold = createHold(env, { ships, loot });
  /** @type {Record<string, Op>} */
  const ops = { ...ships.ops, ...cannons.ops, ...loot.ops, ...ports.ops, ...hold.ops };

  /** One fixed step, in order: the whirlpool opens or dissolves, enemy captains steer, ships move, loot drifts and is hauled in, balls fly and guns fire, the battle is judged @param {number} dt */
  function fixed(dt) {
    whirl.fixed(dt, ships.list); bots.fixed(dt); ships.fixed(dt); loot.fixed(dt); cannons.fixed(dt); battle.fixed(dt);
  }

  /** Clear everything afloat */
  function clear() { battle.clear(); loot.clear(); whirl.clear(); }

  return { whirl, ships, cannons, bots, battle, loot, ports, hold, ops, fixed, clear };
}
