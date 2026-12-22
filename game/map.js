// @ts-check
// The sea chart: M opens a chart over the view with every island, the harbor, the shore batteries, the safe ports and the edge of the sea, and the player's
// sloop moving on it live. North (-z) is up, as on screen. The islands are drawn once from the baked coast field (sim/coast.js);
// each frame while it is open only the markers are drawn again. It reads ship state and writes nothing to it.
import { ARENA, BATTERIES, HARBOR, FIELD, coastField } from '../sim/coast.js';
import { SEA } from '../picture/palette.js';
import { PORTS, MOOR } from '../sim/ports.js';
import { WHIRL } from '../sim/whirlpool.js';

const SPAN = ARENA + 24;   // meters from the middle to the chart's edge
const PX = 2;              // meters per chart pixel (one coast field cell)
const SIZE = Math.round((2 * SPAN) / PX);
const hex = n => '#' + n.toString(16).padStart(6, '0');

/** The islands and water as pixels, from the coast field */
function drawSea() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  const img = g.createImageData(SIZE, SIZE);
  const field = coastField(), n = (2 * FIELD.HALF) / FIELD.RES;
  const rgb = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  const colors = {
    beach: rgb(0xffdc89), grass: rgb(0x69b936), hill: rgb(0x4f9a33), surf: rgb(SEA.sand), shallow: rgb(SEA.shallow),
    mid: rgb(SEA.mid), deep: rgb(SEA.deep), ocean: rgb(0x0f2552),
  };
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const wx = x * PX - SPAN + PX / 2, wz = y * PX - SPAN + PX / 2;
    const i = Math.floor((wx + FIELD.HALF) / FIELD.RES), j = Math.floor((wz + FIELD.HALF) / FIELD.RES);
    const d = field[j * n + i];
    const c = d < -9 ? colors.hill : d < -2 ? colors.grass : d < 0 ? colors.beach : d < 2 ? colors.surf : d < 6 ? colors.shallow
      : d < 13 ? colors.mid : Math.hypot(wx, wz) > ARENA ? colors.ocean : colors.deep;
    img.data.set([...c, 255], (y * SIZE + x) * 4);
  }
  g.putImageData(img, 0, 0);
  // The edge of the sailable sea, dashed.
  g.strokeStyle = '#a6c8d680'; g.lineWidth = 1; g.setLineDash([4, 4]);
  g.beginPath(); g.arc(SIZE / 2, SIZE / 2, ARENA / PX, 0, Math.PI * 2); g.stroke();
  return canvas;
}

/** @param {any} engine @param {{ ships: any, whirl: any }} deps */
export function createMap(engine, { ships, whirl }) {
  const root = document.createElement('div');
  root.className = 'pz-hud pz-chart';   // pz-hud: the HUD's colors and type
  root.hidden = true;
  root.innerHTML = `<div class="pz-panel"><div class="pz-row"><b>Sea chart</b><span><kbd data-keys="map"></kbd> close</span></div>
    <canvas width="${SIZE}" height="${SIZE}"></canvas></div>`;
  engine.ui.root.append(root);
  const canvas = /** @type {HTMLCanvasElement} */ (root.querySelector('canvas'));
  const g = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  const key = /** @type {HTMLElement} */ (root.querySelector('kbd'));
  let sea = /** @type {HTMLCanvasElement | null} */ (null);
  const at = v => Math.round((v + SPAN) / PX);

  function draw() {
    sea ??= drawSea();
    g.drawImage(sea, 0, 0);
    // The harbor (gold) and the shore batteries (red), as small pixel blocks.
    g.fillStyle = '#ffd278';
    g.fillRect(at(HARBOR[0].x) - 3, at(HARBOR[0].z) - 3, 6, 6);
    g.fillStyle = '#e24735';
    for (const b of BATTERIES) g.fillRect(at(b.x) - 2, at(b.z) - 2, 4, 4);
    // Safe ports: the anchorage ring in white, the name beside it.
    g.font = 'bold 11px system-ui, sans-serif'; g.textBaseline = 'middle';
    for (const p of PORTS) {
      const x = at(p.anchor.x), y = at(p.anchor.z), left = p.anchor.x > 0;
      g.strokeStyle = '#fff3d4'; g.lineWidth = 2; g.setLineDash([]);
      g.beginPath(); g.arc(x, y, MOOR / PX, 0, Math.PI * 2); g.stroke();
      g.textAlign = left ? 'right' : 'left';
      g.lineWidth = 3; g.strokeStyle = '#06172a'; g.strokeText(p.name, x + (left ? -11 : 11), y);
      g.fillStyle = '#fff3d4'; g.fillText(p.name, x + (left ? -11 : 11), y);
    }
    // An open whirlpool: two turning arcs.
    const pool = whirl.current;
    if (pool) {
      const spin = engine.time.now('ambient') * 4;
      g.strokeStyle = '#effffb'; g.lineWidth = 2; g.setLineDash([]);
      for (const turn of [0, Math.PI]) {
        g.beginPath(); g.arc(at(pool.x), at(pool.z), WHIRL.RADIUS / PX * 0.7, spin + turn, spin + turn + 2.2); g.stroke();
      }
    }
    const sh = ships.player;
    if (!sh) return;
    // The sloop: a gold arrow along its heading, ringed so it is found at a glance.
    const x = at(sh.x), y = at(sh.z), fx = Math.sin(sh.h), fy = Math.cos(sh.h);
    g.strokeStyle = '#fff3d4'; g.lineWidth = 2; g.setLineDash([]);
    g.beginPath(); g.arc(x, y, 9 + 2 * Math.sin(engine.time.now('ambient') * 5), 0, Math.PI * 2); g.stroke();
    g.fillStyle = sh.alive ? '#ffd278' : '#8a7576';
    g.beginPath();
    g.moveTo(x + fx * 7, y + fy * 7);
    g.lineTo(x - fx * 5 + fy * 4, y - fy * 5 - fx * 4);
    g.lineTo(x - fx * 2, y - fy * 2);
    g.lineTo(x - fx * 5 - fy * 4, y - fy * 5 + fx * 4);
    g.closePath(); g.fill();
    g.strokeStyle = '#06172a'; g.lineWidth = 1; g.stroke();
  }

  function toggle(open = root.hidden) {
    root.hidden = !open;
    if (open) { key.textContent = engine.input.label('map').split('/')[0] || 'M'; draw(); }
  }

  function frame() {
    if (!engine.input.enabled) { if (!root.hidden) toggle(false); return; }
    if (engine.input.pressed('map')) toggle();
    if (!root.hidden) draw();
  }

  engine.describe.add('chart', () => ({ open: !root.hidden }));
  return { frame, toggle, get open() { return !root.hidden; } };
}
