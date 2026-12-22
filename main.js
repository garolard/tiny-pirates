// @ts-check
// pirates: a pixel-art sea battle on one shared sea (docs/design/online.md): every captain's sloop, an enemy squadron, loot and ports; waves move
// every hull and every shot. The sea itself is sim/ (no drawing, no engine), run by the server (worker/room.js in a Durable Object): waves, wind,
// ships, cannons, bots (enemy captains), battle (fleet, respawn), loot, ports, hold, archipelago and coast. game/net.js mirrors it into the page's
// sim (game/sea.js: ops, describe); game/ draws and hears it and reads input: ships, cannons, loot (models), player (helm + aim), fx (voxel foam,
// splashes, smoke), hud, map (M: the sea chart), hold (I: the ship window), ports (the market screen), wind (engine.wind), coast (colliders).
// Picture (picture/): sea shader, voxel ships, lights, posterize. Wired: start screen (Start asks the captain's name and joins), Esc = settings
// (nothing pauses the sea; no saves: the server keeps the captain).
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
import { createWhirlpoolView } from './game/whirlpool.js';

// The sea: this site's /api/sea (or ?sea=wss://…). The dev server and test builds (tests, shots, the dev bridge) sail a sea inside the page
// (game/local-sea.js: worker/room.js on the engine's step); ?online there joins the wrangler sea (npm run sea). Each tab of a browser is its own
// captain (game/net.js tabSlot). For testing: ?lag=150 adds 150 ms of round trip, ?as=2 picks captain slot 2; in-page, ?captains=3 sails three
// more captains around this one and ?whirl opens a whirlpool every few seconds once out of port.
const params = pageParams();
const inPage = (import.meta.env.DEV || import.meta.env.THREEDOG_TEST) && !params.has('online') && !params.has('sea');

const engine = createEngine({
  audio: sound,
  bindings: { anchor: ['KeyE'], aim: ['Mouse0'], map: ['KeyM'], inventory: ['KeyI'], trade: ['KeyT'] },   // WASD / arrows move by default: W/S sails, A/D rudder, M chart, I ship window
  canvas: typeof document !== 'undefined' ? /** @type {HTMLCanvasElement} */ (document.getElementById('view')) : undefined,
  lights: false, ao: false, autoExposure: false, pixelSize: 2,   // pixel art: one art pixel = 2 screen pixels, no AO smear, fixed exposure
  ui: {
    loading: { title: 'TINY PIRATES' }, title: { title: 'TINY PIRATES', items: [startItem, 'settings'] },
    theme: { bg: '#0d2439', fg: '#fff3d4', muted: '#a6c8d6', accent: '#ffd178', good: '#70efd4',
      line: '#375369', loadingBg: '#08182b', radius: '0px', radiusSmall: '0px' },
  },
  saveKey: 'pirates-online',
});
engine.assets.manifest({ name: 'sea-sounds', sounds });
engine.use(calendar({ time: START, dayLength: DAY }), weather({
  auto: false, ...WEATHER,   // the server's sky (game/net.js)
  rain,
}), wind());
engine.use(world(), colliders(), swarm(), ambience(), content(), inventory({ maxWeight: HOLD_TONS, pauseGame: false }), settings({ freezeWorld: false, sections: [{ id: 'graphics', omit: ['antialias'] }, 'audio', 'controls', 'language'] }));
engine.use(lightPool({ point: 4, spot: 1, fade: 0, every: 0 }), createPicture());

Object.assign(globalThis, { engine });   // tests, shots and the console rely on it (before start, so the dev bridge can wait)
await engine.start();   // modules (picture, swarm) are ready from here
await engine.content.load(data);   // items (content/items.js)

createCoast(engine);
const sea = createSeaInEngine(engine);
const fx = createFx(engine, { lift: sea.whirl.lift });
const { ships, cannons, battle, loot } = sea;
engine.events.on('sea:clear', () => fx.clear());
const shipView = createShips(engine, { sea, fx });
createSound(engine, ships);
const local = inPage ? (await import('./game/local-sea.js')).createLocalSea(engine, { captains: Number(params.get('captains')) || 0, whirl: params.has('whirl') }) : null;
const net = createNet(engine, { sea, url: seaUrl(), lag: Number(params.get('lag')) || 0, as: params.get('as') ?? '',
  ...(local ? { open: local.open, clock: local.clock } : {}) });
sea.connect({ ops: ONLINE_OPS, request: net.request });
createCaptain(engine, { onSail: name => net.join(name) });
engine.events.on('session:end', () => net.leave());
const cannonView = createCannons(engine, { sea, fx });
const player = createPlayer(engine, { ships, cannons });
const lootView = createLoot(engine, { sea, fx });
createHold(engine, { ships });
const ports = createPorts(engine, { ships });
const whirlView = createWhirlpoolView(engine, { sea, fx });
const hud = createHud(engine, { ships, whirl: sea.whirl, player, loot: lootView, ports, net, ping: !local });
const chart = createMap(engine, { ships, whirl: sea.whirl });
const touch = createTouch(engine, { ships, player, chart });

// one fixed step, in order: the helm, the in-page sea if any (worker/room.js), then game/net.js moves the mirror (the own sloop predicted, the
// others from the server), then what the picture follows
engine.onFixed(dt => { player.fixed(); local?.fixed(dt); net.fixed(dt); shipView.fixed(dt); lootView.fixed(dt); cannonView.fixed(); });
engine.onFixed(whirlView.fixed);
engine.onFrame(() => {
  shipView.frame(); cannonView.frame(); lootView.frame(); whirlView.frame();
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
engine.events.on('player:respawn', focusPlayer);
engine.events.on('ship:spawn', ({ id }) => { if (id === ships.local) focusPlayer(); });   // the own sloop arrives with the welcome
// tests and tools: `server` is the in-page sea (its room and authoritative sim), null against a real server
Object.assign(globalThis, { ships, cannons, battle, player, chart, loot, ports, net, server: local, islands: ISLANDS });

// iOS Safari does not show the WebGPU canvas until something in its style changes after drawing has started: change it a few times once running.
const view = document.getElementById('view');
if (view && CSS.supports('-webkit-touch-callout', 'none')) {
  // hint-off(timers): wall-clock on purpose, the browser's compositor is what is waited for
  [100, 1000, 3000].forEach((ms, i) => setTimeout(() => { view.style.opacity = i % 2 ? '0.999' : '0.99'; }, ms));
}

/** The shared sea's WebSocket address: this site's /api/sea, or ?sea=wss://… */
function seaUrl() {
  if (params.get('sea')) return /** @type {string} */ (params.get('sea'));
  const page = new URL(engine.host.href());
  return `${page.protocol === 'https:' ? 'wss' : 'ws'}://${page.host}/api/sea`;
}
