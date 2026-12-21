export const specs = [{
  name: 'Patrol speed, pursuit distance and saved orders',
  url: '/?fresh=1&play=1&weather=clear',
  async run({ check, ev }) {
    const result = await ev(async () => {
      engine.dev.halt();
      // Stay at the safe starting port until the chase test. The southern patrol passes within 5 m of (0, 340).
      const legs = Object.fromEntries(ships.list.map(s => [s.id, s.leg]));
      engine.dev.step(100);
      const moved = Object.entries(engine.describe().bots).every(([id, m]) => m.waypoint !== legs[id]);
      const patrol = engine.describe().bots;
      const speeds = ships.list.filter(s => s.team === 'enemy').map(s => s.speed);

      // Move the sloop across both thresholds in open water.
      Object.assign(ships.get('brig-1'), { route: 0, x: -100, z: 115, h: Math.PI / 2 });
      function at(distance) {
        const brig = ships.get('brig-1');
        Object.assign(ships.player, { x: brig.x + distance, z: brig.z });
        engine.dev.step(1 / 60);
        return engine.describe().bots['brig-1'].chasing;
      }
      const outside = at(65), spotted = at(55), pursued = at(65);
      const snap = engine.saves.collect();
      const escaped = !at(80), safe = !at(65);
      await engine.saves.apply(snap);
      const resumed = at(65);
      return { moved, patrol, speeds, outside, spotted, pursued, escaped, safe, resumed, waypoint: engine.describe().bots['brig-1'].waypoint };
    });
    check('The fleet patrols slowly and passes its first waypoints', result.moved && result.speeds.length === 5 &&
      result.speeds.every(v => v > 1 && v < 3.5) && Object.values(result.patrol).every(m => !m.chasing), result);
    check('The same distance only keeps an existing chase going', !result.outside && result.spotted && result.pursued && result.escaped && result.safe, result);
    check('Loading keeps the chase and the interrupted patrol leg', result.resumed && result.waypoint === result.patrol['brig-1'].waypoint, result);
  },
}];
