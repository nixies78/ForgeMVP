/**
 * Screen - "Your starter pack" (#/starter), 2026-12-21 (the tested lists, world-lists.js; the hub's ArtStyles_QuestionFlow
 * page 9). Right after Assets, shown to everyone once and quick to skip.
 *
 * About 26 named pieces in five groups (places, props, enemies, characters, screens and HUD), taken from the setting, the
 * themes and the kind of game's gameplay kit, all built on the asset base of the art style. Each has a Swap button that puts
 * the next piece from the same group in its place; up to five swaps. The pack and the swaps go into the design document.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { MAX_SWAPS, kitOf, starterPack, styleBaseOf, swapList, settingById, themeById, themeList, worldSettingOf } from '../../world-lists.js';
import { recordFromState } from '../state.js';

export function renderStarter(ctx) {
  const { state, actions, lib } = ctx;
  const record = recordFromState(state);
  const pack = starterPack(lib, record);
  const used = swapList(state.design.starterSwaps).length;
  const left = MAX_SWAPS - used;
  const setting = settingById(lib, worldSettingOf(lib, record));
  const themes = themeList(record.themes).map((id) => themeById(lib, id)).filter(Boolean);
  const kit = kitOf(lib, record);
  const base = styleBaseOf(lib, record.artStyle);
  const from = [setting && setting.label, ...themes.map((t) => t.label), kit && kit.label].filter(Boolean);
  const tile = (item) =>
    h(
      'li',
      { class: 'g-starter-item', 'data-item': item.id },
      h('span', { class: 'g-starter-name' }, item.name),
      h('span', { class: 'g-starter-from' }, item.from),
      button({ label: 'Swap', variant: 'quiet', disabled: left <= 0, title: left <= 0 ? 'You have used all five swaps' : `Swap ${item.name} for another`, onClick: () => actions.swapStarter(item.id) })
    );
  return frag(
    eyebrow('About you · Starter pack'),
    pageTitle('Your starter pack'),
    lead('The pieces we would start your game with. Swap any you do not want for another from the same group; everything can still change later.'),
    h('p', { class: 'g-meta-line g-starter-basis' },
      from.length ? `From: ${from.join(' + ')}.` : '',
      base ? ` Every piece is made in one look: ${base.baseLabel}.` : ''),
    h('p', { class: 'g-starter-left', 'aria-live': 'polite' }, left > 0 ? `${left} of ${MAX_SWAPS} swaps left` : 'All five swaps used'),
    ...pack.map((g) => h('section', { class: 'g-starter-group', 'data-group': g.id }, h('h2', { class: 'g-world-section' }, g.label), h('ul', { class: 'g-starter-grid' }, ...g.items.map(tile)))),
    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        button({ label: 'Skip', variant: 'quiet', onClick: () => actions.confirmStarter() }),
        button({ label: 'Use this pack', variant: 'primary', iconName: 'arrow', onClick: () => actions.confirmStarter() })
      ],
      { sticky: true }
    )
  );
}
