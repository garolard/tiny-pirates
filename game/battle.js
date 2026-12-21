// @ts-check
// The battle: who sails at the start, how the enemy fleet is kept up, and where a sunk sloop comes back. There is no victory and no defeat: the sea never
// runs out of enemies, and a sunk sloop wakes moored in a random safe port with half a hull, an empty hold and no gold. A new game moors the sloop in a random safe port and puts FLEET_SIZE enemies on patrol loops far from it (also at boot,
// so the title screen shows ships); a sunk enemy is replaced a while later. A loaded game gets its ships back from the 'ships' save part instead.
import { PORTS, safeWaters } from './ports.js';
import { KINDS } from './ships.js';

/** Enemy ships afloat at most (and at the start of a game) */
export const FLEET_SIZE = 5;
/** Seconds between a fleet short of ships and the next one putting to sea */
export const RESPAWN = 30;
/** A new enemy starts at least this far from the sloop (off screen, well past its lookouts) and this far from other hulls, meters */
const CLEAR_OF_PLAYER = 150, CLEAR_OF_SHIPS = 40;

/** Patrol loops through the channels all round the archipelago, in [x, z] metres */
export const ROUTES = [
  [[-145, -110], [-238, -105], [-215, 18], [-160, 36], [-68, 37], [-28, 8], [-32, -84]],
  [[220, -74], [285, -10], [285, 105], [160, 126], [73, 80], [64, -65]],
  [[90, -124], [155, -215], [56, -300], [-80, -266], [-112, -113], [10, -105]],
  [[75, 270], [38, 335], [-37, 335], [-75, 270], [-38, 205], [38, 205]],
  [[-149, 196], [-182, 265], [-257, 265], [-295, 200], [-258, 135], [-177, 142]],
  [[-165, -230], [-207, -186], [-277, -165], [-315, -230], [-278, -295], [-202, -295]],
  [[314, 233], [283, 295], [193, 298], [161, 230], [192, 165], [277, 165]],
  [[305, -230], [268, -165], [193, -165], [155, -230], [192, -295], [268, -295]],
];

const NAMES = ['Santa Rosa', 'San Telmo', 'Esperanza', 'Candelaria', 'La Paloma', 'San Bruno', 'Trinidad', 'Santa Ines', 'El Halcon', 'Soledad', 'La Sirena', 'San Lucas'];

/** @param {any} engine @param {{ ships: any, cannons: any, bots: any, fx: any }} deps */
export function createBattle(engine, { ships, cannons, bots, fx }) {
  const state = { wait: RESPAWN, spawned: 0 };

  /** The sloop, anchored inside a random port's buoys with its bow to open water */
  function moorPlayer(hp = KINDS.sloop.hp) {
    const p = engine.random.pick(PORTS);
    const h = Math.atan2(p.anchor.x - p.shore.x, p.anchor.z - p.shore.z);
    ships.spawn({ id: 'player', kind: 'sloop', team: 'player', name: 'Your sloop', x: p.anchor.x, z: p.anchor.z, h, sail: 0, anchored: true, hp });
  }

  /** A free waypoint to put to sea from: far from the sloop and other hulls, outside safe waters, on a loop nobody else sails if possible */
  function berth() {
    const player = ships.player;
    const busy = new Set(ships.list.filter(s => s.team === 'enemy' && s.alive).map(s => s.route));
    const all = ROUTES.flatMap((points, route) => points.map(([x, z], leg) => ({ route, leg, x, z })));
    const clear = all.filter(p => (!player || Math.hypot(p.x - player.x, p.z - player.z) >= CLEAR_OF_PLAYER) && !safeWaters(p.x, p.z)
      && ships.list.every(s => s.team === 'player' || Math.hypot(p.x - s.x, p.z - s.z) >= CLEAR_OF_SHIPS));
    const lone = clear.filter(p => !busy.has(p.route));
    return clear.length ? engine.random.pick(lone.length ? lone : clear) : null;
  }

  /** Put one more enemy to sea: brigs, with one galleon in the fleet; false when no water is clear */
  function reinforce() {
    const at = berth();
    if (!at) return false;
    const galleon = !ships.list.some(s => s.kind === 'galleon' && s.alive);
    const kind = galleon ? 'galleon' : 'brig';
    let n = 1;
    const idOf = () => n === 1 && galleon ? 'galleon' : `${kind}-${n}`;
    while (ships.get(idOf())) n++;
    const points = ROUTES[at.route], leg = (at.leg + 1) % points.length;
    const name = NAMES[state.spawned++ % NAMES.length];
    ships.spawn({ id: idOf(), kind, team: 'enemy', name: `${galleon ? 'Galleon' : 'Brig'} ${name}`, x: at.x, z: at.z,
      h: Math.atan2(points[leg][0] - at.x, points[leg][1] - at.z), sail: 0, route: at.route, leg });
    return true;
  }

  function setup() {
    ships.clear(); cannons.clear(); bots.clear(); fx.clear();
    Object.assign(state, { wait: RESPAWN, spawned: 0 });
    moorPlayer();
    for (let i = 0; i < FLEET_SIZE; i++) reinforce();
  }

  engine.events.on('session:end', () => { ships.clear(); cannons.clear(); bots.clear(); fx.clear(); });
  engine.events.on('session:start', ({ kind }) => { if (kind === 'new' || ships.list.length === 0) setup(); else Object.assign(state, { wait: RESPAWN, spawned: ships.list.length - 1 }); });

  /** @param {number} dt */
  function fixed(dt) {
    if (ships.list.length === 0) return;
    // the sinking time lives on the ship, so a game saved mid-sinking (or after it) still respawns when loaded
    const player = ships.player;
    if (player && !player.alive && player.sinkT >= ships.SINK_SECONDS) {
      ships.remove(player.id);
      moorPlayer(KINDS.sloop.hp / 2);
      const bag = engine.inventory.of();   // gold and cargo went down with the sloop
      for (const { key, count } of bag.list()) bag.change(key, -count, { silent: true });
      engine.events.emit('player:respawn', {});
    }
    // wrecks leave the sea once they are under; a fleet short of ships gets one more after a while
    for (const sh of [...ships.list]) if (sh.team === 'enemy' && !sh.alive && sh.sinkT >= ships.SINK_SECONDS) ships.remove(sh.id);
    if (ships.list.filter(s => s.team === 'enemy' && s.alive).length >= FLEET_SIZE) { state.wait = RESPAWN; return; }
    state.wait -= dt;
    if (state.wait <= 0 && reinforce()) state.wait = RESPAWN;
  }

  engine.describe.add('battle', () => ({
    ships: ships.list.map(s => ({ id: s.id, hp: Math.round(s.hp), alive: s.alive, x: Math.round(s.x), z: Math.round(s.z), speed: +s.speed.toFixed(1), anchored: s.anchored })),
  }));
  return { fixed, state, setup };
}
