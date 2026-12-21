// The sloop starts from the middle of the sea with the three nearest captains placed by hand (a real new game moors in a random port
// with the fleet spread at random, so these two voyages set their own scene and hold back reinforcements).
function scene() {
  battle.state.wait = Infinity;
  for (const id of ['brig-3', 'brig-4']) ships.remove(id);
  Object.assign(ships.get('brig-1'), { x: -42, z: -78, h: -1.87, route: 0, leg: 0 });
  Object.assign(ships.get('brig-2'), { x: 58, z: -66, h: 1.62, route: 1, leg: 0 });
  Object.assign(ships.get('galleon'), { x: 8, z: -128, h: 1.52, route: 2, leg: 0 });
  Object.assign(ships.player, { x: 0, z: 0, h: Math.PI, speed: 0, sail: 0.5, anchored: false });
  engine.events.emit('ships:loaded', {});   // captains forget the loops they were on
}

export const specs = [{
  name: 'Escape: full sail north draws the galleon alone, then turning east leaves it behind',
  url: '/?fresh=1&play=1&weather=clear',
  async run({ check, ev }) {
    const r = await ev(`(() => {
      (${scene})();
      engine.dev.halt();
      const hold = (action, seconds) => { engine.input.simulate(action, true); engine.dev.step(seconds); engine.input.simulate(action, false); };
      const chasing = () => Object.entries(engine.describe().bots).filter(([, m]) => m.chasing).map(([id]) => id).join();
      hold('moveForward', 10); const early = chasing();
      engine.dev.step(10); const drawn = chasing();
      hold('moveRight', 2.1); engine.dev.step(16);
      return { early, drawn, after: chasing(), alive: ships.player.alive };
    })()`);
    check('Only the galleon gives chase, and loses the sloop', r.early === '' && r.drawn === 'galleon' && r.after === '' && r.alive, r);
  },
}, {
  name: 'Lose: anchor under the galleon\'s guns until the sloop sinks',
  url: '/?fresh=1&play=1&weather=clear',
  async run({ check, ev }) {
    const r = await ev(`(() => {
      (${scene})();
      engine.dev.halt();
      engine.input.simulate('moveForward', true); engine.dev.step(17); engine.input.simulate('moveForward', false);
      const chasing = engine.describe().bots.galleon.chasing;
      engine.ops.run('ship.anchor', { ship: 'player' });
      for (let i = 0; i < 400 && !battle.state.over; i++) engine.dev.step(1);
      return { chasing, over: battle.state.over, alive: ships.player.alive };
    })()`);
    check('The galleon sinks an anchored sloop', r.chasing && r.over === 'lost' && !r.alive, r);
  },
}];
