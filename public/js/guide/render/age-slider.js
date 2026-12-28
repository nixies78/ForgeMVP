/**
 * The age rating slider (2026-12-10): a big rating badge, how many players are too young for it, the slider, and what the rating allows.
 * One drawing for the two places that ask: the design walk's first page and the route's own age page (2026-12-28, Edward: back to this
 * page, because it shows how many players a rating gives up).
 *
 * `value` is the rating chosen, or null while nobody has chosen: then the page is laid out the same but says nothing about any rating, and
 * the slider has no thumb. `onPick` is called once the creator settles on one: letting go of the slider, or pressing an age under it.
 */

import { h } from '../dom.js';
import { CATEGORIES, RATINGS } from '../../age-rating.js';

export function ageSlider({ value = null, suggested = null, onPick }) {
  let chosen = RATINGS.some((r) => r.id === value) ? value : null;
  const start = Math.max(0, RATINGS.findIndex((r) => r.id === chosen));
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
  /* With nothing chosen, the slider already stands on the first rating, so choosing that one changes no value and sends no `change`:
     a press on it, or a key that would move it there, counts. */
  const first = (event) => {
    if (chosen !== null) return;
    if (event.type === 'keydown' && !['Enter', ' ', 'Home', 'ArrowLeft', 'ArrowDown', 'PageDown'].includes(event.key)) return;
    const i = Number(slider.value);
    show(i);
    save(i);
  };
  const slider = h('input', {
    type: 'range', id: 'g-rating-slider', class: 'g-rating-slider', min: '0', max: String(RATINGS.length - 1), step: '1', value: String(start),
    'aria-label': 'Age rating',
    on: { input: (e) => show(Number(e.target.value)), change: (e) => save(Number(e.target.value)), click: first, keydown: first }
  });
  function show(i) {
    const r = i === null ? null : RATINGS[i];
    slider.classList.toggle('is-unset', !r);
    box.className = `g-rating-box is-${r ? r.colour : 'unset'}`;
    box.replaceChildren(h('span', { class: 'g-rating-age' }, r ? String(r.age) : '?'), h('span', { class: 'g-rating-board' }, 'Age rating'));
    tag.className = `g-rating-tag${r && r.esrbShort.length > 2 ? ' is-long' : ''}`;
    tag.replaceChildren(h('span', { class: 'g-rating-tag-letter' }, r ? r.esrbShort : '?'), h('span', { class: 'g-rating-tag-board' }, 'ESRB'));
    esrb.textContent = r ? `About ESRB ${r.esrb}` : 'No rating chosen yet';
    line.textContent = r ? r.line : 'Drag the slider, or press an age under it.';
    lostText.textContent = !r ? 'How many players are too young for it shows here.' : r.lost ? `About ${r.lost}% of players are too young for it (best guess).` : 'Nobody is too young for it.';
    lostBar.style.width = `${r ? r.lost : 0}%`;
    for (const [k] of CATEGORIES) cells[k].textContent = r ? r.rules[k] : '-';
    sug.hidden = !r || r.id !== suggested;
    slider.setAttribute('aria-valuetext', r ? `${r.pegi}, about ESRB ${r.esrb}` : 'No rating chosen yet');
    ticks.forEach((t, n) => t.classList.toggle('is-on', n === i));
  }
  const ticks = RATINGS.map((r, i) =>
    h('button', { type: 'button', tabindex: '-1', class: 'g-rating-tick', 'data-value': r.id, on: { click: () => { slider.value = String(i); show(i); save(i); } } }, String(r.age)));
  show(chosen === null ? null : start);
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
