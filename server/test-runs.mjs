/**
 * The admin "Test runs" report's server side. Runs of the auto-test (tools/autotest.mjs) are saved in .local/test-runs/*.json;
 * this lists them and, on a local machine only, starts a new run.
 *
 *   GET  /api/test-runs           every run, newest first, without the per-game detail
 *   GET  /api/test-runs/<id>      one run with every game
 *   POST /api/test-runs/start     start `node tools/autotest.mjs` (body {games?: 'all' | 'id,id', judge?: boolean}), or with
 *                                 {bench: true} the review-screen benchmark (tools/review-bench.mjs, top 100 games)
 *   GET  /api/test-runs/status    whether a run is going now
 *
 * Only requests from this computer are answered (a proxy header or a non-loopback address gets a 404), so the hosted site never
 * shows runs or starts one. The GenMedia key and host stay in the environment of the process that starts the run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const TEST_RUNS_PATH = '/api/test-runs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNS_DIR = path.join(root, '.local', 'test-runs');

export function isLocalRequest(req) {
  if (req.headers['x-forwarded-for'] || req.headers['x-forwarded-host']) return false;
  const a = String((req.socket && req.socket.remoteAddress) || '');
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}

function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

export function listRuns(dir = RUNS_DIR) {
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')); } catch { return []; }
  const runs = [];
  for (const f of files) {
    try {
      const r = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      const { games, ...rest } = r;
      runs.push({ ...rest, gameCount: rest.gameCount || (Array.isArray(games) ? games.length : 0), gamesPlayed: Array.isArray(games) ? games.length : 0 });
    } catch { /* a half-written file: skip it */ }
  }
  return runs.sort((a, b) => String(b.startedAt || b.id).localeCompare(String(a.startedAt || a.id)));
}

export function readRun(id, dir = RUNS_DIR) {
  if (!/^[A-Za-z0-9_-]+$/.test(String(id))) return null;
  try { return JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), 'utf8')); } catch { return null; }
}

let child = null;
let startedAt = '';

function readBody(req) {
  return new Promise((resolve) => {
    let s = '';
    req.on('data', (c) => { s += c; if (s.length > 5000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch { resolve({}); } });
    req.on('error', () => resolve({}));
  });
}

export function createTestRunsHandler() {
  return async function handle(req, res) {
    if (!isLocalRequest(req)) return send(res, 404, { error: 'Not found.' });
    const url = new URL(req.url || '/', 'http://localhost');
    const sub = url.pathname.slice(TEST_RUNS_PATH.length).replace(/^\/+/, '');
    if (req.method === 'GET' && !sub) return send(res, 200, { runs: listRuns(), running: !!child, startedAt: child ? startedAt : '' });
    if (req.method === 'GET' && sub === 'status') return send(res, 200, { running: !!child, startedAt: child ? startedAt : '', canStart: !!(process.env.GENMEDIA_API_KEY && process.env.GENMEDIA_BASE_URL) });
    if (req.method === 'GET') {
      const r = readRun(sub);
      return r ? send(res, 200, r) : send(res, 404, { error: 'No such run.' });
    }
    if (req.method === 'POST' && sub === 'start') {
      if (child) return send(res, 409, { error: 'A run is already going.' });
      if (!process.env.GENMEDIA_API_KEY || !process.env.GENMEDIA_BASE_URL) return send(res, 503, { error: 'GenMedia is not set up in this server (GENMEDIA_API_KEY and GENMEDIA_BASE_URL).' });
      const body = await readBody(req);
      const games = typeof body.games === 'string' && /^[a-z0-9,-]+$/.test(body.games) ? body.games : 'all';
      /* The review-screen benchmark (tools/review-bench.mjs): the top-100 games on the app's default GenMedia model. */
      const args = body.bench === true ? [path.join(root, 'tools', 'review-bench.mjs'), '--set', 'top100'] : [path.join(root, 'tools', 'autotest.mjs'), '--games', games];
      if (body.judge === false) args.push('--no-judge');
      if (body.live === true) args.push('--live');
      child = spawn(process.execPath, args, { cwd: root, stdio: 'ignore', windowsHide: true, env: process.env });
      startedAt = new Date().toISOString();
      child.on('exit', () => { child = null; });
      child.on('error', () => { child = null; });
      return send(res, 202, { started: true, games, startedAt });
    }
    return send(res, 405, { error: 'Not allowed.' });
  };
}

/** The published copy of the results (public/data/test-runs.json): what the hosted admin shows, read-only. Results only: no
 *  document text, no robot transcript, nothing about keys or hosts. Rewritten after every run; it goes live when the site is synced. */
export const PUBLISHED_FILE = path.join(root, 'public', 'data', 'test-runs.json');

export function compactGame(g) {
  const rv = g.review || null;
  const j = g.judge && !g.judge.error ? g.judge : null;
  return {
    id: g.id, name: g.name, spot: g.spot || undefined, description: g.kindWant !== undefined ? g.description : undefined, pageCount: g.pageCount, clicks: g.clicks, reached: g.reached, stuck: g.stuck || undefined,
    questionPagesAfterReview: g.questionPagesAfterReview, aiWaitMs: g.aiWaitMs, totalMs: g.totalMs,
    review: rv && { tiles: rv.tiles, right: rv.right, exactRight: rv.exactRight, wrong: rv.wrong, wrongList: (rv.wrongList || []).slice(0, 10), packGot: rv.packGot, packWant: rv.packWant, packMatch: rv.packMatch, playersGot: rv.playersGot, playersWant: rv.playersWant },
    judge: j && { docFit: j.docFit, matchOk: j.matchOk, summary: j.summary, docNote: j.docNote, questionIdeas: (j.questionIdeas || []).slice(0, 4), confusing: (j.confusing || []).slice(0, 4) }
  };
}

export function publishRuns({ dir = RUNS_DIR, file = PUBLISHED_FILE, keep = 14 } = {}) {
  const runs = [];
  let names = [];
  try { names = fs.readdirSync(dir).filter((f) => f.endsWith('.json')); } catch { names = []; }
  for (const f of names) {
    try {
      const r = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      if (r.status !== 'done' || !Array.isArray(r.games) || r.games.length < 3) continue;
      runs.push({ ...r, games: r.games.map(compactGame) });
    } catch { /* a half-written file */ }
  }
  runs.sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
  const out = { publishedAt: new Date().toISOString(), note: 'Results from runs on the developer computer, copied here when the site is synced. Read-only.', runs: runs.slice(0, keep) };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(out)}\n`);
  return out;
}
