/**
 * Screen - "What is it about?" (2026-12-21, the tested lists, world-lists.js; the hub's ArtStyles_QuestionFlow page 4).
 *
 * One or two of the 65 themes: pirates, zombies, cooking, team sports... They decide the enemies, props and characters in the
 * starter pack. Our best guesses come first (the AI's, the place the creator picked, the setting's own games), then every theme
 * by group: a row of group buttons and that group's picture cards, on the page itself. Themes too grown-up for the game's age
 * rating are not offered. A theme ticked on the review screen skips this page.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, choice, eyebrow, lead, pageTitle } from '../render/ui.js';
import { settingArt } from './setting.js';
import { MAX_THEMES, suggestedThemes, themeGroupsFor, themeList, worldOf } from '../../world-lists.js';
import { recordFromState } from '../state.js';

export function renderTheme(ctx) {
  const { state, actions, lib } = ctx;
  const w = worldOf(lib);
  const record = recordFromState(state);
  const picked = themeList(state.design.themes);
  const guesses = suggestedThemes(lib, { ...record, themes: '' }, ((state.design.worldGuess || {}).themes) || []);
  const groups = themeGroupsFor(lib, record);
  const first = picked[0] || guesses[0];
  const openId = groups.some((g) => g.id === state.themeGroup) ? state.themeGroup : (groups.find((g) => g.themes.includes(first)) || groups[0] || {}).id;
  const open = groups.find((g) => g.id === openId);
  const card = (id) => {
    const t = w.themes[id];
    return choice({
      label: t.label,
      description: t.line,
      meta: t.examples.length ? `Like ${t.examples.slice(0, 2).join(', ')}` : undefined,
      art: { src: settingArt(t.icon) },
      selected: picked.includes(id),
      onSelect: () => actions.toggleTheme(id)
    });
  };
  const chosenLine = picked.length
    ? `Chosen: ${picked.map((id) => w.themes[id].label).join(' and ')}.${picked.length >= MAX_THEMES ? ' Pick another to swap out the first.' : ' You can pick one more.'}`
    : `Pick one or two.`;
  return frag(
    eyebrow('What it is about'),
    pageTitle('What is it about?', { className: 'is-oneline' }),
    lead('Pirates, zombies, cooking, team sports: the theme decides the enemies, the props and the characters in your starter pack.'),
    guesses.length
      ? frag(h('h2', { class: 'g-world-section' }, 'Our best guesses'), h('div', { class: 'g-setting-grid g-theme-guesses', 'data-guesses': guesses.join(' ') }, ...guesses.map(card)))
      : null,
    h('h2', { class: 'g-world-section' }, 'Every theme'),
    h(
      'div',
      { class: 'g-chips g-theme-groups', role: 'group', 'aria-label': 'Groups of themes' },
      ...groups.map((g) =>
        h('button', {
          type: 'button',
          class: `g-chip${g.id === openId ? ' is-on' : ''}`,
          'aria-pressed': g.id === openId ? 'true' : 'false',
          'data-group': g.id,
          on: { click: () => actions.openThemeGroup(g.id) }
        }, g.label, h('span', { class: 'g-kind-count' }, ` ${g.themes.length}`))
      )
    ),
    open ? h('div', { class: 'g-setting-grid g-theme-cards' }, ...open.themes.map(card)) : null,
    h('p', { class: 'g-meta-line g-theme-chosen', 'aria-live': 'polite' }, chosenLine),
    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        button({ label: 'Not sure yet', variant: 'quiet', onClick: () => actions.confirmThemes({ none: true }) }),
        button({ label: 'Continue', variant: 'primary', iconName: 'arrow', disabled: !picked.length, onClick: () => actions.confirmThemes() })
      ],
      { sticky: true }
    )
  );
}
