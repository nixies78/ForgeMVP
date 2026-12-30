/**
 * local-problems.mjs - the dashboard on this computer only, on saved records, to try the Problems page (2026-12-30).
 *   node buildloop/tools/local-problems.mjs [folder] [port]      default: .local/tracking/problems-page and 8822
 * The folder may hold builds.json (saved from /api/builds), examples.json and ai-answers.json; what is clicked on the page is kept in <folder>/db.
 * It never connects to the live service. It needs no PIN: a throwaway one is made up at each start and used here, so it answers only this computer's
 * own browser (127.0.0.1, and changes only from its own pages).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { createApp } from '../src/app.mjs';
import { createPgStore } from '../src/pg-store.mjs';
import { migrate } from '../src/migrate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const dir = path.resolve(process.argv[2] || path.join(ROOT, '.local', 'tracking', 'problems-page')), port = Number(process.argv[3]) || 8822, HOSTS = [`127.0.0.1:${port}`, `localhost:${port}`];
const db = new PGlite(path.join(dir, 'db'));
const store = await createPgStore({ pool: { async query(sql, params) { if (!params || !params.length) { const r = await db.exec(sql); return r[r.length - 1] || { rows: [] }; } return db.query(sql, params); }, async end() { await db.close(); } } });
await migrate(store);
const read = (f) => (fs.existsSync(path.join(dir, f)) ? JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) : null);

/* Saved builds: added once, by their own codes. A saved stage has only its length, so it starts with its build. */
let added = 0;
for (const [file, example] of [['builds.json', false], ['examples.json', true]]) for (const b of (read(file) || { builds: [] }).builds) {
  if (await store.get('builds', b.build_code)) continue;
  if (!await store.get('games', b.game_id)) await store.insert('games', { game_id: b.game_id, name: b.game, engine: b.engine, created_at: b.started_at });
  await store.insert('builds', { ...b, versions: { ...(b.versions || {}), ...(example ? { example: true } : {}) }, revision_of: null });
  for (const s of b.stages || []) await store.insert('stages', { id: crypto.randomUUID(), build_code: b.build_code, name: s.name, status: s.status, started_at: b.started_at, ended_at: s.minutes == null ? null : new Date(new Date(b.started_at).getTime() + s.minutes * 60000).toISOString(), note: s.note || null });
  for (const p of b.problems || []) await store.insert('problems', { id: p.id, build_code: b.build_code, stage: p.stage, error: p.error, cause: p.cause, fix: p.fix, minutes_lost: p.minutes_lost, created_at: p.created_at || b.started_at });
  added++;
}

const pin = String(crypto.randomInt(1e11, 1e12)), app = createApp({ store, teamCodes: [crypto.randomBytes(24).toString('hex')], dashboardPin: pin });
let cookie = '', until = 0;
/** Signs in with the made-up PIN through the app's own sign-in, and again before it runs out. */
async function signedIn() {
  if (Date.now() < until) return cookie;
  const req = Object.assign(new (await import('node:stream')).PassThrough(), { method: 'POST', url: '/api/dash/login', headers: { host: HOSTS[0] }, socket: { remoteAddress: '127.0.0.1' } }); let head = {};
  const done = new Promise((ok) => { app.handle(req, { writeHead(_, h) { head = h; }, end: ok }); }); req.end(JSON.stringify({ pin })); await done;
  cookie = String(head['Set-Cookie']).split(';')[0]; until = Date.now() + 11 * 3600000; return cookie;
}
/* The bar on every page served here, so this copy is never taken for the online dashboard. Added on the way out: the pages themselves don't change. */
/* Its address is kept in the folder (live-address.txt), not here: this file is public. */
const LIVE = (() => { try { return fs.readFileSync(path.join(dir, 'live-address.txt'), 'utf8').trim(); } catch { return ''; } })();
const BAR = `<style>#practice-copy{position:fixed;top:0;left:0;right:0;z-index:2147483647;box-sizing:border-box;padding:9px 16px;background:#ffd23f;color:#1a1400;border-bottom:3px solid #1a1400;font:600 15px/1.4 system-ui,"Segoe UI",sans-serif;text-align:center}#practice-copy a{color:#1a1400;text-decoration:underline;font-weight:800}
html{padding-top:var(--practice,44px)!important;scroll-padding-top:var(--practice,44px)}header,#drawer,#lightbox{top:var(--practice,44px)!important}</style>
<div id="practice-copy" role="note">Practice copy on this PC. Only 7 saved runs. Your real data is on the ${LIVE ? `<a href="${LIVE}">online dashboard</a>` : 'online dashboard'}.</div>
<script>(()=>{const b=document.getElementById('practice-copy'),f=()=>document.documentElement.style.setProperty('--practice',b.offsetHeight+'px');f();addEventListener('resize',f);document.title='PRACTICE COPY: '+document.title})()</script>`;
/** Puts the bar straight after <body> in any page the app sends. */
function withBar(res) {
  const head = res.writeHead.bind(res), end = res.end.bind(res); let page = false;
  res.writeHead = (code, h = {}) => { page = String(h['Content-Type'] || '').startsWith('text/html'); if (page) { h = { ...h }; delete h['Content-Length']; } return head(code, h); };
  res.end = (body, ...rest) => end(page && body ? String(body).replace(/<body[^>]*>/i, (m) => m + BAR) : body, ...rest);
  return res;
}
const server = http.createServer(async (req, res) => {
  const from = req.headers.origin, no = (m) => { res.writeHead(403, { 'Content-Type': 'text/plain' }); res.end(m); };
  if (!HOSTS.includes(req.headers.host)) return no('This copy only answers on this computer.');
  if ((from && !HOSTS.some((h) => from === `http://${h}`)) || ['cross-site', 'same-site'].includes(req.headers['sec-fetch-site']) && req.method !== 'GET') return no('Only its own pages may change anything.');
  if (req.url === '/') { res.writeHead(302, { Location: '/problems.html' }); return res.end(); }
  req.headers.cookie = await signedIn(); app.handle(req, withBar(res));
});
const call = async (url, body) => { const r = await fetch(`http://127.0.0.1:${port}${url}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); return r.json(); };
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is taken. Nothing was started.` : e.message); process.exit(1); });
server.listen(port, '127.0.0.1', async () => { const ai = read('ai-answers.json'); console.log(`${added} builds added. AI answers: ${ai ? JSON.stringify(await call('/api/dash/problem-ai', ai)) : 'no file'}`); console.log(`Problems page on http://127.0.0.1:${port}/`); });
