// Bigger ships in the page: bought with the shipwright's buttons, drawn with their own hull, lost on sinking. The rules: tests/sim/classes.test.mjs.
const wait = (ev, seconds) => ev(`new Promise(done => { const until = engine.time.now('world') + ${seconds}; const h = engine.onFixed(() => { if (engine.time.now('world') >= until) { h.remove(); done(); } }); })`);

export const specs = [{
  name: 'Bigger ships: Brigantine, then Galleon, bought at the shipwright and lost when sunk',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames, page }) {
    await ev(() => {
      const p = ports.list.find(p => p.id === 'gull');
      Object.assign(server.me, { x: p.anchor.x + 3, z: p.anchor.z, speed: 0, sail: 0, anchored: false });
      server.bag().change('gold', 2600);
    });
    await wait(ev, 0.3);
    await page.keyboard.press('KeyE');
    await wait(ev, 0.3);
    const state = () => ev(() => {
      const model = engine.scene.getObjectByName(net.state.id);
      return { kind: ships.player.kind, there: server.me.kind, guns: ships.player.guns.length / 2, gold: engine.inventory.of().count('gold'), model: model?.children.filter(o => o.name === 'sail').length,
        hud: document.querySelector('#pz-class').textContent, big: document.querySelector('[data-kind="flagship"]')?.disabled };
    });
    const start = await state();
    check('A captain starts in a sloop and cannot skip a size', start.kind === 'sloop' && start.guns === 4 && start.big === true, JSON.stringify(start));
    await page.click('[data-kind="brigantine"]');
    await wait(ev, 0.3); await frames(3);
    const mid = await state();
    check('500 doubloons: a Brigantine with five guns a side', mid.kind === 'brigantine' && mid.there === mid.kind && mid.guns === 5 && mid.gold === 2100 && mid.big === false, JSON.stringify(mid));
    await page.click('[data-kind="flagship"]');
    await wait(ev, 0.3); await frames(3);
    await page.keyboard.press('Escape'); await frames(5);
    const top = await state();
    check('2000 more: a Galleon with six guns a side and three masts', top.kind === 'flagship' && top.there === top.kind && top.guns === 6 && top.gold === 100 && top.model === 6 && top.hud === 'Galleon', JSON.stringify(top));
    await ev(() => { engine.dev.halt(); Object.assign(server.me, { x: -230, z: -300, shield: 0 }); server.sea.ships.damage(server.me, 999, 'shore'); engine.dev.step(8); });
    const sunk = await state();
    check('Sunk, the captain wakes in a sloop', sunk.kind === 'sloop' && sunk.there === 'sloop' && sunk.guns === 4 && sunk.model === 4, JSON.stringify(sunk));
  },
}];
