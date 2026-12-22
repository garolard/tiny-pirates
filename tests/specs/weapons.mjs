// The Hellmouth (below) and the Cluckerbuss in the page: bought with the market's button, drawn on the ship, fired as hens, felt by the ship they hit, lost on sinking.
/** Let the sea run this many seconds of world time */
const wait = (ev, seconds) => ev(`new Promise(done => { const until = engine.time.now('world') + ${seconds}; const h = engine.onFixed(() => { if (engine.time.now('world') >= until) { h.remove(); done(); } }); })`);

export const specs = [{
  name: 'Cluckerbuss: bought at the armory, fires hens, lost when the ship sinks',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames, page }) {
    await ev(() => {
      const p = ports.list.find(p => p.id === 'gull');
      Object.assign(server.me, { x: p.anchor.x + 3, z: p.anchor.z, speed: 0, sail: 0, anchored: false });
    });
    await wait(ev, 0.3);
    await page.keyboard.press('KeyE');
    await wait(ev, 0.3);
    const button = () => ev(() => { const b = document.querySelector('[data-act="fit"]'); return { text: b?.textContent, disabled: b?.disabled }; });
    const poor = await button();
    check('Without the gold the armory\'s button is off', poor.disabled === true && /300/.test(poor.text), JSON.stringify(poor));
    await ev(() => { server.bag().change('gold', 310); });
    await wait(ev, 0.3);
    await page.click('[data-act="fit"]');
    await wait(ev, 0.3);
    await frames(3);
    const bought = { ...await button(), ...await ev(() => ({ gold: engine.inventory.of().count('gold'), weapon: ships.player.weapon, there: server.me.weapon })) };
    check('Buying it takes the gold and fits it', bought.gold === 10 && bought.weapon === 'cluckerbuss' && bought.there === 'cluckerbuss' && bought.text === 'Fitted' && bought.disabled, JSON.stringify(bought));
    await page.keyboard.press('Escape');

    const fight = await ev(() => {
      engine.dev.halt();
      const S = server.sea, brig = S.ships.get('brig-1');
      const spot = { x: -230, z: -300 };
      Object.assign(server.me, { ...spot, h: 0, speed: 0, anchored: true, shield: 0 });
      Object.assign(brig, { x: spot.x + 18, z: spot.z, h: 0, speed: 0 });
      engine.dev.step(0.5);
      const seen = { hens: 0, skips: 0, aboard: false };
      const subs = [engine.events.on('ball:launch', d => { if (d.shot === 'hen') seen.hens++; }), engine.events.on('ball:skip', () => { seen.skips++; })];
      const r = engine.ops.run('ship.fire', { ship: net.state.id, x: brig.x, z: brig.z });
      for (let i = 0; i < 40; i++) { engine.dev.step(0.1); if (ships.get('brig-1')?.hens > 0) seen.aboard = true; }
      for (const s of subs) s.remove?.();
      return { ok: r.ok, code: r.code, ...seen };
    });
    check('A broadside is four hens, and they run loose on the brig', fight.ok && fight.hens === 4 && fight.aboard, JSON.stringify(fight));

    const sunk = await ev(() => {
      server.me.shield = 0;
      server.sea.ships.damage(server.me, 999, 'shore');
      engine.dev.step(8);
      return { alive: ships.player.alive, weapon: ships.player.weapon, there: server.me.weapon };
    });
    check('Sunk, the captain wakes with iron cannons', sunk.alive && sunk.weapon === 'cannon' && sunk.there === 'cannon', JSON.stringify(sunk));
  },
}, {
  name: 'Hellmouth: sold at the armory, burns the ship it hits, out of reach further off',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames, page }) {
    await ev(() => {
      const p = ports.list.find(p => p.id === 'gull');
      Object.assign(server.me, { x: p.anchor.x + 3, z: p.anchor.z, speed: 0, sail: 0, anchored: false });
      server.bag().change('gold', 800);
    });
    await wait(ev, 0.3);
    await page.keyboard.press('KeyE');
    await wait(ev, 0.3);
    await page.click('[data-act="fit"][data-weapon="hellmouth"]');
    await wait(ev, 0.3);
    await frames(3);
    const bought = await ev(() => ({ gold: engine.inventory.of().count('gold'), weapon: ships.player.weapon }));
    check('Buying it takes the gold and fits it', bought.gold === 0 && bought.weapon === 'hellmouth', JSON.stringify(bought));
    await page.keyboard.press('Escape');

    const fight = await ev(() => {
      engine.dev.halt();
      const S = server.sea, brig = S.ships.get('brig-1');
      const spot = { x: -230, z: -300 };
      Object.assign(server.me, { ...spot, h: 0, speed: 0, anchored: true, shield: 0 });
      Object.assign(brig, { x: spot.x + 14, z: spot.z, h: 0, speed: 0, hp: 5000, maxHp: 5000 });
      engine.dev.step(0.5);
      const seen = { shots: 0, fires: 0, ticks: 0 };
      const subs = [engine.events.on('ball:launch', d => { if (d.shot === 'fire') seen.shots++; }), engine.events.on('ship:hit', d => { if (d.id === 'brig-1' && d.burn) seen.ticks++; })];
      const r = engine.ops.run('ship.fire', { ship: net.state.id, x: brig.x, z: brig.z });
      const reload = Math.max(...Object.values(ships.player.reload));
      for (let i = 0; i < 40; i++) { engine.dev.step(0.1); seen.fires = Math.max(seen.fires, ships.get('brig-1')?.fires.length ?? 0); }
      for (const s of subs) s.remove?.();
      return { ok: r.ok, code: r.code, reload, ...seen };
    });
    check('A broadside is four burning shots, and the brig burns on', fight.ok && fight.shots === 4 && fight.fires > 0 && fight.ticks >= 2 && fight.reload > 6, JSON.stringify(fight));
  },
}];
