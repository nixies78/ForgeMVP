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
 * The model is reached through the work service (GenMedia text, server/genmedia.mjs), with the key in the GENMEDIA_API_KEY
 * environment variable. It is never logged and never sent to the browser. (Until 2026-12-07 this used OpenRouter; the chat
 * now runs on the same service as the business case and the detailed document.)
 *
 * Each turn the model returns the reply, the values it can settle, how sure it is of each (sure / likely / guess), and the
 * field it wants to ask about next. The server checks every value, remembers which ones the creator stated (record.sure), and
 * never lets a guess overwrite something the creator said.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { emptyRecord, offeredIds, missingSteps, typeQuestions, VALUE_LABELS, isRealBrand, controlsFor, camerasFor, winsFor } from '../public/js/design-record.js';
import { LOOK_FIELDS, LOOK_LABELS, lookEntry, lookList, hudList, hudString, familiesFor, stylesIn, familyOfStyle } from '../public/js/design-looks.js';
import { RouteData, looksLikeRoute } from '../public/js/route/apply.js';
import { cleanBusiness, emptyBusiness, fixMoney } from '../public/js/business/engine.js';
import { LIKE } from '../public/js/route/route-examples.js';
import { ratingId } from '../public/js/age-rating.js';
import { callGenMedia, clientAddress, dailyBudget, genmediaConfig } from './genmedia.mjs';
import { SUBJECTS, withoutLiving } from './their-words.mjs';
import { chatGameTypeIds, fieldState, panelModel, changedFields, askOrder, FIELDS, valueText, rawValue } from '../public/js/design-fields.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');

export const CHAT_PATH = '/api/design-chat';
const LIMITS = { bodyBytes: 64 * 1024, messages: 40, messageChars: 2000, replyChars: 1200, quickReplies: 6, quickReplyChars: 60 };

/* ------------------------------------------------------------------------------------------------ */
/* Setup                                                                                            */
/* ------------------------------------------------------------------------------------------------ */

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
/**
 * The game types the chat may set: the reviewed ones plus every type the guide's own route can reach (route-data.js maps each
 * setup onto catalogue types), so the chat and the screens offer the same games. (Until 2026-12-07 the chat knew only the six
 * reviewed types.) Every one must exist in the catalogue.
 */
export function chatGameTypes(context, offered) {
  return chatGameTypeIds(context.dataset, offered);
}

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
  list('Game types (gameTypeKey)', [...chatGameTypes(context, offered)].map((id) => `${id}: ${(lib.gameType[id] || dataset.gameTypes[id]).label} - ${dataset.gameTypes[id].description}`));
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

  for (const field of ['team', 'timeAvailable', 'logicBy', 'assetsBy']) {
    list(`${field}`, Object.entries(VALUE_LABELS[field]).map(([id, label]) => `${id}: ${label}`));
  }
  for (const field of ['ageBand', 'scare', 'violence', 'flashing', 'progress']) {
    list(`${field}${field === 'progress' ? ' (a comma-separated list)' : ''}`, Object.entries(VALUE_LABELS[field]).map(([id, label]) => `${id}: ${label}`));
  }
  if (lib.business) {
    list('Business case (inside "business")', [
      `audience (1 or 2 ids): ${lib.business.audiences.map((a) => `${a.id} = ${a.label}`).join('; ')}`,
      `money (ids): ${lib.business.money.filter((m) => m.id !== 'custom_outfits').map((m) => `${m.id} = ${m.label}`).join('; ')}`,
      'audienceWhy, usp, description (2 to 3 sentences), pitch (one line) and names (up to 4 original names) are plain text; similar is up to 3 real game titles; risks is up to 3 short things to check'
    ]);
  }
  lines.push('### Reference games: when the creator says "like X", map X onto these (a game type id: games like it)');
  lines.push(referenceHints(context, offered).join('\n'), '',
    'Mood and style hints: "for kids" = ageBand pegi7 (ageBand is the target age rating: PEGI 3, 7, 12, 16 or 18), tone playful or cosy, scare cosy, violence cartoon; "spooky" = tone creeping, scare spooky; "gritty" or "realistic" = realistic art style, violence action or realistic; "cartoony" = a cartoon or toy-like art style; "retro" = pixel or low-poly style. Use your own knowledge of the named game for its type, mood, camera, how it is won and how it progresses, then choose the closest allowed ids. Only the allowed ids are accepted.', '');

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
  const status = { sure: [], guess: [], empty: [] };
  for (const f of FIELDS) status[fieldState(record, f.id)].push(f.id);
  lines.push('## What is settled',
    `Stated by the creator (do not change unless they change their mind): ${status.sure.join(', ') || 'nothing yet'}`,
    `Filled by guess (confirm these when it is natural): ${status.guess.join(', ') || 'nothing'}`,
    `Not filled yet, most useful to ask first: ${askOrder(record).filter((id) => fieldState(record, id) === 'empty').slice(0, 8).join(', ') || 'nothing'}`, '');

  lines.push(
    '## How to answer',
    'Reply with one JSON object and nothing else:',
    '{ "reply": "what you say", "set": { every field this message lets you fill or change, e.g. "gameTypeKey": "...", "tone": "...", "ageBand": "pegi7", "desc": "their idea in a sentence or two", "name": "...", "business": { "usp": "...", "audience": ["..."] }, "answers": [{ "qId": "...", "optionValue": "..." }] }, "confidence": { "tone": "likely", "gameTypeKey": "sure" }, "next": "the field id you are asking about next, or null", "quickReplies": ["short", "answers"], "offTopic": false }',
    'Fill EVERY field you can reasonably infer from what they said, including from a game they name, not only the one you asked about. "confidence" has one entry per field in set: "sure" = they said it in so many words; "likely" = it follows from a reference game or a strong hint; "guess" = you chose it to fill a gap. Anything not "sure" is shown to them as a guess.',
    'THE PAGE ASKS THE REST ITSELF. Once the game type, the setting (or brand) and the tone are known, the page reads your decisions back and asks, one question at a time, who it is for, its name, its description, the look (art style and colours, with pictures), who is making it and their experience. Why the game is being made (purpose), how long there is (timeline) and how deep the design goes (depth) were asked before you, so never set or change those, and keep your questions as few as the depth needs: a sketch wants only the essentials. So NEVER ask about those, and never about art style or colours in words. Set a best guess for them where you can (marked guess), but do not set name or business. Also presume, marked guess, what the design needs: players, playerCount, world, session, camera, controls, win, progress, ageBand, scare, violence, flashing, hudContents, minimap, menus, timeAvailable, logicBy, assetsBy.',
    'If a game type is set, ANSWER its own questions too ("answers"), from the description and the game it resembles, marked likely or guess; ask about them only if you cannot tell.',
    'Ask only about what really shapes the game and is still unknown: what it is, where it is set, how it should feel, how many play. ONE short question, in "next". When those are all known, ask NOTHING: say in one short sentence that you have the main decisions, and leave "next" null. Leave "set" empty ({}) when nothing new is settled. To clear a value, set it to null.',
    'Keep "reply" to two short sentences at most: what you decided, in plain words about THEIR game (never "record", "field" or ids), then the one question if there is one. Never a long summary.',
    'quickReplies are short answers in plain words (the labels, for example "Medieval fantasy"), never ids with dashes or underscores.',
    SUBJECTS,
    'Never state Epic rules, payouts or policy as fact unless it is written above; say you are not sure and that the creator should check Epic\'s current rules.'
  );

  return `${skills.join('\n\n')}\n\n${lines.join('\n')}`;
}

/**
 * "Like Zelda": the games the route's own cards name, mapped to the catalogue type each card builds (route-data.js and
 * route-examples.js, ported from the labs). The model adds its own knowledge of the game on top.
 */
export function referenceHints(context, offered) {
  const rows = [];
  for (const list of Object.values(RouteData.TYPES)) {
    for (const t of list) {
      const id = (t.maps || []).find((m) => context.dataset.gameTypes[m]);
      const like = LIKE[`type.${t.id}`];
      if (id && like) rows.push(`- ${id} (${t.label}): ${like}`);
    }
  }
  return rows;
}

/** The record fields the model needs to see (no source, no confirmation flags). */
function publicRecord(record) {
  const out = {};
  for (const key of ['gameTypeKey', 'brandKey', 'setting', 'tone', 'answers', 'players', 'playerCount', 'world', 'session', 'camera', 'controls', 'win', ...LOOK_FIELDS, 'experienceLevel', 'purpose', 'timeline', 'depth', 'team', 'timeAvailable', 'logicBy', 'assetsBy', 'ageBand', 'scare', 'violence', 'flashing', 'progress', 'desc', 'name']) out[key] = record[key] ?? null;
  /* The guide's first box: how it plays, never where it is set or how it looks. */
  if (record.playsLike) out.playsLikeForHowItPlaysOnly = record.playsLike;
  if (record.worldText) out.worldInTheirWords = record.worldText;
  if (record.playText) out.thePlayerIs = record.playText;
  if (record.castText) out.otherCharacters = record.castText;
  if (record.business) out.business = Object.fromEntries(['audience', 'usp', 'description', 'pitch', 'similar', 'money', 'risks', 'names'].filter((k) => record.business[k] && record.business[k].length).map((k) => [k, record.business[k]]));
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
    gameTypeKey: (v) => chatGameTypes(context, offered).has(v),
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
    experienceLevel: (v) => vocab.experienceLevel.includes(v),
    /* The fields the business case and the content limits add (2026-12-07). Free text is only trimmed and capped. */
    ageBand: (v) => Boolean(ratingId(v)),
    scare: (v) => Object.hasOwn(VALUE_LABELS.scare, v),
    violence: (v) => Object.hasOwn(VALUE_LABELS.violence, v),
    flashing: (v) => Object.hasOwn(VALUE_LABELS.flashing, v),
    progress: (v) => v.split(',').map((x) => x.trim()).filter(Boolean).every((id) => Object.hasOwn(VALUE_LABELS.progress, id)),
    /* The project scope (project-scope.js): asked by the page first, kept as the page sent it. */
    purpose: (v) => Object.hasOwn(VALUE_LABELS.purpose, v),
    timeline: (v) => Object.hasOwn(VALUE_LABELS.timeline, v),
    depth: (v) => Object.hasOwn(VALUE_LABELS.depth, v),
    team: (v) => Object.hasOwn(VALUE_LABELS.team, v),
    timeAvailable: (v) => Object.hasOwn(VALUE_LABELS.timeAvailable, v),
    logicBy: (v) => Object.hasOwn(VALUE_LABELS.logicBy, v),
    assetsBy: (v) => Object.hasOwn(VALUE_LABELS.assetsBy, v),
    desc: (v) => v.trim().length > 0,
    playsLike: (v) => v.trim().length > 0,
    name: (v) => v.trim().length > 0
  };
  const TEXT_LIMITS = { desc: 1200, playsLike: 600, name: 60 };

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
      if (field === 'ageBand') next[field] = ratingId(value);
      else if (field === 'progress') next[field] = [...new Set(value.split(',').map((x) => x.trim()).filter(Boolean))].join(',');
      else next[field] = TEXT_LIMITS[field] ? value.replace(/\s+/g, ' ').trim().slice(0, TEXT_LIMITS[field]) : value;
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

  /* The business case cards: a partial object, each card checked, and a card the creator wrote or edited is never replaced. */
  if (set.business && typeof set.business === 'object' && !Array.isArray(set.business) && lib.business) {
    const incoming = cleanBusiness({ ...set.business, src: {}, accepted: {} }, lib);
    const base = cleanBusiness(next.business, lib) || emptyBusiness();
    const touched = (fields) => fields.some((f) => f in set.business);
    const take = (card, fields) => {
      if (!touched(fields) || base.src[card] === 'you') return;
      for (const f of fields) if (f in set.business) base[f] = incoming[f];
      base.src[card] = 'ai';
    };
    take('audience', ['audience', 'audienceWhy']);
    take('usp', ['usp']);
    take('pitch', ['description', 'pitch']);
    take('similar', ['similar']);
    take('money', ['money', 'moneyNote']);
    take('risks', ['risks']);
    if ('names' in set.business) base.names = incoming.names;
    base.money = fixMoney(base.money, lib, next.outfit === 'custom-everyone');
    next.business = base;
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

/**
 * A record from the page, checked field by field against Forge's own data, so nothing the page sends can put an unknown value
 * in front of a model or into a document. Used by every AI route.
 */
export function sanitizeRecord(context, record, { devMode = false } = {}) {
  const keys = ['gameTypeKey', 'brandKey', 'setting', 'tone', 'players', 'playerCount', 'world', 'session', 'camera', 'controls', 'win', ...LOOK_FIELDS, 'experienceLevel', 'purpose', 'timeline', 'depth', 'team', 'timeAvailable', 'logicBy', 'assetsBy', 'ageBand', 'scare', 'violence', 'flashing', 'progress', 'desc', 'playsLike', 'name'];
  const source = record && typeof record === 'object' ? record : {};
  const checked = applyModelSet(context, emptyRecord(), {
    ...Object.fromEntries(keys.filter((k) => source[k]).map((k) => [k, source[k]])),
    answers: source.answers,
    ...(source.business ? { business: source.business } : {})
  }, { devMode }).record;
  const extra = new Set(Object.keys(emptyRecord().confirmed));
  checked.confirmed = { ...checked.confirmed, ...Object.fromEntries(Object.entries(source.confirmed || {}).filter(([k, v]) => extra.has(k) && v === true)) };
  checked.sure = Object.fromEntries(Object.entries(source.sure || {}).filter(([k, v]) => v === true && /^[A-Za-z]{2,24}$/.test(k)));
  checked.brandRulesAccepted = Boolean(source.brandRulesAccepted);
  if (looksLikeRoute(source.route)) checked.route = source.route;
  /* What they wrote about the world and the people, for the drafts of the document (2026-12-29: until then it never reached them). */
  for (const [k, max] of [['worldText', 600], ['playText', 400], ['castText', 300], ['lookText', 400], ['heroText', 400]]) if (typeof source[k] === 'string' && source[k].trim() && !checked[k]) checked[k] = source[k].replace(/[<>]/g, ' ').trim().slice(0, max);
  /* Business cards that were already accepted or edited keep their source and flags. */
  if (checked.business && source.business) {
    const b = cleanBusiness(source.business, context.lib);
    if (b) { checked.business.src = { ...checked.business.src, ...b.src }; checked.business.accepted = b.accepted; checked.business.done = b.done; }
  }
  return checked;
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

const SURE_KEYS = (field) => (field === 'setting' || field === 'brandKey' ? ['setting', 'brandKey'] : [field]);

/** The transcript as one prompt: the system text, then who said what, then the cue. */
function transcript(system, messages) {
  const talk = messages.map((m) => `${m.role === 'user' ? 'Creator' : 'Forge'}: ${m.content}`).join('\n');
  return `${system}\n\n## The conversation so far\n${talk}\n\nForge, reply now with the JSON object only.`;
}

/**
 * Run one turn of the conversation. `fetchImpl` is injectable for tests. Returns the response body and its status.
 * The model reaches the work service through GenMedia (GENMEDIA_API_KEY).
 */
export async function chatTurn(context, { messages, record }, { env = process.env, fetchImpl = fetch, devMode = false, pollMs = 700 } = {}) {
  /* Start from a record the server has checked itself: a page cannot smuggle in a value the model would then treat as settled. */
  const checked = sanitizeRecord(context, record, { devMode });
  checked.source = 'chat';
  const lib = context.lib;
  const view = { lib, dataset: context.dataset };
  const system = buildSystemPrompt(context, checked, { devMode });
  /* The fast model by default: the chat has to answer in a few seconds (the bigger model took 25 s or more), and the server checks every value anyway. FORGE_AI_CHAT_MODEL picks another. */
  const cfg = genmediaConfig({ ...env, FORGE_AI_MODEL: env.FORGE_AI_CHAT_MODEL || env.FORGE_AI_MODEL }, 'fast');
  const prompt = transcript(system, messages);

  /* One call; a reply that cannot be read is asked for once more. */
  let parsed = null;
  for (let attempt = 0; attempt < 2 && !parsed; attempt += 1) {
    let text;
    try {
      text = await callGenMedia({ model: cfg.model, prompt: withoutLiving(prompt), env, fetchImpl, pollMs, maxTokens: 6000, temperature: 0.4, timeoutMs: 60000, application: 'ForgeMVP design chat' });
    } catch (error) {
      const m = String((error && error.message) || '');
      if (/401|403/.test(m)) return { status: 502, body: { error: 'Forge could not sign in to the AI service. The key may have expired, or you may need the company network or VPN.' } };
      return { status: 502, body: { error: 'Forge could not reach the AI service. Try again in a moment.' } };
    }
    parsed = parseModelJson(text);
  }
  const progressOf = (rec) => { const m = panelModel(rec, view); return { enough: m.enough, coreFilled: m.coreFilled, coreTotal: m.coreTotal, filled: m.filled, total: m.total, missingCore: m.missingCore }; };
  if (!parsed) {
    return { status: 200, body: { reply: 'Sorry, I lost my train of thought there. Could you say that again?', record: checked, quickReplies: [], ready: panelModel(checked, view).enough, offTopic: false, changed: [], next: null, progress: progressOf(checked) } };
  }

  /* What the creator has already stated stays put unless the model says they changed their mind ("sure"). */
  const confidence = parsed.confidence && typeof parsed.confidence === 'object' ? parsed.confidence : {};
  const rawSet = parsed.set && typeof parsed.set === 'object' && !Array.isArray(parsed.set) ? { ...parsed.set } : {};
  const level = (f) => (['sure', 'likely', 'guess'].includes(confidence[f]) ? confidence[f] : 'guess');
  const isSure = (f) => SURE_KEYS(f).some((k) => (checked.sure || {})[k] === true || (checked.confirmed || {})[k] === true);
  for (const f of Object.keys(rawSet)) {
    if (f === 'answers' || f === 'business') continue;
    if (isSure(f) && level(f) !== 'sure' && rawSet[f] !== null) delete rawSet[f];
  }
  const { record: next } = applyModelSet(context, checked, rawSet, { devMode });
  next.sure = { ...(checked.sure || {}) };
  if (Array.isArray(rawSet.answers) && next.answers.length && level('answers') === 'sure') next.sure.answers = true;
  for (const f of Object.keys(rawSet)) {
    if (f === 'answers' || f === 'business') continue;
    const changed = JSON.stringify(next[f] ?? null) !== JSON.stringify(checked[f] ?? null);
    if (!changed && !isSure(f)) continue;
    for (const k of SURE_KEYS(f)) {
      if (level(f) === 'sure' && next[f]) next.sure[k] = true;
      else if (changed) delete next.sure[k];
    }
    if (f === 'setting' && next.setting && level(f) === 'sure') next.sure.brandKey = true;
    if (f === 'brandKey' && isRealBrand(next.brandKey)) delete next.sure.setting;
  }
  /* A changed game type clears the answers to its questions. */
  if (next.gameTypeKey !== checked.gameTypeKey) delete next.sure.answers;
  const { reply, quickReplies, offTopic } = cleanReply(parsed);
  const nextField = typeof parsed.next === 'string' && FIELDS.some((f) => f.id === parsed.next) ? parsed.next : null;
  return {
    status: 200,
    body: {
      reply: reply || 'Sorry, could you say that again?',
      record: next,
      quickReplies,
      ready: panelModel(next, view).enough,
      offTopic,
      changed: changedFields(checked, next),
      next: nextField,
      progress: progressOf(next),
      model: cfg.model
    }
  };
}

/* ------------------------------------------------------------------------------------------------ */
/* HTTP                                                                                             */
/* ------------------------------------------------------------------------------------------------ */

/** A small in-memory limiter: per address, so one visitor cannot spend the shared key. */
export function createRateLimiter({ perMinute = 20, perDay = 400, now = () => Date.now(), daily = dailyBudget } = {}) {
  const hits = new Map();
  return (address) => {
    const t = now();
    const list = (hits.get(address) || []).filter((x) => t - x < 86_400_000);
    const lastMinute = list.filter((x) => t - x < 60_000).length;
    if (lastMinute >= perMinute || list.length >= perDay || !daily()) {
      hits.set(address, list);
      return false;
    }
    list.push(t);
    hits.set(address, list);
    return true;
  };
}

/** Build the request handler server.js mounts at CHAT_PATH. */
export function createDesignChatHandler({ env = process.env, fetchImpl = fetch, contextPromise = loadChatContext(), limiter = createRateLimiter(), pollMs = 700 } = {}) {
  const send = (res, status, body) => {
    const text = JSON.stringify(body);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(text), 'Cache-Control': 'no-store' });
    res.end(text);
  };
  return async (req, res) => {
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
    const aiCfg = genmediaConfig(env, 'fast');
    if (!aiCfg.ready) return send(res, 503, { error: `The AI chat is not switched on for this copy of Forge yet: the server has no ${aiCfg.provider === 'genmedia' ? 'GenMedia' : 'OpenRouter'} key.` });
    const address = clientAddress(req);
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
      const out = await chatTurn(context, request, { env, fetchImpl, devMode, pollMs });
      return send(res, out.status, out.body);
    } catch (error) {
      console.error('[design-chat]', error && error.message ? error.message : error);
      return send(res, 500, { error: 'Something went wrong in Forge. Try again.' });
    }
  };
}
