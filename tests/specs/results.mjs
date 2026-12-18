export const specs = [{
  name: 'Battle results and replay',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames, page }) {
    for (const [team, result] of [['enemy', 'VICTORY!'], ['player', 'SUNK!']]) {
      await ev(team => {
        for (const sh of ships.list) if (sh.team === team) ships.damage(sh, sh.hp, 'test');
      }, team);
      await frames(3);
      check(result, await page.locator('#pz-banner').isVisible() && await page.locator('#pz-banner-t').textContent() === result);
      await page.locator('#pz-again').click({ timeout: 3000 });
      await frames(4);
      check('Replay restores the fleet and clears the result', await ev(() =>
        !battle.state.over && ships.list.length === 4 && ships.list.every(s => s.alive) && !player.aim.active));
    }
  },
}];
