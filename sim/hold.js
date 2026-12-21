// @ts-check
// The hold: each captain's bag of doubloons and cargo, HOLD_TONS at most; doubloons weigh nothing, every other piece one ton (content/items.js).
// Ops: ship.repair (one plank from the hold patches PLANK_HP of hull), hold.jettison (one piece overboard, astern). The bag itself is engine.inventory in the browser
// and sim/bag.js on the server.

export const HOLD_TONS = 20;
/** Hull points one plank patches */
export const PLANK_HP = 20;

/**
 * @param {import('./index.js').Env} env
 * @param {{ ships: ReturnType<typeof import('./ships.js').createShips>, loot: ReturnType<typeof import('./loot.js').createLoot> }} deps
 */
export function createHold(env, { ships, loot }) {
  /** @type {Record<string, import('./index.js').Op>} */
  const ops = {
    'ship.repair': {
      desc: `Patch the ship's hull with one plank from the hold (${PLANK_HP} points)`,
      args: {},
      can(_args, actor) {
        const sh = ships.get(actor);
        return !sh ? 'noShip' : !sh.alive ? 'sunk' : sh.hp >= sh.maxHp ? 'hullSound' : env.bag(actor).has('planks') || 'noPlanks';
      },
      run(_args, actor) {
        env.bag(actor).change('planks', -1, { silent: true });
        return ships.repair(ships.get(actor), PLANK_HP);
      },
      reasons: { noShip: 'No ship', sunk: 'The ship has sunk', hullSound: 'The hull is sound', noPlanks: 'No planks in the hold' },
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
