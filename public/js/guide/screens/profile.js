/**
 * Screens - "About you", steps 2 to 4: who is building it (#/team), how the game logic is made (#/logic) and how the
 * assets are made (#/assets). The last two replaced the single flat AI question on 2026-12-06
 * (Edward: ask how they want to program the logic and how they want to create the assets, with AI as one choice in each).
 *
 * 2026-12-06, Edward: "in the about you, it should ask firstly what your level is. Secondly, if you're working in a
 * team. Thirdly, it should ask you how much AI you want to use. And if it is none, that should be the first
 * selection." Step 1 is the experience screen (screens/experience.js); these two use the same picture tiles.
 *
 * The values are the design record's (design-record.js VALUE_LABELS team, logicBy and assetsBy), the same ones the design
 * document's dropdowns use, so a pick here and a pick there are one choice. Until the creator picks, the record
 * holds a best guess (one builder; devices or Verse; Fortnite's own assets), marked "Best guess" on its tile, not shown as chosen. Picking a tile
 * moves straight on, like the experience tiles. "Time available" stays on the document with its own best guess.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { profileIcon } from '../choice-icon.js';
import { VALUE_LABELS } from '../../design-record.js';
import { TEAM_CHOICES } from '../../project-scope.js';

export const PROFILE_SCREENS = {
  team: {
    field: 'team',
    step: 2,
    title: 'Who is building it?',
    lead: 'It sets how big a game the plan aims for and how long it should take.',
    prompt: 'Pick the one that fits.',
    lines: {
      solo: "You're building it on your own.",
      '2-3': 'A team, with the jobs split up and shared source control.'
    }
  },
  logic: {
    field: 'logicBy',
    step: 3,
    title: 'How do you want to program the game logic?',
    lead: 'It decides which tips the build steps offer for the devices and the code.',
    prompt: 'Pick the one closest to how you work.',
    lines: {
      devices: 'Devices only. You wire up what Fortnite already provides and write no Verse.',
      verse: 'You write the Verse code yourself, with devices where they help.',
      mcp: 'An AI assistant works in UEFN through the MCP, helping with devices and Verse. You steer.',
      ai: 'AI writes the logic, and you check what it makes.',
      mix: 'AI writes some of it and you write the rest yourself.'
    }
  },
  assets: {
    field: 'assetsBy',
    step: 4,
    title: 'How do you want to create the assets?',
    lead: 'Props, textures, icons and sounds. It decides which tips the look step offers.',
    prompt: 'Pick the one closest to how you work.',
    lines: {
      fortnite: "Only what Fortnite and Epic's own libraries and brand templates provide.",
      bought: 'You buy assets or import your own, and use no Fortnite ones.',
      'fortnite-plus': "Fortnite and Epic's assets, plus some you buy or import.",
      ai: 'AI creates the assets, and you check what it makes and that you may use it.',
      'mix-ai': 'AI makes some, and the rest come from Fortnite and the brand.'
    }
  }
};

export const renderTeam = (ctx) => renderProfile(ctx, PROFILE_SCREENS.team);
export const renderLogic = (ctx) => renderProfile(ctx, PROFILE_SCREENS.logic);
export const renderAssets = (ctx) => renderProfile(ctx, PROFILE_SCREENS.assets);

function renderProfile(ctx, screen) {
  const { state, actions } = ctx;
  const d = state.design;
  const { field } = screen;
  const confirmed = Boolean((d.confirmed || {})[field]);
  const value = d[field] || null;
  const chosen = confirmed ? value : null;
  const guess = confirmed ? null : value;
  const options = Object.entries(VALUE_LABELS[field]).filter(([id]) => field !== 'team' || TEAM_CHOICES.includes(id)).map(([id, label]) => ({ id, label, line: screen.lines[id] || '' }));
  const explain = (o) => `${o.label}: ${o.line}`;
  const current = options.find((o) => o.id === chosen) || null;

  const line = h('p', { class: 'g-xp-explain', id: `g-${field}-explain`, 'aria-live': 'polite' }, current ? explain(current) : screen.prompt);
  const rest = () => (line.textContent = current ? explain(current) : screen.prompt);
  let leaving = false;

  const tiles = options.map((o) => {
    const isChosen = o.id === chosen;
    const tile = h(
      'button',
      {
        type: 'button',
        class: `g-xp-tile${isChosen ? ' is-selected' : ''}`,
        'aria-pressed': isChosen ? 'true' : 'false',
        'aria-describedby': `g-${field}-explain`,
        on: {
          mouseenter: () => (line.textContent = explain(o)),
          focus: () => (line.textContent = explain(o)),
          mouseleave: rest,
          blur: rest,
          click: () => {
            if (leaving) return;
            leaving = true;
            tile.classList.add('is-selected');
            actions.chooseProfile(field, o.id);
          }
        }
      },
      profileIcon(field, o.id),
      h('span', { class: 'g-xp-label' }, o.label),
      o.id === guess ? h('span', { class: 'g-option-marker g-guess' }, 'Best guess') : null,
      h('span', { class: 'g-xp-tick', 'aria-hidden': 'true' }, '✓')
    );
    return tile;
  });

  return frag(
    eyebrow(`About you · ${screen.step} of 4`),
    pageTitle(screen.title, { className: 'is-oneline' }),
    lead(screen.lead),
    h('div', { class: `g-xp-row g-xp-row-${options.length}`, role: 'group', 'aria-label': screen.title }, ...tiles),
    line,
    buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })], { sticky: true })
  );
}
