// @ts-check
// The ship window. The hold is the player's bag (engine.inventory, saved with the game) with a weight limit in tons (sim/hold.js); doubloons
// weigh nothing. I opens the ship window (the engine's UI part 'inventory', drawn here): the sloop's state on the left, the hold on the right,
// with Repair (use a plank) and Throw overboard (op hold.jettison) per cargo row. The ops (ship.repair, hold.jettison) live in sim/hold.js.
import { KINDS, HULLS, CLASSES, levelOf } from '../sim/hulls.js';
import { WEAPONS } from '../sim/weapons.js';
import { reloadOf } from '../sim/ships.js';

const icon = paths => `<svg aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">${paths}</svg>`;
export const ICONS = {
  gold: icon('<path fill="#9a5a1c" d="M2 9h12v1h1v4h-1v1H2v-1H1v-4h1z"/><path fill="#ffd34d" d="M2 9h12v2H2z"/><path fill="#c98a1f" d="M4 2h8v1h1v4h-1v1H4V7H3V3h1z"/><path fill="#ffe98f" d="M4 2h8v2H4z"/><path fill="#9a5a1c" d="M7 4h2v2H7zm-1 8h4v1H6z"/>'),
  planks: icon('<path fill="#5c2c1d" d="M1 3h14v3H1zm0 4h14v3H1zm0 4h14v3H1z"/><path fill="#c98b4c" d="M1 3h14v2H1zm0 4h14v2H1zm0 4h14v2H1z"/><path fill="#5c2c1d" d="M4 3h1v2H4zm7 4h1v2h-1zm-5 4h1v2H6z"/>'),
  rum: icon('<path fill="#8a4a26" d="M4 1h8v1h1v12h-1v1H4v-1H3V2h1z"/><path fill="#c98b4c" d="M5 2h2v12H5z"/><path fill="#3a2a2e" d="M3 4h10v1H3zm0 7h10v1H3z"/>'),
  spices: icon('<path fill="#c98b4c" d="M2 3h12v11H2z"/><path fill="#8f5530" d="M2 3h12v1H2zm0 10h12v1H2zM2 3h1v11H2zm11 0h1v11h-1z"/><path fill="#e24735" d="M6 6h4v4H6z"/><path fill="#ffbe58" d="M7 7h2v2H7z"/>'),
  silk: icon('<path fill="#2f7fae" d="M2 4h10v8H2z"/><path fill="#a6e3ff" d="M2 4h10v2H2z"/><path fill="#ffe5ae" d="M12 5h2v6h-2z"/><path fill="#e24735" d="M6 4h1v8H6z"/>'),
};
/** Guns, by weapon (sim/weapons.js) */
export const GUNS = {
  cluckerbuss: icon('<path fill="#8a5a1c" d="M0 8h9v4H0z"/><path fill="#d98f2b" d="M0 8h9v2H0z"/><path fill="#ffd75e" d="M8 6h2v8H8z"/><path fill="#fffaf0" d="M11 6h4v4h-4zM13 3h2v3h-2z"/><path fill="#e8283a" d="M13 2h2v1h-2z"/><path fill="#ffb02e" d="M15 4h1v1h-1zm-3 6h1v2h-1z"/>'),
  hellmouth: icon('<path fill="#6b1a1c" d="M0 7h7v5H0z"/><path fill="#c9302a" d="M0 7h7v2H0zm6-2h4v3H6zm0 6h4v3H6z"/><path fill="#ffcb58" d="M7 5h1v1H7z"/><path fill="#ff5a1c" d="M8 8h5v3H8zm4-3h2v3h-2zm1 5h2v2h-2z"/><path fill="#ffd34d" d="M9 9h4v1H9zm4-2h1v2h-1z"/>'),
};
/** A captain's ships: one mast and one sail more each @param {number} level */
export const shipIcon = level => icon([[7], [4, 10], [2, 7, 12]][level].map(x => `<path fill="#5c2c1d" d="M${x} 1h1v11h-1z"/><path fill="#fff3cd" d="M${x - 1} 2h3v3h-3zm0 4h3v4h-3z"/>`).join('')
  + '<path fill="#aa4e28" d="M0 11h16v2h-2v2H3v-2H0z"/><path fill="#ffbf4b" d="M0 11h16v1H0z"/>');
export const BLANK = icon('<path fill="#a6c8d6" d="M3 3h10v10H3z"/>');

/** @param {any} engine @param {{ ships: any }} deps */
export function createHold(engine, { ships }) {
  // The ship window: the engine opens and closes it (the inventory key, Esc); the shared sea sails on meanwhile.
  engine.ui.set('inventory', () => {
    const el = document.createElement('div');
    el.className = 'pz-hud pz-ship';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Ship and hold');
    engine.ui.root.append(el);
    el.addEventListener('click', ev => {
      const btn = /** @type {HTMLElement} */ (ev.target).closest('button');
      if (!btn) return;
      const { act, key } = btn.dataset;
      if (act === 'use') engine.ops.run('inventory.use', { item: key }, { source: 'player' });
      if (act === 'throw') engine.ops.run('hold.jettison', { item: key }, { source: 'player' });
      if (act === 'close') engine.ui.close('inventory');
      draw();
    }, { signal: engine.signal });

    function draw() {
      const sh = ships.player, bag = engine.inventory.of();
      if (!sh) { el.innerHTML = ''; return; }
      const K = KINDS[sh.kind], healthy = 0.55 + 0.45 * Math.min(1, sh.hp / sh.maxHp), frac = sh.hp / sh.maxHp;
      const condition = !sh.alive ? 'Sunk' : frac > 0.85 ? 'Sound' : frac > 0.55 ? 'Damaged' : frac > 0.25 ? 'Badly damaged' : 'Taking water';
      const trim = engine.wind.sailing(sh.h) - 1;
      const side = s => sh.reload[s] <= 0 ? '<em class="ok">Ready</em>' : `${sh.reload[s].toFixed(1)} s`;
      const cargo = bag.list().filter(i => i.id !== 'gold');
      const value = cargo.reduce((n, i) => n + (i.def.price ?? 0) * i.count, 0);
      const segs = (n, on) => Array.from({ length: n }, (_, i) => `<i class="pz-seg${i < on ? '' : ' off'}"></i>`).join('');
      const close = engine.input.label('inventory').split('/')[0] || 'I';
      el.innerHTML = `<div class="pz-panel">
        <div class="pz-row pz-ship-head"><b>${sh.name}</b><button data-act="close" aria-label="Close">${close} · Esc</button></div>
        <div class="pz-ship-cols">
          <section>
            <h2>Ship</h2>
            <div class="pz-row"><span>Class</span><strong>${CLASSES[levelOf(sh.kind)].name} · ${HULLS[sh.kind].guns} guns a side</strong></div>
            <div class="pz-row"><span>Weapon</span><strong>${WEAPONS[sh.weapon].name}</strong></div>
            <div class="pz-row"><span>Hull</span><strong>${Math.ceil(sh.hp)} / ${sh.maxHp} · ${condition}</strong></div>
            <div class="pz-bar">${segs(15, Math.ceil(frac * 15))}</div>
            <div class="pz-row"><span>Top speed</span><strong>${(K.maxSpeed * healthy * 1.94).toFixed(1)} kn${healthy < 0.995 ? ` <em class="bad">−${Math.round((1 - healthy) * 100)}% hull</em>` : ''}</strong></div>
            <div class="pz-row"><span>Speed</span><strong>${(Math.abs(sh.speed) * 1.94).toFixed(1)} kn</strong></div>
            <div class="pz-row"><span>Sails</span><strong>${sh.anchored ? 'furled' : Math.round(sh.sail * 100) + '%'}</strong></div>
            <div class="pz-row"><span>Anchor</span><strong>${sh.anchored ? 'Down' : 'Up'}</strong></div>
            <div class="pz-row"><span>Wind</span><strong>${trim > 0.06 ? `fair +${Math.round(trim * 100)}%` : trim < -0.06 ? `head ${Math.round(trim * 100)}%` : 'abeam'}</strong></div>
            <div class="pz-row"><span>Port guns</span><strong>${side('1')}</strong></div>
            <div class="pz-row"><span>Starboard guns</span><strong>${side('-1')}</strong></div>
            <div class="pz-row"><span>Reload</span><strong>${+reloadOf(sh).toFixed(1)} s a side</strong></div>
            <div class="pz-row"><span>Range</span><strong>${WEAPONS[sh.weapon].range.max} m</strong></div>
          </section>
          <section>
            <h2>Hold</h2>
            <div class="pz-row pz-gold">${ICONS.gold}<span>Doubloons</span><strong>${bag.count('gold')}</strong></div>
            <div class="pz-row"><span>Cargo</span><strong>${bag.weight} / ${bag.maxWeight} tons</strong></div>
            <div class="pz-bar pz-tons">${segs(bag.maxWeight, bag.weight)}</div>
            <ul class="pz-cargo">${cargo.length ? cargo.map(i => {
              const usable = i.def.use ? engine.ops.can('inventory.use', { item: i.key }).ok : false;
              return `<li title="${i.def.desc ?? ''}">${ICONS[i.id] ?? BLANK}<span>${i.def.name}<small>${i.def.price ?? 0} each</small></span><strong>×${i.count}</strong>
                ${i.def.use ? `<button data-act="use" data-key="${i.key}"${usable ? '' : ' disabled'}>Repair</button>` : ''}
                <button data-act="throw" data-key="${i.key}" class="pz-throw" title="Throw one overboard">Throw</button></li>`;
            }).join('') : '<li class="pz-empty">Empty. Sail through floating barrels, crates and chests to haul them aboard.</li>'}</ul>
            <div class="pz-row"><span>Cargo value</span><strong>${value} doubloons</strong></div>
          </section>
        </div></div>`;
    }

    return {
      show: () => { el.hidden = false; draw(); el.querySelector('button')?.focus(); },
      update: draw,
      hide: () => { el.hidden = true; },
      dispose: () => el.remove(),
    };
  });

  engine.describe.add('hold', () => {
    const bag = engine.inventory.of();
    return { gold: bag.count('gold'), tons: bag.weight, maxTons: bag.maxWeight, cargo: Object.fromEntries(bag.list().filter(i => i.id !== 'gold').map(i => [i.key, i.count])) };
  });
}
