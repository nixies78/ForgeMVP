/**
 * screens.js - which ready-made picture stands behind the example screens (2026-12-30, the owner: "we just need sets of images": one for every
 * art style, kind of screen and colour range). Nothing on the look pages is ever drawn for one game, and nothing waits for a drawing.
 *
 * The library is public/concepts/_media/look-screens/<art style>/:
 *   <kind of screen>-<range>.webp   while playing        title-<range>.webp   behind the title and the menu
 * each with a small copy, -s.webp, for the palette tiles. The kinds are LAYOUTS in lists.js, the ranges RANGES. After adding files, run
 * node tools/look-screens.mjs: it writes the list of what is there (screens-list.js), and the pages use it from then on.
 *
 * How a picture is stored: full is the picture. limited is three panels under each other: how light it is, what is dangerous, what you pick up.
 * single is two: how light it is, and where the one colour goes. So any palette can be put on without drawing again (colour.js paint).
 *
 * Until a style has its own, the nearest set from the signed-off mock-up stands in, chosen by the kind of screen alone.
 */
import { kindOf } from '../route/v2-route.js';
import { ratingOf } from '../age-rating.js';
import { LAYOUTS, layoutFor, sortOf } from './lists.js';
import { LIBRARY } from './screens-list.js';

export const SCREEN_DIR = 'concepts/_media/look-screens';

/** The kind of game the gameplay answers say: { id, pack }. */
const gameOf = (design) => { const a = (design || {}).route || {}, k = a.v2 ? kindOf(a) || {} : {}; return { id: k.id, pack: k.pack || (a.v2 || {}).pack }; };
/** One of the eleven kinds of screen (LAYOUTS), from the gameplay answers. Used by the colours and by the menus. Nobody is asked: every kind of game has one. */
export function screenKind(design) {
  const { id, pack } = gameOf(design);
  if (!id && !pack && /shoulder|first-person/.test((design || {}).camera || '')) return 'adventure';
  return layoutFor(id, pack);
}

/** Which parts the few-parts layout has for this game (hud.js): 'sport', 'tricks' or null. */
export function screenSort(design) { const { id, pack } = gameOf(design); return sortOf(id, pack); }

/* [set, picture while playing]: the set's own, or its wide title picture for games seen from far off or from a seat. */
const STAND_IN = {
  shooter: ['hell', 'play'], adventure: ['wild', 'play'], abilities: ['wild', 'play'], command: ['wild', 'title'], cards: ['blocks', 'both'], turns: ['wild', 'play'],
  arcade: ['shade', 'play'], versus: ['brawl', 'play'], vehicle: ['wild', 'title'], survival: ['hell', 'play'], story: ['wild', 'play']
};
const BY_PACK = { 'board-puzzle': 'blocks', 'puzzle-adventure': 'blocks', party: 'brawl', sports: 'brawl', 'social-deduction': 'brawl', rhythm: 'brawl' };
/** Demons with guns are not for the youngest. */
const YOUNG = { hell: 'brawl' };
export function standIn(design, kind) {
  const { pack } = gameOf(design), age = (ratingOf(((design || {}).route || {}).age) || {}).age || 12;
  const [set, play] = STAND_IN[kind] || STAND_IN.arcade, own = (kind === 'arcade' && BY_PACK[pack]) || set, name = age < 12 && YOUNG[own] ? YOUNG[own] : own;
  return { set: name, play: name === 'blocks' ? 'both' : play === 'both' ? 'play' : play, title: name === 'blocks' ? 'both' : 'title' };
}

const has = new Set(LIBRARY);
/** The styles to look in: the one they picked, then the others of its group. */
const near = (lib, style) => { const all = ((lib || {}).looks || {}).styles || {}, family = (all[style] || {}).family; return [style, ...Object.keys(all).filter((x) => x !== style && family && all[x].family === family)].filter(Boolean); };
const file = (path, small) => `${SCREEN_DIR}/${path}${small ? '-s' : ''}.webp`;

/** The picture behind an example screen. what: 'play' or 'title' (the menu has the title's). kind: the layout they picked, or the usual one. */
export function screenPicture({ lib, design, style, kind = screenKind(design), range, what, small = false }) {
  const name = `${what === 'play' ? (LAYOUTS[kind] ? kind : 'arcade') : 'title'}-${range}`;
  for (const s of near(lib, style)) if (has.has(`${s}/${name}`)) return file(`${s}/${name}`, small);
  const set = standIn(design, kind);
  return file(`stand-in/${set.set}-${what === 'play' ? set.play : set.title}-${range}`, small);
}
