/**
 * suggest.js - a best-fit answer, with a one-line reason, for every core design question v2, from the creator's own words
 * (2026-12-16, Edward: "I told it I wanted a Zelda-like game ... that should give a default answer for 90% of these questions").
 *
 * The cheap, safe layer; no AI and no network, so it works on every deployment and can never fail:
 *   1. The words are scored against every kind of game (route/kinds.js, 110 since 2026-12-21: a soulslike, a cosy farming sim,
 *      a kart racer...). Each has a full answer sheet in the same "question=answer+answer" form as question-answers.json (the
 *      61 games laid out by hand), written from the games the kind is named after.
 *   2. A few plain keywords then override single questions whatever the archetype ("turn-based", "first person", "co-op").
 *   3. Where the words show no signal (no archetype scores and no override matches) nothing is suggested, so the guide keeps
 *      the usual answer, unmarked. Every answer is checked against the question's own answers before it is handed back.
 *
 * The AI call that already exists (server/describe-answers.mjs, one call per description) still goes first and wins where it
 * answered; this fills what it left. Pure functions: nothing here reads the page or the route.
 */

import { KINDS } from './kinds.js';

const parseSheet = (s) => Object.fromEntries(String(s).split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
  const [k, v] = p.split('=').map((x) => x.trim());
  return [k, v.split('+').map((x) => x.trim()).filter(Boolean)];
}));

/* Each archetype is a kind of game (route/kinds.js, 2026-12-21: 110 kinds in 15 families): the words that point at it (weight per
 * hit), the pack it sits on, what to call it in a reason, its sheet, and reasons written by hand (anything else reads "<ref> games
 * usually: <the answer>"). Before 2026-12-21 there were 12 broad archetypes written here; each kind now carries its own. */
export const ARCHETYPES = KINDS.map((k) => ({ id: k.id, ref: k.name, pack: k.pack, kind: k.id, words: k.words, sheet: k.sheet, why: k.why }));

/** Plain keywords that decide one question whatever the archetype. [pattern, { question: [answers] }, reason]. */
const OVERRIDES = [
  [/\bsolo\b|single[- ]?player|\bby (my|them|your)self\b|\bone player\b/, { players: ['solo'], sides: ['coop'] }, 'you described a single-player game'],
  [/\bco-?op\b|\bwith (a )?friends?\b|\b(play|work|explore|survive|fight|build|cook|escape|team up)\w*( \w+){0,2} together\b/, { sides: ['coop'] }, 'you described playing together'],
  [/\bmultiplayer\b|\bonline\b(?! (?:shop|store|dating|bank|forum|leader|score|high|rank|chat|market|order|seller|review|blog|video|article|date))/, { players: ['online-small'] }, 'you described an online game'],
  [/\b(vs|versus|against each other|pvp)\b/, { sides: ['ffa'] }, 'you described players against each other'],
  [/turn[- ]?based|\b(in|take|takes|taking) turns\b|\b(each|every|per|your) turn\b/, { time: ['turns'] }, 'you described turn-based play'],
  [/first[- ]person|\bfps\b/, { view: ['first-person'] }, 'you described first person'],
  [/third[- ]person|over the shoulder/, { view: ['third-person'] }, 'you described third person'],
  [/top[- ]?down/, { view: ['top-down'] }, 'you described a top-down view'],
  [/isometric/, { view: ['isometric'] }, 'you described an isometric view'],
  [/side[- ]?scroll|\b2d\b platformer|side view/, { view: ['side'] }, 'you described a side view'],
  [/\bprocedural|randomly generated|\bgenerated\b/, { worldMaking: ['generated'] }, 'you described a generated world'],
  [/permadeath|\broguelike\b/, { failure: ['run-over'], session: ['run'] }, 'you described runs that end on death'],
  [/\bboss(es)?\b/, { arrivals: ['placed', 'bosses'] }, 'you mentioned bosses'],
  [/\bseasons?\b/, { days: ['days', 'seasons'] }, 'you mentioned seasons'],
  [/\bno (money|shops?)\b/, { money: ['none'] }, 'you said no money'],
  /* Pausing to plan, not a pause menu (2026-12-21: every game has one; "pause" alone once made Doom a pause-and-command game). */
  [/pause to (think|plan|give orders|command)|tactical pause|real[- ]?time with pause|active pause/, { timeControl: ['pause'] }, 'you described pausing to plan'],
  [/\b(make|create|customi[sz]e|design|build) (your|my|their|a|an|his|her)( own)?( \w+)? (character|avatar|hero|person|wizard|witch)\b|\bcharacter creat|\bcreate-a-/, { hero: ['make'] }, 'you described making a character'],
  [/\b(choose|pick|select|choice of|roster of)\b[^.]{0,24}\b(characters|heroes|fighters|classes|champions)\b/, { hero: ['pick'] }, 'you described picking a character'],
  [/\b(swap|switch|change)\w* between\b[^.]{0,24}\b(characters|heroes|members|them)\b|\bparty of (heroes|adventurers|three|four|five|3|4|5)\b/, { hero: ['team'] }, 'you described a team'],
  [/\bno (main )?(character|hero)\b/, { hero: ['none'] }, 'you said there is no character'],
  [/\bno (set )?(story|plot|narrative)\b/, { story: ['none'] }, 'you said there is no story'],
  [/\bstory[- ]driven\b|\blinear story\b|\bset story\b|\bstory[- ]rich\b/, { story: ['set'] }, 'you described a story'],
  [/\bmotion|\btilt/, { controls: ['motion'] }, 'you mentioned motion controls']
];

const clean = (text) => ` ${String(text || '').toLowerCase().replace(/[^a-z0-9'+ -]+/g, ' ').replace(/\s+/g, ' ')} `;

/** Do the words say it, and not say the opposite ("not solo", "no bosses", "it is not turn-based")? */
const says = (re, hay) => {
  const m = re.exec(hay);
  return Boolean(m) && !/\b(not|no|without|never|isn't|non)[ -](a |an |any )?$/.test(hay.slice(0, m.index));
};

/** Every kind the words score above nothing: [{ arch, score }], best first (a tie keeps list order). */
export function kindScores(text) {
  const hay = clean(text);
  const out = [];
  for (const arch of ARCHETYPES) {
    let score = 0;
    for (const [re, weight] of arch.words) if (re.test(hay)) score += weight;
    if (score > 0) out.push({ arch, score });
  }
  return out.sort((x, y) => y.score - x.score);
}

/**
 * The kind (archetype) the words point at, or null when no word shows a signal. A kind already chosen (`kind`) or a pack
 * (`pack`) only adds to a kind the words already point at.
 */
export function archetypeOf(text, { pack = null, kind = null } = {}) {
  let best = null;
  for (const { arch, score: s } of kindScores(text)) {
    const score = s + (kind && arch.id === kind ? 3 : !kind && pack && arch.pack === pack ? 3 : 0);
    if (!best || score > best.score) best = { arch, score };
  }
  return best && best.score >= 2 ? best.arch : null;
}

/** The kind on one pack the words point at most, or null when none of that pack's kinds scores. */
export function kindInPack(text, pack) {
  const hit = kindScores(text).find((x) => x.arch.pack === pack);
  return hit ? hit.arch : null;
}

/* Whatever the archetype: no private copies of a dungeon or quest unless the words ask (no override does yet). */
const ALWAYS = { private: ['no'] };
const SHEETS = new Map(ARCHETYPES.map((a) => [a.id, { ...ALWAYS, ...parseSheet(a.sheet) }]));

/** Questions the guide itself never asks through askV2 (it has its own screens for them), so no suggestion is needed. */
export const NOT_ASKED = new Set(['platform', 'controls', 'orientation', 'playSpace']);
const lower = (s) => String(s || '').replace(/^./, (c) => c.toLowerCase());

/**
 * The suggestion for one question: { ids, why } or null. `q` is the question from questions.json. The words decide; the
 * question's own answers are the only ids that can come back. `context.answers` (answers so far) lets a rule read earlier
 * answers: a creator who already said "no combat" is not suggested a health bar.
 */
export function suggestFor(q, text, context = {}) {
  const hay = clean(text);
  /* `context.sheet`: the kind of game is settled, so its own sheet answers, whatever other kind the words sound like. */
  const settled = context.sheet && context.kind ? ARCHETYPES.find((x) => x.id === context.kind) || null : null;
  if ((!hay.trim() && !settled) || !q || !Array.isArray(q.answers)) return null;
  const valid = new Set(q.answers.map((a) => a.id));
  const label = (id) => (q.answers.find((a) => a.id === id) || {}).label || id;
  const tidy = (ids) => {
    const picked = [...new Set(ids.filter((x) => valid.has(x)))];
    return picked.length ? (q.multi ? (q.max ? picked.slice(0, q.max) : picked) : picked.slice(0, 1)) : null;
  };
  for (const [re, answers, why] of OVERRIDES) {
    if (answers[q.id] && says(re, hay)) {
      const ids = tidy(answers[q.id]);
      if (ids) return { ids, why: `${why}: ${lower(ids.map(label).join(', '))}`.slice(0, 120), source: 'keyword' };
    }
  }
  const arch = settled || archetypeOf(text, { pack: context.pack || null, kind: context.kind || null });
  if (!arch) return null;
  const sheet = SHEETS.get(arch.id);
  const ids = tidy(sheet[q.id] || []);
  if (!ids) return null;
  const said = arch.why && arch.why[q.id];
  const names = ids.map(label);
  const short = names.join(', ');
  const bare = names.length === 1 && /^(yes|no)\b[,:]?/i.test(names[0]);
  const line = said ? `${arch.ref}: ${said}` : bare ? `${arch.ref} games usually say ${lower(names[0].split(/[,:]/)[0])} to this` : `${arch.ref} games usually: ${lower(short)}`;
  return { ids, why: line.length > 110 ? `${line.slice(0, 107).replace(/\s+\S*$/, '')}...` : line, source: arch.id };
}

/** Only what plain keywords in the words say, whatever the kind of game: { question id: { ids, why } }. */
export function keywordAnswers(questions, text) {
  const hay = clean(text);
  const out = {};
  for (const [re, answers, why] of OVERRIDES) {
    if (!says(re, hay)) continue;
    for (const [id, ids] of Object.entries(answers)) {
      const q = questions.find((x) => x.id === id);
      const real = q && !out[id] ? ids.filter((x) => q.answers.some((o) => o.id === x)) : [];
      if (real.length) out[id] = { ids: real, why };
    }
  }
  return out;
}

/** Suggestions for many questions at once: { key: { ids, why } }. Only keys with a suggestion are present. */
export function suggestAll(questions, text, context = {}) {
  const out = {};
  for (const q of questions) {
    if (!q || /\./.test(q.key || q.id || '')) continue; // a pack question (keyed "<pack>.<id>") keeps its usual answer
    const s = suggestFor({ ...q, id: q.id }, text, context);
    if (s) out[q.key || q.id] = s;
  }
  return out;
}

/** Every core question id the sheets can speak to: used by the tests to prove each question has a suggester. */
export const SUGGESTED_QUESTION_IDS = new Set([...SHEETS.values()].flatMap((s) => Object.keys(s)));
