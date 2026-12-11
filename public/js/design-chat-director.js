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
import { applyEdit, valueText } from './design-fields.js';
import { rulesFill } from './business/engine.js';
import { suggestionsFor } from './name-banks.js';
import { familiesFor, lookEntry, lookGuess, stylesIn, familyOfStyle } from './design-looks.js';
import { rankPalettes, rolesOfEntry, rolesFor } from './style/palette-logic.js';
import { chatGameTypeIds } from './design-fields.js';
import { PURPOSES, TEAM_CHOICES, purposeOf, skipsScreen, isLight } from './project-scope.js';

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
 * The stages, in order (2026-12-09, Edward: ONE question at a time, always wait for the answer). The page walks them the same
 * way with the AI and without it; the AI only reads the first description and any change asked for at the "is that right" stage.
 *   why       why the game is being made (2026-12-10, project-scope.js): it guesses the team, the time and the depth, and the
 *             depth decides which later stages are asked at all
 *   core      the game type, the setting (or brand) and the tone are known (script mode asks them with buttons)
 *   confirm   the decisions made so far, read back: "Is that right?"
 *   audience  who it is mainly for
 *   name      a name: suggestions, or their own
 *   desc      a description to confirm or rewrite
 *   artKind   what kind of look (a family of art, or words)
 *   art       the pictures of that look: confirm one
 *   palette   the colour schemes
 *   team      who is making it
 *   exp       their experience
 *   done      the summary and the button to the document
 */
export const STAGES = ['why', 'core', 'confirm', 'audience', 'name', 'desc', 'artKind', 'art', 'palette', 'team', 'exp', 'done'];

/**
 * True when the chat need not ask this stage:
 *   - the look stages, when a brand fixes the look or the depth is a sketch (the best guess stands);
 *   - who it is for, at a sketch (no business case is written);
 *   - who is making it, once the purpose has guessed it (the creator can change it in the document);
 *   - the experience, when the purpose says it (learning: a beginner; a production: experienced);
 *   - the core, once it is known.
 */
export function skipsStage(stage, record) {
  const sketch = skipsScreen(record, 'artstyle');
  if (['artKind', 'art', 'palette'].includes(stage)) return looksFixed(record) || sketch;
  if (stage === 'audience') return sketch || isLight(record);
  if (stage === 'team') return Boolean(record.purpose && record.team);
  if (stage === 'exp') return Boolean(purposeOf(record.purpose) && purposeOf(record.purpose).experienceLevel && record.experienceLevel);
  if (stage === 'core') return coreKnown(record);
  return false;
}

/** The stage after `stage`, skipping the ones the brand or the project's depth make unnecessary. */
export function stageAfter(stage, record) {
  let i = STAGES.indexOf(stage) + 1;
  while (i < STAGES.length - 1 && skipsStage(STAGES[i], record)) i += 1;
  return STAGES[Math.min(i, STAGES.length - 1)];
}

/** Where a fresh chat stands: 'why' until the purpose is known, then 'core' until the three things are, then 'confirm'. */
export const startStage = (record) => (!record.purpose ? 'why' : coreKnown(record) ? 'confirm' : 'core');

/** The purposes as buttons, with their one-liners. */
export const purposeChoices = () => PURPOSES.map((p) => ({ value: p.id, label: p.label, line: p.line }));

export const YES_WORDS = /^(yes|yep|yeah|yup|right|correct|ok|okay|sure|good|looks good|that's right|that is right|all good|fine)\b/i;
export const isYes = (text) => YES_WORDS.test(String(text || '').trim());

const sayText = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** The choice a text means: its label exactly, a label inside it, or the choice sharing the most long words. Null when none. */
export function matchChoice(text, choices) {
  const t = sayText(text);
  if (!t) return null;
  const exact = choices.find((c) => sayText(c.label) === t);
  if (exact) return exact;
  const inside = choices.find((c) => sayText(c.label).length >= 3 && t.includes(sayText(c.label)));
  if (inside) return inside;
  let best = null;
  let bestScore = 0;
  for (const c of choices) {
    const words = sayText(`${c.label} ${c.line || ''}`).split(' ').filter((w) => w.length >= 5);
    const score = words.filter((w) => t.includes(w)).length;
    if (score > bestScore) { best = c; bestScore = score; }
  }
  return best;
}

/** "Is that right?": the decisions read back, one short line each. */
export function confirmLines(record, { lib, dataset }) {
  const line = (field, name) => { const v = valueText(record, field, { lib, dataset }); return v ? `${name}: ${v}` : ''; };
  return [
    line('gameTypeKey', 'Kind of game'),
    line('playerCount', 'Players'),
    line('session', 'Session'),
    line('camera', 'Camera'),
    line('setting', 'Setting'),
    line('tone', 'Feel'),
    line('win', 'How it is won')
  ].filter(Boolean);
}

/** Audience buttons: the ones the game suggests first, then the rest. */
export function audienceChoices(lib, record, dataset) {
  const all = ((lib.business && lib.business.audiences) || []).map((a) => ({ value: a.id, label: a.label, line: a.help || '' }));
  const rank = rulesFill(record, dataset, lib, null).audience || [];
  return [...rank.map((id) => all.find((a) => a.value === id)).filter(Boolean), ...all.filter((a) => !rank.includes(a.value))].slice(0, 6);
}

/** Up to four name ideas for the game, as button labels (one per tone of the name banks). */
export function nameChoices(banks, record) {
  if (!banks) return [];
  return suggestionsFor(banks, record, 0).map((s) => s.name).filter(Boolean).slice(0, 4);
}

/** A description to start from: the rules' own, or what the creator already wrote. */
export function descriptionIdea(record, { lib, dataset }) {
  const b = rulesFill(record, dataset, lib, record.business);
  return String(b.description || b.pitch || record.desc || '').trim();
}

/** The art families that suit the camera, as buttons (their one-liners explain them). */
export function familyChoices(lib, record) {
  return familiesFor(lib, record.camera).map((id) => ({ value: id, label: lookEntry(lib, 'artFamily', id).label, line: lookEntry(lib, 'artFamily', id).line || '' }));
}

/** The pictures of one family (best fit for this game first, then the rest), up to `count`. */
export function artOptionsIn(lib, record, family, count = 4) {
  const guess = lookGuess(lib, record).artStyle;
  const ids = stylesIn(lib, family, record.camera);
  if (ids.includes(guess)) { ids.splice(ids.indexOf(guess), 1); ids.unshift(guess); }
  return ids.slice(0, count).map((id, i) => {
    const e = lookEntry(lib, 'artStyle', id) || {};
    return { id, label: e.label || id, line: e.line || '', family: e.family || null, best: i === 0, img: `${LOOK_PICTURE_DIR}/styles/${id}.webp` };
  });
}

export const teamChoices = () => TEAM_CHOICES.map((value) => ({ value, label: VALUE_LABELS.team[value] }));
export const experienceChoices = () => ['beginner', 'some', 'experienced'].map((value) => ({ value, label: VALUE_LABELS.experienceLevel[value] }));

/**
 * What the chat says next. `stage` is where it stands (STAGES); `family` the art family chosen at artKind.
 *   { kind: 'chips', field, text, chips: [{value,label}], list?, quote? }   a question with buttons (and the facts it is about)
 *   { kind: 'art' | 'palette', text, options }                              pictures to click
 *   { kind: 'wait' }   the AI is asking (core, with an AI)
 *   { kind: 'done' }
 * `scripted` is true when there is no AI: the core stage then asks the type, setting, tone and player count itself.
 */
export function next(record, { lib, dataset, stage = 'core', family = null, scripted = false, devMode = false, nameBanks = null }) {
  if (stage === 'why') {
    return { kind: 'chips', field: 'purpose', text: 'First, why are you making this game? It decides how many questions I ask: a game jam gets a few, a full production gets the lot. Pick one, or tell me in your own words.', chips: purposeChoices() };
  }
  if (stage === 'core') {
    if (scripted) {
      if (!record.gameTypeKey) return { kind: 'chips', field: 'gameTypeKey', text: 'What kind of game is it? Pick the closest, or describe it in a few words.', chips: typeChoices(lib, dataset, { devMode }) };
      if (!isRealBrand(record.brandKey) && !record.setting) return { kind: 'chips', field: 'setting', text: 'Where is it set?', chips: settingChoices(lib, { devMode, dataset }) };
      if (!record.tone) return { kind: 'chips', field: 'tone', text: 'How should it feel?', chips: toneChoices(lib, record, { devMode, dataset }) };
      if (!(record.sure || {}).playerCount) return { kind: 'chips', field: 'playerCount', text: 'How many people play at once?', chips: playerChoices() };
    }
    return { kind: 'wait' };
  }
  if (stage === 'confirm') {
    return { kind: 'chips', field: 'confirm', text: 'Here is what I have decided so far. Is that right?', list: confirmLines(record, { lib, dataset }), chips: [{ value: 'yes', label: 'Yes, that is right' }, { value: 'change', label: 'Change something' }] };
  }
  if (stage === 'audience') {
    return { kind: 'chips', field: 'audience', text: 'Who is it mainly for? Pick the closest, or type your own.', chips: audienceChoices(lib, record, dataset) };
  }
  if (stage === 'name') {
    const names = nameChoices(nameBanks, record);
    return { kind: 'chips', field: 'name', text: 'Do you already have a name for it? Type it below, or pick one of these ideas.', chips: [...names.map((n) => ({ value: n, label: n })), { value: '', label: 'Not yet, you choose' }] };
  }
  if (stage === 'desc') {
    return { kind: 'chips', field: 'desc', text: 'Here is a description to start from. Is it right, or would you like to write your own?', quote: descriptionIdea(record, { lib, dataset }), chips: [{ value: 'use', label: 'Use this' }, { value: 'own', label: 'I will write my own' }] };
  }
  if (stage === 'artKind') {
    return { kind: 'chips', field: 'artKind', text: 'What kind of look should the art have? Pick one, or type it in your own words (for example "like a cartoon" or "dark and realistic").', chips: familyChoices(lib, record) };
  }
  if (stage === 'art') {
    const fam = family && stylesIn(lib, family, record.camera).length ? family : familyOfStyle(lib, lookGuess(lib, record).artStyle) || familiesFor(lib, record.camera)[0];
    return { kind: 'art', family: fam, text: 'Here is that look. Click the picture that fits your game, or choose "Something else" to pick a different kind of look.', options: artOptionsIn(lib, record, fam) };
  }
  if (stage === 'palette') return { kind: 'palette', text: 'Now the colours. Which of these three feels right? Click one, or choose "Something else".', options: paletteOptions(lib, record) };
  if (stage === 'team') return { kind: 'chips', field: 'team', text: 'Who is making the game?', chips: teamChoices() };
  if (stage === 'exp') return { kind: 'chips', field: 'experienceLevel', text: 'And how much experience do you have with UEFN, the Fortnite editor?', chips: experienceChoices() };
  return { kind: 'done' };
}

/** A few plain lines on what the game now is, and what was presumed, for the closing message. */
export function summary(record, { lib, dataset }) {
  const type = typeLabel(lib, dataset, record.gameTypeKey);
  const where = isRealBrand(record.brandKey) ? `in the world of ${(dataset.brands.find((b) => b.id === record.brandKey) || {}).label || record.brandKey}` : record.setting ? `set in ${label(lib, 'setting', record.setting)}` : '';
  const look = [record.artStyle && label(lib.looks, 'styles', record.artStyle), record.palette && label(lib.looks, 'palettes', record.palette)].filter(Boolean).join(', ');
  const lines = [
    record.name ? `Called ${record.name}.` : '',
    `${type}${where ? `, ${where}` : ''}. Feel: ${label(lib, 'tone', record.tone)}.`,
    record.playerCount ? `${VALUE_LABELS.playerCount[record.playerCount] || record.playerCount}, ${(VALUE_LABELS.session[record.session] || '').toLowerCase()}.` : '',
    look ? `Look: ${look}.` : ''
  ].filter(Boolean);
  lines.push('Everything else (the camera, controls, how it is won, the interface, who builds it, the business case) is filled in as a best guess, and you can change any of it on the next page.');
  return lines;
}

export { rolesFor, settingGroupOf };
