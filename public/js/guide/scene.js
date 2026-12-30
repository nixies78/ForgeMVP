/**
 * scene.js - "Set the scene": the three boxes about the world, each with four suggestions made from what the creator already told us (2026-12-29).
 * What is asked for, when it is asked again, and what a click does to a box. The page is in screens/design-walk.js, the AI in server/scene-ideas.mjs.
 *
 * Kept on state.design.walk.scene (saved with the game):
 *   where, play   { key: what the four were made from, list: [texts], seen: [texts], why }; made once, and changed only by "Four more"
 *   look          the same, with list: { known: [{ t: title, k: 'game' | 'film' | 'tv' | 'book' }], stylised: [...] }
 *   titles, lookOwn     the titles they clicked, and their own words beside them (together they are design.lookText)
 *   picks               { where: { own, idea } ... }: the suggestion in a box, and the creator's own words before it
 *
 * Pure: no DOM, no network.
 */
import { aboutChildren, romanceGame } from '../grown-ups.js';

/** The name of the page. It is said here and nowhere else. */
export const SCENE_TITLE = 'Set the scene';
export const SCENE_BOXES = ['where', 'play', 'look'];
/** Which field of the design each box writes. */
export const SCENE_FIELD = { where: 'worldText', play: 'playText', look: 'lookText' };

const SMALL = new Set('a an and the of in on at to with for from is are who that this as by or but my your you i it its'.split(' '));
/* A magical school and a magical college are the same place, called by the grown-up name where there is romance. */
const mains = (t) => [...new Set((String(t || '').toLowerCase().replace(/\b(schools?|academy|academies|colleges?|university|universities)\b/g, 'school').match(/[\p{L}\p{N}']+/gu) || []).filter((x) => x.length > 1 && !SMALL.has(x)))];
const text = (v) => String(v || '').trim();

export const sceneOf = (design) => {
  const w = design.walk || (design.walk = {});
  if (!w.scene || typeof w.scene !== 'object') w.scene = {};
  if (!w.scene.picks) w.scene.picks = {};
  return w.scene;
};

/** Their words with a suggestion after them. One that already says all they wrote stands on its own. */
export function joined(own, idea) {
  const mine = text(own);
  if (!mine) return idea;
  const has = new Set(mains(idea));
  if (mains(mine).every((x) => has.has(x))) return idea;
  return `${mine.replace(/[\s.,;]+$/, '')}. ${idea}`;
}
/** The suggestion that is in the box now, untouched, or null. */
export function pickedIn(design, box) {
  const p = sceneOf(design).picks[box];
  return p && text(design[SCENE_FIELD[box]]) === joined(p.own, p.idea) ? p : null;
}
/** What the creator typed in a box themselves, without the suggestion they clicked. */
export const ownWords = (design, box) => { if (box === 'look') return text(ownLook(design)); const p = pickedIn(design, box); return p ? text(p.own) : text(design[SCENE_FIELD[box]]); };

/** A click: the suggestion goes in, takes the place of the last one, or comes out again. Their own words are never lost. */
export function pickScene(design, box, idea) {
  const s = sceneOf(design);
  const now = pickedIn(design, box);
  const own = ownWords(design, box);
  if (now && now.idea === idea) { delete s.picks[box]; return own; }
  s.picks[box] = { own, idea };
  return joined(own, idea);
}

/**
 * What the suggestions under a box were made from: the opening words, the kind of game, the rating and the feeling, all of them picked on pages
 * before this one (and, for the character, who the player
 * plays). Nothing on the page itself changes it (2026-12-29, the owner: "Let's not make them change for the time being"): only "Four more" does.
 */
export const sceneKey = (box, { like, desc, kind, age, tone, who }) => JSON.stringify([like, desc, kind, age, tone || null, ...(box === 'play' && who ? [who] : [])]);
const wordsKey = (design) => JSON.stringify(SCENE_BOXES.map((x) => mains(ownWords(design, x)).sort()));
/** The boxes to ask for: never asked, or for another opening. One that came back empty is tried again once the words in the boxes changed. */
export const staleBoxes = (design, base) => SCENE_BOXES.filter((x) => {
  if (x === 'play' && base.nobody) return false;
  const s = sceneOf(design)[x] || {};
  if (s.key !== sceneKey(x, base) || (x === 'look' && Array.isArray(s.list))) return true;
  return !s.list && s.words !== wordsKey(design);
});
/** Ideas made for another feeling or another opening go at once: nobody should read, or pick, the old four while the new ones are on their way. */
export function dropOld(design, boxes, base) {
  const all = sceneOf(design);
  for (const x of boxes) if (all[x] && all[x].list && all[x].key !== sceneKey(x, base)) { const { list, seen, ...rest } = all[x]; all[x] = rest; }
}
/** What a box's answer is kept as. A refusal takes the old ones away; any other failure leaves them. */
export const keepScene = (design, box, base, list, seen, why) => ({ ...(list || why === 'unsafe' ? {} : sceneOf(design)[box] || {}), ...(list ? { list, seen } : {}), key: sceneKey(box, base), words: wordsKey(design), why: list ? null : why });

/** The place in the box, for telling whether the ideas under a box are still about it. `own`: only what they typed, not what they clicked. */
export const placeKey = (design, own = false) => mains(own ? ownWords(design, 'where') : design.worldText).sort().join(' ');
/** Ideas from before the place was written or picked stay as they are; the button for four more then says what the new ones will be about. */
export function moreWords(design, box) {
  const s = sceneOf(design)[box] || {};
  const now = placeKey(design, box === 'where');
  const moved = Boolean(now) && s.place !== undefined && s.place !== now;
  if (box === 'look') return moved ? 'More for this place' : 'More';
  return !moved ? 'Four more' : box === 'where' ? 'Four about what you wrote' : 'Four for this place';
}
/** An idea in its two parts: what it is called, and what that means. One without a name is all text. */
export const ideaParts = (t) => { const m = /^([^:]{2,60}): (.+)$/.exec(String(t || '')); return m ? { name: m[1], line: m[2] } : { name: '', line: String(t || '') }; };

/* --- "What should it look like?": titles to click, beside their own words --- */

export const MAX_TITLES = 6;
const LOOK_MAX = 400;
/* A book with one famous set of pictures: whose they are is what it looks like. */
const named = (t) => `${t.t} (${t.k === 'tv' ? 'TV' : t.k}${t.k === 'book' && t.by ? `, pictures by ${t.by}` : ''})`;
const sameTitle = (a, b) => a.t === b.t && a.k === b.k;
function lookWith(own, titles) {
  const tail = titles.map(named).join(', ');
  const mine = text(own).slice(0, LOOK_MAX - (tail ? tail.length + 8 : 0));
  return !tail ? mine : !mine ? tail : `${mine.replace(/[\s.,;]+$/, '')}. Like ${tail}`;
}
/** The titles in the answer. Changed somewhere else since, and it is all their own words now. */
export const titlesIn = (design) => { const s = sceneOf(design); const t = Array.isArray(s.titles) ? s.titles : []; return t.length && text(design.lookText) === lookWith(s.lookOwn, t) ? t : []; };
export const ownLook = (design) => (titlesIn(design).length ? String(sceneOf(design).lookOwn || '') : String(design.lookText || ''));
/** Their words and the titles as one answer: what the reading, the drawings and the document go by. */
export function setLook(design, own, titles = titlesIn(design)) {
  Object.assign(sceneOf(design), { lookOwn: String(own || ''), titles });
  return titles.length ? lookWith(own, titles) : String(own || '').slice(0, LOOK_MAX);
}
export function pickTitle(design, title) {
  const now = titlesIn(design);
  const on = now.some((x) => sameTitle(x, title));
  if (!on && now.length >= MAX_TITLES) return design.lookText;
  return setLook(design, ownLook(design), on ? now.filter((x) => !sameTitle(x, title)) : [...now, { t: title.t, k: title.k, ...(title.by ? { by: title.by } : {}) }]);
}
export const isPicked = (design, title) => titlesIn(design).some((x) => sameTitle(x, title));
/** The two rows on show. The ones they picked are in the box, so they need not stay here when others are asked for. */
export function titleRows(design) {
  const list = (sceneOf(design).look || {}).list;
  if (!list || Array.isArray(list)) return [[], []];
  return [list.known || [], list.stylised || []];
}
/**
 * A title typed out, as { title, rest: their other words }, or null. Only one that is on show, whole, and one kind of it: "Dune" typed where both
 * the film and the game are shown stays words. After a comma a title of one word also needs its capital, so "gris, cold" is a colour.
 */
export function titleTyped(design, typed, enter = false) {
  const t = String(typed || '');
  const cut = Math.max(t.lastIndexOf(','), t.lastIndexOf('\n'));
  const said = t.slice(cut + 1).trim();
  if (!said || titlesIn(design).length >= MAX_TITLES) return null;
  const hits = titleRows(design).flat().filter((x) => x.t.toLowerCase() === said.toLowerCase());
  if (hits.length !== 1 || isPicked(design, hits[0]) || (!enter && !said.includes(' ') && said !== hits[0].t)) return null;
  return { title: hits[0], rest: cut < 0 ? '' : t.slice(0, cut).trim() };
}
/** A list of titles as text, for "they have seen these". */
export const titleNames = (list) => (list && !Array.isArray(list) ? [...(list.known || []), ...(list.stylised || [])].map((x) => `${x.t} (${x.k})`) : []);

/** The grey words in an empty box: this game's own once there are any, else ones that suit every game. */
const PLAIN = { where: 'A place, a time, what is odd about it', play: 'Who they are, and what makes them worth playing', look: 'Your own words: colours, light, materials, or another title' };
export function sceneExample(design, box) {
  const list = box === 'look' ? [] : (sceneOf(design)[box] || {}).list || [];
  const one = list.filter((x) => x !== 'No character').pop();
  const say = one && box === 'where' ? ideaParts(one).name || one : one;
  return say ? `For example: ${say.charAt(0).toLowerCase()}${say.slice(1)}` : PLAIN[box];
}

/** Dating or romance between adults in it: from everything the creator wrote. A game about children is not called one about adults. */
export const romanceIn = (design) => { const d = design || {}; const w = d.walk || {}; return !aboutChildren(d.playsLike || (d.route || {}).playsLike, d.desc, d.worldText, d.playText, d.castText, w.hero, w.foe, w.peopleOwn, d.lookText) && romanceGame([d.playsLike || (d.route || {}).playsLike, d.desc, d.worldText, d.playText, w.hero], [d.castText, w.peopleOwn]); };
