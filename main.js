// @ts-check
// pirates: a pixel-art sea battle. One sloop (yours) against a small enemy squadron on a living sea; waves move every hull and every shot.
// The sea itself is sim/ (no drawing, no engine: the same code will run on the server): waves, wind, ships, cannons, bots (enemy captains), battle (fleet,
// respawn), loot, ports, hold, archipelago and coast. game/sea.js runs it on the engine (ops, saves, describe, session). game/ draws and hears it and reads
// input: ships, cannons, loot (models), player (helm + aim), fx (voxel foam, splashes, smoke), hud, map (M: the sea chart), hold (I: the ship window),
// ports (the market screen), wind (engine.wind), coast (colliders). Picture (picture/): sea shader, voxel ships, lights, posterize.
// Wired: start screen (Continue / Start, which asks the captain's name), autosave, Esc = pause + settings.
import { createEngine, world, calendar, weather, colliders, lightPool, ambience, settings, swarm, content, inventory, followRig, pageParams, THREE } from 'threedog';
import data from './content/index.js';
import './picture/menus.css';
import { rain } from './picture/rain.js';
import { wind } from './game/wind.js';
import { createPicture } from './picture/index.js';
import { createFx } from './game/fx.js';
import { createCoast } from './game/coast.js';
import { ISLANDS } from './sim/archipelago.js';
import { createSeaInEngine } from './game/sea.js';
import { ONLINE_OPS } from './sim/index.js';
import { createShips } from './game/ships.js';
import { createCannons } from './game/cannons.js';
import { createPlayer } from './game/player.js';
import { createHud } from './game/hud.js';
import { createMap } from './game/map.js';
import { createLoot } from './game/loot.js';
import { createHold } from './game/hold.js';
import { HOLD_TONS } from './sim/hold.js';
import { WEATHER, DAY, START } from './sim/weather.js';
import { createPorts } from './game/ports.js';
import { createTouch } from './game/touch.js';
import { createCaptain, startItem } from './game/captain.js';
import { sound, sounds, createSound } from './game/sound.js';
import { createNet } from './game/net.js';

// ?online sails the shared sea (docs/design/online.md): the server runs it, nothing of the sea is saved here and nothing pauses it.
// Its own save slot keeps the single-player game safe. Each tab of a browser is its own captain (game/net.js tabSlot). For testing: ?lag=150 adds 150 ms of round trip, ?as=2 picks captain slot 2.
const params = pageParams();
const online = params.has('online');

const engine = createEngine({
  audio: sound,
  bindings: { anchor: ['KeyE'], aim: ['Mouse0'], map: ['KeyM'], inventory: ['KeyI'], trade: ['KeyT'] },   // WASD / arrows move by default: W/S sails, A/D rudder, M chart, I ship window
  canvas: typeof document !== 'undefined' ? /** @type {HTMLCanvasElement} */ (document.getElementById('view')) : undefined,
  lights: false, ao: false, autoExposure: false, pixelSize: 2,   // pixel art: one art pixel = 2 screen pixels, no AO smear, fixed exposure
  ui: {
    loading: { title: 'TINY PIRATES' }, title: { title: online ? 'TINY PIRATES · SHARED SEA' : 'TINY PIRATES', items: online ? [startItem, 'settings'] : ['continue', startItem, 'settings'] },
    theme: { bg: '#0d2439', fg: '#fff3d4', muted: '#a6c8d6', accent: '#ffd178', good: '#70efd4',
      line: '#375369', loadingBg: '#08182b', radius: '0px', radiusSmall: '0px' },
  },
  saveKey: online ? 'pirates-online' : 'pirates',
});
engine.assets.manifest({ name: 'sea-sounds', sounds });
engine.use(calendar({ time: START, dayLength: DAY }), weather({
  auto: !online, ...WEATHER,
  rain,
}), wind());
engine.use(world(), colliders(), swarm(), ambience(), content(), inventory({ maxWeight: HOLD_TONS, pauseGame: !online }), settings({ freezeWorld: !online, sections: [{ id: 'graphics', omit: ['antialias'] }, 'audio', 'controls', 'language', 'saves'] }));
engine.saves.autosave(0.5);
engine.use(lightPool({ point: 4, spot: 1, fade: 0, every: 0 }), createPicture());

Object.assign(globalThis, { engine });   // tests, shots and the console rely on it (before start, so the dev bridge can wait)
await engine.start();   // modules (picture, swarm) are ready from here
await engine.content.load(data);   // items (content/items.js)

createCoast(engine);
const fx = createFx(engine);
const sea = createSeaInEngine(engine, { online });
const { ships, cannons, battle, loot } = sea;
engine.events.on('sea:clear', () => fx.clear());
const shipView = createShips(engine, { sea, fx });
createSound(engine, ships);
const net = online ? createNet(engine, { sea, url: seaUrl(), lag: Number(params.get('lag')) || 0, as: params.get('as') ?? '' }) : null;
if (net) sea.connect({ ops: ONLINE_OPS, request: net.request });
createCaptain(engine, { onSail: name => net?.join(name) });
engine.events.on('session:end', () => net?.leave());
const cannonView = createCannons(engine, { sea, fx });
const player = createPlayer(engine, { ships, cannons });
const lootView = createLoot(engine, { sea, fx });
createHold(engine, { ships });
const ports = createPorts(engine, { ships, freeze: !online });
const hud = createHud(engine, { ships, player, loot: lootView, ports, net });
const chart = createMap(engine, { ships });
const touch = createTouch(engine, { ships, player, chart });

// one fixed step, in order: the helm, then the sea (sim/index.js: captains steer, ships move, loot, guns, battle), then what the picture follows
// online, game/net.js moves the ships instead: the own sloop predicted, the others from the server
engine.onFixed(dt => { player.fixed(); if (net) net.fixed(dt); else sea.fixed(dt); shipView.fixed(dt); lootView.fixed(dt); cannonView.fixed(); });
engine.onFrame(() => {
  shipView.frame(); cannonView.frame(); lootView.frame();
  player.frame(); hud.frame(); chart.frame(); ports.frame(); touch.frame();
});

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

if (!online) {
  battle.setup();   // prime the fleet for tools; Start / Continue restore it through session:start or the save
  focusPlayer();    // ?play can start the session before the listener above is registered
  loot.setup();     // the same for the flotsam
}
engine.events.on('ship:spawn', ({ id }) => { if (id === ships.local) focusPlayer(); });   // online: the own sloop arrives with the welcome
Object.assign(globalThis, { ships, cannons, battle, player, chart, loot, ports, net, islands: ISLANDS });

/** The shared sea's WebSocket address: this site's /api/sea, or ?sea=wss://… */
function seaUrl() {
  if (params.get('sea')) return /** @type {string} */ (params.get('sea'));
  const page = new URL(engine.host.href());
  return `${page.protocol === 'https:' ? 'wss' : 'ws'}://${page.host}/api/sea`;
}
