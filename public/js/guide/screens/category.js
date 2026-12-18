/**
 * Screen 2 — Category: "What type of game do you want to make?"
 *
 * The owner asked for this to be small and quick to decide: each category is a compact tile with its picture
 * and its name, two rows of three on a laptop, and nothing else - no subtitle, no description sentence, no
 * counts. What the cards used to say is not lost: the description and the counts of what is behind a category
 * are the tile's tooltip and part of its accessible name, for anyone who wants them.
 *
 * The one count that is a warning stays on the face. v1 marked the "Just give me the basics" entries as live,
 * which made categories with no researched types look as complete as the rest (UEFN_GUIDE_V2_HANDOFF.md, Part 7
 * item 3), so a category with no researched type still says "Basics only". Outside dev mode such a category is
 * not offered at all, so the mark is only seen with dev mode on.
 */

import { h, frag, plural } from '../dom.js';
import { categorySummaries } from '../data.js';
import { UI } from '../content.js';
import { button, buttonRow, eyebrow, pageTitle, paragraph } from '../render/ui.js';
import { offeredIds } from '../../design-record.js';
import { categoryIcon } from '../choice-icon.js';

export function renderCategory(ctx) {
  const { data, state, actions } = ctx;
  /* Outside dev mode a category is offered only when the content library can build a design document for
   * one of its game types (library decision 4: reviewed entries only). */
  const offered = ctx.lib ? offeredIds(ctx.lib, { devMode: state.devMode, dataset: data }).gameTypes : null;
  const summaries = categorySummaries(data, state.devMode)
    .filter((c) => c.visible)
    .filter((c) => state.devMode || !offered || [...offered].some((key) => data.gameTypes[key].category === c.id));

  /* One pick per drawn screen: the next screen is drawn when the address changes, a moment after the click,
   * and the second click of a double-click can land before it. */
  let leaving = false;

  return frag(
    eyebrow('Step 1 of 3'),
    pageTitle('What type of game do you want to make?', { className: 'is-oneline' }),

    h(
      'div',
      { class: 'g-cat-grid' },
      ...summaries.map((cat) => {
        const selected = state.categoryKey === cat.id;
        const about = categoryAbout(cat);
        return h(
          'button',
          {
            type: 'button',
            class: `g-cat-tile${selected ? ' is-selected' : ''}`,
            'aria-pressed': selected ? 'true' : 'false',
            title: about,
            on: {
              click: (event) => {
                if (leaving) return;
                leaving = true;
                event.currentTarget.classList.add('is-selected');
                actions.chooseCategory(cat.id);
              }
            }
          },
          categoryIcon(cat.id, 'g-cat-icon'),
          h('span', { class: 'g-cat-name' }, cat.label),
          cat.baselineOnly ? h('span', { class: 'g-cat-flag' }, 'Basics only') : null,
          /* What the tooltip says, for a screen reader: read after the name. */
          h('span', { class: 'g-sr-only' }, `. ${about}`),
          h('span', { class: 'g-cat-tick', 'aria-hidden': 'true' }, '✓')
        );
      })
    ),

    state.devMode
      ? paragraph(
          `Dev mode is on: all ${plural(data.gameTypeKeys.length, 'game type')} are listed, including the ${data.draftCount} that have not been researched yet.`
        )
      : h(
          'p',
          { class: 'g-meta-line' },
          UI.visibleWithDevModeOff,
          ' ',
          h(
            'button',
            {
              class: 'g-linkbtn',
              type: 'button',
              on: { click: () => actions.setDevMode(true) }
            },
            'Turn on dev mode'
          )
        ),

    /* Every step of the wizard carries its own way back (architecture spec v2); Home does not, because
     * there is nothing before it. */
    buttonRow([button({ label: UI.back, iconName: 'arrowLeft', onClick: () => actions.back() })], { sticky: true })
  );
}

/**
 * What the card used to say on its face, now its tooltip and part of its accessible name: the description,
 * then what is behind the category - how much is researched, how much is still a draft, and how many game
 * types and basics entries it holds. Provenance, not a call to action.
 */
export function categoryAbout(cat) {
  const counts = [];
  if (cat.researched) counts.push(`${cat.researched} researched`);
  if (cat.baselineOnly) counts.push('basics only: no game type here has been researched yet');
  if (cat.drafts && cat.researched) counts.push(`${cat.drafts} drafts`);
  counts.push(plural(cat.total, 'game type'));
  if (cat.custom) counts.push(`${cat.custom} basics`);
  return [cat.description, counts.join(' · ')].filter(Boolean).join(' ');
}
