export const specs = [{
  name: 'Safe ports: anchoring inside the buoys opens the market; sell, buy and the shipwright',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames, page }) {
    const outside = await ev(() => {
      const p = ports.list.find(p => p.id === 'gull');
      Object.assign(ships.player, { x: p.anchor.x + 25, z: p.anchor.z, speed: 0, anchored: false });
      engine.ops.run('ship.anchor', { ship: 'player' });
      const r = { open: ports.screen.open, sell: engine.ops.can('port.sell', { port: 'gull', item: 'rum', n: 1 }).code };
      engine.ops.run('ship.anchor', { ship: 'player' });
      return r;
    });
    check('Anchoring outside the buoys opens nothing and trade is refused', !outside.open && outside.sell === 'notMoored', outside);

    await ev(() => {
      const p = ports.list.find(p => p.id === 'gull'), bag = engine.inventory.of();
      Object.assign(ships.player, { x: p.anchor.x + 3, z: p.anchor.z, speed: 0, hp: 60, anchored: false });
      bag.change('gold', 50); bag.change('silk', 2);
    });
    await page.keyboard.press('KeyE');
    await frames(3);
    const opened = await ev(() => ({ open: ports.screen.open, moored: engine.describe().ports.moored, frozen: engine.describe().ports.open }));
    check('E inside the buoys drops anchor and opens the market', opened.open && opened.moored === 'gull', opened);

    const trade = await ev(() => {
      const bag = engine.inventory.of(), run = (op, a) => engine.ops.run(op, { port: 'gull', ...a });
      const sold = run('port.sell', { item: 'silk', n: 2 }), afterSell = bag.count('gold');
      const notStocked = engine.ops.can('port.buy', { port: 'gull', item: 'silk', n: 1 }).code;
      const bought = run('port.buy', { item: 'spices', n: 1 }), afterBuy = bag.count('gold');
      const poor = engine.ops.can('port.buy', { port: 'gull', item: 'spices', n: 99 }).code;
      const repaired = run('port.repair', { amount: 10 });
      return { sold: sold.value, afterSell, notStocked, bought: bought.value, afterBuy, poor, repaired: repaired.value, hp: ships.player.hp, gold: bag.count('gold'), spices: bag.count('spices') };
    });
    check('Selling pays the port price', trade.sold === 64 && trade.afterSell === 114, trade);
    check('Only stocked goods can be bought, for gold on hand', trade.notStocked === 'notStocked' && trade.bought === 23 && trade.afterBuy === 91 && trade.spices === 1 && trade.poor === 'noGold', trade);
    check('The shipwright patches hull for gold', trade.repaired === 20 && trade.hp === 70 && trade.gold === 71, trade);

    const full = await ev(() => {
      const bag = engine.inventory.of();
      bag.change('rum', bag.maxWeight - bag.weight);
      return engine.ops.can('port.buy', { port: 'gull', item: 'planks', n: 1 }).code;
    });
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
      const p = ports.list.find(p => p.id === 'cinder'), brig = ships.get('brig-1');
      Object.assign(ships.player, { x: p.anchor.x, z: p.anchor.z, speed: 0, anchored: true });
      Object.assign(brig, { x: p.anchor.x + 24, z: p.anchor.z + 6, speed: 0 });
      let fired = 0;
      const off = engine.events.on('ship:fire', ({ id }) => { if (id === 'brig-1') fired++; });
      for (let i = 0; i < 6 * 60; i++) engine.dev.step(1 / 60);
      off.remove?.();
      return { chasing: engine.describe().bots['brig-1'].chasing, fired, hp: ships.player.hp };
    });
    check('The brig does not chase or fire at a sloop in safe waters', !r.chasing && r.fired === 0 && r.hp === 100, r);
  },
}];
