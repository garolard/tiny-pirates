export const specs = [{
  name: 'Shore gun targets, reload and battle end',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    const result = await ev(async () => {
      const sh = ships.player;
      Object.assign(sh, { x: 0, z: 0, h: Math.PI, anchored: true, speed: 0 });
      let lit = false;
      const flashing = () => engine.gfx.lightPool.stats.slots.some(s => s.source === 'cannon-flash');
      const watch = engine.onRender(() => { lit ||= flashing() && engine.picture.sea.flash.w > 0; });
      let hit;
      engine.events.on('ship:hit', e => { if (e.by === 'shore') hit = e; });
      await __t.until(() => hit, 6500);
      await __t.until(() => !flashing() && !engine.picture.sea.flash.w, 1000);
      watch.remove();
      const gun = engine.scene.getObjectByName('shore-gun-0');
      cannons.fixed(1);
      const reload = cannons.balls.count;
      sh.alive = false;
      cannons.fixed(6);
      sh.alive = true;
      const over = cannons.balls.count;
      const wall = engine.colliders.add({ shape: 'box', position: { x: 4, z: -5 }, size: [2, 8, 8], y: 0 });
      cannons.fixed(6);
      const blocked = cannons.balls.count;
      wall.remove();
      // Off the first island battery, 15 m out along the way it faces.
      const tower = engine.scene.getObjectByName('bastion-2'), b = tower.rotation.y;
      Object.assign(sh, { x: tower.position.x + Math.sin(b) * 15, z: tower.position.z + Math.cos(b) * 15 });
      cannons.fixed(1 / 60);
      return { hit, lit, angle: gun.rotation.x, reload, over, blocked, outer: cannons.balls.count };
    });
    check('Flash and water reflection appear and fade together', result.lit, result);
    check('Harbor gun depresses and hits an exposed ship', result.angle > 0 && result.hit?.id === 'player', result);
    check('No extra shots during reload or once the sloop is sunk', !result.reload && !result.over, result);
    check('Guns hold fire behind cover', !result.blocked, result);
    check('Approaching an armed island draws fire', result.outer === 1, result);
  },
}];
