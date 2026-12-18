/**
 * Screen - Before you start: why are you making this game? (#/scope, 2026-12-10, project-scope.js)
 *
 * Asked first, because the answer decides how deep the rest goes: a game jam gets a short brief and the fewest questions,
 * a studio production the full document with a production plan. One page:
 *   - why it is being made (eight cards; one tap fills best guesses for the rest);
 *   - how long there is, and who is making it (rows of pills, the guesses marked "Best guess");
 *   - the depth that follows, said in a sentence, with the four depths to pick from if the creator wants another.
 * Continue goes to the first question.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { VALUE_LABELS } from '../../design-record.js';
import { scopeIcon } from '../choice-icon.js';
import { PURPOSES, TIMELINES, DEPTHS, TEAM_CHOICES, depthOf, depthFor, purposeOf } from '../../project-scope.js';
import { archOf, DEPTH_TIER, GUIDE_SKIP, tierOf } from '../../route/v2-route.js';

/** How many of the design questions a depth can ask (before the kind of game adds its own few). Null without the data. */
function questionCount(data, depthId) {
  const arch = archOf(data);
  if (!arch) return null;
  const tier = DEPTH_TIER[depthId] ?? DEPTH_TIER.standard;
  return arch.qdata.questions.filter((q) => !GUIDE_SKIP.has(q.id) && tierOf(q) <= tier).length;
}

export function renderScope(ctx) {
  const { state, actions, data } = ctx;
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

  const depthId = depthFor(d);
  const depth = depthOf(depthId);
  const depthBox = p && depth
    ? h(
        'section',
        { class: 'g-scope-depth', 'aria-live': 'polite' },
        h('p', { class: 'g-scope-depth-kicker' }, c.depth ? 'You chose' : 'From your answers, this will be'),
        h('p', { class: 'g-scope-depth-name' }, `${depth.label}: ${depth.short.toLowerCase()}`),
        h('p', { class: 'g-scope-depth-line' }, depth.line),
        questionCount(data, depthId) !== null
          ? h('p', { class: 'g-scope-depth-line' }, `How it plays: ${questionCount(data, depthId)} questions about the game, plus the player count, the kind of game and the closest Fortnite setup${depthId === 'sketch' ? '' : ', and a few that the kind of game adds'}. Anything not asked is a best guess you can change later.`)
          : null,
        h(
          'div',
          { class: 'g-scope-pills', role: 'group', 'aria-label': 'How deep the design goes' },
          ...DEPTHS.map((x) =>
            h('button', { type: 'button', class: `g-fog-pill${x.id === depthId ? ' is-selected' : ''}`, 'aria-pressed': x.id === depthId ? 'true' : 'false', title: x.line, on: { click: () => actions.chooseScope('depth', x.id) } }, x.label)
          )
        )
      )
    : null;

  return frag(
    eyebrow('Before you start'),
    pageTitle('How big is this project?', { className: 'is-oneline' }),
    lead('Start with what it is for. It sets how many questions follow and how deep the design document goes: a game jam gets a handful of quick questions and a short brief; a studio production gets every question and the full plan.'),
    purposeCards,
    p ? pills('How long do you have?', 'timeline', TIMELINES.map((t) => [t.id, t.label]), c.timeline) : null,
    p ? pills('Who is making it?', 'team', TEAM_CHOICES.map((id) => [id, VALUE_LABELS.team[id]]), c.team && !c.teamFromPurpose) : null,
    depthBox,
    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        button({ label: 'Continue', variant: 'primary', iconName: 'arrow', disabled: !p, onClick: () => actions.scopeContinue() })
      ],
      { between: true, sticky: true }
    )
  );
}
