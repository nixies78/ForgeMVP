/**
 * Screen 3 — Game type: "Which one exactly?"
 *
 * Every game type in the chosen category is listed, so the page shows the full range of options - not only the
 * ones the guide can already build. The ones without content yet wear one small spanner in the corner ("Under
 * maintenance: not built yet"). While the owner tests (ALLOW_UNBUILT_TYPES in content.js) they can be picked by
 * everyone; with the switch off they cannot be picked outside dev mode. Which ones work is the content
 * library's call (library decision 4: a design document only for reviewed entries), the same rule that decided
 * what was offered before; it just no longer hides the rest.
 *
 * The tiles are the category screen's compact format: picture and name, with the description as the tooltip.
 * Working ones first, in v1's order (researched, then drafts, then "Just give me the basics", so the fallback is
 * never mistaken for a researched entry), then the ones under maintenance in the same order.
 *
 * Dev mode keeps its old meaning: everything can be picked, drafts included, so a developer can reach the work in
 * progress. The maintenance sign still shows there, so the page looks the same as everyone else's.
 */

import { h, frag, icon } from '../dom.js';
import { gameTypesInCategory, category as findCategory } from '../data.js';
import { ALLOW_UNBUILT_TYPES, UI } from '../content.js';
import { button, buttonRow, eyebrow, pageTitle, paragraph } from '../render/ui.js';
import { offeredIds } from '../../design-record.js';
import { gameTypeIcon } from '../choice-icon.js';

export const MAINTENANCE_LABEL = 'Under maintenance';
export const MAINTENANCE_TIP = 'Under maintenance: not built yet';
const BASICS_NOTE = 'Essentials only';
const BASICS_HELP = 'The essential devices for this category, with no game-type-specific advice. Shape the rest as you build.';

export function renderGameType(ctx) {
  const { data, state, actions } = ctx;
  const cat = findCategory(data, state.categoryKey);
  /* What works is what the content library can build a design document for, judged as it would be with dev mode
   * off. Without the library loaded, nothing is held back. */
  const working = ctx.lib ? offeredIds(ctx.lib, { devMode: false, dataset: data }).gameTypes : null;
  const isWorking = (t) => !working || working.has(t.key);
  const all = gameTypesInCategory(data, state.categoryKey, true);
  const types = [...all.filter(isWorking), ...all.filter((t) => !isWorking(t))];

  /* One pick per drawn screen: the next screen is drawn when the address changes, a moment after the click. */
  let leaving = false;

  return frag(
    eyebrow('Step 2 of 3'),
    pageTitle('Which one exactly?'),

    h(
      'div',
      { class: 'g-cat-grid g-type-grid' },
      ...types.map((type) => {
        const maintenance = !isWorking(type);
        /* Unbuilt ones can be picked while ALLOW_UNBUILT_TYPES is on (the owner testing), and always in dev mode. */
        const locked = maintenance && !state.devMode && !ALLOW_UNBUILT_TYPES;
        const selected = state.gameTypeKey === type.key;
        const about = [maintenance ? `${MAINTENANCE_TIP}.` : '', type.is_custom ? BASICS_HELP : type.description]
          .filter(Boolean)
          .join(' ');
        return h(
          'button',
          {
            type: 'button',
            class: `g-cat-tile${selected ? ' is-selected' : ''}${maintenance ? ' is-maintenance' : ''}`,
            'aria-pressed': selected ? 'true' : 'false',
            ...(locked ? { 'aria-disabled': 'true' } : {}),
            title: about,
            on: {
              click: (event) => {
                /* A tile under maintenance is not a way on: it says so and stays put. */
                if (locked || leaving) return;
                leaving = true;
                event.currentTarget.classList.add('is-selected');
                actions.chooseGameType(type.key);
              }
            }
          },
          gameTypeIcon(type.key, 'g-cat-icon'),
          h('span', { class: 'g-cat-name' }, type.label),
          maintenance ? maintenanceSign() : null,
          type.is_custom ? h('span', { class: 'g-cat-flag' }, BASICS_NOTE) : null,
          h('span', { class: 'g-sr-only' }, `. ${about}`),
          h('span', { class: 'g-cat-tick', 'aria-hidden': 'true' }, '✓')
        );
      })
    ),

    state.devMode && !ALLOW_UNBUILT_TYPES ? paragraph('Dev mode is on: the game types under maintenance can be picked too.') : null,

    /* Every step of the wizard carries its own way back (architecture spec v2). Home is the one screen
     * without one, because there is nothing before it. */
    buttonRow([button({ label: UI.back, iconName: 'arrowLeft', onClick: () => actions.back() })], { sticky: true })
  );
}

/** The sign on a tile with no content yet: one small spanner in the top-right corner, with a tooltip. */
function maintenanceSign() {
  return h('span', { class: 'g-maint', role: 'img', 'aria-label': MAINTENANCE_TIP, title: MAINTENANCE_TIP }, icon('wrench', 16));
}
