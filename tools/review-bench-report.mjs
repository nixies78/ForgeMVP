/**
 * The review-screen benchmark's report as one HTML page (2026-12-21): the newest top-100 run of each model side by side, accuracy
 * by tile, by kind family and by platform, the worst misses, the wrong kinds, the 629-game kind check, and the top-100 list itself.
 *
 *   node tools/review-bench-report.mjs <out.html> [--notes notes.html]
 *
 * It reads the runs saved by tools/review-bench.mjs (.local/test-runs/bench-*.json). Re-run it after a new run (a DeepSeek run, say)
 * and the page has that model too. Results only: no key, host or prompt.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KIND_BY_ID, FAMILIES } from '../public/js/route/kinds.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNS_DIR = path.join(root, '.local', 'test-runs');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pc = (x) => (x === null || x === undefined ? '–' : `${x}%`);
const FAMILY_NAME = new Map(FAMILIES.map((f) => [f.id, f.name]));
const kindName = (id) => (KIND_BY_ID.get(id) || {}).name || id || '–';

export function loadBenchRuns(dir = RUNS_DIR) {
  let names = [];
  try { names = fs.readdirSync(dir).filter((f) => /^bench-.*\.json$/.test(f)); } catch { return []; }
  return names.map((f) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return null; } })
    .filter((r) => r && r.status === 'done' && r.summary && r.summary.games >= 10)
    .sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
}

/** The newest run of each model for a set. */
function newestByModel(runs, set) {
  const seen = new Map();
  for (const r of runs) if (r.set === set && !seen.has(r.model)) seen.set(r.model, r);
  return [...seen.values()];
}

export function renderReport({ runs, top, notes = '' }) {
  const models = newestByModel(runs, 'top100');
  const wide = newestByModel(runs, 'kinds629');
  const tileNames = [...new Set(models.flatMap((r) => Object.keys(r.tiles || {})))].sort((a, b) => (models[0].tiles[b] || {}).shown - (models[0].tiles[a] || {}).shown || 0);
  const head = (r) => `${esc(r.model)}<div class="small">${r.summary.games} games</div>`;
  const summaryRows = [
    ['Ticked tiles that were right', (s) => pc(s.precision)],
    ['Ticked tiles that were wrong', (s) => s.confidentWrong],
    ['Right kind of game', (s) => pc(s.kindMatchRate)],
    ['Right family of kinds', (s) => pc(s.kindFamilyRate)],
    ['Tiles a game', (s) => s.tilesPerGame],
    ['Questions still asked a game (full depth)', (s) => s.askedPerGame],
    ['AI wait a game', (s) => `${s.avgAiSeconds} s`],
    ['AI calls that failed', (s) => s.aiFailures]
  ];
  const famKeys = [...new Set(models.flatMap((r) => Object.keys(r.families || {})))];
  const main = models[0];
  const wrongKinds = main ? (main.games || []).filter((g) => g.kindWant && g.kindGot !== g.kindWant) : [];
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Forge: how accurate is "Here's your game"?</title>
<style>
:root { --ink:#1d2330; --muted:#5b6475; --line:#d9dde5; --bg:#f6f7f9; --card:#fff; --good:#1e7a46; --bad:#a1321c; --warn:#a15c00; }
* { box-sizing: border-box; } body { margin:0; font:15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; color:var(--ink); background:var(--bg); }
main { max-width: 1120px; margin: 0 auto; padding: 32px 24px 64px; } h1 { font-size: 28px; margin: 0 0 6px; } h2 { font-size: 20px; margin: 34px 0 10px; } h3 { font-size: 16px; margin: 22px 0 8px; }
p.lead { color: var(--muted); max-width: 75ch; } .small { font-size: 12.5px; color: var(--muted); font-weight: 400; }
table { border-collapse: collapse; width: 100%; background: var(--card); border: 1px solid var(--line); margin-bottom: 8px; }
th, td { text-align: left; padding: 6px 10px; border-bottom: 1px solid var(--line); vertical-align: top; font-variant-numeric: tabular-nums; } th { background: #eef1f6; font-size: 13px; }
td.bad { color: var(--bad); font-weight: 600; } td.ok { color: var(--good); font-weight: 600; } .card { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 12px 16px; margin-bottom: 10px; }
.cols { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; } .cols table { font-size: 13px; } img.shot { max-width: 560px; width: 100%; border: 1px solid var(--line); border-radius: 8px; }
@media (max-width: 860px) { .cols { grid-template-columns: 1fr; } }
</style></head><body><main>
<h1>How accurate is "Here's your game"?</h1>
<p class="lead">Every answer the guide fills in for the creator, checked against an answer key, for 100 well-known games: 34 console, 33 PC and 33 mobile, across all 15 families of kinds. The run types the creator's words and makes the same AI calls as the page. It works out the same answers, so it needs no browser and costs pennies a run. Keys were written by Claude Opus (via GenMedia); where the guide has a hand-written sheet for a game, the sheet wins. The Fortnite setup tile has no key and is not scored.</p>
${notes}
<h2>By model</h2>
<table><thead><tr><th></th>${models.map((r) => `<th>${head(r)}</th>`).join('')}</tr></thead><tbody>
${summaryRows.map(([label, f]) => `<tr><td>${esc(label)}</td>${models.map((r) => `<td>${esc(f(r.summary))}</td>`).join('')}</tr>`).join('\n')}
</tbody></table>
${wide.length ? `<p class="small">Wider kind check, 629 games typed as "a game like &lt;title&gt;": ${wide.map((r) => `${esc(r.model)}: right kind ${pc(r.summary.kindMatchRate)}, right family ${pc(r.summary.kindFamilyRate)}`).join('; ')}. The kinds in that list were judged by reviewers, some only as a rough fit, so this is a floor.</p>` : ''}
<h2>By tile</h2>
<table><thead><tr><th>Tile</th>${models.map((r) => `<th>${esc(r.model)}<div class="small">shown · right · wrong · precision</div></th>`).join('')}</tr></thead><tbody>
${tileNames.map((t) => `<tr><td><b>${esc(t)}</b></td>${models.map((r) => { const x = (r.tiles || {})[t]; return x ? `<td class="${x.precision !== null && x.precision < 80 ? 'bad' : ''}">${x.shown} · ${x.right} · ${x.wrong} · ${pc(x.precision)}</td>` : '<td>–</td>'; }).join('')}</tr>`).join('\n')}
</tbody></table>
<h2>By kind family and platform${main ? ` (${esc(main.model)})` : ''}</h2>
<table><thead><tr><th>Family</th>${models.map((r) => `<th>${esc(r.model)}<div class="small">games · kind right · tile precision</div></th>`).join('')}</tr></thead><tbody>
${famKeys.map((f) => `<tr><td>${esc(FAMILY_NAME.get(f) || f)}</td>${models.map((r) => { const x = (r.families || {})[f]; return x ? `<td>${x.games} · ${pc(x.kindRate)} · ${pc(x.precision)}</td>` : '<td>–</td>'; }).join('')}</tr>`).join('\n')}
${main ? Object.entries(main.platforms || {}).map(([p, x]) => `<tr><td><i>${esc(p)}</i></td>${models.map((r) => { const y = (r.platforms || {})[p]; return y ? `<td>${y.games} · ${pc(y.kindRate)} · ${pc(y.precision)}</td>` : '<td>–</td>'; }).join('')}</tr>`).join('\n') : ''}
</tbody></table>
${main ? `<h2>Most common wrong tiles (${esc(main.model)})</h2>
<table><thead><tr><th>Tile</th><th>The page said</th><th>The key says</th><th>Games</th></tr></thead><tbody>
${(main.worst || []).slice(0, 30).map((w) => `<tr><td>${esc(w.tile)}</td><td>${esc([].concat(w.got).join(', '))}</td><td>${esc([].concat(w.want).join(', '))}</td><td>${w.games.length}: ${esc(w.games.slice(0, 5).join(', '))}</td></tr>`).join('\n')}
</tbody></table>
<h2>Wrong kind of game (${wrongKinds.length} of ${main.summary.games}, ${esc(main.model)})</h2>
<table><thead><tr><th>Game</th><th>Words typed</th><th>Picked</th><th>Key</th></tr></thead><tbody>
${wrongKinds.map((g) => `<tr><td>${esc(g.name)}</td><td class="small">${esc(g.description)}</td><td>${esc(kindName(g.kindGot))}</td><td>${esc(kindName(g.kindWant))}</td></tr>`).join('\n')}
</tbody></table>` : ''}
<h2>The 100 games</h2>
<p class="small">Each with the words the test types and the kind its key says. Glance over it: anything missing or oddly worded is easy to change in tools/review-bench-keys.mjs.</p>
<div class="cols">${['console', 'pc', 'mobile'].map((p) => `<table><thead><tr><th colspan="2">${p === 'pc' ? 'PC' : p[0].toUpperCase() + p.slice(1)} (${top.games.filter((g) => g.platform === p).length})</th></tr></thead><tbody>${top.games.filter((g) => g.platform === p).map((g) => `<tr><td><b>${esc(g.name)}</b><div class="small">“${esc(g.description)}”</div></td><td class="small">${esc(kindName(g.key.kind))}</td></tr>`).join('')}</tbody></table>`).join('')}</div>
<h2>Re-running it</h2>
<div class="card"><code>node tools/review-bench.mjs</code> (100 games on the app's default GenMedia model, about $0.30), <code>--model claude-sonnet-4-6 --limit 30</code>, <code>--set kinds629</code> (kind only, 629 games), or <code>--model deepseek</code> once a key for it is set as <code>FORGE_BENCH_OPENROUTER_KEY</code>. The admin Test runs page has a button for it and opens each run's report. Then <code>node tools/review-bench-report.mjs &lt;page.html&gt;</code> rebuilds this page.</div>
</main></body></html>
`;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/review-bench-report.mjs')) {
  const out = process.argv[2];
  if (!out) { console.error('usage: node tools/review-bench-report.mjs <out.html> [--notes notes.html]'); process.exit(2); }
  const ni = process.argv.indexOf('--notes');
  const notes = ni > 0 ? fs.readFileSync(process.argv[ni + 1], 'utf8') : '';
  const top = JSON.parse(fs.readFileSync(path.join(root, 'tests', 'bench', 'top100.json'), 'utf8'));
  fs.writeFileSync(out, renderReport({ runs: loadBenchRuns(), top, notes }));
  console.log(`wrote ${out}`);
}
