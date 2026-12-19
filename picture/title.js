// @ts-check
import { fixedRig, THREE } from 'threedog';
import { buildShip } from './shipModel.js';
import { COAST } from '../game/coast.js';
import { waveSample } from '../game/waves.js';

// The title's ship is scenery. It never joins the battle, the bot targets or the save.
export function createTitleScene(engine, ctx, material) {
  function show(name) {
    if (name !== 'title') return;
    const z = -COAST + 3;
    const rig = engine.cameras.add(fixedRig({ position: [-8, 39, z + 54], lookAt: [-8, 0, z], size: 24 }), { priority: 10 });
    const ship = buildShip('sloop', 'player', material);
    ship.group.name = 'title-sloop';
    engine.scene.add(ship.group);
    const frame = engine.onRender(() => {
      const t = titleTime(engine);
      const x = -1 + Math.sin(t * 0.3);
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
