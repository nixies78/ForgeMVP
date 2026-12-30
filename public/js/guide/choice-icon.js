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
/** The experience-level tiles (screens/experience.js): x-<level id>, from content.js EXPERIENCE_LEVELS. */
export const experienceIconPath = (levelId) => `${CHOICE_ICON_DIR}/experience/x-${levelId}.webp`;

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
function cornerIcon(path, className = 'g-choice-icon') {
  const state = known.get(path);
  if (state === false) return null;
  const box = h('span', { class: className, 'aria-hidden': 'true' });
  if (state === true) box.append(layers(path));
  else check(path).then((ok) => (ok ? box.append(layers(path)) : box.remove()));
  return box;
}

/** A category's picture: in a card's corner by default, or in a tile of its own with another class. */
export function categoryIcon(categoryId, className) {
  return categoryId && SAFE.test(categoryId) ? cornerIcon(categoryIconPath(categoryId), className) : null;
}

export function gameTypeIcon(key, className) {
  return key && SAFE.test(key) ? cornerIcon(gameTypeIconPath(key), className) : null;
}

export function answerIcon(qId, value) {
  return qId && SAFE.test(qId) && SAFE.test(String(value ?? '')) ? cornerIcon(answerIconPath(qId, value)) : null;
}

/** The picture on an experience-level tile: the same recolourable icon, drawn in the tile rather than its corner. */
export function experienceIcon(levelId) {
  return levelId && SAFE.test(levelId) ? cornerIcon(experienceIconPath(levelId), 'g-xp-icon') : null;
}

/** The "How it plays" pictures (screens/shape.js): s-<field>-<value>, from design-record.js VALUE_LABELS. */
export const shapeIconPath = (field, value) => `${CHOICE_ICON_DIR}/shape/s-${field}-${value}.webp`;

export function shapeIcon(field, value, className) {
  return field && SAFE.test(field) && SAFE.test(String(value ?? '')) ? cornerIcon(shapeIconPath(field, value), className) : null;
}

/** The tone pictures on the name screen's suggestions (screens/name.js): n-<tone>, silly / serious / epic. */
export const nameToneIconPath = (tone) => `${CHOICE_ICON_DIR}/names/n-${tone}.webp`;

export function nameToneIcon(tone, className = 'g-name-icon') {
  return tone && SAFE.test(tone) ? cornerIcon(nameToneIconPath(tone), className) : null;
}

/** The "About you" tiles (screens/profile.js): p-<field>-<value>, field team, logicBy or assetsBy (design-record.js VALUE_LABELS). */
/** The scope page's purposes (screens/scope.js, 2026-12-10): one picture each in choice-icons/scope/. */
export const scopeIconPath = (purpose) => `${CHOICE_ICON_DIR}/scope/s-${purpose}.webp`;
export function scopeIcon(purpose) {
  return purpose && SAFE.test(purpose) ? cornerIcon(scopeIconPath(purpose), 'g-scope-icon') : null;
}

export const profileIconPath = (field, value) => `${CHOICE_ICON_DIR}/profile/p-${field}-${value}.webp`;

export function profileIcon(field, value) {
  return field && SAFE.test(field) && SAFE.test(String(value ?? '')) ? cornerIcon(profileIconPath(field, value), 'g-xp-icon') : null;
}

/** The tone pictures (screens/tone.js). The 13 reviewed tones use the randomiser's hook-reel icons, read only; the
 * six drafted tones (tones-drafted.json, 2026-12-06) and the five family labels have their own in choice-icons/tones/. */
export const TONE_ICON_DIR = `${CHOICE_ICON_DIR}/tones`;
export const toneIconPath = (entry) =>
  entry && entry.source === 'drafted' ? `${TONE_ICON_DIR}/t-${entry.id}.webp` : `concepts/_media/randomiser/hooks/${entry && entry.id}.webp`;
export const toneFamilyIconPath = (familyId) => `${TONE_ICON_DIR}/f-${familyId}.webp`;

export function toneIcon(entry, className = 'g-tone-icon') {
  return entry && SAFE.test(entry.id || '') ? cornerIcon(toneIconPath(entry), className) : null;
}

export function toneFamilyIcon(familyId, className = 'g-tone-family-icon') {
  return familyId && SAFE.test(familyId) ? cornerIcon(toneFamilyIconPath(familyId), className) : null;
}

/**
 * The "How it looks" pictures (2026-12-06). Flat three-colour icons (recolourable, like the rest) for the light, the
 * finish, the characters, the world, the menus, the HUD amount and each HUD element, in choice-icons/look/ as
 * <prefix>-<id>: l light, f finish, c characters, w world, m menus, h HUD amount, e HUD element. The win conditions and the
 * player outfit are in choice-icons/shape/ (s-win-<id>, s-outfit-<id>) beside the other How it plays icons.
 */
export const lookIconPath = (prefix, id) => `${CHOICE_ICON_DIR}/look/${prefix}-${id}.webp`;

export function lookIcon(prefix, id, className = 'g-tone-icon') {
  return prefix && SAFE.test(prefix) && SAFE.test(String(id ?? '')) ? cornerIcon(lookIconPath(prefix, id), className) : null;
}

/** The small pictures on the art style tiles: one shared little scene drawn in each style (look-pictures/). */
export const LOOK_PICTURE_DIR = 'concepts/_media/look-pictures';
export const stylePicturePath = (id) => `${LOOK_PICTURE_DIR}/styles/${id}.webp`;
export const familyPicturePath = (id) => `${LOOK_PICTURE_DIR}/families/${id}.webp`;

export function lookPicture(kind, id, className = 'g-pic') {
  if (!id || !SAFE.test(String(id))) return null;
  const src = kind === 'families' ? familyPicturePath(id) : stylePicturePath(id);
  return h('img', { class: className, src, alt: '', loading: 'lazy', decoding: 'async', 'aria-hidden': 'true' });
}

/**
 * The gameplay question route's pictures (2026-12-07, screens/route.js): <prefix>-<id> in choice-icons/route/. v what players do,
 * b how many, g age, k what else is in it, s structure, p progress, m playing together, h big match flow, d session, r match
 * length, x scariness, y violence, f flashing lights, e what players earn, o rounds, w how it is won, z an answer to a
 * follow-up that shares a game type with another. The game setups reuse the game type pictures (t-<key>) and the Rules
 * questions the game types already ask reuse their answer pictures (a-<question>-<value>).
 */
export const routeIconPath = (prefix, id) => `${CHOICE_ICON_DIR}/route/${prefix}-${id}.webp`;

export function routeIcon(prefix, id, className) {
  return prefix && SAFE.test(prefix) && SAFE.test(String(id ?? '')) ? cornerIcon(routeIconPath(prefix, id), className) : null;
}

/**
 * The asset sources on the Assets step (screens/assets.js, 2026-12-16): as-<id> in choice-icons/assets/, one for each
 * placeholder and source in assets-plan.js.
 */
export const assetIconPath = (id) => `${CHOICE_ICON_DIR}/assets/as-${id}.webp`;

export function assetIcon(id, className = 'g-asset-icon') {
  return id && SAFE.test(id) ? cornerIcon(assetIconPath(id), className) : null;
}

/** The "kind of game" cards (screens/route.js pack step, 2026-12-14): q-<pack id> in choice-icons/route/, q-none for "a mix". */
export const packIconPath = (id) => routeIconPath('q', id);

export function packIcon(id, className) {
  return routeIcon('q', id, className);
}

/**
 * The answers to the design questions v2 (screens/route.js askV2, 2026-12-16): u-<question id>-<answer id> in
 * choice-icons/route/, one for every answer of the core questions in architecture/questions.json. The pack questions
 * (keyed <pack>.<question>) have no pictures of their own: the few shown as tiles on "Here's your game" borrow one that fits, for
 * the others no path is built and no box shows.
 */
const BORROWED = {
  'hero-set': ['u', 'control-one'],
  'hero-pick': ['q', 'hero-shooter'],
  'hero-team': ['u', 'control-party'],
  'hero-make': ['u', 'control-household'],
  'hero-none': ['u', 'control-pieces'],
  'story-none': ['q', 'build-sandbox'],
  'story-some': ['u', 'characters-talk'],
  'story-main': ['q', 'open-world-rpg'],
  'story-set': ['k', 'story'],
  'solo-shooter.fights-arenas': ['u', 'arrivals-waves'],
  'solo-shooter.fights-corridors': ['q', 'dungeon-crawler'],
  'solo-shooter.secrets-keys': ['k', 'puzzles'],
  'solo-shooter.secrets-none': ['u', 'worldShape-levels']
};
export const v2AnswerIconPath = (qKey, answerId) => routeIconPath(...(BORROWED[`${qKey}-${answerId}`] || ['u', `${qKey}-${answerId}`]));

export function v2AnswerIcon(qKey, answerId, className) {
  const other = BORROWED[`${qKey}-${answerId}`];
  if (other) return routeIcon(other[0], other[1], className);
  return qKey && SAFE.test(qKey) && SAFE.test(String(answerId ?? '')) ? routeIcon('u', `${qKey}-${answerId}`, className) : null;
}

/**
 * A setting's or a theme's picture as a corner icon (world-lists.js, 2026-12-21): `stem` is the path under concepts/_media/ without
 * the extension, as world-lists.json gives it (a Forge place's picture, or choice-icons/world/<s|t>-<id>).
 */
export function worldIcon(stem, className) {
  return stem && /^[a-z0-9_/-]+$/i.test(stem) ? cornerIcon(`concepts/_media/${stem}.webp`, className) : null;
}
