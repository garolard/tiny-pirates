// @ts-check
// pirates: a pixel-art sea battle. One sloop (yours) against a small enemy squadron on a living sea; waves move every hull and every shot.
// Systems (game/): waves (the sea's shape), wind (direction; speeds ships running before it), ships (state, motion, buoyancy, saves), cannons (broadsides, balls), player (helm + aim), bots (captains),
// battle (fleet and its reinforcements, respawn), fx (voxel foam, splashes, smoke), hud, map (M: the sea chart), loot (floating barrels, crates, chests), hold (I: the ship window), ports (safe trading posts: market and shipwright). Land: archipelago (islands), coast (colliders, batteries). Picture (picture/): sea shader, voxel ships, lights, posterize.
// Wired: start screen (Continue / Start, which asks the captain's name), autosave, Esc = pause + settings.
import { createEngine, world, calendar, weather, colliders, lightPool, ambience, settings, swarm, content, inventory, followRig, THREE } from 'threedog';
import data from './content/index.js';
import './picture/menus.css';
import { rain } from './picture/rain.js';
import { wind } from './game/wind.js';
import { createPicture } from './picture/index.js';
import { createFx } from './game/fx.js';
import { createCoast, ISLANDS } from './game/coast.js';
import { createShips } from './game/ships.js';
import { createCannons } from './game/cannons.js';
import { createPlayer } from './game/player.js';
import { createBots } from './game/bots.js';
import { createBattle } from './game/battle.js';
import { createHud } from './game/hud.js';
import { createMap } from './game/map.js';
import { createLoot } from './game/loot.js';
import { createHold, HOLD_TONS } from './game/hold.js';
import { createPorts } from './game/ports.js';
import { createTouch } from './game/touch.js';
import { createCaptain, startItem } from './game/captain.js';
import { sound, sounds, createSound } from './game/sound.js';

const engine = createEngine({
  audio: sound,
  bindings: { anchor: ['KeyE'], aim: ['Mouse0'], map: ['KeyM'], inventory: ['KeyI'], trade: ['KeyT'] },   // WASD / arrows move by default: W/S sails, A/D rudder, M chart, I ship window
  canvas: typeof document !== 'undefined' ? /** @type {HTMLCanvasElement} */ (document.getElementById('view')) : undefined,
  lights: false, ao: false, autoExposure: false, pixelSize: 2,   // pixel art: one art pixel = 2 screen pixels, no AO smear, fixed exposure
  ui: {
    loading: { title: 'TINY PIRATES' }, title: { title: 'TINY PIRATES', items: ['continue', startItem, 'settings'] },
    theme: { bg: '#0d2439', fg: '#fff3d4', muted: '#a6c8d6', accent: '#ffd178', good: '#70efd4',
      line: '#375369', loadingBg: '#08182b', radius: '0px', radiusSmall: '0px' },
  },
  saveKey: 'pirates',
});
engine.assets.manifest({ name: 'sea-sounds', sounds });
engine.use(calendar({ time: '14:00', dayLength: 144 }), weather({
  auto: true, autoInterval: [90, 150], transition: 30,
  autoPool: ['clear', 'rain', 'storm', 'cloudy', 'fog', 'storm', 'clear'],
  types: {
    clear: {},
    cloudy: { cloud: 0.55, sun: 0.76, grey: 0.28, wind: 1.25 },
    fog: { cloud: 0.63, sun: 0.5, grey: 0.65, fog: 0.31, wind: 0.65 },
    rain: { cloud: 0.78, sun: 0.48, grey: 0.62, fog: 0.66, rain: 0.55, wind: 1.5 },
    storm: { cloud: 1, sun: 0.28, grey: 0.94, fog: 0.51, rain: 1, wind: 2.4 },
  },
  rain,
}), wind());
engine.use(world(), colliders(), swarm(), ambience(), content(), inventory({ maxWeight: HOLD_TONS, pauseGame: true }), settings({ freezeWorld: true, sections: [{ id: 'graphics', omit: ['antialias'] }, 'audio', 'controls', 'language', 'saves'] }));
engine.saves.autosave(0.5);
engine.use(lightPool({ point: 4, spot: 1, fade: 0, every: 0 }), createPicture());

Object.assign(globalThis, { engine });   // tests, shots and the console rely on it (before start, so the dev bridge can wait)
await engine.start();   // modules (picture, swarm) are ready from here
await engine.content.load(data);   // items (content/items.js)

createCoast(engine);
const fx = createFx(engine);
const ships = createShips(engine, { fx });
createSound(engine, ships);
createCaptain(engine);
const cannons = createCannons(engine, { ships, fx });
const player = createPlayer(engine, { ships, cannons });
const bots = createBots(engine, { ships });
const battle = createBattle(engine, { ships, cannons, bots, fx });
const loot = createLoot(engine, { ships, fx });
createHold(engine, { ships, loot });
const ports = createPorts(engine, { ships });
const hud = createHud(engine, { ships, player, loot, ports });
const chart = createMap(engine, { ships });
const touch = createTouch(engine, { ships, player, chart });

// one fixed step, in order: who steers, then the ships move and haul in loot, then the guns fire, then the battle is judged
engine.onFixed(dt => { player.fixed(); bots.fixed(dt); ships.fixed(dt); loot.fixed(dt); cannons.fixed(dt); battle.fixed(dt); });
engine.onFrame(() => { ships.frame(); player.frame(); hud.frame(); chart.frame(); ports.frame(); touch.frame(); });

// camera: a fixed tilted orthographic view, pixel-snapped, following a point a little ahead of the player's bow (it does not bob with the hull)
const focus = new THREE.Object3D();
focus.name = 'camera-focus';
engine.scene.add(focus);
engine.onFrame(dt => {
  const sh = ships.player;
  if (!sh) return;
  const ahead = sh.alive ? Math.min(6, sh.speed * 0.7) : 0;
  const k = Math.min(1, dt * 3);
  focus.position.x += (sh.x + Math.sin(sh.h) * ahead - focus.position.x) * k;
  focus.position.z += (sh.z + Math.cos(sh.h) * ahead - focus.position.z) * k;
});
engine.cameras.add(followRig({ target: focus, yaw: 0, pitch: 0.85, lockPitch: true, mouseLook: false, ground: 'none', distance: 80, maxDistance: 80, height: 0,
  pixelSnap: { pixelsPerMeter: 8 } }), { blend: 0 });

// a new or loaded game can start anywhere on the sea: cut to the sloop instead of panning there
function focusPlayer() {
  if (ships.player) focus.position.set(ships.player.x, 0, ships.player.z);
}
engine.events.on('session:start', focusPlayer);
engine.events.on('player:respawn', focusPlayer);

battle.setup();   // prime the fleet for tools; Start / Continue restore it through session:start or the save
focusPlayer();    // ?play can start the session before the listener above is registered
loot.setup();     // the same for the flotsam
Object.assign(globalThis, { ships, cannons, battle, player, chart, loot, ports, islands: ISLANDS });
