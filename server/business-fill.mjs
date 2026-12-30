/**
 * business-fill.mjs - the AI part of the business case (POST /api/business-fill), 2026-12-07.
 *
 * One fast text call through GenMedia (server/genmedia.mjs) fills the cards the rules cannot write well: the audience and why,
 * what makes the game different, the description and pitch, similar games, name ideas, one "why this plan" sentence, and three
 * things to check. It is sent only plain facts about the game (describeGame), never the outfit/payout wording: the money rules
 * and that wording stay rules-only. The reply is checked against the library (audience ids, lengths, counts) before the page
 * sees it. No key, or a failed call, gives { source: 'rules' } and the page keeps its rules fill-in.
 */

import { callGenMedia, cleanStr, createCache, genmediaConfig, hashKey, parseJsonReply, clientAddress, createLimiter, readJsonBody, sendJson } from './genmedia.mjs';
import { describeGame } from '../public/js/business/engine.js';
import { loadChatContext, sanitizeRecord } from './design-chat.mjs';

export const BUSINESS_PATH = '/api/business-fill';
export const PARTS = ['audience', 'usp', 'pitch', 'similar', 'names', 'risks', 'money'];

/** The prompt: plain facts and the exact JSON asked for. No outfit or payout wording in it. */
export function buildPrompt(facts, parts, lib) {
  const aud = lib.business.audiences.map((a) => `${a.id} = ${a.label}`).join('; ');
  const spec = {
    audience: `"audience": array of 1 or 2 ids from [${lib.business.audiences.map((a) => a.id).join(', ')}], and "audienceWhy": one plain sentence why`,
    usp: '"usp": ONE short sentence (max 20 words) on what makes this game different from the similar games',
    pitch: '"description": 2 to 3 plain sentences for the store page; "pitch": ONE line, max 18 words',
    similar: '"similar": array of 3 real, well-known games this one is like (just the titles)',
    names: '"names": array of 4 original game names (1 to 4 words each, not copies of the similar games)',
    risks: '"risks": array of exactly 3 short things to check before publishing (each max 25 words)',
    money: '"moneyNote": one plain sentence on why the current money plan fits this game'
  };
  const line = (label, value) => (value ? `${label}: ${value}.` : '');
  return [
    'You help a hobby game maker plan a Fortnite (UEFN) island. Write plain, short, friendly copy. No hype, no jargon.',
    `The game: ${facts.type || facts.noun}${facts.category ? ` (${facts.category})` : ''}.`,
    line('What you do in it, in the creator\'s words', facts.desc),
    line('The games it plays most like (for how it plays, not its world or look)', facts.playsLike),
    line('Players', facts.playersPhrase), line('Session', facts.session), line('Mood', facts.tone), line('Art style', facts.art),
    line('Camera', facts.camera), line('How it is won', facts.win), line('Age range', facts.ageLabel),
    line('Set in', facts.brand ? `the world of ${facts.brand}` : facts.setting),
    line('The world, in the creator\'s words', facts.world), line('Who the player plays', facts.whoPlays), line('The player\'s character', facts.hero), line('How much story there is', facts.story), line('Others in it', facts.cast),
    line('Core loop', facts.loop),
    facts.name ? `Working name: ${facts.name}.` : 'No name yet.',
    facts.similar && facts.similar.length ? `Similar games the creator named: ${facts.similar.join(', ')}.` : '',
    facts.money && facts.money.length ? `Current money plan: ${facts.money.join(', ')}.` : '',
    'Never suggest pay to win for a kids audience. Do not write about Epic payout rules or custom outfits.',
    `Audience groups: ${aud}.`,
    `Reply with ONE JSON object only, no markdown, with exactly these keys: ${parts.map((p) => spec[p]).join('; ')}.`
  ].filter(Boolean).join('\n');
}

/** Keep only what is usable from the reply: valid audience ids, capped text, counted lists. */
export function checkReply(obj, parts, lib) {
  const out = {}, ids = lib.business.audiences.map((a) => a.id);
  const list = (v, n, len) => (Array.isArray(v) ? v : []).map((x) => cleanStr(x, len)).filter(Boolean).slice(0, n);
  if (parts.includes('audience')) {
    const a = (Array.isArray(obj.audience) ? obj.audience : []).filter((x) => ids.includes(x)).slice(0, 2);
    if (a.length) { out.audience = a; out.audienceWhy = cleanStr(obj.audienceWhy, 240); }
  }
  if (parts.includes('usp') && cleanStr(obj.usp, 200)) out.usp = cleanStr(obj.usp, 200);
  if (parts.includes('pitch')) {
    if (cleanStr(obj.description, 700)) out.description = cleanStr(obj.description, 700);
    if (cleanStr(obj.pitch, 240)) out.pitch = cleanStr(obj.pitch, 240);
  }
  if (parts.includes('similar')) { const s = list(obj.similar, 3, 40); if (s.length) out.similar = s; }
  if (parts.includes('names')) { const n = list(obj.names, 4, 40); if (n.length) out.names = n; }
  if (parts.includes('risks')) { const r = list(obj.risks, 3, 240); if (r.length) out.risks = r; }
  if (parts.includes('money') && cleanStr(obj.moneyNote, 280)) out.moneyNote = cleanStr(obj.moneyNote, 280);
  return out;
}

/** The fill-in function: `fill(body)` with a record and the parts asked for. Never throws on a model or network failure. */
export function createBusinessFill({ env = process.env, fetchImpl = fetch, contextPromise = loadChatContext(), cacheFile = null, pollMs = 700 } = {}) {
  const cache = createCache(cacheFile);
  return async function fill(body) {
    const cfg = genmediaConfig(env, 'fast');
    const parts = (Array.isArray(body && body.parts) && body.parts.length ? body.parts : PARTS).filter((p) => PARTS.includes(p));
    if (!parts.length) return { ok: false, error: 'No parts asked for.' };
    if (!cfg.ready) return { ok: true, source: 'rules', note: `${cfg.why} Showing the rules-only fill-in.`, data: {} };
    const context = await contextPromise;
    const record = sanitizeRecord(context, body.record);
    if (!record.gameTypeKey) return { ok: false, error: 'No game type yet.' };
    const facts = describeGame(record, context.dataset, context.lib);
    const biz = record.business || {};
    facts.similar = (biz.similar || []).slice(0, 4);
    facts.money = (biz.money || []).filter((id) => id !== 'custom_outfits');
    const prompt = buildPrompt(facts, parts, context.lib);
    const key = hashKey([cfg.model, prompt]);
    if (!body.nonce) {
      const hit = cache.get(key);
      if (hit) return { ok: true, source: 'ai', cached: true, provider: cfg.provider, model: cfg.model, data: hit };
    }
    try {
      const raw = await callGenMedia({ model: cfg.model, prompt, env, fetchImpl, pollMs, maxTokens: 1500, temperature: 0.9, application: 'ForgeMVP business case' });
      const data = checkReply(parseJsonReply(raw), parts, context.lib);
      if (!Object.keys(data).length) throw new Error('reply had nothing usable');
      cache.set(key, data);
      return { ok: true, source: 'ai', cached: false, provider: cfg.provider, model: cfg.model, data };
    } catch (e) {
      return { ok: true, source: 'rules', note: `The AI call did not work (${cleanStr(e.message, 120)}). Showing the rules-only fill-in.`, data: {} };
    }
  };
}

/** The handler server.js mounts at BUSINESS_PATH (GET answers whether an AI key is set; POST fills). */
export function createBusinessHandler(options = {}) {
  const fill = options.fill || createBusinessFill(options);
  const limiter = options.limiter || createLimiter({ perMinute: 30 });
  return async (req, res) => {
    if (req.method === 'GET') {
      const c = genmediaConfig(options.env || process.env, 'fast');
      return sendJson(res, 200, { ai: c.ready, provider: c.provider, model: c.model, note: c.why });
    }
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Use POST.' });
    const address = clientAddress(req);
    if (!limiter(address)) return sendJson(res, 429, { ok: false, error: 'Too many AI calls this minute. Wait a moment.' });
    const { body, error, status } = await readJsonBody(req);
    if (error) return sendJson(res, status, { ok: false, error });
    try {
      return sendJson(res, 200, await fill(body));
    } catch (e) {
      console.error('[business-fill]', e && e.message ? e.message : e);
      return sendJson(res, 200, { ok: true, source: 'rules', note: 'The AI call did not work. Showing the rules-only fill-in.', data: {} });
    }
  };
}
