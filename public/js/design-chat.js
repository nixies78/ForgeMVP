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
import { settingName } from './gdd-library.js';
import { LOOK_FIELDS } from './design-looks.js';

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
    else if (key === 'name' || key === 'settingText') record[key] = typeof value === 'string' ? value : '';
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
  for (const f of LOOK_FIELDS) if (r[f]) r.confirmed[f] = true;
  return r;
}

/** The link the build key follows: the guide, with the record in the query, going to its next step. */
export function handoverHref(record) {
  return `index.html?${recordToQuery(handoverRecord(record))}#/next`;
}

/* ---------- the conversation ---------- */

/**
 * The opening message, which is local rather than from the server: what Forge does, the one question,
 * and a chip for each game type the library can build (reviewed only; drafts too with ?dev=1).
 */
export function greeting({ lib = null, dataset = null, devMode = false } = {}) {
  const chips = [];
  if (lib && dataset) {
    const ids = offeredIds(lib, { devMode, dataset }).gameTypes;
    for (const entry of Object.values(lib.gameType || {})) if (ids.has(entry.id)) chips.push(entry.label);
  }
  return {
    kind: 'assistant',
    text:
      "Hi! I'm Forge's design assistant. I can help you design a game for a Fortnite island, built in UEFN, " +
      'and I fill in your design as we talk.\n\nWhat kind of game do you want to make? Pick one below, or describe it in your own words.',
    chips: chips.slice(0, 12)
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
    offTopic: body.offTopic === true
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
      ...(item.kind === 'notice' && item.retry ? { retry: true } : {})
    }));
  if (!log.length) return null;
  return { log, record: normaliseRecord(data.record), ready: data.ready === true };
}

export const writeSaved = ({ log, record, ready }) => JSON.stringify({ v: 1, log, record, ready: Boolean(ready) });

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

  /* ---------- state ---------- */
  const fresh = () => ({ log: [greeting({ lib, dataset, devMode })], record: emptyRecord(), ready: false });
  const chat = readSaved(store.get()) || fresh();
  let pending = false;
  let controller = null;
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

  function renderRail() {
    const model = railModel(chat.record, { lib, dataset, serverReady: chat.ready });

    $('slots').replaceChildren(
      ...model.slots.map((slot) => {
        const row = document.createElement('div');
        row.className = 'slot';
        row.dataset.field = slot.field;
        const dt = document.createElement('dt');
        dt.textContent = slot.label;
        const dd = document.createElement('dd');
        dd.textContent = slot.value;
        dd.classList.toggle('empty', slot.empty);
        row.append(dt, dd);
        return row;
      })
    );

    const q = model.questions;
    $('qprog').hidden = !q;
    if (q) {
      const count = $('qcount');
      if (q.total) {
        const b = document.createElement('b');
        b.textContent = String(q.answered);
        count.replaceChildren(b, ` of ${q.total} answered`);
      } else {
        count.textContent = 'None for this type';
      }
      $('qbar').style.width = `${q.total ? Math.round((q.answered / q.total) * 100) : 100}%`;
    }

    $('oq').hidden = model.open.length === 0 || !dataset;
    $('oqCount').textContent = String(model.open.length);
    /* The first few only, so the build key stays on screen beside the conversation; the count says the rest. */
    const shown = model.open.slice(0, OPEN_SHOWN);
    const rows = shown.map((item) => {
      const li = document.createElement('li');
      li.textContent = item.text;
      return li;
    });
    if (model.open.length > shown.length) {
      const more = document.createElement('li');
      more.className = 'more';
      more.textContent = `and ${model.open.length - shown.length} more`;
      rows.push(more);
    }
    $('oqList').replaceChildren(...rows);

    const n = model.open.length;
    $('owed').textContent = String(n);
    const owedWrap = $('owedWrap');
    owedWrap.classList.toggle('is-done', n === 0);
    if (n) {
      owedWrap.setAttribute('tabindex', '0');
      $('owedBody').textContent = `${n === 1 ? '1 thing is' : `${n} things are`} still open in Your design. Keep chatting and the AI will ask about ${n === 1 ? 'it' : 'them'}.`;
    } else {
      owedWrap.removeAttribute('tabindex');
      $('owedBody').textContent = '';
    }

    const state = $('state');
    state.textContent = model.state;
    state.classList.toggle('is-ready', model.ready);
    build.disabled = !model.ready || pending;

    if (!dataset) status.textContent = loadProblem ? 'Your design is waiting for the game data.' : 'Loading your design…';
    else if (model.ready) status.textContent = 'Ready. The guide will check the details with you, then make your document.';
    else if (n === 1) status.textContent = 'Make my design document unlocks when the last open question is settled.';
    else status.textContent = `Make my design document unlocks when the ${n} open questions are settled.`;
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
    } catch (err) {
      result = { ok: false, notice: errorNotice(0, null, { timedOut: err && err.name === 'AbortError' }) };
    } finally {
      window.clearTimeout(timer);
      if (mine === generation) controller = null;
    }
    if (mine !== generation) return;
    pending = false;
    if (result.ok) {
      if (result.record) chat.record = result.record;
      chat.ready = result.ready;
      chat.log.push({ kind: 'assistant', text: result.reply, chips: result.quickReplies, ...(result.offTopic ? { offTopic: true } : {}) });
    } else {
      chat.log.push({ kind: 'notice', text: result.notice, chips: [], retry: true });
    }
    save();
    render();
    if (!reduce) say.focus({ preventScroll: true });
  }

  function sendText(text) {
    const clean = String(text || '').trim().slice(0, 2000);
    if (!clean || pending) return;
    chat.log.push({ kind: 'user', text: clean, chips: [] });
    save();
    ask();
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
    const chip = event.target.closest('[data-say]');
    if (chip && !chip.disabled) sendText(chip.dataset.say);
  });

  build.addEventListener('click', () => {
    if (build.disabled) return;
    window.location.href = handoverHref(chat.record);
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
