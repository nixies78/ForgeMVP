/**
 * gdd-write.mjs - the AI-drafted detailed game design document (POST /api/gdd-write), 2026-12-07.
 *
 * "Generate the detailed game design document": the existing builder (public/js/gdd-document.js) is the skeleton, and one
 * longer call through GenMedia drafts the prose sections from everything the creator has said (every answer and the business
 * case cards): overview, pillars, core loop, progression, art direction, audience, monetisation, scope and risks, devices and
 * Verse notes. The page marks them "AI draft" and lets the creator rewrite any of them. The reply is checked (keys, lengths,
 * three pillars). No key or a failed call gives { source: 'rules' } and the document stays as it was. The outfit/payout wording
 * is never in the prompt and never written by the model.
 */

import { callGenMedia, cleanStr, createCache, genmediaConfig, hashKey, parseJsonReply, clientAddress, createLimiter, readJsonBody, sendJson } from './genmedia.mjs';
import { SUBJECTS, withoutLiving } from './their-words.mjs';
import { describeGame, moneyLine } from '../public/js/business/engine.js';
import { loadChatContext, sanitizeRecord } from './design-chat.mjs';
import { rebuildDevices } from '../public/js/guide/resolve.js';
import { guideAnswers } from '../public/js/design-record.js';

export const GDD_WRITE_PATH = '/api/gdd-write';
export const SECTION_KEYS = ['overview', 'pillars', 'coreLoop', 'progression', 'artDirection', 'audience', 'monetisation', 'scopeRisks', 'devicesVerse'];

export function buildPrompt(facts, biz, devices, lib) {
  const line = (label, value) => (value ? `- ${label}: ${value}` : '');
  const money = biz ? moneyLine(biz.money || [], lib) : null;
  const audLabel = (id) => ((lib.business.audiences.find((a) => a.id === id) || {}).label || id);
  return withoutLiving([
    'You are helping a hobby game maker write a game design document for a Fortnite (UEFN) island. Write plain, concrete, friendly prose. No hype, no filler.',
    'Use only what is given below. Do not invent features, numbers, device names or Epic policy. If something is unknown, say it is still open.',
    'Everything you write is a DRAFT the creator will check and edit.',
    SUBJECTS,
    '',
    'THE GAME',
    line('Name', facts.name), line('What you do in it, in the creator\'s words', facts.desc), line('The games it plays most like (for how it plays only, never its world or look)', facts.playsLike), line('Type', `${facts.type}${facts.category ? ` (${facts.category})` : ''}`),
    line('Players', [facts.playerCount, facts.players].filter(Boolean).join(', ')), line('Session length', facts.session),
    line('Camera and controls', [facts.camera, facts.controls].filter(Boolean).join(', ')),
    line('How it is won', facts.win), line('Core loop', facts.loop), line('Choices on the game type', facts.answers.join(' | ')),
    line('Set in', facts.brand ? `the world of ${facts.brand}` : facts.setting), line('Tone', facts.tone), line('Art style', facts.art), line('How it looks, settled: the art direction says this and nothing that goes against it', facts.lookLed),
    line('The world, in the creator\'s words', facts.world), line('Who the player plays', facts.whoPlays), line('The player\'s character', facts.hero), line('How much story there is', facts.story), line('Others in it', facts.cast), line('How it should look, in the creator\'s words (a game or film named is for its style only)', facts.lookWords),
    line('Age range', facts.ageLabel), line('Scare level', facts.scare), line('Violence', facts.violence),
    line('Creator', [facts.experience, facts.team, facts.logicBy && `logic: ${facts.logicBy}`, facts.assetsBy && `assets: ${facts.assetsBy}`].filter(Boolean).join(', ')),
    biz ? ['', 'BUSINESS CASE (rough)',
      line('Audience', (biz.audience || []).map(audLabel).join(', ')), line('What makes it different', biz.usp), line('Pitch', biz.pitch),
      line('Similar games', (biz.similar || []).join(', ')), line('How it earns', money && money.text)].filter(Boolean).join('\n') : '',
    devices.length ? `\nDEVICES THE PLAN ALREADY USES (names only): ${devices.slice(0, 12).join(', ')}.` : '',
    '',
    'Reply with ONE JSON object only, no markdown, with exactly these keys:',
    '"overview": 3 to 4 sentences, what the game is and why it is fun;',
    '"pillars": array of exactly 3 objects { "title": 2 to 4 words, "line": one sentence };',
    '"coreLoop": 3 to 4 sentences on what a player does over and over, and what changes;',
    '"progression": 2 to 3 sentences on how a player or a match moves forward (say so if nothing carries over);',
    '"artDirection": 3 to 4 sentences on the look, mood and colour, from the art style and tone given;',
    '"audience": 2 to 3 sentences on who it is for and why they will come back;',
    '"monetisation": 2 to 3 sentences on how it could earn, matching the plan above, no promises;',
    '"scopeRisks": 3 to 4 sentences on how big it is for this creator and the main things that could go wrong;',
    '"devicesVerse": 3 to 4 sentences on which kinds of devices carry it and where Verse would help, given the creator\'s logic choice.'
  ].filter((x) => x !== '').join('\n'));
}

export function checkReply(obj) {
  const out = {}, text = (v, n) => cleanStr(v, n);
  for (const key of SECTION_KEYS.filter((k) => k !== 'pillars')) if (text(obj[key], 900)) out[key] = text(obj[key], 900);
  const pillars = (Array.isArray(obj.pillars) ? obj.pillars : []).filter((p) => p && text(p.title, 40) && text(p.line, 200)).slice(0, 3).map((p) => ({ title: text(p.title, 40), line: text(p.line, 200) }));
  if (pillars.length) out.pillars = pillars;
  return out;
}

export function createGddWrite({ env = process.env, fetchImpl = fetch, contextPromise = loadChatContext(), cacheFile = null, pollMs = 700 } = {}) {
  const cache = createCache(cacheFile);
  return async function write(body) {
    const cfg = genmediaConfig(env, 'write');
    if (!cfg.ready) return { ok: true, source: 'rules', note: `${cfg.why} The document keeps its rules-only text.`, data: null };
    const context = await contextPromise;
    const record = sanitizeRecord(context, body && body.record);
    if (!record.gameTypeKey) return { ok: false, error: 'No game type yet.' };
    const facts = describeGame(record, context.dataset, context.lib);
    const plan = rebuildDevices(context.dataset, record.gameTypeKey, guideAnswers(context.dataset, record));
    const prompt = buildPrompt(facts, record.business || null, plan.devices.map((d) => d.name), context.lib);
    const key = hashKey([cfg.model, prompt]);
    if (!(body && body.nonce)) {
      const hit = cache.get(key);
      if (hit) return { ok: true, source: 'ai', cached: true, provider: cfg.provider, model: cfg.model, key, data: hit };
    }
    const who = cfg.provider === 'genmedia' ? `the GenMedia work service (${cfg.model})` : `OpenRouter (${cfg.model})`;
    const STRICT = '\n\nIMPORTANT: your last reply could not be read. Reply with the JSON object only: start with { and end with }, no code fence, no words before or after, and keep each section short.';
    let why = '';
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const raw = await callGenMedia({ model: cfg.model, prompt: attempt ? prompt + STRICT : prompt, env, fetchImpl, pollMs, maxTokens: attempt ? 5000 : 3500, temperature: attempt ? 0.3 : 0.7, timeoutMs: 90000, application: 'ForgeMVP design document' });
        const data = checkReply(parseJsonReply(raw));
        if (!data.overview && !data.coreLoop) throw new Error('the AI reply had none of the main sections');
        cache.set(key, data);
        return { ok: true, source: 'ai', cached: false, provider: cfg.provider, model: cfg.model, key, data };
      } catch (e) {
        why = cleanStr(e && e.message, 140);
      }
    }
    return { ok: true, source: 'rules', provider: cfg.provider, model: cfg.model, note: `${who} was asked twice and did not give a usable answer: ${why}. The document keeps its rules-only text; trying again often works.`, data: null };
  };
}

export function createGddWriteHandler(options = {}) {
  const write = options.write || createGddWrite(options);
  const limiter = options.limiter || createLimiter({ perMinute: 10 });
  return async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Use POST.' });
    const address = clientAddress(req);
    if (!limiter(address)) return sendJson(res, 429, { ok: false, error: 'Too many AI calls this minute. Wait a moment.' });
    const { body, error, status } = await readJsonBody(req, 48 * 1024);
    if (error) return sendJson(res, status, { ok: false, error });
    try {
      return sendJson(res, 200, await write(body));
    } catch (e) {
      console.error('[gdd-write]', e && e.message ? e.message : e);
      return sendJson(res, 200, { ok: true, source: 'rules', note: 'The AI call did not work. The document keeps its rules-only text.', data: null });
    }
  };
}
