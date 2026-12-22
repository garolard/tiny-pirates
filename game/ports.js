// @ts-check
// Safe ports in the browser: the commerce screen. Dropping anchor inside a port's buoys opens it (T opens it again while moored): sell cargo,
// buy goods the port stocks, pay its shipwright (repairs, a bigger ship) and have its armory fit new guns, all through the ops of sim/ports.js (port.sell, port.buy,
// port.repair, port.fit, port.ship), which own the
// prices and the rules. picture/ports.js draws the posts and buoys.
import { createWindow } from 'threedog';
import { ICONS, GUNS, BLANK, shipIcon } from './hold.js';
import { CLASSES, HULLS, KINDS, levelOf } from '../sim/hulls.js';
import { WEAPONS } from '../sim/weapons.js';
import { PORTS, GOODS, safeWaters, sellPrice, buyPrice, mooredAt } from '../sim/ports.js';

/** @param {any} engine @param {{ ships: any }} deps */
// shortcut: the jetty has no collider, so a hull can pass through it; add one if players berth against it
export function createPorts(engine, { ships }) {
  /** The port the sloop is moored at: anchored inside its buoys */
  const moored = () => mooredAt(ships.player);

  // The commerce screen: the shared sea sails on while it is open; Esc or its close button closes it.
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
        level: levelOf(sh.kind),
        arms: Object.entries(WEAPONS).filter(([, w]) => w.price).map(([id, w]) => ({ id, ...w, fitted: sh.weapon === id })),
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
        ${CLASSES.map((c, i) => i === 0 ? '' : `<div class="pz-row pz-arm">${shipIcon(i)}<span><strong>${esc(c.name)}</strong><small>${HULLS[c.kind].guns} guns a side, ${KINDS[c.kind].hp} hull. Slower, with wider turns.${i > d.level + 1 ? ` Needs the ${esc(CLASSES[i - 1].name)} first.` : ''}</small></span>
          <button class="threedog-btn" data-act="ship" data-kind="${c.kind}"${off(can('port.ship', { port: d.p.id, kind: c.kind }))}>${i === d.level ? 'Yours' : i < d.level ? 'Outgrown' : `Buy (${c.price})`}</button></div>`).join('')}
        <p class="pz-trade-note">A new hull, with your weapon and cargo moved over. If it sinks, you are back in a sloop.</p>
        <h2>Armory</h2>
        ${d.arms.map(w => `<div class="pz-row pz-arm">${GUNS[w.id] ?? BLANK}<span><strong>${esc(w.name)}</strong><small>${esc(w.desc)}</small></span>
          <button class="threedog-btn" data-act="fit" data-weapon="${w.id}"${off(can('port.fit', { port: d.p.id, weapon: w.id }))}>${w.fitted ? 'Fitted' : `Fit (${w.price})`}</button></div>`).join('')}
        <p class="pz-trade-note">Replaces your cannons. If your ship sinks, it is lost.</p>
      </div>`;
    },
    onAction: (act, data) => {
      const p = moored();
      if (!p) return;
      const n = Number(data.n);
      if (act === 'sell') run('port.sell', { port: p.id, item: data.item, n });
      if (act === 'buy') run('port.buy', { port: p.id, item: data.item, n });
      if (act === 'repair') run('port.repair', { port: p.id, amount: n });
      if (act === 'ship') run('port.ship', { port: p.id, kind: data.kind });
      if (act === 'fit') run('port.fit', { port: p.id, weapon: data.weapon });
      screen.refresh();
    },
  });
  screen.el.classList.add('pz-commerce');

  engine.events.on('session:start', () => screen.toggle(false));
  // a trade lands when the server's bag comes back (game/net.js), a round trip after the click
  engine.events.on('hold:sync', () => { if (screen.open) screen.refresh(); });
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
