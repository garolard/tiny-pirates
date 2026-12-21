// @ts-check
// The sea's clock in the browser: the seconds every wave, float and drift is computed at. Single-player it is the engine's world time; online
// game/net.js keeps `offset` so it reads the server's sea time, and the ships, the sea shader and the loot all bob on the same swell as the server.

export const seaClock = {
  /** Seconds added to engine world time (0 single-player) */
  offset: 0,
  /** @param {any} engine */
  now: engine => engine.time.now('world') + seaClock.offset,
};
