/**
 * design-chat-director.js - what the AI chat does next, decided by rules (2026-12-08). Pure: no DOM, no fetch.
 *
 * Two jobs.
 *  1. The picture steps. Once the game type, the setting (or brand) and the tone are known, the chat SHOWS the art styles
 *     (four pictures that suit the game) and then the colour schemes (three, as strips and a small scene), and the creator
 *     clicks one. The options come from the same rules as the guide's own pages (lookGuess, rankPalettes), so they are
 *     relevant, never random.
 *  2. The script. With no AI (no key, or the AI failed) the chat asks the same short questions itself, one at a time, with
 *     buttons, and fills everything else with the best guess, so the flow cannot dead-end.
 *
 * `next(...)` returns the next step; `choose(...)` applies the creator's answer to the record (marked as theirs); `presume`
 * fills every other field with a guess, so "Your game so far" is complete and the document has everything it reads.
 */

import { VALUE_LABELS, applyDefaults, isRealBrand, offeredIds, typeDefaults, settingGroupOf } from './design-record.js';
import { applyEdit } from './design-fields.js';
import { familiesFor, lookEntry, lookGuess, stylesIn, familyOfStyle } from './design-looks.js';
import { rankPalettes, rolesOfEntry, rolesFor } from './style/palette-logic.js';
import { chatGameTypeIds } from './design-fields.js';

export const LOOK_PICTURE_DIR = 'concepts/_media/look-pictures';

/** The steps of the script, in order. The look steps are shared with the AI mode. */
export const SCRIPT = ['gameTypeKey', 'setting', 'tone', 'playerCount', 'artStyle', 'palette'];

const label = (lib, kind, id) => (lib && lib[kind] && lib[kind][id] && lib[kind][id].label) || id;

const typeLabel = (lib, dataset, id) => (lib.gameType[id] && lib.gameType[id].label) || (dataset.gameTypes[id] && dataset.gameTypes[id].label) || id;

/* ------------------------------------------------------------------------------------------------ */
/* What is known                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

/** True when the three things the picture steps need are known (a brand stands in for the setting). */
export const coreKnown = (record) => Boolean(record.gameTypeKey && (isRealBrand(record.brandKey) || record.setting) && record.tone);

/** A brand game takes its art and colours from the brand: the picture steps are skipped. */
export const looksFixed = (record) => isRealBrand(record.brandKey);

/* ------------------------------------------------------------------------------------------------ */
/* Options                                                                                          */
/* ------------------------------------------------------------------------------------------------ */

/** Up to eight game types for the first question, one per category, labelled the way the guide labels them. */
export function typeChoices(lib, dataset, { devMode = false } = {}) {
  const ids = [...chatGameTypeIds(dataset, offeredIds(lib, { devMode, dataset }))];
  const seen = new Set();
  const out = [];
  for (const id of ids) {
    const cat = dataset.gameTypes[id].category;
    if (seen.has(cat)) continue;
    seen.add(cat);
    out.push({ value: id, label: typeLabel(lib, dataset, id) });
    if (out.length === 8) break;
  }
  return out;
}

/** The game type a few words point at, or null: a label (or a long word of one) that appears in the text. */
export function typeFromText(text, lib, dataset, { devMode = false } = {}) {
  const t = String(text || '').toLowerCase();
  if (!t.trim()) return null;
  let best = null;
  let bestScore = 0;
  for (const id of chatGameTypeIds(dataset, offeredIds(lib, { devMode, dataset }))) {
    const name = String(typeLabel(lib, dataset, id) || '').toLowerCase();
    if (!name) continue;
    let score = t.includes(name) ? 10 : 0;
    for (const w of name.split(/[^a-z]+/).filter((x) => x.length >= 4)) if (t.includes(w)) score += 3;
    if (score > bestScore) { best = id; bestScore = score; }
  }
  return best;
}

/** Six settings, one from each group of the guide's list, so the buttons are different from each other. */
export function settingChoices(lib, { devMode = false, dataset = null } = {}) {
  const offered = offeredIds(lib, { devMode, dataset });
  const out = [];
  for (const g of lib.settingGroups || []) {
    const s = g.settings.find((x) => offered.settingChoices.has(x.id) && !['your-own', 'not-sure-yet'].includes(x.id));
    if (s) out.push({ value: s.id, label: label(lib, 'setting', s.id) });
    if (out.length === 6) break;
  }
  return out;
}

/** Five tones: the game type's usual first, then others spread across the list. */
export function toneChoices(lib, record, { devMode = false, dataset = null } = {}) {
  const all = [...offeredIds(lib, { devMode, dataset }).toneChoices];
  const usual = (typeDefaults(lib, record.gameTypeKey) || {}).tone;
  const picks = [];
  if (usual && all.includes(usual)) picks.push(usual);
  const step = Math.max(1, Math.floor(all.length / 6));
  for (let i = 0; picks.length < 5 && i < all.length; i += step) if (!picks.includes(all[i])) picks.push(all[i]);
  return picks.map((id) => ({ value: id, label: label(lib, 'tone', id) }));
}

export const playerChoices = () => Object.entries(VALUE_LABELS.playerCount).map(([value, text]) => ({ value, label: text }));

/**
 * Four art styles that suit this game: the best guess first, then the best of other families (the camera decides which are
 * allowed), each with the picture the style stage already has and its one line.
 */
export function artOptions(lib, record, count = 4) {
  const guess = lookGuess(lib, record).artStyle;
  const fams = familiesFor(lib, record.camera);
  const ids = [];
  if (guess) ids.push(guess);
  const guessFamily = familyOfStyle(lib, guess);
  for (const f of fams) {
    if (f === guessFamily) continue;
    const s = stylesIn(lib, f, record.camera)[0];
    if (s && !ids.includes(s)) ids.push(s);
  }
  /* Fewer than four families to choose from: fill up with the other styles of the guessed family. */
  for (const s of stylesIn(lib, guessFamily, record.camera)) if (!ids.includes(s)) ids.push(s);
  return ids.slice(0, count).map((id, i) => {
    const e = lookEntry(lib, 'artStyle', id) || {};
    return { id, label: e.label || id, line: e.line || '', family: e.family || null, best: i === 0, img: `${LOOK_PICTURE_DIR}/styles/${id}.webp` };
  });
}

const hue = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (!d) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};
const hueGap = (a, b) => { const d = Math.abs(hue(a) - hue(b)); return Math.min(d, 360 - d); };

/** Three colour schemes: the best fit, then the next two that differ from it in hue, each with its eight roles. */
export function paletteOptions(lib, record, count = 3) {
  const rank = rankPalettes(lib, record);
  const P = lib.looks.palettes;
  const pool = rank.suggested.filter((id) => P[id] && P[id].colors);
  const chosen = [];
  for (const id of pool.slice(0, 7)) {
    const roles = rolesOfEntry(P[id]);
    if (chosen.every((c) => hueGap(c.roles.main, roles.main) >= 40 || hueGap(c.roles.accent, roles.accent) >= 60)) chosen.push({ id, roles });
    if (chosen.length === count) break;
  }
  for (const id of pool) if (chosen.length < count && !chosen.some((c) => c.id === id)) chosen.push({ id, roles: rolesOfEntry(P[id]) });
  for (const id of rank.generic) if (chosen.length < count && P[id] && P[id].colors && !chosen.some((c) => c.id === id)) chosen.push({ id, roles: rolesOfEntry(P[id]) });
  return chosen.map((c, i) => ({ id: c.id, label: P[c.id].label, line: P[c.id].line || '', roles: c.roles, best: i === 0 }));
}

/* ------------------------------------------------------------------------------------------------ */
/* Choosing and presuming                                                                           */
/* ------------------------------------------------------------------------------------------------ */

/** Fill every field still empty with the best guess (never marks anything as the creator's own). */
export function presume(record, lib) {
  if (!record.gameTypeKey) return record;
  /* The tone is one of the things worth asking, so it is never presumed here. */
  const tone = record.tone;
  applyDefaults(record, lib);
  record.tone = tone || null;
  return record;
}

/** Apply the creator's pick (a button, a picture) as theirs. `field` is a record field; `value` as design-fields expects. */
export function choose(record, field, value, ctx) {
  const key = field === 'setting' ? `setting:${value}` : value;
  let next = applyEdit(record, field, key, ctx);
  /* A new game type re-guesses the shape, the camera and the looks; a new art style re-guesses the colours unless chosen. */
  if (field === 'gameTypeKey') for (const f of ['players', 'playerCount', 'world', 'session', 'camera', 'controls', 'win']) if (!(next.sure || {})[f]) next[f] = null;
  if (field === 'artStyle' && !(next.sure || {}).palette) next.palette = null;
  next = presume(next, ctx.lib);
  return next;
}

/* ------------------------------------------------------------------------------------------------ */
/* What happens next                                                                                */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The next step of the picture/script flow, given the record and which look steps are done.
 *   { kind: 'chips', field, text, chips }   a short question with buttons (script mode only)
 *   { kind: 'art' | 'palette', text, options }
 *   { kind: 'done' }
 * `scripted` is true when there is no AI: the script also asks the type, setting, tone and player count.
 */
export function next(record, { lib, dataset, looksDone = {}, scripted = false, devMode = false }) {
  if (scripted) {
    if (!record.gameTypeKey) return { kind: 'chips', field: 'gameTypeKey', text: 'What kind of game is it? Pick the closest, or describe it in a few words.', chips: typeChoices(lib, dataset, { devMode }) };
    if (!isRealBrand(record.brandKey) && !record.setting) return { kind: 'chips', field: 'setting', text: 'Where is it set?', chips: settingChoices(lib, { devMode, dataset }) };
    if (!record.tone) return { kind: 'chips', field: 'tone', text: 'How should it feel?', chips: toneChoices(lib, record, { devMode, dataset }) };
    if (!(record.sure || {}).playerCount) return { kind: 'chips', field: 'playerCount', text: 'How many people play at once?', chips: playerChoices() };
  }
  if (!coreKnown(record)) return { kind: 'wait' };
  if (!looksFixed(record)) {
    if (!looksDone.art) return { kind: 'art', text: 'Here are four looks that suit your game. Click the one you like.', options: artOptions(lib, record) };
    if (!looksDone.palette) return { kind: 'palette', text: 'And three colour schemes for it. Click the one you like.', options: paletteOptions(lib, record) };
  }
  return { kind: 'done' };
}

/** A few plain lines on what the game now is, and what was presumed, for the closing message. */
export function summary(record, { lib, dataset }) {
  const type = typeLabel(lib, dataset, record.gameTypeKey);
  const where = isRealBrand(record.brandKey) ? `in the world of ${(dataset.brands.find((b) => b.id === record.brandKey) || {}).label || record.brandKey}` : record.setting ? `set in ${label(lib, 'setting', record.setting)}` : '';
  const look = [record.artStyle && label(lib.looks, 'styles', record.artStyle), record.palette && label(lib.looks, 'palettes', record.palette)].filter(Boolean).join(', ');
  const lines = [
    `${type}${where ? `, ${where}` : ''}, feeling ${String(label(lib, 'tone', record.tone) || '').toLowerCase()}.`,
    record.playerCount ? `${VALUE_LABELS.playerCount[record.playerCount] || record.playerCount}, ${(VALUE_LABELS.session[record.session] || '').toLowerCase()}.` : '',
    look ? `Look: ${look}.` : ''
  ].filter(Boolean);
  lines.push('Everything else (the camera, controls, how it is won, the interface, who builds it, the business case) is filled in as a best guess, and you can change any of it on the next page.');
  return lines;
}

export { rolesFor, settingGroupOf };
