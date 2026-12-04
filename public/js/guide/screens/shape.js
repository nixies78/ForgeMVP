/**
 * Screen - How it plays: the shape of play, confirmed on one screen (design-record decision 4).
 *
 * Four facts every design document needs - who plays against whom, how many, the shape of the world and
 * how long a session lasts - pre-filled from the game type, so most creators read them, agree and move
 * on, and anyone who wants a different game changes one. The same screen follows the randomiser and the
 * chat, so all three tools leave with the same four answers.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle, panel } from '../render/ui.js';
import { SHAPE_FIELDS, FIELD_LABELS, VALUE_LABELS } from '../../design-record.js';

const HINTS = {
  players: 'The social shape of a round.',
  playerCount: 'How many people are on the island at once.',
  world: 'The overall shape of the playable space.',
  session: 'How long one go lasts, start to finish.'
};

export function renderShape(ctx) {
  const { data, state, actions, lib } = ctx;
  const type = data.gameTypes[state.gameTypeKey];
  const libType = lib && lib.gameType[state.gameTypeKey];
  const defaults = (libType && libType.parts.defaults) || {};
  const d = state.design;
  const label = (libType && libType.label) || (type && type.label) || 'this game';

  return frag(
    eyebrow('How it plays'),
    pageTitle(`Here's how a ${label} usually plays`),
    lead('Change anything that is not the game you have in mind. Every design document starts from these four.'),

    ...SHAPE_FIELDS.map((field) =>
      panel({
        eyebrowText: FIELD_LABELS[field],
        className: 'g-panel-question g-shape',
        children: [
          h('p', { class: 'g-meta-line' }, HINTS[field]),
          h(
            'div',
            { class: 'g-options g-options-row', role: 'group', 'aria-label': FIELD_LABELS[field] },
            ...Object.entries(VALUE_LABELS[field]).map(([value, text]) => {
              const selected = d[field] === value;
              return h(
                'button',
                {
                  class: `g-option${selected ? ' is-selected' : ''}`,
                  type: 'button',
                  'aria-pressed': selected ? 'true' : 'false',
                  on: { click: () => actions.setShape(field, value) }
                },
                h(
                  'span',
                  { class: 'g-option-row' },
                  h('span', { class: 'g-option-label' }, text),
                  /* The same tick the question cards carry, so a chosen option is marked the same way everywhere
                   * in the journey - this screen answered with buttons before the tick existed, which is why it
                   * wore the accent edge with nothing in it. It sits in the markup for every option and the
                   * stylesheet reveals it on the chosen one, so nothing here decides when it shows. */
                  h('span', { class: 'g-option-tick', 'aria-hidden': 'true' }, '✓'),
                  defaults[field] === value ? h('span', { class: 'g-option-marker' }, 'Usual') : null
                )
              );
            })
          )
        ]
      })
    ),

    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        button({
          label: d.confirmed.shape ? 'Continue' : 'These look right',
          variant: 'primary',
          iconName: 'arrow',
          disabled: SHAPE_FIELDS.some((f) => !d[f]),
          onClick: () => actions.confirmShape()
        })
      ],
      { between: true }
    )
  );
}
