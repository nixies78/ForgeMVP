/**
 * app.mjs - the HTTP side of the build feedback loop: MCP endpoint, a few JSON routes, the feedback and builds pages, the
 * build kit. A plain node:http handler with no dependency. All configuration comes from the caller (server.mjs reads the
 * environment), so nothing here names a host, a project or a key.
 *
 * Who may do what:
 *   team code (Authorization: Bearer <code>, or X-Team-Code):  /mcp, /api/builds, /api/games, /api/changes, /api/library*, /api/upgrades*
 *   view code (BUILDLOOP_VIEW_CODES, short and shared; or the team code): reading /api/builds, /api/upgrades and /api/library,
 *                                                      and adding to or updating the upgrades log from upgrades.html
 *   anyone with the build code:                                  /api/feedback/<code> (read the build's name, send feedback)
 *   anyone:                                                      /healthz, /kit/*, the pages (their data needs the code)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createService, ToolError, KIT_VERSION, TOOLS_VERSION } from './service.mjs';
import { createMcp } from './mcp.mjs';
import { LIBRARY_VERSION } from './library.mjs';
import { parseAssetPlan, assetPlanText } from './kit-assets.mjs';

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const KIT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'kit');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.md': 'text/markdown; charset=utf-8' };
const MAX_BODY = 256 * 1024;

export function createApp({ store, teamCodes = [], viewCodes = [], publicUrl = '', now } = {}) {
  const service = createService(store, { now });
  const sessions = new Map();
  const mcp = createMcp({ service, sessions });
  const codes = teamCodes.map((c) => Buffer.from(String(c))).filter((b) => b.length >= 8);
  /* The view code is a low-security shared code for the pages (Ed, 15 Dec 2026: the data is not private). Any length. */
  const views = viewCodes.map((c) => Buffer.from(String(c).trim())).filter((b) => b.length >= 1);
  const failures = new Map();

  const givenCode = (req) => { const h = String(req.headers.authorization || ''); return Buffer.from(h.startsWith('Bearer ') ? h.slice(7).trim() : String(req.headers['x-team-code'] || '')); };
  const matches = (list, given) => list.some((c) => c.length === given.length && crypto.timingSafeEqual(c, given));
  const teamOk = (req) => matches(codes, givenCode(req));
  const viewOk = (req) => teamOk(req) || matches(views, givenCode(req));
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
    if (!codes.length && !(view && views.length)) { json(res, 503, { error: 'No team code is configured on this server.' }); return false; }
    const key = clientKey(req);
    const f = failures.get(key);
    if (f && f.n >= 20 && Date.now() - f.t < 60000) { json(res, 429, { error: 'Too many wrong codes. Wait a minute.' }); return false; }
    if (view ? viewOk(req) : teamOk(req)) return true;
    failures.set(key, { n: f && Date.now() - f.t < 60000 ? f.n + 1 : 1, t: f && Date.now() - f.t < 60000 ? f.t : Date.now() });
    json(res, 401, { error: 'A code is needed (Authorization: Bearer <code>).' });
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
        if (!gate(req, res)) return;
        const out = await mcp.handle(await readBody(req), { sessionId: String(req.headers['mcp-session-id'] || ''), baseUrl: baseUrl(req) });
        return json(res, out.status, out.body, out.headers);
      }

      let m;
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
        if (!gate(req, res, { view: p !== '/api/upgrades/import' })) return;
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
        const engine = String(url.searchParams.get('engine') || 'uefn').replace(/[^a-z]/g, '').slice(0, 12) || 'uefn';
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

      if (p.startsWith('/kit/') && req.method === 'GET') {
        const name = p.slice(5);
        if (!/^(AGENTS|CLAUDE)\.md$/.test(name)) return json(res, 404, { error: 'Not found' });
        const kitEngine = String(url.searchParams.get('engine') || 'uefn').replace(/[^a-z]/g, '').slice(0, 12) || 'uefn';
        return sendFile(res, path.join(KIT_DIR, 'AGENTS.md'), {
          ASSET_PLAN: assetPlanText(parseAssetPlan(url.searchParams), kitEngine),
          MCP_URL: `${baseUrl(req)}/mcp`, FEEDBACK_NOTE: `${baseUrl(req)}/feedback.html`, KIT_VERSION,
          GAME_NAME: String(url.searchParams.get('name') || '').replace(/[`\r\n]/g, ' ').slice(0, 80) || '(not given)',
          GAME_ID: String(url.searchParams.get('game') || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 24) || '(none yet: start_run makes one)',
          ENGINE: String(url.searchParams.get('engine') || 'uefn').replace(/[^a-z]/g, '').slice(0, 12) || 'uefn'
        });
      }

      if (req.method === 'GET' && (p === '/' || /^\/(builds|feedback|library|runs|upgrades)\.html$/.test(p))) return sendFile(res, path.join(PUBLIC_DIR, p === '/' ? 'builds.html' : p.slice(1)));
      return json(res, 404, { error: 'Not found' });
    } catch (e) {
      if (e instanceof ToolError) return json(res, 400, { error: e.message });
      console.error('buildloop error:', e && e.message);
      return json(res, 500, { error: 'The server had a problem.' });
    }
  }

  return { handle, service, sessions };
}
