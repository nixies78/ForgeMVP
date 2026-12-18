/**
 * Screen - How it plays: the shape of play, confirmed on one screen (design-record decision 4).
 *
 * Four facts every design document needs - who plays against whom, how many, the shape of the world and
 * how long a session lasts - pre-filled from the game type, so most creators read them, agree and move
 * on, and anyone who wants a different game changes one. The same screen follows the randomiser and the
 * chat, so all three tools leave with the same four answers.
 *
 * The owner found the old screen far too big (four panels with every option showing), so it is one row of four
 * cards: a small label, a square picture of the option chosen, and its name. Clicking a card opens a small list of
 * the other options, each with its own picture, anchored to the card; picking one closes it. The row wraps to two
 * by two on a narrow screen.
 *
 * 2026-12-06, Edward: two more cards, Camera and Controls, so six in all ("with the ability to change it at the end").
 * Both are asked on their own pages first (screens/play.js); here they can be changed. The Controls list shows only
 * the controls that fit the camera chosen, and their best guesses are always "Best guess" (play-defaults.json is
 * drafted for every type). The list behaves like the app's dropdown (render/dropdown.js): focus stays on the card,
 * arrows move, Enter or Space picks, Escape closes, a letter jumps, and a click outside closes it.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { SHAPE_FIELDS, PLAY_FIELDS, FIELD_LABELS, VALUE_LABELS, typeDefaults, controlsFor, camerasFor, winsFor, winGuess } from '../../design-record.js';
import { article } from '../../../concepts/randomiser-1-slots/randomiser.js';
import { stepped, nextMatch } from '../render/dropdown.js';
import { shapeIcon } from '../choice-icon.js';

let seq = 0;

export function renderShape(ctx) {
  const { data, state, actions, lib } = ctx;
  const type = data.gameTypes[state.gameTypeKey];
  const libType = lib && lib.gameType[state.gameTypeKey];
  /* A type the library has not reviewed gets draft defaults, inferred from its name and category: marked "Best
   * guess" rather than "Usual", so a guess never reads as researched. */
  const defaults = typeDefaults(lib, state.gameTypeKey) || {};
  const marker = defaults.inferred ? 'Best guess' : 'Usual';
  const d = state.design;
  const label = (libType && libType.label) || (type && type.label) || 'this game';

  return frag(
    eyebrow('How it plays'),
    /* One short line: "How an Elimination / Deathmatch usually plays", with the right article. */
    pageTitle(`How ${article(label).toLowerCase()} ${label} ${defaults.inferred ? 'might play' : 'usually plays'}`, { className: 'is-oneline g-shape-title' }),
    lead('Every design document starts from these seven. Click one to change it.'),

    h(
      'div',
      { class: 'g-shape-row g-shape-row-7' },
      ...[...SHAPE_FIELDS, ...PLAY_FIELDS].map((field) =>
        shapeCard({
          field,
          value: d[field],
          usual: field === 'win' ? winGuess(lib, state.gameTypeKey, d) : defaults[field],
          marker: PLAY_FIELDS.includes(field) && defaults.playGuess ? 'Best guess' : marker,
          /* The card itself carries "Usual" or "Best guess" only while the value is still ours: once the creator has
           * picked it (on the Camera or Controls page, in this card's list, or by "These look right") it is theirs and
           * the card shows no tag. The list still marks which option is the usual one. */
          mine: PLAY_FIELDS.includes(field) ? Boolean(d.confirmed[field]) : Boolean(d.confirmed.shape || (d.picked || {})[field]),
          only: field === 'controls' ? controlsFor(d.camera, lib, state.gameTypeKey) : field === 'camera' ? camerasFor(lib, state.gameTypeKey) : field === 'win' ? winsFor(lib, state.gameTypeKey, d) : null,
          onPick: (value) => actions.setShape(field, value)
        })
      )
    ),

    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        button({
          label: d.confirmed.shape ? 'Continue' : 'These look right',
          variant: 'primary',
          iconName: 'arrow',
          disabled: [...SHAPE_FIELDS, ...PLAY_FIELDS].some((f) => !d[f]),
          onClick: () => actions.confirmShape()
        })
      ],
      { between: true, sticky: true }
    )
  );
}

/**
 * One card: the label above, then a button showing the chosen option's picture and name. The button opens the
 * list of options (a listbox it owns). `usual` is the option the game type defaults to, marked with `marker`.
 */
function shapeCard({ field, value, usual, marker, mine = false, only = null, onPick }) {
  const id = `g-shape-${(seq += 1)}`;
  const items = Object.entries(VALUE_LABELS[field]).filter(([v]) => !only || only.includes(v)).map(([v, text]) => ({ value: v, label: text }));
  const chosen = items.findIndex((o) => o.value === value);
  let active = Math.max(0, chosen);
  let open = false;
  let sheet = null;
  let rows = [];

  const current = items[chosen];
  const badge = (v) => (v === usual ? h('span', { class: 'g-option-marker g-shape-marker' }, marker) : null);

  const trigger = h(
    'button',
    {
      type: 'button',
      class: `g-shape-tile${current ? '' : ' is-empty'}`,
      dataset: { field },
      role: 'combobox',
      'aria-haspopup': 'listbox',
      'aria-controls': `${id}-list`,
      'aria-expanded': 'false',
      'aria-label': `${FIELD_LABELS[field]}: ${current ? current.label : 'not chosen'}. Change`,
      on: { click: toggle, keydown: onKey }
    },
    h('span', { class: 'g-shape-picture' }, current ? shapeIcon(field, current.value, 'g-shape-icon') : null),
    h('span', { class: 'g-shape-name' }, current ? current.label : 'Choose one'),
    current && !mine ? badge(current.value) : null
  );
  const root = h(
    'div',
    { class: 'g-shape-card' },
    h('span', { class: 'g-shape-label', id: `${id}-label` }, FIELD_LABELS[field]),
    trigger
  );

  function rowFor(item, index) {
    return h(
      'div',
      {
        id: `${id}-opt-${index}`,
        class: `g-shape-option${index === chosen ? ' is-chosen' : ''}${index === active ? ' is-active' : ''}`,
        role: 'option',
        'aria-selected': index === chosen ? 'true' : 'false',
        on: { pointerenter: () => setActive(index), click: () => choose(index) }
      },
      shapeIcon(field, item.value, 'g-shape-option-icon'),
      h('span', { class: 'g-shape-option-label' }, item.label),
      badge(item.value),
      index === chosen ? h('span', { class: 'g-shape-option-tick', 'aria-hidden': 'true' }, '✓') : null
    );
  }

  function toggle() {
    if (open) close(false);
    else openSheet();
  }

  function openSheet() {
    if (open) return;
    open = true;
    active = Math.max(0, chosen);
    sheet = h(
      'div',
      {
        id: `${id}-list`,
        class: 'g-shape-sheet',
        role: 'listbox',
        'aria-labelledby': `${id}-label`,
        on: { pointerdown: (e) => e.preventDefault() }
      },
      ...items.map(rowFor)
    );
    root.appendChild(sheet);
    rows = [...sheet.querySelectorAll('.g-shape-option')];
    document.addEventListener('pointerdown', onOutside, true);
    place();
    paint();
  }

  /* Open below the card if the list fits there, else above it if it fits under the site header. In a short window
   * (a laptop at 718px tall) neither fits, so the list opens over the card itself, nudged up to stay on screen, and
   * scrolls if even that is too short. Kept inside the window sideways. */
  function place() {
    root.classList.remove('is-above', 'is-right');
    sheet.style.maxHeight = '';
    sheet.style.top = '';
    const gap = 12;
    const header = document.querySelector('.sh-header, header');
    const ceiling = (header ? Math.max(0, header.getBoundingClientRect().bottom) : 0) + gap;
    const floor = window.innerHeight - gap;
    const box = trigger.getBoundingClientRect();
    const rootTop = root.getBoundingClientRect().top;
    const height = sheet.offsetHeight;
    if (height <= floor - box.bottom) {
      /* default: below */
    } else if (height <= box.top - ceiling) {
      root.classList.add('is-above');
    } else {
      const fit = Math.min(height, floor - ceiling);
      if (fit < height) sheet.style.maxHeight = `${Math.floor(fit)}px`;
      const top = Math.max(ceiling, Math.min(box.top, floor - fit));
      sheet.style.top = `${Math.round(top - rootTop)}px`;
    }
    if (box.left + sheet.offsetWidth > window.innerWidth - gap) root.classList.add('is-right');
    keepInView(rows[active]);
  }

  /* Scroll the list (never the page) so the highlighted row shows. */
  function keepInView(row) {
    if (!row || !sheet) return;
    if (row.offsetTop < sheet.scrollTop) sheet.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > sheet.scrollTop + sheet.clientHeight) sheet.scrollTop = row.offsetTop + row.offsetHeight - sheet.clientHeight;
  }

  function close(refocus) {
    if (!open) return;
    open = false;
    document.removeEventListener('pointerdown', onOutside, true);
    if (sheet && sheet.parentNode === root) root.removeChild(sheet);
    sheet = null;
    rows = [];
    paint();
    if (refocus) trigger.focus();
  }

  function onOutside(e) {
    if (!root.contains(e.target)) close(false);
  }

  function setActive(index) {
    if (index < 0 || index >= items.length || index === active) return;
    active = index;
    rows.forEach((row, i) => row.classList.toggle('is-active', i === index));
    keepInView(rows[index]);
    if (open) trigger.setAttribute('aria-activedescendant', `${id}-opt-${index}`);
  }

  function choose(index) {
    const item = items[index];
    if (!item) return;
    close(true);
    if (item.value === value) return;
    /* The screen is drawn again with the new choice: the new card for this field takes the focus back. */
    onPick(item.value);
    const again = document.querySelector(`.g-shape-tile[data-field="${field}"]`);
    if (again) again.focus();
  }

  function paint() {
    root.classList.toggle('is-open', open);
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) trigger.setAttribute('aria-activedescendant', `${id}-opt-${active}`);
    else trigger.removeAttribute('aria-activedescendant');
  }

  function onKey(e) {
    const key = e.key;
    if (!open) {
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
        e.preventDefault();
        openSheet();
      }
      return;
    }
    if (key === 'ArrowDown' || key === 'ArrowRight') { e.preventDefault(); setActive(stepped(active, 1, items.length)); return; }
    if (key === 'ArrowUp' || key === 'ArrowLeft') { e.preventDefault(); setActive(stepped(active, -1, items.length)); return; }
    if (key === 'Home') { e.preventDefault(); setActive(0); return; }
    if (key === 'End') { e.preventDefault(); setActive(items.length - 1); return; }
    if (key === 'Enter' || key === ' ') { e.preventDefault(); choose(active); return; }
    if (key === 'Escape') { e.preventDefault(); close(true); return; }
    if (key === 'Tab') { close(false); return; }
    if (key && key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const at = nextMatch(items.map((o) => o.label), key, active);
      if (at >= 0) setActive(at);
    }
  }

  return root;
}
