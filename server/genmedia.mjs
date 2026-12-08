/**
 * genmedia.mjs - the one place Forge calls a text model (2026-12-07).
 *
 * Text goes through GenMedia, Epic's work service, by default. OpenRouter with DeepSeek is an explicit local-development switch
 * (FORGE_AI_PROVIDER=openrouter-deepseek, key in OPENROUTER_API_KEY; see providerOf). The GenMedia key
 * is read only from the GENMEDIA_API_KEY environment variable of this process. It is sent only to the GenMedia API in the
 * X-API-Key header, and never logged, stored, put in a reply or sent to the browser. GenMedia returns no price for a text
 * job; the estimate lives in support/ai-fill/stages-1-3-report.md.
 *
 * `fetchImpl` is injectable so the tests never touch the network.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** The work service's address is not kept in this repository: it comes from GENMEDIA_BASE_URL in the server's environment. With none, GenMedia is off. */
export const genmediaBase = (env = process.env) => String((env && env.GENMEDIA_BASE_URL) || '').trim().replace(/\/+$/, '');
/** Fast and cheap: the business case and the chat turns. */
export const FAST_MODEL = 'gemini-2.5-flash-lite';
/** The longer detailed-document write wants a stronger model; the same service, one setting to change. */
export const WRITE_MODEL = 'gemini-2.5-flash';

export const cleanStr = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

/**
 * The provider switch (2026-12-07). DEFAULT is the work service (GenMedia). OpenRouter with DeepSeek is used ONLY when the
 * server's environment says so explicitly: FORGE_AI_PROVIDER=openrouter-deepseek, with the key in OPENROUTER_API_KEY. That is
 * for local development on Edward's own budget; it must never be the default of anything pushed or deployed. With no key for
 * the chosen provider, every AI feature falls back to its rules-only version.
 */
export const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
export const OPENROUTER_MODEL = 'deepseek/deepseek-v4.1-flash';
export const providerOf = (env = process.env) => (String(env.FORGE_AI_PROVIDER || '').trim().toLowerCase() === 'openrouter-deepseek' ? 'openrouter-deepseek' : 'genmedia');

/** Whether a key is set for this process, and which model a job uses. Never returns the key. */
export function genmediaConfig(env = process.env, job = 'fast') {
  if (providerOf(env) === 'openrouter-deepseek') {
    const ok = Boolean(env.OPENROUTER_API_KEY && env.OPENROUTER_API_KEY.trim());
    return { provider: 'openrouter-deepseek', model: env.FORGE_AI_OPENROUTER_MODEL || OPENROUTER_MODEL, ready: ok, why: ok ? '' : 'No OpenRouter key is set for this server (OPENROUTER_API_KEY).' };
  }
  const ready = Boolean(env.GENMEDIA_API_KEY && env.GENMEDIA_API_KEY.trim() && genmediaBase(env));
  const model = (job === 'write' ? env.FORGE_AI_WRITE_MODEL : env.FORGE_AI_MODEL) || (job === 'write' ? WRITE_MODEL : FAST_MODEL);
  return { provider: 'genmedia', model, ready, why: ready ? '' : 'No GenMedia key or address is set for this server (GENMEDIA_API_KEY and GENMEDIA_BASE_URL).' };
}

/** A running count of OpenRouter use (tokens only, never a key or a prompt) in .local/ai-cost-log.jsonl, git-ignored. */
function logUse(entry) {
  try {
    const dir = path.join(path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..'), '.local');
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, 'ai-cost-log.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`);
  } catch {
    /* the log is a convenience */
  }
}

async function callOpenRouter({ model, prompt, env, fetchImpl, maxTokens, temperature, timeoutMs, application }) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetchImpl(OPENROUTER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${String(env.OPENROUTER_API_KEY || '').trim()}`, 'X-Title': application },
      body: JSON.stringify({ model, temperature, max_tokens: maxTokens, reasoning: { effort: 'low' }, messages: [{ role: 'user', content: prompt }] }),
      signal: ctl.signal
    });
    if (!r.ok) throw new Error(`OpenRouter answered ${r.status}${r.status === 401 || r.status === 403 ? ' (key missing or not allowed)' : ''}`);
    const data = await r.json();
    const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (typeof text !== 'string') throw new Error('OpenRouter sent no text');
    const u = data.usage || {};
    logUse({ provider: 'openrouter-deepseek', model, application, promptTokens: u.prompt_tokens ?? null, outputTokens: u.completion_tokens ?? null, cost: typeof u.cost === 'number' ? u.cost : null });
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/** One text job: submit, poll, read the text. Throws a plain Error on any failure (the callers fall back to the rules). */
export async function callGenMedia({ model, prompt, env = process.env, fetchImpl = fetch, maxTokens = 1500, temperature = 0.7, timeoutMs = 60000, pollMs = 700, application = 'ForgeMVP' }) {
  if (providerOf(env) === 'openrouter-deepseek') return callOpenRouter({ model, prompt, env, fetchImpl, maxTokens, temperature, timeoutMs, application });
  const GM_BASE = genmediaBase(env);
  if (!GM_BASE) throw new Error('GenMedia is not set up (GENMEDIA_BASE_URL)');
  const headers = { 'X-API-Key': String(env.GENMEDIA_API_KEY || '').trim(), 'Content-Type': 'application/json' };
  const r = await fetchImpl(`${GM_BASE}/generate`, {
    method: 'POST', headers,
    body: JSON.stringify({ provider_id: model, prompt, params: { temperature, max_output_tokens: maxTokens }, metadata: { application } })
  });
  if (!r.ok) throw new Error(`GenMedia answered ${r.status}${r.status === 401 || r.status === 403 ? ' (key missing or expired; are you on the company network or VPN?)' : ''}`);
  const { id } = await r.json();
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, pollMs));
    const j = await (await fetchImpl(`${GM_BASE}/jobs/${id}`, { headers })).json();
    if (j.status === 'completed') return (await (await fetchImpl(`${GM_BASE}/media/${j.media_item_ids[0]}`, { headers })).json()).text;
    if (j.status === 'failed') throw new Error('GenMedia job failed');
  }
  throw new Error('GenMedia took too long');
}

/** The first JSON object in a model's text (tolerates a fence or prose around it). Throws when there is none. */
export function parseJsonReply(text) {
  const t = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('reply was not JSON');
  return JSON.parse(t.slice(a, b + 1));
}

/** A small JSON file cache under .local/cache (git-ignored): same answers, same result, no second call. */
export function createCache(file) {
  let data = null;
  const load = () => { if (!data) { try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { data = {}; } } return data; };
  return {
    get: (key) => (file ? load()[key] : undefined),
    set(key, value) {
      if (!file) return;
      load()[key] = value;
      const keys = Object.keys(data);
      if (keys.length > 300) for (const k of keys.slice(0, keys.length - 300)) delete data[k];
      try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(data)); } catch { /* a cache that cannot be written is only slower */ }
    }
  };
}

export const hashKey = (parts) => crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 24);

/** A per-address rate limiter for the AI routes (so one visitor cannot spend the shared key). */
export function createLimiter({ perMinute = 20, now = () => Date.now() } = {}) {
  const hits = new Map();
  return (address) => {
    const t = now();
    const list = (hits.get(address) || []).filter((x) => t - x < 60000);
    if (list.length >= perMinute) { hits.set(address, list); return false; }
    list.push(t);
    hits.set(address, list);
    return true;
  };
}

/** Read a small JSON body (default 24 KB). Resolves { body } or { error, status }. */
export async function readJsonBody(req, limit = 24 * 1024) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) return { error: 'That request is too big.', status: 413 };
  }
  try { return { body: JSON.parse(raw || '{}') }; } catch { return { error: 'The request was not valid JSON.', status: 400 }; }
}

export function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(text), 'Cache-Control': 'no-store' });
  res.end(text);
}
