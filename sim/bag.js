// @ts-check
// A captain's bag without the engine: the part of engine.inventory's container the sim uses (has, count, room, change, list, weight), with the
// same weights (content/items.js) and the hold's ton limit. The server keeps one per captain; Node tests use it too.
import ITEMS from '../content/items.js';
import { HOLD_TONS } from './hold.js';

/** @param {{ maxWeight?: number, items?: Record<string, { weight?: number, stack?: number }>, contents?: Record<string, number> }} [o] */
export function createBag({ maxWeight = HOLD_TONS, items = ITEMS, contents = {} } = {}) {
  /** @type {Map<string, number>} */ const held = new Map(Object.entries(contents).filter(([, n]) => n > 0));
  const weightOf = item => items[item]?.weight ?? 1;
  const bag = {
    maxWeight,
    get weight() { let w = 0; for (const [item, n] of held) w += weightOf(item) * n; return w; },
    /** @param {string} item */ count: item => held.get(item) ?? 0,
    /** @param {string} item @param {number} [n] */ has: (item, n = 1) => bag.count(item) >= n,
    /** How many more of this item fit @param {string} item */
    room(item) {
      if (!items[item]) return 0;
      const w = weightOf(item), stack = items[item].stack ?? Infinity;
      const byWeight = w > 0 ? Math.floor((maxWeight - bag.weight) / w) : Infinity;
      return Math.max(0, Math.min(byWeight, stack - bag.count(item)));
    },
    /**
     * Add (n > 0, as much as fits) or remove (n < 0, all or nothing)
     * @param {string} item @param {number} n @param {{ silent?: boolean }} [_o]
     * @returns {{ ok: boolean, added?: number, code?: string }}
     */
    change(item, n, _o) {
      if (n < 0) {
        if (bag.count(item) < -n) return { ok: false, code: 'notEnough' };
        const left = bag.count(item) + n;
        if (left) held.set(item, left); else held.delete(item);
        return { ok: true, added: n };
      }
      const added = Math.min(n, bag.room(item));
      if (!added) return { ok: false, code: 'full', added: 0 };
      held.set(item, bag.count(item) + added);
      return { ok: true, added };
    },
    list: () => [...held].map(([key, count]) => ({ key, id: key, count })),
    save: () => Object.fromEntries(held),
  };
  return bag;
}
