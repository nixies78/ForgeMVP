/**
 * describe-answers.mjs - "Describe your game" answers the guide's questions (2026-12-14, Edward: "when you describe your game, I'd like
 * it to try and pick the answers to them as it goes through"; 2026-12-27: "make sure that we answer as many of those questions").
 *
 * One AI call reads the creator's description and answers every question the guide has, with how sure it is and, where it is not, the
 * other likely answer and why (describe-read.mjs has the prompt and the checking). The questions come from the server's own copy of
 * questions.json, never from the request, and every answer is checked against them.
 *
 * With no AI set up, or on any error, the reply is empty and says why: the guide then uses what it can tell without AI (a game it
 * knows by name, the kind of game the words point at) and asks a little more.
 *
 * The provider is the same switch as the rest of Forge (server/genmedia.mjs). No key or address is in this file.
 *
 * POST /api/describe-answers  { like, text }  (the two boxes, public/js/two-boxes.js; either alone is enough)  ->  { ok: true, answers: { key: id | [ids] }, conf: { key: said|game|likely|unsure }, alt, why,
 *                                             facts, kind, pack, setup, arrange, games, game, guessed: bool, reason? }
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { genmediaConfig, callGenMedia, cleanStr, clientAddress, createLimiter, parseJsonReply, readJsonBody, sendJson } from './genmedia.mjs';
import { SKIP, acceptRead, buildReadPrompt } from './describe-read.mjs';
import { MAX_LIKE } from '../public/js/two-boxes.js';

/** The longest description read, in characters (the page's own box stops at the same number: described.js MAX_WORDS). */
export const MAX_DESCRIPTION = 1200;

/** The two boxes of a request, cleaned, or null when both are empty. */
export function readBoxes(body) {
  const like = cleanStr(body && body.like, MAX_LIKE);
  const text = cleanStr(body && body.text, MAX_DESCRIPTION);
  return like || text ? { like, text } : null;
}

export const DESCRIBE_ANSWERS_PATH = '/api/describe-answers';

const here = path.dirname(fileURLToPath(import.meta.url));
let QDATA = null;
export function loadQuestions(file = path.join(here, '..', 'public', 'data', 'architecture', 'questions.json')) {
  if (!QDATA) QDATA = JSON.parse(fs.readFileSync(file, 'utf8'));
  return QDATA;
}

/** The questions the AI may answer: the basics, the shape and the systems (not one pack's own). */
export const askable = (qdata) => qdata.questions.filter((q) => !SKIP.has(q.id));

export function createDescribeAnswers({ env = process.env, fetchImpl = fetch, pollMs = 700, qdata = null } = {}) {
  return async (body) => {
    const boxes = readBoxes(body);
    if (!boxes) return { ok: false, error: 'Write a few words first.' };
    const cfg = genmediaConfig(env, 'read');
    const q = qdata || loadQuestions();
    const empty = (reason) => ({ ok: true, ...acceptRead(null, q), guessed: false, reason });
    if (!cfg.ready) return empty('off');
    /* A small model now and then sends a reply that is not JSON; asked again once, inside the time the page waits. */
    const until = Date.now() + 27000;
    for (let attempt = 0; ; attempt += 1) {
      try {
        const reply = await callGenMedia({ model: cfg.model, prompt: buildReadPrompt(boxes, q), env, fetchImpl, pollMs, maxTokens: 3000, temperature: 0.1, timeoutMs: Math.min(25000, until - Date.now()), reasoning: 'off', application: 'ForgeMVP describe your game answers' });
        const got = acceptRead(parseJsonReply(reply), q, boxes);
        return { ok: true, ...got, guessed: Boolean(got.pack || Object.keys(got.answers).length), model: cfg.model };
      } catch (e) {
        console.error('[describe-answers] AI call failed:', e && e.message ? e.message : e);
        if (attempt || until - Date.now() < 9000 || !/could not be read|no data in it|empty reply|cut off/.test(String(e && e.message))) return empty('failed');
      }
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
      return sendJson(res, 200, { ok: true, ...acceptRead(null, loadQuestions()), guessed: false, reason: 'failed' });
    }
  };
}
