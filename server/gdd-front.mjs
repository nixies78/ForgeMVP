/**
 * gdd-front.mjs - the design document's front page in the game's own terms (POST /api/gdd-front), 2026-12-21.
 *
 * The auto-test showed the document's first pages reading as the closest Fortnite setup, not the creator's game (Hollow Knight as a
 * parkour course, Candy Crush as an escape room). Edward agreed one short AI call at the end: from the creator's own words, the game
 * they named and the answers, write "what the game is", the core loop (in words, plus three or four short steps) and how a game is
 * won and lost. The page marks all of it as AI-written; with no AI, or a reply that cannot be read, the setup's own text stays.
 */

import { callGenMedia, cleanStr, createCache, genmediaConfig, hashKey, parseJsonReply, clientAddress, createLimiter, readJsonBody, sendJson } from './genmedia.mjs';
import { SUBJECTS, withoutLiving } from './their-words.mjs';
import { describeGame } from '../public/js/business/engine.js';
import { loadChatContext, sanitizeRecord } from './design-chat.mjs';
import { SHEET_MODELS, buildGapPrompt, buildSheetPrompt, checkSheet, cleanSheetAsk, sheetGaps } from './gdd-sheet.mjs';

export const GDD_FRONT_PATH = '/api/gdd-front';

export function buildFrontPrompt(facts, { desc = '', playsLike = '', namedGame = '', answersText = '' } = {}) {
  const line = (label, value) => (value ? `- ${label}: ${value}` : '');
  return withoutLiving([
    'You write the first page of a game design document for a Fortnite (UEFN) island a hobby creator is planning. Plain, concrete words; no hype.',
    'Describe THIS game as the creator described it. If they name a game they are copying (for example "Doom but..."), describe the game they mean in its own terms (its core actions, its enemies, how a run or match goes), adapted to a Fortnite island.',
    'Do not contradict the answers below (players, camera, how it ends). Do not invent features the answers rule out. Everything you write is a draft the creator will check.',
    SUBJECTS,
    '',
    'THE GAME',
    line('What you do in it, in the creator\'s own words (this wins over the games named)', desc),
    line('The games it plays most like, for how it plays only (never take their world, story or look)', playsLike),
    line('The game they named', namedGame),
    line('Closest Fortnite setup (only a starting point, not the game itself)', facts.type),
    line('Players', [facts.playerCount, facts.players].filter(Boolean).join(', ')),
    line('Session length', facts.session),
    line('Camera', facts.camera),
    line('How it is won (the creator\'s pick)', facts.win),
    line('Tone', facts.tone),
    line('Set in', facts.brand ? `the world of ${facts.brand}` : facts.setting),
    line('The world, in the creator\'s words', facts.world), line('Who the player plays', facts.whoPlays), line('The player\'s character', facts.hero), line('How much story there is', facts.story), line('Others in it', facts.cast),
    answersText ? `\nTHE CREATOR'S ANSWERS\n${answersText}` : '',
    '',
    'Reply with ONE JSON object only, no markdown, with exactly these keys:',
    '"overview": 2 to 3 sentences: what the game is and why it is fun;',
    '"coreLoop": 2 to 3 sentences: what a player does over and over, and what changes;',
    '"loopSteps": an array of 3 or 4 steps of the loop, each 1 to 4 words (for example "Enter the arena");',
    '"win": one sentence: how a game, run or match is won or finished;',
    '"lose": one sentence: how a player loses or fails, or "" if they cannot.'
  ].filter((x) => x !== '').join('\n'));
}

export function checkFront(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const [k, n] of [['overview', 600], ['coreLoop', 700], ['win', 220], ['lose', 220]]) {
    const t = cleanStr(obj[k], n);
    if (t) out[k] = t;
  }
  const steps = (Array.isArray(obj.loopSteps) ? obj.loopSteps : []).map((s) => cleanStr(s, 40)).filter(Boolean).slice(0, 4);
  if (steps.length >= 3) out.loopSteps = steps;
  return out;
}

/** The first good answer: the second is started when the first fails or has not come after `after` ms. */
function firstOf(starts, after) {
  return new Promise((resolve, reject) => {
    let next = 0, open = 0, timer = null, last = new Error('nobody to ask');
    const go = () => {
      clearTimeout(timer);
      if (next >= starts.length) { if (!open) reject(last); return; }
      open += 1;
      starts[next++]().then((v) => { clearTimeout(timer); resolve(v); }, (e) => { last = e; open -= 1; go(); });
      if (next < starts.length) timer = setTimeout(go, after);
    };
    go();
  });
}

export function createGddFront({ env = process.env, fetchImpl = fetch, contextPromise = loadChatContext(), cacheFile = null, pollMs = 700, secondAfter = 30000 } = {}) {
  const cache = createCache(cacheFile);
  const busy = new Map();
  /* A game of their own (gdd-sheet.mjs): every part of it is written, not only the first page. */
  async function sheet(body) {
    const cfg = genmediaConfig(env, 'read');
    const ask = cleanSheetAsk(body);
    const prompt = buildSheetPrompt(ask);
    const key = hashKey([cfg.provider, SHEET_MODELS, prompt]);
    const hit = cache.get(key);
    if (hit) return { ok: true, source: 'ai', cached: true, ...hit };
    if (busy.has(key)) return busy.get(key); /* asked on the name page, and again on the document before it came */
    const write = async (model, timeoutMs, temperature = 0.5) => {
      const raw = parseJsonReply(await callGenMedia({ model, prompt, env, fetchImpl, pollMs, maxTokens: 8000, temperature, timeoutMs, reasoning: 'off', application: 'ForgeMVP document game sheet' }));
      const data = checkSheet(raw, ask);
      if (!data) throw new Error('the reply had no overview, core loop or rules');
      return { model, data, gaps: sheetGaps(data, ask, raw) };
    };
    /* A reply that stopped half way: what is missing is asked for on its own, and put beside what is there. */
    const complete = async (got) => {
      let { data, gaps } = got;
      for (const model of [got.model, cfg.model]) {
        if (!gaps.length) break;
        try {
          const more = parseJsonReply(await callGenMedia({ model, prompt: buildGapPrompt(ask, data, gaps), env, fetchImpl, pollMs, maxTokens: 6000, temperature: 0.3, timeoutMs: 45000, reasoning: 'off', application: 'ForgeMVP document game sheet' }));
          const kept = Object.fromEntries(gaps.filter((k) => Object.hasOwn(more, k)).map((k) => [k, more[k]]));
          const whole = checkSheet({ ...data, ...kept }, ask);
          if (whole) { gaps = sheetGaps(whole, ask, { ...Object.fromEntries(Object.keys(data).filter((k) => !gaps.includes(k)).map((k) => [k, 1])), ...kept }); data = whole; }
        } catch (e) { console.error('[gdd-front] the missing parts:', e && e.message ? e.message : e); }
      }
      return { model: got.model, data, whole: gaps.length < 3 };
    };
    const own = env.FORGE_AI_SHEET_MODEL ? [env.FORGE_AI_SHEET_MODEL] : cfg.provider === 'genmedia' && !env.FORGE_AI_READ_MODEL && !env.FORGE_AI_MODEL ? SHEET_MODELS : [cfg.model];
    const job = (async () => {
      let got = null;
      try { got = await firstOf(own.map((m) => () => write(m, 90000)), secondAfter); } catch (e) { console.error('[gdd-front]', e && e.message ? e.message : e); }
      if (!got) try { got = await write(cfg.model, 45000, 0.2); } catch (e) { console.error('[gdd-front]', e && e.message ? e.message : e); }
      if (!got) return { ok: false, source: 'rules', model: cfg.model, data: null, error: 'The AI did not answer.' };
      const { whole, ...made } = await complete(got);
      /* One with holes in it is shown, but asked for afresh the next time. */
      if (whole) cache.set(key, made);
      return { ok: true, source: 'ai', cached: false, ...made };
    })();
    busy.set(key, job);
    try { return await job; } finally { busy.delete(key); }
  }
  return async function front(body) {
    const cfg = genmediaConfig(env, 'fast');
    if (!cfg.ready) return { ok: true, source: 'rules', data: null };
    if (body && typeof body.ownText === 'string' && body.ownText.trim()) return sheet(body);
    const context = await contextPromise;
    const record = sanitizeRecord(context, body && body.record);
    if (!record.gameTypeKey) return { ok: false, error: 'No game type yet.' };
    const facts = describeGame(record, context.dataset, context.lib);
    const extra = { desc: cleanStr(body.desc || record.desc, 600), playsLike: cleanStr(body.playsLike || record.playsLike, 600), namedGame: cleanStr(body.namedGame, 60), answersText: cleanStr(body.answersText, 3500) };
    const prompt = buildFrontPrompt(facts, extra);
    const key = hashKey([cfg.model, prompt]);
    const hit = cache.get(key);
    if (hit) return { ok: true, source: 'ai', cached: true, model: cfg.model, data: hit };
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const raw = await callGenMedia({ model: cfg.model, prompt, env, fetchImpl, pollMs, maxTokens: 900, temperature: attempt ? 0.2 : 0.5, timeoutMs: 30000, reasoning: 'off', application: 'ForgeMVP document front page' });
        const data = checkFront(parseJsonReply(raw));
        if (!data.overview || !data.coreLoop) throw new Error('the reply had no overview or core loop');
        cache.set(key, data);
        return { ok: true, source: 'ai', cached: false, model: cfg.model, data };
      } catch (e) {
        if (attempt) console.error('[gdd-front]', e && e.message ? e.message : e);
      }
    }
    return { ok: true, source: 'rules', model: cfg.model, data: null };
  };
}

export function createGddFrontHandler(options = {}) {
  const front = options.front || createGddFront(options);
  const limiter = options.limiter || createLimiter({ perMinute: 12 });
  return async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'Use POST.' });
    const address = clientAddress(req);
    if (!limiter(address)) return sendJson(res, 429, { ok: false, error: 'Too many AI calls this minute. Wait a moment.' });
    const { body, error, status } = await readJsonBody(req, 48 * 1024);
    if (error) return sendJson(res, status, { ok: false, error });
    try {
      return sendJson(res, 200, await front(body || {}));
    } catch (e) {
      console.error('[gdd-front]', e && e.message ? e.message : e);
      return sendJson(res, 200, { ok: true, source: 'rules', data: null });
    }
  };
}
