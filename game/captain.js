// @ts-check
// The captain: Start on the title screen asks for a name, then the session begins and the captain joins the shared sea under it (`onSail`).
// A session started without the title (?play, tools) sails as the last name, or 'Captain'. The name lives in engine.vars.
// Op: captain.name. UI part: 'captain' (over the title; Esc or Back returns to it).

const MAX_NAME = 16;

/** The title screen's Start button (createEngine ui.title.items) */
export const startItem = { id: 'start', label: e => e.i18n.t('title.start'), run: e => e.ui.open('captain') };

/** @param {any} engine @param {{ onSail?: (name: string) => void }} [o] onSail: the session began under this name (join the sea) */
export function createCaptain(engine, { onSail = () => {} } = {}) {
  engine.ops.define('captain.name', {
    desc: 'Name the captain of this game',
    args: { name: 'string' },
    can: (_e, { name }) => (name.trim().length > 0 && name.trim().length <= MAX_NAME) || 'badName',
    run: (e, { name }) => { e.vars.set('captain', name.trim()); return true; },
    reasons: { badName: `A name of 1 to ${MAX_NAME} characters` },
  });

  /** The name typed on the captain screen, for the session it starts @type {string | null} */
  let asked = null;
  async function sail(name) {
    if (!name.trim() || !engine.ui.isOpen('captain')) return;
    engine.ui.close('captain');
    asked = name.trim();
    if (!await engine.session.newGame()) asked = null;
  }
  // a new game empties vars before session:start, so the name goes in here
  function begin() {
    const name = asked ?? engine.host.storage()?.getItem('pirates.name') ?? 'Captain';
    asked = null;
    if (engine.ops.run('captain.name', { name }, { source: 'player' }).ok) engine.host.storage()?.setItem('pirates.name', name);
    onSail(engine.vars.get('captain') ?? 'Captain');
  }
  engine.events.on('session:start', begin);
  if (engine.session.playing) begin();   // ?play started the session before this listened

  engine.ui.define('captain', () => {
    const el = document.createElement('div');
    el.className = 'threedog-ui pz-captain';
    el.innerHTML = `<form class="pz-captain-box">
      <label for="pz-name">What is your name, captain?</label>
      <input id="pz-name" name="name" maxlength="${MAX_NAME}" autocomplete="off" spellcheck="false" required>
      <button type="submit" class="threedog-btn">Set sail</button>
      <button type="button" class="threedog-btn" data-back>Back</button>
    </form>`;
    const form = /** @type {HTMLFormElement} */ (el.firstElementChild), input = /** @type {HTMLInputElement} */ (el.querySelector('input'));
    const back = () => engine.ui.close('captain');
    form.onsubmit = ev => { ev.preventDefault(); sail(input.value); };
    /** @type {HTMLElement} */ (el.querySelector('[data-back]')).onclick = back;
    // game keys never route from a text field, Esc included
    input.onkeydown = ev => { if (ev.key === 'Escape') back(); };   // hint-off(pause): closes this screen, not a pause
    return {
      el,
      // prefilled and selected: typing replaces it, and a gamepad can just set sail
      show() { input.value = engine.host.storage()?.getItem('pirates.name') || 'Captain'; engine.ui.root.append(el); input.select(); },
      hide() { el.remove(); },
      dispose() { el.remove(); },
    };
  }, { modal: { freeze: 'title', cancel: e => e.ui.close('captain') } });

  engine.describe.add('captain', () => ({ name: engine.vars.get('captain') ?? null }));
}
