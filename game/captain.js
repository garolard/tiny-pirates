// @ts-check
// The captain: Start on the title screen asks for a name before the new game begins. The name lives in engine.vars, so it is saved with the game.
// Continue skips this screen. Op: captain.name. UI part: 'captain' (over the title; Esc or Back returns to it).

const MAX_NAME = 16;

/** The title screen's Start button (createEngine ui.title.items) */
export const startItem = { id: 'start', label: e => e.i18n.t('title.start'), run: e => e.ui.open('captain') };

/** @param {any} engine @param {{ onSail?: (name: string) => void }} [o] onSail: the new game began under this name (online: join the sea) */
export function createCaptain(engine, { onSail = () => {} } = {}) {
  engine.ops.define('captain.name', {
    desc: 'Name the captain of this game',
    args: { name: 'string' },
    can: (_e, { name }) => (name.trim().length > 0 && name.trim().length <= MAX_NAME) || 'badName',
    run: (e, { name }) => { e.vars.set('captain', name.trim()); return true; },
    reasons: { badName: `A name of 1 to ${MAX_NAME} characters` },
  });

  async function sail(name) {
    if (!name.trim() || !engine.ui.isOpen('captain')) return;
    engine.ui.close('captain');
    // a new game empties vars, so the name goes in after it
    if (!await engine.session.newGame()) return;
    engine.ops.run('captain.name', { name }, { source: 'player' });
    onSail(name.trim());
  }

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
      show() { input.value = 'Captain'; engine.ui.root.append(el); input.select(); },
      hide() { el.remove(); },
      dispose() { el.remove(); },
    };
  }, { modal: { freeze: 'title', cancel: e => e.ui.close('captain') } });

  engine.describe.add('captain', () => ({ name: engine.vars.get('captain') ?? null }));
}
