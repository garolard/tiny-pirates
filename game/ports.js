// @ts-check
// Safe ports: four friendly trading posts on the archipelago's outer islands. Each has an anchorage ringed by buoys; drop anchor inside it and the
// commerce screen opens (T opens it again while moored): sell cargo, buy goods the port stocks, and pay its shipwright to patch the hull.
// Prices differ by port, so a cargo bought cheap in one sells dear in another. Around each port lie safe waters: enemy captains break off
// there and hold their fire. Ops: port.sell, port.buy, port.repair. It changes gold and cargo through the hold (engine.inventory) and hp
// through ships.repair; nothing of its own is saved (prices are fixed, the hold and the hull are saved by their owners).
import { createWindow } from 'threedog';
import { ICONS, BLANK } from './hold.js';

/** Where the sloop may moor, meters from the anchorage's middle */
export const MOOR = 14;
/** Safe waters around each anchorage, meters */
export const SAFE = 42;
const GOODS = ['planks', 'rum', 'spices', 'silk'];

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

/** @param {any} engine @param {{ ships: any }} deps */
// shortcut: the jetty has no collider, so a hull can pass through it; add one if players berth against it
export function createPorts(engine, { ships }) {
  const base = item => engine.inventory.item(item)?.price ?? 1;
  /** What the port pays for one piece @param {Port} p @param {string} item */
  const sellPrice = (p, item) => Math.max(1, Math.round(base(item) * (p.factor[item] ?? 1) * 0.8));
  /** What one piece costs here @param {Port} p @param {string} item */
  const buyPrice = (p, item) => Math.max(1, Math.round(base(item) * (p.factor[item] ?? 1) * 1.2));
  const port = id => PORTS.find(p => p.id === id);

  /** The port the sloop is moored at: anchored inside its buoys */
  function moored() {
    const sh = ships.player;
    if (!sh?.alive || !sh.anchored) return null;
    return PORTS.find(p => Math.hypot(sh.x - p.anchor.x, sh.z - p.anchor.z) <= MOOR) ?? null;
  }
  const at = id => moored()?.id === id || 'notMoored';
  const whole = n => Number.isInteger(n) && n > 0;

  engine.ops.define('port.sell', {
    desc: 'Sell cargo from the hold to the port the sloop is moored at',
    args: { port: 'string', item: 'string', n: 'number' },
    atomic: true,
    can(e, { port: id, item, n }, ctx) {
      const ok = at(id);
      if (ok !== true) return ok;
      if (!GOODS.includes(item)) return 'notTraded';
      if (!whole(n)) return 'badCount';
      return e.inventory.of(ctx.actor).has(item, n) || 'notInHold';
    },
    run(e, { port: id, item, n }, ctx) {
      const bag = e.inventory.of(ctx.actor), pay = sellPrice(port(id), item) * n;
      bag.change(item, -n, { silent: true });
      bag.change('gold', pay, { silent: true });
      e.events.emit('port:trade', { port: id, item, n: -n, gold: pay });
      return pay;
    },
    reasons: { notMoored: 'Moor at this port first', notTraded: 'Not traded here', badCount: 'Sell a whole number', notInHold: 'Not that much in the hold' },
  });

  engine.ops.define('port.buy', {
    desc: 'Buy goods the port stocks, into the hold',
    args: { port: 'string', item: 'string', n: 'number' },
    atomic: true,
    can(e, { port: id, item, n }, ctx) {
      const ok = at(id);
      if (ok !== true) return ok;
      if (!port(id).stocks.includes(item)) return 'notStocked';
      if (!whole(n)) return 'badCount';
      const bag = e.inventory.of(ctx.actor);
      if (!bag.has('gold', buyPrice(port(id), item) * n)) return 'noGold';
      return bag.room(item) >= n || 'holdFull';
    },
    run(e, { port: id, item, n }, ctx) {
      const bag = e.inventory.of(ctx.actor), cost = buyPrice(port(id), item) * n;
      bag.change('gold', -cost, { silent: true });
      bag.change(item, n, { silent: true });
      e.events.emit('port:trade', { port: id, item, n, gold: -cost });
      return cost;
    },
    reasons: { notMoored: 'Moor at this port first', notStocked: 'This port does not sell it', badCount: 'Buy a whole number', noGold: 'Not enough doubloons', holdFull: 'No room in the hold' },
  });

  engine.ops.define('port.repair', {
    desc: 'Pay the port\'s shipwright to patch hull points',
    args: { port: 'string', amount: 'number' },
    atomic: true,
    can(e, { port: id, amount }, ctx) {
      const ok = at(id);
      if (ok !== true) return ok;
      const sh = ships.player;
      if (sh.hp >= sh.maxHp) return 'hullSound';
      if (!whole(amount)) return 'badCount';
      return e.inventory.of(ctx.actor).has('gold', port(id).yard * amount) || 'noGold';
    },
    run(e, { port: id, amount }, ctx) {
      const sh = ships.player, points = Math.min(amount, Math.ceil(sh.maxHp - sh.hp)), cost = port(id).yard * points;
      e.inventory.of(ctx.actor).change('gold', -cost, { silent: true });
      ships.repair(sh, points);
      return cost;
    },
    reasons: { notMoored: 'Moor at this port first', hullSound: 'The hull is sound', badCount: 'Repair a whole number of points', noGold: 'Not enough doubloons' },
  });

  // The commerce screen: freezes the sea while open, closes with Esc or its close button.
  const run = (op, args) => engine.ops.run(op, args, { source: 'player' });
  const can = (op, args) => engine.ops.can(op, args).ok;
  /** The hull points the gold on hand can pay for, up to what is missing */
  const affordable = p => {
    const sh = ships.player;
    if (!sh) return 0;
    return Math.min(Math.ceil(sh.maxHp - sh.hp), Math.floor(engine.inventory.of().count('gold') / p.yard));
  };
  const screen = createWindow(engine, {
    id: 'commerce',
    title: () => moored()?.name ?? 'Port',
    data: () => {
      const p = moored(), sh = ships.player, bag = engine.inventory.of();
      if (!p || !sh) return null;
      return {
        p, gold: bag.count('gold'), tons: bag.weight, maxTons: bag.maxWeight, hp: Math.ceil(sh.hp), maxHp: sh.maxHp,
        goods: GOODS.map(item => ({ item, def: engine.inventory.item(item), held: bag.count(item), sell: sellPrice(p, item),
          buy: p.stocks.includes(item) ? buyPrice(p, item) : null, factor: p.factor[item] })),
        fix: affordable(p),
      };
    },
    render: (d, { esc }) => {
      if (!d) return '<p>Moor inside a port\'s buoys to trade.</p>';
      const off = ok => ok ? '' : ' disabled';
      const tag = f => f <= 0.8 ? '<em class="ok">cheap here</em>' : f >= 1.2 ? '<em class="hot">in demand</em>' : '';
      const missing = d.maxHp - d.hp, ten = Math.min(10, missing);
      return `<div class="pz-trade">
        <div class="pz-row pz-trade-purse"><span class="pz-gold">${ICONS.gold}<strong>${d.gold}</strong> doubloons</span><span>Hold ${d.tons} / ${d.maxTons} tons</span></div>
        <h2>Market</h2>
        <table><thead><tr><th></th><th>Good</th><th>Aboard</th><th>Sells for</th><th></th><th>Buy at</th><th></th></tr></thead><tbody>
        ${d.goods.map(g => `<tr>
          <td>${ICONS[g.item] ?? BLANK}</td><td>${esc(g.def.name)} ${tag(g.factor)}</td><td>${g.held}</td>
          <td>${g.sell}</td>
          <td><button class="threedog-btn" data-act="sell" data-item="${g.item}" data-n="1"${off(can('port.sell', { port: d.p.id, item: g.item, n: 1 }))}>Sell 1</button>
            <button class="threedog-btn" data-act="sell" data-item="${g.item}" data-n="${g.held}"${off(g.held > 0)}>Sell all</button></td>
          <td>${g.buy ?? '–'}</td>
          <td>${g.buy == null ? '' : `<button class="threedog-btn" data-act="buy" data-item="${g.item}" data-n="1"${off(can('port.buy', { port: d.p.id, item: g.item, n: 1 }))}>Buy 1</button>`}</td>
        </tr>`).join('')}
        </tbody></table>
        <h2>Shipwright</h2>
        <div class="pz-row"><span>Hull ${d.hp} / ${d.maxHp}</span><span>${d.p.yard} doubloon${d.p.yard > 1 ? 's' : ''} a point</span></div>
        <div class="pz-row pz-yard">
          <button class="threedog-btn" data-act="repair" data-n="${ten}"${off(ten > 0 && can('port.repair', { port: d.p.id, amount: ten }))}>Patch ${ten || 10} (${(ten || 10) * d.p.yard})</button>
          <button class="threedog-btn" data-act="repair" data-n="${d.fix}"${off(d.fix > 0)}>${d.fix >= missing && missing > 0 ? 'Repair all' : 'Repair what I can afford'} (${d.fix * d.p.yard})</button>
        </div>
        <p class="pz-trade-note">${missing <= 0 ? 'The hull is sound.' : d.fix < missing ? `Full repair costs ${missing * d.p.yard}.` : ''}</p>
      </div>`;
    },
    onAction: (act, data) => {
      const p = moored();
      if (!p) return;
      const n = Number(data.n);
      if (act === 'sell') run('port.sell', { port: p.id, item: data.item, n });
      if (act === 'buy') run('port.buy', { port: p.id, item: data.item, n });
      if (act === 'repair') run('port.repair', { port: p.id, amount: n });
      screen.refresh();
    },
  });
  screen.el.classList.add('pz-commerce');

  let held = null;
  engine.events.on('ui:open', id => { if (id === 'commerce') held = engine.time.freeze('commerce'); });
  engine.events.on('ui:close', id => { if (id === 'commerce') { held?.remove(); held = null; } });
  engine.events.on('session:start', () => screen.toggle(false));
  // Dropping anchor inside a port's buoys opens the market; T opens it again while moored.
  engine.events.on('ship:anchor', ({ id, anchored }) => { if (anchored && id === ships.player?.id && moored()) screen.toggle(true); });
  function frame() {
    if (engine.input.enabled && engine.input.pressed('trade')) trade();
  }
  /** Open the market, if the sloop is moored */
  function trade() { if (moored()) screen.toggle(true); }

  engine.describe.add('ports', () => {
    const sh = ships.player, p = moored(), near = sh ? safeWaters(sh.x, sh.z) : null;
    return { moored: p?.id ?? null, safe: near?.id ?? null, open: screen.open };
  });

  return {
    frame, moored, trade, screen, list: PORTS,
    /** The port whose safe waters the sloop is in, or null */
    get near() { const sh = ships.player; return sh?.alive ? safeWaters(sh.x, sh.z) : null; },
  };
}
