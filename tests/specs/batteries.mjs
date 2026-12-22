// Shore guns fire on the server (the in-page sea, game/local-sea.js); the page turns the barrel, flashes and splashes from the ball events.
// Holding fire behind cover is checked on the server's land in tests/sim/sea.test.mjs.
export const specs = [{
  name: 'Shore gun targets, reload and battle end',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    const result = await ev(async () => {
      const sh = server.me, guns = server.sea.cannons;
      Object.assign(sh, { x: 0, z: 0, h: Math.PI, anchored: true, speed: 0, shield: 0 });   // out of port, the spawn shield given up
      let lit = false;
      const flashing = () => engine.gfx.lightPool.stats.slots.some(s => s.source === 'cannon-flash');
      const watch = engine.onRender(() => { lit ||= flashing() && engine.picture.sea.flash.w > 0; });
      let hit;
      engine.events.on('ship:hit', e => { if (e.by === 'shore') hit = e; });
      await __t.until(() => hit, 6500);
      await __t.until(() => !flashing() && !engine.picture.sea.flash.w, 1000);
      watch.remove();
      const gun = engine.scene.getObjectByName('shore-gun-0');
      const angle = gun.rotation.x;
      engine.dev.halt();
      guns.fixed(1);
      const reload = guns.balls.count;
      sh.alive = false;
      guns.fixed(6);
      sh.alive = true;
      const over = guns.balls.count;
      // Off the first island battery, 15 m out along the way it faces.
      const tower = engine.scene.getObjectByName('bastion-2'), b = tower.rotation.y;
      Object.assign(sh, { x: tower.position.x + Math.sin(b) * 15, z: tower.position.z + Math.cos(b) * 15 });
      guns.fixed(1 / 30);
      return { hit: hit && { id: hit.id, by: hit.by }, me: net.state.id, lit, angle, reload, over, outer: guns.balls.count };
    });
    const r = JSON.stringify(result);
    check('Flash and water reflection appear and fade together', result.lit, r);
    check('Harbor gun depresses and hits an exposed ship', result.angle > 0 && result.hit?.id === result.me, r);
    check('No extra shots during reload or once the sloop is sunk', !result.reload && !result.over, r);
    check('Approaching an armed island draws fire', result.outer === 1, r);
  },
}];
