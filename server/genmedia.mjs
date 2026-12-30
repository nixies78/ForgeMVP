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
/**
 * Reading a description (describe-answers.mjs, world-read.mjs): as quick as FAST_MODEL and right more often. For 100 well-known games
 * (2026-12-27) it answered 78% as their keys do, where FAST_MODEL answered about 71%.
 */
export const READ_MODEL = 'gemini-3.1-flash-lite';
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
  const model = (job === 'write' ? env.FORGE_AI_WRITE_MODEL : (job === 'read' && env.FORGE_AI_READ_MODEL) || env.FORGE_AI_MODEL) || { write: WRITE_MODEL, read: READ_MODEL }[job] || FAST_MODEL;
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

/**
 * How much a thinking model may think before it answers. Quick jobs (picking answers from a description) get 'off': a model
 * that thinks first used its whole budget thinking and sent nothing, after 15 seconds or more (live, 2026-12-21: 8 of 10 calls).
 * FORGE_AI_REASONING overrides it for a comparison run. A provider that rejects the setting is retried without it.
 */
export function reasoningBody(level) {
  const v = String(level == null || level === '' ? 'low' : level).toLowerCase();
  if (v === 'off' || v === 'none' || v === 'false') return { enabled: false };
  if (v === 'default') return undefined;
  return { effort: ['minimal', 'low', 'medium', 'high'].includes(v) ? v : 'low' };
}

async function callOpenRouter({ model, prompt, env, fetchImpl, maxTokens, temperature, timeoutMs, application, reasoning }) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const level = env.FORGE_AI_REASONING || reasoning;
    const send = (rb) => fetchImpl(OPENROUTER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${String(env.OPENROUTER_API_KEY || '').trim()}`, 'X-Title': application },
      body: JSON.stringify({ model, temperature, max_tokens: maxTokens + (rb && rb.enabled === false ? 300 : 3000), ...(rb ? { reasoning: rb } : {}), messages: [{ role: 'user', content: prompt }] }),
      signal: ctl.signal
    });
    let r = await send(reasoningBody(level));
    if (r.status === 400 && level && level !== 'low') r = await send(reasoningBody('low'));
    if (!r.ok) throw new Error(`OpenRouter answered ${r.status}${r.status === 401 || r.status === 403 ? ' (key missing or not allowed)' : ''}`);
    const data = await r.json();
    const choice = data && data.choices && data.choices[0];
    const text = choice && choice.message && choice.message.content;
    if (typeof text !== 'string' || !text.trim()) throw new Error(choice && choice.finish_reason === 'length' ? 'the AI ran out of room before it wrote the answer (its thinking used it up)' : 'the AI sent an empty reply');
    const u = data.usage || {};
    if (fetchImpl === globalThis.fetch) logUse({ provider: 'openrouter-deepseek', model, application, promptTokens: u.prompt_tokens ?? null, outputTokens: u.completion_tokens ?? null, cost: typeof u.cost === 'number' ? u.cost : null });
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/** One text job: submit, poll, read the text. Throws a plain Error on any failure (the callers fall back to the rules). */
export async function callGenMedia({ model, prompt, env = process.env, fetchImpl = fetch, maxTokens = 1500, temperature = 0.7, timeoutMs = 60000, pollMs = 700, application = 'ForgeMVP', reasoning }) {
  if (providerOf(env) === 'openrouter-deepseek') return callOpenRouter({ model, prompt, env, fetchImpl, maxTokens, temperature, timeoutMs, application, reasoning });
  const GM_BASE = genmediaBase(env);
  if (!GM_BASE) throw new Error('GenMedia is not set up (GENMEDIA_BASE_URL)');
  const headers = { 'X-API-Key': String(env.GENMEDIA_API_KEY || '').trim(), 'Content-Type': 'application/json' };
  const t0 = Date.now();
  /* Every request carries what is left of the time limit, so a service that takes the call and never answers cannot hold the page. */
  const signal = () => AbortSignal.timeout(Math.max(1000, timeoutMs - (Date.now() - t0)));
  const r = await fetchImpl(`${GM_BASE}/generate`, {
    method: 'POST', headers,
    body: JSON.stringify({ provider_id: model, prompt, params: { temperature, max_output_tokens: maxTokens }, metadata: { application } }),
    signal: signal()
  });
  if (!r.ok) throw new Error(`GenMedia answered ${r.status}${r.status === 401 || r.status === 403 ? ' (key missing or expired; are you on the company network or VPN?)' : ''}`);
  const { id } = await r.json();
  while (Date.now() - t0 < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, pollMs));
    /* One bad answer while waiting (a 502, a dropped connection) is asked again; only the time limit gives up on a job. */
    let j = null;
    try {
      const got = await fetchImpl(`${GM_BASE}/jobs/${id}`, { headers, signal: signal() });
      if (got.ok !== false) j = await got.json();
    } catch { /* asked again below */ }
    if (!j) continue;
    if (j.status === 'completed') return (await (await fetchImpl(`${GM_BASE}/media/${j.media_item_ids[0]}`, { headers, signal: signal() })).json()).text;
    if (j.status === 'failed') throw new Error('GenMedia job failed');
  }
  throw new Error('GenMedia took too long');
}

/**
 * The first JSON object in a model's text. Tolerates a code fence, a sentence before or after it, and a reply that was cut off
 * part-way (the last complete values are kept). Throws an Error whose message says what was wrong in plain words.
 */
function mendJson(t) {
  let out = '', inStr = false, esc = false;
  for (let k = 0; k < t.length; k += 1) {
    const c = t[k];
    if (inStr) {
      if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false;
      out += c === '\n' || c === '\r' || c === '\t' ? ' ' : c;
      continue;
    }
    if (c === '"') inStr = true;
    if (c === ',' && /^\s*[\]},]/.test(t.slice(k + 1))) continue;
    out += c;
  }
  return out;
}
export function parseJsonReply(text) {
  const t = String(text || '').replace(/```(?:json)?/gi, ' ').trim();
  if (!t) throw new Error('the AI sent an empty reply');
  const a = t.indexOf('{');
  if (a < 0) throw new Error('the AI sent text with no data in it');
  let depth = 0, inStr = false, esc = false, lastComma = -1, end = -1;
  for (let k = a; k < t.length; k += 1) {
    const c = t[k];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') depth += 1;
    else if (c === '}' || c === ']') { depth -= 1; if (depth === 0) { end = k; break; } }
    else if (c === ',' && depth === 1) lastComma = k;
  }
  if (end >= 0) {
    try { return JSON.parse(t.slice(a, end + 1)); } catch { /* a small slip, perhaps */ }
    try { return JSON.parse(mendJson(t.slice(a, end + 1))); } catch { throw new Error('the AI sent data that could not be read'); }
  }
  // Cut off: keep everything up to the last complete top-level value.
  if (lastComma > a) {
    try { return JSON.parse(`${t.slice(a, lastComma)}}`); } catch { /* fall through */ }
  }
  throw new Error('the AI reply was cut off before it finished');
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

/**
 * Who is asking, for the rate limits. Cloud Run adds the caller's real address to the END of X-Forwarded-For; anything before it was
 * sent by the caller and can be made up, so reading the first entry let one visitor look like a new one on every request
 * (2026-12-27: that made both the PIN's five tries and the AI limits avoidable).
 */
export function clientAddress(req) {
  const list = String((req.headers && req.headers['x-forwarded-for']) || '').split(',').map((s) => s.trim()).filter(Boolean);
  return list.pop() || (req.socket && req.socket.remoteAddress) || 'unknown';
}

/**
 * The most AI requests this server answers in 24 hours, from everyone together (2026-12-27): the last stop on the bill when the
 * per-address limits do not help. FORGE_AI_DAILY changes it. Past it the pages use their rules-only versions, as with no AI.
 */
export function createDailyBudget({ max = Number(process.env.FORGE_AI_DAILY) || 3000, now = () => Date.now() } = {}) {
  let start = 0;
  let used = 0;
  return () => {
    if (now() - start >= 86400000) { start = now(); used = 0; }
    if (used >= max) return false;
    used += 1;
    return true;
  };
}
export const dailyBudget = createDailyBudget();

/** A per-address rate limiter for the AI routes (so one visitor cannot spend the shared key), under the shared daily budget. */
export function createLimiter({ perMinute = 20, now = () => Date.now(), daily = dailyBudget } = {}) {
  const hits = new Map();
  return (address) => {
    const t = now();
    /* Addresses not seen for a minute are dropped, so the list cannot grow for as long as the server runs. */
    if (hits.size > 1000) for (const [k, v] of hits) if (!v.some((x) => t - x < 60000)) hits.delete(k);
    const list = (hits.get(address) || []).filter((x) => t - x < 60000);
    if (list.length >= perMinute || !daily()) { hits.set(address, list); return false; }
    list.push(t);
    hits.set(address, list);
    return true;
  };
}

/** Read a small JSON body (default 24 KB). Resolves { body } or { error, status }. */
export async function readJsonBody(req, limit = 24 * 1024) {
  /* Joined as bytes, then read: a letter such as é split across two pieces would otherwise be spoiled. */
  const parts = [];
  let size = 0;
  for await (const chunk of req) {
    const piece = Buffer.from(chunk);
    parts.push(piece);
    size += piece.length;
    if (size > limit) return { error: 'That request is too big.', status: 413 };
  }
  try { return { body: JSON.parse(Buffer.concat(parts).toString('utf8') || '{}') }; } catch { return { error: 'The request was not valid JSON.', status: 400 }; }
}

export function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(text), 'Cache-Control': 'no-store' });
  res.end(text);
}
