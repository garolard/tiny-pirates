// @ts-check
// The HUD: the player's hull bar, gold and hold tons, sails and speed, anchor, wind (direction and how it meets the bow), both broadsides' reload, enemy hull bars over their ships, arrows to enemies off screen,
// the aim readout and the sunk notice (the key reference is the 'How to play' tab of the Esc menu). Plain DOM under engine.ui.root (cleaned with the engine); it reads ship state and writes nothing to it.
import { THREE } from 'threedog';

import { CLASSES, levelOf } from '../sim/hulls.js';
import { reloadOf } from '../sim/ships.js';
import { WHIRL } from '../sim/whirlpool.js';
import { seaClock } from './clock.js';
import '../picture/hud.css';

const icon = paths => `<svg aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">${paths}</svg>`;
const gun = icon('<path fill="#a5c5ce" d="M0 3h4v1h4v1h4v1h2v4H6V9H3V8H0z"/><path fill="#ffbe58" d="M0 3h2v5H0zm7 7h8v2H7zm1 2h4v3H8z"/>');

const sun = icon('<path fill="#ffc650" d="M7 0h2v3H7zm0 13h2v3H7zM0 7h3v2H0zm13 0h3v2h-3zM2 2h2v2H2zm10 0h2v2h-2zM2 12h2v2H2zm10 0h2v2h-2zM6 4h4v1h1v1h1v4h-1v1h-1v1H6v-1H5v-1H4V6h1V5h1z"/><path fill="#fff5aa" d="M6 6h4v4H6z"/>');
const moon = icon('<path fill="#d2edff" d="M5 1h4v1H7v2H6v4h1v1h1v1h2v1h3v-1h2v2h-2v2h-2v1H5v-1H3v-2H1V5h1V3h2V2h1z"/><path fill="#ffd46a" d="M12 2h1v2h2v1h-2v2h-1V5h-2V4h2z"/>');
const cloud = '<path fill="#98bccd" d="M2 6h2V4h2V2h5v2h2v2h2v1h1v3H0V8h1V7h1z"/><path fill="#e1efff" d="M2 6h2V4h2V2h5v2h2v2h-3V5H6v2H2z"/>';
const skies = {
  cloudy: icon(cloud),
  fog: icon(cloud + '<path fill="#c4e7e5" d="M2 11h11v1H2zm3 3h10v1H5z"/>'),
  rain: icon(cloud + '<path fill="#64d8ff" d="M3 11h2v3H3zm5 2h2v3H8zm4-2h2v3h-2z"/>'),
  storm: icon(cloud + '<path fill="#ffe366" d="M7 7h5l-3 4h3l-6 5 1-4H4z"/>'),
};

/** @param {any} engine @param {{ ships: any, whirl: any, player: any, loot: any, ports: any, net?: any, ping?: boolean }} deps  ping: show the round trip (not for an in-page sea) */
export function createHud(engine, { ships, whirl, player, loot, ports, net = null, ping: showPing = true }) {
  const root = engine.ui.root;
  const hud = document.createElement('div'); hud.className = 'pz-hud';
  hud.innerHTML = `

    <div class="pz-panel pz-row pz-top">
      ${icon('<path fill="#fff3cd" d="M8 0h1v11H2V9h2V7h1V5h2V3h1zm2 3h1v2h1v2h1v2h1v2h-4z"/><path fill="#e24735" d="M9 0h5v2H9z"/><path fill="#fcbb59" d="M0 12h16v1h-2v2H3v-1H1v-1H0z"/><path fill="#60ded6" d="M2 15h12v1H2z"/>')}
      <div class="pz-hull"><div class="pz-row"><b id="pz-class">Sloop</b><span id="pz-hp"></span></div><div class="pz-bar" id="pz-hpbar"></div>
        <div class="pz-row pz-purse"><span id="pz-gold"></span><span id="pz-tons"></span></div></div>
    </div>
    <div class="pz-panel pz-row pz-sky">
      <span id="pz-sky-icon"></span><span id="pz-clock"></span><b id="pz-weather"></b><span id="pz-ping" title="Round trip to the sea"></span>
    </div>
    <div class="pz-panel pz-row pz-enemies">
      ${icon('<path fill="#fc6656" d="M2 1h2v1h10v1h-1v1h-2v2h2v1h1v1H4v7H2z"/><path fill="#ffdb88" d="M2 0h2v2H2zm0 2h1v13H2z"/>')}
      <b>Enemies</b><span id="pz-foes"></span>
    </div>
    <div class="pz-panel pz-bl">
      <div class="pz-row">${icon('<path fill="#ffe5ae" d="M7 1h2v12H0v-2h2V9h2V6h2V4h1zm3 3h1v2h1v2h1v2h1v3h-4zM1 14h14v1H1z"/>')}<span>Sails <span id="pz-sail"></span></span><strong id="pz-speed"></strong></div>
      <div class="pz-row" id="pz-anchor">${icon('<path fill="#ffce76" fill-rule="evenodd" d="M6 0h4v1h1v3h-1v1H9v1h4v2H9v5h2v-1h2V9h3v3h-1v1h-2v1h-2v1H9v1H7v-1H5v-1H3v-1H1v-1H0V9h3v3h2v1h2V8H3V6h4V5H6V4H5V1h1zm1 2v1h2V2z"/>')}<span>Anchor</span><strong id="pz-anchor-t"></strong></div>
      <div class="pz-row" id="pz-wind"><span id="pz-wind-arrow">${icon('<path fill="#f2fbff" d="M7 1h2v1h1v1h1v1h1v1h1v2H9v8H7V7H3V5h1V4h1V3h1V2h1z"/>')}</span><span>Wind</span><strong id="pz-wind-t"></strong></div>
    </div>
    <div class="pz-panel pz-br">
      <div class="pz-row">${gun}<span>Port</span><div class="pz-reload" id="pz-r1"><i></i></div></div>
      <div class="pz-row">${gun}<span>Starboard</span><div class="pz-reload" id="pz-r-1"><i></i></div></div>
    </div>
    <div class="pz-help" id="pz-help"><span id="pz-aim"></span></div>
    <div class="pz-panel pz-port" id="pz-port" style="display:none"></div>
    <div class="pz-msg" id="pz-msg"><span id="pz-msg-t"></span><button type="button" id="pz-retry" style="display:none">Try again</button></div>
    <div class="pz-panel pz-banner" id="pz-banner" role="status" style="display:none"><h1>SUNK!</h1><div>You will wake in a safe harbor.</div></div>`;
  root.append(hud);
  const $ = id => /** @type {HTMLElement} */ (hud.querySelector('#' + id));
  const SEGS = 15;
  $('pz-hpbar').innerHTML = '<i class="pz-seg"></i>'.repeat(SEGS);
  $('pz-retry').addEventListener('click', () => net?.retry(), { signal: engine.signal });
  $('pz-port').addEventListener('click', ev => {
    if (/** @type {HTMLElement} */ (ev.target).closest('button') && engine.input.enabled) ports.trade();
  }, { signal: engine.signal });

  /** @type {Map<string, { el: HTMLElement, bar: HTMLElement, arrow: HTMLElement }>} */
  const foes = new Map();
  const v = new THREE.Vector3();
  let lastSunk = false, lastSky = '', lastPort = '', weather = engine.weather.name;
  engine.events.on('state:replaced', () => { weather = engine.weather.name; });
  const difference = type => {
    const { current, types } = engine.weather, preset = types[type];
    return Math.abs(current.cloud - preset.cloud) + Math.abs(current.fog - preset.fog) + Math.abs(current.rain - preset.rain);
  };

  function foeEl(sh) {
    let f = foes.get(sh.id);
    if (!f) {
      const el = document.createElement('div'); el.className = sh.team === 'enemy' ? 'pz-foe' : 'pz-foe pz-rival';
      el.innerHTML = `<span></span><div class="pz-bar">${'<i class="pz-seg"></i>'.repeat(10)}</div>`;
      el.querySelector('span').textContent = sh.name;
      const arrow = document.createElement('div'); arrow.className = 'pz-arrow';
      arrow.innerHTML = '<i></i><span></span>';
      hud.append(el, arrow);
      f = { el, bar: /** @type {HTMLElement} */ (el.querySelector('.pz-bar')), arrow };
      foes.set(sh.id, f);
    }
    return f;
  }
  const fill = (bar, frac) => { const n = bar.children.length, on = Math.ceil(frac * n); [...bar.children].forEach((c, i) => c.classList.toggle('off', i >= on)); };

  function frame() {
    const sh = ships.player;
    hud.style.display = engine.input.enabled ? '' : 'none';
    if (hud.style.display === 'none') return;
    // Switch once at the midpoint. A clearing storm can pass through several other presets' thresholds.
    const next = engine.weather.name;
    if (weather !== next && difference(next) <= difference(weather)) weather = next;
    const sky = skies[weather] ?? (engine.calendar.isDay ? sun : moon);
    if (lastSky !== sky) { $('pz-sky-icon').innerHTML = sky; lastSky = sky; }
    $('pz-weather').textContent = engine.weather.label(weather);
    $('pz-clock').textContent = engine.calendar.clock;
    // the round trip to the shared sea, once aboard and measured
    const ping = showPing && net?.state.status === 'open' && net.state.snaps > 15 ? `${Math.round(net.state.rtt)} ms` : '';
    if ($('pz-ping').textContent !== ping) { $('pz-ping').textContent = ping; $('pz-ping').classList.toggle('slow', net?.state.rtt > 250); }
    if (sh) {
      $('pz-class').textContent = CLASSES[levelOf(sh.kind)].name;
      $('pz-hp').textContent = `${Math.ceil(sh.hp)} / ${sh.maxHp}`;
      fill($('pz-hpbar'), sh.hp / sh.maxHp);
      $('pz-sail').textContent = sh.anchored ? 'furled' : Math.round(sh.sail * 100) + '%';
      $('pz-speed').textContent = `${(Math.abs(sh.speed) * 1.94).toFixed(1)} kn`;
      // The arrow points where the wind blows on screen (camera yaw 0: world -z is up); the word says how it meets the bow.
      const wind = engine.wind, trim = wind.sailing(sh.h) - 1;
      $('pz-wind-arrow').style.transform = `rotate(${(Math.PI - wind.dir).toFixed(3)}rad)`;
      $('pz-wind-t').textContent = trim > 0.06 ? `fair +${Math.round(trim * 100)}%` : trim < -0.06 ? `head ${Math.round(trim * 100)}%` : 'abeam';
      $('pz-anchor').classList.toggle('on', sh.anchored);
      $('pz-anchor-t').textContent = sh.anchored ? 'Down' : 'Up';
      for (const side of ['1', '-1']) {
        const r = $('pz-r' + side), k = sh.reload[side], max = reloadOf(sh);
        /** @type {HTMLElement} */ (r.firstElementChild).style.width = `${Math.max(0, 1 - k / max) * 100}%`;
        r.classList.toggle('ready', k <= 0);
      }
    }
    const alive = ships.list.filter(s => s.team === 'enemy' && s.alive).length;
    $('pz-foes').textContent = `${alive}`;

    // enemy bars over the ships, arrows at the edge for ships off screen
    const cam = engine.cameras.output?.() ?? engine.camera, W = root.clientWidth, H = root.clientHeight;
    for (const s of ships.list) {
      if (s.team !== 'enemy' && s.captain === ships.local) continue;   // enemies and, online, the other captains
      const f = foeEl(s);
      const show = s.alive || s.sinkT < 2;
      v.set(s.x, s.heave, s.z).project(cam);
      const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
      const on = sx > 0 && sx < W && sy > 0 && sy < H;
      f.el.style.display = show && on ? '' : 'none';
      f.el.classList.toggle('shielded', s.shield > 0);
      f.el.classList.toggle('hens', s.alive && s.hens > 0);
      f.el.classList.toggle('fire', s.alive && s.fires.length > 0);
      if (show && on) {
        const mastZ = s.z - Math.abs(Math.cos(s.h)) * s.length * 0.25;
        v.set(s.x, s.heave + s.height, mastZ).project(cam);
        f.el.style.left = `${Math.round(Math.max(66, Math.min(W - 66, sx)))}px`;
        f.el.style.top = `${Math.max(32, Math.round((1 - v.y) * H / 2) - 7)}px`;
        fill(f.bar, s.hp / s.maxHp);
      }
      f.arrow.style.display = s.alive && !on ? '' : 'none';
      if (s.alive && !on && sh) {
        const cx = W / 2, cy = H / 2, dx = sx - cx, dy = sy - cy;
        const k = Math.min(Math.max(1, cx - 40) / Math.abs(dx || 1e-3), Math.max(1, cy - 105) / Math.abs(dy || 1e-3));
        f.arrow.style.left = `${Math.round(cx + dx * k)}px`;
        f.arrow.style.top = `${Math.round(cy + dy * k)}px`;
        f.arrow.style.setProperty('--bearing', `${Math.atan2(dy, dx) + Math.PI / 2}rad`);
        f.arrow.lastElementChild.textContent = Math.round(Math.hypot(s.x - sh.x, s.z - sh.z)) + ' m';
      }
    }
    for (const [id, f] of foes) if (!ships.get(id)) { f.el.remove(); f.arrow.remove(); foes.delete(id); }

    $('pz-aim').textContent = player.aim.label;
    $('pz-aim').style.color = player.aim.color;

    const bag = engine.inventory.of();
    $('pz-gold').textContent = `${bag.count('gold')} gold`;
    $('pz-tons').textContent = `Hold ${bag.weight}/${bag.maxWeight}`;
    $('pz-tons').classList.toggle('full', bag.weight >= bag.maxWeight);

    // In a safe port's waters: how to moor, or how to trade once moored
    const near = ports.near, moored = ports.moored();
    // Touch has no keys to name: a Trade button instead (the anchor has its own on the right edge).
    const touch = engine.input.touch, cap = action => touch ? '' : `<kbd>${label(action)}</kbd> `;
    const portText = !near ? ''
      : !moored ? `<b>${near.name}</b><span>Safe waters · ${cap('anchor')}drop anchor inside the buoys to trade</span>`
      : `<b>${moored.name}</b>` + (touch ? '<button type="button">Trade</button>' : `<span>Moored · ${cap('trade')}trade · ${cap('anchor')}weigh anchor</span>`);
    if (portText !== lastPort) { $('pz-port').innerHTML = portText; $('pz-port').style.display = portText ? '' : 'none'; lastPort = portText; }

    // a refused shot or a full hold says why, briefly
    const now = engine.time.now('real');
    const msg = now - player.aim.refusedAt < 1.2 ? ({ reloading: 'Reloading!', safeWaters: 'No firing in safe waters' }[player.aim.lastRefusal] ?? '') : now - loot.state.fullAt < 1.5 ? 'The hold is full!' : '';
    // online: a sink in the feed or the server's refusal, the spawn shield's countdown, connecting / reconnecting / why the sea turned us away
    const flash = net && now - net.state.flash.at < 3 ? net.state.flash.text : '';
    const shield = sh?.alive && sh.shield > 0 ? `Spawn shield · ${Math.ceil(sh.shield)} s` : '';
    const hens = sh?.alive && sh.hens > 0 ? 'Hens on deck! Slow to reload and sail' : '';
    const fire = sh?.alive && sh.fires.length ? 'On fire! Safe waters put it out' : '';
    const eddy = sh?.alive && whirl.current && Math.hypot(sh.x - whirl.current.x, sh.z - whirl.current.z) < WHIRL.RADIUS * 2
      ? (whirl.grip(sh, seaClock.now(engine)) ? 'Caught in a whirlpool!' : 'A whirlpool opens nearby!') : '';
    const line = msg || flash || (net?.state.notice ?? '') || eddy || fire || hens || shield;
    $('pz-msg-t').textContent = line; $('pz-msg').style.display = line ? '' : 'none';
    // turned away: the sea was full (or calm for the day), or this captain sails in another tab (this one can take the helm back)
    const again = net?.state.status === 'refused' && ['full', 'calm', 'replaced'].includes(net.state.code);
    $('pz-retry').style.display = again ? '' : 'none';
    $('pz-retry').textContent = net?.state.code === 'replaced' ? 'Sail here' : 'Try again';

    const sunk = !!sh && !sh.alive;
    if (sunk !== lastSunk) {
      lastSunk = sunk;
      hud.classList.toggle('sunk', sunk);
      $('pz-banner').style.display = sunk ? '' : 'none';
    }
  }

  // the key reference lives in the Esc menu (a tab of its own, read live so rebinding shows)
  const label = actions => actions.split(' ').map(a => engine.input.label(a).split('/')[0] || '–').join('/');
  const hint = (actions, text) => `<div class="pz-hint"><kbd>${label(actions)}</kbd><span>${text}</span></div>`;
  engine.settings.defineSection('controls-help', {
    title: 'How to play', order: 0,
    render: () => `<div class="pz-keys">${hint('moveForward moveBack', 'Sails')}${hint('moveLeft moveRight', 'Turn')}${hint('anchor', 'Anchor')}${hint('map', 'Chart')}${hint('inventory', 'Ship and hold')}${hint('trade', 'Trade (moored in a safe port)')}${hint('aim', 'Hold to aim · Release to fire')}</div>`,
  });

  return { frame };
}
