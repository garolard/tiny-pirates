// @ts-check
// Weather and the day as data: the weather table (main.js gives it to the engine's weather() module), and createSky, the same cycle without the
// engine for the server's shared sea: a new weather every 90-150 s with a 30 s blend, and a 144 s day that starts at 14:00. Only `wind` matters
// to the sim (waves, sailing, drift); every machine draws the rest from the weather's name.

/** The engine weather() options of this game */
export const WEATHER = {
  autoInterval: [90, 150], transition: 30,
  autoPool: ['clear', 'rain', 'storm', 'cloudy', 'fog', 'storm', 'clear'],
  types: {
    clear: {},
    cloudy: { cloud: 0.55, sun: 0.76, grey: 0.28, wind: 1.25 },
    fog: { cloud: 0.63, sun: 0.5, grey: 0.65, fog: 0.31, wind: 0.65 },
    rain: { cloud: 0.78, sun: 0.48, grey: 0.62, fog: 0.66, rain: 0.55, wind: 1.5 },
    storm: { cloud: 1, sun: 0.28, grey: 0.94, fog: 0.51, rain: 1, wind: 2.4 },
  },
};
/** The engine calendar() options: one day lasts DAY seconds and a new game starts at START */
export const DAY = 144, START = '14:00';
const startFraction = (() => { const [h, m] = START.split(':').map(Number); return (h + m / 60) / 24; })();

/** @param {string} name */
const windOf = name => WEATHER.types[name]?.wind ?? 1;

/**
 * The server's sky: weather name, blended wind strength and time of day, moved by advance(dt).
 * @param {{ random: import('./rand.js').Random, onChange?: (name: string, seconds: number) => void }} deps
 */
export function createSky({ random, onChange = () => {} }) {
  const sky = {
    name: 'clear', from: 1, to: 1, blend: 1, nextIn: random.range(WEATHER.autoInterval[0], WEATHER.autoInterval[1]), seconds: 0,
    /** The weather as the sim reads it (engine.weather has the same shape) */
    current: { wind: 1 },
    /** Fraction of a day, 0-1 */
    get timeOfDay() { return (startFraction + sky.seconds / DAY) % 1; },
    /** @param {string} name @param {number} [seconds] */
    set(name, seconds = WEATHER.transition) {
      if (!WEATHER.types[name] || name === sky.name) return;
      sky.from = sky.current.wind; sky.to = windOf(name); sky.name = name;
      sky.blend = seconds > 0 ? 0 : 1;
      sky.span = seconds;
      if (!seconds) sky.current.wind = sky.to;
      onChange(name, seconds);
    },
    span: WEATHER.transition,
    /** @param {number} dt */
    advance(dt) {
      sky.seconds += dt;
      if (sky.blend < 1) {
        sky.blend = Math.min(1, sky.blend + dt / sky.span);
        sky.current.wind = sky.from + (sky.to - sky.from) * sky.blend;
      }
      sky.nextIn -= dt;
      if (sky.nextIn > 0) return;
      sky.nextIn = random.range(WEATHER.autoInterval[0], WEATHER.autoInterval[1]);
      const pool = WEATHER.autoPool.filter(n => n !== sky.name);
      sky.set(random.pick(pool));
    },
    save: () => ({ name: sky.name, wind: sky.current.wind, from: sky.from, to: sky.to, blend: sky.blend, span: sky.span, nextIn: sky.nextIn, seconds: sky.seconds }),
    /** The sky as save() left it (the shared sea waking up); a bad field keeps its default @param {any} d */
    load(d) {
      if (!d || !WEATHER.types[d.name]) return;
      const num = (v, def) => Number.isFinite(v) ? v : def;
      Object.assign(sky, { name: d.name, to: num(d.to, windOf(d.name)), blend: Math.min(1, Math.max(0, num(d.blend, 1))), span: num(d.span, WEATHER.transition) || WEATHER.transition,
        nextIn: num(d.nextIn, sky.nextIn), seconds: Math.max(0, num(d.seconds, 0)) });
      sky.from = num(d.from, sky.to);
      sky.current.wind = num(d.wind, sky.to);
    },
  };
  return sky;
}
