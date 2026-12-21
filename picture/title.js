// @ts-check
import { fixedRig, THREE } from 'threedog';
import { buildShip } from './shipModel.js';
import { ISLANDS } from '../game/coast.js';
import { inside } from '../game/archipelago.js';
import { waveSample } from '../game/waves.js';

// The title frames the smallest unarmed medium island; the sloop passes its south beach.
const isle = ISLANDS.filter(i => i.kind === 'medium' && !i.batteries.length).sort((a, b) => a.reach - b.reach)[0];
let rim = 0;
while (inside(isle, isle.x, isle.z + rim) > 0) rim += 0.5;

// The title's ship is scenery. It never joins the battle, the bot targets or the save.
export function createTitleScene(engine, ctx, material) {
  const z = isle.z + rim - 5, cx = isle.x - 8;
  engine.view.focus.set(cx, 0, z);   // Stream the opening beach during loading, before the title camera takes over.
  function show(name) {
    if (name !== 'title') return;
    const rig = engine.cameras.add(fixedRig({ position: [cx, 39, z + 54], lookAt: [cx, 0, z], size: 24 + rim }), { priority: 10 });
    const ship = buildShip('sloop', 'player', material);
    ship.group.name = 'title-sloop';
    engine.scene.add(ship.group);
    const frame = engine.onRender(() => {
      const t = titleTime(engine);
      const x = isle.x - 1 + Math.sin(t * 0.3);
      const w = waveSample(engine.weather, x, z + 10, t);
      ship.group.position.set(x, w.h, z + 10);
      ship.group.rotation.set(-w.gz * 0.5, -1.08, w.gx * 0.6, 'ZXY');
      if (ship.flag) ship.flag.rotation.y = Math.sin(t * 6) * 0.28;
    });
    const close = engine.events.on('ui:close', id => {
      if (id !== 'title') return;
      frame.remove(); rig.remove(); close.remove();
      ship.group.removeFromParent();
      ship.group.children.forEach(m => { if (m instanceof THREE.Mesh) m.geometry.dispose(); });
    });
  }
  ctx.track(engine.events.on('ui:open', show));
}

export const titleTime = engine => engine.time.now('ambient') * 0.55;
