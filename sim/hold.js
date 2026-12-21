// @ts-check
// The hold: each captain's bag of doubloons and cargo, HOLD_TONS at most; doubloons weigh nothing, every other piece one ton (content/items.js).
// Ops: ship.repair (a plank patches the hull), hold.jettison (one piece overboard, astern). The bag itself is engine.inventory in the browser
// and sim/bag.js on the server.

export const HOLD_TONS = 20;

/**
 * @param {import('./index.js').Env} env
 * @param {{ ships: ReturnType<typeof import('./ships.js').createShips>, loot: ReturnType<typeof import('./loot.js').createLoot> }} deps
 */
export function createHold(env, { ships, loot }) {
  /** @type {Record<string, import('./index.js').Op>} */
  const ops = {
    'ship.repair': {
      desc: 'Patch the ship\'s hull',
      args: { amount: 'number' },
      can({ amount }, actor) {
        const sh = ships.get(actor);
        return !sh ? 'noShip' : !sh.alive ? 'sunk' : !(amount > 0) ? 'badAmount' : sh.hp >= sh.maxHp ? 'hullSound' : true;
      },
      run: ({ amount }, actor) => ships.repair(ships.get(actor), amount),
      reasons: { noShip: 'No ship', sunk: 'The ship has sunk', badAmount: 'Repair by a positive amount', hullSound: 'The hull is sound' },
    },

    'hold.jettison': {
      desc: 'Throw one piece of cargo overboard, astern of the ship',
      args: { item: 'string' },
      can({ item }, actor) {
        const sh = ships.get(actor);
        if (!sh || !sh.alive) return 'noShip';
        if (item === 'gold') return 'notCargo';
        return env.bag(actor).has(item) || 'notCarried';
      },
      run({ item }, actor) {
        env.bag(actor).change(item, -1, { silent: true });
        return loot.jettison(ships.get(actor), { [item]: 1 })?.id ?? null;
      },
      reasons: { noShip: 'No ship', notCargo: 'Doubloons stay aboard', notCarried: 'Not in the hold' },
    },
  };
  return { ops };
}
