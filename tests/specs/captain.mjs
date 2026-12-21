export const specs = [{
  name: 'Start asks the captain name, and Continue brings it back',
  url: '/?fresh=1',
  async run({ check, ev, page }) {
    const start = () => page.locator('.threedog-title button').first().click({ timeout: 5000 });
    await start();
    await page.screenshot({ path: '/private/tmp/claude-501/s/211433629455/scratchpad/captain.png' });
    await page.locator('#pz-name').press('Escape');
    check('Back returns to the title', await ev(() => !engine.ui.isOpen('captain') && engine.ui.isOpen('title')));
    await start();
    await page.locator('#pz-name').fill('  Anne Bonny ');
    await page.locator('#pz-name').press('Enter');
    await page.waitForFunction(() => engine.input.enabled && engine.vars.get('captain'), null, { timeout: 5000 });
    check('The new game keeps the trimmed name', await ev(() => engine.vars.get('captain') === 'Anne Bonny'));
    const kept = await ev(async () => {
      await engine.saves.save('auto');
      await engine.session.quit();
      const cleared = engine.vars.get('captain') === undefined;
      await engine.session.load('auto');
      return { cleared, name: engine.vars.get('captain'), asked: engine.ui.isOpen('captain') };
    });
    check('The save holds the name', kept.cleared && kept.name === 'Anne Bonny' && !kept.asked, kept);
  },
}];
