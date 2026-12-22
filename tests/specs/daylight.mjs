export const specs = [{
  name: 'Daylight follows the clock; moonlight, the lighthouse and lanterns at night; a sunk sloop goes dark',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames }) {
    const start = await ev(() => {
      engine.calendar.timeOfDay = 0.5;
      return engine.time.tick;
    });
    await frames(4);
    const noon = await ev(() => {
      const result = { time: engine.calendar.timeOfDay, tick: engine.time.tick, power: engine.picture.lights.sun.intensity };
      engine.calendar.timeOfDay = 0;
      window.hold = engine.time.freeze('daylight-test');
      return result;
    });
    await frames(4);
    const night = await ev(() => {
      const result = { time: engine.calendar.timeOfDay, power: engine.picture.lights.sun.intensity,
        beacon: engine.scene.getObjectByName('beacon-beam').visible,
        lamp: engine.gfx.lightPool.stats.slots.some(s => s.source === 'sloop-lantern') };
      hold.remove();
      return result;
    });
    check('Clock advances with play', noon.tick > start && noon.time > 0.5, noon);
    check('Moonlight is dimmer while the paused clock holds', night.time === 0 && night.power < noon.power * 0.6, night);
    check('Lighthouse and sloop lantern light at night', night.beacon && night.lamp, night);
    // out of the safe port it starts in, its spawn shield given up: the server sinks it
    await ev(() => { const me = server.me; Object.assign(me, { x: 0, z: 0, shield: 0 }); server.sea.ships.damage(me, 100, 'test'); });
    await frames(12);   // the sink reaches the page with the next snapshot
    check('Sinking puts out the deck light', await ev(() => !engine.gfx.lightPool.stats.slots.some(s => s.source === 'sloop-lantern')));
  },
}];
