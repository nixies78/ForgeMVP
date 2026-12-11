/**
 * architecture/tests.js - the game test results page (public/architecture-tests.html).
 *
 * Loads the model (data/architecture/core.json), the list of test games (data/architecture/tests/index.json) and
 * each game's file, re-runs the checker live (checkInstance), and shows one row per game: name, type, engine,
 * score, how much of the model it uses, extensions, checker counts and verdict. Clicking a row opens the full
 * technical review below. An optional data/architecture/tests/summary.json holds the cross-game findings.
 */
import { checkInstance } from './check.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const state = { arch: null, games: [], summary: null, open: null };
const els = {};

const engineName = (id) => (state.arch.engines.find((e) => e.id === id) || { name: id }).name;
const presetName = (id) => (state.arch.presets.find((p) => p.id === id) || { name: id || '' }).name;
const modName = (id) => (state.arch.modules.find((m) => m.id === id) || { name: id }).name;
const verdictClass = (v) => ({ fits: 'is-good', 'fits with extensions': 'is-ok', strains: 'is-warn', 'does not fit': 'is-bad' }[String(v || '').toLowerCase()] || '');
const scoreClass = (n) => (n >= 8 ? 'is-good' : n >= 6 ? 'is-ok' : n >= 4 ? 'is-warn' : 'is-bad');
const list = (xs) => (xs && xs.length ? `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="at-none">None given.</p>');
/** Earlier results, oldest first: history (v0.2...) then previous (the last version). */
const trail = (inst) => [...(inst.history || []), ...(inst.previous ? [inst.previous] : [])];
const ver = (x) => String(x.modelVersion || '').replace('-draft', '').replace(/^0/, 'v0').replace(/\.0$/, '');
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

async function getJson(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

function drawSummary() {
  const g = state.games;
  const scores = g.map((x) => Number(x.inst.review?.score) || 0);
  const fits = g.map((x) => Number(x.inst.review?.fitPercent) || 0);
  const used = g.map((x) => x.r.usedPercent);
  const clean = g.filter((x) => !x.r.errors.length).length;
  const ext = g.reduce((n, x) => n + x.r.extensionCount, 0);
  const versions = [...new Set(g.flatMap((x) => trail(x.inst).map(ver)))];
  const was = versions.map((v) => { const xs = g.map((x) => trail(x.inst).find((t) => ver(t) === v)).filter(Boolean).map((t) => Number(t.score) || 0); return `${avg(xs).toFixed(1)} on ${v}`; }).reverse();
  const prev = g.filter((x) => x.inst.previous).map((x) => Number(x.inst.previous.score) || 0);
  const prevExt = g.filter((x) => x.inst.previous).reduce((n, x) => n + (Number(x.inst.previous.extensions) || 0), 0);
  const tile = (value, label, sub) => `<div class="at-tile"><strong>${esc(value)}</strong><span>${esc(label)}</span>${sub ? `<em>${esc(sub)}</em>` : ''}</div>`;
  els.summary.innerHTML = [
    tile(`${avg(scores).toFixed(1)} / 10`, `Average score on ${state.arch.version.replace('-draft', '')}`, prev.length ? `was ${was.join(', ')} · lowest ${Math.min(...scores)}, highest ${Math.max(...scores)}` : `lowest ${Math.min(...scores)}, highest ${Math.max(...scores)}`),
    tile(`${Math.round(avg(fits))}%`, 'Average fit without extensions', 'the agents\' estimate'),
    tile(`${Math.round(avg(used))}%`, 'Average share of the model used', `${Math.min(...used)}% to ${Math.max(...used)}%`),
    tile(`${clean} of ${g.length}`, 'Games that break no rule', 'checked live against the model'),
    tile(String(ext), 'Extensions added in total', prevExt ? `was ${prevExt} on the last version` : 'parts the model did not have')
  ].join('');
}

function drawFindings() {
  const s = state.summary;
  if (!s) { els.findings.innerHTML = ''; return; }
  els.findings.innerHTML = `<h2>${esc(s.headline)}</h2>${s.intro ? `<p>${esc(s.intro)}</p>` : ''}
    <ol class="at-findlist">${(s.findings || []).map((f) => `<li><strong>${esc(f.title)}</strong> ${esc(f.text)}${f.games ? ` <span class="at-games">${esc(f.games.join(', '))}</span>` : ''}</li>`).join('')}</ol>`;
}

function drawTable() {
  const rows = state.games.map(({ inst, r }, i) => {
    const rv = inst.review || {};
    const on = state.open === i;
    return `<tr class="at-row${on ? ' is-open' : ''}" data-game="${i}" tabindex="0" aria-expanded="${on}">
      <th scope="row"><span class="at-name">${esc(inst.name)}</span><span class="at-sub">${esc(presetName(inst.preset))}</span></th>
      <td>${esc(inst.type)}</td>
      <td>${esc(engineName(inst.engine))}</td>
      <td>${trail(inst).map((t) => `<span class="at-was" title="Score on ${esc(ver(t))}">${esc(t.score)} →</span> `).join('')}<span class="at-score ${scoreClass(rv.score)}">${esc(rv.score)}</span></td>
      <td>${esc(rv.fitPercent)}%</td>
      <td>${r.usedPercent}%<span class="at-sub">${r.usedModules} of ${r.totalModules} modules</span></td>
      <td>${r.extensionCount}<span class="at-sub">${r.extensionSystems} systems${inst.previous && inst.previous.extensions != null ? ` · was ${esc(inst.previous.extensions)}` : ''}</span></td>
      <td><span class="at-counts"><b class="${r.errors.length ? 'is-bad' : ''}">${r.errors.length} E</b> <b class="${r.warnings.length ? 'is-warn' : ''}">${r.warnings.length} W</b> <b>${r.notes.length} N</b></span></td>
      <td><span class="at-verdict ${verdictClass(rv.verdict)}">${esc(rv.verdict)}</span></td>
    </tr>`;
  }).join('');
  els.table.innerHTML = `<thead><tr><th scope="col">Game</th><th scope="col">Type</th><th scope="col">Engine</th><th scope="col">Score</th><th scope="col" title="How much of the game the model expresses without extensions (agent's estimate)">Fit</th><th scope="col" title="Share of the model's systems this game switches on">Model used</th><th scope="col">Extensions</th><th scope="col" title="Errors, warnings and notes from the checker, live">Checker</th><th scope="col">Verdict</th></tr></thead><tbody>${rows}</tbody>`;
}

function drawDetail() {
  if (state.open == null) { els.detail.innerHTML = '<p class="at-hint">Click a game to read its technical review.</p>'; return; }
  const { inst, r } = state.games[state.open];
  const rv = inst.review || {};
  const mapUrl = `architecture.html?modules=${encodeURIComponent((inst.modules || []).join(','))}&target=${encodeURIComponent(inst.engine)}`;
  const checks = (items, cls) => items.map((x) => `<li class="${cls}"><span>${esc(x.rule)}</span> ${esc(x.text)}</li>`).join('');
  const ext = (inst.extensions || []).map((x) => `<li><code>${esc(x.kind)}</code> <strong>${esc(x.name || x.id)}</strong>${x.purpose ? `: ${esc(x.purpose)}` : ''}${x.why ? `<span class="at-why">Why the model lacks it: ${esc(x.why)}</span>` : ''}</li>`).join('');
  const lifetimes = Object.entries(inst.lifetimes || {});
  els.detail.innerHTML = `<article class="at-card">
    <header class="at-card-head">
      <div><p class="ar-kicker">${esc(inst.type)} · ${esc(engineName(inst.engine))} · ${esc(inst.players || '')} player${inst.players === '1' ? '' : 's'}</p><h2>${esc(inst.name)}</h2><p>${esc(inst.summary)}</p></div>
      <div class="at-card-score"><span class="at-score at-score--big ${scoreClass(rv.score)}">${esc(rv.score)}</span><span class="at-verdict ${verdictClass(rv.verdict)}">${esc(rv.verdict)}</span><a class="at-maplink" href="${mapUrl}">Open this game on the map</a></div>
    </header>
    <p class="at-review">${esc(rv.summary)}</p>
    ${trail(inst).map((t) => `<p class="at-meta">On ${esc(ver(t))}: score ${esc(t.score)}, fit ${esc(t.fitPercent)}%, ${esc(t.verdict)}, ${esc(t.extensions)} extensions.</p>`).join('')}
    ${(rv.fixed || []).length ? `<section class="at-fixed"><h3>What ${esc(state.arch.version.replace('-draft', ''))} fixed for this game</h3>${list(rv.fixed)}</section>` : ''}
    <div class="at-cols">
      <section><h3>Strengths</h3>${list(rv.strengths)}</section>
      <section><h3>Gaps</h3>${list(rv.gaps)}</section>
      <section><h3>What to change in the model</h3>${list(rv.recommendations)}</section>
    </div>
    <section><h3>Modules and rules</h3>
      <p class="at-chips">${r.modules.map((m) => `<span class="at-chip${(inst.modules || []).includes(m) ? '' : ' is-pulled'}" title="${(inst.modules || []).includes(m) ? 'Switched on' : 'Brought in by another module'}">${esc(modName(m))}</span>`).join('')}</p>
      <p class="at-chips">${(inst.strategies || []).map((s) => `<span class="at-chip at-chip--rule">${esc((state.arch.strategies.find((x) => x.id === s) || (inst.extensions || []).find((x) => x.id === s) || { name: s }).name || s)}</span>`).join('')}</p>
      ${lifetimes.length ? `<p class="at-meta">Lifetimes changed for this game: ${lifetimes.map(([k, v]) => `${esc(k)} → ${esc(typeof v === 'object' ? Object.entries(v).map(([x, y]) => `${x}: ${y}`).join(', ') : v)}`).join(', ')}.</p>` : ''}
      ${(inst.needs || []).length ? `<p class="at-meta">Extra engine capabilities needed: ${esc(inst.needs.join(', '))}.</p>` : ''}
    </section>
    <section><h3>How the game maps onto the model</h3>
      <table class="at-mini"><thead><tr><th scope="col">In the game</th><th scope="col">In the model</th><th scope="col">How</th></tr></thead>
      <tbody>${(inst.mapping || []).map((m) => `<tr><th scope="row">${esc(m.concept)}</th><td>${esc(m.to)}</td><td>${esc(m.how)}</td></tr>`).join('')}</tbody></table>
    </section>
    <section><h3>Links: how its systems connect (${(r.links || []).length}${(r.ruleLinks || []).length ? `, plus ${r.ruleLinks.length} from its rules` : ''}${(r.reactions || []).length ? `, plus ${r.reactions.length} ${r.reactions.length === 1 ? 'reaction' : 'reactions'} its systems always have` : ''})</h3>${(r.links || []).length + (r.ruleLinks || []).length + (r.reactions || []).length ? `<ul class="at-ext">${[...(r.links || []), ...(r.ruleLinks || []), ...(r.reactions || [])].map((l) => `<li><code>${esc(l.on)}</code> → <code>${esc(l.send || (l.sends || []).map((x) => x.send).join(' + '))}</code>${(l.sends || []).length ? ` <span class="at-meta">${l.sends.length} commands from the state as it was</span>` : ''}${l.forEach ? ` <span class="at-meta">for each ${esc(l.forEach)}</span>` : ''}${l.let && typeof l.let === 'object' ? ` <span class="at-meta">let ${Object.entries(l.let).map(([f, v]) => `${esc(f)} = ${esc(String(v))}`).join('; ')}</span>` : ''}${l.if ? ` <span class="at-meta">if ${esc(typeof l.if === 'object' ? l.if.test || (l.if.reads || []).join(', ') : l.if)}</span>` : ''}${['set', 'map', 'expr'].map((k) => (l[k] && Object.keys(l[k]).length ? ` <span class="at-meta">${Object.entries(l[k]).map(([f, v]) => `${esc(f)} = ${esc(String(v))}`).join(', ')}</span>` : '')).join('')}${l.order != null ? ` <span class="at-meta">order ${esc(l.order)}</span>` : ''}${l.copy === false ? ' <span class="at-meta">no copying</span>' : ''}${l.line ? ` · ${esc(l.line)}` : ''}${l.rule ? ` <span class="at-meta">(the ${esc(l.rule)} rule)</span>` : l.system ? ` <span class="at-meta">(reaction ${esc(l.id)})</span>` : l.module ? '' : ' <span class="at-meta">(the game\'s own)</span>'}</li>`).join('')}</ul>` : '<p class="at-none">None.</p>'}</section>
    <section><h3>Scenarios: played through the frame (${(r.scenarios || []).filter((s) => s.passed).length} of ${(r.scenarios || []).length} pass)</h3>${(r.scenarios || []).length ? `<ul class="at-ext">${r.scenarios.map((s) => `<li><strong>${s.passed ? '✓' : '✗'} ${esc(s.name)}</strong> <span class="at-meta">sends ${s.sent.length ? s.sent.map((x) => `${esc(x.send)} ${esc(JSON.stringify(x.fields))}${x.link === 'scenario' ? ' (from the scenario)' : /^(trigger:|rule:)/.test(x.link) || (r.reactions || []).some((q) => q.id === x.link) ? ` (by ${esc(x.link)})` : ''}${x.refused ? ' (refused)' : ''}${x.copied ? ` (copied ${esc(x.copied.join(', '))})` : ''}`).join(', ') : 'nothing'}</span>${(s.events || []).length ? ` <span class="at-meta">· events ${esc(s.events.join(' → '))}</span>` : ''}${(s.opaque || []).length ? ` <span class="at-meta">· not modelled: ${esc(s.opaque.join(', '))}</span>` : ''}${s.chain === false ? ' <span class="at-meta">· links only</span>' : ''}</li>`).join('')}</ul>` : '<p class="at-none">None yet.</p>'}</section>
    <section><h3>Extensions: what this game had to add (${(inst.extensions || []).length})</h3>${ext ? `<ul class="at-ext">${ext}</ul>` : '<p class="at-none">None.</p>'}</section>
    <section><h3>Where it sits in ${esc(engineName(inst.engine))}</h3>
      <table class="at-mini"><thead><tr><th scope="col">Part</th><th scope="col">Home</th></tr></thead>
      <tbody>${(inst.engineLayout || []).map((m) => `<tr><th scope="row">${esc(m.thing)}</th><td>${esc(m.home)}</td></tr>`).join('')}</tbody></table>
    </section>
    <section><h3>Checker (live): ${r.errors.length} errors, ${r.warnings.length} warnings, ${r.notes.length} notes</h3>
      <p class="at-meta">Uses ${r.usedSystems} of the model's ${r.totalSystems} gameplay systems (${r.usedPercent}%) and ${r.usedModules} of ${r.totalModules} modules.</p>
      ${r.errors.length + r.warnings.length + r.notes.length ? `<ul class="at-checks">${checks(r.errors, 'is-bad')}${checks(r.warnings, 'is-warn')}${checks(r.notes, 'is-note')}</ul>` : '<p class="at-none">Nothing to report.</p>'}
    </section>
  </article>`;
}

function render() { drawTable(); drawDetail(); }

function wire() {
  const pick = (tr) => { const i = Number(tr.dataset.game); state.open = state.open === i ? null : i; render(); if (state.open != null) els.detail.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  els.table.addEventListener('click', (ev) => { const tr = ev.target.closest('[data-game]'); if (tr) pick(tr); });
  els.table.addEventListener('keydown', (ev) => { const tr = ev.target.closest('[data-game]'); if (tr && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); pick(tr); } });
}

async function start() {
  els.summary = document.getElementById('atSummary');
  els.findings = document.getElementById('atFindings');
  els.table = document.getElementById('atTable');
  els.detail = document.getElementById('atDetail');
  try {
    state.arch = await getJson('data/architecture/core.json');
    const index = await getJson('data/architecture/tests/index.json');
    const insts = await Promise.all(index.games.map((id) => getJson(`data/architecture/tests/${id}.json`).catch(() => null)));
    state.games = insts.filter(Boolean).map((inst) => ({ inst, r: checkInstance(state.arch, inst) }));
    state.summary = await getJson('data/architecture/tests/summary.json').catch(() => null);
  } catch (e) {
    els.table.innerHTML = '<tbody><tr><td>Could not load the test games.</td></tr></tbody>';
    return;
  }
  const q = new URLSearchParams(location.search).get('game');
  const qi = state.games.findIndex((g) => g.inst.id === q);
  if (qi >= 0) state.open = qi;
  drawSummary();
  drawFindings();
  wire();
  render();
}

start();
