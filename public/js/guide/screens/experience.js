/**
 * Screen 8 — Experience: asked fresh every session, never saved with the game.
 *
 * One level actually changes anything: only "Complete beginner" inserts the Basic Navigation step.
 * v1 promised advanced material to the other three and delivered it to nobody, so the wording here
 * describes what each option does, and the screen says so in one line (UEFN_GUIDE_V2_HANDOFF.md, Part 9
 * item 8 — recorded as still open, not silently fixed).
 *
 * The owner asked for a simpler, more visual screen than four large text cards and a paragraph: one row of
 * four small picture tiles that reads left to right as levels (a sprout, a pawn on a ladder, a pawn beside the
 * house it built, a crowned pawn on a tower), each with a short label and level dots. What a level means is one
 * line under the row, for the tile under the pointer or keyboard focus, or the one chosen. Picking a tile moves
 * straight on, like the questions, with no pause; the tile is marked as it goes, and a second click is ignored.
 */

import { h, frag } from '../dom.js';
import { EXPERIENCE_LEVELS, EXPERIENCE_HONESTY_NOTE, EXPERIENCE_SUBTITLE } from '../content.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { experienceIcon } from '../choice-icon.js';

const PROMPT = 'Pick the one closest to you.';
const explain = (level) => `${level.label}: ${level.description} ${level.effect}`;

export function renderExperience(ctx) {
  const { state, actions } = ctx;
  const chosen = EXPERIENCE_LEVELS.find((l) => l.id === state.experienceLevel) || null;

  /* The line under the row. It is a live region, so a screen reader hears it as focus moves along the tiles. */
  const line = h('p', { class: 'g-xp-explain', 'aria-live': 'polite' }, chosen ? explain(chosen) : PROMPT);
  const rest = () => (line.textContent = chosen ? explain(chosen) : PROMPT);
  let leaving = false;

  const tiles = EXPERIENCE_LEVELS.map((level, index) => {
    const tile = h(
      'button',
      {
        type: 'button',
        class: `g-xp-tile${chosen === level ? ' is-selected' : ''}`,
        'aria-pressed': chosen === level ? 'true' : 'false',
        'aria-describedby': 'g-xp-explain',
        on: {
          mouseenter: () => (line.textContent = explain(level)),
          focus: () => (line.textContent = explain(level)),
          mouseleave: rest,
          blur: rest,
          click: () => {
            /* One pick, one move: the next screen is drawn when the address changes, a moment later, and the second
             * click of a double-click can land before that. The tile is marked so the pick shows while it goes. */
            if (leaving) return;
            leaving = true;
            tile.classList.add('is-selected');
            actions.chooseExperience(level.id);
          }
        }
      },
      experienceIcon(level.id),
      h('span', { class: 'g-xp-label' }, level.label),
      /* Level dots: the row is a scale, and the dots say so without words (hidden: the label already does). */
      h(
        'span',
        { class: 'g-xp-dots', 'aria-hidden': 'true' },
        ...EXPERIENCE_LEVELS.map((_, i) => h('span', { class: i <= index ? 'is-on' : '' }))
      ),
      h('span', { class: 'g-xp-tick', 'aria-hidden': 'true' }, '✓')
    );
    return tile;
  });
  line.id = 'g-xp-explain';

  return frag(
    eyebrow('About you · 1 of 4'),
    pageTitle("What's your experience level with UEFN?"),
    lead(EXPERIENCE_SUBTITLE),
    h('div', { class: 'g-xp-row', role: 'group', 'aria-label': 'Experience level, from beginner to expert' }, ...tiles),
    line,
    h('p', { class: 'g-meta-line g-small' }, EXPERIENCE_HONESTY_NOTE),
    buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })], { sticky: true })
  );
}
