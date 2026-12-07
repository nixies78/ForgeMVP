/**
 * steps-gradient.js - the "How this works" dots on public/randomise.html, coloured along the accent ramp.
 *
 * THE ASK: the first two dots are the primary accent and the last is the secondary, and the owner wants the
 * dots coloured along a gradient between the two - "so the middle dot is someway in the middle, but i would
 * want to set it up algoritmically so that if we added more <li> the new bullets would interpolate".
 *
 * WHY THIS IS A SCRIPT AND NOT THREE RULES. The count and the position cannot be written into the stylesheet
 * without hard-coding them: one rule per nth-child is exactly what the ask rules out, because a fourth <li>
 * would then need a fourth rule. So each <li> is handed ONE number - `--mix`, the percentage of the primary
 * accent in that dot, 100% on the first bullet and 0% on the last - and the stylesheet keeps the whole of the
 * colour decision:
 *
 *     background: color-mix(in oklab,
 *       var(--accent) var(--mix, 100%),
 *       var(--accent-2) calc(100% - var(--mix, 100%)));
 *
 * (css/randomise-result.css, under the section's own id). Both percentages are stated there, the second as
 * the first's complement: color-mix() scales two percentages that do not sum to 100%, so the shorter form
 * with an unlabelled second colour would not mean "this many parts of the primary" - `var(--accent) 100%,
 * var(--accent-2)` would come out a half-and-half mix of the two accents rather than the primary one.
 * The interpolation is done in oklab rather than in sRGB: a straight sRGB mix of this blue and this indigo
 * passes through a duller, greyer colour than either end, and these midpoints are meant to read as steps
 * between the two accents rather than as a third colour.
 *
 * MODERN CSS COULD COUNT FOR ITSELF - sibling-index() and sibling-count() - and that would be tidier than a
 * script. It is chosen against rather than overlooked: the pair is very new (Chrome 138+, Safari 18.2+, and
 * Firefox still behind a flag at the time of writing), and using it would mean the same interpolation declared
 * a second time inside a feature query, two mechanisms free to disagree about a colour. One mechanism that
 * works everywhere is worth more here than the tidier one that would need the script underneath it anyway.
 * The stylesheet's own default is the fallback: `var(--mix, 100%)` paints every dot the primary accent, and
 * the last one still takes --accent-2 from css/randomiser-tool.css's `.steps li:last-child::after` - so a page
 * whose script never runs is painted exactly the way it is today, not left half-done.
 * Three bullets means --mix lands on 100%, 50% and 0%: the middle dot is the only one that visibly changes,
 * from the primary accent to the colour halfway to the secondary. It is not three new colours.
 */

/** The list the dots are drawn on, if the page has one. The styled `.steps` is the page's own list of steps. */
const LIST_SELECTOR = '.steps';

/**
 * The percentage of the primary accent for the dot at `index` of `count`, first bullet 100, last bullet 0.
 * Exported because it is the whole of the arithmetic and it is worth being able to test on its own.
 * A single bullet gets 100: it is the first and the last at once, and the ramp has no length to run along.
 */
export function stepMix(index, count) {
  if (!(count > 1)) return 100;
  const place = Math.min(Math.max(index, 0), count - 1) / (count - 1);
  // Two decimals, so 4 bullets are 100 / 66.67 / 33.33 / 0 rather than 66.66666666666666.
  return Math.round((1 - place) * 10000) / 100;
}

/** Give every <li> in the list the `--mix` its dot is painted with. Items of any other kind are ignored, and
 *  a page with no list on it is not an error - this is furniture, and a page is allowed to carry only part of
 *  it. */
export function paintStepDots(list = document.querySelector(LIST_SELECTOR)) {
  if (!list) return;
  const items = [...list.children].filter((el) => el.tagName === 'LI');
  items.forEach((li, i) => li.style.setProperty('--mix', `${stepMix(i, items.length)}%`));
}

/**
 * Paint the dots and keep them painted. The list is the page's own markup today, but a list that is rendered
 * or added to later - a fourth <li>, or the whole list written by a script - is repainted as it changes, so
 * the new bullet interpolates without a line of new code. Only the list's own children are watched: adding or
 * removing an <li> is the one change this cares about.
 *
 * Returns the list it is watching, or null when the page has none.
 */
export function mountStepGradient(list = document.querySelector(LIST_SELECTOR)) {
  if (!list) return null;
  paintStepDots(list);
  new MutationObserver(() => paintStepDots(list)).observe(list, { childList: true });
  return list;
}
