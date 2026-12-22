export const specs = [{
  name: 'Island meshes follow the camera, release their buffers and rebuild on return',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    const result = await ev(async () => {
      const find = name => engine.scene.getObjectByName(name);
      const coast = islands.find(i => i.id === 'large-1');
      const focus = find('camera-focus').position;
      const target = focus.clone().set(coast.x, 0, coast.z);
      const camera = engine.onFrame(() => focus.copy(target));
      try {
        const land = () => find('island-' + coast.id);
        const harbor = () => find('harbor');
        await __t.until(() => land() && !harbor() && engine.stream.ready, 4000);
        const first = land(), count = find('islands').children.length;
        let meshes = 0, buffers = 0;
        first.traverse(o => {
          o.addEventListener('dispose', () => meshes++);
          o.geometry.addEventListener('dispose', () => buffers++);
        });
        target.set(22, 0, -17);
        await __t.until(() => harbor() && !land() && engine.stream.ready, 4000);
        const solid = engine.colliders.overlap([coast.circles[0].x, 1, coast.circles[0].z], { radius: 1 });
        target.set(coast.x, 0, coast.z);
        await __t.until(() => land() && !harbor() && engine.stream.ready, 4000);
        return { count, total: islands.length, meshes, buffers, solid: !!solid,
          rebuilt: land() !== first && land().geometry.index.count === first.geometry.index.count };
      } finally { camera.remove(); }
    });
    check('Only nearby islands have meshes', result.count < result.total / 2, result);
    check('Terrain and decorations release both mesh records and buffers', result.meshes === 2 && result.buffers === 2, result);
    check('The distant coast remains solid', result.solid, result);
    check('The coast rebuilds on return', result.rebuilt, result);
  },
}, {
  name: 'Water coverage follows the viewport through rotation and resize',
  url: '/?fresh=1&play=1',
  async run({ check, ev, page, frames }) {
    const sizes = [];
    for (const [width, height] of [[390, 844], [1920, 1080], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await frames(4);
      const { size, covered } = await ev(() => {
        const sea = engine.picture.sea.mesh, size = sea.geometry.parameters.width;
        const covered = [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([x, y]) => {
          const p = engine.cameras.screenToGround(x, y);
          return p && Math.max(Math.abs(p.x - sea.position.x), Math.abs(p.z - sea.position.z)) < size / 2;
        });
        return { size, covered };
      });
      check(`The sea covers all four corners at ${width}×${height}`, covered, { size });
      sizes.push(size);
    }
    check('The water mesh grows and shrinks with the view', sizes[0] < sizes[1] && sizes[2] < sizes[1], sizes);
  },
}, {
  name: 'M opens a sea chart with every island and the sloop live on it',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames, page }) {
    await frames(2);
    await page.keyboard.press('KeyM');
    await frames(2);
    const open = await ev(() => engine.describe().chart.open);
    check('M opens the chart', open);
    // The marker follows the sloop: move it on the server (which owns it; a snapshot brings it here), then read the chart pixel under its new place.
    const marker = await ev(async () => {
      Object.assign(server.me, { x: -120, z: 150, h: 0, anchored: true, speed: 0 });
      await __t.until(() => Math.hypot(ships.player.x + 120, ships.player.z - 150) < 1, 3000);
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const canvas = document.querySelector('.pz-chart canvas'), g = canvas.getContext('2d');
      const SPAN = (canvas.width * 2) / 2, at = v => Math.round((v + SPAN) / 2);
      const [r, gr, b] = g.getImageData(at(ships.player.x), at(ships.player.z) + 2, 1, 1).data;
      return { r, g: gr, b, size: canvas.width };
    });
    check('The sloop is drawn in gold at its live position', marker.r > 200 && marker.g > 150 && marker.b < 160, marker);
    await page.keyboard.press('KeyM');
    await frames(2);
    check('M again closes it', !(await ev(() => engine.describe().chart.open)));
  },
}, {
  name: 'The archipelago: sizes, open channels, battle waters and armed islands',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    const world = await ev(() => {
      const kinds = {};
      for (const i of islands) kinds[i.kind] = (kinds[i.kind] ?? 0) + 1;
      let channel = Infinity;
      for (let a = 0; a < islands.length; a++) for (let b = a + 1; b < islands.length; b++)
        for (const p of islands[a].circles) for (const q of islands[b].circles)
          channel = Math.min(channel, Math.hypot(p.x - q.x, p.z - q.z) - p.r - q.r);
      const fleetClear = ships.list.every(sh => !engine.colliders.overlap([sh.x, 1, sh.z], { radius: sh.length / 2 }));
      const armed = islands.filter(i => i.batteries.length).length;
      const onLand = islands.every(i => i.batteries.every(b => i.circles.some(c => Math.hypot(b.x - c.x, b.z - c.z) < c.r - 3.5)));
      return { kinds, channel, fleetClear, armed, total: islands.length, onLand };
    });
    check('Small, medium and large islands', world.kinds.small > 20 && world.kinds.medium > 8 && world.kinds.large >= 4, world);
    check('Every pair of islands leaves a sailable channel', world.channel >= 13, world);
    check('The fleet starts in open water', world.fleetClear, world);
    check('Only some islands are armed, each gun on its own island', world.armed > 0 && world.armed < world.total / 4 && world.onLand, world);
  },
}];
