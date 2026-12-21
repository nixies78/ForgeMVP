/**
 * quick-fill.js - the Randomiser's "go": every answer for the rolled game is filled in for the creator, then the
 * guide jumps to "how much do you do yourself" (Game logic, then Assets).
 *
 * Edward, 2026-12-08: "after pushing go, jump to the point where you ask people how much they want to do themselves
 * and use AI to fill out the answer to all of the questions. They can change them as they want to go."
 *
 * Two fills, the same record underneath:
 *  1. rules: `bestGuessAnswers` takes the first (usual) option of each of the game type's questions the creator has not
 *     answered. It needs no network, so it is always the fallback.
 *  2. the AI: the design chat's route is asked to fill everything it can (it answers the type's questions too, marked
 *     likely or guess). `mergeAiRecord` takes its values for whatever the spin did not set.
 *
 * Nothing here marks a value as the creator's own (`sure`), so the document and sign-off page keep calling them
 * guesses, and every one can still be changed there.
 */

import { applyDefaults, applyProfileDefaults, typeQuestions } from '../design-record.js';
import { suggestionsFor } from '../name-banks.js';
import { LOOK_FIELDS } from '../design-looks.js';

/** What the Randomiser itself decided; the AI never overrides these. */
const SPUN = ['gameTypeKey', 'brandKey', 'setting', 'tone'];

/** Fields the AI may fill or replace (guesses, not the creator's). */
const AI_FIELDS = ['players', 'playerCount', 'world', 'session', 'camera', 'controls', 'win', ...LOOK_FIELDS, 'ageBand', 'scare', 'violence', 'flashing', 'progress', 'desc'];

/** The rules-only answers: [{ qId, optionValue }] for each question of the game type that has none yet. */
export function bestGuessAnswers(dataset, record) {
  const have = new Set((record.answers || []).map((a) => a.qId));
  const out = [];
  for (const q of typeQuestions(dataset, record)) {
    if (have.has(q.id) || !(q.options || []).length) continue;
    /* The first option is the usual one; an option named after the lobby (teams, solo) follows the rolled player type. */
    const byPlayers = (q.options || []).find((o) => record.players && o.value === record.players);
    out.push({ qId: q.id, optionValue: (byPlayers || q.options[0]).value });
  }
  return out;
}

/**
 * Take the AI's record into `record`: answers to questions still unanswered, and the guessable fields. Values the
 * Randomiser spun stay. Returns the number of fields taken (0 when the AI sent nothing usable).
 */
export function mergeAiRecord(record, ai, dataset) {
  if (!ai || typeof ai !== 'object') return 0;
  let taken = 0;
  const valid = new Map(typeQuestions(dataset, record).map((q) => [q.id, new Set((q.options || []).map((o) => o.value))]));
  const have = new Set((record.answers || []).map((a) => a.qId));
  for (const a of Array.isArray(ai.answers) ? ai.answers : []) {
    if (a && valid.has(a.qId) && valid.get(a.qId).has(a.optionValue) && !have.has(a.qId)) {
      record.answers = [...(record.answers || []), { qId: a.qId, optionValue: a.optionValue }];
      have.add(a.qId);
      taken += 1;
    }
  }
  for (const f of AI_FIELDS) {
    if (SPUN.includes(f) || !ai[f] || record[f] === ai[f]) continue;
    record[f] = ai[f];
    taken += 1;
  }
  return taken;
}

/** Every page the quick route skips counts as settled (by a guess), so none of them is asked. */
export function settleAsGuesses(record) {
  record.confirmed = {
    ...record.confirmed,
    shape: true,
    camera: true,
    controls: true,
    win: true,
    tone: true,
    team: true,
    ...Object.fromEntries(LOOK_FIELDS.map((f) => [f, true])),
    palette: true,
    look: true,
    /* The creator's own direction pages (2026-12-14): skipped too, nothing made up for them. */
    pictured: true,
    refs: true,
    lookPick: true,
    keepNever: true,
    styleGuide: true,
    /* The setting, theme and starter pack pages (2026-12-21): the spin's place stands; no theme or pack is asked. */
    setting: true,
    theme: true,
    starter: true
  };
  /* The two the creator is about to answer stay open. */
  record.confirmed.logicBy = false;
  record.confirmed.assetsBy = false;
  return record;
}

/**
 * Fill whatever a document still needs, as guesses (nothing is marked as the creator's own): the type's usual shape,
 * the look defaults, an answer to every question of the game type, the experience level, who is building it and how
 * (the profile guesses), and a suggested name. Used by the Randomiser's go, by the chat's hand-over and by the guide's
 * "make the document" route, so all three end with the same complete record.
 */
export function completeRecord(record, { lib, dataset, nameBanks = null }) {
  applyDefaults(record, lib);
  record.answers = [...(record.answers || []), ...bestGuessAnswers(dataset, record)];
  if (!record.experienceLevel) record.experienceLevel = 'beginner';
  applyProfileDefaults(record, lib);
  if (!record.name && nameBanks) {
    const ideas = suggestionsFor(nameBanks, record, 0);
    if (ideas.length) record.name = (ideas.find((i) => i.tone === 'epic') || ideas[0]).name;
  }
  return record;
}
