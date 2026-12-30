/**
 * name-banks.js - name suggestions for a game: one silly, one serious, one epic.
 *
 * 2026-12-05, Edward: "a page that was just to give your game a name, and then it'd have a suggestion of names
 * underneath it ... One silly, one serious, like one epic." The names are public/data/library/name-banks.json:
 *
 *   settings[<id>]      8 to 12 whole names per tone for every setting on the "Where is it set?" list, plus
 *                       `words` per tone, setting pieces that go in front of a game-type word;
 *   gameTypes[<key>]    game-type words per tone ("Showdown", "Scuffle"), so "Phantom Showdown" fits the game;
 *   generic             whole names for any place, for "Not sure yet", a brand game and "Describe your own";
 *   genericWords        setting-neutral pieces for "Not sure yet";
 *   own                 templates with the creator's own place in them ("{place} Panic").
 *
 * Everything here is pure: the guide's name screen and the design document's "Try X instead" both call it, so
 * they offer the same names in the same order. The order is a seeded shuffle of each tone's pool (seeded by the
 * design's setting, game type and tone), and round n takes the n-th name, so "Show me others" never repeats a
 * name until that tone's pool is used up, and a reshuffled pool never starts with the name it ended on.
 * The island-name files the randomiser reads (public/data/island-names/) are separate and unchanged.
 */

import { OPEN_SETTING, OWN_SETTING } from './gdd-library.js';

export const TONES = ['silly', 'serious', 'epic'];
export const TONE_LABELS = { silly: 'Silly', serious: 'Serious', epic: 'Epic' };
export const MAX_NAME = 60;

/* Words that end the place part of "a floating market above the clouds". */
const BREAKS = new Set(
  'above below beneath under over in on inside at by near of with without from through where that which who full made and or but for to into across around between behind beyond'.split(' ')
);
const LEADING = new Set('a an the some my our your this that'.split(' '));

const titleWord = (w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w);

/**
 * The creator's own place as a short title, for the templates: "a floating market above the clouds" gives
 * "Floating Market". Up to three words; null when nothing usable is left.
 */
export function placeFrom(text) {
  const words = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9' -]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  while (words.length && LEADING.has(words[0])) words.shift();
  const kept = [];
  for (const w of words) {
    if (BREAKS.has(w) && kept.length) break;
    if (BREAKS.has(w)) continue;
    kept.push(w);
  }
  /* The noun is at the end ("a giant's overgrown back garden"), so a long place loses its first words. */
  while (kept.length > 3) kept.shift();
  /* A long place keeps its last words ("Sweet Factory"), which carry the noun. */
  while (kept.length > 1 && kept.join(' ').length > 26) kept.shift();
  const place = kept.map(titleWord).join(' ').trim();
  return place && place.length <= 26 ? place : null;
}

const key = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Every name a design can be offered, per tone: the setting's whole names, then setting words paired with
 * game-type words. A name sits in one tone only (the first that has it) and appears once.
 */
export function namePools(banks, record = {}) {
  const pools = { silly: [], serious: [], epic: [] };
  if (!banks) return pools;
  const seen = new Set();
  const add = (tone, name) => {
    const n = String(name || '').trim();
    if (!n || n.length > MAX_NAME || seen.has(key(n))) return;
    seen.add(key(n));
    pools[tone].push(n);
  };
  const type = (banks.gameTypes || {})[record.gameTypeKey] || null;
  const entry = record.setting && record.setting !== OWN_SETTING ? (banks.settings || {})[record.setting] : null;
  const place = record.setting === OWN_SETTING ? placeFrom(record.settingText) : null;

  for (const tone of TONES) {
    if (entry && record.setting !== OPEN_SETTING) {
      for (const n of entry[tone] || []) add(tone, n);
      pairs((entry.words || {})[tone], type && type[tone]).forEach((n) => add(tone, n));
    } else if (place) {
      /* "The Nell's Old House" is not English. */
      const owned = /^\S+'s\b/.test(place);
      for (const t of (banks.own || {})[tone] || []) if (!owned || !/\bthe \{place\}/i.test(t)) add(tone, t.replace(/\{place\}/g, place));
    } else {
      for (const n of (banks.generic || {})[tone] || []) add(tone, n);
      pairs((banks.genericWords || {})[tone], type && type[tone]).forEach((n) => add(tone, n));
    }
  }
  return pools;
}

/** Setting word i with type word i: four words and three type words make four names, each word used once. */
function pairs(words, typeWords) {
  if (!Array.isArray(words) || !Array.isArray(typeWords) || !typeWords.length) return [];
  return words.map((w, i) => `${w} ${typeWords[i % typeWords.length]}`).filter((n) => n.length <= 28);
}

/** The seed for a design: the same choices give the same order, on the name screen and in the document. */
export function nameSeed(record = {}) {
  return [record.setting || '', record.setting === OWN_SETTING ? record.settingText || '' : '', record.gameTypeKey || '', record.tone || '', record.brandKey || ''].join('|');
}

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function random(seed) {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seeded shuffle: the same list and seed always give the same order. */
export function seededOrder(list, seed) {
  const out = [...list];
  const next = random(seed);
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function cycleOrder(pool, seed, cycle) {
  const order = seededOrder(pool, `${seed}#${cycle}`);
  if (cycle > 0 && order.length > 1) {
    const before = seededOrder(pool, `${seed}#${cycle - 1}`);
    if (order[0] === before[before.length - 1]) [order[0], order[1]] = [order[1], order[0]];
  }
  return order;
}

/** The n-th name of a pool in its seeded order: every name once per pass, a new order each pass. */
export function nameAt(pool, seed, n) {
  if (!pool || !pool.length) return null;
  const round = Math.max(0, Math.floor(n) || 0);
  return cycleOrder(pool, seed, Math.floor(round / pool.length))[round % pool.length];
}

/** The three suggestions for round n: [{ tone, label, name }], one per tone that has names. */
export function suggestionsFor(banks, record, round = 0) {
  const pools = namePools(banks, record);
  const seed = nameSeed(record);
  return TONES.filter((t) => pools[t].length).map((tone) => ({ tone, label: TONE_LABELS[tone], name: nameAt(pools[tone], `${seed}|${tone}`, round) }));
}

/**
 * One idea at a time, for the design document's "Try X instead": the tones take turns (silly, serious, epic,
 * silly...) through the same orders the name screen uses, skipping the name the game already has.
 */
export function ideaFor(banks, record, step = 0, current = '') {
  const pools = namePools(banks, record);
  const seed = nameSeed(record);
  const tones = TONES.filter((t) => pools[t].length);
  if (!tones.length) return null;
  const total = tones.reduce((sum, t) => sum + pools[t].length, 0);
  for (let s = step; s < step + total + 1; s += 1) {
    const tone = tones[s % tones.length];
    const name = nameAt(pools[tone], `${seed}|${tone}`, Math.floor(s / tones.length));
    if (name && key(name) !== key(String(current || ''))) return { tone, label: TONE_LABELS[tone], name, step: s };
  }
  return null;
}
