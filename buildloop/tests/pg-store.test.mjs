/**
 * The Postgres store and the SQL migration, run against real Postgres code through the dev-only pglite package
 * (Postgres compiled to WebAssembly, in-process: no install, no server). Skipped when `npm install` has not been run
 * in buildloop/.
 *
 * Run:  node buildloop/tests/pg-store.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.mjs';
import { createPgStore } from '../src/pg-store.mjs';
import { migrate, exportAll, importAll } from '../src/migrate.mjs';

let PGlite = null;
try { ({ PGlite } = await import('@electric-sql/pglite')); } catch { /* not installed */ }

/** Gives a PGlite the two methods the store uses (query, end). Statements without parameters may hold several commands. */
function poolOf(db) {
  return {
    async query(sql, params) {
      if (params === undefined || params.length === 0) {
        const results = await db.exec(sql);
        return results[results.length - 1] || { rows: [] };
      }
      return db.query(sql, params);
    },
    async end() { await db.close(); }
  };
}

async function fresh() {
  const store = await createPgStore({ pool: poolOf(new PGlite()) });
  await migrate(store);
  return store;
}

const CODE = 'test-team-code-123';
async function serve(store) {
  let t = Date.parse('2026-12-11T10:00:00Z');
  const app = createApp({ store, teamCodes: [CODE], now: () => new Date((t += 60000)) });
  const server = http.createServer((req, res) => app.handle(req, res));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (p, { method = 'GET', body, headers = {}, code = CODE } = {}) => {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(code ? { Authorization: `Bearer ${code}` } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, headers: res.headers, json: text && /json/.test(res.headers.get('content-type') || '') ? JSON.parse(text) : null };
  };
  return { base, call, close: () => new Promise((r) => server.close(r)) };
}

async function session(s) {
  const init = await s.call('/mcp', { method: 'POST', body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'claude-code', version: '1' } } } });
  const sid = init.headers.get('mcp-session-id');
  let n = 1;
  return async (name, args) => {
    const r = await s.call('/mcp', { method: 'POST', headers: { 'Mcp-Session-Id': sid }, body: { jsonrpc: '2.0', id: (n += 1), method: 'tools/call', params: { name, arguments: args } } });
    const out = r.json.result;
    return { error: out.isError, data: out.isError ? out.content[0].text : JSON.parse(out.content[0].text) };
  };
}

test('migrations apply once and are recorded', { skip: !PGlite && 'pglite not installed' }, async () => {
  const store = await createPgStore({ pool: poolOf(new PGlite()) });
  assert.deepEqual(await migrate(store), ['001_init.sql']);
  assert.deepEqual(await migrate(store), [], 'a second run applies nothing');
  const tables = (await store.pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'")).rows.map((r) => r.table_name);
  for (const t of ['games', 'builds', 'stages', 'problems', 'assets', 'asset_requests', 'feedback', 'change_log', 'schema_migrations']) assert.ok(tables.includes(t), t);
  await store.close();
});

test('a whole build on Postgres: tools, revisions, feedback, builds list', { skip: !PGlite && 'pglite not installed' }, async () => {
  const store = await fresh();
  const s = await serve(store);
  const tool = await session(s);
  const run = (await tool('start_run', { engine: 'uefn', engine_version: '44.00', model: 'm', game_name: 'Hide Out', versions: { template: '1.2' } })).data;
  const code = run.build_code;
  await tool('log_stage', { build_code: code, stage: 'blockout', status: 'start' });
  assert.equal((await tool('log_stage', { build_code: code, stage: 'blockout', status: 'done' })).data.minutes, 1);
  await tool('report_problem', { build_code: code, stage: 'blockout', error: 'Verse 3506', cause: 'import', fix: 'using', minutes: 5 });
  const a1 = (await tool('request_asset', { build_code: code, kind: 'model', description: 'door', tags: ['Door', 'wood'] })).data;
  const a2 = (await tool('request_asset', { build_code: code, kind: 'Model', description: 'old door', tags: ['wood', 'door'] })).data;
  assert.equal(a2.merged, true);
  assert.equal(a2.asset_id, a1.asset_id);
  assert.deepEqual((await tool('find_asset', { tags: ['door'] })).data, []);
  await store.update('assets', a1.asset_id, { status: 'approved', storage_uri: 'asset://door' });
  assert.equal((await tool('find_asset', { tags: ['door'] })).data[0].asset_id, a1.asset_id);
  const fin = (await tool('finish_run', { build_code: code, outcome: 'shipped', summary: 'ok' })).data;
  assert.match(fin.feedback_url, /feedback\.html\?code=FB-/);
  const next = (await tool('start_run', { engine: 'uefn', game_id: run.game_id })).data;
  assert.equal(next.revision_no, 1);

  const fb = await s.call(`/api/feedback/${code}`, { code: null, method: 'POST', body: { rating: 4, went_wrong: 'door', keep_going: true } });
  assert.equal(fb.status, 200);
  const builds = (await s.call('/api/builds')).json.builds;
  assert.equal(builds.length, 2);
  const first = builds.find((b) => b.build_code === code);
  assert.equal(first.problems.length, 1);
  assert.equal(first.stages[0].name, 'blockout');
  assert.equal(first.versions.template, '1.2', 'jsonb comes back as an object');
  assert.equal(typeof first.started_at === 'string' || first.started_at instanceof Date, true);
  assert.equal((await s.call('/api/builds', { code: null })).status, 401);
  await s.close();
  await store.close();
});

test('export then import moves every row to a new database', { skip: !PGlite && 'pglite not installed' }, async () => {
  const a = await fresh();
  const s = await serve(a);
  const tool = await session(s);
  const run = (await tool('start_run', { engine: 'godot', model: 'm', game_name: 'Moves' })).data;
  await tool('log_stage', { build_code: run.build_code, stage: 'core', status: 'start' });
  await tool('report_problem', { build_code: run.build_code, error: 'e', cause: 'c', fix: 'f' });
  await tool('request_asset', { build_code: run.build_code, kind: 'sound', description: 'click', tags: ['ui'] });
  await tool('finish_run', { build_code: run.build_code, outcome: 'shipped' });
  await s.close();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'buildloop-export-'));
  try {
    await exportAll(a, dir);
    const b = await fresh();
    await importAll(b, dir);
    for (const t of ['games', 'builds', 'stages', 'problems', 'assets', 'asset_requests']) {
      assert.deepEqual((await b.list(t, {}, { limit: 5000 })).length, (await a.list(t, {}, { limit: 5000 })).length, t);
    }
    assert.equal((await b.get('builds', run.build_code)).harness, 'claude-code');
    await b.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  await a.close();
});
