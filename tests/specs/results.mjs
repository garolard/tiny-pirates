export const specs = [{
  name: 'Sinking enemies never ends the game and the fleet is reinforced',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames, page }) {
    const start = await ev(() => {
      const sh = ships.player, foes = ships.list.filter(s => s.team === 'enemy');
      return { port: ports.moored()?.id, anchored: sh.anchored, foes: foes.length,
        nearest: Math.min(...foes.map(f => Math.hypot(f.x - sh.x, f.z - sh.z))) };
    });
    check('A new game starts moored in a safe port, five enemies far off', !!start.port && start.anchored && start.foes === 5 && start.nearest >= 150, start);

    const after = await ev(() => {
      engine.dev.halt();
      for (const sh of [...ships.list]) if (sh.team === 'enemy') ships.damage(sh, sh.hp, 'test');
      engine.dev.step(8);
      const wrecks = ships.list.length - 1, over = battle.state.over;
      const counts = [], near = [];
      for (let i = 0; i < 6; i++) {
        const known = new Set(ships.list);
        battle.state.wait = 1;   // skip most of the delay
        engine.dev.step(1.5);
        counts.push(ships.list.filter(s => s.team === 'enemy' && s.alive).length);
        for (const s of ships.list) if (!known.has(s)) near.push(Math.hypot(s.x - ships.player.x, s.z - ships.player.z));
      }
      return { wrecks, over, counts, near: Math.min(...near), ids: new Set(ships.list.map(s => s.id)).size, total: ships.list.length };
    });
    check('No victory, and wrecks leave the sea', after.over === null && after.wrecks === 0, after);
    check('Enemies return one at a time up to five, far from the sloop', after.counts.join() === '1,2,3,4,5,5' && after.near >= 140 && after.ids === after.total, after);

  },
}, {
  name: 'Losing shows the banner; sailing again restores the fleet',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames, page }) {
    await ev(() => { ships.damage(ships.player, ships.player.hp, 'test'); });
    await frames(3);
    check('SUNK!', await page.locator('#pz-banner').isVisible() && await page.locator('#pz-banner-t').textContent() === 'SUNK!');
    await page.locator('#pz-again').click({ timeout: 3000 });
    await frames(4);
    check('Replay restores the fleet and clears the result', await ev(() =>
      !battle.state.over && ships.list.length === 6 && ships.list.every(s => s.alive) && !!ports.moored() && !player.aim.active));
  },
}];
