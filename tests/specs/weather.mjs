export const specs = [{
  name: 'Weather follows the server\'s fronts, blends and clears',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames }) {
    // the sky is the server's (the in-page sea): it picks the fronts, and the page blends to what it is told
    await frames(2);
    const cycle = await ev(() => {
      window.halted = engine.dev.halt();
      const sky = server.room.sky, first = sky.nextIn;
      sky.nextIn = 0.01;
      engine.dev.step(0.2);
      return { first, span: sky.span, next: sky.nextIn, name: sky.name, page: engine.weather.name, auto: engine.weather.auto };
    });
    check('Each front takes 30 seconds and holds for at least a minute and a half; the page follows it and picks none itself',
      cycle.span === 30 && cycle.first >= 90 && cycle.next >= 89 && cycle.page === cycle.name && !cycle.auto, JSON.stringify(cycle));
    const onset = await ev(() => {
      server.room.sky.set('clear', 0);
      engine.dev.step(0.2);
      server.room.sky.set('storm', 2);
      engine.dev.step(1);
      const r = { rain: engine.weather.current.rain, name: engine.weather.name };
      halted.remove();
      return r;
    });
    check('A front blends in gradually', onset.name === 'storm' && onset.rain > 0 && onset.rain < 1, JSON.stringify(onset));
    await ev(async () => { await __t.until(() => engine.weather.current.rain === 1, 4000); });
    await frames(2);
    const display = await ev(() => ({
      label: document.querySelector('#pz-weather').textContent, storm: engine.weather.label('storm'),
      clock: document.querySelector('#pz-clock').textContent, time: engine.calendar.clock,
    }));
    check('HUD shows the storm and current time', display.label === display.storm && display.clock === display.time, display);
    const rain = await ev(() => {
      const visible = engine.describe().weatherDraw.rainVisible;
      server.room.sky.set('clear', 1);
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
