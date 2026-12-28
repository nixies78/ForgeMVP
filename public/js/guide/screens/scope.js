/**
 * Screen - Before you start: why are you making this game? (#/scope, 2026-12-10, project-scope.js)
 *
 * Asked first, because the answer decides how deep the rest goes: a game jam gets a short brief and the fewest questions,
 * a studio production the full document with a production plan. One page:
 *   - why it is being made (eight cards; one tap fills best guesses for the rest);
 *   - how long there is, and who is making it (rows of pills, the guesses marked "Best guess").
 * How deep the design goes follows from those (project-scope.js depthFor). It is not shown or asked here (2026-12-28, Edward); a saved
 * game with a depth picked by hand keeps it.
 * Continue goes to the first question.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { VALUE_LABELS } from '../../design-record.js';
import { scopeIcon } from '../choice-icon.js';
import { PURPOSES, TIMELINES, TEAM_CHOICES, purposeOf } from '../../project-scope.js';

export function renderScope(ctx) {
  const { state, actions } = ctx;
  const d = state.design;
  const c = d.confirmed || {};
  const p = purposeOf(d.purpose);
  const guess = (picked) => (p && !picked ? h('span', { class: 'g-option-marker g-guess' }, 'Best guess') : null);

  const purposeCards = h(
    'div',
    { class: 'g-scope-grid', role: 'group', 'aria-label': 'Why you are making it' },
    ...PURPOSES.map((x) =>
      h(
        'button',
        {
          type: 'button',
          class: `g-scope-card${d.purpose === x.id ? ' is-selected' : ''}`,
          'aria-pressed': d.purpose === x.id ? 'true' : 'false',
          'data-id': x.id,
          on: { click: () => actions.chooseScope('purpose', x.id) }
        },
        scopeIcon(x.id),
        h('span', { class: 'g-scope-card-text' }, h('span', { class: 'g-scope-card-name' }, x.label), h('span', { class: 'g-scope-card-line' }, x.line))
      )
    )
  );

  const pills = (label, field, options, picked) =>
    h(
      'div',
      { class: 'g-scope-row', role: 'group', 'aria-label': label },
      h('span', { class: 'g-scope-row-label' }, label),
      h(
        'div',
        { class: 'g-scope-pills' },
        ...options.map(([id, text]) =>
          h(
            'button',
            {
              type: 'button',
              class: `g-fog-pill${d[field] === id ? ' is-selected' : ''}`,
              'aria-pressed': d[field] === id ? 'true' : 'false',
              disabled: !p,
              on: { click: () => actions.chooseScope(field, id) }
            },
            text,
            d[field] === id ? guess(picked) : null
          )
        )
      )
    );

  return frag(
    eyebrow('Before you start'),
    pageTitle('How big is this project?', { className: 'is-oneline' }),
    lead('Start with what it is for. It sets how many questions follow and how deep the design document goes: a game jam gets a handful of quick questions and a short brief; a studio production gets every question and the full plan.'),
    purposeCards,
    p ? pills('How long do you have?', 'timeline', TIMELINES.map((t) => [t.id, t.label]), c.timeline) : null,
    p ? pills('Who is making it?', 'team', TEAM_CHOICES.map((id) => [id, VALUE_LABELS.team[id]]), c.team && !c.teamFromPurpose) : null,
    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        button({ label: 'Continue', variant: 'primary', iconName: 'arrow', disabled: !p, onClick: () => actions.scopeContinue() })
      ],
      { between: true, sticky: true }
    )
  );
}
