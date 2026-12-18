/**
 * The pieces both summary layouts are made of.
 *
 * The summary screen has two designs now (see screens/summary.js): the one the app shipped with, and
 * the pitch-first redesign. They differ in what sits where and in how the core loop is laid out — not
 * in what the page says. The device plan, the recap of every answer, the name field and its three
 * actions, the walkthrough line and the way back are the same on both, so they are written once here
 * and placed twice.
 *
 * Keeping them in one module is also what keeps the comparison honest: if the two layouts drifted in
 * their copy, the switcher would be comparing wording rather than layout.
 */

import { h, frag, plural, richText } from '../dom.js';
import { effectiveLayoutTip } from '../data.js';
import { rebuildDevices } from '../resolve.js';
import { UI, WALKTHROUGH_STEPS } from '../content.js';
import { button, buttonRow, panel, paragraph } from './ui.js';
import { planSummary } from './devices.js';

/** One row of the recap: a term, its value, and the control that goes back and changes it. */
export function recapRow(term, value, onEdit) {
  return frag(
    h('dt', { class: 'g-recap-term' }, term),
    h(
      'dd',
      { class: 'g-recap-value' },
      h('span', {}, value),
      onEdit
        ? button({ label: 'Edit', variant: 'quiet', onClick: onEdit, title: `Change: ${term}` })
        : null
    )
  );
}

/**
 * The Start Building buttons, wherever a layout puts them.
 *
 * Start Building appears twice on the summary: beside the name field, where the name is typed, and
 * again in the row at the foot of the page — so a reader who has just finished reading the plan does
 * not have to scroll back to the top to act on it.
 *
 * Two copies of a control that is *gated* is the one thing that cannot be done by rendering the
 * button twice. The field is wired to the copy it was built beside, so the second one would sit there
 * greyed out while the field has a name in it, or clickable with none — and Start Building with no
 * name is exactly the dead end this button was fixed for once already. So the copies are made here and
 * every copy follows the one name: no event bus, no re-render, and nothing for the two to disagree
 * about, because there is one place that sets them both.
 */
export function startButtons(ctx) {
  const { state, actions } = ctx;
  const copies = [];
  const named = (value = state.gameName) => Boolean(String(value || '').trim());
  const set = (ready) => {
    for (const el of copies) {
      el.disabled = !ready;
      el.classList.toggle('is-disabled', !ready);
    }
  };

  return {
    /** One more Start Building. Called once per place the layout puts it. */
    make(options = {}) {
      const el = button({
        label: UI.startBuilding,
        variant: 'primary',
        iconName: 'arrow',
        disabled: !named(),
        onClick: () => actions.startBuilding(),
        ...options
      });
      copies.push(el);
      return el;
    },
    /** All of them follow the one name. Called by the field on every keystroke. */
    sync(name) {
      set(named(name));
    }
  };
}

/**
 * The name field and the button it gates.
 *
 * They come as a pair because the button is disabled until the field has something in it, so whoever
 * places them has to place both. The handler is on the field itself, so it works wherever they end up.
 *
 * `describedBy` is the id of whatever note explains the field. The classic layout has one; the
 * redesign does not, because the note it used to carry ("Saved in this browser only…") was a caveat
 * about storage rather than about the field, and it printed under a button that already says what it
 * does. Pointing `aria-describedby` at an element that is not there is worse than not pointing it at
 * anything, so the caller says whether it exists.
 *
 * `start` is the button control from `startButtons`, for a layout that puts a second copy somewhere
 * else on the page. Left out, the pair owns its own single button.
 */
export function nameAndStart(ctx, options = {}) {
  const { state, actions } = ctx;
  const describedBy = options.describedBy === undefined ? 'gameNameHint' : options.describedBy;
  const start = options.start || startButtons(ctx);

  const nameInput = h('input', {
    type: 'text',
    id: 'gameName',
    class: 'g-input',
    value: state.gameName || '',
    placeholder: UI.savePlaceholder,
    autocomplete: 'off',
    maxlength: '60',
    'aria-describedby': describedBy
  });

  const startButton = start.make();

  nameInput.addEventListener('input', () => {
    actions.setName(nameInput.value);
    start.sync(nameInput.value);
  });

  return { nameInput, startButton };
}

/** The name field, Save, Start Building and the share link, in the order they are read. */
export function saveControls(ctx, { nameInput, startButton }) {
  const { state, actions, store } = ctx;
  const saved = state.gameId ? store.get(state.gameId) : null;

  return [
    h('label', { class: 'g-label', for: 'gameName' }, UI.savePrompt),
    nameInput,
    h(
      'p',
      { class: 'g-meta-line g-small', id: 'gameNameHint' },
      'Saved in this browser only. Your answers are not sent anywhere.'
    ),
    buttonRow([
      button({
        iconName: 'save',
        label: saved ? 'Save changes' : UI.save,
        variant: 'secondary',
        onClick: () => actions.saveGame(nameInput.value)
      }),
      startButton
    ]),
    !state.gameName || !state.gameName.trim()
      ? h('p', { class: 'g-meta-line g-small' }, 'Give it a name to start building.')
      : null,
    buttonRow([
      button({
        label: 'Copy a link to this plan',
        variant: 'quiet',
        onClick: () => actions.copyShareLink()
      })
    ]),
    h(
      'p',
      { class: 'g-meta-line g-small' },
      'The link carries the game type, your answers and the brand — nothing else, and nothing personal.'
    )
  ];
}

/** "Your plan": the device counts, the note, and the layout tip when the data has one. */
export function planPanel(ctx) {
  const { data, state } = ctx;
  const plan = rebuildDevices(data, state.gameTypeKey, state.answers);
  const tip = effectiveLayoutTip(data, state.gameTypeKey);

  return {
    eyebrowText: 'Your plan',
    title: `${plural(plan.counts.devices, 'device')} to set up`,
    className: 'g-panel-plan',
    children: [
      planSummary(plan.counts),
      paragraph(
        'The full device list, with the settings to change and why each device is on it, is in step 4 of the build ' +
          'walkthrough. Nothing here is a file or a project — it is the plan you follow in the editor.'
      ),
      tip ? h('p', { class: 'g-tip' }, h('strong', {}, 'Layout tip: '), richText(tip)) : null
    ]
  };
}

/** "Every choice": the category, the game type, every answer, and the brand. */
export function recapPanel(ctx) {
  const { data, state, actions } = ctx;
  const type = data.gameTypes[state.gameTypeKey];
  const cat = data.gameCategories.find((c) => c.id === (type && type.category));
  const brand = data.brandsById.get(state.brandKey);

  return {
    eyebrowText: 'Every choice',
    title: 'What you decided',
    className: 'g-panel-recap',
    children: [
      h(
        'dl',
        { class: 'g-recap' },
        recapRow('Category', cat ? cat.label : '—', () => actions.go({ screen: 'category' })),
        recapRow(
          'Game type',
          type ? `${type.label}${type.status === 'draft' ? ' (draft — baseline devices)' : ''}` : '—',
          () => actions.go({ screen: 'gametype' })
        ),
        ...state.answers.map((answer) =>
          recapRow(answer.qPrompt, answer.optionLabel, () => actions.editAnswer(answer.qId))
        ),
        recapRow('Brand template', brand ? brand.label : '—', () => actions.go({ screen: 'brand' }))
      )
    ]
  };
}

/** The line under everything that counts the walkthrough's steps. */
export function walkthroughNote() {
  return h(
    'p',
    { class: 'g-meta-line g-small' },
    `Walkthrough: ${plural(WALKTHROUGH_STEPS.length, 'step')} (${plural(WALKTHROUGH_STEPS.length - 1, 'step')} unless you are a complete beginner).`
  );
}

/**
 * "Every choice" and "Your plan", side by side, the recap on the left.
 *
 * **Every choice comes first** because it is the input and the plan is the output. You read what you
 * decided, then what was derived from it — the same direction as the questionnaire that produced both,
 * and the same order as the two questions a reader arrives with: "did it get me right?" is asked before
 * "how many devices is that?". The recap is also the longer of the two, so the left-hand column is where
 * the eye starts and where the most rows are.
 *
 * **Side by side** because they are the two halves of one answer and both are short: a single row costs
 * the taller panel rather than the sum of the two, and the page is that much shorter for it. The columns
 * are equal because neither panel is the main one — this is a page you scan, and an uneven split would
 * make one of them read as a footnote to the other. `align-items: start` keeps the shorter panel at the
 * top instead of stretching it to match, which would leave its last row floating in space.
 *
 * Below 900px — the breakpoint this page stacks at — they are read one after the other again, recap
 * first. That is also the order they are in the markup, so a screen reader meets them in the order the
 * two columns put them in.
 *
 * Both panels are built here and placed by the caller, like the rest of this module: the classic layout
 * still stacks them, and it says so in one line of its own file.
 */
export function planColumns(ctx) {
  return h('div', { class: 'g-planrow' }, panel(recapPanel(ctx)), panel(planPanel(ctx)));
}

/**
 * The way back to the last step before the plan is committed (architecture spec v2), and — when the
 * layout passes one — the second Start Building, at the foot of the page. The two sit at opposite ends
 * of the row, so the button lands in the corner a reader's eye finishes on rather than beside Back,
 * where it would read as a way out of the page rather than the way on.
 *
 * The classic layout passes nothing: its name field and its Start Building are already in the panel
 * just above this row, so a second copy would be a duplicate in the same viewport. That is the
 * difference between the two layouts — where the controls sit, not what the page offers.
 */
export function backRow(ctx, options = {}) {
  const children = [
    button({ label: UI.back, iconName: 'arrowLeft', variant: 'secondary', onClick: () => ctx.actions.back() })
  ];
  if (options.start) children.push(options.start.make());

  /* Pinned: the plan is the longest screen in the app, and this row is its foot. */
  return buttonRow(children, { between: children.length > 1, sticky: true });
}
