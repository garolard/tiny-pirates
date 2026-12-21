export const specs = [{
  name: 'Loot: sailing through flotsam fills the hold, wrecks spill cargo, a full hold leaves it floating',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    const start = await ev(() => ({ floating: loot.list.length, hold: engine.describe().hold, ahead: loot.get('loot-1')?.goods }));
    check('A new game scatters flotsam and starts with an empty hold', start.floating === 18 && start.hold.tons === 0 && start.hold.gold === 0, JSON.stringify(start));

    const taken = await ev(() => { Object.assign(ships.player, { anchored: false, sail: 0.5 }); for (let i = 0; i < 9 * 60; i++) engine.dev.step(1 / 60); return engine.describe().hold; });
    check('Sailing ahead hauls the barrel ahead of the start into the hold', taken.cargo.rum === 2 && taken.tons === 2, JSON.stringify(taken));

    const wreck = await ev(() => {
      const brig = ships.get('brig-1'), before = loot.list.length;
      ships.damage(brig, brig.hp, 'test');
      const spilt = loot.list.slice(before).map(p => ({ kind: p.kind, goods: p.goods, d: Math.hypot(p.x - brig.x, p.z - brig.z) }));
      return { spilt };
    });
    check('A sunk brig spills a pay chest and two crates near where it went down',
      wreck.spilt.length === 3 && wreck.spilt.filter(p => p.goods.gold >= 40).length === 1 && wreck.spilt.every(p => p.d < 15), wreck);

    const full = await ev(() => {
      const bag = engine.inventory.of(), sh = ships.player;
      bag.change('silk', bag.maxWeight - bag.weight);
      const p = loot.add({ kind: 'crate', goods: { spices: 2 }, x: sh.x, z: sh.z });
      const refused = engine.ops.run('loot.take', { id: p.id });
      const gold = loot.add({ kind: 'chest', goods: { gold: 30 }, x: sh.x, z: sh.z });
      const coins = engine.ops.run('loot.take', { id: gold.id });
      return { refused: refused.code, stillFloating: !!loot.get(p.id), coins: coins.ok, gold: bag.count('gold'), tons: bag.weight };
    });
    check('A full hold refuses cargo and leaves it floating', full.refused === 'holdFull' && full.stillFloating, full);
    check('Doubloons weigh nothing and still come aboard', full.coins && full.gold === 30 && full.tons === 20, full);
  },
}, {
  name: 'The ship window: I opens it over a frozen sea; repair and jettison; the hold and loot survive a save',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames, page }) {
    await ev(() => {
      ships.player.hp = 50;
      const bag = engine.inventory.of();
      bag.change('planks', 2); bag.change('rum', 1); bag.change('gold', 40);
    });
    await frames(2);
    await page.keyboard.press('KeyI');
    await frames(3);
    const open = await ev(() => ({ visible: !document.querySelector('.pz-ship').hidden, frozen: engine.time.frozen ?? null, rows: document.querySelectorAll('.pz-cargo li').length }));
    check('I opens the ship window with one row per cargo', open.visible && open.rows === 2, open);

    await page.locator('.pz-ship button[data-act=use]').click();
    await frames(2);
    const repaired = await ev(() => ({ hp: ships.player.hp, planks: engine.inventory.of().count('planks') }));
    check('Repair uses one plank for 20 hull', repaired.hp === 70 && repaired.planks === 1, repaired);

    await page.locator('.pz-ship button[data-act=throw][data-key=rum]').click();
    await frames(2);
    const thrown = await ev(() => { const p = loot.list.at(-1); return { rum: engine.inventory.of().count('rum'), goods: p.goods, armed: p.armed }; });
    check('Throw drops the piece astern, not taken back at once', thrown.rum === 0 && thrown.goods.rum === 1 && !thrown.armed, thrown);

    await page.keyboard.press('Escape');
    await frames(3);
    check('Esc closes it', await ev(() => document.querySelector('.pz-ship').hidden));

    const restored = await ev(async () => {
      const snap = engine.saves.collect(), count = loot.list.length;
      engine.inventory.of().change('gold', -40);
      loot.clear();
      await engine.saves.apply(snap);
      return { gold: engine.inventory.of().count('gold'), planks: engine.inventory.of().count('planks'), floating: loot.list.length, count, hp: ships.player.hp };
    });
    check('A save keeps the hold, the hull and the floating loot', restored.gold === 40 && restored.planks === 1 && restored.floating === restored.count && restored.hp === 70, restored);
  },
}];
