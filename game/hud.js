// @ts-check
// The HUD: the player's hull bar, sails and speed, anchor, both broadsides' reload, enemy hull bars over their ships, arrows to enemies off screen,
// the controls line and the end-of-battle banner. Plain DOM under engine.ui.root (cleaned with the engine); it reads ship state and writes nothing to it.
import { THREE } from 'threedog';

import { KINDS } from './ships.js';
import '../picture/hud.css';

const icon = paths => `<svg aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">${paths}</svg>`;
const gun = icon('<path fill="#a5c5ce" d="M0 3h4v1h4v1h4v1h2v4H6V9H3V8H0z"/><path fill="#ffbe58" d="M0 3h2v5H0zm7 7h8v2H7zm1 2h4v3H8z"/>');

/** @param {any} engine @param {{ ships: any, battle: any, player: any }} deps */
export function createHud(engine, { ships, battle, player }) {
  const root = engine.ui.root;
  const hud = document.createElement('div'); hud.className = 'pz-hud';
  hud.innerHTML = `

    <div class="pz-panel pz-row pz-top">
      ${icon('<path fill="#fff3cd" d="M8 0h1v11H2V9h2V7h1V5h2V3h1zm2 3h1v2h1v2h1v2h1v2h-4z"/><path fill="#e24735" d="M9 0h5v2H9z"/><path fill="#fcbb59" d="M0 12h16v1h-2v2H3v-1H1v-1H0z"/><path fill="#60ded6" d="M2 15h12v1H2z"/>')}
      <div class="pz-hull"><div class="pz-row"><b>Sloop</b><span id="pz-hp"></span></div><div class="pz-bar" id="pz-hpbar"></div></div>
    </div>
    <div class="pz-panel pz-row pz-enemies">
      ${icon('<path fill="#fc6656" d="M2 1h2v1h10v1h-1v1h-2v2h2v1h1v1H4v7H2z"/><path fill="#ffdb88" d="M2 0h2v2H2zm0 2h1v13H2z"/>')}
      <b>Enemies</b><span id="pz-foes"></span>
    </div>
    <div class="pz-panel pz-bl">
      <div class="pz-row">${icon('<path fill="#ffe5ae" d="M7 1h2v12H0v-2h2V9h2V6h2V4h1zm3 3h1v2h1v2h1v2h1v3h-4zM1 14h14v1H1z"/>')}<span>Sails <span id="pz-sail"></span></span><strong id="pz-speed"></strong></div>
      <div class="pz-row" id="pz-anchor">${icon('<path fill="#ffce76" fill-rule="evenodd" d="M6 0h4v1h1v3h-1v1H9v1h4v2H9v5h2v-1h2V9h3v3h-1v1h-2v1h-2v1H9v1H7v-1H5v-1H3v-1H1v-1H0V9h3v3h2v1h2V8H3V6h4V5H6V4H5V1h1zm1 2v1h2V2z"/>')}<span>Anchor</span><strong id="pz-anchor-t"></strong></div>
    </div>
    <div class="pz-panel pz-br">
      <div class="pz-row">${gun}<span>Port</span><div class="pz-reload" id="pz-r1"><i></i></div></div>
      <div class="pz-row">${gun}<span>Starboard</span><div class="pz-reload" id="pz-r-1"><i></i></div></div>
    </div>
    <div class="pz-help" id="pz-help"><span id="pz-keys"><kbd data-keys="moveForward moveBack"></kbd> Sails
      <kbd data-keys="moveLeft moveRight"></kbd> Turn <kbd data-keys="anchor"></kbd> Anchor
      <span><kbd data-keys="aim"></kbd> Hold to aim · Release to fire</span></span><span id="pz-aim"></span></div>
    <div class="pz-msg" id="pz-msg"></div>
    <div class="pz-panel pz-banner" id="pz-banner" role="dialog" aria-labelledby="pz-banner-t" style="display:none"><h1 id="pz-banner-t"></h1><div id="pz-banner-s"></div><button id="pz-again">Sail again</button></div>`;
  root.append(hud);
  const $ = id => /** @type {HTMLElement} */ (hud.querySelector('#' + id));
  const keys = hud.querySelectorAll('kbd');
  const SEGS = 15;
  $('pz-hpbar').innerHTML = '<i class="pz-seg"></i>'.repeat(SEGS);
  $('pz-again').addEventListener('click', () => engine.ops.run('battle.restart', {}, { source: 'player' }), { signal: engine.signal });

  /** @type {Map<string, { el: HTMLElement, bar: HTMLElement, arrow: HTMLElement }>} */
  const foes = new Map();
  const v = new THREE.Vector3();
  let last = '';

  function foeEl(sh) {
    let f = foes.get(sh.id);
    if (!f) {
      const el = document.createElement('div'); el.className = 'pz-foe';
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
    hud.style.display = engine.input.enabled || battle.state.over ? '' : 'none';
    if (hud.style.display === 'none') return;
    if (sh) {
      $('pz-hp').textContent = `${Math.ceil(sh.hp)} / ${sh.maxHp}`;
      fill($('pz-hpbar'), sh.hp / sh.maxHp);
      $('pz-sail').textContent = sh.anchored ? 'furled' : Math.round(sh.sail * 100) + '%';
      $('pz-speed').textContent = `${(Math.abs(sh.speed) * 1.94).toFixed(1)} kn`;
      $('pz-anchor').classList.toggle('on', sh.anchored);
      $('pz-anchor-t').textContent = sh.anchored ? 'Down' : 'Up';
      for (const side of ['1', '-1']) {
        const r = $('pz-r' + side), k = sh.reload[side], max = KINDS[sh.kind].reload;
        /** @type {HTMLElement} */ (r.firstElementChild).style.width = `${(1 - k / max) * 100}%`;
        r.classList.toggle('ready', k <= 0);
      }
    }
    const alive = ships.list.filter(s => s.team === 'enemy' && s.alive).length;
    $('pz-foes').textContent = `${alive} / ${ships.list.filter(s => s.team === 'enemy').length}`;

    // enemy bars over the ships, arrows at the edge for ships off screen
    const cam = engine.cameras.output?.() ?? engine.camera, W = root.clientWidth, H = root.clientHeight;
    for (const s of ships.list) {
      if (s.team !== 'enemy') continue;
      const f = foeEl(s);
      const show = s.alive || s.sinkT < 2;
      v.set(s.x, s.heave, s.z).project(cam);
      const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
      const on = sx > 0 && sx < W && sy > 0 && sy < H;
      f.el.style.display = show && on ? '' : 'none';
      if (show && on) {
        const mastZ = s.z - Math.abs(Math.cos(s.h)) * s.length * 0.25;
        v.set(s.x, s.heave + s.model.height, mastZ).project(cam);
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

    $('pz-keys').hidden = !!player.aim.label;
    for (const key of keys) {
      const label = key.dataset.keys.split(' ').map(action => engine.input.label(action).split('/')[0] || '–').join('/');
      if (key.textContent !== label) key.textContent = label;
    }
    $('pz-aim').textContent = player.aim.label;
    $('pz-aim').style.color = player.aim.color;

    // a refused shot says why, briefly
    const msg = engine.time.now('real') - player.aim.refusedAt < 1.2 ? ({ reloading: 'Reloading!' }[player.aim.lastRefusal] ?? '') : '';
    $('pz-msg').textContent = msg; $('pz-msg').style.display = msg ? '' : 'none';

    const over = battle.state.over;
    const key = String(over);
    if (key !== last) {
      last = key;
      hud.classList.toggle('finished', !!over);
      $('pz-banner').classList.toggle('lost', over === 'lost');
      $('pz-banner').style.display = over ? '' : 'none';
      $('pz-banner-t').textContent = over === 'won' ? 'VICTORY!' : over === 'lost' ? 'SUNK!' : '';
      $('pz-banner-s').textContent = over === 'won' ? 'The enemy squadron rests on the sea floor.' : over === 'lost' ? 'Your sloop went down with all hands.' : '';
      if (over) $('pz-again').focus();
    }
  }

  return { frame };
}
