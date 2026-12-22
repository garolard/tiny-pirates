// The aim preview is the page's (its own swell, at the server's clock); the ball is the server's. They must land on the same tick.
export const specs = ['clear', 'storm'].map(weather => ({
  name: 'Aim rings follow the moving wave surface in ' + weather,
  url: '/?fresh=1&play=1&weather=' + weather,
  async run({ check, ev }) {
    const ticks = await ev(async () => {
      const me = server.me, guns = server.sea.cannons;
      Object.assign(me, { x: 0, z: 0, h: Math.PI, anchored: false, sail: 0.5, shield: 0 });
      const { x, y, z, v } = guns.plan(me, 35, 0).guns[0];
      const predicted = cannons.trace(x, y, z, v).length;   // page steps of 1/60 s
      const start = engine.time.tick;
      guns.balls.spawn({ x, y, z, vx: v[0], vy: v[1], vz: v[2], owner: 0, life: 6 });
      let actual;
      const observer = engine.onFixed(() => {
        if (guns.balls.count) return;
        actual = engine.time.tick - start;
        observer.remove();
      });
      await __t.until(() => actual !== undefined, 5000);
      return { predicted, actual, weather: [engine.weather.name, server.room.sky.name] };
    });
    // the server steps at 30 Hz (two page ticks) on a clock the page tracks to within a step: within 50 ms
    check('An unscattered shot splashes at the predicted tick', Math.abs(ticks.actual - ticks.predicted) <= 3 && ticks.weather[0] === ticks.weather[1], JSON.stringify(ticks));
  },
}));
