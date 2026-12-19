export const specs = [{
  name: 'Wind speeds ships running before it, veers with the weather and saves',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames }) {
    await frames(2);
    const trim = await ev(() => {
      const w = engine.wind;
      engine.weather.auto = false;
      engine.weather.set('clear', { seconds: 0 });
      return { down: w.sailing(w.dir), up: w.sailing(w.dir + Math.PI), beam: w.sailing(w.dir + Math.PI / 2), shown: engine.describe().wind };
    });
    check('Running before the wind is fastest, beating into it slowest, a beam reach unchanged',
      trim.down > 1.15 && trim.up < 0.85 && Math.abs(trim.beam - 1) < 1e-6 && typeof trim.shown.toward === 'number', trim);
    const storm = await ev(() => {
      engine.weather.set('storm', { seconds: 0 });
      const w = engine.wind;
      return { down: w.sailing(w.dir), up: w.sailing(w.dir + Math.PI) };
    });
    check('A storm widens the gap, but never halves speed more', storm.down > trim.down && storm.up < trim.up && storm.up >= 0.5, storm);
    const sail = await ev(async () => {
      const sh = ships.player, w = engine.wind, out = {};
      for (const [name, h] of [['down', w.dir], ['up', w.dir + Math.PI]]) {
        Object.assign(sh, { x: -80, z: 80, h, sail: 1, anchored: false, speed: 9, vx: 0, vz: 0 });
        Object.assign(sh.ctrl, { throttle: 0, turn: 0 });
        const t0 = engine.time.now('world');
        await __t.until(() => engine.time.now('world') > t0 + 3, 8000);
        out[name] = sh.speed;
      }
      return out;
    });
    check('The sloop sails faster downwind than upwind', sail.down > sail.up + 2, sail);
    const saved = await ev(async () => {
      const w = engine.wind;
      w.dir = 1.3; w.target = 2.1;
      const snap = engine.saves.collect();
      w.dir = -2; w.target = -2;
      await engine.saves.apply(snap);
      return { dir: w.dir, target: w.target };
    });
    check('Direction and the pending veer restore from a save', Math.abs(saved.dir - 1.3) < 1e-6 && Math.abs(saved.target - 2.1) < 1e-6, saved);
    const veer = await ev(() => {
      const w = engine.wind, before = w.target;
      engine.weather.set('clear', { seconds: 1 });
      return { before, after: w.target };
    });
    check('A new weather front veers the wind', veer.after !== veer.before, veer);
  },
}, {
  name: 'Wind shifts during steady weather and the new course earns the speed bonus',
  url: '/?fresh=1&play=1&weather=clear',
  async run({ check, ev }) {
    const shift = await ev(async () => {
      engine.dev.halt();
      const w = engine.wind, snap = engine.saves.collect();
      const wait = snap.parts.wind.shiftIn;
      engine.dev.step(wait - 1);
      const before = w.dir;
      engine.dev.step(2);
      const turning = engine.describe().wind.turning;
      const moved = Math.acos(Math.cos(w.dir - before));
      const interval = engine.saves.collect().parts.wind.shiftIn + 1;
      engine.dev.step(15);
      const angle = Math.acos(Math.cos(w.dir - before));
      const gain = w.sailing(w.dir) - w.sailing(before);
      await engine.saves.apply(snap);
      return { wait, turning, moved, interval, angle, gain, restored: engine.saves.collect().parts.wind.shiftIn };
    });
    check('Wind turns gradually even without a new front', shift.turning && shift.moved > 0.1 && shift.moved < 0.2, shift);
    check('A 60–120 degree change rewards sailing the new heading', shift.angle > 1.04 && shift.angle < 2.1 && shift.gain > 0.11, shift);
    check('The next shift is scheduled and the original countdown reloads', shift.interval >= 24.98 && shift.interval <= 40.02 && shift.restored === shift.wait, shift);
  },
}];
