export const specs = ['clear', 'storm'].map(weather => ({
  name: 'Aim rings follow the moving wave surface in ' + weather,
  url: '/?fresh=1&play=1&weather=' + weather,
  async run({ check, ev }) {
    const ticks = await ev(async () => {
      Object.assign(ships.player, { x: 0, z: 0, h: Math.PI, anchored: false, sail: 0.5 });
      const { x, y, z, v } = cannons.plan(ships.player, 35, 0).guns[0];
      const predicted = cannons.trace(x, y, z, v).length;
      const start = engine.time.tick;
      cannons.balls.spawn({ x, y, z, vx: v[0], vy: v[1], vz: v[2], owner: 0, life: 6 });
      let actual;
      const observer = engine.onFixed(() => {
        if (cannons.balls.count) return;
        actual = engine.time.tick - start;
        observer.remove();
      });
      await __t.until(() => actual !== undefined, 5000);
      return { predicted, actual };
    });
    check('An unscattered shot splashes at the predicted tick', Math.abs(ticks.actual - ticks.predicted) <= 1, ticks);
  },
}));
