/**
 * The design questions page (architecture-questions.html): the guide's v2 questions one at a time, the genre pack
 * picked from the top three after the shape questions, and a panel of what the answers pick. The rules live in
 * questions.js; this file only draws and keeps the answers.
 */
import { resolve, allQuestions, rankPacks } from './questions.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const list = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

let Q = null;
let CORE = null;
let SHEETS = {};
let answers = {};
let cursor = 0;
let showAllPacks = false;

const STAGE_NAMES = () => Object.fromEntries(Q.stages.map((s) => [s.id, s.name]));

/** The steps in asking order: the visible questions, with the pack choice after the last shape question, then the end. */
function steps() {
  const r = resolve(Q, CORE, answers);
  const keys = r.asked.map((a) => ({ key: a.key, stage: a.stage }));
  const at = keys.findIndex((k) => !['core', 'shape'].includes(k.stage));
  keys.splice(at < 0 ? keys.length : at, 0, { key: '#pack', stage: 'pack' });
  keys.push({ key: '#done', stage: 'done' });
  return { list: keys, r };
}

function parseSheet(line) {
  const out = {};
  for (const part of line.split(';').map((x) => x.trim()).filter(Boolean)) {
    const [k, v] = part.split('=');
    out[k.trim()] = v.includes('+') ? v.split('+').map((x) => x.trim()) : v.trim();
  }
  return out;
}

function choose(q, id) {
  if (q.multi) {
    const now = list(answers[q.key]);
    let next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
    if (q.max && next.length > q.max) next = next.slice(next.length - q.max);
    if (next.length) answers[q.key] = next; else delete answers[q.key];
    draw();
  } else {
    answers[q.key] = id;
    cursor += 1;
    draw();
  }
}

function drawQuestion(step, all, r) {
  const q = allQuestions(Q, answers.pack).find((x) => x.key === step.key);
  const chosen = list(answers[q.key]);
  const effective = list(r.effective[q.key]);
  const index = all.list.findIndex((s) => s.key === step.key);
  const card = $('gqCard');
  card.innerHTML = `
    <p class="gq-stage">${esc(q.stage === 'pack' || q.stage === 'feel' ? `${STAGE_NAMES()[q.stage]}: ${Q.packs.find((p) => p.id === q.pack).name}` : STAGE_NAMES()[q.stage])}</p>
    <p class="gq-count">Question ${index + 1} of ${all.list.length - 1}${q.multi ? ` · pick ${q.max ? `up to ${q.max}` : 'any that fit'}` : ''}</p>
    <h2 class="gq-prompt">${esc(q.prompt)}</h2>
    ${q.help ? `<p class="gq-help">${esc(q.help)}</p>` : ''}
    <div class="gq-answers">${q.answers.map((a) => `
      <button type="button" class="gq-answer${chosen.includes(a.id) ? ' is-on' : ''}${!chosen.length && effective.includes(a.id) ? ' is-default' : ''}" data-answer="${esc(a.id)}">
        <strong>${esc(a.label)}</strong>${a.like && a.like.length ? `<span>Like ${esc(a.like.join(', '))}</span>` : ''}
      </button>`).join('')}</div>
    <p class="gq-note">${chosen.length ? '' : 'Skipping keeps the dashed answer, the one most games like yours use.'}</p>
    <div class="gq-nav">
      ${index > 0 ? '<button type="button" class="gq-btn gq-btn-quiet" data-nav="back">Back</button>' : ''}
      <button type="button" class="gq-btn" data-nav="next">${q.multi && chosen.length ? 'Next' : 'Skip'}</button>
    </div>`;
  card.querySelectorAll('[data-answer]').forEach((b) => b.addEventListener('click', () => choose(q, b.dataset.answer)));
}

function drawPack(all) {
  const ranked = rankPacks(Q, resolve(Q, CORE, answers).effective);
  const shown = showAllPacks ? ranked : ranked.slice(0, 3);
  const index = all.list.findIndex((s) => s.key === '#pack');
  const card = $('gqCard');
  card.innerHTML = `
    <p class="gq-stage">${esc(STAGE_NAMES().pack)}</p>
    <p class="gq-count">Question ${index + 1} of ${all.list.length - 1}</p>
    <h2 class="gq-prompt">Which of these is closest to your game?</h2>
    <p class="gq-help">Picked from your answers so far. Each one adds its own few questions and its starting numbers.</p>
    <div class="gq-answers">${shown.map((p) => {
      const pack = Q.packs.find((x) => x.id === p.id);
      return `<button type="button" class="gq-answer${answers.pack === p.id ? ' is-on' : ''}" data-pack="${esc(p.id)}">
        <strong>${esc(pack.name)}</strong><span>${esc(pack.line)}</span></button>`;
    }).join('')}
      <button type="button" class="gq-answer${answers.pack ? '' : ' is-on'}" data-pack=""><strong>None of these: a mix</strong><span>Skip the pack questions.</span></button>
    </div>
    <div class="gq-nav">
      <button type="button" class="gq-btn gq-btn-quiet" data-nav="back">Back</button>
      <button type="button" class="gq-btn gq-btn-quiet" data-nav="more">${showAllPacks ? 'Show the top three' : 'Show every kind'}</button>
      <button type="button" class="gq-btn" data-nav="next">Next</button>
    </div>`;
  card.querySelectorAll('[data-pack]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.pack) answers.pack = b.dataset.pack; else delete answers.pack;
    for (const k of Object.keys(answers)) if (k.includes('.') && !k.startsWith(`${answers.pack}.`) && !k.startsWith(`feel.${answers.pack}.`)) delete answers[k];
    cursor += 1;
    draw();
  }));
}

function drawDone(r) {
  const docs = Q.sections.map((s) => {
    const sec = r.sections[s.id];
    return `<li><strong>${esc(s.doc === 'gdd' ? 'Design document' : 'Tech spec')}: ${esc(s.name)}</strong> · ${sec.answers.length} answer${sec.answers.length === 1 ? '' : 's'}</li>`;
  }).join('');
  $('gqCard').innerHTML = `
    <p class="gq-stage">Done</p>
    <h2 class="gq-prompt">That is everything the plan needs.</h2>
    <p class="gq-help">${r.asked.filter((a) => !a.defaulted).length} answered, ${r.asked.filter((a) => a.defaulted).length} left at the usual answer.
      The panel has the plan. These are the sections the answers fill:</p>
    <ul class="gq-gaps">${docs}</ul>
    <div class="gq-nav"><button type="button" class="gq-btn gq-btn-quiet" data-nav="back">Back</button></div>`;
}

function kv(obj) {
  const rows = Object.entries(obj);
  if (!rows.length) return '<p class="gq-note">None yet.</p>';
  return `<dl class="gq-kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(list(v).join(', '))}</dd>`).join('')}</dl>`;
}

function drawPanel(r) {
  const ranked = r.packs.slice(0, 3).filter((p) => p.score > 0);
  const specNames = Object.fromEntries(Q.specSettings.map((s) => [s.id, s.name]));
  const spec = Object.fromEntries(Object.entries(r.spec).map(([k, v]) => [specNames[k] || k, v]));
  $('gqPanel').innerHTML = `
    <h2>Kind of game</h2>
    ${r.pack ? `<p><strong>${esc(Q.packs.find((p) => p.id === r.pack).name)}</strong></p>` : ''}
    ${ranked.length ? `<ol class="gq-packs">${ranked.map((p) => `<li>${esc(p.name)} (${p.score})</li>`).join('')}</ol>` : '<p class="gq-note">Answer the shape questions to see.</p>'}
    <h2>Settings</h2>${kv(r.settings)}
    <h2>Systems (${r.modules.length})</h2>
    <div class="gq-chips">${r.modules.map((m) => `<span class="gq-chip">${esc(m)}</span>`).join('')}
      ${r.strategies.map((s) => `<span class="gq-chip is-strategy" title="strategy">${esc(s)}</span>`).join('')}</div>
    <h2>For the design document to spell out</h2>${kv(spec)}
    ${Object.keys(r.tuning).length ? `<h2>Starting numbers</h2>${kv(r.tuning)}` : ''}
    ${r.knownGaps.length ? `<h2>What the model can't do yet</h2><ul class="gq-gaps">${r.knownGaps.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>` : ''}`;
}

function draw() {
  const all = steps();
  cursor = Math.max(0, Math.min(cursor, all.list.length - 1));
  const step = all.list[cursor];
  if (step.key === '#pack') drawPack(all);
  else if (step.key === '#done') drawDone(all.r);
  else drawQuestion(step, all, all.r);
  drawPanel(all.r);
  $('gqCard').querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.nav === 'back') cursor -= 1;
    if (b.dataset.nav === 'next') cursor += 1;
    if (b.dataset.nav === 'more') showAllPacks = !showAllPacks;
    draw();
  }));
}

async function start() {
  const get = (p) => fetch(p).then((res) => { if (!res.ok) throw new Error(`${p}: ${res.status}`); return res.json(); });
  [Q, CORE, SHEETS] = await Promise.all([get('data/architecture/questions.json'), get('data/architecture/core.json'), get('data/architecture/question-answers.json')]);
  const select = $('gqGame');
  for (const id of Object.keys(SHEETS).filter((k) => !k.startsWith('_')).sort()) {
    const o = document.createElement('option');
    o.value = id;
    o.textContent = id.replace(/-/g, ' ');
    select.append(o);
  }
  select.addEventListener('change', () => {
    answers = select.value ? parseSheet(SHEETS[select.value]) : {};
    const pack = Q.packs.find((p) => p.like.includes(select.value));
    if (pack) answers.pack = pack.id;
    cursor = select.value ? Infinity : 0;
    draw();
  });
  $('gqReset').addEventListener('click', () => { answers = {}; cursor = 0; select.value = ''; draw(); });
  draw();
}

start().catch((err) => { $('gqCard').innerHTML = `<p>Could not load the questions: ${esc(err.message)}</p>`; });
