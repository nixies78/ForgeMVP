/**
 * world-pic.js - "Is this how you imagined it?": one picture of the creator's own place in the look they gave (2026-12-29, the owner: having just
 * said how it looks, being asked "Which of these looks right?" was "silly"). What was given, what the picture was drawn from, and the small
 * buttons that put a guessed light, fog or finish right. walk.js asks for the picture; server/world-picture.mjs draws it.
 */
import { lookContext } from '../look-match.js';
import { tidyRefs } from '../look-direction.js';
import { briefOf, briefText, chosenLook } from '../look-brief.js';
import { ownLook, titlesIn } from './scene.js';
import { gapAnswers } from '../idea-how.js';

/** Words, titles, or an art style they chose themselves. A stock picture picked while they had said nothing is not one of these. */
export const lookGiven = (design) => {
  const d = design || {};
  const w = d.walk || {};
  return Boolean(String(d.lookText || '').trim() || ((d.confirmed || {}).artStyle && !w.pickedLook));
};

const wordsKey = (d) => JSON.stringify([d.worldText, d.playText, d.lookText, d.desc].map((x) => String(x || '').trim()));
const ageOf = (record) => lookContext(record).age;

/** The answers to the last questions that change what there is to see. */
const seenAnswers = (design) => gapAnswers(design).filter((x) => x.topic === 'place' || x.topic === 'who').map((x) => x.answer).join(' ');

/** All that a picture is drawn from. */
export function drawnFrom(design, record) {
  return { words: wordsKey(design), place: JSON.stringify([record.worldSetting || null, record.themes || '']), style: record.artStyle || null, light: record.light || null, fog: record.fog || null, finish: record.finish || null, age: ageOf(record),
    /* While something they named leads the look, an answer picked by hand changes the picture even when it was the guess already. */
    /* An answer on the page of last questions about a place or somebody: the picture is from before it. Only when there is one, so older pictures stay as good as they were. */
    ...(seenAnswers(design) ? { asked: seenAnswers(design) } : {}),
    ...(briefOf(record) ? { chosen: chosenLook(record).filter((f) => f !== 'palette').join() } : {}),
    /* Their own version of the art style, and names read as they typed them. */
    ...(record.artText ? { art: briefText(briefOf(record)) } : {}), ...((design.lookNot || []).length ? { not: design.lookNot.join() } : {}) };
}

/** The picture for the words as they are now, or null: one drawn for other words is not shown again. */
export function worldPicNow(design) {
  const p = ((design || {}).walk || {}).worldPic;
  return p && p.src && p.from && p.from.words === wordsKey(design) ? p : null;
}
/** Has this place been asked for already, whatever came of it? Then only a button asks again. */
export const worldPicAsked = (design) => ((design || {}).walk || {}).worldAsked === wordsKey(design);
/** An answer above it changed since it was drawn. */
export function worldPicOld(design, record) {
  const p = worldPicNow(design);
  if (!p) return false;
  const now = drawnFrom(design, record);
  return lookMoved(now, p.from) || Object.keys(now).some((k) => now[k] !== p.from[k]);
}
/** Back from their own art style to Forge's, or the other way. */
const lookMoved = (now, from) => ['art', 'not'].some((k) => (now[k] || '') !== (from[k] || ''));
/**
 * The one for the document: the last picture they were shown. It stays when a word is changed afterwards (it used to vanish from the finished
 * document after one small edit), with a line under it saying it is older; only a younger age rating takes it out, as it may be too strong.
 */
export function worldPicFor(design, record) {
  const p = ((design || {}).walk || {}).worldPic;
  if (!p || !p.src || !p.from) return null;
  return (p.from.age || 12) <= (ageOf(record) || 12) ? p.src : null;
}
/** Is the picture in the document from before a change to the words, the place or the look? */
export function worldPicStale(design, record) {
  const p = ((design || {}).walk || {}).worldPic;
  if (!p || !p.from) return false;
  const now = drawnFrom(design, record);
  /* What was only confirmed by going on (chosen) leaves the picture as it was. */
  return lookMoved(now, p.from) || Object.keys(now).some((k) => k !== 'age' && k !== 'chosen' && now[k] !== p.from[k]);
}

/** What is sent. The titles go along only so that none is ever written into the picture. */
export function worldPicBody(design, record) {
  const c = lookContext(record);
  return {
    who: 'world', place: c.place, hero: String(design.playText || '').trim(), cast: String(record.castText || design.castText || '').trim(), like: String((design.route || {}).playsLike || design.playsLike || '').trim().slice(0, 200), desc: [String(design.desc || '').trim(), ...gapAnswers(design).filter((x) => !['place', 'who', 'players'].includes(x.topic)).map((x) => x.answer)].filter(Boolean).join('. '), words: c.words,
    setting: c.setting, themes: c.themes, tone: c.tone, age: c.age, names: [...new Set([...titlesIn(design).map((x) => x.t), ...tidyRefs(design.refs).map((r) => r.name)])].filter(Boolean),
    camera: record.camera || null, style: record.artStyle || null, light: record.light || null, fog: record.fog || null, finish: record.finish || null,
    /* Their own words apart from the titles, and what they picked by hand: only those come before how the titles really look. */
    own: String(ownLook(design) || '').trim(), literal: design.lookNot || [], look: briefOf(record), chosen: chosenLook(record), palette: (record.confirmed || {}).palette ? record.palette || null : null
  };
}

/* ------------------------------- the small buttons ------------------------------- */

const BRIGHTER = { 'pitch-dark': 'moonlit-night', 'lamps-only': 'golden-hour', 'moonlit-night': 'dusk', 'neon-night': 'dusk', dusk: 'golden-hour', overcast: 'bright-midday', 'golden-hour': 'bright-midday' };
const DARKER = { 'bright-midday': 'overcast', 'golden-hour': 'dusk', overcast: 'dusk', dusk: 'moonlit-night', 'neon-night': 'moonlit-night', 'moonlit-night': 'pitch-dark', 'lamps-only': 'pitch-dark' };
const MORE_FOG = { none: 'light', light: 'heavy' };
const LESS_FOG = { heavy: 'light', light: 'none' };
const LESS_GRIT = { 'gritty-film': 'clean', 'old-tv': 'clean' };
const MORE_GRIT = { clean: 'gritty-film', 'soft-glow': 'gritty-film', dreamy: 'gritty-film' };

/** The buttons for these answers: [{ id, label, field, to }]. `open(field)` says which answers are still guesses, or were set by a button here. */
export function nudgesFor(record, open) {
  const at = (id, label, field, map) => (open(field) && map[record[field]] ? { id, label, field, to: map[record[field]] } : null);
  const young = (ageOf(record) || 12) < 12;
  return [
    at('brighter', 'Brighter', 'light', BRIGHTER),
    /* Almost no light at all is no place for the youngest. */
    young && DARKER[record.light] === 'pitch-dark' ? null : at('darker', 'Darker', 'light', DARKER),
    at('more-fog', 'More fog', 'fog', MORE_FOG), at('less-fog', 'Less fog', 'fog', LESS_FOG),
    at('less-gritty', 'Less gritty', 'finish', LESS_GRIT), young ? null : at('grittier', 'Grittier', 'finish', MORE_GRIT)
  ].filter(Boolean);
}
