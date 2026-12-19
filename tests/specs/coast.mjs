export const specs = [{
  name: 'Grounding and escape at the north beach',
  url: '/?fresh=1&play=1',
  async run({ check, ev }) {
    const result = await ev(() => {
      const sh = ships.player;
      const island = engine.scene.getObjectByName('island-0').position;
      Object.assign(sh, { x: 0, z: island.z + 13, h: Math.PI, speed: 9, sail: 1 });
      for (let i = 0; i < 60; i++) ships.fixed(1 / 60);
      const gap = sh.z - island.z;
      const speed = sh.speed;
      sh.h = 0;
      for (let i = 0; i < 120; i++) ships.fixed(1 / 60);
      return { gap, speed, escaped: sh.z - island.z > gap + 1 };
    });
    check('Bow stops short of land', result.gap > 10 && result.gap < 12 && result.speed < 0.1, result);
    check('Sailing away from contact works', result.escaped, result);
  },
}];
