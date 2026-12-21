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
 * POST /api/describe-answers  { text }  ->  { ok: true, answers: { key: id | [ids] }, pack: id | null, guessed: bool, reason? }
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { genmediaConfig, callGenMedia, cleanStr, createLimiter, parseJsonReply, readJsonBody, sendJson } from './genmedia.mjs';
import { MAX_DESCRIPTION } from './describe-tidy.mjs';

export const DESCRIBE_ANSWERS_PATH = '/api/describe-answers';

/** Questions a Fortnite island has no choice about, or that the guide asks its own way (the player count). */
const SKIP = new Set(['players', 'platform', 'controls', 'orientation', 'playSpace']);

const here = path.dirname(fileURLToPath(import.meta.url));
let QDATA = null;
export function loadQuestions(file = path.join(here, '..', 'public', 'data', 'architecture', 'questions.json')) {
  if (!QDATA) QDATA = JSON.parse(fs.readFileSync(file, 'utf8'));
  return QDATA;
}

/** The questions the AI may answer: the basics, the shape and the systems (not one pack's own). */
export const askable = (qdata) => qdata.questions.filter((q) => !SKIP.has(q.id));

export function buildAnswersPrompt(text, qdata) {
  const lines = [
    'You read a short description of a video game written by its creator, and answer design questions about it.',
    'For each question below that the description answers, or that is plainly true of a game it names (for example "like Slay the Spire" means the rules of Slay the Spire), give the answer id that fits best.',
    'Leave a question out when the words do not tell you. Do not guess wildly. Use only the ids listed.',
    'For a question marked (several), give a list of ids; otherwise one id.',
    'Also pick "pack", the closest kind of game, from the pack list, or leave it out.',
    'Also add "why": an object giving, for each question you answered, a reason of at most 8 words (for example "Zelda-like: health hearts").',
    'Reply with one JSON object only, like {"session":"run","activity":["cards","fight"],"pack":"card-game","why":{"session":"deck runs end when you lose"}}. No prose.',
    '',
    'Description:',
    text,
    '',
    'Questions:'
  ];
  for (const q of askable(qdata)) {
    lines.push(`${q.id}${q.multi ? ' (several)' : ''}: ${q.prompt} ${q.answers.map((a) => `${a.id} = ${a.label}`).join('; ')}`);
  }
  lines.push('', 'Packs:', ...(qdata.packs || []).map((p) => `${p.id} = ${p.name}: ${p.line}`));
  return lines.join('\n');
}

/** Keep only real answers to real questions, and a real pack. */
export function acceptAnswers(reply, qdata) {
  const out = { answers: {}, pack: null, why: {} };
  if (!reply || typeof reply !== 'object' || Array.isArray(reply)) return out;
  const byId = new Map(askable(qdata).map((q) => [q.id, q]));
  for (const [key, value] of Object.entries(reply)) {
    if (key === 'why') continue;
    if (key === 'pack') {
      if ((qdata.packs || []).some((p) => p.id === value)) out.pack = value;
      continue;
    }
    const q = byId.get(key);
    if (!q) continue;
    const ids = new Set(q.answers.map((a) => a.id));
    let picked = (Array.isArray(value) ? value : [value]).filter((v) => typeof v === 'string' && ids.has(v));
    picked = [...new Set(picked)];
    if (!picked.length) continue;
    if (q.multi) out.answers[key] = q.max ? picked.slice(0, q.max) : picked;
    else out.answers[key] = picked[0];
  }
  if (reply.why && typeof reply.why === 'object' && !Array.isArray(reply.why)) {
    for (const [k, w] of Object.entries(reply.why)) if (k in out.answers && typeof w === 'string' && w.trim()) out.why[k] = cleanStr(w, 80);
  }
  return out;
}

export function createDescribeAnswers({ env = process.env, fetchImpl = fetch, pollMs = 700, qdata = null } = {}) {
  return async (body) => {
    const text = cleanStr(body && body.text, MAX_DESCRIPTION);
    if (!text) return { ok: false, error: 'Write a few words first.' };
    const cfg = genmediaConfig(env, 'fast');
    const empty = (reason) => ({ ok: true, answers: {}, pack: null, guessed: false, reason });
    if (!cfg.ready) return empty('off');
    const q = qdata || loadQuestions();
    try {
      const reply = await callGenMedia({ model: cfg.model, prompt: buildAnswersPrompt(text, q), env, fetchImpl, pollMs, maxTokens: 900, temperature: 0.1, timeoutMs: 25000, reasoning: 'off', application: 'ForgeMVP describe your game answers' });
      const got = acceptAnswers(parseJsonReply(reply), q);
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
    const address = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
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
