/**
 * Screen - Tone: how the game feels to play (design record C2).
 *
 * 2026-12-06, Edward approved support/tone-proposal.md: 19 tones (the 13 reviewed ones plus six drafted), shown on
 * one page as five labelled rows (tone-families.json), one tone per game. Each tone is a compact tile, its picture
 * and its name; the one-line description shows under the rows for the tile under the pointer or keyboard focus,
 * the way the experience screen does it. The game type's usual tone (a best guess for a type not reviewed yet) sits
 * at the top with "Use this", so accepting it is one click, and is marked in its row too.
 *
 * The list is the guide's own (offeredIds().toneChoices): drafted tones included. The randomiser's hook reel still
 * reads the reviewed tones only (offeredIds().tones) and is unchanged.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, pageTitle } from '../render/ui.js';
import { offeredIds, typeDefaults } from '../../design-record.js';
import { toneIcon, toneFamilyIcon } from '../choice-icon.js';
import { descTag } from '../../look-direction.js';
import { wordsBox, fromTag } from './direction.js';

export function renderTone(ctx) {
  const { data, state, actions, lib } = ctx;
  const choices = offeredIds(lib, { devMode: state.devMode, dataset: data }).toneChoices;
  const defaults = typeDefaults(lib, state.gameTypeKey) || {};
  const usualId = choices.has(defaults.tone) ? defaults.tone : null;
  const usual = usualId ? lib.tone[usualId] : null;
  const guessWord = defaults.inferred ? 'Best guess' : 'Usual';
  const typeName = ((lib.gameType || {})[state.gameTypeKey] || {}).label || (data.gameTypes[state.gameTypeKey] || {}).label || 'this game type';
  const chosen = state.design.confirmed.tone ? state.design.tone : null;
  const toneTag = !chosen && state.design.tone && lib.tone[state.design.tone] ? descTag(state.design, 'tone') : null;

  const families = (lib.toneFamilies || []).length
    ? lib.toneFamilies.map((f) => ({ ...f, tones: f.tones.filter((id) => choices.has(id)) })).filter((f) => f.tones.length)
    : [{ id: 'all', label: 'Tones', tones: [...choices] }];

  const prompt = 'Point at a tone to read what it means.';
  const explainOf = (entry) => `${entry.label}: ${entry.parts.pillar.line}`;
  const current = chosen && lib.tone[chosen] ? lib.tone[chosen] : null;
  const line = h('p', { class: 'g-tone-explain', id: 'g-tone-explain', 'aria-live': 'polite' }, current ? explainOf(current) : prompt);
  const rest = () => (line.textContent = current ? explainOf(current) : prompt);

  /* One pick per drawn screen, as on the other tile screens. */
  let leaving = false;
  const pick = (id, tile) => {
    if (leaving) return;
    leaving = true;
    if (tile) tile.classList.add('is-selected');
    actions.chooseTone(id);
  };

  const tile = (entry) => {
    const isChosen = entry.id === chosen;
    const node = h(
      'button',
      {
        type: 'button',
        class: `g-tone-tile${isChosen ? ' is-selected' : ''}`,
        'aria-pressed': isChosen ? 'true' : 'false',
        'aria-describedby': 'g-tone-explain',
        'data-tone': entry.id,
        on: {
          mouseenter: () => (line.textContent = explainOf(entry)),
          focus: () => (line.textContent = explainOf(entry)),
          mouseleave: rest,
          blur: rest,
          click: () => pick(entry.id, node)
        }
      },
      toneIcon(entry),
      h('span', { class: 'g-tone-name' }, entry.label),
      entry.id === usualId ? h('span', { class: 'g-tone-usual' }, guessWord) : null,
      h('span', { class: 'g-sr-only' }, `. ${entry.parts.pillar.line}`)
    );
    return node;
  };

  return frag(
    eyebrow('Tone'),
    pageTitle('How should it feel to play?', { className: 'is-oneline' }),
    /* The feeling in the creator's own words first (2026-12-14, the design council): kept as written, beside the tone. */
    wordsBox({
      id: 'g-feel',
      label: 'In your own words (optional)',
      hint: 'How should a player feel? For example: cosy, until the lights go out.',
      value: state.design.feelText,
      tag: descTag(state.design, 'feelText'),
      rows: 2,
      onInput: (v) => actions.setDirectionText('feelText', v)
    }),
    toneTag
      ? h('p', { class: 'g-words-hint' }, fromTag(toneTag), ` Your description reads as “${lib.tone[state.design.tone].label}”. Pick it, or another.`)
      : null,
    usual
      ? h(
          'div',
          { class: 'g-tone-guess' },
          toneIcon(usual, 'g-tone-guess-icon'),
          h(
            'div',
            { class: 'g-tone-guess-text' },
            h('span', { class: 'g-tone-guess-kicker' }, `${guessWord} for ${typeName}`),
            h('span', { class: 'g-tone-guess-name' }, usual.label),
            h('span', { class: 'g-tone-guess-line' }, usual.parts.pillar.line)
          ),
          button({ label: 'Use this', variant: 'primary', iconName: 'arrow', onClick: () => pick(usual.id, null) })
        )
      : null,
    h(
      'div',
      { class: 'g-tone-families', role: 'group', 'aria-label': 'Tones' },
      ...families.map((f) =>
        h(
          'section',
          { class: 'g-tone-family', 'aria-labelledby': `g-tone-family-${f.id}` },
          h('h2', { class: 'g-tone-family-label', id: `g-tone-family-${f.id}` }, toneFamilyIcon(f.id), h('span', {}, f.label)),
          h('div', { class: 'g-tone-row' }, ...f.tones.map((id) => tile(lib.tone[id])))
        )
      )
    ),
    line,
    buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })], { sticky: true })
  );
}
