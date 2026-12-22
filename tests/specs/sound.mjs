export const specs = [{
  name: 'Audio unlock and broadside',
  url: '/?fresh=1',
  async run({ check, ev, page, frames }) {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.locator('.threedog-title button').first().click({ timeout: 5000 });
    await page.locator('.pz-captain button[type=submit]').click({ timeout: 5000 });
    await page.waitForFunction(() => engine.audio.running && engine.input.enabled, null, { timeout: 5000 });
    await frames(30);
    const mix = await ev(() => engine.audio.info);
    check('Sea layers are active after Start', mix.voices.water && mix.voices.wind && mix.voices.wash, mix);
    check('Guns and impacts have a reverb send', mix.reverb?.built, mix);
    // out of the safe port it wakes in (no firing there); the server fires and the launch comes back as an event
    await ev(() => Object.assign(server.me, { x: 0, z: 0, h: Math.PI, anchored: true, speed: 0 }));
    await frames(12);
    await ev(() => engine.ops.run('ship.fire', { ship: net.state.id, x: -18, z: 0 }));
    await frames(12);
    check('A broadside starts cannon voices', await ev(() => engine.audio.info.voices.cannon > 0));
    await ev(() => { engine.weather.auto = false; engine.weather.set('storm', { seconds: 0 }); });
    const peak = await ev(async () => {
      await __t.until(() => engine.time.left('storm-thunder') > 0, 4000);
      return { flash: engine.picture.lights.sun.intensity, thunder: engine.audio.info.voices.thunder };
    });
    check('Lightning arrives before thunder', !peak.thunder && peak.flash > 1, peak);
    await ev(async () => { await __t.until(() => engine.audio.info.voices.thunder > 0, 4000); });
    const gale = await ev(() => engine.audio.info);
    check('Thunder sounds after the flash', gale.voices.thunder > 0 && await ev(() => engine.picture.lights.sun.intensity < 1));
    check('Storm adds rainfall to the mix', gale.voices.rain > 0, gale);
  },
}, {
  name: 'Storm respects reduced motion',
  url: '/?fresh=1&play=1&weather=storm&time=13:00',
  async run({ check, ev, page }) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const power = await ev(async () => {
      await __t.until(() => engine.time.left('storm-thunder') > 0, 4000);
      return engine.picture.lights.sun.intensity;
    });
    check('Thunder is queued without the light pulse', power < 1, power);
  },
}];
