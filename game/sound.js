// @ts-check
import { HARBOR } from '../sim/coast.js';
import { seaState } from '../sim/waves.js';
import { seaClock } from './clock.js';

const distance = { ref: 6, max: 72 };
export const sound = {
  sounds: {
    wind: { params: { freq: 240, gust: 0.6 } },
    rain: {}, birds: {}, crickets: {},
    water: { params: { freq: 580 } },
    wash: { src: 'wind', params: { freq: 1900, gust: 0.75 } },
    whirl: { src: 'wind', params: { freq: 130, gust: 0.9 } },
    cannon: { distance, jitter: { pitch: 0.13, volume: 0.12 }, voices: 12 },
    splash: { distance, jitter: { pitch: 0.25 }, voices: 7 },
    impact: { distance, jitter: { pitch: 0.2 }, cooldown: 0.045, voices: 6 },
    sinking: { distance, voices: 3 },
    cluck: { distance, jitter: { pitch: 0.3, volume: 0.2 }, cooldown: 0.06, voices: 5 },
    flame: { distance, jitter: { pitch: 0.2, volume: 0.15 }, cooldown: 0.05, voices: 6 },
    sizzle: { distance, jitter: { pitch: 0.25, volume: 0.2 }, cooldown: 0.1, voices: 4 },
    timber: { jitter: { pitch: 0.3, volume: 0.25 } },
  },
  ambience: [
    { sound: 'wind', volume: { add: { wind: 0.12 } } },
    { sound: 'rain', volume: { add: { rain: 0.105 } }, fade: 0.6 },
    { sound: 'water', volume: e => 0.14 * seaState(e.weather, seaClock.now(e)) },
    { sound: 'timber', every: [5, 13], volume: 0.35 },
  ],
};

export const sounds = {
  bell(a, p, out) {
    for (const delay of [0, 0.26]) {
      for (const [freq, vol] of [[659, 0.09], [1319, 0.045], [1750, 0.023], [2814, 0.018]]) {
        a.playTone({ out, delay, freq, vol, dur: 1.65 });
      }
      a.playNoise({ out, delay, freq: 3300, vol: 0.12, dur: 0.08 });
    }
    return 2;
  },
  coins(a, { gold }, out) {
    // A purse of doubloons clinks; cargo thumps on the deck.
    const n = gold ? 5 : 2;
    for (let i = 0; i < n; i++) {
      const delay = i * 0.055 + (i % 2) * 0.02;
      if (gold) { a.playTone({ out, delay, freq: 2400 + i * 260, vol: 0.05, dur: 0.18 }); a.playTone({ out, delay, freq: 3700 + i * 310, vol: 0.025, dur: 0.1 }); }
      a.playNoise({ out, delay: gold ? delay : i * 0.12, freq: gold ? 5200 : 420, vol: gold ? 0.05 : 0.3, dur: gold ? 0.03 : 0.12 });
    }
    return 0.5;
  },
  result(a, p, out) {
    const notes = [7, 3, 0, -2, -5, -12], beat = 0.28;
    notes.forEach((note, i) => {
      const freq = 293.66 * 2 ** (note / 12), delay = 0.3 + i * beat;
      const dur = i === notes.length - 1 ? 1.7 : beat * 3;
      a.playTone({ out, delay, freq, type: 'triangle', dur, vol: 0.17 });
      a.playTone({ out, delay, freq: freq * 0.5, dur, vol: 0.1 });
      a.playTone({ out, delay: delay + 0.02, freq: freq * 1.005, dur, vol: 0.06 });
    });
    return 3.5;
  },
  chain(a, { down }, out) {
    for (let i = 0; i < 6; i++) {
      const delay = down ? i * 0.057 : i * 0.09;
      const freq = down ? 1250 - i * 80 : 850 + i * 80;
      a.playTone({ out, delay, freq, vol: 0.065, dur: 0.16 });
      a.playTone({ out, delay, freq: freq * 2.37, vol: 0.03, dur: 0.08 });
      a.playNoise({ out, delay, freq: 2800, vol: 0.13, dur: 0.07 });
    }
    a.playNoise({ out, delay: down ? 0.34 : 0.55, freq: down ? 820 : 390, vol: 0.47, dur: down ? 0.83 : 0.23 });
    return 1.2;
  },
  thunder(a, { distance }, out) {
    const level = 1 - distance * 0.43;
    a.playNoise({ out, type: 'lowpass', freq: 820 - distance * 390, vol: level * 0.74, dur: 0.58 });
    for (const [delay, freq, vol] of [[0, 235, 1], [0.26, 170, 0.9], [0.68, 130, 0.72], [1.32, 90, 0.54]]) {
      a.playNoise({ out, type: 'lowpass', freq, delay, rate: 0.45, vol: vol * level, dur: 2.7 });
    }
    return 4.1;
  },
  cannon(a, { pitch }, out) {
    // Powder crack, the report of the barrel and a low rolling echo.
    a.playNoise({ out, freq: 2400 * pitch, vol: 0.45, dur: 0.13 });
    a.playNoise({ out, type: 'lowpass', freq: 920 * pitch, vol: 0.94, dur: 0.65 });
    a.playTone({ out, freq: 112 * pitch, to: 34, vol: 0.25, dur: 0.64 });
    a.playNoise({ out, type: 'lowpass', freq: 275, rate: 0.5, delay: 0.075, vol: 1.14, dur: 1.7 });
    return 1.8;
  },
  splash(a, { pitch }, out) {
    a.playNoise({ out, freq: 380 * pitch, vol: 0.72, dur: 0.45 });
    a.playNoise({ out, freq: 2700 * pitch, vol: 0.26, delay: 0.05, dur: 0.78 });
    a.playNoise({ out, freq: 1100 * pitch, vol: 0.2, delay: 0.38, dur: 0.64 });
    return 1.1;
  },
  impact(a, { pitch }, out) {
    a.playTone({ out, freq: 212 * pitch, to: 72, type: 'triangle', vol: 0.28, dur: 0.28 });
    a.playNoise({ out, freq: 960 * pitch, vol: 0.95, dur: 0.23 });
    for (const delay of [0.04, 0.09, 0.17]) a.playNoise({ out, delay, freq: 3400 * pitch, vol: 0.14, dur: 0.08 });
    return 0.3;
  },
  cluck(a, { pitch }, out) {
    // buk-buk-bGAWK: two short clucks, then a squawk that jumps up and falls off
    for (const delay of [0, 0.1]) a.playTone({ out, delay, freq: 520 * pitch, to: 390 * pitch, type: 'square', vol: 0.05, dur: 0.06 });
    a.playTone({ out, delay: 0.21, freq: 560 * pitch, to: 1150 * pitch, type: 'sawtooth', vol: 0.07, dur: 0.09 });
    a.playTone({ out, delay: 0.29, freq: 1150 * pitch, to: 640 * pitch, type: 'sawtooth', vol: 0.08, dur: 0.24 });
    a.playNoise({ out, delay: 0.22, freq: 1900 * pitch, vol: 0.1, dur: 0.2 });
    return 0.6;
  },
  flame(a, { pitch }, out) {
    // a deep cough of the barrel, then a long roar of burning pitch
    a.playTone({ out, freq: 96 * pitch, to: 38, vol: 0.22, dur: 0.4 });
    a.playNoise({ out, type: 'lowpass', freq: 700 * pitch, vol: 0.85, dur: 0.9 });
    a.playNoise({ out, freq: 1500 * pitch, delay: 0.06, vol: 0.3, dur: 0.7 });
    a.playNoise({ out, type: 'lowpass', freq: 320 * pitch, rate: 0.5, delay: 0.15, vol: 0.7, dur: 1.2 });
    return 1.5;
  },
  sizzle(a, { pitch }, out) {
    // a burning deck: a low huff and a few crackles
    a.playNoise({ out, type: 'lowpass', freq: 520 * pitch, vol: 0.3, dur: 0.5 });
    for (const delay of [0, 0.07, 0.16, 0.3]) a.playNoise({ out, delay, freq: (2600 + delay * 4000) * pitch, vol: 0.16, dur: 0.04 });
    return 0.6;
  },
  sinking(a, p, out) {
    a.playTone({ out, freq: 125, to: 32, type: 'triangle', vol: 0.24, dur: 2.4 });
    for (const delay of [0.2, 0.55, 1, 1.55]) {
      a.playNoise({ out, delay, freq: 420 / delay, vol: 0.35, dur: 1.1 });
      a.playTone({ out, delay, freq: 180, to: 256, vol: 0.06, dur: 0.21 });
    }
    return 2.7;
  },
  timber(a, { pitch }, out) {
    for (let i = 0; i < 7; i++) {
      const delay = 0.026 * i + i * i * 0.006;
      a.playTone({ out, delay, freq: (164 + i * 7) * pitch, to: 150 * pitch, type: 'triangle', dur: 0.14, vol: 0.07 - i * 0.007 });
      a.playNoise({ out, delay, freq: 680 * pitch, dur: 0.08, vol: 0.09 });
    }
    return 0.6;
  },
};

export function createSound(engine, ships) {
  let ending;
  engine.events.on('session:start', () => {
    ending?.stop({ fade: 0.1 });
    engine.audio.playSfx('bell', { bus: 'ui' });
  });
  engine.events.on('ship:sunk', ({ id }) => { if (id === ships.local) ending = engine.audio.playSfx('result', { bus: 'music' }); });
  engine.events.on('loot:take', ({ got }) => engine.audio.playSfx('coins', { params: { gold: !!got.gold } }));
  engine.events.on('ship:fitted', ({ id, weapon }) => {
    if (id !== ships.local) return;
    engine.audio.playSfx('coins', { params: { gold: true } });
    engine.audio.playSfx({ cluckerbuss: 'cluck', hellmouth: 'flame' }[weapon] ?? 'bell', { bus: 'ui' });
  });
  engine.events.on('storm:thunder', params => engine.audio.playSfx('thunder', { bus: 'ambience', params }));
  engine.events.on('ship:anchor', ({ id, anchored }) => {
    if (id === ships.player?.id) engine.audio.playSfx('chain', { params: { down: anchored } });
  });
  const reverb = () => engine.audio.reverb({ sends: { sfx: 0.5 }, wet: 0.32, decay: 1.6, size: 0.85 });
  if (engine.audio.running) reverb(); else engine.events.once('audio:ready', reverb);
  // Leave headroom for several staggered broadsides landing on the same frame.
  engine.audio.addNode('sfx', ctx => {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 6;
    limiter.attack.value = 0.002;
    return limiter;
  });
  for (const [event, name] of [['ship:hit', 'impact'], ['ship:sunk', 'sinking']]) {
    engine.events.on(event, ({ id, burn }) => {
      const sh = ships.get(id);
      if (sh) engine.audio.playSfx(burn ? 'sizzle' : name, { at: [sh.x, sh.heave, sh.z] });
    });
  }
  const nearHarbor = () => {
    const sh = ships.player;
    if (!sh) return 0;
    return Math.max(0, 1 - Math.hypot(sh.x - HARBOR[0].x, sh.z - HARBOR[0].z) / 50) * (1 - engine.weather.current.rain);
  };
  engine.audio.ambience.add({ sound: 'birds', every: [6, 12], when: { time: 'day' }, volume: nearHarbor });
  engine.audio.ambience.add({ sound: 'crickets', every: [2, 5], when: { time: 'night' }, volume: nearHarbor });
  engine.audio.ambience.add({
    sound: 'wash', fade: 0.6,
    volume: () => 0.018 + 0.012 * Math.abs(ships.player?.speed ?? 0),
  });
}
