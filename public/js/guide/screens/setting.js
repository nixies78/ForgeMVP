/**
 * Screen - Setting: the world an original game is set in (design record C1).
 *
 * Only for an original game: a brand game is set in the brand's own world, so the brand screen's choice
 * skips this one (design-record decision 3, "one or the other"). Only settings the content library has
 * reviewed content for are offered (library decision 4), each with the reel icon the randomiser uses.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, choice, eyebrow, lead, pageTitle } from '../render/ui.js';
import { offeredIds } from '../../design-record.js';

export function renderSetting(ctx) {
  const { data, state, actions, lib } = ctx;
  const offered = offeredIds(lib, { devMode: state.devMode, dataset: data });
  const settings = [...offered.settings].map((id) => lib.setting[id]).sort((a, b) => a.label.localeCompare(b.label));

  return frag(
    eyebrow('Setting'),
    pageTitle('Where is it set?'),
    lead('The world your game takes place in. It decides the look, the colours, the key locations and the sound of the place.'),
    h(
      'div',
      { class: 'g-choices g-choices-4' },
      ...settings.map((entry) =>
        choice({
          label: entry.label,
          description: firstSentence(entry.parts.direction),
          art: { src: `concepts/_media/randomiser/flavours/${entry.id}.webp` },
          selected: state.design.setting === entry.id,
          badges: entry.status === 'reviewed' ? [] : [{ text: 'Draft', tone: 'neutral' }],
          onSelect: () => actions.chooseSetting(entry.id)
        })
      )
    ),
    buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })])
  );
}

export function firstSentence(text) {
  const match = String(text || '').match(/^.*?[.!?](\s|$)/);
  return match ? match[0].trim() : String(text || '');
}
