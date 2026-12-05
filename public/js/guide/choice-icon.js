/**
 * The icon in the top-right corner of a choice card: one per category on the category screen, one per game type on
 * "Which one exactly?" (drafts included), and one per answer on the question screens. The files are named from the
 * site's own data - `c-<categoryId>`, `t-<gameTypeKey>` and `a-<qId>-<value>` (uefn_device_logic.json) - so a
 * question two game types share finds the same pictures from either of them, and nothing maps a label to a file by
 * hand.
 *
 * The icons are drawn with the randomiser's recolouring kit (concepts/randomiser-1-slots/reel-icon.js and .css):
 * three stacked alpha masks painted with --icon-dark, --icon-main and --icon-light, which guide.css sets on the
 * cards. The kit's own reelIconHTML() hands back a string of markup, and this app only ever builds nodes (dom.js),
 * so the same three layers are built here with h() from the kit's mask paths.
 *
 * The pictures are the finished sets from the image tool (choice-icons-handoff/ and gametype-icons-handoff/). A
 * choice added later with no picture yet shows nothing: the box is taken away and the card keeps working.
 */

import { h } from './dom.js';
import { iconExists, maskPaths } from '../../concepts/randomiser-1-slots/reel-icon.js';

export const CHOICE_ICON_DIR = 'concepts/_media/choice-icons';
export const categoryIconPath = (categoryId) => `${CHOICE_ICON_DIR}/categories/c-${categoryId}.webp`;
export const answerIconPath = (qId, value) => `${CHOICE_ICON_DIR}/answers/a-${qId}-${value}.webp`;
export const GAMETYPE_ICON_DIR = 'concepts/_media/gametype-icons';
export const gameTypeIconPath = (key) => `${GAMETYPE_ICON_DIR}/types/t-${key}.webp`;

const ROLES = ['dark', 'main', 'light'];
const SAFE = /^[a-z0-9_-]+$/i;

/** path -> true / false once checked, or the pending check. Each file is checked once per visit. */
const known = new Map();

function check(path) {
  if (!known.has(path)) {
    const pending = (typeof Image === 'undefined' ? Promise.resolve(false) : iconExists(path)).then((ok) => {
      known.set(path, ok);
      return ok;
    });
    known.set(path, pending);
  }
  return known.get(path);
}

function layers(path) {
  return h(
    'span',
    { class: 'reel-icon' },
    ...maskPaths(path).map((url, i) =>
      h('span', { class: ROLES[i], style: `-webkit-mask-image:url("${url}");mask-image:url("${url}")` })
    )
  );
}

/**
 * The corner box for one icon. Decorative: the card's own words already name the choice, so it is hidden from a
 * screen reader. Returns null when the file is known to be missing.
 */
function cornerIcon(path) {
  const state = known.get(path);
  if (state === false) return null;
  const box = h('span', { class: 'g-choice-icon', 'aria-hidden': 'true' });
  if (state === true) box.append(layers(path));
  else check(path).then((ok) => (ok ? box.append(layers(path)) : box.remove()));
  return box;
}

export function categoryIcon(categoryId) {
  return categoryId && SAFE.test(categoryId) ? cornerIcon(categoryIconPath(categoryId)) : null;
}

export function gameTypeIcon(key) {
  return key && SAFE.test(key) ? cornerIcon(gameTypeIconPath(key)) : null;
}

export function answerIcon(qId, value) {
  return qId && SAFE.test(qId) && SAFE.test(String(value ?? '')) ? cornerIcon(answerIconPath(qId, value)) : null;
}
