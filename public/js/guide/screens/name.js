/**
 * Screen - Name your game: the last step before the design document.
 *
 * 2026-12-05, Edward: "a page that was just to give your game a name, and then it'd have a suggestion of names
 * underneath it ... One silly, one serious, like one epic ... or allow them to write it in."
 *
 * One big text box, and under it three suggestions (Silly, Serious, Epic) from the name banks
 * (public/data/library/name-banks.json, read through public/js/name-banks.js). Clicking one puts it in the box,
 * where it can still be changed. "Show me others" moves all three on; a tone does not repeat a name until its
 * pool is used up. "Skip, name it later" goes on with no name (shown while the box is empty); the design
 * document keeps its own Game name box, the same name, with "Try X instead" from the same banks.
 */

import { h, frag, icon } from '../dom.js';
import { button, eyebrow, lead, pageTitle } from '../render/ui.js';
import { nameToneIcon } from '../choice-icon.js';
import { MAX_NAME, suggestionsFor } from '../../name-banks.js';
import { recordFromState } from '../state.js';

/** The box and the three ideas: the whole of the name page, and the last page of the design walk. `empty(yes)` is told as the box fills and empties. */
export function nameParts(ctx, { submit, empty }) {
  const { state, actions } = ctx;
  const d = state.design;
  const round = d.nameRound || 0;
  const ideas = suggestionsFor(ctx.nameBanks, recordFromState(state), round);
  const current = String(state.gameName || '');

  const input = h('input', {
    type: 'text',
    id: 'g-name-input',
    class: 'g-input g-name-input',
    maxlength: String(MAX_NAME),
    value: current,
    placeholder: 'Type a name',
    autocomplete: 'off',
    spellcheck: 'false',
    'aria-label': 'Game name',
    'aria-describedby': 'g-name-help'
  });
  const help = h('p', { class: 'g-name-help', id: 'g-name-help', 'aria-live': 'polite' }, 'You can change it later, beside the design document.');

  const sync = () => empty(!input.value.trim());
  const send = () => {
    if (!input.value.trim()) {
      help.textContent = 'Type a name or pick one of the ideas, or skip for now.';
      input.focus();
      return;
    }
    submit();
  };
  input.addEventListener('input', () => {
    actions.typeName(input.value);
    sync();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      send();
    }
  });
  sync();

  const cards = ideas.map((idea) => {
    const chosen = idea.name === current.trim();
    const card = h(
      'button',
      {
        type: 'button',
        class: `g-name-idea is-${idea.tone}${chosen ? ' is-selected' : ''}`,
        'aria-pressed': chosen ? 'true' : 'false',
        'aria-label': `${idea.label}: ${idea.name}. Put this name in the box`
      },
      nameToneIcon(idea.tone),
      h('span', { class: 'g-name-tone' }, idea.label),
      h('span', { class: 'g-name-text' }, idea.name)
    );
    card.addEventListener('click', () => actions.pickName(idea.name));
    return card;
  });

  const others = h(
    'button',
    { type: 'button', class: 'g-linkbtn g-name-shuffle', id: 'g-name-shuffle', on: { click: () => actions.shuffleNames() } },
    icon('shuffle', 16),
    h('span', {}, 'Show me others')
  );

  /* After a pick the box takes the focus with the cursor at the end, ready to change a word; after a shuffle
   * the focus stays on the shuffle, so a keyboard user can keep pressing it. */
  const focus = state.nameFocus;
  state.nameFocus = null;
  if (focus === 'input' || (focus === null && !current)) {
    setTimeout(() => {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }, 0);
  } else if (focus === 'shuffle') {
    setTimeout(() => others.focus(), 0);
  }

  const nodes = [
    h('div', { class: 'g-name-box' }, input, help),
    ideas.length
      ? h(
          'section',
          { class: 'g-name-ideas', 'aria-label': 'Name ideas' },
          h('div', { class: 'g-name-ideas-head' }, h('span', { class: 'g-name-ideas-title' }, 'Ideas for this game'), others),
          h('div', { class: 'g-name-ideas-row' }, ...cards)
        )
      : null
  ].filter(Boolean);
  return { nodes, send };
}

export function renderName(ctx) {
  const { actions } = ctx;
  const skip = button({ label: 'Skip, name it later', variant: 'quiet', onClick: () => actions.finishNaming({ skip: true }) });
  const go = button({ label: 'Use this name', variant: 'primary', iconName: 'arrow', onClick: () => send() });
  const { nodes, send } = nameParts(ctx, { submit: () => actions.finishNaming({ skip: false }), empty: (yes) => { skip.hidden = !yes; go.hidden = yes; } });
  return frag(
    eyebrow('Name'),
    pageTitle('Name your game', { className: 'is-oneline' }),
    lead('Write your own, or start from one of the ideas below.'),
    ...nodes,
    /* is-sticky: this row, the setting screen's, and every buttonRow that closes a step are the app's pinned
     * footers (guide.css). This one is built by hand rather than by buttonRow because the name field is a card
     * of its own above it and the row carries the Skip/Use pair, not only the two buttons. */
    h('div', { class: 'g-name-foot is-sticky' }, button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }), h('span', { class: 'g-name-foot-gap' }), skip, go)
  );
}
