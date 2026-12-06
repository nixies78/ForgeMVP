/**
 * design-chat.mjs - the server side of Forge's AI design chat (POST /api/design-chat).
 *
 * The chat page (public/design-chat.html) sends the conversation and the creator's design record; this
 * module asks a model (DeepSeek through OpenRouter, using the one key the server holds) for the next
 * reply and for any record values the conversation has settled, then **validates every value against
 * Forge's own data** before handing the record back. The model can only ever choose from the lists it is
 * given; anything else it says is dropped. The AI's only job is to fill the record (support/
 * gdd-design-record.md); the document itself is assembled without it.
 *
 * The instructions the model works from are the two skills in server/skills/: the design interviewer
 * (how to run the conversation) and the scope guard (what to do when someone asks for something Forge
 * cannot do). This file adds the live part: the allowed values, the record so far, and the chosen game
 * type's own questions.
 *
 * The key comes from the OPENROUTER_API_KEY environment variable (a secret on Cloud Run), or locally from
 * .local/openrouter.key (git-ignored). It is never logged and never sent to the browser.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { emptyRecord, offeredIds, missingSteps, typeQuestions, VALUE_LABELS, isRealBrand, controlsFor, camerasFor, winsFor } from '../public/js/design-record.js';
import { LOOK_FIELDS, LOOK_LABELS, lookEntry, lookList, hudList, hudString, familiesFor, stylesIn, familyOfStyle } from '../public/js/design-looks.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');

export const CHAT_PATH = '/api/design-chat';
export const DEFAULT_CHAT_MODEL = 'deepseek/deepseek-v4.1-flash';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const LIMITS = { bodyBytes: 64 * 1024, messages: 40, messageChars: 2000, replyChars: 1200, quickReplies: 6, quickReplyChars: 60 };

/* ------------------------------------------------------------------------------------------------ */
/* Setup                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/** The key, from the environment or the local git-ignored file. Empty when neither is set. */
export function resolveApiKey(env = process.env, root = ROOT) {
  if (env.OPENROUTER_API_KEY && env.OPENROUTER_API_KEY.trim()) return env.OPENROUTER_API_KEY.trim();
  try {
    return fs.readFileSync(path.join(root, '.local', 'openrouter.key'), 'utf8').trim();
  } catch {
    return '';
  }
}

/** Load the catalogue, the library and the skills once. */
export async function loadChatContext(publicDir = PUBLIC) {
  const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(publicDir, rel), 'utf8'));
  const dataset = parseData(readJson('data/uefn_device_logic.json'));
  const lib = await loadLibrary(async (file) => readJson(`data/library/${file}`));
  const skills = ['design-interviewer.md', 'scope-guard.md'].map((f) => fs.readFileSync(path.join(ROOT, 'server', 'skills', f), 'utf8'));
  return { dataset, lib, skills };
}

/* ------------------------------------------------------------------------------------------------ */
/* The prompt                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

/** The live part of the system prompt: what may be chosen, what is set, and what is still missing. */
/** The settings the chat may set: the guide's own list, less "Describe your own" (it needs the creator's words). */
export const chatSettings = (offered) => [...(offered.settingChoices || offered.settings)].filter((id) => id !== 'your-own');

export function buildSystemPrompt(context, record, { devMode = false } = {}) {
  const { dataset, lib, skills } = context;
  const offered = offeredIds(lib, { devMode, dataset });
  const lines = [];
  const list = (title, rows) => {
    lines.push(`### ${title}`);
    for (const row of rows) lines.push(`- ${row}`);
    lines.push('');
  };

  lines.push('## Allowed values', 'Use only these ids in "set". The text after each id is what to call it in conversation.', '');
  list('Game types (gameTypeKey)', [...offered.gameTypes].map((id) => `${id}: ${lib.gameType[id].label} - ${dataset.gameTypes[id].description}`));
  /* Every setting the guide offers (the groups in setting-groups.json), not only the randomiser's reviewed ones. "Describe
   * your own" needs the creator's words, which the chat does not collect, so it is left out. */
  list('Settings (setting) - for an original game', chatSettings(offered).map((id) => `${id}: ${lib.setting[id].label}`));
  list('Brands (brandKey) - a game in a brand\'s world, instead of a setting. Use "original" for no brand', [
    'original: An original game (then a setting is needed)',
    ...[...offered.brands].map((id) => `${id}: ${(dataset.brands.find((b) => b.id === id) || {}).label || id}`)
  ]);
  list('Tones (tone)', [...offered.toneChoices].map((id) => `${id}: ${lib.tone[id].label}`));
  for (const field of ['players', 'playerCount', 'world', 'session', 'camera', 'controls', 'experienceLevel']) {
    list(`${field}`, Object.entries(VALUE_LABELS[field]).map(([id, label]) => `${id}: ${label}`));
  }

  if (record.gameTypeKey) {
    /* How it is won, and how it looks (2026-12-06): only values that suit this game are accepted; the guide asks or guesses the rest. */
    const wins = winsFor(lib, record.gameTypeKey, record);
    lines.push('### How it is won that suits this game type (win - only these are accepted)', wins.map((id) => `${id}: ${VALUE_LABELS.win[id]}`).join('; '), '');
    if (lib.looks) {
      const looks = [];
      for (const field of LOOK_FIELDS) {
        if (field === 'artFamily' || field === 'hudContents') continue;
        looks.push(`- ${field} (${LOOK_LABELS[field]}): ${lookList(lib, field).map((e) => e.id).join(', ')}`);
      }
      looks.push(`- hudContents (a comma-separated list): ${lookList(lib, 'hudContents').map((e) => e.id).join(', ')}`);
      lines.push('### How it looks (all optional; the guide gives a best guess for anything not set)', ...looks, 'A brand game takes its art style, colours and characters from the brand: do not set artStyle, palette or characters for one.', 'A custom outfit for every player (outfit custom-everyone) costs the game its engagement payouts: say so before setting it.', '');
    }
    const cams = camerasFor(lib, record.gameTypeKey);
    const ctrls = [...new Set(cams.flatMap((c) => controlsFor(c, lib, record.gameTypeKey)))];
    lines.push('### Camera and controls that suit this game type (only these are accepted)', `camera: ${cams.join(', ')}`, `controls: ${ctrls.join(', ')}`, '');
  }
  const type = record.gameTypeKey && lib.gameType[record.gameTypeKey];
  if (type) {
    const d = type.parts.defaults;
    lines.push('### Usual shape for this game type', `players ${d.players}, playerCount ${d.playerCount}, world ${d.world}, session ${d.session}`, '');
    const questions = typeQuestions(dataset, record);
    if (questions.length) {
      lines.push('### Questions for this game type (answers: [{ "qId", "optionValue" }])');
      for (const q of questions) lines.push(`- ${q.id}: "${q.prompt}" options: ${q.options.map((o) => `${o.value} = ${o.label}`).join('; ')}`);
      lines.push('');
    } else {
      lines.push('### Questions for this game type', 'None. Skip this step.', '');
    }
  }

  lines.push('## The record so far', '```json', JSON.stringify(publicRecord(record), null, 1), '```', '');
  const missing = chatMissing(record, dataset);
  lines.push('## Still to settle, in order', missing.length ? missing.map((m) => `- ${m}`).join('\n') : '- Nothing. Tell them to press Make my design document.', '');

  lines.push(
    '## How to answer',
    'Reply with one JSON object and nothing else:',
    '{ "reply": "what you say to them", "set": { only the fields this message settles, e.g. "tone": "tense-then-sudden", "answers": [{ "qId": "hide_time", "optionValue": "yes" }] }, "quickReplies": ["short", "answers"], "offTopic": false }',
    'Leave "set" empty ({}) when nothing new is settled. To clear a value, set it to null.'
  );

  return `${skills.join('\n\n')}\n\n${lines.join('\n')}`;
}

/** The record fields the model needs to see (no source, no confirmation flags). */
function publicRecord(record) {
  const out = {};
  for (const key of ['gameTypeKey', 'brandKey', 'setting', 'tone', 'answers', 'players', 'playerCount', 'world', 'session', 'camera', 'controls', 'win', ...LOOK_FIELDS, 'experienceLevel']) out[key] = record[key] ?? null;
  return out;
}

/**
 * What the chat still has to settle, in words. The guide asks for the name, the brand rules and the shape
 * confirmation itself, so the chat ignores those; the shape values themselves still count.
 */
export function chatMissing(record, dataset) {
  const words = [];
  for (const step of missingSteps(record, dataset)) {
    if (step.field === 'gameTypeKey') words.push('Game type');
    else if (step.field === 'answers') words.push(`Game type question ${step.qId}`);
    else if (step.field === 'shape') for (const f of ['players', 'playerCount', 'world', 'session']) { if (!record[f]) words.push(f); }
    else if (step.field === 'brandKey') words.push('Setting or brand');
    else if (step.field === 'setting') words.push('Setting');
    else if (step.field === 'tone') { if (!record.tone) words.push('Tone'); }
    else if (step.field === 'experienceLevel') words.push('UEFN experience');
    /* camera and controls: optional here, the guide asks or guesses them after the hand-over */
  }
  return words;
}

/* ------------------------------------------------------------------------------------------------ */
/* Validating what comes back                                                                       */
/* ------------------------------------------------------------------------------------------------ */

/**
 * Merge the model's `set` into the record, keeping only values Forge knows. Returns the new record and
 * the list of anything refused (for the log and the tests, never shown to the creator).
 */
export function applyModelSet(context, record, set, { devMode = false } = {}) {
  const { dataset, lib } = context;
  const offered = offeredIds(lib, { devMode, dataset });
  const vocab = lib.recipes.vocab;
  const next = { ...emptyRecord(), ...record, confirmed: { ...emptyRecord().confirmed, ...(record.confirmed || {}) }, answers: [...(record.answers || [])] };
  const refused = [];
  if (!set || typeof set !== 'object') return { record: next, refused };

  const checks = {
    gameTypeKey: (v) => offered.gameTypes.has(v),
    brandKey: (v) => v === 'original' || offered.brands.has(v),
    setting: (v) => chatSettings(offered).includes(v),
    tone: (v) => offered.toneChoices.has(v),
    players: (v) => vocab.players.includes(v),
    playerCount: (v) => vocab.playerCount.includes(v),
    world: (v) => vocab.world.includes(v),
    session: (v) => vocab.session.includes(v),
    camera: (v) => Object.hasOwn(VALUE_LABELS.camera, v),
    controls: (v) => Object.hasOwn(VALUE_LABELS.controls, v),
    win: (v) => Object.hasOwn(VALUE_LABELS.win, v),
    ...Object.fromEntries(LOOK_FIELDS.map((f) => [f, f === 'hudContents' ? (v) => hudList(v).length > 0 && hudList(v).every((id) => lookEntry(lib, 'hudContents', id)) : (v) => Boolean(lookEntry(lib, f, v))])),
    experienceLevel: (v) => vocab.experienceLevel.includes(v)
  };

  /* The game type first: its questions decide which answers are valid. */
  const order = ['gameTypeKey', ...Object.keys(checks).filter((k) => k !== 'gameTypeKey')];
  for (const field of order) {
    if (!(field in set)) continue;
    const value = set[field];
    if (value === null) {
      next[field] = null;
      continue;
    }
    if (typeof value === 'string' && checks[field](value)) {
      if (field === 'gameTypeKey' && value !== next.gameTypeKey) next.answers = [];
      next[field] = value;
    } else {
      refused.push(`${field}=${JSON.stringify(value)}`);
    }
  }
  /* One or the other: a brand clears the setting, a setting means an original game. */
  if ('brandKey' in set && isRealBrand(next.brandKey)) next.setting = null;
  if ('setting' in set && next.setting) next.brandKey = 'original';
  if (isRealBrand(next.brandKey) && next.brandKey !== record.brandKey) next.brandRulesAccepted = false;
  /* The camera has to suit the game type, and the controls the camera and the game type (a side-scroller cannot
   * have click to move; a tycoon is not an auto-runner). */
  const key = next.gameTypeKey;
  if (next.camera && !camerasFor(lib, key).includes(next.camera)) {
    refused.push(`camera=${JSON.stringify(next.camera)} (does not suit game type ${key})`);
    next.camera = record.camera && camerasFor(lib, key).includes(record.camera) ? record.camera : null;
  }
  if (next.controls && !controlsFor(next.camera, lib, key).includes(next.controls)) {
    refused.push(`controls=${JSON.stringify(next.controls)} (does not fit camera ${next.camera} or game type ${key})`);
    next.controls = record.controls && controlsFor(next.camera, lib, key).includes(record.controls) ? record.controls : null;
  }
  /* How it is won has to suit the game type and the players (one player has no one to beat). */
  if (next.win && key && !winsFor(lib, key, next).includes(next.win)) {
    refused.push(`win=${JSON.stringify(next.win)} (does not suit game type ${key} and these players)`);
    next.win = record.win && winsFor(lib, key, next).includes(record.win) ? record.win : null;
  }
  if (lib.looks) {
    /* A brand sets its own art style, colours and characters. */
    if (isRealBrand(next.brandKey)) {
      for (const f of ['artFamily', 'artStyle', 'palette', 'characters']) {
        if (next[f] && next[f] !== record[f]) refused.push(`${f}=${JSON.stringify(next[f])} (the brand sets it)`);
        next[f] = null;
      }
    }
    /* A style the camera cannot show (a flat drawn style in first person) is refused. */
    if (next.artStyle && !familiesFor(lib, next.camera).flatMap((f) => stylesIn(lib, f, next.camera)).includes(next.artStyle)) {
      refused.push(`artStyle=${JSON.stringify(next.artStyle)} (does not suit camera ${next.camera})`);
      next.artStyle = record.artStyle || null;
    }
    if (next.artStyle) next.artFamily = familyOfStyle(lib, next.artStyle);
    if (next.hudContents) next.hudContents = hudString(hudList(next.hudContents));
  }

  if (Array.isArray(set.answers)) {
    const questions = typeQuestions(dataset, next);
    for (const answer of set.answers) {
      const q = answer && questions.find((x) => x.id === answer.qId);
      if (q && q.options.some((o) => o.value === answer.optionValue)) {
        next.answers = next.answers.filter((a) => a.qId !== q.id).concat({ qId: q.id, optionValue: answer.optionValue });
      } else {
        refused.push(`answer ${JSON.stringify(answer)}`);
      }
    }
  }
  return { record: next, refused };
}

/** Clean the rest of the model's reply: text only, within limits. */
export function cleanReply(parsed) {
  /* The page shows replies as plain text, so markdown emphasis the model adds anyway would show as
   * literal asterisks: it is taken off here, and the skill asks for plain text too. */
  const reply = typeof parsed.reply === 'string'
    ? parsed.reply.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/(^|\s)\*([^*\s][^*]*)\*(?=\s|[.,!?]|$)/g, '$1$2').replace(/__([^_]+)__/g, '$1').trim().slice(0, LIMITS.replyChars)
    : '';
  const quickReplies = Array.isArray(parsed.quickReplies)
    ? parsed.quickReplies.filter((q) => typeof q === 'string' && q.trim()).map((q) => q.trim().slice(0, LIMITS.quickReplyChars)).slice(0, LIMITS.quickReplies)
    : [];
  return { reply, quickReplies, offTopic: parsed.offTopic === true };
}

/** The model's text as JSON, tolerating a fenced block or prose around the object. */
export function parseModelJson(text) {
  const raw = String(text || '').trim();
  const candidates = [raw, (raw.match(/```(?:json)?\s*([\s\S]*?)```/) || [])[1], raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)];
  for (const c of candidates) {
    if (!c) continue;
    try {
      const value = JSON.parse(c);
      if (value && typeof value === 'object') return value;
    } catch {
      /* try the next shape */
    }
  }
  return null;
}

/* ------------------------------------------------------------------------------------------------ */
/* One turn                                                                                         */
/* ------------------------------------------------------------------------------------------------ */

/** Check the request body; returns { messages, record } or { error }. */
export function readChatRequest(body) {
  if (!body || typeof body !== 'object') return { error: 'The request must be a JSON object.' };
  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (messages.length > LIMITS.messages) return { error: 'This conversation is too long. Start again to keep going.' };
  const clean = [];
  for (const m of messages) {
    if (!m || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string') return { error: 'A message in the conversation is not valid.' };
    clean.push({ role: m.role, content: m.content.slice(0, LIMITS.messageChars) });
  }
  if (!clean.length || clean[clean.length - 1].role !== 'user') return { error: 'The last message must be from you.' };
  const record = { ...emptyRecord(), ...(body.record && typeof body.record === 'object' ? body.record : {}) };
  return { messages: clean, record };
}

/**
 * Run one turn of the conversation. `fetchImpl` is injectable for tests. Returns the response body and
 * its status.
 */
export async function chatTurn(context, { messages, record }, { apiKey, model = DEFAULT_CHAT_MODEL, fetchImpl = fetch, devMode = false } = {}) {
  /* Start from a record the server has checked itself: a page cannot smuggle in a value the model
   * would then treat as settled. */
  const checked = applyModelSet(context, emptyRecord(), {
    ...Object.fromEntries(['gameTypeKey', 'brandKey', 'setting', 'tone', 'players', 'playerCount', 'world', 'session', 'camera', 'controls', 'win', ...LOOK_FIELDS, 'experienceLevel'].filter((k) => record[k]).map((k) => [k, record[k]])),
    answers: record.answers
  }, { devMode }).record;
  checked.confirmed = { ...checked.confirmed, ...(record.confirmed || {}) };
  checked.brandRulesAccepted = Boolean(record.brandRulesAccepted);
  checked.source = 'chat';

  const system = buildSystemPrompt(context, checked, { devMode });

  /* One call to the model. The model thinks before it answers, and that thinking counts against
   * max_tokens: a tight limit let a long think use the whole allowance and cut the JSON off half-way,
   * which read as "I lost my train of thought". So the limit has room, the reasoning is asked to stay
   * short (cheaper and quicker too), and a reply that still cannot be read is asked for once more. */
  const ask = () => fetchImpl(OPENROUTER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`, 'X-Title': 'Forge design chat' },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      max_tokens: 1500,
      reasoning: { effort: 'low' },
      response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: system }, ...messages]
    })
  });

  let parsed = null;
  for (let attempt = 0; attempt < 2 && !parsed; attempt += 1) {
    let res;
    try {
      res = await ask();
    } catch {
      return { status: 502, body: { error: 'Forge could not reach the AI service. Try again in a moment.' } };
    }
    if (!res.ok) {
      const status = res.status === 429 ? 429 : 502;
      return { status, body: { error: status === 429 ? 'The AI service is busy. Give it a few seconds and try again.' : 'The AI service had a problem answering. Try again in a moment.' } };
    }
    let data;
    try {
      data = await res.json();
    } catch {
      return { status: 502, body: { error: 'The AI service sent back something Forge could not read.' } };
    }
    parsed = parseModelJson(data?.choices?.[0]?.message?.content);
  }
  if (!parsed) {
    return { status: 200, body: { reply: 'Sorry, I lost my train of thought there. Could you say that again?', record: checked, quickReplies: [], ready: chatMissing(checked, context.dataset).length === 0, offTopic: false } };
  }
  const { record: next } = applyModelSet(context, checked, parsed.set, { devMode });
  const { reply, quickReplies, offTopic } = cleanReply(parsed);
  return {
    status: 200,
    body: {
      reply: reply || 'Sorry, could you say that again?',
      record: next,
      quickReplies,
      ready: chatMissing(next, context.dataset).length === 0,
      offTopic
    }
  };
}

/* ------------------------------------------------------------------------------------------------ */
/* HTTP                                                                                             */
/* ------------------------------------------------------------------------------------------------ */

/** A small in-memory limiter: per address, so one visitor cannot spend the shared key. */
export function createRateLimiter({ perMinute = 20, perDay = 400, now = () => Date.now() } = {}) {
  const hits = new Map();
  return (address) => {
    const t = now();
    const list = (hits.get(address) || []).filter((x) => t - x < 86_400_000);
    const lastMinute = list.filter((x) => t - x < 60_000).length;
    if (lastMinute >= perMinute || list.length >= perDay) {
      hits.set(address, list);
      return false;
    }
    list.push(t);
    hits.set(address, list);
    return true;
  };
}

/** Build the request handler server.js mounts at CHAT_PATH. */
export function createDesignChatHandler({ env = process.env, fetchImpl = fetch, contextPromise = loadChatContext(), limiter = createRateLimiter(), keyFor = resolveApiKey } = {}) {
  const send = (res, status, body) => {
    const text = JSON.stringify(body);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(text), 'Cache-Control': 'no-store' });
    res.end(text);
  };
  return async (req, res) => {
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
    const apiKey = keyFor(env);
    if (!apiKey) return send(res, 503, { error: 'The AI chat is not switched on for this copy of Forge yet: the server has no OpenRouter key.' });
    const address = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
    if (!limiter(address)) return send(res, 429, { error: 'That is a lot of messages in a short time. Wait a minute and carry on.' });

    let raw = '';
    let tooBig = false;
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > LIMITS.bodyBytes) { tooBig = true; break; }
    }
    if (tooBig) return send(res, 413, { error: 'That message is too long.' });
    let body;
    try {
      body = JSON.parse(raw || '{}');
    } catch {
      return send(res, 400, { error: 'The request was not valid JSON.' });
    }
    const request = readChatRequest(body);
    if (request.error) return send(res, 400, { error: request.error });
    try {
      const context = await contextPromise;
      const devMode = new URL(req.url, 'http://x').searchParams.get('dev') === '1';
      const out = await chatTurn(context, request, { apiKey, model: env.OPENROUTER_MODEL || DEFAULT_CHAT_MODEL, fetchImpl, devMode });
      return send(res, out.status, out.body);
    } catch (error) {
      console.error('[design-chat]', error && error.message ? error.message : error);
      return send(res, 500, { error: 'Something went wrong in Forge. Try again.' });
    }
  };
}
