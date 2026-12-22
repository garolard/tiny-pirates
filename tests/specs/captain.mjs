// Start asks the captain's name and joins the shared sea under it (here the in-page sea). There is no Continue: the server keeps the captain,
// and this machine remembers the name for the next Start.
export const specs = [{
  name: 'Start asks the captain name, sails under it, and the next Start offers it again',
  url: '/?fresh=1',
  async run({ check, ev, page }) {
    const titles = await page.locator('.threedog-title button').allTextContents();
    check('The title offers no Continue', titles.length >= 2 && !titles.some(t => /continue/i.test(t)), JSON.stringify(titles));
    const start = () => page.locator('.threedog-title button').first().click({ timeout: 5000 });
    await start();
    await page.locator('#pz-name').press('Escape');
    check('Back returns to the title', await ev(() => !engine.ui.isOpen('captain') && engine.ui.isOpen('title')));
    await start();
    await page.locator('#pz-name').fill('  Anne Bonny ');
    await page.locator('#pz-name').press('Enter');
    await page.waitForFunction(() => engine.input.enabled && net.state.status === 'open', null, { timeout: 5000 });
    const sailing = await ev(() => ({ name: engine.vars.get('captain'), ship: server.me?.name, hud: ships.player?.name }));
    check('The captain sails under the trimmed name', sailing.name === 'Anne Bonny' && sailing.ship === 'Anne Bonny' && sailing.hud === 'Anne Bonny', JSON.stringify(sailing));
    await ev(() => engine.session.quit());
    await page.waitForFunction(() => engine.ui.isOpen('title'), null, { timeout: 5000 });
    const left = await ev(() => ({ status: net.state.status, aboard: server.room.captains.size }));
    check('Quitting leaves the sea', left.status === 'idle' && left.aboard === 0, JSON.stringify(left));
    await start();
    check('The next Start offers the same name', await page.locator('#pz-name').inputValue() === 'Anne Bonny');
  },
}];
