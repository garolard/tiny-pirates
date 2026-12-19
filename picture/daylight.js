// @ts-check
import { THREE } from 'threedog';
import { LIGHT } from './palette.js';

const noon = new THREE.Color(LIGHT.sun), amber = new THREE.Color(0xff9251), moon = new THREE.Color(0x9ebdff);
const sky = new THREE.Color(LIGHT.sky), dusk = new THREE.Color(0xde94cb), night = new THREE.Color(0xadbfff);
const sand = new THREE.Color(LIGHT.ground), shade = new THREE.Color(0x8c86bc);

// One shadow map follows the strongest light. Keep the key above the horizon at twilight.
export function daylight(calendar, sun, hemi, direction) {
  const height = calendar.sunHeight;
  const day = THREE.MathUtils.smoothstep(height, -0.32, 0.18);
  const gold = 1 - THREE.MathUtils.smoothstep(Math.abs(height - 0.06), 0.03, 0.54);
  const angle = 2 * Math.PI * (calendar.timeOfDay - 0.5);
  direction.set(Math.sin(angle), 0.43 + 0.6 * Math.abs(height), 0.25 + 0.18 * Math.abs(height)).normalize();
  sun.color.copy(noon).lerp(amber, gold).lerp(moon, 1 - day);
  sun.intensity = THREE.MathUtils.lerp(1.05, LIGHT.sunStrength - gold * 0.35, day);
  hemi.color.copy(sky).lerp(dusk, gold).lerp(night, 1 - day);
  hemi.groundColor.copy(shade).lerp(sand, day);
  hemi.intensity = THREE.MathUtils.lerp(0.91, LIGHT.hemiStrength, day);
  return { day, gold };
}
