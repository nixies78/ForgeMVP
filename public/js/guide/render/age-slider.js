/**
 * The age rating slider (2026-12-10): a big rating badge, how many players are too young for it, the slider, and what the rating allows.
 * One drawing for the two places that ask: the design walk's first page and the route's own age page (2026-12-28, Edward: back to this
 * page, because it shows how many players a rating gives up).
 *
 * `value` is the rating to stand on; without one it is 12, so the page is never blank (2026-12-28, Edward). `suggested` stays marked under
 * the slider when it stands elsewhere. `onPick` is called once the creator settles on another: letting go of the slider, or pressing an age
 * under it.
 */

import { h } from '../dom.js';
import { CATEGORIES, RATINGS, RATING_GUESS } from '../../age-rating.js';

export function ageSlider({ value = null, suggested = null, onPick }) {
  let chosen = RATINGS.some((r) => r.id === value) ? value : RATING_GUESS;
  const start = RATINGS.findIndex((r) => r.id === chosen);
  const box = h('div', { class: 'g-rating-box' });
  const tag = h('div', { class: 'g-rating-tag' });
  const esrb = h('p', { class: 'g-rating-esrb' });
  const line = h('p', { class: 'g-rating-line' });
  const lostText = h('p', { class: 'g-rating-lost-text' });
  const sug = h('span', { class: 'g-option-marker', style: 'margin-left:8px' }, 'Suggested');
  const lostBar = h('span', { class: 'g-rating-lost-fill' });
  const cells = Object.fromEntries(CATEGORIES.map(([k]) => [k, h('td')]));
  const save = (i) => {
    const id = RATINGS[i].id;
    if (id === chosen) return;
    chosen = id;
    onPick(id);
  };
  const slider = h('input', {
    type: 'range', id: 'g-rating-slider', class: 'g-rating-slider', min: '0', max: String(RATINGS.length - 1), step: '1', value: String(start),
    'aria-label': 'Age rating',
    on: { input: (e) => show(Number(e.target.value)), change: (e) => save(Number(e.target.value)) }
  });
  function show(i) {
    const r = RATINGS[i];
    box.className = `g-rating-box is-${r.colour}`;
    box.replaceChildren(h('span', { class: 'g-rating-age' }, String(r.age)), h('span', { class: 'g-rating-board' }, 'Age rating'));
    tag.className = `g-rating-tag${r.esrbShort.length > 2 ? ' is-long' : ''}`;
    tag.replaceChildren(h('span', { class: 'g-rating-tag-letter' }, r.esrbShort), h('span', { class: 'g-rating-tag-board' }, 'ESRB'));
    esrb.textContent = `About ESRB ${r.esrb}`;
    line.textContent = r.line;
    lostText.textContent = r.lost ? `About ${r.lost}% of players are too young for it (best guess).` : 'Nobody is too young for it.';
    lostBar.style.width = `${r.lost}%`;
    for (const [k] of CATEGORIES) cells[k].textContent = r.rules[k];
    sug.hidden = r.id !== suggested;
    slider.setAttribute('aria-valuetext', `${r.pegi}, about ESRB ${r.esrb}${r.id === suggested ? ', suggested' : ''}`);
    ticks.forEach((t, n) => t.classList.toggle('is-on', n === i));
    mark.hidden = r.id === suggested; // said beside the rating instead
  }
  const mark = h('span', { class: 'g-rating-tick-mark' }, 'Suggested');
  const ticks = RATINGS.map((r, i) =>
    h('button', { type: 'button', tabindex: '-1', class: 'g-rating-tick', 'data-value': r.id, on: { click: () => { slider.value = String(i); show(i); save(i); } } }, String(r.age), r.id === suggested ? mark : null));
  show(start);
  return {
    title: 'What age rating is it aiming for?',
    help: 'Drag to the rating you want. It sets how far later pages can go with scares, fighting and flashing lights, and how many players are old enough to play.',
    nodes: [
      h('div', { class: 'g-rating' },
        h('div', { class: 'g-rating-top' },
          h('div', { class: 'g-rating-badges', 'aria-hidden': 'true' }, box, tag),
          h('div', { class: 'g-rating-text' }, h('div', {}, esrb, sug), line,
            h('div', { class: 'g-rating-lost' }, h('span', { class: 'g-rating-lost-track', 'aria-hidden': 'true' }, lostBar), lostText))),
        h('div', { class: 'g-rating-scale' }, slider, h('div', { class: 'g-rating-ticks', 'aria-hidden': 'true' }, ...ticks)),
        h('table', { class: 'g-rating-rules' },
          h('caption', { class: 'g-sr-only' }, 'What the rating allows'),
          h('tbody', {}, ...CATEGORIES.map(([k, label]) => h('tr', {}, h('th', { scope: 'row' }, label), cells[k])))),
        h('p', { class: 'g-meta-line' }, 'PEGI and ESRB pairs are close, not exact. This is a target: the real rating comes from the rating questionnaire when the game is published. The share of players is a best guess, not a measurement.')
      )
    ]
  };
}
