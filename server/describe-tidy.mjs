/**
 * describe-tidy.mjs - "Describe your game" (2026-12-11, Edward): the creator writes a few lines about the game; one small AI
 * call tidies the words (spelling, order, a clean short paragraph) without adding anything. The page shows the tidied text,
 * editable. With no AI, or on any error, the reply says so quietly and the page keeps the words as typed.
 *
 * The provider is the same switch as the rest of Forge (server/genmedia.mjs): FORGE_AI_PROVIDER=openrouter-deepseek uses
 * OpenRouter DeepSeek (OPENROUTER_API_KEY from the environment only); otherwise the GenMedia work service. No key or
 * address is in this file.
 *
 * POST /api/describe-tidy  { text }  ->  { ok: true, text, tidied: true|false, model?, reason? }  (always 200 when the request is valid)
 * When nothing was tidied, `reason` says why so the page can tell the creator: 'off' (no AI is set up on this server) or
 * 'failed' (the AI call errored or its reply was not usable).
 */
import { genmediaConfig, callGenMedia, cleanStr, createLimiter, readJsonBody, sendJson } from './genmedia.mjs';

export const DESCRIBE_TIDY_PATH = '/api/describe-tidy';
export const MAX_DESCRIPTION = 1200;

export function buildTidyPrompt(text) {
  return [
    'You tidy a short description of a video game written by its creator.',
    'Rewrite it as one clean, plain paragraph of at most four short sentences, in the creator\'s own meaning.',
    'Rules: fix spelling and order; keep every idea they gave; do NOT add features, names, places or rules they did not mention; do not invent anything; do not praise it; no marketing words; no lists; keep it in the same language.',
    'If the text is not about a game, return it unchanged.',
    'Reply with the paragraph only, no quotes, no preface.',
    '',
    'Creator\'s words:',
    text
  ].join('\n');
}

/** Words the tidy step must not grow: a reply much longer than the input, or empty, is not used. */
export function acceptTidy(input, reply) {
  const out = cleanStr(String(reply || '').replace(/^["'\s]+|["'\s]+$/g, ''), MAX_DESCRIPTION);
  if (!out) return null;
  if (out.length > Math.max(input.length * 1.6, input.length + 120)) return null;
  return out;
}

export function createDescribeTidy({ env = process.env, fetchImpl = fetch, pollMs = 700 } = {}) {
  return async (body) => {
    const text = cleanStr(body && body.text, MAX_DESCRIPTION);
    if (!text) return { ok: false, error: 'Write a few words first.' };
    const cfg = genmediaConfig(env, 'fast');
    if (!cfg.ready) return { ok: true, text, tidied: false, reason: 'off' };
    try {
      const reply = await callGenMedia({ model: cfg.model, prompt: buildTidyPrompt(text), env, fetchImpl, pollMs, maxTokens: 400, temperature: 0.2, timeoutMs: 25000, application: 'ForgeMVP describe your game' });
      const tidy = acceptTidy(text, reply);
      return tidy ? { ok: true, text: tidy, tidied: true, model: cfg.model } : { ok: true, text, tidied: false, reason: 'failed' };
    } catch (e) {
      console.error('[describe-tidy] AI call failed:', e && e.message ? e.message : e);
      return { ok: true, text, tidied: false, reason: 'failed' };
    }
  };
}

export function createDescribeTidyHandler(options = {}) {
  const tidy = options.tidy || createDescribeTidy(options);
  const limiter = options.limiter || createLimiter({ perMinute: 20 });
  return async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Use POST.' });
    const address = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
    if (!limiter(address)) return sendJson(res, 429, { ok: false, error: 'A lot of requests at once. Wait a moment.' });
    const { body, error, status } = await readJsonBody(req, 8 * 1024);
    if (error) return sendJson(res, status, { ok: false, error });
    try {
      return sendJson(res, 200, await tidy(body || {}));
    } catch (e) {
      console.error('[describe-tidy]', e && e.message ? e.message : e);
      const text = cleanStr(body && body.text, MAX_DESCRIPTION);
      return sendJson(res, 200, { ok: true, text, tidied: false, reason: 'failed' });
    }
  };
}
