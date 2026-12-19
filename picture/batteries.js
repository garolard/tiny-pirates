// @ts-check
import { THREE } from 'threedog';
import { BATTERIES, GUN_HEIGHT } from '../game/coast.js';
import { VoxelGrid, meshVoxels } from './voxel.js';

function bastion() {
  const g = new VoxelGrid();
  for (let x = -9; x <= 9; x++) for (let z = -9; z <= 9; z++) {
    const d = Math.hypot(x, z);
    if (d > 9.5) continue;
    g.box(x, -4, z, x, 5, z, 0x564856);
    if (d < 8.6) g.box(x, 6, z, x, 13, z, 0xa07868);
    g.set(x, 14, z, d > 7 ? 0xffd996 : 0xcd9561);
    if (d > 7 && (Math.abs(x) < 2 || Math.abs(z) < 2 || Math.abs(Math.abs(x) - Math.abs(z)) < 3))
      g.set(x, 15, z, 0xffe6aa);
  }
  g.box(-4, 15, -4, 4, 16, 4, 0x693520);
  for (const x of [-3, 3]) {
    g.box(x, 17, -3, x, 19, 3, 0xc65322);
    g.set(x, 19, 0, 0xffca4e);
  }
  return meshVoxels(g, { size: 0.25, origin: [0.5, 0, 0.5], jitter: 0.12 });
}

function pennant() {
  const g = new VoxelGrid();
  g.box(0, 15, 0, 0, 30, 0, 0x553229);
  g.set(0, 31, 0, 0xffc33e);
  for (let x = 1; x <= 8; x++) {
    const z = x < 5 ? 0 : 1;
    g.box(x, 26, z, x, 30, z, x < 5 ? 0xec252b : 0xb51d33);
    if (x >= 6) g.remove(x, 28, z);
    if (x > 1 && x < 5) g.set(x, 28, z, 0xffdc7d);
  }
  return meshVoxels(g, { size: 0.25, origin: [0.5, 0, 0.5], jitter: 0.12 });
}

function barrel() {
  const g = new VoxelGrid();
  g.box(-1, -1, -4, 1, 1, 10, 0x252535);
  for (const z of [-3, 1, 9]) {
    const band = z === 9 ? 0x423742 : 0xf3a742;
    g.box(-2, -1, z, 2, 1, z, band);
    g.box(-1, -2, z, 1, 2, z, band);
  }
  g.remove(0, 0, 10);
  return meshVoxels(g, { size: 0.25, origin: [0.5, 0.5, 0] });
}

export function createBatteries(engine, ctx, material) {
  const tower = bastion(), cannon = barrel(), flag = pennant();
  const guns = BATTERIES.map(({ x, z, bearing }, i) => {
    const base = new THREE.Mesh(tower, material);
    base.name = 'bastion-' + i;
    base.position.set(x, 0, z);
    base.rotation.y = bearing;
    base.castShadow = base.receiveShadow = true;
    const banner = new THREE.Mesh(flag, material);
    banner.name = 'shore-flag-' + i;
    banner.position.z = -1.75;
    banner.rotation.y = -bearing;
    base.add(banner);
    const gun = new THREE.Mesh(cannon, material);
    gun.name = 'shore-gun-' + i;
    gun.position.y = GUN_HEIGHT;
    gun.castShadow = gun.receiveShadow = true;
    base.add(gun);
    engine.scene.add(base);
    ctx.track({ remove() { base.removeFromParent(); } });
    return gun;
  });
  ctx.track({ remove() { tower.dispose(); cannon.dispose(); flag.dispose(); } });
  return guns;
}
