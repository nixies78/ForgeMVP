/* The admin Test runs report: lists the runs saved by tools/autotest.mjs and shows one run game by game. */
const body = document.getElementById('trBody');
const statusEl = document.getElementById('trStatus');
const runBtn = document.getElementById('trRun');
const judgeBox = document.getElementById('trJudge');
const liveBtn = document.getElementById('trLive');
const benchBtn = document.getElementById('trBench');
let picked = new URLSearchParams(location.search).get('run') || '';
/* Read-only mode: the hosted site has no runs of its own, so it shows the copy published from the developer computer. */
let published = null;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (n, suffix = '') => (n === null || n === undefined ? '-' : `${n}${suffix}`);
const when = (iso) => { try { return new Date(iso).toLocaleString(); } catch { return iso || ''; } };
const money = (n) => (typeof n === 'number' ? `$${n.toFixed(2)}` : '-');

async function getJson(url, opts) {
  const r = await fetch(url, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}

function card(value, label) { return `<div class="tr-card"><b>${esc(value)}</b><span>${esc(label)}</span></div>`; }

function summaryCards(s) {
  if (!s) return '';
  return `<div class="tr-cards">${[
    card(num(s.avgPages), 'pages to the document (average)'),
    card(num(s.avgClicks), 'clicks to the document (average)'),
    card(num(s.avgQuestionPages), 'question pages after the review'),
    card(num(s.precision, '%'), 'confident answers that were right'),
    card(num(s.confidentWrong), 'confident answers that were wrong'),
    card(num(s.kindMatchRate !== undefined && s.kindMatchRate !== null ? s.kindMatchRate : s.packMatchRate, '%'), 'right kind of game picked'),
    card(`${num(s.reachedDocument)} of ${num(s.games)}`, 'reached the document'),
    card(num(s.avgSeconds, ' s'), 'time to the document (average)')
  ].join('')}</div>`;
}

function list(items) { return items && items.length ? `<ul>${items.map((x) => `<li>${esc(typeof x === 'string' ? x : JSON.stringify(x))}</li>`).join('')}</ul>` : ''; }

function gameRows(games) {
  return `<table class="tr-table"><thead><tr><th>Game</th><th>Pages</th><th>Clicks</th><th>Confident right / wrong</th><th>Pack</th><th>Judge and notes</th></tr></thead><tbody>${games.map((g) => {
    const rv = g.review || {};
    const wrong = (rv.wrongList || []).map((w) => `${w.key}: got ${w.got}, want ${w.want}`);
    const j = g.judge || {};
    return `<tr><td><b>${esc(g.name || g.id)}</b>${g.spot ? '<div class="tr-small">key to spot-check</div>' : ''}</td>
      <td>${g.stuck ? `<span class="tr-bad">stuck</span>` : num(g.pageCount)}</td><td>${num(g.clicks)}</td>
      <td>${rv.tiles ? `${rv.right} / ${rv.wrong}` : '-'}${wrong.length ? `<div class="tr-small">${list(wrong)}</div>` : ''}</td>
      <td>${rv.packMatch === null || rv.packMatch === undefined ? '-' : rv.packMatch ? 'match' : '<span class="tr-bad">no match</span>'}</td>
      <td>${j.docFit ? `document: ${esc(j.docFit)}. ` : ''}${esc(j.summary || '')}${g.stuck ? `<div class="tr-bad tr-small">${esc(g.stuck)}</div>` : ''}${j.questionIdeas && j.questionIdeas.length ? `<div class="tr-small">Question ideas:${list(j.questionIdeas)}</div>` : ''}${j.confusing && j.confusing.length ? `<div class="tr-small">Confusing:${list(j.confusing)}</div>` : ''}</td></tr>`;
  }).join('')}</tbody></table>`;
}

/* The review-screen benchmark (tools/review-bench.mjs, 2026-12-21): every tile on "Here's your game" scored against an answer key. */
function pctCell(x) { return x === null || x === undefined ? '-' : `${x}%`; }
function benchReport(r) {
  const s = r.summary || {};
  const cards = `<div class="tr-cards">${[
    card(pctCell(s.precision), 'ticked tiles that were right'),
    card(num(s.confidentWrong), 'ticked tiles that were wrong'),
    card(pctCell(s.kindMatchRate), 'right kind of game'),
    card(pctCell(s.kindFamilyRate), 'right family of kinds'),
    card(num(s.tilesPerGame), 'tiles a game'),
    card(num(s.askedPerGame), 'questions still asked a game (full depth)'),
    card(num(s.avgAiSeconds, ' s'), 'AI wait a game'),
    card(`${num(s.games)}`, `games (${r.set})`)
  ].join('')}</div>`;
  const table = (title, obj, cols) => {
    const rows = Object.entries(obj || {});
    if (!rows.length) return '';
    return `<h3>${esc(title)}</h3><table class="tr-table"><thead><tr><th></th>${cols.map((c) => `<th>${esc(c[0])}</th>`).join('')}</tr></thead><tbody>${rows.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td>${cols.map((c) => `<td>${c[1](v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  };
  const byTile = table('By tile', r.tiles, [['Shown', (v) => num(v.shown)], ['Right', (v) => num(v.right)], ['Wrong', (v) => num(v.wrong)], ['No key', (v) => num(v.unkeyed)], ['Precision', (v) => pctCell(v.precision)]]);
  const byFam = table('By kind family', r.families, [['Games', (v) => num(v.games)], ['Kind right', (v) => pctCell(v.kindRate)], ['Tile precision', (v) => pctCell(v.precision)]]);
  const byPlat = table('By platform', r.platforms, [['Games', (v) => num(v.games)], ['Kind right', (v) => pctCell(v.kindRate)], ['Tile precision', (v) => pctCell(v.precision)]]);
  const worst = (r.worst || []).length ? `<h3>Most common misses</h3><table class="tr-table"><thead><tr><th>Tile</th><th>Said</th><th>Key</th><th>Games</th></tr></thead><tbody>${r.worst.slice(0, 25).map((w) => `<tr><td>${esc(w.tile)}</td><td>${esc([].concat(w.got).join(', '))}</td><td>${esc([].concat(w.want).join(', '))}</td><td>${esc(w.games.length)}: ${esc(w.games.slice(0, 6).join(', '))}</td></tr>`).join('')}</tbody></table>` : '';
  const kinds = (r.games || []).filter((g) => g.review && g.review.packMatch === false);
  const wrongKinds = kinds.length ? `<h3>Wrong kind of game (${kinds.length})</h3><table class="tr-table"><thead><tr><th>Game</th><th>Words</th><th>Picked</th><th>Key</th></tr></thead><tbody>${kinds.slice(0, 60).map((g) => `<tr><td>${esc(g.name)}</td><td class="tr-small">${esc(g.description || '')}</td><td>${esc(g.review.packGot)}</td><td>${esc(g.review.packWant)}</td></tr>`).join('')}</tbody></table>` : '';
  return cards + byTile + byFam + byPlat + worst + wrongKinds;
}

async function showRun(id) {
  picked = id;
  const r = published ? (published.runs.find((x) => x.id === id) || null) : await getJson(`/api/test-runs/${encodeURIComponent(id)}`);
  if (!r) throw new Error('No such run.');
  const el = document.getElementById('trDetail');
  if (r.kind === 'review-bench') { el.innerHTML = `<h2>Review-screen benchmark ${esc(r.id)}</h2><p class="tr-small">${esc(when(r.startedAt))} - model ${esc(r.model)} via ${esc(r.provider)} - estimated cost ${money(r.estimatedCostUsd)}. Every tile on "Here's your game" against the game's answer key (tools/review-bench.mjs).</p>${benchReport(r)}`; el.scrollIntoView({ block: 'start' }); return; }
  el.innerHTML = `<h2>Run ${esc(r.id)}</h2><p class="tr-small">${esc(when(r.startedAt))} - ${r.source === 'live' ? '<b>live check</b> on the hosted site, ' : ''}model ${esc(r.model)}, judge ${esc(r.judgeModel)}, via ${esc(r.provider)} - estimated cost ${money(r.estimatedCostUsd)} (${esc(r.costNote || '')})</p>${summaryCards(r.summary)}${gameRows(r.games || [])}`;
  el.scrollIntoView({ block: 'start' });
}

function trend(runs) {
  const pts = runs.filter((r) => r.kind !== 'review-bench' && r.summary && typeof r.summary.precision === 'number' && r.summary.games > 3).slice(0, 12).reverse();
  if (pts.length < 2) return '';
  return `<h2>Accuracy over time</h2><div class="tr-spark" title="Confident answers right, oldest to newest">${pts.map((r) => `<i style="height:${Math.max(4, r.summary.precision)}%" title="${esc(when(r.startedAt))}: ${r.summary.precision}%"></i>`).join('')}</div>`;
}

async function render() {
  let data;
  if (published) data = { runs: published.runs, running: false };
  else {
    try { data = await getJson('/api/test-runs'); } catch (e) {
      /* Not this computer: show the published copy, read-only. */
      try { published = await getJson('data/test-runs.json'); } catch { throw e; }
      data = { runs: published.runs, running: false };
    }
  }
  const runs = data.runs || [];
  const readOnly = Boolean(published);
  runBtn.hidden = readOnly; judgeBox.parentElement.hidden = readOnly; liveBtn.hidden = readOnly; if (benchBtn) benchBtn.hidden = readOnly;
  if (readOnly) statusEl.textContent = `Read-only. These results come from runs on the developer computer, published ${when(published.publishedAt)}. A live check plays the hosted site's own AI; the other runs use a local copy.`;
  runBtn.disabled = !!data.running; liveBtn.disabled = !!data.running; if (benchBtn) benchBtn.disabled = !!data.running;
  if (!readOnly) statusEl.textContent = data.running ? `A run is going (started ${when(data.startedAt)}). This page refreshes itself.` : '';
  body.innerHTML = `${runs.length ? `${trend(runs)}<h2>All runs</h2><table class="tr-table"><thead><tr><th>When</th><th>Where and model</th><th>Games</th><th>Avg pages</th><th>Avg clicks</th><th>Right</th><th>Wrong</th><th>Est. cost</th><th></th></tr></thead><tbody>${runs.map((r) => {
    const s = r.summary || {};
    return `<tr class="${r.id === picked ? 'is-pick' : ''}"><td>${esc(when(r.startedAt))}${r.status && r.status !== 'done' ? `<div class="tr-small">${esc(r.status)}</div>` : ''}</td><td>${r.kind === 'review-bench' ? `review screen (${esc(r.set)}): ` : r.source === 'live' ? 'live: ' : 'local: '}${esc(r.model)}</td><td>${num(s.games)}</td><td>${num(s.avgPages)}</td><td>${num(s.avgClicks)}</td><td>${num(s.precision, '%')}</td><td>${num(s.confidentWrong)}</td><td>${money(r.estimatedCostUsd)}</td><td><button class="tr-link" data-run="${esc(r.id)}" type="button">Open</button></td></tr>`;
  }).join('')}</tbody></table>` : '<p class="tr-small">No runs yet. Press Run tests.</p>'}<div id="trDetail"></div>`;
  body.querySelectorAll('[data-run]').forEach((b) => b.addEventListener('click', () => showRun(b.dataset.run).catch((e) => { statusEl.textContent = e.message; })));
  if (picked) showRun(picked).catch(() => {});
  return data.running;
}

runBtn.addEventListener('click', async () => {
  runBtn.disabled = true;
  try {
    await getJson('/api/test-runs/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ games: 'all', judge: judgeBox.checked }) });
    statusEl.textContent = 'Started. A full run takes about half an hour.';
  } catch (e) {
    statusEl.textContent = e.message;
    runBtn.disabled = false;
  }
});

liveBtn.addEventListener('click', async () => {
  liveBtn.disabled = true;
  try {
    await getJson('/api/test-runs/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ games: 'all', judge: judgeBox.checked, live: true }) });
    statusEl.textContent = 'Live check started: six games through the hosted site. It takes about five minutes.';
  } catch (e) { statusEl.textContent = e.message; liveBtn.disabled = false; }
});

if (benchBtn) benchBtn.addEventListener('click', async () => {
  benchBtn.disabled = true;
  try {
    await getJson('/api/test-runs/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bench: true }) });
    statusEl.textContent = 'Review-screen benchmark started: 100 games, a few minutes.';
  } catch (e) { statusEl.textContent = e.message; benchBtn.disabled = false; }
});

let timer = null;
async function tick() {
  let running = false;
  try { running = await render(); } catch (e) { body.innerHTML = `<p class="tr-bad">Test runs are only available on the computer the site runs on (${esc(e.message)}).</p>`; runBtn.disabled = true; return; }
  clearTimeout(timer);
  timer = setTimeout(tick, running ? 20000 : 120000);
}
tick();
