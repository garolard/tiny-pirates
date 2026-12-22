// Loot and the hold live on the server (the in-page sea, game/local-sea.js): it scatters the flotsam, hauls it in and spills wrecks; the page
// gets the pieces near the sloop and the captain's bag (game/net.js). Two captains racing for one crate: tests/sim/trade.test.mjs.
/** Let the sea run this many seconds of world time (a round trip and a snapshot) */
const wait = (ev, seconds) => ev(`new Promise(done => { const until = engine.time.now('world') + ${seconds}; const h = engine.onFixed(() => { if (engine.time.now('world') >= until) { h.remove(); done(); } }); })`);

export const specs = [{
  name: 'Loot: sailing through flotsam fills the hold, wrecks spill cargo, a full hold leaves it floating',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    const start = await ev(() => ({ floating: server.sea.loot.list.length, seen: loot.list.length, hold: engine.describe().hold, ahead: !!server.sea.loot.get('loot-1') }));
    check('The first captain aboard scatters flotsam and starts with an empty hold; the page knows the pieces near it',
      start.floating === 18 && start.ahead && start.seen >= 1 && start.seen < 18 && start.hold.tons === 0 && start.hold.gold === 0, JSON.stringify(start));

    const taken = await ev(() => {
      engine.dev.halt();
      Object.assign(server.me, { anchored: false, sail: 0.5 });
      engine.dev.step(9);
      return { hold: engine.describe().hold, gone: !server.sea.loot.get('loot-1') && !loot.get('loot-1') };
    });
    check('Sailing ahead hauls the barrel ahead of the start; the hold shows it', taken.hold.cargo.rum === 2 && taken.hold.tons === 2 && taken.gone, JSON.stringify(taken));

    const wreck = await ev(() => {
      const S = server.sea, brig = S.ships.get('brig-1'), before = S.loot.list.length;
      S.ships.damage(brig, brig.hp, 'test');
      const spilt = S.loot.list.slice(before).map(p => ({ kind: p.kind, goods: p.goods, d: Math.hypot(p.x - brig.x, p.z - brig.z) }));
      return { spilt };
    });
    check('A sunk brig spills a pay chest and two crates near where it went down',
      wreck.spilt.length === 3 && wreck.spilt.filter(p => p.goods.gold >= 40).length === 1 && wreck.spilt.every(p => p.d < 15), JSON.stringify(wreck));

    const full = await ev(() => {
      const S = server.sea, bag = server.bag(), sh = server.me;
      bag.change('silk', bag.maxWeight - bag.weight);
      Object.assign(sh, { anchored: true, speed: 0 });
      const p = S.loot.add({ kind: 'crate', goods: { spices: 2 }, x: sh.x, z: sh.z });
      const gold = S.loot.add({ kind: 'chest', goods: { gold: 30 }, x: sh.x, z: sh.z });
      engine.dev.step(0.5);
      const mine = engine.inventory.of();
      return { stillFloating: !!S.loot.get(p.id), chest: !!S.loot.get(gold.id), gold: mine.count('gold'), tons: mine.weight, spices: mine.count('spices') };
    });
    check('A full hold leaves cargo floating', full.stillFloating && full.spices === 0, JSON.stringify(full));
    check('Doubloons weigh nothing and still come aboard', !full.chest && full.gold === 30 && full.tons === 20, JSON.stringify(full));
  },
}, {
  name: 'The ship window: I opens it while the sea sails on; repair and jettison go through the server',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames, page }) {
    await ev(() => {
      server.me.hp = 50;
      const bag = server.bag();
      bag.change('planks', 2); bag.change('rum', 1); bag.change('gold', 40);
    });
    await wait(ev, 0.3);
    await page.keyboard.press('KeyI');
    await frames(3);
    const open = await ev(() => ({ visible: !document.querySelector('.pz-ship').hidden, frozen: engine.time.frozen ?? false, rows: document.querySelectorAll('.pz-cargo li').length }));
    check('I opens the ship window with one row per cargo; nothing pauses the sea', open.visible && open.rows === 2 && !open.frozen, JSON.stringify(open));

    await page.locator('.pz-ship button[data-act=use]').click();
    await wait(ev, 0.3);
    const repaired = await ev(() => ({ hp: ships.player.hp, server: server.me.hp, planks: engine.inventory.of().count('planks') }));
    check('Repair uses one plank for 20 hull', repaired.hp === 70 && repaired.server === 70 && repaired.planks === 1, JSON.stringify(repaired));

    await page.locator('.pz-ship button[data-act=throw][data-key=rum]').click();
    await wait(ev, 0.3);
    const thrown = await ev(() => { const p = server.sea.loot.list.at(-1); return { rum: engine.inventory.of().count('rum'), goods: p.goods, armed: p.armed, seen: !!loot.get(p.id) }; });
    check('Throw drops the piece astern, not taken back at once', thrown.rum === 0 && thrown.goods.rum === 1 && !thrown.armed && thrown.seen, JSON.stringify(thrown));

    await page.keyboard.press('Escape');
    await frames(3);
    check('Esc closes it', await ev(() => document.querySelector('.pz-ship').hidden));
  },
}];
