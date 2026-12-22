// The battle runs on the server (the in-page sea): its fleet (3 enemies for one captain, worker/room.js fleetFor), sinks and respawns. The page
// sees the ships near the sloop, the banner and the bag.
export const specs = [{
  name: 'Sinking enemies never ends the game and the fleet is reinforced',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    const start = await ev(() => {
      const sh = server.me, foes = server.sea.ships.list.filter(s => s.team === 'enemy');
      return { port: ports.moored()?.id, anchored: ships.player.anchored, foes: foes.length, seen: ships.list.filter(s => s.team === 'enemy').length,
        nearest: Math.min(...foes.map(f => Math.hypot(f.x - sh.x, f.z - sh.z))) };
    });
    check('A captain wakes moored in a safe port, the fleet of three far off and out of sight', !!start.port && start.anchored && start.foes === 3 && start.seen === 0 && start.nearest >= 150, JSON.stringify(start));

    const after = await ev(() => {
      engine.dev.halt();
      const S = server.sea;
      for (const sh of [...S.ships.list]) if (sh.team === 'enemy') S.ships.damage(sh, sh.hp, 'test');
      engine.dev.step(8);
      const wrecks = S.ships.list.length - 1, alive = server.me.alive;
      const counts = [], near = [];
      for (let i = 0; i < 5; i++) {
        const known = new Set(S.ships.list);
        S.battle.state.wait = 1;   // skip most of the delay
        engine.dev.step(1.5);
        counts.push(S.ships.list.filter(s => s.team === 'enemy' && s.alive).length);
        for (const s of S.ships.list) if (!known.has(s)) near.push(Math.hypot(s.x - server.me.x, s.z - server.me.z));
      }
      return { wrecks, alive, counts, near: Math.min(...near), ids: new Set(S.ships.list.map(s => s.id)).size, total: S.ships.list.length };
    });
    check('No victory, and wrecks leave the sea', after.alive && after.wrecks === 0, JSON.stringify(after));
    check('Enemies return one at a time up to three, far from the sloop', after.counts.join() === '1,2,3,3,3' && after.near >= 140 && after.ids === after.total, JSON.stringify(after));
  },
}, {
  name: 'A sunk sloop wakes moored in a safe port, with half a hull and nothing aboard, and the sea carries on',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames, page }) {
    await ev(() => {
      const bag = server.bag(), me = server.me;
      bag.change('gold', 25); bag.change('rum', 2);
      Object.assign(me, { x: 0, z: 0, shield: 0 });   // out of the safe port, the spawn shield given up
      server.sea.ships.damage(me, me.hp, 'test');
    });
    await frames(12);   // the sink reaches the page with the next snapshot
    check('SUNK!', await page.locator('#pz-banner').isVisible());
    const r = await ev(() => {
      const halt = engine.dev.halt();
      engine.dev.step(8);
      halt.remove();
      const sh = ships.player;
      return { alive: sh.alive, hp: sh.hp, max: sh.maxHp, port: ports.moored()?.id, aboard: engine.inventory.of().list().length, ships: server.sea.ships.list.length };
    });
    await frames(3);
    check('Respawned in a safe port at half hull, hold and purse empty', r.alive && r.hp === r.max / 2 && !!r.port && r.aboard === 0 && r.ships === 4, JSON.stringify(r));
    check('The notice clears', !(await page.locator('#pz-banner').isVisible()));
  },
}];
