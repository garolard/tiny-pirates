// @ts-check
import { seaState } from './waves.js';

const distance = { ref: 6, max: 72 };
export const sound = {
  sounds: {
    wind: { params: { freq: 240, gust: 0.6 } },
    water: { params: { freq: 580 } },
    wash: { src: 'wind', params: { freq: 1900, gust: 0.75 } },
    cannon: { distance, jitter: { pitch: 0.13, volume: 0.12 }, voices: 12 },
    splash: { distance, jitter: { pitch: 0.25 }, voices: 7 },
    impact: { distance, jitter: { pitch: 0.2 }, cooldown: 0.045, voices: 6 },
    sinking: { distance, voices: 3 },
    timber: { jitter: { pitch: 0.3, volume: 0.25 } },
  },
  ambience: [
    { sound: 'wind', volume: 0.12 },
    { sound: 'water', volume: e => 0.14 * seaState(e.time.now('world')) },
    { sound: 'timber', every: [5, 13], volume: 0.35 },
  ],
};

export const sounds = {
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
  engine.events.on('ship:anchor', ({ id, anchored }) => {
    if (id === ships.player?.id) engine.audio.playSfx('chain', { params: { down: anchored } });
  });
  engine.audio.reverb({ sends: { sfx: 0.5 }, wet: 0.32, decay: 1.6, size: 0.85 });
  // Leave headroom for several staggered broadsides landing on the same frame.
  engine.audio.addNode('sfx', ctx => {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 6;
    limiter.attack.value = 0.002;
    return limiter;
  });
  for (const [event, name] of [['ship:hit', 'impact'], ['ship:sunk', 'sinking']]) {
    engine.events.on(event, ({ id }) => {
      const sh = ships.get(id);
      if (sh) engine.audio.playSfx(name, { at: [sh.x, sh.heave, sh.z] });
    });
  }
  engine.audio.ambience.add({
    sound: 'wash', fade: 0.6,
    volume: () => 0.018 + 0.012 * Math.abs(ships.player?.speed ?? 0),
  });
}
