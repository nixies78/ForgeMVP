/**
 * design-chat.js - the AI design chat page (design-chat.html).
 *
 * A real conversation with an AI whose only job is to fill Forge's design record - the same record the
 * questions tool and the randomiser fill (js/design-record.js, support/gdd-design-record.md section 3).
 * The server does the talking (POST api/design-chat, DeepSeek via OpenRouter) and validates the record it
 * sends back; this page shows the conversation, shows the record as "Your design", and hands the record to
 * the guide when it is complete.
 *
 * The contract with the server:
 *   request   { messages: [{ role: 'user'|'assistant', content }], record }   (oldest first, at most 40)
 *   200       { reply, record, quickReplies: [string], ready, offTopic }
 *   4xx/5xx   { error }   (503: the server has no AI key configured)
 *
 * The top half of this file is pure - no DOM, no fetch - so node runs it in tests/design-chat-page.test.mjs:
 * the rail model, the open-questions list, the hand-over record and link, and reading the server's answer.
 * The bottom half is the page, and only runs in a browser that has the page's markup.
 *
 * Everything the AI says is untrusted text: it goes into the page through textContent, never as markup.
 */

import {
  emptyRecord,
  FIELD_LABELS,
  SHAPE_FIELDS,
  valueLabel,
  isRealBrand,
  missingSteps,
  typeQuestions,
  offeredIds,
  recordToQuery
} from './design-record.js';
import { cleanArtText, cleanLookBrief } from './look-brief.js';
import { tidyRefs } from './look-direction.js';
import { settingName } from './gdd-library.js';
import { LOOK_FIELDS, familiesFor, stylesIn } from './design-looks.js';
import { panelModel, optionsFor, editValue, applyEdit } from './design-fields.js';
import { next as directorNext, choose as directorChoose, presume, summary as directorSummary, typeFromText, typeChoices, settingChoices, toneChoices, playerChoices, LOOK_PICTURE_DIR, STAGES, stageAfter, startStage, isYes, matchChoice, descriptionIdea, purposeChoices } from './design-chat-director.js';
import { applyScope, purposeFromText, purposeOf, depthOf, depthFor } from './project-scope.js';
import { completeRecord } from './guide/quick-fill.js';
import { rulesFill } from './business/engine.js';
import { lookEntry } from './design-looks.js';
import { ratingId } from './age-rating.js';
import { rolesOfEntry } from './style/palette-logic.js';

/* ================================================================================================ */
/* The pure part                                                                                     */
/* ================================================================================================ */

export const API_URL = 'api/design-chat';
export const MAX_MESSAGES = 40;
export const MAX_QUICK_REPLIES = 6;
export const STORAGE_KEY = 'forge.designChat.v1';

/** The record fields the chat fills, in the order the rail shows them. `setting` stands for the brand too. */
export const RAIL_FIELDS = ['gameTypeKey', 'setting', 'tone', 'players', 'playerCount', 'world', 'session', 'experienceLevel'];

/** How each missing field reads in "Open questions". Shape fields use their FIELD_LABELS. */
const OPEN_TEXT = {
  gameTypeKey: 'What kind of game it is',
  brandKey: 'Whether it uses a brand, or is your own original world',
  setting: 'Where it is set',
  tone: 'How it should feel (the tone)',
  experienceLevel: 'Your UEFN experience'
};

const isPlainObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/**
 * A record in exactly the shape emptyRecord() has, whatever came in: known fields only, answers as
 * { qId, optionValue } pairs, and both confirmation flags present. Used on the server's record and on
 * whatever sessionStorage held, so neither can leave the page holding a half-shaped record.
 */
export function normaliseRecord(raw) {
  const record = emptyRecord();
  if (!isPlainObject(raw)) return record;
  for (const key of Object.keys(record)) {
    if (key === 'answers' || key === 'confirmed') continue;
    const value = raw[key];
    if (value === undefined) continue;
    if (key === 'brandRulesAccepted') record[key] = value === true;
    else if (['name', 'settingText', 'themes', 'starterSwaps', 'desc', 'playsLike', 'worldText', 'playText', 'castText', 'feelText', 'signature', 'lookText', 'keep', 'never'].includes(key)) record[key] = typeof value === 'string' ? value : '';
    else if (key === 'refs') record[key] = tidyRefs(value);
    else if (key === 'fromDesc' || key === 'lookHints') record[key] = isPlainObject(value) ? Object.fromEntries(Object.entries(value).filter(([, v]) => typeof v === 'string')) : {};
    else if (key === 'lookBrief') record[key] = cleanLookBrief(value);
    else if (key === 'artText') record[key] = cleanArtText(value);
    else if (key === 'sure') record[key] = isPlainObject(value) ? Object.fromEntries(Object.entries(value).filter(([, v]) => v === true)) : {};
    else if (key === 'business') record[key] = isPlainObject(value) ? value : null;
    else if (key === 'route') record[key] = isPlainObject(value) ? value : null;
    else if (key === 'source') record[key] = ['guided', 'randomiser', 'chat'].includes(value) ? value : record.source;
    else record[key] = typeof value === 'string' || typeof value === 'number' ? String(value) || null : null;
  }
  if (Array.isArray(raw.answers)) {
    record.answers = raw.answers
      .filter((a) => isPlainObject(a) && typeof a.qId === 'string' && typeof a.optionValue === 'string')
      .map((a) => ({ qId: a.qId, optionValue: a.optionValue }));
  }
  if (isPlainObject(raw.confirmed)) {
    for (const key of Object.keys(record.confirmed)) record.confirmed[key] = raw.confirmed[key] === true;
  }
  return record;
}

/* ---------- labels ---------- */

const entryLabel = (lib, kind, id) => (id && lib && lib[kind] && lib[kind][id] && lib[kind][id].label) || '';

export function gameTypeLabel(record, { lib, dataset } = {}) {
  const key = record.gameTypeKey;
  if (!key) return '';
  return entryLabel(lib, 'gameType', key) || (dataset && dataset.gameTypes[key] && dataset.gameTypes[key].label) || key;
}

export function brandLabel(brandKey, { lib, dataset } = {}) {
  if (!brandKey) return '';
  const fromCatalogue = dataset && (dataset.brandsById ? dataset.brandsById.get(brandKey) : (dataset.brands || []).find((b) => b.id === brandKey));
  return entryLabel(lib, 'brand', brandKey) || (fromCatalogue && fromCatalogue.label) || brandKey;
}

/** The value one rail slot shows, or '' when the field is not set. */
function slotValue(field, record, ctx) {
  const value = record[field];
  if (field === 'gameTypeKey') return gameTypeLabel(record, ctx);
  if (!value) return '';
  if (field === 'tone') return entryLabel(ctx.lib, 'tone', value) || value;
  return valueLabel(field, value);
}

/* ---------- what is still open ---------- */

/**
 * What the chat still has to collect, in words, in the order the guided flow would ask. Derived from
 * missingSteps(), with three differences, because the chat hands over to the guide rather than finishing
 * the record itself:
 *   - the shape confirmation flag is ignored; only shape values that are actually missing are listed;
 *   - the brand rules are ignored (the guide shows them before sign-off);
 *   - a tone counts as decided once it is set - the hand-over marks it confirmed.
 * The game name is not in missingSteps at all; the guide's sign-off page asks for it.
 */
export function openQuestions(record, dataset) {
  if (!dataset) return [];
  const r = normaliseRecord(record);
  const out = [];
  for (const step of missingSteps(r, dataset)) {
    if (step.field === 'shape') {
      for (const f of SHAPE_FIELDS) if (!r[f]) out.push({ field: f, text: FIELD_LABELS[f] });
      continue;
    }
    if (step.field === 'brandRulesAccepted') continue;
    /* Camera and controls are the guide's to ask (or guess) after the hand-over; the chat may set them, never must. */
    if (step.field === 'camera' || step.field === 'controls') continue;
    /* How it is won and how it looks are the guide's too (Part 1 and Part 2); the chat may set them, never must. */
    if (step.field === 'win' || LOOK_FIELDS.includes(step.field)) continue;
    if (step.field === 'tone' && r.tone) continue;
    if (step.field === 'answers') {
      const q = typeQuestions(dataset, r).find((x) => x.id === step.qId);
      out.push({ field: 'answers', qId: step.qId, text: (q && q.prompt) || step.qId });
      continue;
    }
    out.push({ field: step.field, text: OPEN_TEXT[step.field] || FIELD_LABELS[step.field] || step.field });
  }
  return out;
}

/** True when the chat has collected everything it must (nothing open apart from what the guide handles). */
export function chatComplete(record, dataset) {
  return Boolean(dataset) && openQuestions(record, dataset).length === 0;
}

/** How many of the chosen game type's catalogue questions are answered, or null before a type is chosen. */
export function questionProgress(record, dataset) {
  if (!dataset || !record.gameTypeKey || !dataset.gameTypes[record.gameTypeKey]) return null;
  const questions = typeQuestions(dataset, record);
  const answers = Array.isArray(record.answers) ? record.answers : [];
  const answered = questions.filter((q) => answers.some((a) => a.qId === q.id)).length;
  return { answered, total: questions.length };
}

/**
 * Everything "Your design" shows, from the record alone.
 *
 *   slots      [{ field, label, value, empty }]  one per RAIL_FIELDS entry; `setting` is shown as the Brand
 *                                                when a real brand is chosen
 *   questions  { answered, total } | null        the game type's catalogue questions
 *   open       [{ field, qId?, text }]           openQuestions()
 *   ready      boolean                           the server said so, or nothing is open
 *   state      'Draft' | 'Ready'
 */
export function railModel(record, { lib = null, dataset = null, serverReady = false } = {}) {
  const r = normaliseRecord(record);
  const ctx = { lib, dataset };
  const slots = RAIL_FIELDS.map((field) => {
    let label = FIELD_LABELS[field];
    let value = slotValue(field, r, ctx);
    if (field === 'setting' && isRealBrand(r.brandKey)) {
      label = FIELD_LABELS.brandKey;
      value = brandLabel(r.brandKey, ctx);
    } else if (field === 'setting' && r.setting) {
      value = settingName(lib, r) || r.setting;
    }
    return { field, label, value: value || 'Not set', empty: !value };
  });
  const open = openQuestions(r, dataset);
  const ready = Boolean(dataset) && (serverReady === true || open.length === 0);
  return { slots, questions: questionProgress(r, dataset), open, ready, state: ready ? 'Ready' : 'Draft' };
}

/* ---------- handing over to the guide ---------- */

/**
 * The record as the guide receives it: marked as the chat's, the tone confirmed when one was chosen, and
 * the shape confirmed when all four shape values were set in conversation. This page never fills shape
 * values from defaults, so a value that is present was set in the conversation; a missing one leaves the
 * shape unconfirmed and the guide's confirm screen shows it.
 */
export function handoverRecord(record) {
  const r = normaliseRecord(record);
  r.source = 'chat';
  if (r.tone) r.confirmed.tone = true;
  if (SHAPE_FIELDS.every((f) => r[f])) r.confirmed.shape = true;
  if (r.camera) r.confirmed.camera = true;
  if (r.camera && r.controls) r.confirmed.controls = true;
  /* Whatever the conversation settled about how it is won or how it looks is the creator's. */
  if (r.win) r.confirmed.win = true;
  if ((r.sure || {}).team) r.confirmed.team = true;
  for (const f of LOOK_FIELDS) if (r[f]) r.confirmed[f] = true;
  return r;
}

/** The link the build key follows: the guide, with the record in the query, going to its next step. */
export function handoverHref(record, go = null) {
  const extra = go === 'business' || go === 'detailed' ? `&go=${go}` : '';
  return `index.html?${recordToQuery(handoverRecord(record))}${extra}#/next`;
}

/* ---------- the conversation ---------- */

/**
 * The opening message, which is local rather than from the server: what Forge does, the one question,
 * and a chip for each game type the library can build (reviewed only; drafts too with ?dev=1).
 */
export const EXAMPLE_PROMPTS = [
  'Like Zelda, but in a style for kids',
  'A spooky hide-and-seek game in a haunted house',
  'Mario Kart with animals, for me and my friends',
  'A cosy farm I build up on my own'
];

export function greeting() {
  return {
    kind: 'assistant',
    text:
      "Hi! I'm Forge's design assistant. I'll help you plan a game for a Fortnite island, built in UEFN, " +
      'and fill in your game on the right as we talk.\n\nFirst, why are you making this game? It decides how many ' +
      'questions I ask: a game jam gets a few, a full production gets the lot. Pick one, or tell me in your own words.',
    chips: purposeChoices().map((c) => c.label),
    ask: 'purpose'
  };
}

/** After the purpose (2026-12-10): what that means for the questions, then the old opening, describe the game. */
export function describePrompt(record) {
  const p = purposeOf(record.purpose);
  const d = depthOf(depthFor(record));
  const lead = p && d ? `${p.label}: I will plan it as ${d.label.toLowerCase()} (${d.short.toLowerCase()}), and fill in the rest as best guesses you can change.\n\n` : '';
  return {
    kind: 'assistant',
    text: `${lead}Now describe the game in your own words. You can name other games to point at what you mean, like "Zelda, but in a style for kids".`,
    chips: EXAMPLE_PROMPTS.slice()
  };
}

/** The conversation as the server wants it: user and assistant turns only, oldest first, the last 40. */
export function apiMessages(log) {
  return (Array.isArray(log) ? log : [])
    .filter((item) => item && (item.kind === 'user' || item.kind === 'assistant') && typeof item.text === 'string')
    .map((item) => ({ role: item.kind, content: item.text }))
    .slice(-MAX_MESSAGES);
}

/** The notice to show for a failed request. `status` 0 means the request never got an answer. */
export function errorNotice(status, body, { timedOut = false } = {}) {
  if (timedOut) return 'The AI took too long to answer. Your conversation is kept - try again.';
  if (!status) return "Forge couldn't reach its server. Check your connection, then try again.";
  if (status === 503) {
    return "The AI chat isn't switched on for this copy of Forge yet (the server has no AI key set up). " +
      'Your conversation is kept. You can try again later, or use the questions or the randomiser instead.';
  }
  if (status === 404) {
    return "The AI chat isn't available on this server yet. Your conversation is kept. " +
      'You can try again later, or use the questions or the randomiser instead.';
  }
  const said = body && typeof body.error === 'string' ? body.error.trim().slice(0, 300) : '';
  if (status === 429) return said || 'Too many messages at once. Wait a moment, then try again.';
  return said ? `Something went wrong: ${said}` : `Something went wrong on the server (HTTP ${status}). Try again.`;
}

/**
 * Read the server's answer. Returns { ok: true, reply, record, quickReplies, ready, offTopic } for a usable
 * 200, where `record` is null when the server sent none (keep the current one); otherwise { ok: false,
 * notice }. A 200 without a reply is treated as a failure rather than shown as an empty bubble.
 */
export function readResponse(status, body) {
  if (status < 200 || status >= 300) return { ok: false, notice: errorNotice(status, body) };
  if (!isPlainObject(body) || typeof body.reply !== 'string' || !body.reply.trim()) {
    return { ok: false, notice: "The AI's answer couldn't be read. Try again." };
  }
  const quickReplies = Array.isArray(body.quickReplies)
    ? body.quickReplies.filter((q) => typeof q === 'string' && q.trim()).map((q) => q.trim().slice(0, 80)).slice(0, MAX_QUICK_REPLIES)
    : [];
  return {
    ok: true,
    reply: body.reply.trim(),
    record: isPlainObject(body.record) ? normaliseRecord(body.record) : null,
    quickReplies,
    ready: body.ready === true,
    offTopic: body.offTopic === true,
    changed: Array.isArray(body.changed) ? body.changed.filter((x) => typeof x === 'string').slice(0, 40) : [],
    next: typeof body.next === 'string' ? body.next : null,
    progress: isPlainObject(body.progress) ? body.progress : null
  };
}

/** What sessionStorage holds, read back defensively: a damaged or foreign value starts a fresh chat. */
export function readSaved(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isPlainObject(data) || data.v !== 1 || !Array.isArray(data.log)) return null;
  const log = data.log
    .filter((item) => isPlainObject(item) && ['user', 'assistant', 'notice'].includes(item.kind) && typeof item.text === 'string')
    .map((item) => ({
      kind: item.kind,
      text: item.text,
      chips: Array.isArray(item.chips) ? item.chips.filter((c) => typeof c === 'string').slice(0, 12) : [],
      ...(item.kind === 'notice' && item.retry ? { retry: true } : {}),
      ...(item.kind === 'assistant' && isPlainObject(item.picker) && ['art', 'palette'].includes(item.picker.type) && Array.isArray(item.picker.ids)
        ? { picker: { type: item.picker.type, ids: item.picker.ids.filter((x) => typeof x === 'string').slice(0, 6), chosen: typeof item.picker.chosen === 'string' ? item.picker.chosen : null } }
        : {}),
      ...(item.kind === 'assistant' && item.finish === true ? { finish: true } : {}),
      ...(item.kind === 'assistant' && Array.isArray(item.list) ? { list: item.list.filter((c) => typeof c === 'string').slice(0, 12) } : {}),
      ...(item.kind === 'assistant' && typeof item.quote === 'string' ? { quote: item.quote.slice(0, 600) } : {}),
      ...(item.kind === 'assistant' && typeof item.ask === 'string' ? { ask: item.ask.slice(0, 24) } : {})
    }));
  if (!log.length) return null;
  const record = normaliseRecord(data.record);
  const stage = STAGES.includes(data.stage) ? data.stage : startStage(record);
  return { log, record, ready: data.ready === true, stage, family: typeof data.family === 'string' ? data.family : null, script: data.script === true };
}

export const writeSaved = ({ log, record, ready, stage, family, script }) => JSON.stringify({ v: 1, log, record, ready: Boolean(ready), stage: stage || 'core', family: family || null, script: Boolean(script) });

/* ================================================================================================ */
/* The page                                                                                          */
/* ================================================================================================ */

const MARK = 'assets/logo.svg';
const FULL_RAMP = 8;
const OPEN_SHOWN = 4;
const TIMEOUT_MS = 60000;

async function boot() {
  const $ = (id) => document.getElementById(id);
  const msgs = $('msgs');
  const msgsIn = $('msgsIn');
  const form = $('composer');
  const say = $('say');
  const sendKey = $('send');
  const build = $('build');
  const guideOn = $('guideOn');
  const restart = $('restart');
  const status = $('status');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const devMode = new URLSearchParams(window.location.search).get('dev') === '1';

  const store = {
    get() {
      try {
        return window.sessionStorage.getItem(STORAGE_KEY);
      } catch {
        return null;
      }
    },
    set(value) {
      try {
        window.sessionStorage.setItem(STORAGE_KEY, value);
      } catch {
        /* storage is a convenience: a private window simply forgets on reload */
      }
    },
    clear() {
      try {
        window.sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        /* nothing to clear */
      }
    }
  };

  /* ---------- the data the rail and the greeting need ---------- */
  let lib = null;
  let dataset = null;
  let loadProblem = '';
  try {
    const [{ loadLibrary }, { loadData }] = await Promise.all([import('./gdd-library.js'), import('./guide/data.js')]);
    [lib, dataset] = await Promise.all([
      loadLibrary(async (file) => {
        const res = await fetch(`data/library/${file}`, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
        return res.json();
      }),
      loadData()
    ]);
  } catch (err) {
    console.error('design chat: could not load the game data', err);
    lib = null;
    dataset = null;
    loadProblem = "Forge couldn't load its game data, so Your design can't be checked yet. Reload the page to try again.";
  }

  let nameBanks = null;
  try {
    const res = await fetch('data/library/name-banks.json');
    if (res.ok) nameBanks = await res.json();
  } catch {
    nameBanks = null;
  }

  /* ---------- state ---------- */
  const fresh = () => ({ log: [greeting()], record: emptyRecord(), ready: false, stage: 'why', family: null, script: false });
  const chat = { ...fresh(), ...(readSaved(store.get()) || {}) };
  let pending = false;
  let controller = null;
  /* The fields the last answer changed (highlighted in the panel), and the one open for correction. */
  let changed = new Set();
  let editing = null;
  /* Bumped by Start again, so an answer to the conversation that was cleared is dropped when it lands. */
  let generation = 0;
  const save = () => store.set(writeSaved(chat));

  /* ---------- rendering ---------- */
  const atFoot = () => msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 24;
  const scroll = () => { msgs.scrollTop = msgs.scrollHeight; };

  function paragraphs(text) {
    return String(text)
      .split(/\n\s*\n/)
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const p = document.createElement('p');
        p.textContent = part;
        return p;
      });
  }

  function aiTurn() {
    const turn = document.createElement('div');
    turn.className = 'turn ai';
    const mark = document.createElement('img');
    mark.className = 'mark';
    mark.setAttribute('src', MARK);
    mark.alt = '';
    mark.width = 26;
    mark.height = 26;
    const bub = document.createElement('div');
    bub.className = 'bub';
    turn.append(mark, bub);
    return { turn, bub };
  }

  /* ---------- the picture steps and the finish ---------- */
  const sceneCache = new Map();
  /** A small scene mock-up in one palette (the Style stage's scene and UI kit), drawn once and kept. */
  async function paintScene(img, paletteId) {
    const key = `${paletteId}|${chat.record.artStyle}|${chat.record.camera}|${chat.record.menus}`;
    try {
      if (!sceneCache.has(key)) {
        sceneCache.set(key, (async () => {
          const { renderMock } = await import('./gdd-scene-render.js');
          const rec = { ...presume({ ...chat.record, palette: paletteId }, lib), palette: paletteId };
          const out = await renderMock({ lib, record: rec, name: 'Your game', id: 'hud', scale: 0.3, callouts: [] });
          return out && out.canvas ? out.canvas.toDataURL('image/jpeg', 0.8) : '';
        })());
      }
      const url = await sceneCache.get(key);
      if (url) { img.src = url; img.hidden = false; }
    } catch {
      /* the strip alone is a fine choice */
    }
  }

  function pickerBlock(item, isLast) {
    const wrap = document.createElement('div');
    wrap.className = `picks picks-${item.picker.type}`;
    const live = isLast && !pending && !item.picker.chosen;
    for (const id of item.picker.ids) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `pick${item.picker.chosen === id ? ' is-chosen' : ''}`;
      card.dataset.pick = `${item.picker.type}:${id}`;
      card.disabled = !live;
      if (item.picker.type === 'art') {
        const e = lookEntry(lib, 'artStyle', id) || {};
        const img = document.createElement('img');
        img.src = `${LOOK_PICTURE_DIR}/styles/${id}.webp`;
        img.alt = '';
        img.loading = 'lazy';
        const name = document.createElement('b');
        name.textContent = e.label || id;
        const line = document.createElement('small');
        line.textContent = e.line || '';
        card.append(img, name, line);
      } else {
        const entry = (lib.looks.palettes || {})[id] || {};
        const roles = rolesOfEntry(entry) || {};
        const scene = document.createElement('img');
        scene.className = 'pick-scene';
        scene.alt = '';
        scene.hidden = true;
        const strip = document.createElement('span');
        strip.className = 'pick-strip';
        for (const r of ['main', 'secondary', 'accent', 'background', 'panel', 'text']) {
          const i = document.createElement('i');
          i.style.background = roles[r] || '#888';
          strip.append(i);
        }
        const name = document.createElement('b');
        name.textContent = entry.label || id;
        const line = document.createElement('small');
        line.textContent = entry.line || '';
        card.append(scene, strip, name, line);
        paintScene(scene, id);
      }
      wrap.append(card);
    }
    if (live) {
      const other = document.createElement('button');
      other.type = 'button';
      other.className = 'chip';
      other.dataset.pick = `else:${item.picker.type}`;
      other.textContent = 'Something else';
      wrap.append(other);
    }
    return wrap;
  }

  function finishBlock(isLast) {
    const box = document.createElement('div');
    box.className = 'finish';
    const ul = document.createElement('ul');
    for (const line of directorSummary(chat.record, { lib, dataset })) {
      const li = document.createElement('li');
      li.textContent = line;
      ul.append(li);
    }
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'key key-primary';
    go.dataset.finish = '1';
    go.textContent = 'Open my game design document';
    go.disabled = !isLast || pending;
    box.append(ul, go);
    return box;
  }

  function renderItem(item, isLast) {
    if (item.kind === 'user') {
      const turn = document.createElement('div');
      turn.className = 'turn me';
      const bub = document.createElement('div');
      bub.className = 'bub';
      bub.append(...paragraphs(item.text));
      turn.append(bub);
      return turn;
    }
    if (item.kind === 'notice') {
      const box = document.createElement('div');
      box.className = 'notice';
      box.setAttribute('role', 'status');
      const p = document.createElement('p');
      p.textContent = item.text;
      box.append(p);
      if (item.retry && isLast) {
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'chip';
        retry.dataset.retry = '1';
        retry.textContent = 'Try again';
        retry.disabled = pending;
        box.append(retry);
      }
      return box;
    }
    const { turn, bub } = aiTurn();
    bub.append(...paragraphs(item.text));
    if (item.quote) {
      const q = document.createElement('blockquote');
      q.className = 'quote';
      q.textContent = item.quote;
      bub.append(q);
    }
    if (item.list && item.list.length) {
      const ul = document.createElement('ul');
      ul.className = 'decisions';
      for (const line of item.list) {
        const li = document.createElement('li');
        li.textContent = line;
        ul.append(li);
      }
      bub.append(ul);
    }
    if (item.chips && item.chips.length) {
      const row = document.createElement('div');
      row.className = 'taprow';
      for (const label of item.chips) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'chip';
        chip.dataset.say = label;
        chip.textContent = label;
        /* Only the newest message's chips answer anything: older ones answered a question that moved on. */
        chip.disabled = !isLast || pending;
        row.append(chip);
      }
      bub.append(row);
    }
    if (item.picker && lib) bub.append(pickerBlock(item, isLast));
    if (item.finish && dataset) bub.append(finishBlock(isLast));
    return turn;
  }

  function renderConversation() {
    const pinned = atFoot();
    const nodes = chat.log.map((item, i) => renderItem(item, i === chat.log.length - 1));
    if (loadProblem) {
      const box = document.createElement('div');
      box.className = 'notice';
      const p = document.createElement('p');
      p.textContent = loadProblem;
      box.append(p);
      nodes.unshift(box);
    }
    if (pending) {
      const { turn, bub } = aiTurn();
      const dots = document.createElement('span');
      dots.className = 'typing';
      dots.setAttribute('aria-label', 'Forge is writing');
      dots.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
      bub.append(dots);
      nodes.push(turn);
    }
    msgsIn.replaceChildren(...nodes);
    if (pinned || pending) scroll();
  }

  /* ---------- the "Your game so far" panel ---------- */
  function editor(field) {
    const box = document.createElement('div');
    box.className = 'ed';
    const opts = optionsFor(chat.record, field.id, { lib, dataset, devMode });
    const current = editValue(chat.record, field.id);
    const done = (value) => {
      chat.record = applyEdit(chat.record, field.id, value, { lib, dataset, devMode });
      chat.ready = panelModel(chat.record, { lib, dataset }).enough;
      changed = new Set();
      editing = null;
      save();
      render();
    };
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'ed-x';
    close.textContent = 'Cancel';
    close.addEventListener('click', () => { editing = null; render(); });
    let get;
    if (field.kind === 'answers') {
      const picks = {};
      for (const q of typeQuestions(dataset, chat.record)) {
        const label = document.createElement('label');
        label.className = 'ed-q';
        label.append(document.createTextNode(q.prompt));
        const sel = document.createElement('select');
        const cur = (chat.record.answers || []).find((a) => a.qId === q.id);
        const blank = document.createElement('option');
        blank.value = '';
        blank.textContent = 'Choose…';
        sel.append(blank);
        for (const o of q.options) {
          const op = document.createElement('option');
          op.value = o.value;
          op.textContent = o.label;
          sel.append(op);
        }
        sel.value = cur ? cur.optionValue : '';
        sel.addEventListener('change', () => { picks[q.id] = sel.value; });
        label.append(sel);
        box.append(label);
      }
      get = () => (Object.keys(picks).length ? picks : '');
    } else if (field.kind === 'multi' || field.id === 'audience' || field.id === 'money') {
      const list = document.createElement('div');
      list.className = 'ed-checks';
      for (const o of opts || []) {
        const label = document.createElement('label');
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = o.id;
        cb.checked = [].concat(current).includes(o.id);
        label.append(cb, document.createTextNode(` ${o.label}`));
        list.append(label);
      }
      box.append(list);
      get = () => [...list.querySelectorAll('input:checked')].map((x) => x.value);
    } else if (opts) {
      const sel = document.createElement('select');
      sel.setAttribute('aria-label', field.label);
      const blank = document.createElement('option');
      blank.value = '';
      blank.textContent = 'Choose…';
      sel.append(blank);
      for (const o of opts) {
        const op = document.createElement('option');
        op.value = o.id;
        op.textContent = o.label;
        sel.append(op);
      }
      sel.value = String(current || '');
      box.append(sel);
      get = () => sel.value;
    } else {
      const multi = field.id === 'desc' || field.id === 'pitch' || field.id === 'usp' || field.id === 'similar' || field.id === 'risks';
      const input = document.createElement(multi ? 'textarea' : 'input');
      if (multi) input.rows = field.id === 'desc' ? 4 : 3;
      input.value = String(current || '');
      input.setAttribute('aria-label', field.label);
      box.append(input);
      get = () => input.value;
      if (field.id === 'similar' || field.id === 'risks') {
        const hint = document.createElement('small');
        hint.textContent = 'One per line.';
        box.append(hint);
      }
    }
    const save1 = document.createElement('button');
    save1.type = 'button';
    save1.className = 'ed-ok';
    save1.textContent = 'Save';
    save1.addEventListener('click', () => {
      const v = get();
      if (v === '' || (Array.isArray(v) && !v.length && field.id !== 'progress' && field.id !== 'hudContents')) { editing = null; render(); return; }
      done(v);
    });
    const row = document.createElement('div');
    row.className = 'ed-row';
    row.append(save1, close);
    box.append(row);
    return box;
  }

  function renderRail() {
    const model = panelModel(chat.record, { lib, dataset });
    const game = $('game');
    const groups = model.groups.map((g) => {
      const sec = document.createElement('section');
      sec.className = 'grp';
      sec.dataset.group = g.id;
      const h = document.createElement('h3');
      h.textContent = g.title;
      const dl = document.createElement('dl');
      dl.className = 'slots';
      for (const f of g.fields) {
        if (f.hidden) continue;
        const row = document.createElement('div');
        row.className = `slot is-${f.state}${changed.has(f.id) ? ' is-new' : ''}${f.core ? ' is-core' : ''}`;
        row.dataset.field = f.id;
        const dt = document.createElement('dt');
        dt.textContent = f.label;
        const dd = document.createElement('dd');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'slot-btn';
        btn.dataset.edit = f.id;
        btn.setAttribute('aria-expanded', editing === f.id ? 'true' : 'false');
        btn.setAttribute('aria-label', `${f.label}: ${f.text || 'not set'}. Click to ${f.text ? 'correct' : 'set'} it.`);
        const val = document.createElement('span');
        val.className = 'val';
        val.textContent = f.text || 'Not yet';
        btn.append(val);
        if (f.state !== 'empty') {
          const tag = document.createElement('span');
          tag.className = `tag tag-${f.state}`;
          tag.textContent = f.state === 'sure' ? 'confirmed' : 'guess';
          btn.append(tag);
        }
        dd.append(btn);
        row.append(dt, dd);
        if (editing === f.id) row.append(editor(f));
        dl.append(row);
      }
      sec.append(h, dl);
      return sec;
    });
    const keepScroll = game.scrollTop;
    game.replaceChildren(...groups);
    game.scrollTop = keepScroll;

    const pct = Math.round((model.coreFilled / model.coreTotal) * 100);
    $('progBar').style.width = `${pct}%`;
    $('progText').textContent = model.enough
      ? `Enough to generate. ${model.filled} of ${model.total} filled in.`
      : `${model.coreFilled} of ${model.coreTotal} key things known. Still needed: ${model.missingCore.slice(0, 4).join(', ')}${model.missingCore.length > 4 ? '…' : ''}.`;

    const n = model.missingCore.length;
    $('owed').textContent = String(n);
    const owedWrap = $('owedWrap');
    owedWrap.classList.toggle('is-done', n === 0);
    if (n) {
      owedWrap.setAttribute('tabindex', '0');
      $('owedBody').textContent = `Still needed before you can generate: ${model.missingCore.join(', ')}.`;
    } else {
      owedWrap.removeAttribute('tabindex');
      $('owedBody').textContent = '';
    }

    const state = $('state');
    state.textContent = model.enough ? 'Ready' : 'Draft';
    state.classList.toggle('is-ready', model.enough);
    build.disabled = !model.enough || pending || !dataset;
    guideOn.disabled = !model.coreFilled || pending || !dataset;

    if (!dataset) status.textContent = loadProblem ? 'Your game is waiting for the game data.' : 'Loading your game…';
    else if (model.enough) status.textContent = 'The button carries your game to the document. Anything marked guess can still be corrected here.';
    else status.textContent = 'The buttons unlock once the key things are known. Keep chatting, or click any line to fill it in yourself.';
  }

  function render() {
    const turns = chat.log.filter((item) => item.kind !== 'notice').length;
    const engage = Math.min(1, turns / FULL_RAMP);
    document.body.style.setProperty('--engage', engage.toFixed(3));
    document.body.classList.toggle('is-underway', chat.log.some((item) => item.kind === 'user'));
    document.body.classList.toggle('is-compact', engage >= 1);
    sendKey.disabled = pending || !say.value.trim();
    renderConversation();
    renderRail();
  }

  function grow() {
    const pinned = atFoot();
    say.style.height = 'auto';
    const wanted = say.scrollHeight + 1;
    const ceiling = 120;
    say.style.height = `${Math.min(wanted, ceiling)}px`;
    say.style.overflowY = wanted > ceiling ? 'auto' : 'hidden';
    if (pinned) scroll();
  }

  /* ---------- talking to the server ---------- */
  async function ask() {
    const mine = generation;
    pending = true;
    render();
    const ctl = new AbortController();
    controller = ctl;
    const timer = window.setTimeout(() => ctl.abort(), TIMEOUT_MS);
    let result;
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ messages: apiMessages(chat.log), record: chat.record }),
        signal: ctl.signal
      });
      let body = null;
      try {
        body = await res.json();
      } catch {
        body = null;
      }
      result = readResponse(res.status, body);
      if (!result.ok && (res.status === 503 || res.status === 404 || res.status >= 500)) result.unavailable = true;
    } catch (err) {
      result = { ok: false, unavailable: true, notice: errorNotice(0, null, { timedOut: err && err.name === 'AbortError' }) };
    } finally {
      window.clearTimeout(timer);
      if (mine === generation) controller = null;
    }
    if (mine !== generation) return;
    pending = false;
    if (result.ok) {
      if (result.record) chat.record = result.record;
      /* Anything the AI left empty gets the best guess, once the game itself is known, so the panel and the document are never bare. */
      if (lib && chat.record.gameTypeKey && coreKnownNow()) chat.record = presume(chat.record, lib);
      chat.ready = lib && dataset ? panelModel(chat.record, { lib, dataset }).enough : result.ready;
      changed = new Set(result.changed || []);
      editing = null;
      const aiItem = { kind: 'assistant', text: result.reply, chips: result.quickReplies, ...(result.offTopic ? { offTopic: true } : {}) };
      chat.log.push(aiItem);
      afterAi(aiItem);
    } else if (lib && dataset && result.unavailable) {
      const firstUser = chat.log.filter((x) => x.kind === 'user').map((x) => x.text).join(' ');
      goScripted(firstUser);
      return;
    } else {
      chat.log.push({ kind: 'notice', text: result.notice, chips: [], retry: true });
    }
    save();
    render();
    if (!reduce) say.focus({ preventScroll: true });
  }
  const coreKnownNow = () => Boolean(chat.record.gameTypeKey && (isRealBrand(chat.record.brandKey) || chat.record.setting) && chat.record.tone);

  /* ---------- the flow: one question at a time, always waiting for the answer (2026-12-09) ---------- */
  const ctxOf = () => ({ lib, dataset, devMode });
  const stepCtx = () => ({ lib, dataset, devMode, nameBanks, stage: chat.stage, family: chat.family, scripted: chat.script });
  /* In memory only: the creator pressed "Change something" / "I will write my own" and the next thing typed is that. */
  let changing = false;

  /** Everything the document reads that nobody was asked about: best guesses, never marked as the creator's own. */
  function fillRest() {
    const tone = chat.record.tone;
    const r = completeRecord({ ...chat.record, sure: { ...(chat.record.sure || {}) } }, { lib, dataset, nameBanks });
    /* The profile guesses (who builds it, the time) must not undo what the creator said. */
    if ((chat.record.sure || {}).team) r.team = chat.record.team;
    /* The project scope's guesses (the time, the team, the depth) stand over the profile's. */
    if (r.purpose) applyScope(r);
    if (!r.desc) r.desc = directorSummary(r, { lib, dataset })[0];
    if (!r.ageBand) r.ageBand = ['playful', 'cosy', 'curious'].some((w) => String(tone || '').includes(w)) ? 'pegi7' : 'pegi12';
    r.ageBand = ratingId(r.ageBand) || 'pegi12';
    const kids = ['pegi3', 'pegi7'].includes(r.ageBand);
    const key = String(r.gameTypeKey || '');
    if (!r.violence) r.violence = kids ? 'cartoon' : 'action';
    if (!r.scare) r.scare = kids ? 'cosy' : /horror|survival/.test(key) || /haunted|creep|dark/.test(`${r.setting} ${r.tone}`) ? 'spooky' : 'cosy';
    if (!r.flashing) r.flashing = 'no';
    if (!r.progress) r.progress = /sim|tycoon|build/.test(key) ? 'build,stronger' : /combat|shooter|survival/.test(key) ? 'loot' : 'unlock';
    const sure = r.sure || {};
    r.business = rulesFill(r, dataset, lib, r.business);
    chat.record = normaliseRecord(r);
    chat.record.sure = sure;
  }

  /** The assistant item for the stage the chat is at (a question with buttons, pictures, or the finish). Null when the AI is to ask. */
  function stepItem() {
    /* Before the decisions are read back, every field still empty gets its best guess, so the list is complete. */
    if (chat.stage === 'confirm' || chat.stage === 'desc') chat.record = presume(chat.record, lib);
    const step = directorNext(chat.record, stepCtx());
    if (step.kind === 'wait') return null;
    if (step.kind === 'chips') {
      return { kind: 'assistant', text: step.text, chips: step.chips.map((c) => c.label), ask: step.field, ...(step.list ? { list: step.list } : {}), ...(step.quote ? { quote: step.quote } : {}) };
    }
    if (step.kind === 'art' || step.kind === 'palette') {
      if (step.kind === 'art') chat.family = step.family;
      return { kind: 'assistant', text: step.text, chips: [], picker: { type: step.kind, ids: step.options.map((o) => o.id), chosen: null } };
    }
    fillRest();
    chat.ready = panelModel(chat.record, { lib, dataset }).enough;
    return { kind: 'assistant', text: 'That is everything I need. Here is your game:', chips: [], finish: true };
  }

  function advance() {
    const item = stepItem();
    if (item) chat.log.push(item);
    save();
    render();
    if (!reduce) say.focus({ preventScroll: true });
  }

  const goStage = (stage) => { chat.stage = stage; changing = false; advance(); };
  const nextStage = () => goStage(stageAfter(chat.stage, chat.record));
  const sayAi = (text, chips = []) => chat.log.push({ kind: 'assistant', text, chips });
  const edit = (field, value) => { chat.record = applyEdit(chat.record, field, value, ctxOf()); changed = new Set([field]); };

  /** After the AI's reply: if the core is now known the decisions are read back; at the read-back a change is read back again. */
  function afterAi(aiItem) {
    if (!lib || !dataset) return;
    if (chat.stage === 'core' && coreKnownNow()) chat.stage = 'confirm';
    else if (chat.stage !== 'confirm') return;
    const item = stepItem();
    if (item) { aiItem.chips = []; chat.log.push(item); }
  }

  /** The AI could not answer: carry on with the same questions, asked by the page. */
  function goScripted(firstText) {
    chat.script = true;
    const guessed = firstText && !chat.record.gameTypeKey ? typeFromText(firstText, lib, dataset, { devMode }) : null;
    if (firstText && !chat.record.desc) chat.record.desc = firstText.slice(0, 600);
    if (guessed) chat.record = directorChoose(chat.record, 'gameTypeKey', guessed, ctxOf());
    chat.log.push({ kind: 'assistant', text: 'The AI is not answering right now, so I will ask the questions myself. Everything I can work out, I will fill in for you as a best guess.', chips: [] });
    if (chat.stage === 'core' && directorNext(chat.record, stepCtx()).kind === 'wait') chat.stage = 'confirm';
    advance();
  }

  /** Script mode, stage core: a button or typed words answer the question the page just asked. */
  function scriptCore(text) {
    const last = [...chat.log].reverse().find((x) => x.kind === 'assistant');
    const field = last && last.ask;
    const t = text.toLowerCase();
    const options = {
      setting: () => settingChoices(lib, { devMode, dataset }),
      tone: () => toneChoices(lib, chat.record, { devMode, dataset }),
      playerCount: () => playerChoices(),
      gameTypeKey: () => typeChoices(lib, dataset, { devMode })
    };
    let value = null;
    if (field && options[field]) {
      const hit = options[field]().find((c) => c.label.toLowerCase() === t);
      value = hit ? hit.value : null;
      if (!value && field === 'gameTypeKey') value = typeFromText(text, lib, dataset, { devMode });
      if (!value && field !== 'gameTypeKey') value = (options[field]().find((c) => t.includes(c.label.toLowerCase())) || {}).value || null;
    }
    if (field && value) {
      if (field === 'gameTypeKey' && !chat.record.desc) chat.record.desc = text.slice(0, 600);
      chat.record = directorChoose(chat.record, field, value, ctxOf());
    } else if (field) {
      sayAi('I did not catch which of those you mean. Please pick one of the buttons.', last.chips);
      chat.log[chat.log.length - 1].ask = field;
      save();
      render();
      return;
    }
    changed = new Set();
    if (directorNext(chat.record, stepCtx()).kind === 'wait') chat.stage = 'confirm';
    advance();
  }

  /** Without the AI, "Change something" asks which decision, then asks that question again. */
  const CHANGE_CHOICES = [
    { value: 'gameTypeKey', label: 'The kind of game' },
    { value: 'setting', label: 'The setting' },
    { value: 'tone', label: 'The feel' },
    { value: 'playerCount', label: 'How many play' }
  ];
  function scriptChange(text) {
    const hit = matchChoice(text, CHANGE_CHOICES);
    const typed = !hit ? typeFromText(text, lib, dataset, { devMode }) : null;
    if (typed) {
      chat.record = directorChoose(chat.record, 'gameTypeKey', typed, ctxOf());
      changing = false;
      advance();
      return;
    }
    if (!hit) {
      sayAi('Which one should change?', CHANGE_CHOICES.map((c) => c.label));
      save();
      render();
      return;
    }
    if (hit.value === 'playerCount') { const sure = { ...(chat.record.sure || {}) }; delete sure.playerCount; chat.record = { ...chat.record, sure }; }
    else chat.record = { ...chat.record, [hit.value]: null, ...(hit.value === 'setting' ? { brandKey: 'original' } : {}) };
    changing = false;
    goStage('core');
  }

  /** The text of a typed answer or a button, for the stage the chat is at. Everything but the first description is read here, with or without the AI. */
  function answer(text) {
    const stage = chat.stage;
    const choices = (kind) => { const s = directorNext(chat.record, { ...stepCtx(), stage: kind }); return (s.chips || []).slice(); };
    if (stage === 'why') {
      /* A button, words that name a purpose, or (typed straight in) a description of the game: then the purpose is a guess
       * from its words, "for fun" when they say none, and the description goes on to the AI as the first answer. */
      const hit = matchChoice(text, purposeChoices());
      const id = (text.length < 40 && hit && hit.value) || purposeFromText(text) || (hit && hit.value) || 'fun';
      const isDescription = !hit && text.length >= 40;
      chat.record = applyScope({ ...chat.record, purpose: id, confirmed: { ...chat.record.confirmed } });
      changed = new Set(['purpose']);
      chat.stage = 'core';
      if (isDescription) {
        const p = purposeOf(id);
        sayAi(`I will plan it as ${p.label.toLowerCase()}; you can change that in the document.`);
        if (!chat.record.desc) chat.record.desc = text.slice(0, 600);
        if (chat.script && dataset) { goScripted(text); return; }
        ask();
        return;
      }
      chat.log.push(describePrompt(chat.record));
      save();
      render();
      return;
    }
    if (stage === 'core') { if (chat.script && dataset) scriptCore(text); else ask(); return; }
    if (!lib || !dataset) { ask(); return; }
    if (stage === 'confirm') {
      if (changing) { if (chat.script) scriptChange(text); else { changing = false; ask(); } return; }
      if (isYes(text)) { nextStage(); return; }
      if (/^change/i.test(text) && text.length < 40) {
        changing = true;
        if (chat.script) sayAi('Which one should change?', CHANGE_CHOICES.map((c) => c.label));
        else sayAi('Tell me what to change, for example "make it solo" or "set it in space".');
        save();
        render();
        return;
      }
      if (chat.script) scriptChange(text); else ask();
      return;
    }
    if (stage === 'audience') {
      const hit = matchChoice(text, choices('audience'));
      const pick = hit || choices('audience')[0];
      edit('audience', [pick.value]);
      if (!hit) sayAi(`I could not match that to my list, so I have used "${pick.label}" as the nearest. You can change it in the document.`);
      nextStage();
      return;
    }
    if (stage === 'name') {
      if (/^not yet/i.test(text)) { sayAi('No problem, I will suggest one in the document and you can change it there.'); nextStage(); return; }
      edit('name', text.slice(0, 40));
      sayAi(`"${chat.record.name}" it is.`);
      nextStage();
      return;
    }
    if (stage === 'desc') {
      if (/^i will write my own/i.test(text)) { changing = true; sayAi('Type your description below, in a sentence or two.'); save(); render(); return; }
      const idea = descriptionIdea(chat.record, { lib, dataset });
      const own = isYes(text) || /^use this/i.test(text) ? idea : text.slice(0, 400);
      edit('pitch', own);
      chat.record.business = { ...chat.record.business, description: own };
      chat.record.desc = own;
      nextStage();
      return;
    }
    if (stage === 'artKind') {
      const fams = choices('artKind');
      let fam = (matchChoice(text, fams) || {}).value || null;
      let style = null;
      if (!fam) {
        const styles = [];
        for (const f of fams) for (const sid of stylesIn(lib, f.value, chat.record.camera)) styles.push({ value: sid, label: (lookEntry(lib, 'artStyle', sid) || {}).label || sid, line: (lookEntry(lib, 'artStyle', sid) || {}).line || '', family: f.value });
        const hit = matchChoice(text, styles);
        if (hit) { fam = hit.family; style = hit.value; }
      }
      if (!fam) sayAi('I will start from the look that suits your game best. If it is not right, choose "Something else" under the pictures.');
      chat.family = fam;
      chat.styleHint = style;
      goStage('art');
      return;
    }
    if (stage === 'art' || stage === 'palette') {
      /* Typed instead of clicking: a look or a colour scheme named in words. */
      const all = stage === 'art'
        ? [].concat(...familiesFor(lib, chat.record.camera).map((f) => stylesIn(lib, f, chat.record.camera))).map((id) => ({ value: id, label: (lookEntry(lib, 'artStyle', id) || {}).label || id }))
        : Object.entries(lib.looks.palettes || {}).map(([id, e]) => ({ value: id, label: e.label || id, line: e.line || '' }));
      const hit = matchChoice(text, all);
      if (hit) { chat.record = directorChoose(chat.record, stage === 'art' ? 'artStyle' : 'palette', hit.value, ctxOf()); changed = new Set([stage === 'art' ? 'artStyle' : 'palette']); }
      else sayAi(stage === 'art' ? 'I could not match that to one of my looks, so I will keep the best fit for your game.' : 'I could not match that to one of my colour schemes, so I will keep the best fit for your game.');
      nextStage();
      return;
    }
    if (stage === 'team') {
      const hit = matchChoice(text, choices('team')) || (/\b(alone|myself|solo|just me|on my own)\b/i.test(text) ? { value: 'solo' } : /\b(team|two|three|four|2|3|4|small|few|friends|big|many|large|studio|aaa)\b/i.test(text) ? { value: '2-3' } : null);
      if (hit) edit('team', hit.value); else sayAi('I will note it as just you for now. You can change it in the document.');
      nextStage();
      return;
    }
    if (stage === 'exp') {
      const hit = matchChoice(text, choices('exp')) || (/\b(never|new|first|beginner|none|no experience)\b/i.test(text) ? { value: 'beginner' } : /\b(expert|years|pro|professional|experienced|lots)\b/i.test(text) ? { value: 'experienced' } : /\b(some|little|bit|played|tried)\b/i.test(text) ? { value: 'some' } : null);
      if (hit) edit('experienceLevel', hit.value); else sayAi('I will note it as a beginner for now. You can change it in the document.');
      nextStage();
      return;
    }
    nextStage();
  }

  /** The creator clicked a picture (or "Something else"). */
  function pickLook(kind, id) {
    const item = [...chat.log].reverse().find((x) => x.picker && x.picker.type === kind);
    if (!item || item.picker.chosen || pending) return;
    if (id === 'else') {
      item.picker.chosen = '-';
      chat.log.push({ kind: 'user', text: 'Something else', chips: [] });
      if (kind === 'art') { chat.family = null; goStage('artKind'); return; }
      sayAi('Tell me the colours you have in mind in your own words, for example "warm and sunny".');
      save();
      render();
      say.focus({ preventScroll: true });
      return;
    }
    item.picker.chosen = id;
    const name = kind === 'art' ? (lookEntry(lib, 'artStyle', id) || {}).label : ((lib.looks.palettes || {})[id] || {}).label;
    chat.log.push({ kind: 'user', text: name || id, chips: [] });
    chat.record = directorChoose(chat.record, kind === 'art' ? 'artStyle' : 'palette', id, ctxOf());
    changed = new Set([kind === 'art' ? 'artStyle' : 'palette']);
    nextStage();
  }

  function sendText(text) {
    const clean = String(text || '').trim().slice(0, 2000);
    if (!clean || pending) return;
    chat.log.push({ kind: 'user', text: clean, chips: [] });
    save();
    answer(clean);
  }

  /* ---------- controls ---------- */
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (pending) return;
    const text = say.value;
    if (!text.trim()) return;
    say.value = '';
    grow();
    sendText(text);
  });
  say.addEventListener('input', () => {
    sendKey.disabled = pending || !say.value.trim();
    grow();
  });
  say.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      if (say.value.trim() && !pending) form.requestSubmit();
    }
  });

  msgs.addEventListener('click', (event) => {
    const retry = event.target.closest('[data-retry]');
    if (retry && !pending) {
      const last = chat.log[chat.log.length - 1];
      if (last && last.kind === 'notice') chat.log.pop();
      ask();
      return;
    }
    const pick = event.target.closest('[data-pick]');
    if (pick && !pick.disabled) {
      const [kind, id] = pick.dataset.pick.split(':');
      if (kind === 'else') pickLook(id, 'else');
      else pickLook(kind, id);
      return;
    }
    const fin = event.target.closest('[data-finish]');
    if (fin && !fin.disabled) {
      window.location.href = handoverHref(chat.record, 'detailed');
      return;
    }
    const chip = event.target.closest('[data-say]');
    if (chip && !chip.disabled) sendText(chip.dataset.say);
  });

  build.addEventListener('click', () => {
    if (build.disabled) return;
    window.location.href = handoverHref(chat.record, 'detailed');
  });
  guideOn.addEventListener('click', () => {
    if (guideOn.disabled) return;
    window.location.href = handoverHref(chat.record);
  });
  $('game').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-edit]');
    if (!btn || pending) return;
    editing = editing === btn.dataset.edit ? null : btn.dataset.edit;
    renderRail();
  });

  /* Start again asks twice rather than through a dialog: the first press arms it for a few seconds. */
  let armed = 0;
  restart.addEventListener('click', () => {
    if (!armed) {
      restart.textContent = 'Clear the conversation?';
      restart.classList.add('is-arming');
      armed = window.setTimeout(() => {
        armed = 0;
        restart.textContent = 'Start again';
        restart.classList.remove('is-arming');
      }, 4000);
      return;
    }
    window.clearTimeout(armed);
    armed = 0;
    restart.textContent = 'Start again';
    restart.classList.remove('is-arming');
    generation += 1;
    if (controller) controller.abort();
    pending = false;
    store.clear();
    Object.assign(chat, fresh());
    changed = new Set();
    editing = null;
    say.value = '';
    grow();
    render();
    scroll();
  });

  render();
  grow();
  scroll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(scroll);
}

if (typeof document !== 'undefined' && document.getElementById('msgsIn')) boot();
