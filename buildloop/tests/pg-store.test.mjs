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
  assert.deepEqual(await migrate(store), ['001_init.sql', '002_asset_library.sql', '003_upgrades_and_reviews.sql', '004_dashboard.sql', '005_cohort.sql', '006_model_and_ed_cleanup.sql', '007_screenshots.sql', '008_human_inputs.sql', '009_model_override.sql', '010_game_merge.sql', '011_group_override.sql', '012_change_requests.sql', '013_problem_answers.sql']);
  assert.deepEqual(await migrate(store), [], 'a second run applies nothing');
  const tables = (await store.pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'")).rows.map((r) => r.table_name);
  for (const t of ['games', 'builds', 'stages', 'problems', 'assets', 'asset_requests', 'feedback', 'change_log', 'library_assets', 'library_events', 'upgrades', 'reviews', 'reports', 'auth_events', 'change_requests', 'schema_migrations']) assert.ok(tables.includes(t), t);
  await store.close();
});

test('the dashboard reads sample data on Postgres: new columns, report log, auth log', { skip: !PGlite && 'pglite not installed' }, async () => {
  const { seedSample } = await import('../src/sample-data.mjs');
  const { createDashboard } = await import('../src/dashboard.mjs');
  const store = await fresh();
  const out = await seedSample(store, { now: new Date('2026-12-18T10:00:00Z'), runs: 40 });
  assert.equal(out.runs, 40);
  const dash = createDashboard(store, { now: () => new Date('2026-12-18T10:00:00Z'), ttlMs: 0 });
  const o = await dash.overview({});
  assert.ok(o.runs.length > 20 && o.kpis.reports > 0 && o.activity.keys.length > 0);
  const d = await dash.run(o.runs[0].code);
  assert.ok(d.report_log.length > 0 && d.game);
  await store.insert('auth_events', { id: 'AE-1', at: '2026-12-18T10:00:00Z', ip: '1.2.3.4', ok: false, note: 'wrong PIN' });
  assert.equal((await store.list('auth_events', {})).length, 1);
  await store.close();
});

test('upgrades and reviews on Postgres: json lists, history and the builds list', { skip: !PGlite && 'pglite not installed' }, async () => {
  const store = await fresh();
  const s = await serve(store);
  try {
    const tool = await session(s);
    const code = (await tool('start_run', { engine: 'uefn', game_name: 'Bellreach' })).data.build_code;
    const p = (await tool('report_problem', { build_code: code, error: 'spiral not climbable', suggested_upgrade: 'Reach check', upgrade_area: 'testing' })).data;
    assert.match(p.upgrade_id, /^U-/);
    assert.equal((await tool('suggest_upgrade', { build_code: code, upgrade_id: p.upgrade_id, note: 'again' })).data.merged, true);
    assert.equal((await tool('record_review', { build_code: code, gate_passed: 3, gate_total: 4, scores: { look: 6 } })).data.gate_pct, 75);
    const up = (await s.call('/api/upgrades')).json.upgrades[0];
    assert.equal(up.history.length, 2);
    assert.equal(up.problems[0].error, 'spiral not climbable');
    assert.equal((await s.call(`/api/upgrades/${p.upgrade_id}`, { method: 'POST', body: { status: 'done' } })).json.status, 'done');
    const b = (await s.call('/api/builds')).json.builds[0];
    assert.deepEqual(b.reviews[0].scores, { look: 6 });
    assert.deepEqual(b.problems[0].upgrades, [p.upgrade_id]);
  } finally { await s.close(); await store.close(); }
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
  await tool('add_library_asset', { build_code: run.build_code, path: '/Pack/Props/Crate_A', kind: 'static-mesh', tags: ['crate'], size_m: { x: 1, y: 1, z: 1 }, placed: true, engine_version: '4.3' });
  await tool('report_library_asset', { build_code: run.build_code, path: '/Pack/Props/Crate_A', outcome: 'looks', score: 4 });
  await tool('finish_run', { build_code: run.build_code, outcome: 'shipped' });
  await s.close();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'buildloop-export-'));
  try {
    await exportAll(a, dir);
    const b = await fresh();
    await importAll(b, dir);
    for (const t of ['games', 'builds', 'stages', 'problems', 'assets', 'asset_requests', 'library_assets', 'library_events']) {
      assert.deepEqual((await b.list(t, {}, { limit: 5000 })).length, (await a.list(t, {}, { limit: 5000 })).length, t);
    }
    assert.equal((await b.get('builds', run.build_code)).harness, 'claude-code');
    await b.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  await a.close();
});

test('earlier benchmark runs save on Postgres, once, with their real times', { skip: !PGlite && 'pglite not installed' }, async () => {
  const { createService } = await import('../src/service.mjs');
  const { createEarlierRuns } = await import('../src/earlier-runs.mjs');
  const { createDashboard } = await import('../src/dashboard.mjs');
  const store = await fresh(), now = () => new Date('2026-12-18T10:00:00Z');
  const add = createEarlierRuns(store, { now, service: createService(store, { now }) });
  const one = { run: 'Demo_R01', game: 'Demo Bugs', computer: 'laptop-1', started_at: '2026-12-17T14:23:04Z', ended_at: '2026-12-17T14:42:02Z', build_minutes: 16.7, model: 'claude-sonnet-5-6', cost_usd: 3.78, tokens_in: 140, tokens_out: 119124, result: 'done', checks_passed: 11, checks_failed: 0 };
  const runs = [one, { ...one, run: 'Demo_R02', started_at: '2026-12-17T15:00:00Z', ended_at: '2026-12-17T15:10:00Z', build_minutes: 8 }];
  assert.equal((await add({ runs, confirm: true })).added, 2);
  assert.equal((await add({ runs, confirm: true })).added, 0);
  const o = await createDashboard(store, { now }).overview({});
  assert.equal(o.runs.length, 2); assert.equal(o.game_rows.length, 1); assert.equal(o.compare, null);
  const { createScreenshots } = await import('../src/screenshots.mjs');
  const shots = createScreenshots(store, { now }), png = Buffer.alloc(200, 1); Buffer.from([0x89, 0x50, 0x4e, 0x47]).copy(png);
  const pic = { kind: 'run', target: o.runs[1].code, mime: 'image/png', data: png.toString('base64'), taken_at: '2026-12-17T14:30:00Z', once: true };
  await Promise.all([shots.add(pic), shots.add(pic)]); const kept = await shots.list('run', o.runs[1].code);
  assert.equal(kept.length, 1); assert.equal(kept[0].created_at, '2026-12-17T14:30:00.000Z'); assert.ok((await shots.image(kept[0].id)).buf.equals(png));
  assert.equal(o.runs[1].started_at, '2026-12-17T14:23:04.000Z'); assert.equal(o.runs[1].spend.usd, 3.78); assert.equal(o.runs[1].working, 18.967);
  await store.close();
});

test('a run from a ForgeBench key saves on Postgres once, with its own times, group and checks', { skip: !PGlite && 'pglite not installed' }, async () => {
  const { createService } = await import('../src/service.mjs'), { createDashboard } = await import('../src/dashboard.mjs');
  const store = await fresh(), now = () => new Date('2026-12-18T10:00:00Z'), t = createService(store, { now }).tools, ctx = { identity: { name: 'ForgeBench', group: null, bench: true, print: 'p1' } };
  for (let i = 0; i < 2; i++) {
    const { build_code } = await t.start_run({ run_id: 'laptop-1/Demo_R01', cohort: 'control', game_name: 'Demo', reporter: 'laptop-1', engine: 'unreal', model: 'claude-sonnet-5-6', at: '2026-12-18T07:01:00Z', versions: { run: 'Demo_R01' } }, ctx);
    await t.log_stage({ build_code, stage: 'building', status: 'start', at: '2026-12-18T07:01:00Z' }, ctx); await t.log_stage({ build_code, stage: 'building', status: 'done', at: '2026-12-18T07:36:00Z' }, ctx);
    await t.record_review({ build_code, event_id: 'r', kind: 'gate', gate_passed: 5, gate_total: 6, gate_skipped: 1, gate_not_applicable: 4, at: '2026-12-18T07:39:00Z' }, ctx);
    await t.finish_run({ build_code, outcome: 'partial', started_at: '2026-12-18T07:00:00Z', at: '2026-12-18T07:39:00Z', cost_usd: 8.78 }, ctx);
  }
  const o = await createDashboard(store, { now }).overview({}), r = o.runs[0]; assert.equal(o.runs.length, 1); assert.equal(r.cohort, 'control'); assert.equal(r.person, 'laptop-1'); assert.equal(r.started_at, '2026-12-18T07:00:00.000Z'); assert.equal(r.working, 39); assert.equal(r.spend.usd, 8.78);
  assert.equal((await store.list('stages')).length, 1); assert.equal((await store.list('reviews')).length, 1); assert.equal((await store.get('builds', r.code)).versions.checks.not_applicable, 4);
  /* two copies of each report at the same moment */
  const both = (fn) => Promise.allSettled([fn(), fn(), fn()]), run = { run_id: 'laptop-1/Twin_R01', cohort: 'control', game_name: 'Twin', reporter: 'laptop-1', engine: 'unreal', at: '2026-12-18T08:00:00Z' };
  await both(() => t.start_run(run, ctx)); const { build_code } = await t.start_run(run, ctx);
  await both(() => t.log_stage({ build_code, stage: 'building', at: '2026-12-18T08:00:00Z' }, ctx)); await both(() => t.record_review({ build_code, event_id: 'r', kind: 'gate', gate_passed: 1, gate_total: 1 }, ctx)); await both(() => t.finish_run({ build_code, outcome: 'shipped', at: '2026-12-18T08:30:00Z', cost_usd: 1 }, ctx));
  assert.equal((await store.list('builds')).length, 2); assert.equal((await store.list('games')).length, 2); for (const k of ['stages', 'reviews', 'problems']) assert.equal((await store.list(k, { build_code })).length, 1, k);
  await store.close();
});
