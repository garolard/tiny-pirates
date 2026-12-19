// @ts-check
// The battle: who sails at the start, when it is won or lost, and starting again. The fleet is set up on a new game (and at boot, so the title
// screen shows ships); a loaded game gets its ships back from the 'ships' save part instead.

export const FLEET = [
  { id: 'player', kind: 'sloop', team: 'player', name: 'Your sloop', x: 0, z: 0, h: Math.PI, sail: 0.5 },
  { id: 'brig-1', kind: 'brig', team: 'enemy', name: 'Brig Santa Rosa', x: -42, z: -78, h: -1.87, sail: 0 },
  { id: 'brig-2', kind: 'brig', team: 'enemy', name: 'Brig San Telmo', x: 58, z: -66, h: 1.62, sail: 0 },
  { id: 'galleon', kind: 'galleon', team: 'enemy', name: 'Galleon Esperanza', x: 8, z: -128, h: 1.52, sail: 0 },
];

// Loops through the western, eastern and northern channels, in [x, z] metres.
export const PATROLS = new Map([
  ['brig-1', [[-145, -110], [-238, -105], [-215, 18], [-160, 36], [-68, 37], [-28, 8], [-32, -84]]],
  ['brig-2', [[220, -74], [285, -10], [285, 105], [160, 126], [73, 80], [64, -65]]],
  ['galleon', [[90, -124], [155, -215], [56, -300], [-80, -266], [-112, -113], [10, -105]]],
]);

/** @param {any} engine @param {{ ships: any, cannons: any, bots: any, fx: any }} deps */
export function createBattle(engine, { ships, cannons, bots, fx }) {
  const state = { over: /** @type {null | 'won' | 'lost'} */ (null), overAt: 0 };

  function setup() {
    ships.clear(); cannons.clear(); bots.clear(); fx.clear();
    for (const o of FLEET) ships.spawn({ ...o });
    state.over = null;
  }

  engine.ops.define('battle.restart', {
    desc: 'Start the battle again from the beginning',
    args: {},
    can: () => true,
    run: () => { engine.session.newGame(); return true; },
  });

  engine.events.on('session:end', () => { ships.clear(); cannons.clear(); bots.clear(); fx.clear(); state.over = null; });
  engine.events.on('session:start', ({ kind }) => { if (kind === 'new' || ships.list.length === 0) setup(); else state.over = null; });

  function fixed() {
    if (state.over || ships.list.length === 0) return;
    const player = ships.player, foes = ships.list.filter(s => s.team === 'enemy');
    if (player && !player.alive) { state.over = 'lost'; state.overAt = engine.time.now('real'); engine.events.emit('battle:lost', {}); }
    else if (foes.length && foes.every(s => !s.alive)) { state.over = 'won'; state.overAt = engine.time.now('real'); engine.events.emit('battle:won', {}); }
  }

  engine.describe.add('battle', () => ({
    over: state.over,
    ships: ships.list.map(s => ({ id: s.id, hp: Math.round(s.hp), alive: s.alive, x: Math.round(s.x), z: Math.round(s.z), speed: +s.speed.toFixed(1), anchored: s.anchored })),
  }));
  return { fixed, state, setup };
}
