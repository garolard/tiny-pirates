// @ts-check
// The battle: who sails at the start, how the enemy fleet is kept up, and where a sunk captain comes back. There is no victory and no defeat:
// the sea never runs out of enemies, and a sunk captain wakes moored in a random safe port with half a hull, an empty hold, no gold
// and iron cannons, in a sloop again (what the ports sold it went down with the ship).
// A new sea puts `fleet` enemies on patrol loops far from every captain; a sunk enemy is replaced a while later.
import { PORTS, safeWaters } from './ports.js';
import { KINDS, SINK_SECONDS, SHIELD } from './ships.js';
import { ROUTES } from './routes.js';
import { beach } from './coast.js';
import { hull } from './hulls.js';

export { ROUTES };
/** Enemy ships afloat at most without a fleet rule (Node tests; the shared sea scales it: worker/room.js fleetFor) */
export const FLEET_SIZE = 5;
/** Seconds between a fleet short of ships and the next one putting to sea */
export const RESPAWN = 30;
/** A new enemy starts at least this far from every captain (off screen, well past its lookouts) and this far from other hulls, meters */
const CLEAR_OF_CAPTAINS = 150, CLEAR_OF_SHIPS = 40, BERTH_ROOM = 10;
/** A captain this close to a port's anchorage counts as near it when a sloop is moored: a captain's view online (worker/room.js VIEW), meters */
const NEARBY = 160;

const NAMES = ['Santa Rosa', 'San Telmo', 'Esperanza', 'Candelaria', 'La Paloma', 'San Bruno', 'Trinidad', 'Santa Ines', 'El Halcon', 'Soledad', 'La Sirena', 'San Lucas'];

/**
 * @param {import('./index.js').Env} env
 * @param {{ ships: ReturnType<typeof import('./ships.js').createShips>, cannons: any, bots: any, fleet?: () => number, pvp?: boolean }} deps  pvp: captains moor under a spawn shield
 */
export function createBattle(env, { ships, cannons, bots, fleet = () => FLEET_SIZE, pvp = false }) {
  const state = { wait: RESPAWN, spawned: 0 };

  /**
   * A captain's ship (a sloop unless `kind` says more), anchored inside a port's buoys with its bow to open water. Its id is the captain's id. PvP: nobody should wake in
   * sight of a rival, so the port is a random one with no other captain within NEARBY; failing that, the one with the fewest, and of those the
   * one whose nearest captain is farthest. A port with no free berth is passed over while another has one.
   * @param {string} captain @param {string} name
   * @param {{ hp?: number, weapon?: string, kind?: 'sloop' | 'brigantine' | 'flagship' }} [o]
   */
  function moor(captain, name, { kind = 'sloop', hp = KINDS[kind].hp, weapon = 'cannon' } = {}) {
    const others = ships.list.filter(s => s.captain && s.captain !== captain && s.alive);
    const rated = PORTS.map(p => {
      const d = others.map(s => Math.hypot(s.x - p.anchor.x, s.z - p.anchor.z));
      const near = d.filter(x => x < NEARBY).length;
      return { p, near, reach: Math.min(Infinity, ...d), key: near ? `${near}:${Math.min(...d)}` : '0' };
    }).sort((a, b) => a.near - b.near || b.reach - a.reach);
    // ports that rate the same are one tier, and chance picks a berth among them all, so nobody can tell where the next captain wakes;
    // the best tier with a free berth, else any berth of the best tier (hulls then push apart)
    const tiers = [...new Set(rated.map(r => r.key))].map(key => rated.filter(r => r.key === key).map(r => r.p));
    const b = env.random.pick(tiers.map(ports => room(berths(ports, kind))).find(list => list.length) ?? berths(tiers[0], kind));
    return ships.spawn({ id: captain, captain, kind, team: 'player', name, x: b.x, z: b.z, h: b.h, sail: 0, anchored: true, hp, weapon, shield: pvp ? SHIELD : 0 });
  }

  /** Berths of these ports: each anchorage and a ring BERTH_ROOM around it (inside MOOR), pushed off the land @param {typeof PORTS} ports @param {keyof typeof KINDS} kind */
  function berths(ports, kind) {
    const size = hull(kind);
    return ports.flatMap(p => {
      const h = Math.atan2(p.anchor.x - p.shore.x, p.anchor.z - p.shore.z);
      return [-1, 0, 1, 2, 3, 4, 5].map(k => {
        const a = k * Math.PI / 3, r = k < 0 ? 0 : BERTH_ROOM;
        const b = { x: p.anchor.x + Math.sin(a) * r, z: p.anchor.z + Math.cos(a) * r, h, length: size.length, beam: size.beam };
        beach(b);
        return b;
      });
    });
  }

  /** Berths with no hull in them (0.9: ring berths are exactly BERTH_ROOM apart) @param {ReturnType<typeof berths>} list */
  const room = list => list.filter(b => ships.list.every(s => !s.alive || Math.hypot(b.x - s.x, b.z - s.z) > BERTH_ROOM * 0.9));

  /** A free waypoint to put to sea from: far from captains and other hulls, outside safe waters, on a loop nobody else sails if possible */
  function berth() {
    const captains = ships.list.filter(s => s.captain);
    const busy = new Set(ships.list.filter(s => s.team === 'enemy' && s.alive).map(s => s.route));
    const all = ROUTES.flatMap((points, route) => points.map(([x, z], leg) => ({ route, leg, x, z })));
    const clear = all.filter(p => captains.every(c => Math.hypot(p.x - c.x, p.z - c.z) >= CLEAR_OF_CAPTAINS) && !safeWaters(p.x, p.z)
      && ships.list.every(s => s.captain || Math.hypot(p.x - s.x, p.z - s.z) >= CLEAR_OF_SHIPS));
    const lone = clear.filter(p => !busy.has(p.route));
    return clear.length ? env.random.pick(lone.length ? lone : clear) : null;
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

  /** Empty the sea of ships, balls and orders */
  function clear() {
    ships.clear(); cannons.clear(); bots.clear();
    env.events.emit('sea:clear', {});
  }

  /** A whole sea for one captain 'player' (Node tests): the sloop moored at a random port, the fleet on patrol @param {string} [name] */
  function setup(name = 'Your sloop') {
    clear();
    Object.assign(state, { wait: RESPAWN, spawned: 0 });
    moor('player', name);
    for (let i = 0; i < fleet(); i++) reinforce();
  }

  /** @param {number} dt */
  function fixed(dt) {
    if (ships.list.length === 0) return;
    // the sinking time lives on the ship, so a sea saved mid-sinking (or after it) still respawns when loaded
    for (const sh of [...ships.list]) {
      if (!sh.captain || sh.alive || sh.sinkT < SINK_SECONDS) continue;
      ships.remove(sh.id);
      moor(sh.captain, sh.name, { hp: KINDS.sloop.hp / 2 });
      const bag = env.bag(sh.captain);   // gold and cargo went down with the sloop
      for (const { key, count } of bag.list()) bag.change(key, -count, { silent: true });
      env.events.emit('player:respawn', { id: sh.captain });
    }
    // wrecks leave the sea once they are under; a fleet short of ships gets one more after a while
    for (const sh of [...ships.list]) if (sh.team === 'enemy' && !sh.alive && sh.sinkT >= SINK_SECONDS) ships.remove(sh.id);
    if (ships.list.filter(s => s.team === 'enemy' && s.alive).length >= fleet()) { state.wait = RESPAWN; return; }
    state.wait -= dt;
    if (state.wait <= 0 && reinforce()) state.wait = RESPAWN;
  }

  return { fixed, state, setup, clear, moor, reinforce };
}
