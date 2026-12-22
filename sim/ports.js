// @ts-check
// Safe ports: four friendly trading posts on the archipelago's outer islands. Each has an anchorage ringed by buoys; a captain anchored inside it
// may sell cargo, buy goods the port stocks, pay its shipwright to patch the hull and have its armory
// replace the ship's guns (sim/weapons.js), or buy the next bigger ship (sim/hulls.js CLASSES); both cost the same in every port. Prices differ by port, so a cargo bought cheap in one
// sells dear in another. Around each port lie safe waters: enemy captains break off there and hold their fire. Ops: port.sell, port.buy,
// port.repair, port.fit, port.ship. Gold and cargo change through the captain's bag, the hull through ships.repair and refit; nothing of its own is saved (prices are fixed).
import ITEMS from '../content/items.js';
import { WEAPONS } from './weapons.js';
import { CLASSES, levelOf } from './hulls.js';

/** Where a ship may moor, meters from the anchorage's middle */
export const MOOR = 14;
/** Safe waters around each anchorage, meters */
export const SAFE = 42;
export const GOODS = ['planks', 'rum', 'spices', 'silk'];

/**
 * Each port: the beach its post stands on (shore), the middle of its anchorage, what it stocks, price factors per good (below 1 = cheap here),
 * and the shipwright's price per hull point. Sites face open water, at least 80 m from any shore gun.
 * @typedef {{ id: string, name: string, shore: { x: number, z: number }, anchor: { x: number, z: number }, stocks: string[],
 *   factor: Record<string, number>, yard: number, flag: number }} Port
 * @type {Port[]}
 */
export const PORTS = [
  { id: 'palmetto', name: 'Palmetto Landing', shore: { x: -242.4, z: 44.1 }, anchor: { x: -235.4, z: 56.3 }, stocks: ['planks', 'rum'],
    factor: { planks: 1, rum: 0.7, spices: 1.2, silk: 1.1 }, yard: 2, flag: 0x2aa36b },
  { id: 'gull', name: 'Gull Rock', shore: { x: 94, z: 155.8 }, anchor: { x: 97.7, z: 141.8 }, stocks: ['planks', 'spices'],
    factor: { planks: 0.9, rum: 1.25, spices: 0.75, silk: 1 }, yard: 2, flag: 0x2f7fae },
  { id: 'cinder', name: 'Cinder Bay', shore: { x: 36.3, z: -191 }, anchor: { x: 50.3, z: -189.8 }, stocks: ['planks', 'silk'],
    factor: { planks: 1.1, rum: 1.1, spices: 1.3, silk: 0.75 }, yard: 3, flag: 0x8b4fb0 },
  { id: 'driftwood', name: 'Driftwood Cove', shore: { x: 348.4, z: -18.4 }, anchor: { x: 362.4, z: -18.4 }, stocks: ['planks', 'rum'],
    factor: { planks: 0.7, rum: 0.9, spices: 1, silk: 1.35 }, yard: 1, flag: 0xe0a030 },
];

/** The port whose safe waters hold this point, or null @param {number} x @param {number} z */
export function safeWaters(x, z) {
  return PORTS.find(p => Math.hypot(x - p.anchor.x, z - p.anchor.z) < SAFE) ?? null;
}

const base = item => ITEMS[item]?.price ?? 1;
/** What the port pays for one piece @param {Port} p @param {string} item */
export const sellPrice = (p, item) => Math.max(1, Math.round(base(item) * (p.factor[item] ?? 1) * 0.8));
/** What one piece costs here @param {Port} p @param {string} item */
export const buyPrice = (p, item) => Math.max(1, Math.round(base(item) * (p.factor[item] ?? 1) * 1.2));
const port = id => PORTS.find(p => p.id === id);

/** The port a ship is moored at: afloat, anchored inside its buoys @param {any} sh */
export function mooredAt(sh) {
  if (!sh?.alive || !sh.anchored) return null;
  return PORTS.find(p => Math.hypot(sh.x - p.anchor.x, sh.z - p.anchor.z) <= MOOR) ?? null;
}

/** @param {import('./index.js').Env} env @param {{ ships: ReturnType<typeof import('./ships.js').createShips> }} deps */
export function createPorts(env, { ships }) {
  const at = (id, actor) => mooredAt(ships.get(actor))?.id === id || 'notMoored';
  const whole = n => Number.isInteger(n) && n > 0;

  /** @type {Record<string, import('./index.js').Op>} */
  const ops = {
    'port.sell': {
      desc: 'Sell cargo from the hold to the port the ship is moored at',
      args: { port: 'string', item: 'string', n: 'number' },
      atomic: true,
      can({ port: id, item, n }, actor) {
        const ok = at(id, actor);
        if (ok !== true) return ok;
        if (!GOODS.includes(item)) return 'notTraded';
        if (!whole(n)) return 'badCount';
        return env.bag(actor).has(item, n) || 'notInHold';
      },
      run({ port: id, item, n }, actor) {
        const bag = env.bag(actor), pay = sellPrice(port(id), item) * n;
        bag.change(item, -n, { silent: true });
        bag.change('gold', pay, { silent: true });
        env.events.emit('port:trade', { port: id, actor, item, n: -n, gold: pay });
        return pay;
      },
      reasons: { notMoored: 'Moor at this port first', notTraded: 'Not traded here', badCount: 'Sell a whole number', notInHold: 'Not that much in the hold' },
    },

    'port.buy': {
      desc: 'Buy goods the port stocks, into the hold',
      args: { port: 'string', item: 'string', n: 'number' },
      atomic: true,
      can({ port: id, item, n }, actor) {
        const ok = at(id, actor);
        if (ok !== true) return ok;
        if (!port(id).stocks.includes(item)) return 'notStocked';
        if (!whole(n)) return 'badCount';
        const bag = env.bag(actor);
        if (!bag.has('gold', buyPrice(port(id), item) * n)) return 'noGold';
        return bag.room(item) >= n || 'holdFull';
      },
      run({ port: id, item, n }, actor) {
        const bag = env.bag(actor), cost = buyPrice(port(id), item) * n;
        bag.change('gold', -cost, { silent: true });
        bag.change(item, n, { silent: true });
        env.events.emit('port:trade', { port: id, actor, item, n, gold: -cost });
        return cost;
      },
      reasons: { notMoored: 'Moor at this port first', notStocked: 'This port does not sell it', badCount: 'Buy a whole number', noGold: 'Not enough doubloons', holdFull: 'No room in the hold' },
    },

    'port.repair': {
      desc: 'Pay the port\'s shipwright to patch hull points',
      args: { port: 'string', amount: 'number' },
      atomic: true,
      can({ port: id, amount }, actor) {
        const ok = at(id, actor);
        if (ok !== true) return ok;
        const sh = ships.get(actor);
        if (sh.hp >= sh.maxHp) return 'hullSound';
        if (!whole(amount)) return 'badCount';
        return env.bag(actor).has('gold', port(id).yard * amount) || 'noGold';
      },
      run({ port: id, amount }, actor) {
        const sh = ships.get(actor), points = Math.min(amount, Math.ceil(sh.maxHp - sh.hp)), cost = port(id).yard * points;
        env.bag(actor).change('gold', -cost, { silent: true });
        ships.repair(sh, points);
        return cost;
      },
      reasons: { notMoored: 'Moor at this port first', hullSound: 'The hull is sound', badCount: 'Repair a whole number of points', noGold: 'Not enough doubloons' },
    },

    'port.fit': {
      desc: 'Pay the port\'s armory to replace the ship\'s guns with another weapon (lost when the ship sinks)',
      args: { port: 'string', weapon: 'string' },
      atomic: true,
      can({ port: id, weapon }, actor) {
        const ok = at(id, actor);
        if (ok !== true) return ok;
        if (!Object.hasOwn(WEAPONS, weapon) || !WEAPONS[weapon].price) return 'notSold';
        if (ships.get(actor).weapon === weapon) return 'fitted';
        return env.bag(actor).has('gold', WEAPONS[weapon].price) || 'noGold';
      },
      run({ weapon }, actor) {
        const cost = WEAPONS[weapon].price;
        env.bag(actor).change('gold', -cost, { silent: true });
        ships.get(actor).weapon = weapon;
        return cost;
      },
      reasons: { notMoored: 'Moor at this port first', notSold: 'The armory does not sell it', fitted: 'Already fitted', noGold: 'Not enough doubloons' },
    },

    'port.ship': {
      desc: 'Trade the ship up for the next bigger one, with a sound hull and the same weapon and cargo (lost when it sinks)',
      args: { port: 'string', kind: 'string' },
      atomic: true,
      can({ port: id, kind }, actor) {
        const ok = at(id, actor);
        if (ok !== true) return ok;
        const level = levelOf(kind), own = levelOf(ships.get(actor).kind);
        if (level < 0) return 'notSold';
        if (level <= own) return 'owned';
        if (level > own + 1) return 'tooBig';
        return env.bag(actor).has('gold', CLASSES[level].price) || 'noGold';
      },
      run({ kind }, actor) {
        const cost = CLASSES[levelOf(kind)].price;
        env.bag(actor).change('gold', -cost, { silent: true });
        ships.refit(ships.get(actor), kind);
        return cost;
      },
      reasons: { notMoored: 'Moor at this port first', notSold: 'The shipwright does not build it', owned: 'You sail one as big already',
        tooBig: 'Sail the next size up first', noGold: 'Not enough doubloons' },
    },
  };

  return { ops, mooredAt, safeWaters, list: PORTS };
}
