export const specs = [{
  name: 'Grounding and escape at an island beach',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    const result = await ev(() => {
      const sh = ships.player;
      // A one-lobe island: its beach is a plain circle, approached from the south heading north.
      const { x, z, r } = islands.find(i => i.kind === 'small' && i.circles.length === 1).circles[0];
      Object.assign(sh, { x, z: z + r + 5.4, h: Math.PI, anchored: false, speed: 9, sail: 1, vx: 0, vz: 0 });
      for (let i = 0; i < 60; i++) ships.fixed(1 / 60);
      const gap = sh.z - z - r;
      const speed = sh.speed;
      sh.h = 0;
      for (let i = 0; i < 120; i++) ships.fixed(1 / 60);
      return { gap, speed, escaped: sh.z - z - r > gap + 1 };
    });
    check('Bow stops short of land', result.gap > 2.4 && result.gap < 4.4 && result.speed < 0.1, result);
    check('Sailing away from contact works', result.escaped, result);
  },
}, {
  name: 'Harbor channel, dock and a hull put back in water',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    const result = await ev(() => {
      const sh = ships.player;
      function approach(x) {
        Object.assign(sh, { x, z: 7, h: Math.PI, anchored: false, speed: 9, sail: 1, vx: 0, vz: 0 });
        for (let i = 0; i < 80; i++) ships.fixed(1 / 60);
        return sh.z;
      }
      const pier = approach(17.2), berth = approach(22);
      const old = ships.spawn({ id: 'legacy', team: 'enemy', kind: 'sloop', name: 'Legacy', x: 14, z: -11, h: 1.5 });
      return { pier, berth, clear: !engine.colliders.overlap([old.x, 1, old.z], { radius: old.beam / 2 }) };
    });
    check('The pier stops a full-speed ship', result.pier > 2 && result.pier < 5, result);
    check('The berth between piers is navigable', result.berth < -3, result);
    check('A ship spawned on land returns to water', result.clear, result);
  },
}];

specs.push({
  name: 'Brig steers around the harbor to pursue the player',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    const result = await ev(async () => {
      // the server's brig (the in-page sea), after the sloop, its spawn shield given up
      const sh = server.sea.ships.get('brig-1');
      Object.assign(sh, { x: 22, z: -45, h: 0, speed: 5 });
      Object.assign(server.me, { x: 22, z: 12, anchored: true, shield: 0 });
      await __t.until(() => Math.abs(sh.h) > 0.45, 4000);
      return { x: sh.x, z: sh.z, heading: sh.h };
    });
    check('Captain turns before reaching the north shore', result.z < -34, JSON.stringify(result));
  },
});

specs.push({
  name: 'Cannonballs and preview stop at the dock',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    const result = await ev(async () => {
      // the preview is the page's; the live ball is the server's
      const end = cannons.trace(13, 1.4, -3, [27, 0, 0]).at(-1);
      const high = cannons.trace(13, 4, -3, [27, 0, 0]).at(-1);
      const balls = server.sea.cannons.balls;
      balls.spawn({ x: 13, y: 1.4, z: -3, vx: 27, vy: 0, vz: 0, owner: 0, life: 6 });
      const start = engine.time.tick;
      await __t.until(() => !balls.count, 3000);
      return { end, high, elapsed: engine.time.tick - start };
    });
    check('Low preview terminates at the first pier', Math.abs(result.end[0] - 16) < 0.5, result);
    check('Higher arc clears the deck', result.high[0] > 19, result);
    check('Live shot hits before falling into the sea', result.elapsed < 15, JSON.stringify(result));
  },
});
