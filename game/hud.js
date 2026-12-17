// @ts-check
// The HUD: the player's hull bar, sails and speed, anchor, both broadsides' reload, enemy hull bars over their ships, arrows to enemies off screen,
// the controls line and the end-of-battle banner. Plain DOM under engine.ui.root (cleaned with the engine); it reads ship state and writes nothing to it.
import { THREE } from 'threedog';

const CSS = `
.pz-hud { position:absolute; inset:0; pointer-events:none; font: bold 13px/1.2 "Courier New", ui-monospace, monospace; color:#fff7e0;
  text-shadow: 2px 2px 0 #1b0f06; image-rendering: pixelated; letter-spacing: 0.5px; }
.pz-panel { position:absolute; background:#0a2136f5; border:2px solid #071423; box-shadow: inset 0 0 0 1px #be9652, 3px 3px 0 #0006; padding:6px 8px; }
.pz-bar { height:12px; background:#2a1608; border:2px solid #2a1608; display:flex; gap:2px; }
.pz-seg { flex:1; background:#d23a2a; box-shadow: inset 0 -3px 0 #8e1f16, inset 0 2px 0 #ff8a6a; }
.pz-seg.off { background:#3d2414; box-shadow:none; }
.pz-top { left:12px; top:12px; width:260px; }
.pz-bl { left:12px; bottom:12px; width:200px; }
.pz-br { right:12px; bottom:12px; width:220px; }
.pz-row { display:flex; justify-content:space-between; align-items:center; margin:3px 0; }
.pz-reload { height:8px; background:#2a1608; flex:1; margin-left:8px; border:2px solid #2a1608; }
.pz-reload > i { display:block; height:100%; background:#f2c230; }
.pz-reload.ready > i { background:#55e8c5; }
.pz-foe { position:absolute; transform:translate(-50%,-100%); width:64px; }
.pz-foe .pz-bar { height:6px; border-width:1px; gap:1px; }
.pz-foe span { display:block; text-align:center; background:#08182ee6; padding:2px; font-size:11px; white-space:nowrap; margin-bottom:2px; }
.pz-arrow { position:absolute; width:0; height:0; border-left:8px solid transparent; border-right:8px solid transparent; border-bottom:14px solid #e03a2a;
  filter: drop-shadow(2px 2px 0 #1b0f06); transform-origin:50% 50%; }
.pz-help { left:50%; bottom:12px; transform:translateX(-50%); font-size:12px; padding:4px 10px; opacity:0.92; white-space:nowrap; }
@media(max-width:1060px) { .pz-help { bottom:112px; max-width:90%; white-space:normal; text-align:center; } }
.pz-banner { left:50%; top:38%; transform:translate(-50%,-50%); text-align:center; padding:18px 28px; pointer-events:auto; }
.pz-banner h1 { margin:0 0 8px; font-size:34px; letter-spacing:3px; }
.pz-banner button { font:inherit; font-size:16px; color:#fff7e0; background:#2f6f5a; border:3px solid #1b0f06; padding:6px 14px; cursor:pointer;
  box-shadow: inset 0 -3px 0 #1d4a3b; text-shadow: 2px 2px 0 #1b0f06; }
.pz-anchor.on { color:#7fd0ff; }
.pz-msg { left:50%; top:62%; transform:translateX(-50%); font-size:14px; background:none; border:none; box-shadow:none; }
`;

/** @param {any} engine @param {{ ships: any, battle: any, player: any }} deps */
export function createHud(engine, { ships, battle, player }) {
  const root = engine.ui.root;
  const style = document.createElement('style'); style.textContent = CSS;
  const hud = document.createElement('div'); hud.className = 'pz-hud';
  hud.innerHTML = `
    <div class="pz-panel pz-top"><div class="pz-row"><span id="pz-name">SLOOP</span><span id="pz-hp"></span></div><div class="pz-bar" id="pz-hpbar"></div></div>
    <div class="pz-panel pz-bl">
      <div class="pz-row"><span>SAILS</span><span id="pz-sail"></span></div>
      <div class="pz-row"><span>SPEED</span><span id="pz-speed"></span></div>
      <div class="pz-row pz-anchor" id="pz-anchor"><span>ANCHOR</span><span id="pz-anchor-t"></span></div>
    </div>
    <div class="pz-panel pz-br">
      <div class="pz-row"><span>PORT</span><div class="pz-reload" id="pz-r1"><i></i></div></div>
      <div class="pz-row"><span>STARBOARD</span><div class="pz-reload" id="pz-r-1"><i></i></div></div>
      <div class="pz-row"><span>ENEMIES</span><span id="pz-foes"></span></div>
    </div>
    <div id="pz-help" class="pz-panel pz-help">W/S sails · A/D rudder · E anchor · hold mouse to aim · release to fire</div>
    <div class="pz-panel pz-msg" id="pz-msg"></div>
    <div class="pz-panel pz-banner" id="pz-banner" style="display:none"><h1 id="pz-banner-t"></h1><div id="pz-banner-s" style="margin-bottom:12px"></div><button id="pz-again">Sail again</button></div>`;
  root.append(style, hud);
  const $ = id => /** @type {HTMLElement} */ (hud.querySelector('#' + id));
  const help = $('pz-help'), controls = help.textContent;
  const SEGS = 20;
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
      el.innerHTML = `<span>${sh.name}</span><div class="pz-bar">${'<i class="pz-seg"></i>'.repeat(10)}</div>`;
      const arrow = document.createElement('div'); arrow.className = 'pz-arrow';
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
    if (sh) {
      $('pz-hp').textContent = `${Math.ceil(sh.hp)}/${sh.maxHp}`;
      fill($('pz-hpbar'), sh.hp / sh.maxHp);
      const notches = Math.round(sh.sail * 4);
      $('pz-sail').textContent = sh.anchored ? 'FURLED' : '▮'.repeat(notches) + '▯'.repeat(4 - notches);
      $('pz-speed').textContent = `${(Math.abs(sh.speed) * 1.94).toFixed(1)} kn`;
      $('pz-anchor').classList.toggle('on', sh.anchored);
      $('pz-anchor-t').textContent = sh.anchored ? 'DOWN (E)' : 'UP (E)';
      for (const side of ['1', '-1']) {
        const r = $('pz-r' + side), k = sh.reload[side], max = { sloop: 2.6, brig: 3.8, galleon: 4.6 }[sh.kind];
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
      v.set(s.x, s.heave + s.model.height + 0.4, s.z).project(cam);
      const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
      const on = sx > 0 && sx < W && sy > 0 && sy < H;
      f.el.style.display = show && on ? '' : 'none';
      f.el.style.left = `${Math.round(sx)}px`; f.el.style.top = `${Math.round(sy)}px`;
      fill(f.bar, s.hp / s.maxHp);
      f.arrow.style.display = s.alive && !on ? '' : 'none';
      if (s.alive && !on) {
        const cx = W / 2, cy = H / 2, dx = sx - cx, dy = sy - cy;
        const k = Math.min((W / 2 - 30) / Math.abs(dx || 1e-3), (H / 2 - 90) / Math.abs(dy || 1e-3));
        f.arrow.style.left = `${Math.round(cx + dx * k - 8)}px`; f.arrow.style.top = `${Math.round(cy + dy * k - 7)}px`;
        f.arrow.style.transform = `rotate(${Math.atan2(dy, dx) + Math.PI / 2}rad)`;
      }
    }
    for (const [id, f] of foes) if (!ships.get(id)) { f.el.remove(); f.arrow.remove(); foes.delete(id); }

    const caption = player.aim.label || controls;
    if (help.textContent !== caption) {
      help.textContent = caption;
      help.style.color = player.aim.label ? player.aim.color : '';
    }

    // a refused shot says why, briefly
    const msg = engine.time.now('real') - player.aim.refusedAt < 1.2 ? ({ reloading: 'Reloading!' }[player.aim.lastRefusal] ?? '') : '';
    $('pz-msg').textContent = msg; $('pz-msg').style.display = msg ? '' : 'none';

    const over = battle.state.over;
    const key = String(over);
    if (key !== last) {
      last = key;
      $('pz-banner').style.display = over ? '' : 'none';
      $('pz-banner-t').textContent = over === 'won' ? 'VICTORY!' : over === 'lost' ? 'SUNK!' : '';
      $('pz-banner-s').textContent = over === 'won' ? 'The enemy squadron rests on the sea floor.' : over === 'lost' ? 'SLOOP goes down with all hands.' : '';
    }
  }

  return { frame };
}
