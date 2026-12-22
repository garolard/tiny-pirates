// @ts-check
// What the shared sea keeps (worker/room.js decides when): the shape of a captain's row and of the store, a clean row read back from storage,
// and the in-memory stores Node tests and a storage-less wrangler dev use. worker/sea.js keeps the same rows in SQLite.
import ITEMS from '../content/items.js';
import { KINDS, shipOf } from '../sim/hulls.js';
import { weaponOf } from '../sim/weapons.js';

/**
 * A captain's saved row: bag is { item: count }, doubloons included
 * @typedef {{ name: string, bag: Record<string, number>, hp: number, ship: 'sloop' | 'brigantine' | 'flagship', weapon: string, sinks: number, lastSeen: number }} CaptainRow
 * @typedef {{ captains: { load(id: string): CaptainRow | null, save(id: string, row: CaptainRow): void }, world: { load(): any, save(world: any): void } }} Store
 */

/** A clean captain's name: printable, trimmed, 1-16 characters @param {string | null} raw */
export function cleanName(raw) {
  const name = String(raw ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 16);
  return name || 'Captain';
}

/** A row read back from storage, which is data, not a trusted shape: known items, ships and guns only, whole counts, a hull and sinks that are numbers @param {any} r @returns {CaptainRow} */
export function cleanRow(r) {
  const bag = Object.fromEntries(Object.entries(r?.bag ?? {}).filter(([k, n]) => ITEMS[k] && Number.isInteger(n) && n > 0));
  return { name: cleanName(r?.name), bag, hp: Number.isFinite(r?.hp) ? r.hp : KINDS.sloop.hp, ship: shipOf(r?.ship), weapon: weaponOf(r?.weapon), sinks: Number.isInteger(r?.sinks) ? r.sinks : 0, lastSeen: r?.lastSeen ?? 0 };
}

/** A day counter in memory, for Node tests and wrangler dev without storage */
export function memoryCounter(start = {}) {
  const days = { ...start };
  return { get: day => days[day] ?? 0, put: (day, n) => { days[day] = n; }, days };
}

/** Captains and the world in memory, for Node tests and wrangler dev without storage @returns {Store & { rows: Map<string, CaptainRow>, world: any }} */
export function memoryStore() {
  const rows = new Map();
  const box = { sea: null };
  return {
    rows,
    captains: { load: id => rows.has(id) ? structuredClone(rows.get(id)) : null, save: (id, row) => { rows.set(id, structuredClone(row)); } },
    world: { load: () => box.sea && structuredClone(box.sea), save: w => { box.sea = structuredClone(w); }, get row() { return box.sea; } },
  };
}
