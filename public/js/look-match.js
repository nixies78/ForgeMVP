/**
 * look-match.js - which looks suit a game (2026-12-27, the design walk's look step).
 *
 * Two jobs, from one set of rules, so the pictures shown and the look Forge guesses can never disagree:
 *   - matchLooks: the real pictures (data/library/look-pictures.json) that best fit the creator's words, the feeling, where the game is
 *     set, what it is about and its age rating.
 *   - agreedStyle: the art style Forge uses until the creator picks one. A look that clashes with the setting, the themes or the rating
 *     ("Bright and bold" for demons in a hellscape, rated 18) is never used, unless it comes from the game they named.
 *
 * Pure: no DOM, no network.
 */

import { themeList } from './world-lists.js';
import { ratingOf } from './age-rating.js';
import { lookGuess } from './design-looks.js';

/** How dark (-2) or bright (2) each place, subject and feeling is. Not listed: 0. */
export const SETTING_MOOD = {
  'dark-gothic-fantasy': -2, hellscape: -2, 'gothic-mansion': -2, 'post-apocalypse': -2, 'military-warzone': -2, 'near-future-battlefield': -1, 'institutional-facility': -1, 'industrial-outdoors': -1, 'viking-norse': -1,
  'storybook-fairytale': 1, 'countryside-village': 1, 'seaside-town': 1, 'home-and-interiors': 1, 'tropical-island': 1, 'bright-future-city': 1, 'stadium-and-arena': 1, 'ugc-hub-and-obby': 2, 'micro-animal-kingdom': 2, 'cartoon-mascot-world': 2, 'toy-and-candy-land': 2
};
export const THEME_MOOD = {
  'zombies-outbreak': -2, 'killers-and-creature-horror': -2, 'demons-and-occult': -2, 'war-military': -2, 'tactical-counter-terror': -2, 'ghosts-and-paranormal': -1, 'monster-hunting': -1, 'heist-and-crime': -1, 'survival-and-crafting': 0, 'detective-mystery': -1, 'spies-and-espionage': -1, 'outlaws-and-bounty-hunters': -1, 'alien-invasion': -1,
  'pets-and-animal-care': 2, 'sweets-and-fruit': 2, 'mascot-platform-heroes': 2, 'memes-and-absurd': 1, 'cooking-and-restaurants': 1, 'farming-and-gardening': 1, 'fashion-and-dress-up': 1, 'home-and-decor': 1, 'holidays-and-festivals': 1, 'circus-and-carnival': 1, 'game-show-competition': 1, 'fishing': 1, 'monster-collecting': 1, 'shapes-and-colours': 1
};
export const TONE_MOOD = {
  'slow-and-creeping': -2, 'tense-then-sudden': -2, 'punishing-and-proud-of-it': -1, 'brutal-but-fair': -1, 'grand-and-serious': -1,
  'cosy-and-unhurried': 2, 'gentle-you-can-t-really-lose': 2, 'loud-and-stupid': 1, 'chaotic-nobody-s-in-control': 1, 'better-with-friends': 1, 'full-of-wonder': 1, 'cute-on-the-surface': 1
};
/** The same for the art styles (looks.json). Only the ones that are bright or dark whatever is drawn in them. */
export const STYLE_MOOD = { 'bright-and-bold': 2, 'cosy-toy-box': 2, 'toy-plastic': 2, clay: 2, 'storybook-watercolour': 1, 'paper-card': 1, 'dark-storybook': -2, 'old-tv-vhs': -2 };

const picturesOf = (lib) => (lib && lib.lookPictures && Array.isArray(lib.lookPictures.looks) ? lib.lookPictures.looks : []);
export const lookPicById = (lib, id) => picturesOf(lib).find((x) => x.id === id) || null;
export const lookPicSrc = (id) => `images/looks-real/${id}.webp`;
/** "030,018" as pictures the library has. */
export const lookPicks = (lib, text) => String(text || '').split(',').map((id) => lookPicById(lib, id.trim())).filter(Boolean);

/** What the matching reads, from a design record: words, place, subjects, feeling, rating. */
export function lookContext(record) {
  const r = record || {};
  const age = ratingOf((r.route && r.route.age) || r.ageBand);
  return { words: String(r.lookText || ''), desc: String(r.desc || ''), setting: r.worldSetting || null, themes: themeList(r.themes), tone: r.tone || null, age: age ? age.age : null };
}

/** How dark or bright the world itself is: the place and the subjects together, or null when neither says. */
export function worldMood({ setting, themes = [] } = {}) {
  const s = setting ? SETTING_MOOD[setting] || 0 : null;
  const t = themes.length ? themes.reduce((n, id) => n + (THEME_MOOD[id] || 0), 0) / themes.length : null;
  if (s === null && t === null) return null;
  if (s === null) return t;
  if (t === null) return s;
  return (s + t) / 2;
}

/** Does something this bright or dark (`mood`) clash with the world or the rating? */
export function moodClashes(mood, ctx) {
  const world = worldMood(ctx);
  const age = ctx.age || null;
  if (mood >= 2 && world !== null && world <= -1) return true;
  if (mood >= 1 && world !== null && world <= -1.5) return true;
  if (mood >= 2 && age === 18) return true;
  if (mood <= -2 && age !== null && age <= 7) return true;
  if (mood <= -2 && world !== null && world >= 1) return true;
  return false;
}
export const styleClashes = (style, ctx) => moodClashes(STYLE_MOOD[style] || 0, ctx);

const plain = (t) => ` ${String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;
/** Words that turn the next words round: "not cartoony", "no pixels". */
const NOT = /\b(?:not|no|never|without|isn t|don t want|avoid|nothing|less)\s+(?:(?:too|very|a|any|so|like|be|look|looking)\s+)*$/;
/** Is `term` in `text` (already plain), and is it wanted (1) or ruled out (-1)? Endings are allowed: cartoon, cartoony, cartoons. */
function mentions(text, term) {
  const t = plain(term).trim();
  if (!t) return 0;
  const re = new RegExp(`\\b${t.replace(/ /g, '\\s')}(?:s|y|ish|ed|ic|er)?\\b`, 'g');
  let said = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (NOT.test(text.slice(Math.max(0, m.index - 40), m.index))) return -1;
    said = 1;
  }
  return said;
}

/** One picture's fit: { score, why, clash }. The creator's own words for the look count most and can overrule the mood. */
export function scoreLook(look, ctx) {
  const words = plain(ctx.words);
  const desc = plain(ctx.desc);
  let score = 0;
  let own = 0;
  const why = [];
  for (const w of [look.label, ...look.words]) {
    const a = mentions(words, w);
    if (a) { own += a * 8; if (a > 0) why.push(w.toLowerCase()); }
    const b = mentions(desc, w);
    if (b) own += b * 2;
  }
  own = Math.min(own, 16);
  for (const g of look.games) {
    if (mentions(words, g) > 0) { own += 8; why.push(`like ${g}`); break; }
    if (mentions(desc, g) > 0) { own += 2.5; break; }
  }
  score += own;
  /* With no words for the look, the look the game is known for (or the one Forge worked out) leads. */
  if (!ctx.words && (ctx.styles || []).includes(look.style)) score += 2.5;
  if (ctx.setting && look.settings.includes(ctx.setting)) score += 3 - Math.min(1, look.settings.indexOf(ctx.setting) * 0.2);
  const themes = (ctx.themes || []).filter((t) => look.themes.includes(t)).length;
  score += themes * 2;
  const world = worldMood(ctx);
  /* A picture they asked for in words is not marked down for the world's mood. */
  const asked = why.length > 0;
  if (world !== null && !asked) score -= Math.abs(world - look.mood) * 0.9;
  if (ctx.tone && !asked) score -= Math.abs((TONE_MOOD[ctx.tone] || 0) - look.mood) * 0.5;
  const tooOld = ctx.age !== null && ctx.age !== undefined && look.age > ctx.age;
  return { score, own, why, tooOld, clash: moodClashes(look.mood, ctx) };
}

/**
 * The best pictures, best first: [{ look, score, why }]. Never one the rating rules out; one whose mood clashes only when the creator's
 * words asked for it. `ai` holds ids the AI put forward, in order: they lead, held to the same two rules. Near-twins are spread out:
 * at most two of one art style in each page of `page`.
 */
export function matchLooks(lib, ctx, { limit = 6, skip = [], ai = [], page = 6 } = {}) {
  const seen = new Set(skip);
  const rank = new Map(ai.map((id, i) => [id, 14 - i]));
  const list = picturesOf(lib)
    .map((look) => ({ look, ...scoreLook(look, ctx) }))
    .filter((x) => !x.tooOld && !seen.has(x.look.id) && (!x.clash || x.own >= 4))
    .map((x) => ({ ...x, score: x.score + (rank.get(x.look.id) || 0) }))
    .sort((a, b) => b.score - a.score || a.look.id.localeCompare(b.look.id));
  const out = [];
  const held = [];
  for (const x of list) {
    if (out.length >= limit) break;
    const near = out.slice(Math.floor(out.length / page) * page).filter((o) => o.look.style === x.look.style).length;
    if (near >= 2 && !rank.has(x.look.id)) held.push(x);
    else out.push(x);
  }
  for (const x of held) if (out.length < limit) out.push(x);
  return out;
}

/**
 * The art style to use until the creator picks one. `styles` are the AI's (best first) and `sure` says they come from the game the
 * creator named: those are that game's real looks and stand. Otherwise the first that agrees with the world and the rating, then the
 * style of the best-matching picture. Null when nothing says anything (the game type's usual style stands, if it does not clash).
 */
export function agreedStyle(lib, ctx, { styles = [], sure = false, usual = null } = {}) {
  const known = styles.filter((id) => lib && lib.looks && lib.looks.styles[id]);
  if (sure && known.length) return known[0];
  const fits = known.find((id) => !styleClashes(id, ctx));
  if (fits) return fits;
  if (!ctx.setting && !(ctx.themes || []).length && (!usual || !styleClashes(usual, ctx))) return null;
  const best = matchLooks(lib, ctx, { limit: 12 }).find((x) => !styleClashes(x.look.style, ctx));
  return best ? best.look.style : null;
}

/**
 * Put the agreed style on the design (`worldStyle`), for lookGuess to use while nothing is picked. The creator's own words about the
 * look come first, then the AI's styles for the description, then what the world and the rating suit.
 */
export function agreeLook(design, gameTypeKey, lib) {
  const c = design.confirmed || {};
  const before = design.worldStyle || null;
  design.worldStyle = null;
  if (!gameTypeKey || !picturesOf(lib).length || c.artStyle || c.lookPick) return before !== null;
  const ctx = lookContext(design);
  const world = ((design.route || {}).v2 || {}).world || {};
  const said = ctx.words ? matchLooks(lib, ctx, { limit: 1 })[0] : null;
  if (said && said.own >= 4) design.worldStyle = said.look.style;
  else {
    const usual = lookGuess(lib, { ...design, gameTypeKey, worldStyle: null, lookHints: {}, lookText: '', refs: [] }).artStyle || null;
    design.worldStyle = agreedStyle(lib, ctx, { styles: world.styles || [], sure: Boolean((world.sure || {}).style), usual });
  }
  return design.worldStyle !== before;
}
