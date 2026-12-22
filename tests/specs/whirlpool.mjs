const wait = (ev, s) => ev(`new Promise(done => { const until = engine.time.now('world') + ${s}; const h = engine.onFixed(() => { if (engine.time.now('world') >= until) { h.remove(); done(); } }); })`);
export const specs = [{
  name: 'Whirlpool: the camera shakes and still follows the sloop afterwards',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    await wait(ev, 0.5);
    const look = label => ev(`(() => { const s = ships.player, c = engine.camera, f = engine.scene.getObjectByName('camera-focus').position; return { at: '${label}', ship: [s.x, s.z].map(Math.round), focus: [f.x, f.z].map(Math.round), cam: [c.position.x, c.position.y, c.position.z].map(Math.round), view: engine.describe().camera ?? null, owned: engine.describe().owned ?? null }; })()`);
    // camera x near zero, where an offset added and taken away again does not round back to the same number
    const p = await ev(() => {
      const r = server.room.sea, me = server.me;
      let p;
      for (let x = 14; x < 19 && !p; x += 1) for (let z = -400; z < 400 && !p; z += 3)
        if (r.whirl.fits(x, z) && !engine.colliders.overlap([x, 1, z], { radius: 36 })) p = { x, z };
      Object.assign(me, { x: p.x - 16, z: p.z, anchored: false, shield: 0 });
      return p;
    });
    await wait(ev, 1);
    const log = [await look('before')];
    await ev(`server.room.sea.whirl.open(${p.x}, ${p.z})`);
    await wait(ev, 5);
    log.push(await look('during'));
    await wait(ev, 7);
    log.push(await look('after'));
    await ev(() => { server.me.x += 40; });
    await wait(ev, 3);
    log.push(await look('after move'));
    check('camera still the engine\'s and on the ship', log.every(l => l.owned.camera.writer === 'engine') && Math.abs(log[3].cam[0] - log[3].ship[0]) < 10, JSON.stringify(log.map(l => [l.at, l.ship, l.cam, l.owned.camera.writer])));
  },
}];
