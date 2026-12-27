/**
 * describe-answers.mjs - "Describe your game" answers the design questions (2026-12-14, Edward: "when you describe your game,
 * I'd like it to try and pick the answers to them as it goes through").
 *
 * One AI call reads the creator's description and picks, for each design question v2 (public/data/architecture/questions.json)
 * it can tell from the words, the answer that fits, and the closest kind of game (genre pack). Questions the words do not
 * settle are left out. The questions come from the server's own copy of questions.json, never from the request.
 *
 * Every answer is checked against the question's own answers; anything else is dropped. With no AI set up, or on any error,
 * the reply is empty and says why: the guide then keeps only what it can tell without AI (a game it knows by name).
 *
 * The provider is the same switch as the rest of Forge (server/genmedia.mjs). No key or address is in this file.
 *
 * POST /api/describe-answers  { text }  ->  { ok: true, answers: { key: id | [ids] }, kind: id | null, pack: id | null, guessed: bool, reason? }
 * (the kind of game is one of public/js/route/kinds.js; its pack comes with it)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { genmediaConfig, callGenMedia, cleanStr, clientAddress, createLimiter, parseJsonReply, readJsonBody, sendJson } from './genmedia.mjs';
import { FAMILIES, KIND_BY_ID } from '../public/js/route/kinds.js';

/** An answer that says the game lacks something. A description rarely proves that, so the game's usual answers never make it sure. */
const NONE = /^(none|nothing)$/;
const allNone = (v) => (Array.isArray(v) ? v : [v]).every((x) => NONE.test(String(x)));

/** The longest description read, in characters (the page's own box stops at the same number: described.js MAX_WORDS). */
export const MAX_DESCRIPTION = 1200;

export const DESCRIBE_ANSWERS_PATH = '/api/describe-answers';

/** Questions a Fortnite island has no choice about. (The player count is answered here too: "100 players" or "co-op" says it.) */
const SKIP = new Set(['platform', 'controls', 'orientation', 'playSpace']);

const here = path.dirname(fileURLToPath(import.meta.url));
let QDATA = null;
export function loadQuestions(file = path.join(here, '..', 'public', 'data', 'architecture', 'questions.json')) {
  if (!QDATA) QDATA = JSON.parse(fs.readFileSync(file, 'utf8'));
  return QDATA;
}

/** The questions the AI may answer: the basics, the shape and the systems (not one pack's own). */
export const askable = (qdata) => qdata.questions.filter((q) => !SKIP.has(q.id));

/** The kinds of game (public/js/route/kinds.js, 2026-12-21), by family, for the AI to pick from. */
function kindLines() {
  const out = ['', 'Kinds of game (pick "kind" from these ids):'];
  for (const f of FAMILIES) {
    out.push(`${f.name}:`);
    for (const id of f.kinds) {
      const k = KIND_BY_ID.get(id);
      if (k) out.push(`  ${k.id} = ${k.name}: ${k.line} (like ${k.examples.slice(0, 3).join(', ')})`);
    }
  }
  return out;
}

/**
 * Notes on answers an AI reads wrongly (2026-12-21: Doom and Hades came back "pause", read as a pause menu). Added to the question's line.
 */
const NOTES = {
  timeControl: '(A pause menu does not count: "pause" is only for games built around stopping time to plan, like FTL or Baldur\'s Gate. Most action, racing and platform games are "none".)'
};

/** One question for the prompt: its id, (several), the question, its answers, and any note. */
const questionLine = (q) => `${q.id}${q.multi ? ' (several)' : ''}: ${q.prompt} ${q.answers.map((a) => `${a.id} = ${a.label}`).join('; ')}${NOTES[q.id] ? ` ${NOTES[q.id]}` : ''}`;

export function buildAnswersPrompt(text, qdata) {
  const lines = [
    'You read a short description of a video game written by its creator, and answer design questions about it.',
    'For each question below that the description answers, or that is plainly true of a game it names (for example "like Slay the Spire" means the rules of Slay the Spire), give the answer id that fits best.',
    'Leave a question out when the words do not tell you. Do not answer from what is typical of that kind of game: only from what the creator wrote, or the rules of a game they name. Use only the ids listed.',
    'For a question marked (several), give a list of ids; otherwise one id.',
    'Say what the game has, not what it lacks: leave out a "nothing" or "none" answer unless the creator says the game has none, and never put "nothing" in a list beside something else.',
    'Also pick "kind", the closest kind of game, from the kind list, or leave it out. Use the players the game really has: a single-player game is never a team game.',
    'NAMED GAMES: if the description names, or plainly refers to, a game you know (for example "a Doom clone", "like Minecraft", "Among Us but in space"), set "game" to {"name":"Doom","quote":"Doom clone"} (the quote is the exact words from the description) and answer every question you can from what you know of that game, applying any change the creator describes (a Doom clone with fishing instead of demons). List the ids of the questions you answered from your knowledge of the game in "fromGame". Those need no separate quote.',
    'Also add "quote": an object giving, for each question you answered, the exact words (at most 8) copied from the description that tell you the answer, for example "like Slay the Spire". The quote must itself say the answer, not just mention something related to it, and one quote may back at most two questions. A question you cannot quote words for must be left out.',
    /* The shape only, with placeholders (2026-12-21: with a real kind in the example, a small model gave "deckbuilder" to games it did not know). */
    'Reply with one JSON object only, in this shape: {"<question id>":"<answer id>","<question id (several)>":["<answer id>","<answer id>"],"kind":"<kind id>","quote":{"<question id>":"<exact words from the description>"}}, and for a named game also "game":{"name":"<the game>","quote":"<the words that name it>"},"fromGame":["<question ids answered from the game>"]. No prose.',
    '',
    'Description:',
    text,
    '',
    'Questions:'
  ];
  for (const q of askable(qdata)) {
    lines.push(questionLine(q));
  }
  lines.push(...kindLines());
  return lines.join('\n');
}

/** Keep only real answers to real questions, and a real pack. */
/** Words as they are compared: lower case, letters and digits only, single spaces. */
const plain = (t) => ` ${String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim()} `;

/** A game name the page sent, kept only when the description itself names it (its longest word is in the words), else ''. */
export function namedIn(name, text) {
  const longest = plain(name).trim().split(' ').sort((x, y) => y.length - x.length)[0] || '';
  return longest.length >= 3 && plain(text).includes(` ${longest} `) ? String(name).trim() : '';
}

/**
 * Keep only real answers to real questions, and a real pack. `sure` lists the answers whose quoted words really are in the
 * description (the creator's own words back them); the rest are only the AI's best guess, and the guide asks about them.
 */
export function acceptAnswers(reply, qdata, text = '') {
  const out = { answers: {}, pack: null, kind: null, why: {}, sure: [], game: null, packSure: false };
  if (!reply || typeof reply !== 'object' || Array.isArray(reply)) return out;
  const byId = new Map(askable(qdata).map((q) => [q.id, q]));
  for (const [key, value] of Object.entries(reply)) {
    if (key === 'why' || key === 'quote' || key === 'game' || key === 'fromGame') continue;
    /* The kind of game brings its pack; an older reply's "pack" (or a kind id given as one) still counts. */
    if (key === 'kind' || key === 'pack') {
      const k = KIND_BY_ID.get(value);
      if (k && (key === 'kind' || !out.kind)) { out.kind = k.id; out.pack = k.pack; }
      else if (key === 'pack' && !out.kind && (qdata.packs || []).some((p) => p.id === value)) out.pack = value;
      continue;
    }
    const q = byId.get(key);
    if (!q) continue;
    const ids = new Set(q.answers.map((a) => a.id));
    let picked = (Array.isArray(value) ? value : [value]).filter((v) => typeof v === 'string' && ids.has(v));
    picked = [...new Set(picked)];
    if (picked.length > 1) picked = picked.filter((v) => !NONE.test(v));
    if (!picked.length) continue;
    if (q.multi) out.answers[key] = q.max ? picked.slice(0, q.max) : picked;
    else out.answers[key] = picked[0];
  }
  const hay = plain(text);
  const quotes = reply.quote && typeof reply.quote === 'object' && !Array.isArray(reply.quote) ? reply.quote : reply.why && typeof reply.why === 'object' && !Array.isArray(reply.why) ? reply.why : {};
  /* A named game: the creator's own words name it (the quote is in the description), so what the AI knows of that game counts. */
  const hayGame = plain(reply.game && reply.game.quote);
  const gameName = reply.game && typeof reply.game.name === 'string' ? cleanStr(reply.game.name, 60) : '';
  if (gameName && hayGame.trim().length >= 3 && hay.includes(hayGame)) {
    out.game = gameName;
    const from = Array.isArray(reply.fromGame) ? reply.fromGame : [];
    for (const k of from) if (typeof k === 'string' && k in out.answers && !out.sure.includes(k) && !allNone(out.answers[k])) { out.sure.push(k); out.why[k] = `Known from ${gameName}`; }
    out.packSure = Boolean(out.pack);
  }
  const backed = new Map();
  for (const [k, w] of Object.entries(quotes)) {
    if (!(k in out.answers) || typeof w !== 'string') continue;
    const words = plain(w);
    if (words.trim().length < 3 || !hay || !hay.includes(words)) continue;
    backed.set(k, { w, words });
  }
  /* A phrase that only points at a topic ("haunted house") is cited for everything; it settles none of it. One quote backs at
   * most two answers. */
  const uses = new Map();
  for (const { words } of backed.values()) uses.set(words, (uses.get(words) || 0) + 1);
  for (const [k, { w, words }] of backed) {
    if (uses.get(words) > 2 || out.sure.includes(k)) continue;
    out.sure.push(k);
    out.why[k] = `You wrote "${cleanStr(w, 60)}"`;
  }
  return out;
}

/** The second, narrower question for a named game: how does THIS game play, for every design question. */
export function buildGamePrompt(gameName, qdata) {
  const lines = [
    `You know the video game "${gameName}". For each question below, give the answer id that is true of ${gameName} itself (its own rules, not the typical game of its kind).`,
    'Answer every question you can, using only the ids listed. For a question marked (several), give a list of ids; otherwise one id. Never put "nothing" or "none" in a list beside something else. Leave a question out only if the game really has no answer to it.',
    'Also give "kind": the closest kind of game from the kind list. A game for one player is never a team shooter or a battle royale.',
    'Reply with one JSON object only, in this shape: {"<question id>":"<answer id>","<question id (several)>":["<answer id>"],"kind":"<kind id>"}.',
    '',
    'Questions:'
  ];
  for (const q of askable(qdata)) lines.push(questionLine(q));
  lines.push(...kindLines());
  return lines.join('\n');
}

/**
 * Fold what the AI knows of a named game into a first reading: its answers count as known where the words did not already say.
 * A named game's "none" is known too (2026-12-21, Edward: Doom has no money and no pausing to give orders, and asking is the slow
 * part), unlike a description's, which rarely proves a game lacks something. An answer the first reading only guessed (no quote)
 * is replaced by the game's own.
 */
export function mergeGameFacts(got, facts, gameName) {
  const out = { ...got, answers: { ...got.answers }, why: { ...got.why }, sure: [...got.sure] };
  for (const [k, v] of Object.entries(facts.answers || {})) {
    if (k in out.answers && out.sure.includes(k)) continue;
    out.answers[k] = v;
    out.sure.push(k);
    out.why[k] = `Known from ${gameName}`;
  }
  if (facts.pack && !(got.pack && got.packSure && !TEAM.test(got.pack))) { out.pack = facts.pack; out.kind = facts.kind || null; out.packSure = true; }
  return out;
}
const TEAM = /^(team-shooter|battle-royale)$/;

export function createDescribeAnswers({ env = process.env, fetchImpl = fetch, pollMs = 700, qdata = null } = {}) {
  return async (body) => {
    const text = cleanStr(body && body.text, MAX_DESCRIPTION);
    if (!text) return { ok: false, error: 'Write a few words first.' };
    const cfg = genmediaConfig(env, 'fast');
    const empty = (reason) => ({ ok: true, answers: {}, pack: null, kind: null, guessed: false, reason });
    if (!cfg.ready) return empty('off');
    const q = qdata || loadQuestions();
    /* A named game: ask once, narrowly, how that game plays, for every question (2026-12-21, Edward: "why can't we have these
     * questions automatically answered as well?"). A game with a hand-written sheet is asked too: the sheet covers about a dozen
     * questions and wins where it speaks (the page applies it last); the AI's answers fill the rest instead of the kind's usual ones.
     * When the page already knows the game from the words (`game`, checked against the description), both calls run at once. */
    const factsFor = (name) => callGenMedia({ model: cfg.model, prompt: buildGamePrompt(name, q), env, fetchImpl, pollMs, maxTokens: 1400, temperature: 0.1, timeoutMs: 25000, reasoning: 'off', application: 'ForgeMVP game facts' })
      .then((more) => acceptAnswers(parseJsonReply(more), q, ''))
      .catch((e) => { console.error('[describe-answers] game facts call failed:', e && e.message ? e.message : e); return null; });
    const hint = namedIn(cleanStr(body && body.game, 60), text);
    const early = hint ? factsFor(hint) : null;
    try {
      const reply = await callGenMedia({ model: cfg.model, prompt: buildAnswersPrompt(text, q), env, fetchImpl, pollMs, maxTokens: 1400, temperature: 0.1, timeoutMs: 25000, reasoning: 'off', application: 'ForgeMVP describe your game answers' });
      let got;
      try { got = acceptAnswers(parseJsonReply(reply), q, text); }
      catch (e) {
        /* The reading came back unusable, but the page named a known game and its own answers may have arrived: keep those. */
        if (!early || !(await early)) throw e;
        got = acceptAnswers(null, q, text);
      }
      if (!got.game && hint) got.game = hint;
      if (got.game && got.sure.length < askable(q).length) {
        const sameGame = hint && (plain(got.game).includes(plain(hint)) || plain(hint).includes(plain(got.game)));
        const facts = await (sameGame ? early : factsFor(got.game));
        if (facts) got = mergeGameFacts(got, facts, got.game);
      }
      return { ok: true, ...got, guessed: Boolean(got.pack || Object.keys(got.answers).length), model: cfg.model };
    } catch (e) {
      console.error('[describe-answers] AI call failed:', e && e.message ? e.message : e);
      return empty('failed');
    }
  };
}

export function createDescribeAnswersHandler(options = {}) {
  const answer = options.answer || createDescribeAnswers(options);
  const limiter = options.limiter || createLimiter({ perMinute: 20 });
  return async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Use POST.' });
    const address = clientAddress(req);
    if (!limiter(address)) return sendJson(res, 429, { ok: false, error: 'A lot of requests at once. Wait a moment.' });
    const { body, error, status } = await readJsonBody(req, 8 * 1024);
    if (error) return sendJson(res, status, { ok: false, error });
    try {
      return sendJson(res, 200, await answer(body || {}));
    } catch (e) {
      console.error('[describe-answers]', e && e.message ? e.message : e);
      return sendJson(res, 200, { ok: true, answers: {}, pack: null, guessed: false, reason: 'failed' });
    }
  };
}
