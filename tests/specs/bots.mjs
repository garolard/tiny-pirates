// Enemy captains sail on the server (the in-page sea): their orders are read there. Orders surviving a restart: tests/sim/persist.test.mjs.
export const specs = [{
  name: 'Patrol speed and pursuit distance',
  url: '/?fresh=1&play=1&weather=clear',
  async run({ check, ev }) {
    const result = await ev(async () => {
      engine.dev.halt();
      const S = server.sea, orders = () => S.bots.orders();
      // Stay at the safe starting port until the chase test.
      const legs = Object.fromEntries(S.ships.list.map(s => [s.id, s.leg]));
      engine.dev.step(100);
      const moved = Object.entries(orders()).every(([id, m]) => m.waypoint !== legs[id]);
      const patrol = orders();
      const speeds = S.ships.list.filter(s => s.team === 'enemy').map(s => s.speed);

      // Move the sloop across both thresholds in open water, its spawn shield given up.
      const me = server.me;
      me.shield = 0;
      Object.assign(S.ships.get('brig-1'), { route: 0, x: -100, z: 115, h: Math.PI / 2 });
      function at(distance) {
        const brig = S.ships.get('brig-1');
        Object.assign(me, { x: brig.x + distance, z: brig.z });
        engine.dev.step(1 / 30);
        return orders()['brig-1'].chasing;
      }
      const outside = at(65), spotted = at(55), pursued = at(65);
      const escaped = !at(80), safe = !at(65);
      return { moved, patrol, speeds, outside, spotted, pursued, escaped, safe };
    });
    const r = JSON.stringify(result);
    // one captain aboard: a fleet of 3 (worker/room.js fleetFor)
    check('The fleet patrols slowly and passes its first waypoints', result.moved && result.speeds.length === 3 &&
      result.speeds.every(v => v > 1 && v < 3.5) && Object.values(result.patrol).every(m => !m.chasing), r);
    check('The same distance only keeps an existing chase going', !result.outside && result.spotted && result.pursued && result.escaped && result.safe, r);
  },
}];
