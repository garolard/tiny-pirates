// Ports trade on the server (the in-page sea): the page checks an op on its mirror first, the server decides, and the gold and cargo come
// back with the captain's bag a snapshot later (game/net.js).
/** Let the sea run this many seconds of world time (a round trip and a snapshot) */
const wait = (ev, seconds) => ev(`new Promise(done => { const until = engine.time.now('world') + ${seconds}; const h = engine.onFixed(() => { if (engine.time.now('world') >= until) { h.remove(); done(); } }); })`);

export const specs = [{
  name: 'Safe ports: anchoring inside the buoys opens the market; sell, buy and the shipwright',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames, page }) {
    await ev(() => {
      const p = ports.list.find(p => p.id === 'gull');
      Object.assign(server.me, { x: p.anchor.x + 25, z: p.anchor.z, speed: 0, sail: 0, anchored: false });
    });
    await wait(ev, 0.3);
    await ev(() => engine.ops.run('ship.anchor', { ship: net.state.id }));
    await wait(ev, 0.3);
    const outside = await ev(() => {
      const r = { anchored: server.me.anchored, open: ports.screen.open, sell: engine.ops.can('port.sell', { port: 'gull', item: 'rum', n: 1 }).code };
      engine.ops.run('ship.anchor', { ship: net.state.id });
      return r;
    });
    check('Anchoring outside the buoys opens nothing and trade is refused', outside.anchored && !outside.open && outside.sell === 'notMoored', JSON.stringify(outside));

    await ev(() => {
      const p = ports.list.find(p => p.id === 'gull'), bag = server.bag();
      Object.assign(server.me, { x: p.anchor.x + 3, z: p.anchor.z, speed: 0, sail: 0, hp: 60, anchored: false });
      bag.change('gold', 50); bag.change('silk', 2);
    });
    await wait(ev, 0.3);
    await page.keyboard.press('KeyE');
    await wait(ev, 0.3);
    const opened = await ev(() => ({ open: ports.screen.open, moored: engine.describe().ports.moored }));
    check('E inside the buoys drops anchor and opens the market', opened.open && opened.moored === 'gull', JSON.stringify(opened));

    const run = (op, a) => ev(`engine.ops.run('${op}', { port: 'gull', ...${JSON.stringify(a)} }).ok`);
    const gold = () => ev(() => engine.inventory.of().count('gold'));
    const sold = await run('port.sell', { item: 'silk', n: 2 });
    await wait(ev, 0.3);
    const afterSell = await gold();
    const notStocked = await ev(() => engine.ops.can('port.buy', { port: 'gull', item: 'silk', n: 1 }).code);
    const bought = await run('port.buy', { item: 'spices', n: 1 });
    await wait(ev, 0.3);
    const afterBuy = await gold();
    const poor = await ev(() => engine.ops.can('port.buy', { port: 'gull', item: 'spices', n: 99 }).code);
    const repaired = await run('port.repair', { amount: 10 });
    await wait(ev, 0.3);
    const trade = { sold, afterSell, notStocked, bought, afterBuy, poor, repaired, ...await ev(() => ({ hp: ships.player.hp, gold: engine.inventory.of().count('gold'), spices: engine.inventory.of().count('spices') })) };
    check('Selling pays the port price', trade.sold && trade.afterSell === 114, JSON.stringify(trade));
    check('Only stocked goods can be bought, for gold on hand', trade.notStocked === 'notStocked' && trade.bought && trade.afterBuy === 91 && trade.spices === 1 && trade.poor === 'noGold', JSON.stringify(trade));
    check('The shipwright patches hull for gold', trade.repaired && trade.hp === 70 && trade.gold === 71, JSON.stringify(trade));

    await ev(() => { const bag = server.bag(); bag.change('rum', bag.maxWeight - bag.weight); });
    await wait(ev, 0.3);
    const full = await ev(() => engine.ops.can('port.buy', { port: 'gull', item: 'planks', n: 1 }).code);
    check('A full hold cannot buy', full === 'holdFull', full);

    await page.keyboard.press('Escape');
    await frames(3);
    check('Esc closes the market', await ev(() => !ports.screen.open));
  },
}, {
  name: 'Safe waters: an enemy captain breaks off and holds fire near a port',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    const r = await ev(() => {
      engine.dev.halt();
      const S = server.sea, p = ports.list.find(p => p.id === 'cinder'), brig = S.ships.get('brig-1');
      Object.assign(server.me, { x: p.anchor.x, z: p.anchor.z, speed: 0, anchored: true, shield: 0 });
      Object.assign(brig, { x: p.anchor.x + 24, z: p.anchor.z + 6, speed: 0 });
      let fired = 0;
      const off = engine.events.on('ball:launch', () => { fired++; });
      engine.dev.step(6);
      off.remove?.();
      return { chasing: S.bots.orders()['brig-1'].chasing, fired, hp: server.me.hp };
    });
    check('The brig does not chase or fire at a sloop in safe waters', !r.chasing && r.fired === 0 && r.hp === 100, JSON.stringify(r));
  },
}];
