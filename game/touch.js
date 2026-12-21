// @ts-check
// Touch controls (touch devices only): a fire stick (drag to aim a broadside, let go to fire) and three buttons under the top-right panels
// (ship window, anchor, chart). The helm stick is the engine's own.
// Plain DOM under engine.ui.root; hidden whenever play does not take input.

const icon = paths => `<svg aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">${paths}</svg>`;
const BUTTONS = [
  ['ship', 'Ship and cargo', icon('<path fill="#fff3cd" d="M8 0h1v11H2V9h2V7h1V5h2V3h1zm2 3h1v2h1v2h1v2h1v2h-4z"/><path fill="#fcbb59" d="M0 12h16v1h-2v2H3v-1H1v-1H0z"/>')],
  ['anchor', 'Drop or weigh anchor', icon('<path fill="#ffce76" fill-rule="evenodd" d="M6 0h4v1h1v3h-1v1H9v1h4v2H9v5h2v-1h2V9h3v3h-1v1h-2v1h-2v1H9v1H7v-1H5v-1H3v-1H1v-1H0V9h3v3h2v1h2V8H3V6h4V5H6V4H5V1h1zm1 2v1h2V2z"/>')],
  ['map', 'Sea chart', icon('<path fill="#ffe5ae" d="M1 3l4-2 6 2 4-2v12l-4 2-6-2-4 2z"/><path fill="#b98a52" d="M5 1h1v12H5zm5 2h1v12h-1z"/><path fill="#e24735" d="M7 6h1v1h1V6h1v1H9v1h1v1H9V8H8v1H7V8h1V7H7z"/>')],
];

/** @param {any} engine @param {{ ships: any, player: any, chart: any }} deps */
export function createTouch(engine, { ships, player, chart }) {
  if (!engine.input.touch) return { frame() {} };
  const root = document.createElement('div');
  root.className = 'pz-touch';
  root.innerHTML = BUTTONS.map(([id, label, svg]) => `<button type="button" data-act="${id}" aria-label="${label}">${svg}</button>`).join('');
  engine.ui.root.append(root);
  const act = {
    ship: () => engine.ui.open('inventory'),
    anchor: () => engine.ops.run('ship.anchor', { ship: ships.player?.id }, { source: 'player' }),
    map: () => chart.toggle(),
  };
  root.addEventListener('click', ev => {
    const btn = /** @type {HTMLElement} */ (ev.target).closest('button');
    if (btn && engine.input.enabled) act[btn.dataset.act]();
  }, { signal: engine.signal });

  // The fire stick looks like the engine's helm stick.
  const pad = document.createElement('div'), knob = document.createElement('div');
  pad.className = 'threedog-stick pz-aim-stick';
  pad.setAttribute('aria-label', 'Aim and fire');
  knob.className = 'threedog-stick-knob';
  pad.append(knob);
  engine.ui.root.append(pad);
  let finger = null;
  const move = ev => {
    const r = pad.getBoundingClientRect(), R = r.width / 2, m = R * 0.72;
    let dx = ev.clientX - r.left - R, dy = ev.clientY - r.top - R;
    const l = Math.hypot(dx, dy);
    if (l > m) { dx *= m / l; dy *= m / l; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    player.aimStick(dx / m, dy / m);
  };
  const end = shoot => {
    finger = null;
    knob.style.transform = '';
    player.releaseStick(shoot);
  };
  pad.addEventListener('pointerdown', ev => {
    if (finger !== null || !engine.input.enabled) return;
    finger = ev.pointerId;
    pad.setPointerCapture(finger);
    move(ev);
  }, { signal: engine.signal });
  pad.addEventListener('pointermove', ev => { if (ev.pointerId === finger) move(ev); }, { signal: engine.signal });
  pad.addEventListener('pointerup', ev => { if (ev.pointerId === finger) end(true); }, { signal: engine.signal });
  pad.addEventListener('pointercancel', ev => { if (ev.pointerId === finger) end(false); }, { signal: engine.signal });
  engine.events.on('page:blur', () => end(false));
  engine.signal.addEventListener('abort', () => { root.remove(); pad.remove(); });

  return {
    frame() {
      const off = !engine.input.enabled || !ships.player?.alive;
      if (off && finger !== null) end(false);
      root.hidden = pad.hidden = off;
    },
  };
}
