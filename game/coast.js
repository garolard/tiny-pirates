// @ts-check
// Land in the browser: the engine's colliders get every solid piece of sim/coast.js, so the aim preview, the camera and tests see the same land
// the sim tests against (sim/land.js on the server, these colliders in the browser).
import { COLLIDERS } from '../sim/coast.js';

/** @param {any} engine */
export function createCoast(engine) {
  for (const c of COLLIDERS) {
    if (c.shape === 'circle') engine.colliders.add({ shape: 'circle', position: { x: c.x, z: c.z }, radius: c.radius, height: c.height, occluder: false });
    else engine.colliders.add({ shape: 'box', position: { x: c.x, z: c.z }, size: c.size, y: c.y, occluder: false });
  }
}
