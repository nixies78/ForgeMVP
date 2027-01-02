/**
 * app.mjs - the HTTP side of the build feedback loop: MCP endpoint, a few JSON routes, the feedback and builds pages, the
 * build kit. A plain node:http handler with no dependency. All configuration comes from the caller (server.mjs reads the
 * environment), so nothing here names a host, a project or a key.
 *
 * Who may do what:
 *   team code (Authorization: Bearer <code>, or X-Team-Code):  /mcp, /api/builds, /api/games, /api/changes, /api/library*, /api/upgrades*
 *   view code (BUILDLOOP_VIEW_CODES, short and shared; or the team code): reading /api/builds, /api/upgrades and /api/library,
 *                                                      and adding to or updating the upgrades log from upgrades.html
 *   reporting key (setup.html):  /mcp, and POST /api/run-pictures for runs reported with that same key (adds only, reads nothing)
 *   ForgeBench key (made only by the signed-in dashboard):        the same, but each run names its own group and computer; GET /api/report-check
 *   anyone with the build code:                                  /api/feedback/<code> (read the build's name, send feedback)
 *   dashboard sign-in (DASHBOARD_PIN or SITE_PIN, a session cookie; dash-auth.mjs): /api/dash/*, and the same reads as the view code
 *   anyone:                                                      /healthz, /kit/*, the pages (their data needs the code)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createService, ToolError, KIT_VERSION, TOOLS_VERSION } from './service.mjs';
import { createMcp } from './mcp.mjs';
import { createReportKeys, GROUPS, KEY_GROUPS, cleanName } from './report-key.mjs';
import { LIBRARY_VERSION } from './library.mjs';
import { parseAssetPlan, assetPlanText } from './kit-assets.mjs';
import { createScreenshots, ShotError } from './screenshots.mjs';
import { createDashboard } from './dashboard.mjs';
import { createEarlierRuns } from './earlier-runs.mjs';
import { createDashAuth } from './dash-auth.mjs';
import { createProblemDesk } from './problem-desk.mjs';
import { PARTS, ReviewConflict, viewOf } from './owner-review.mjs';

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const KIT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'kit');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.md': 'text/markdown; charset=utf-8' };
const MAX_BODY = 256 * 1024, MAX_PICTURE = 1100 * 1024;

export function createApp({ store, teamCodes = [], viewCodes = [], publicUrl = '', now, dashboardPin = '', authDelayMs, revokedKeys = [] } = {}) {
  const service = createService(store, { now });
  const sessions = new Map();
  const mcp = createMcp({ service, sessions });
  const codes = teamCodes.map((c) => Buffer.from(String(c))).filter((b) => b.length >= 8);
  /* The view code is a low-security shared code for the pages (Ed, 15 Dec 2026: the data is not private). Any length. */
  const views = viewCodes.map((c) => Buffer.from(String(c).trim())).filter((b) => b.length >= 1);
  const failures = new Map();
  const keys = createReportKeys({ secretParts: teamCodes.slice(0, 1), revoked: revokedKeys });
  const mints = new Map();
  /* Pictures sent with a reporting key, per hour: each key, each address, and all of them together (anyone can make a key). */
  const PICS = { key: 60, ip: 120, all: 300 }, pics = new Map();
  const picsLeft = (who) => {
    const t = Date.now(); if (pics.size > 5000) for (const [k, v] of pics) if (t - v.t >= 3600000) pics.delete(k);
    const slots = who.map(([k, max]) => { let v = pics.get(k); if (!v || t - v.t >= 3600000) pics.set(k, v = { n: 0, t }); return [v, max]; });
    if (slots.some(([v, max]) => v.n >= max)) return false;
    for (const [v] of slots) v.n++; return true;
  };
  const dashboard = createDashboard(store, { now });
  const desk = createProblemDesk(store, { now, upgrades: service.upgrades });
  const earlierRuns = createEarlierRuns(store, { now, service });
  const shots = createScreenshots(store, { now, changed: () => dashboard.clear() });
  const auth = createDashAuth({ pin: dashboardPin, secretParts: teamCodes.slice(0, 1), store, ...(authDelayMs === undefined ? {} : { delayMs: authDelayMs }) });

  /** Everything the review pages show about some builds: what each took, its answer sheet marks, pictures, recordings, and the owner's own review. */
  async function forReview(pick) {
    const [found, show, recs, reviews] = await Promise.all([dashboard.firstBuilds(pick), service.testGames.reader(), service.recordings.all(), service.ownerReviews.all()]);
    return Promise.all(found.map(async (x) => {
      const b = show(x), review = reviews.get(b.code) || viewOf(null);
      const pictures = (await Promise.all(x.runs.map(async (r) => (await shots.list('run', r.code)).map((s) => ({ id: s.id, caption: s.caption, created_at: s.created_at, change: r.change }))))).flat();
      return { code: b.code, game: service.testGames.nameOf(x.versions.test_game) || x.row.game, compare: service.testGames.nameOf(x.versions.test_game) ? x.versions.test_game : x.row.game_id, title: b.title, place: b.place, system: b.system, made_from: b.made_from, forge_version: b.forge_version, forge_date: b.forge_date, model: b.model, effort: b.effort, started_at: b.started_at, status: x.running ? 'running' : b.status, outcome: b.outcome,
        changes: x.changes, first: x.first, total: x.total, sheet: b.score, spec_version: b.spec_version, pictures, recordings: service.recordings.of(recs, b.code), review, changed_since: Boolean(review.signed_off_at && x.last_started > review.signed_off_at) };
    }));
  }

  const givenCode = (req) => { const h = String(req.headers.authorization || ''); return Buffer.from(h.startsWith('Bearer ') ? h.slice(7).trim() : String(req.headers['x-team-code'] || '')); };
  const matches = (list, given) => list.some((c) => c.length === given.length && crypto.timingSafeEqual(c, given));
  const teamOk = (req) => matches(codes, givenCode(req));
  /* A signed-in dashboard session may also read what the view code reads. */
  const viewOk = (req) => teamOk(req) || matches(views, givenCode(req)) || auth.valid(req);
  const clientKey = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const json = (res, status, body, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
    res.end(body === null ? '' : JSON.stringify(body));
  };
  const readBody = (req, max = MAX_BODY) => new Promise((resolve, reject) => {
    let size = 0;
    const parts = [];
    req.on('data', (c) => { size += c.length; if (size > max) { reject(new ToolError('body too large')); req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { resolve(parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {}); } catch { reject(new ToolError('body is not JSON')); } });
    req.on('error', reject);
  });
  const baseUrl = (req) => publicUrl || `${String(req.headers['x-forwarded-proto'] || 'http').split(',')[0]}://${req.headers.host}`;

  /** Writes need a team code (views: the view code will do). Too many wrong ones from one address in a minute are refused for the rest of it. */
  const gate = (req, res, { view = false } = {}) => {
    if (!codes.length && !(view && (views.length || auth.enabled))) { json(res, 503, { error: 'No team code is configured on this server.' }); return false; }
    const key = clientKey(req);
    const f = failures.get(key);
    if (f && f.n >= 20 && Date.now() - f.t < 60000) { json(res, 429, { error: 'Too many wrong codes. Wait a minute.' }); return false; }
    if (view ? viewOk(req) : teamOk(req)) return true;
    failures.set(key, { n: f && Date.now() - f.t < 60000 ? f.n + 1 : 1, t: f && Date.now() - f.t < 60000 ? f.t : Date.now() });
    const sent = givenCode(req).toString().trim();
    json(res, 401, { error: !sent
      ? 'No code was sent with that request (Authorization: Bearer <your key>). Get your personal command from /setup.html and run it.'
      : /^<.*>$|^code$|^your/i.test(sent) ? 'The code sent was a placeholder, not a real key. Get your personal command from /setup.html and run it.'
      : 'That code or key is not recognised: it may be old, cut off, or have extra characters, or an older Forge entry in this folder or profile may be overriding the new one. Get a new command from /setup.html, run it, then run `claude mcp list`.' });
    return false;
  };

  function sendFile(res, file, vars = null) {
    let body = fs.readFileSync(file, 'utf8');
    if (vars) for (const [k, v] of Object.entries(vars)) body = body.split(`{{${k}}}`).join(v);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'text/plain; charset=utf-8', 'Cache-Control': 'no-cache', ...(vars ? { 'Access-Control-Allow-Origin': '*' } : {}) });
    res.end(body);
  }

  async function handle(req, res) {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    try {
      if (p === '/healthz' || p === '/health') return json(res, 200, { ok: true, store: store.kind, tools: TOOLS_VERSION, library: LIBRARY_VERSION });

      if (p === '/mcp') {
        if (req.method === 'GET') return json(res, 405, { error: 'This endpoint takes POST (streamable HTTP).' }, { Allow: 'POST, DELETE' });
        if (req.method === 'DELETE') { sessions.delete(String(req.headers['mcp-session-id'] || '')); return json(res, 200, null); }
        if (req.method !== 'POST') return json(res, 405, { error: 'POST only' });
        /* The team code, or a reporting key (only these tools, with the person and group built in). */
        let identity = null;
        if (!teamOk(req)) {
          const given = givenCode(req).toString();
          identity = /^fr1\./.test(given) ? keys.verify(given) : null;
          if (!identity && !gate(req, res)) return;
        }
        const out = await mcp.handle(await readBody(req), { sessionId: String(req.headers['mcp-session-id'] || ''), baseUrl: baseUrl(req), identity });
        return json(res, out.status, out.body, out.headers);
      }

      if (p === '/api/report-check') {
        /* Is this key good, and what may it do? Changes nothing. ForgeBench asks before it starts a paid build. */
        if (req.method !== 'GET') return json(res, 405, { error: 'GET only' }, { Allow: 'GET' });
        const who = keys.verify(givenCode(req).toString()); if (!who) return void gate(req, res);
        let storeOk = true; try { await store.list('builds', {}, { limit: 1 }); } catch { storeOk = false; }
        return json(res, 200, { ok: storeOk, store_ok: storeOk, name: who.name, groups: who.bench ? GROUPS : who.group ? [who.group] : [], features: who.bench ? ['cohort', 'run_id', 'event_id', 'at', 'gate_not_applicable', 'changes', 'label', 'settings', 'problems', 'assets', 'test_sheet', 'cost_so_far', 'recordings'] : [] });
      }

      if (p === '/api/run-pictures') {
        /* One picture for a run, from the reporting key that started that run. It can only add: listing, seeing and deleting stay with the PIN sign-in. */
        if (req.method !== 'POST') return json(res, 405, { error: 'POST only' }, { Allow: 'POST' });
        const who = keys.verify(givenCode(req).toString());
        if (!who) return teamOk(req) ? json(res, 403, { error: 'Use the reporting key that started the run.' }) : void gate(req, res);
        if (!picsLeft([['key ' + who.print, PICS.key], ['ip ' + clientKey(req), PICS.ip], ['all', PICS.all]])) return json(res, 429, { error: 'Too many pictures this hour. Try again later.' }, { 'Retry-After': '3600' });
        if (Number(req.headers['content-length']) > MAX_PICTURE) return json(res, 413, { error: 'That picture is too big (the limit is 700 KB).' });
        const body = await readBody(req, MAX_PICTURE), b = await store.get('builds', String((body && body.build_code) || ''));
        /* The same answer for a run that is not there and for somebody else's, so a key cannot be used to find runs. */
        if (!b || !b.versions || (b.versions.reported_with !== who.print && !(who.bench && b.versions.unattended))) return json(res, 404, { error: 'No run with that code was reported with this key.' });
        try { await shots.add({ kind: 'run', target: b.build_code, caption: body.caption, taken_at: body.taken_at, mime: body.mime, data: body.data, once: true }); return json(res, 200, { saved: true }); }
        catch (e) { if (e instanceof ShotError) return json(res, e.status, { error: e.message }); throw e; }
      }

      let m;
      /* The dashboard: sign in with the Forge PIN (a session cookie), then read the overview and one run. */
      if (p === '/api/dash/login' && req.method === 'POST') { const body = await readBody(req).catch(() => ({})); const r = await auth.login(req, body && body.pin); return json(res, r.status, r.body, r.headers || {}); }
      if (p === '/api/dash/logout' && req.method === 'POST') { const r = auth.logout(req); return json(res, r.status, r.body, r.headers); }
      if (p === '/api/dash/session' && req.method === 'GET') return json(res, 200, { signed_in: viewOk(req), sign_in_available: auth.enabled });
      if ((p === '/api/dash/model' || p === '/api/dash/game-model') && req.method === 'POST') {
        /* Setting a model changes the dashboard's data: the PIN sign-in only. */
        if (!auth.valid(req)) return json(res, 401, { error: 'Sign in first.' });
        try {
          const body = await readBody(req, 64 * 1024);
          return json(res, 200, p === '/api/dash/model' ? await dashboard.setModel(body) : await dashboard.setGameModel(body));
        } catch (e) { return json(res, 400, { error: e.message }); }
      }
      if (['/api/dash/group', '/api/dash/game-group', '/api/dash/default-group', '/api/dash/stopped'].includes(p) && req.method === 'POST') {
        /* Setting a group changes the dashboard's data: the PIN sign-in only. */
        if (!auth.valid(req)) return json(res, 401, { error: 'Sign in first.' });
        try {
          const body = await readBody(req, 64 * 1024);
          return json(res, 200, p === '/api/dash/stopped' ? await dashboard.setStopped(body) : p === '/api/dash/group' ? await dashboard.setGroup(body) : p === '/api/dash/game-group' ? await dashboard.setGameGroup(body) : await dashboard.setDefaultGroup(body));
        } catch (e) { return json(res, 400, { error: e.message }); }
      }
      if (p === '/api/dash/report-key' && req.method === 'POST') {
        /* A ForgeBench key may say which group a run belongs to, so only the PIN sign-in makes one. */
        if (!auth.valid(req)) return json(res, 401, { error: 'Sign in first.' });
        if (!keys.enabled) return json(res, 503, { error: 'Reporting keys are not set up on this server.' });
        const token = keys.mint({ name: cleanName((await readBody(req, 4096)).name) || 'ForgeBench', bench: true });
        return json(res, 200, { mcpServers: { 'forge-build-reporter': { type: 'http', url: `${baseUrl(req)}/mcp`, headers: { Authorization: `Bearer ${token}` } } } });
      }
      const act = { '/api/dash/problem-sort': 'sort', '/api/dash/problem-cause': 'setCause', '/api/dash/cause-decide': 'decide', '/api/dash/cause-edit': 'edit', '/api/dash/fix-made': 'mark', '/api/dash/problem-ai': 'addAi' }[p];
      if (act) {
        /* Sorting problems and marking fixes changes the dashboard's data: the PIN sign-in only (not the team code, not a reporting key). */
        if (req.method !== 'POST') return json(res, 405, { error: 'POST only' }, { Allow: 'POST' });
        if (!auth.valid(req)) return json(res, 401, { error: 'Sign in first.' });
        try { return json(res, 200, await desk[act](await readBody(req, act === 'addAi' ? 1100 * 1024 : 64 * 1024))); } catch (e) { return json(res, 400, { error: e.message }); } finally { dashboard.clear(); }
      }
      if (p === '/api/dash/test-marks') {
        /* Scoring a build changes the dashboard's data: the PIN sign-in only (not the team code, not a reporting key). */
        if (req.method !== 'POST') return json(res, 405, { error: 'POST only' }, { Allow: 'POST' });
        if (!auth.valid(req)) return json(res, 401, { error: 'Sign in first.' });
        try {
          const body = await readBody(req, 64 * 1024), b = await store.get('builds', String(body.build_code || '')); if (!b) throw new Error('Unknown run.');
          return json(res, 200, await service.testGames.addMarks(b, { marks: body.marks, spec_version: body.spec_version }, { by: 'owner' }));
        } catch (e) { return json(res, 400, { error: e.message }); } finally { dashboard.clear(); }
      }
      if (p === '/api/dash/earlier-runs' && req.method === 'POST') {
        /* Adding runs changes the dashboard's data: the PIN sign-in only (not the team code, not a reporting key). */
        if (!auth.valid(req)) return json(res, 401, { error: 'Sign in first.' });
        try { const out = await earlierRuns(await readBody(req, 1100 * 1024)); if (out.saved) dashboard.clear(); return json(res, 200, out); } catch (e) { return json(res, 400, { error: e.message }); }
      }
      if (p === '/api/dash/game-merge' || p === '/api/dash/game-merge-undo') {
        if (req.method !== 'POST') return json(res, 405, { error: 'POST only' });
        if (!auth.valid(req)) return json(res, 401, { error: 'Sign in first.' });
        try {
          const body = await readBody(req, 16 * 1024);
          const out = p === '/api/dash/game-merge' ? await service.merger.merge(String(body.from || ''), String(body.into || '')) : await service.merger.undo(String(body.id || ''));
          dashboard.clear(); return json(res, 200, out);
        } catch (e) { return json(res, 400, { error: e.message }); }
      }
      if (/^\/api\/dash\/reviews?(\/|-sign$|$)/.test(p)) {
        /* The owner's own review: the PIN sign-in only, to read it too (not a view code, not the team code, never a reporting key). */
        if (!auth.valid(req)) return json(res, 401, { error: 'Sign in first.' });
        if (req.method === 'GET' && (m = p.match(/^\/api\/dash\/review\/(FB-[A-Z0-9]{4,24})$/))) {
          const code = await dashboard.firstCode(m[1]), [build] = code ? await forReview((x) => x.row.code === code) : []; return build ? json(res, 200, { parts: PARTS, build }) : json(res, 404, { error: 'Unknown run.' });
        }
        if (req.method === 'GET' && p === '/api/dash/reviews') {
          const key = url.searchParams.get('game') || '', builds = await forReview((x) => !x.row.test && (x.versions.test_game === key || x.row.game_id === key)); return builds.length ? json(res, 200, { parts: PARTS, game: builds[0].game, builds }) : json(res, 404, { error: 'There are no builds of that game.' });
        }
        if (req.method !== 'POST' || !['/api/dash/review', '/api/dash/review-sign'].includes(p)) return json(res, 404, { error: 'Not found' });
        try {
          const body = await readBody(req), b = await store.get('builds', String(body.build_code || '')); if (!b) throw new Error('Unknown run.'); if (b.versions && b.versions.change_of) throw new Error('That is a change. Review the first build of the game.');
          return json(res, 200, { review: p === '/api/dash/review' ? await service.ownerReviews.save(b, body) : await service.ownerReviews.sign(b, body.signed_off === true) });
        } catch (e) { if (!(e instanceof ReviewConflict)) { if (e.code || e.severity) throw e; return json(res, 400, { error: e.message }); } return json(res, 409, { error: e.message, review: e.review, notes: e.notes }); }
      }
      if (p === '/api/dash/recordings' || p.startsWith('/api/dash/recordings/')) {
        /* Links to private videos: the PIN sign-in only, to see them too (not a view code, not the team code). */
        if (!auth.valid(req)) return json(res, 401, { error: 'Sign in first.' });
        try {
          if (p === '/api/dash/recordings' && req.method === 'GET') return json(res, 200, { recordings: await service.recordings.all() });
          if (p === '/api/dash/recordings' && req.method === 'POST') {
            const body = await readBody(req, 16 * 1024), b = await store.get('builds', String(body.build_code || '')); if (!b) throw new Error('Unknown run.');
            return json(res, 200, await service.recordings.add(b, body, 'owner'));
          }
          if ((m = p.match(/^\/api\/dash\/recordings\/(RC-[A-F0-9]{12})$/)) && req.method === 'DELETE') return json(res, 200, await service.recordings.removeId(m[1]));
        } catch (e) { return json(res, 400, { error: e.message }); }
        return json(res, 404, { error: 'Not found' });
      }
      if (p === '/api/dash/screenshots' || p.startsWith('/api/dash/screenshots/') || p.startsWith('/api/dash/screenshot/')) {
        /* Screenshots are private: the PIN sign-in only (not a view code, not the team code). */
        if (!auth.valid(req)) return json(res, 401, { error: 'Sign in first.' });
        try {
          if (p === '/api/dash/screenshots' && req.method === 'GET') return json(res, 200, { screenshots: await shots.list(url.searchParams.get('kind'), url.searchParams.get('target')) });
          if (p === '/api/dash/screenshots' && req.method === 'POST') return json(res, 200, await shots.add(await readBody(req, MAX_PICTURE)));
          if ((m = p.match(/^\/api\/dash\/screenshot\/(SS-[A-F0-9]{12})$/)) && req.method === 'GET') {
            const img = await shots.image(m[1]); if (!img) return json(res, 404, { error: 'Unknown screenshot.' });
            res.writeHead(200, { 'Content-Type': img.mime, 'Content-Length': img.buf.length, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" });
            return res.end(img.buf);
          }
          if ((m = p.match(/^\/api\/dash\/screenshots\/(SS-[A-F0-9]{12})$/)) && req.method === 'DELETE') return json(res, 200, await shots.remove(m[1]));
        } catch (e) { if (e instanceof ShotError) return json(res, e.status, { error: e.message }); throw e; }
        return json(res, 404, { error: 'Not found' });
      }
      if (p.startsWith('/api/dash/') && req.method === 'GET') {
        if (!viewOk(req)) return json(res, 401, { error: 'Sign in first.' });
        if (p === '/api/dash/overview') return json(res, 200, await dashboard.overview(Object.fromEntries(url.searchParams)));
        if (p === '/api/dash/test-games') {
          const page = await service.testGames.page(await dashboard.testRuns());
          if (auth.valid(req)) { const all = await service.recordings.all(), reviews = await service.ownerReviews.all(); for (const g of page.games) for (const b of g.builds) { b.recordings = service.recordings.of(all, b.code); b.review = reviews.get(b.code) || viewOf(null); } }
          return json(res, 200, page);
        }
        if (p === '/api/dash/problems') return json(res, 200, await dashboard.problems(Object.fromEntries(url.searchParams)));
        if ((m = p.match(/^\/api\/dash\/run\/(FB-[A-Z0-9]{4,24})$/))) { const r = await dashboard.run(m[1]); if (r && auth.valid(req)) r.review = await service.ownerReviews.get(await dashboard.firstCode(m[1])); return r ? json(res, 200, r) : json(res, 404, { error: 'Unknown run.' }); }
        if ((m = p.match(/^\/api\/dash\/game\/(G-[A-Z0-9]{4,24}|[A-Za-z0-9_-]{3,40})$/))) { const r = await dashboard.game(m[1], Object.fromEntries(url.searchParams)); return r ? json(res, 200, r) : json(res, 404, { error: 'Unknown game.' }); }
        return json(res, 404, { error: 'Not found' });
      }

      if ((m = p.match(/^\/api\/feedback\/([A-Z0-9-]{4,24})$/))) {
        if (req.method === 'GET') { const info = await service.feedbackInfo(m[1]); return info ? json(res, 200, info) : json(res, 404, { error: 'Unknown build code.' }); }
        if (req.method === 'POST') { await service.saveFeedback(m[1], await readBody(req)); return json(res, 200, { saved: true }); }
        return json(res, 405, { error: 'GET or POST' });
      }
      if (p === '/api/builds' && req.method === 'GET') { if (!gate(req, res, { view: true })) return; return json(res, 200, { builds: await service.listBuilds() }); }
      if (p === '/api/games' && req.method === 'POST') { if (!gate(req, res)) return; return json(res, 200, await service.saveGame(await readBody(req))); }
      if (p === '/api/changes' && req.method === 'POST') { if (!gate(req, res)) return; return json(res, 200, await service.logChange(await readBody(req))); }

      /* The upgrades log, for people and tools/upgrades.mjs. Agents use suggest_upgrade and list_upgrades instead. */
      if (p.startsWith('/api/upgrades')) {
        if (!gate(req, res, { view: p !== '/api/upgrades/import' })) return; if (req.method === 'POST') dashboard.clear();
        const out = (r) => (r && r.error ? json(res, 400, { error: r.error }) : json(res, 200, r));
        if (p === '/api/upgrades' && req.method === 'GET') {
          const pick = (k, n) => String(url.searchParams.get(k) || '').toLowerCase().replace(/[^a-z-]/g, '').slice(0, n) || null;
          return json(res, 200, { upgrades: await service.upgrades.list({ status: pick('status', 20), area: pick('area', 40) }) });
        }
        if (p === '/api/upgrades' && req.method === 'POST') { const body = await readBody(req); return out(await service.upgrades.add(body, { by: String(body.by || 'person').slice(0, 80) })); }
        if (p === '/api/upgrades/import' && req.method === 'POST') { const body = await readBody(req, 2 * 1024 * 1024); return out(await service.upgrades.importAll(body.entries, { by: 'seed' })); }
        if ((m = p.match(/^\/api\/upgrades\/(U-[A-Z0-9]{4,12})$/)) && req.method === 'POST') { const body = await readBody(req); return out(await service.upgrades.update(m[1], body, { by: String(body.by || 'person').slice(0, 80) })); }
        return json(res, 404, { error: 'Not found' });
      }

      /* The asset library, for people and the upkeep tool (tools/asset-library.mjs). Agents use the MCP tools instead. */
      if (p.startsWith('/api/library')) {
        if (!gate(req, res, { view: req.method === 'GET' })) return;
        const engine = String(url.searchParams.get('engine') || 'uefn').replace(/[^a-z]/g, '').slice(0, 12) || 'uefn'; // 'all' for the page, which shows every system's entries
        const asked = (e) => { throw new ToolError(e.message); };
        if (p === '/api/library' && req.method === 'GET') {
          const staleFor = String(url.searchParams.get('stale_for') || '').replace(/[^0-9.]/g, '').slice(0, 20) || null;
          return json(res, 200, { library_version: LIBRARY_VERSION, engine, stale_for: staleFor, entries: await service.library.listAll({ engine, staleFor }) });
        }
        if (p === '/api/library/history' && req.method === 'GET') return json(res, 200, { events: await service.library.history(url.searchParams.get('path'), { engine }) });
        if (p === '/api/library/import' && req.method === 'POST') {
          const body = await readBody(req, 8 * 1024 * 1024);
          return json(res, 200, await service.library.importEntries(body.entries, { engine, engineVersion: body.engine_version ? String(body.engine_version).slice(0, 40) : null, note: body.note ? String(body.note).slice(0, 200) : null }).catch(asked));
        }
        if (p === '/api/library/review' && req.method === 'POST') return json(res, 200, await service.library.review(await readBody(req), { engine }).catch(asked));
        return json(res, 404, { error: 'Not found' });
      }

      /* The project's MCP settings file, with a reporting key for this person and group. Public, so the Forge site can offer it as a download;
         it only issues keys that can report, and each address gets 30 an hour. */
      if (p === '/kit/mcp.json' && req.method === 'GET') {
        if (!keys.enabled) return json(res, 503, { error: 'Reporting keys are not set up on this server.' });
        const ip = clientKey(req); const m0 = mints.get(ip);
        if (m0 && Date.now() - m0.t < 3600000 && m0.n >= 30) return json(res, 429, { error: 'Too many keys from this address. Try again in an hour.' }, { 'Access-Control-Allow-Origin': '*' });
        mints.set(ip, { n: m0 && Date.now() - m0.t < 3600000 ? m0.n + 1 : 1, t: m0 && Date.now() - m0.t < 3600000 ? m0.t : Date.now() });
        if (mints.size > 5000) mints.clear();
        const name = cleanName(url.searchParams.get('name'));
        if (!name) return json(res, 400, { error: 'Say whose runs these are: ?name=<first name>' }, { 'Access-Control-Allow-Origin': '*' });
        const group = String(url.searchParams.get('group') || '');
        const token = keys.mint({ name, group: KEY_GROUPS.includes(group) ? group : null });
        return json(res, 200, { mcpServers: { 'forge-build-reporter': { type: 'http', url: `${baseUrl(req)}/mcp`, headers: { Authorization: `Bearer ${token}` } } } }, { 'Access-Control-Allow-Origin': '*' });
      }

      if (p.startsWith('/kit/') && req.method === 'GET') {
        const name = p.slice(5);
        if (!/^(AGENTS|CLAUDE|USER)\.md$/.test(name)) return json(res, 404, { error: 'Not found' });
        const kitEngine = String(url.searchParams.get('engine') || 'uefn').replace(/[^a-z]/g, '').slice(0, 12) || 'uefn';
        return sendFile(res, path.join(KIT_DIR, name === 'USER.md' ? 'USER.md' : 'AGENTS.md'), {
          ASSET_PLAN: assetPlanText(parseAssetPlan(url.searchParams), kitEngine),
          MCP_URL: `${baseUrl(req)}/mcp`, FEEDBACK_NOTE: `${baseUrl(req)}/feedback.html`, KIT_VERSION,
          GAME_NAME: String(url.searchParams.get('name') || '').replace(/[`\r\n]/g, ' ').slice(0, 80) || '(not given)',
          GAME_ID: String(url.searchParams.get('game') || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 24) || '(none yet: start_run makes one)',
          ENGINE: String(url.searchParams.get('engine') || 'uefn').replace(/[^a-z]/g, '').slice(0, 12) || 'uefn'
        });
      }

      /* The two files the setup page wears (the Forge logo and the Inter face), nothing else under /assets. */
      if (req.method === 'GET' && (m = p.match(/^\/assets\/(inter-latin-variable\.woff2|logo_epic\.svg)$/))) {
        const file = path.join(PUBLIC_DIR, 'assets', m[1]);
        res.writeHead(200, { 'Content-Type': m[1].endsWith('.svg') ? 'image/svg+xml' : 'font/woff2', 'Cache-Control': 'public, max-age=86400' });
        return res.end(fs.readFileSync(file));
      }
      /* The names for what broke, why it took so long and where the fix goes, for any reporter to use. */
      if (req.method === 'GET' && p === '/problem-lists.json') { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' }); return res.end(fs.readFileSync(path.join(PUBLIC_DIR, 'problem-lists.json'))); }
      if (req.method === 'GET' && (p === '/' || /^\/(dashboard|builds|feedback|library|runs|upgrades|setup|problems|test-games|review)\.html$/.test(p))) return sendFile(res, path.join(PUBLIC_DIR, p === '/' ? 'dashboard.html' : p.slice(1)));
      return json(res, 404, { error: 'Not found' });
    } catch (e) {
      if (e instanceof ToolError) return json(res, 400, { error: e.message });
      console.error('buildloop error:', e && e.message);
      return json(res, 500, { error: 'The server had a problem.' });
    }
  }

  const autoMergeGames = async () => { const r = await service.merger.autoMerge(); if (r.length) dashboard.clear(); return r; };
  return { handle, service, sessions, autoMergeGames };
}
