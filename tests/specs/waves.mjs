import { WAVES, WAVE_RMS } from '../../game/waves.js';

export const specs = [{
  name: 'Swell varies across the view and over time without changing typical ship motion',
  url: '/?fresh=1&play=1&weather=clear',
  async run({ check }) {
    // Each sine contributes its energy times the cosine of its phase shift to the height correlation.
    const energy = WAVES.reduce((sum, w) => sum + w.a ** 2, 0);
    const correlation = (x, z, t) => WAVES.reduce((sum, w) =>
      sum + w.a ** 2 * Math.cos(w.k * (w.dx * x + w.dz * z) - w.w * t), 0) / energy;
    let spatial = 0, temporal = 0;
    for (let x = 0; x <= 80; x++) for (let z = -60; z <= 60; z++) {
      if (Math.hypot(x, z) >= 13) spatial = Math.max(spatial, correlation(x, z, 0));
    }
    for (let t = 3; t <= 120; t += 0.1) temporal = Math.max(temporal, correlation(0, 0, t));
    check('No near-copy a few ship lengths away or within two minutes', spatial < 0.75 && temporal < 0.75, { spatial, temporal });
    const slope = Math.sqrt(WAVES.reduce((sum, w) => sum + (w.a * w.k) ** 2, 0) / 2);
    check('RMS height and slope stay within 5% of the original sea', Math.abs(WAVE_RMS - 0.505) < 0.025 && Math.abs(slope - 0.165) < 0.008, { height: WAVE_RMS, slope });
  },
}];
