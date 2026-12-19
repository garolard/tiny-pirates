export const specs = [{
  name: 'Daylight follows the saved clock and stops on pause',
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
        beacon: engine.scene.getObjectByName('beacon-beam').visible };
      hold.remove();
      return result;
    });
    check('Clock advances with play', noon.tick > start && noon.time > 0.5, noon);
    check('Moonlight is dimmer while the paused clock holds', night.time === 0 && night.power < noon.power * 0.6, night);
    check('Lighthouse lights at night', night.beacon, night);
  },
}];
