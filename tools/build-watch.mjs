#!/usr/bin/env node
/**
 * build-watch.mjs - a live panel for the build loop on this machine (2026-12-14).
 *
 *   node tools/build-watch.mjs [--port 8812]      then open http://localhost:8812/
 *
 * Reads the live build loop's /api/builds every few seconds through this local server, which adds the team code from
 * .local/buildloop.code (so the code never reaches the browser), and shows the builds newest first: stages with their
 * times, every problem as it lands (automatic ones marked), assets, and the session metrics. The deployed builds page
 * (<build loop>/builds.html) shows the same rows but does not refresh itself. Zero dependencies; local only.
 *
 * Since 15 Dec 2026 it also serves the build loop's own pages from buildloop/public (runs.html: runs side by side;
 * upgrades.html: the upgrades log; builds.html; library.html) and passes their /api calls through with the team code,
 * so no code is asked for here. Until the build loop is redeployed with tools 1.2.0, /api/upgrades answers with the seed
 * (support/upgrades/seed.json), read-only.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = JSON.parse(fs.readFileSync(path.join(root, 'public', 'buildloop.json'), 'utf8')).url.replace(/\/+$/, '');
const codeFile = path.join(root, '.local', 'buildloop.code');
const code = (process.env.BUILDLOOP_TEAM_CODE || (fs.existsSync(codeFile) ? fs.readFileSync(codeFile, 'utf8') : '')).trim();
const i = process.argv.indexOf('--port');
const port = i > 0 ? Number(process.argv[i + 1]) : 8812;

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Forge builds (live)</title><style>
:root{color-scheme:light dark;--line:#8884;--auto:#7a7aff;--bad:#d9534f;--ok:#3c9a5f}
body{font:14px/1.45 system-ui,"Segoe UI",sans-serif;margin:1.2rem;max-width:1200px}
h1{font-size:1.25rem;margin:0 0 .3rem} .muted{opacity:.7} .build{border:1px solid var(--line);border-radius:8px;padding:.8rem 1rem;margin:.8rem 0}
.head{display:flex;flex-wrap:wrap;gap:.4rem 1.2rem;align-items:baseline} .code{font-weight:600;font-family:ui-monospace,monospace}
.running{color:var(--ok);font-weight:600} .stages{margin:.5rem 0;display:flex;flex-wrap:wrap;gap:.35rem}
.st{border:1px solid var(--line);border-radius:999px;padding:.05rem .55rem;font-size:12px} .st.open{border-color:var(--ok)} .st.failed{border-color:var(--bad)}
.p{border-top:1px solid var(--line);padding:.35rem 0;display:grid;grid-template-columns:7rem 1fr;gap:.6rem}
.tag{font-size:11px;border-radius:4px;padding:0 .35rem;border:1px solid var(--line);white-space:nowrap;align-self:start}
.tag.auto{border-color:var(--auto)} .tag.metrics{border-color:var(--ok)} .fix{opacity:.8;font-size:13px} pre{white-space:pre-wrap;font-size:12px;margin:.3rem 0 0}
details>summary{cursor:pointer} .new{animation:hl 3s ease-out} @keyframes hl{from{background:#ffd70055}to{background:transparent}}
</style></head><body>
<nav style="margin-bottom:.4rem"><b>Live</b> · <a href="runs.html">Runs side by side</a> · <a href="upgrades.html">Upgrades log</a> · <a href="builds.html">Builds</a> · <a href="library.html">Asset library</a></nav>
<h1>Forge builds <span class="muted">(live, every 5 s)</span></h1>
<p id="msg" class="muted">Loading...</p><div id="list"></div>
<script>
const seen = new Set(); let first = true;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const kind = (p) => p.stage === 'metrics' ? 'metrics' : /recorded automatically/.test(p.cause || '') ? (p.cause.split(' ')[0]) : 'agent';
function metrics(p){ try { const m = JSON.parse(p.cause); const t = m.tokens || {};
  return '<pre>models ' + esc(Object.entries(m.models||{}).map(([k,v])=>k+' x'+v).join(', ')) + '\\nworking ' + Math.round((m.working_seconds||0)/60) + ' min, waiting for the person ' + Math.round((m.waiting_seconds||0)/60) + ' min, session ' + Math.round((m.session_seconds||0)/60) + ' min\\ntokens out ' + (t.output||0) + ', in ' + (t.input||0) + ', cache read ' + (t.cache_read||0) + '\\nmessages from the person ' + (m.prompts||0) + ', failed tool calls ' + (m.tool_errors||0) + ', assets ' + (m.assets_recorded||0) + '\\nverse files ' + esc((m.verse_files_written||[]).join(', ')) + '\\ntools ' + esc(Object.entries(m.tool_calls||{}).map(([k,v])=>k.replace(/^mcp__/,'')+' '+v).join(', ')) + '</pre>'; } catch { return '<pre>' + esc(p.cause) + '</pre>'; } }
async function tick(){
  try {
    const r = await fetch('api/builds', { cache: 'no-store' }); const j = await r.json();
    if (!r.ok) throw new Error(j.error || r.status);
    const builds = j.builds.sort((a,b) => new Date(b.started_at) - new Date(a.started_at)).slice(0, 15);
    document.getElementById('list').innerHTML = builds.map((b, n) => {
      const probs = b.problems.map((p, k) => { const id = b.build_code + ':' + k; const fresh = !first && !seen.has(id); seen.add(id); const kd = kind(p);
        return '<div class="p' + (fresh ? ' new' : '') + '"><span class="tag ' + (kd === 'metrics' ? 'metrics' : kd === 'agent' ? '' : 'auto') + '">' + esc(kd) + (p.stage ? ' · ' + esc(p.stage) : '') + '</span><div>' + esc(p.error) +
        (kd === 'metrics' ? metrics(p) : (p.cause && kd === 'agent' ? '<div class="fix">cause: ' + esc(p.cause) + '</div>' : '') + (p.fix ? '<div class="fix">fix: ' + esc(p.fix) + '</div>' : '')) + (p.minutes_lost ? ' <span class="muted">(' + p.minutes_lost + ' min)</span>' : '') + '</div></div>'; }).join('');
      const auto = b.problems.filter((p) => kind(p) !== 'agent').length;
      return '<div class="build"><div class="head"><span class="code">' + esc(b.build_code) + '</span><span>' + esc(b.game) + ' <span class="muted">' + esc(b.game_id) + ' rev ' + b.revision_no + '</span></span><span>' + esc(b.harness || '?') + ' / ' + esc(b.model || '?') + '</span><span class="muted">' + esc(b.started_at.replace('T',' ').slice(0,19)) + ' UTC</span>' +
        (b.status === 'running' ? '<span class="running">running</span>' : '<span>' + esc(b.outcome) + (b.minutes != null ? ' · ' + b.minutes + ' min' : '') + '</span>') + (b.rating ? '<span>rating ' + esc(b.rating) + '</span>' : '') + '</div>' +
        '<div class="stages">' + b.stages.map((s) => '<span class="st ' + esc(s.status) + '">' + esc(s.name) + (s.minutes != null ? ' ' + s.minutes + 'm' : s.status === 'open' ? ' …' : '') + '</span>').join('') + '</div>' +
        '<details' + (b.status === 'running' || n === 0 ? ' open' : '') + '><summary>' + b.problems.length + ' problems (' + auto + ' automatic)</summary>' + probs + '</details></div>'; }).join('');
    document.getElementById('msg').textContent = 'Updated ' + new Date().toLocaleTimeString() + ' · ' + j.builds.length + ' builds in all';
    first = false;
  } catch (e) { document.getElementById('msg').textContent = 'Could not load: ' + e.message; }
}
tick(); setInterval(tick, 5000);
</script></body></html>`;

const PAGES = path.join(root, 'buildloop', 'public');
const SEED = path.join(root, 'support', 'upgrades', 'seed.json');
const sendJson = (res, status, body, extra = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
const readBody = (req) => new Promise((resolve) => { const parts = []; req.on('data', (c) => parts.push(c)); req.on('end', () => resolve(Buffer.concat(parts))); });

/** The seed, shaped like the live log, for before the redeploy. */
function seedUpgrades() {
  const { entries } = JSON.parse(fs.readFileSync(SEED, 'utf8'));
  return { upgrades: entries.map((e, i) => ({ upgrade_id: `seed-${i + 1}`, problems: [], history: [], ...e })) };
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) {
    if (!code) return sendJson(res, 500, { error: 'no team code in .local/buildloop.code' });
    try {
      const body = req.method === 'POST' ? await readBody(req) : undefined;
      const r = await fetch(`${base}${url.pathname}${url.search}`, { method: req.method, headers: { Authorization: `Bearer ${code}`, 'Content-Type': 'application/json' }, body });
      if (r.status === 404 && req.method === 'GET' && url.pathname === '/api/upgrades' && fs.existsSync(SEED)) return sendJson(res, 200, seedUpgrades(), { 'X-Forge-Seed': '1' });
      return sendJson(res, r.status, await r.text());
    } catch (e) { return sendJson(res, 502, { error: e.message }); }
  }
  const page = url.pathname.match(/^\/(runs|upgrades|builds|library)\.html$/);
  if (page) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    return res.end(fs.readFileSync(path.join(PAGES, `${page[1]}.html`), 'utf8'));
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(PAGE);
}).listen(port, '127.0.0.1', () => console.log(`Live builds panel: http://localhost:${port}/  (runs side by side: /runs.html, upgrades log: /upgrades.html)`));
