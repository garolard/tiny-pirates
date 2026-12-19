export const specs = [{
  name: 'Weather blends, pauses, saves and clears',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames }) {
    await frames(2);
    const cycle = await ev(() => engine.saves.collect().parts.weather);
    check('Each automatic front takes 30 seconds and holds for at least a minute',
      cycle.dur === 30 && cycle.autoTimer + cycle.t * cycle.dur >= 90 - 0.01, cycle);
    const saved = await ev(async () => {
      const auto = engine.weather.auto;
      engine.weather.auto = false;
      engine.weather.set('clear', { seconds: 0 });
      engine.weather.set('storm', { seconds: 2 });
      await __t.until(() => engine.weather.current.rain > 0.1, 3000);
      window.hold = engine.time.freeze('weather-test');
      window.midStorm = engine.saves.collect();
      return { auto, rain: engine.weather.current.rain, time: engine.calendar.timeOfDay };
    });
    check('Automatic weather enabled with gradual onset', saved.auto && saved.rain > 0 && saved.rain < 1, saved);
    await frames(4);
    const restored = await ev(async () => {
      const paused = engine.weather.current.rain;
      engine.weather.set('clear', { seconds: 0 });
      engine.calendar.timeOfDay = 0;
      const loaded = await engine.saves.apply(midStorm);
      const result = { loaded, paused, rain: engine.weather.current.rain, time: engine.calendar.timeOfDay };
      hold.remove();
      return result;
    });
    check('Pause holds the transition', restored.paused === saved.rain, restored);
    check('Loading restores time and partial rain', restored.loaded && restored.rain === saved.rain &&
      Math.abs(restored.time - saved.time) < 1e-6, restored);
    await ev(async () => { await __t.until(() => engine.weather.current.rain === 1, 4000); });
    await frames(2);
    const display = await ev(() => ({
      label: document.querySelector('#pz-weather').textContent, storm: engine.weather.label('storm'),
      clock: document.querySelector('#pz-clock').textContent, time: engine.calendar.clock,
    }));
    check('HUD shows the storm and current time', display.label === display.storm && display.clock === display.time, display);
    const rain = await ev(() => {
      const visible = engine.describe().weatherDraw.rainVisible;
      engine.weather.set('clear', { seconds: 1 });
      return visible;
    });
    const labels = await ev(async () => {
      const shown = new Set();
      const watch = engine.onRender(() => shown.add(document.querySelector('#pz-weather').textContent));
      await __t.until(() => engine.weather.current.rain === 0, 3000);
      watch.remove();
      return [...shown];
    });
    check('Clearing a storm never reports an unrelated weather type',
      labels.length === 2 && labels[0] === display.storm && labels[1] === await ev(() => engine.weather.label('clear')), labels);
    await frames(2);
    check('Rain draws during a storm and stops in clear weather', rain && await ev(() => !engine.describe().weatherDraw.rainVisible));
  },
}];
