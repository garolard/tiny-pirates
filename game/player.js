// @ts-check
// The player's helm: W/S trim the sails, A/D the rudder, E drops or weighs the anchor, hold the left mouse button to aim a broadside
// (an outlined arc and landing marks preview it), release to fire. Keys are read in the fixed step; the aim point follows the mouse every frame.
// On touch the fire stick (game/touch.js) sets the aim instead, as an offset from the sloop.
import { THREE } from 'threedog';

/** @param {any} engine @param {{ ships: any, cannons: any }} deps */
export function createPlayer(engine, { ships, cannons }) {
  engine.ops.define('ship.anchor', {
    desc: 'Drop or weigh a ship\'s anchor',
    args: { ship: 'string' },
    can(e, { ship }) { const sh = ships.get(ship); return !sh ? 'noShip' : !sh.alive ? 'sunk' : true; },
    run(e, { ship }) {
      const sh = ships.get(ship);
      sh.anchored = !sh.anchored;
      engine.events.emit('ship:anchor', { id: sh.id, anchored: sh.anchored });
      return sh.anchored;
    },
    reasons: { noShip: 'No such ship', sunk: 'The ship has sunk' },
  });

  const aim = { active: false, label: '', color: '', x: 0, z: 0, has: false, lastRefusal: '', refusedAt: -10 };
  engine.events.on('session:start', () => { aim.active = false; aim.refusedAt = -10; });
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), ndc = new THREE.Vector2();

  /** The fire stick's offset, screen right / down, length <= 1; null while the mouse aims @type {{ x: number, y: number } | null} */
  let stick = null;

  function fire(sh) {
    aim.active = false;
    if (!aim.has) return;
    const r = engine.ops.run('ship.fire', { ship: sh.id, x: aim.x, z: aim.z }, { source: 'player' });
    if (!r.ok) { aim.lastRefusal = r.code; aim.refusedAt = engine.time.now('real'); }
  }

  /** Push the fire stick: its direction is the bearing on screen, its length the range @param {number} x @param {number} y */
  function aimStick(x, y) {
    stick = { x, y };
    aim.active = true;
  }

  /** Let the fire stick go: fire, or hold fire (cancelled, or back in the middle) @param {boolean} shoot */
  function releaseStick(shoot) {
    if (!stick) return;
    const sh = ships.player;
    place(sh);
    stick = null;
    if (shoot && aim.active && sh?.alive && engine.input.enabled) fire(sh);
    aim.active = false;
  }

  /** Where the stick points, on the water; the tilted camera foreshortens north-south @param {any} sh */
  function place(sh) {
    if (!stick || !sh) return;
    const dx = stick.x, dz = stick.y / Math.sin(0.85), len = Math.hypot(dx, dz);
    const push = Math.min(1, Math.hypot(stick.x, stick.y));
    aim.has = push > 0.2;
    if (!aim.has) return;
    const dist = cannons.RANGE.min + (cannons.RANGE.max - cannons.RANGE.min) * (push - 0.2) / 0.8;
    aim.x = sh.x + dx / len * dist;
    aim.z = sh.z + dz / len * dist;
  }

  function fixed(over) {
    const sh = ships.player;
    if (over || !sh || !sh.alive) { aim.active = false; return; }
    const ax = engine.input.axis;
    sh.ctrl.throttle = ax.y;
    sh.ctrl.turn = ax.x;
    if (engine.input.pressed('anchor')) engine.ops.run('ship.anchor', { ship: sh.id }, { source: 'player' });
    if (engine.input.pressed('aim')) aim.active = true;
    if (engine.input.released('aim') && aim.active) fire(sh);
  }

  // Project the same traces over the water so even submerged endpoints stay visible.
  const overlay = document.createElement('canvas');
  overlay.id = 'broadside-preview';
  overlay.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  engine.ui.root.append(overlay);
  const ctx = /** @type {CanvasRenderingContext2D} */ (overlay.getContext('2d'));
  const screen = new THREE.Vector3();

  function frame() {
    const sh = ships.player;
    const cam = engine.cameras.output?.() ?? engine.camera;
    if (stick) place(sh);
    else {
      const p = engine.input.pointer;
      ndc.set(p.ndcX, p.ndcY);
      ray.setFromCamera(ndc, cam);   // hint-off(picking): the aim is a point on the flat sea plane, not an object
      aim.has = !!ray.ray.intersectPlane(plane, hit);
      if (aim.has) { aim.x = hit.x; aim.z = hit.z; }
    }

    overlay.hidden = !aim.active || !sh?.alive || !aim.has || !engine.input.enabled;
    aim.label = '';
    if (overlay.hidden) return;
    const w = engine.ui.root.clientWidth, h = engine.ui.root.clientHeight;
    if (overlay.width !== w || overlay.height !== h) {
      overlay.width = w; overlay.height = h;
    }
    ctx.clearRect(0, 0, w, h);
    const pl = cannons.plan(sh, aim.x, aim.z);
    const reload = sh.reload[pl.side];
    const distance = Math.hypot(aim.x - sh.x, aim.z - sh.z);
    const limit = pl.clamped ? 'TURN SHIP' : distance > cannons.RANGE.max ? 'MAX RANGE' : distance < cannons.RANGE.min ? 'MIN RANGE' : '';
    const ink = '#08182e', color = reload > 0 ? '#ff8573' : limit ? '#ffb841' : '#ffeb78';
    const side = pl.side === 1 ? 'PORT' : 'STARBOARD';
    const status = reload > 0 ? 'RELOAD ' + reload.toFixed(1) + 's' : limit || 'RELEASE TO FIRE';
    const marks = new Path2D();
    const arc = new Path2D();
    pl.guns.forEach((g, index) => {
      // Each gun leaves from a moving deck. Use the current course until its turn in the volley.
      const advance = sh.speed * g.delay;
      const points = cannons.trace(g.x + Math.sin(sh.h) * advance, g.y, g.z + Math.cos(sh.h) * advance, g.v, g.delay);
      const middle = index === Math.floor(pl.guns.length / 2);
      points.forEach(([x, y, z], i) => {
        const last = i === points.length - 1;
        if (!last && (!middle || i % 3)) return;
        screen.set(x, y, z).project(cam);
        const px = Math.round((1 + screen.x) * w / 2), py = Math.round((1 - screen.y) * h / 2);
        if (middle) arc.lineTo(px, py);
        if (last) {
          if (cannons.hitsLand(x, y, z)) {
            marks.moveTo(px - 6, py - 6); marks.lineTo(px + 6, py + 6);
            marks.moveTo(px + 6, py - 6); marks.lineTo(px - 6, py + 6);
            return;
          }
          marks.moveTo(px + 10, py);
          marks.ellipse(px, py, 10, 7, 0, 0, Math.PI * 2);
          marks.rect(px - 1, py - 1, 2, 2);
        }
      });
    });
    for (const width of [6, 2]) {
      ctx.strokeStyle = width === 6 ? ink : color;
      ctx.lineWidth = width;
      ctx.setLineDash([9, 7]);
      ctx.stroke(arc);
      ctx.setLineDash([]);
      ctx.stroke(marks);
    }
    aim.label = side + '  /  ' + Math.round(pl.dist) + ' m  /  ' + status;
    aim.color = color;
  }

  engine.signal.addEventListener('abort', () => overlay.remove());
  return { fixed, frame, aim, aimStick, releaseStick };
}
