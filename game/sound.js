// @ts-check
import { seaState } from './waves.js';

export const sound = {
  sounds: {
    wind: { params: { freq: 240, gust: 0.6 } },
    water: { params: { freq: 580 } },
    wash: { src: 'wind', params: { freq: 1900, gust: 0.75 } },
    timber: { jitter: { pitch: 0.3, volume: 0.25 } },
  },
  ambience: [
    { sound: 'wind', volume: 0.12 },
    { sound: 'water', volume: e => 0.14 * seaState(e.time.now('world')) },
    { sound: 'timber', every: [5, 13], volume: 0.35 },
  ],
};

export const sounds = {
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
  engine.audio.ambience.add({
    sound: 'wash', fade: 0.6,
    volume: () => 0.018 + 0.012 * Math.abs(ships.player?.speed ?? 0),
  });
}
