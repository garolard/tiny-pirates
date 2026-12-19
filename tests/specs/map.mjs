export const specs = [{
  name: 'M opens a sea chart with every island and the sloop live on it',
  url: '/?fresh=1&play=1',
  async run({ check, ev, frames, page }) {
    await frames(2);
    await page.keyboard.press('KeyM');
    await frames(2);
    const open = await ev(() => engine.describe().chart.open);
    check('M opens the chart', open);
    // The marker follows the sloop: move it, then read the chart pixel under its new place.
    const marker = await ev(async () => {
      Object.assign(ships.player, { x: -120, z: 150, h: 0, anchored: true, speed: 0 });
      await __t.until(() => true, 100);
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const canvas = document.querySelector('.pz-chart canvas'), g = canvas.getContext('2d');
      const SPAN = (canvas.width * 2) / 2, at = v => Math.round((v + SPAN) / 2);
      const [r, gr, b] = g.getImageData(at(-120), at(150) + 2, 1, 1).data;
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
