/**
 * scene.js - "Set the scene": the three boxes about the world, each with four suggestions made from what the creator already told us (2026-12-29).
 * What is asked for, when it is asked again, and what a click does to a box. The page is in screens/design-walk.js, the AI in server/scene-ideas.mjs.
 *
 * Kept on state.design.walk.scene (saved with the game):
 *   where, play, look   { key: what the four were made from, list: [texts], seen: [texts], why }
 *   picks               { where: { own, idea } ... }: the suggestion in a box, and the creator's own words before it
 *
 * Pure: no DOM, no network.
 */
import { aboutChildren, isRomance } from '../grown-ups.js';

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
export const ownWords = (design, box) => { const p = pickedIn(design, box); return p ? text(p.own) : text(design[SCENE_FIELD[box]]); };

/** A click: the suggestion goes in, takes the place of the last one, or comes out again. Their own words are never lost. */
export function pickScene(design, box, idea) {
  const s = sceneOf(design);
  const now = pickedIn(design, box);
  const own = ownWords(design, box);
  if (now && now.idea === idea) { delete s.picks[box]; return own; }
  s.picks[box] = { own, idea };
  return joined(own, idea);
}

/** What the four under a box are made from. When it changes, others are asked for. The place leads: the people and the look follow it. */
export function sceneKey(design, box, base) {
  const own = (x) => mains(ownWords(design, x)).sort();
  const place = mains(design[SCENE_FIELD.where]).sort();
  /* Somebody they wrote about says where it could be, until there is a place. */
  if (box === 'where') return JSON.stringify([base, own('where'), place.length ? [] : own('play')]);
  return JSON.stringify([base, place, own('play'), ...(box === 'look' ? [own('look')] : [])]);
}
/** The boxes whose four no longer fit what is known. */
export const staleBoxes = (design, base) => SCENE_BOXES.filter((x) => (sceneOf(design)[x] || {}).key !== sceneKey(design, x, base));

/** They typed something new in a box and its four were made for other words: not to be clicked until the next four are here. */
export const waitsFor = (design, box, base) => { const s = sceneOf(design)[box]; return Boolean(s && s.list && ownWords(design, box) && s.key !== sceneKey(design, box, base)); };

/** The grey words in an empty box: this game's own once there are any, else ones that suit every game. */
const PLAIN = { where: 'A place, a time, what is odd about it', play: 'Who they are, and one thing about them', look: 'Games, films, art, toys, colours' };
export function sceneExample(design, box) {
  const list = (sceneOf(design)[box] || {}).list || [];
  const one = list.filter((x) => x !== 'No character').pop();
  return one ? `For example: ${one.charAt(0).toLowerCase()}${one.slice(1)}` : PLAIN[box];
}

/** Dating or romance between adults in it: from everything the creator wrote. A game about children is not called one about adults. */
export const romanceIn = (design) => { const d = design || {}; const w = d.walk || {}; const all = [d.playsLike || (d.route || {}).playsLike, d.desc, d.worldText, d.playText, d.castText, w.hero, w.foe]; return isRomance(...all) && !aboutChildren(...all, d.lookText); };
