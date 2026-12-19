// @ts-check
export const ARENA = 230;
export const COAST = ARENA - 14;
export const SPACING = Math.PI * 2 / 32;

export const ISLETS = Array.from({ length: 32 }, (_, i) => ({
  x: Math.sin(i * SPACING) * COAST, z: -Math.cos(i * SPACING) * COAST, radius: 7.6,
}));

export function createCoast(engine) {
  for (const { x, z, radius } of ISLETS) {
    engine.colliders.add({ shape: 'circle', position: { x, z }, radius, height: 2.8, occluder: false });
  }
}

// Project the hull out along the beach normal. Keep tangential drift so glancing blows slide.
export function beach(sh) {
  const fx = Math.sin(sh.h), fz = Math.cos(sh.h);
  for (const land of ISLETS) {
    const radius = land.radius + sh.beam / 2;
    if (Math.abs(sh.x - land.x) > radius + sh.length / 2 || Math.abs(sh.z - land.z) > radius + sh.length / 2) continue;
    for (const along of [0, sh.length / 3, -sh.length / 3]) {
      const dx = sh.x + along * fx - land.x, dz = sh.z + along * fz - land.z;
      const d = Math.hypot(dx, dz);
      if (d >= radius) continue;
      const nx = d ? dx / d : 1, nz = d ? dz / d : 0;
      sh.x += nx * (radius - d);
      sh.z += nz * (radius - d);
      const closing = Math.min(0, sh.vx * nx + sh.vz * nz);
      sh.vx -= closing * nx;
      sh.vz -= closing * nz;
      const into = fx * nx + fz * nz;
      if (into * sh.speed < 0) sh.speed *= 1 - into * into;
    }
  }
}
