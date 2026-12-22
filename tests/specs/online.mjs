// The shared sea's notices (the in-page sea of test builds stands in for the server): a full sea turns a captain away with a way to try again,
// a dropped link reconnects to the same captain. (The round trip readout shows only against a real server: game/hud.js ping.)
export const specs = [{
  name: 'The sea is full: the 26th captain is turned away, and Try again gets aboard once a berth frees',
  url: '/?fresh=1',
  async run({ check, ev, page, frames }) {
    const extras = await ev(() => { const ids = []; for (let i = 0; i < 25; i++) ids.push(server.addCaptain(`Crew ${i + 1}`)); return ids.filter(Boolean).length; });
    await page.locator('.threedog-title button').first().click({ timeout: 5000 });
    await page.locator('.pz-captain button[type=submit]').click({ timeout: 5000 });
    await page.waitForFunction(() => engine.input.enabled && net.state.status === 'refused', null, { timeout: 5000 });
    await frames(3);
    const turned = await ev(() => ({ status: net.state.status, code: net.state.code, msg: document.querySelector('#pz-msg-t').textContent,
      retry: getComputedStyle(document.querySelector('#pz-retry')).display !== 'none' }));
    check('Twenty-five captains fill the sea; the next is told it is full and offered Try again',
      extras === 25 && turned.code === 'full' && turned.msg === 'The sea is full' && turned.retry, JSON.stringify(turned));
    await ev(() => { const id = server.room.captains.keys().next().value; server.room.leave(server.room.captains.get(id)); });
    await page.locator('#pz-retry').click({ timeout: 5000 });
    await page.waitForFunction(() => net.state.status === 'open' && !!ships.player, null, { timeout: 5000 });
    await frames(3);
    const aboard = await ev(() => ({ status: net.state.status, retry: getComputedStyle(document.querySelector('#pz-retry')).display, captains: server.room.captains.size }));
    check('A freed berth lets the captain aboard and the button goes', aboard.status === 'open' && aboard.retry === 'none' && aboard.captains === 25, JSON.stringify(aboard));
  },
}, {
  name: 'A dropped link says Reconnecting… and comes back to the same captain',
  url: '/?fresh=1&play=1',
  async run({ check, ev, page, frames }) {
    await ev(() => __t.until(() => net.state.snaps > 20, 5000));
    const before = await ev(() => {
      const id = net.state.id, c = server.room.captains.get(id);
      c.link.close(4001, 'silent'); server.room.leave(c);   // the server drops the link, as for a silent captain
      return id;
    });
    await frames(3);
    const notice = await ev(() => ({ status: net.state.status, msg: document.querySelector('#pz-msg-t').textContent }));
    check('The HUD says Reconnecting…', notice.status !== 'open' && notice.msg === 'Reconnecting…', JSON.stringify(notice));
    await page.waitForFunction(() => net.state.status === 'open', null, { timeout: 5000 });
    const after = await ev(() => ({ id: net.state.id, ship: !!ships.player, msg: document.querySelector('#pz-msg-t').textContent }));
    check('The same captain is back aboard and the notice clears', after.id === before && after.ship && after.msg !== 'Reconnecting…', JSON.stringify(after));
  },
}];
