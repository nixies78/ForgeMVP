/**
 * Screen - Tone: how the game feels to play (design record C2; the randomiser's hook reel).
 *
 * The creator picks it in every tool (design-record decision 5). The game type's usual tone is
 * pre-selected and marked, so accepting it is one click.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, choice, eyebrow, lead, pageTitle } from '../render/ui.js';
import { offeredIds } from '../../design-record.js';

export function renderTone(ctx) {
  const { data, state, actions, lib } = ctx;
  const offered = offeredIds(lib, { devMode: state.devMode, dataset: data });
  const usual = ((lib.gameType[state.gameTypeKey] || {}).parts || {}).defaults || {};
  const tones = [...offered.tones].map((id) => lib.tone[id]);
  /* The usual tone first, so the default is where the eye lands. */
  tones.sort((a, b) => (b.id === usual.tone) - (a.id === usual.tone));

  return frag(
    eyebrow('Tone'),
    pageTitle('How should it feel to play?'),
    lead('The tone shapes the hook, the pillars, the lighting, the pacing and the music.'),
    h(
      'div',
      /* Four across, the way the owner asked for it: the tone cards carry a line of words and a badge each, so
       * three of them left the row looking half empty on a wide screen. The count steps down on its own - three
       * columns under 1100px, two under 760, one under 480. */
      { class: 'g-choices g-choices-4' },
      ...tones.map((entry) =>
        choice({
          label: entry.label,
          description: entry.parts.pillar.line,
          art: { src: `concepts/_media/randomiser/hooks/${entry.id}.webp` },
          selected: state.design.tone === entry.id && state.design.confirmed.tone,
          badges: entry.id === usual.tone ? [{ text: 'Usual for this game type', tone: 'accent' }] : [],
          onSelect: () => actions.chooseTone(entry.id)
        })
      )
    ),
    buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })])
  );
}
