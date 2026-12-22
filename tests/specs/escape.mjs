// The sloop starts from the middle of the sea with the server's fleet (the in-page sea: a galleon and two brigs for one captain) placed by
// hand (a real join moors in a random port with the fleet spread at random, so these two voyages set their own scene and hold back
// reinforcements). The helm goes through the page as a player's would: input, prediction, the server.
function scene() {
  const S = server.sea;
  S.battle.state.wait = Infinity;
  Object.assign(S.ships.get('brig-1'), { x: -42, z: -78, h: -1.87, route: 0, leg: 0 });
  Object.assign(S.ships.get('brig-2'), { x: 58, z: -66, h: 1.62, route: 1, leg: 0 });
  Object.assign(S.ships.get('galleon'), { x: 8, z: -128, h: 1.52, route: 2, leg: 0 });
  Object.assign(server.me, { x: 0, z: 0, h: Math.PI, speed: 0, sail: 0.5, anchored: false, shield: 0 });
  S.bots.clear();   // captains forget the loops they were on
}

export const specs = [{
  name: 'Escape: full sail north draws the galleon alone, then turning east leaves it behind',
  url: '/?fresh=1&play=1&weather=clear',
  async run({ check, ev }) {
    const r = await ev(`(() => {
      (${scene})();
      engine.dev.halt();
      const hold = (action, seconds) => { engine.input.simulate(action, true); engine.dev.step(seconds); engine.input.simulate(action, false); };
      const chasing = () => Object.entries(server.sea.bots.orders()).filter(([, m]) => m.chasing).map(([id]) => id).join();
      hold('moveForward', 10); const early = chasing();
      engine.dev.step(10); const drawn = chasing();
      hold('moveRight', 2.1); engine.dev.step(16);
      return { early, drawn, after: chasing(), alive: server.me.alive };
    })()`);
    check('Only the galleon gives chase, and loses the sloop', r.early === '' && r.drawn === 'galleon' && r.after === '' && r.alive, JSON.stringify(r));
  },
}, {
  name: 'Lose: anchor under the galleon\'s guns until the sloop sinks',
  url: '/?fresh=1&play=1&weather=clear',
  async run({ check, ev }) {
    const r = await ev(`(() => {
      (${scene})();
      engine.dev.halt();
      engine.input.simulate('moveForward', true); engine.dev.step(17); engine.input.simulate('moveForward', false);
      const chasing = server.sea.bots.orders().galleon.chasing;
      engine.ops.run('ship.anchor', { ship: net.state.id });
      for (let i = 0; i < 400 && server.me.alive; i++) engine.dev.step(1);
      return { chasing, alive: server.me.alive };
    })()`);
    check('The galleon sinks an anchored sloop', r.chasing && !r.alive, JSON.stringify(r));
  },
}];
