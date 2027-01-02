/**
 * The Test games page (2027-01-02): one agreed spec for each game, and every build of it scored from that one list. On the memory store and on real
 * Postgres code (pglite), through the app. Its runs are made up here; none of them is a real build.
 *
 * Run:  node buildloop/tests/test-games.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createApp } from '../src/app.mjs';
import { createMemoryStore } from '../src/memory-store.mjs';
import { createPgStore } from '../src/pg-store.mjs';
import { migrate } from '../src/migrate.mjs';
import { createReportKeys } from '../src/report-key.mjs';
import { SPEC_DIR, forgeDateOf, forgeVersionOf, loadSpecs, marksOf, promptFor, readSpec, scoreOf } from '../src/test-games.mjs';

let PGlite = null; try { ({ PGlite } = await import('@electric-sql/pglite')); } catch { /* not installed */ }
const pgStore = async () => { const db = new PGlite(), store = await createPgStore({ pool: { async query(q, p) { if (!p || !p.length) { const r = await db.exec(q); return r[r.length - 1] || { rows: [] }; } return db.query(q, p); }, async end() { await db.close(); } } }); await migrate(store); return store; };
const KINDS = [['the memory store', async () => createMemoryStore()], ...(PGlite ? [['Postgres', pgStore]] : [])];
const TEAM = 'team-code-for-tests-1', PIN = '4826', keys = createReportKeys({ secretParts: [TEAM] }), BENCH = keys.mint({ name: 'ForgeBench', bench: true }), OPEN = keys.mint({ name: 'Sam', group: 'control' });
const raw = (f) => JSON.parse(fs.readFileSync(path.join(SPEC_DIR, f), 'utf8')), spec = loadSpecs().get('gravebolt').find((s) => s.version === '1');

test('the 11 games: Gravebolt first, each with its genre, its rules and a whole prompt for each place', () => {
  assert.deepEqual([...loadSpecs().keys()], ['gravebolt', 'bite-back', 'brass-bounce', 'carrion-road', 'hold-it-together', 'many-hands', 'mirny-core-74', 'potting-shed', 'terracotta-uprising', 'topple', 'underhallow']);
  for (const [id, [s, ...older]] of loadSpecs()) {
    const f = raw(`${id}.v${s.version}.json`); assert.equal(older.length, 0); assert.ok(s.genre && s.rules.length && s.rows.some((r) => r.scored), id);
    for (const p of ['web', 'unreal', 'fortnite']) assert.equal(s.prompts[p], `${f.places[p]}\n\n${f.prompt}\n\n${f.piece}`, id + ' ' + p);
    assert.equal(new Set(Object.values(s.prompts)).size, 3, id);
  }
});

test('the Gravebolt spec: every choice named once, and the agreed prompt', () => {
  assert.equal(spec.rules.length, 5); assert.equal(new Set(spec.rows.map((r) => r.id)).size, spec.rows.length); assert.equal(spec.rows.length, raw('gravebolt.v1.json').rows.length);
  assert.equal(spec.rows.find((r) => r.id === 'enemies').choice, 'Enemies'); assert.equal(spec.rows.find((r) => r.id === 'enemies.2').choice, 'Everyday enemies');
  assert.ok(spec.prompts.unreal.startsWith('Make this game in Unreal Engine.\n\nGravebolt is')); assert.ok(spec.prompts.web.endsWith('wins the game'));
  const s = raw('gravebolt.v1.json'); assert.throws(() => readSpec({ ...s, prompt: s.prompt + ' And dragons.' }), /not the one that was agreed/); assert.throws(() => readSpec(s, 'gravebolt.v2.json'), /file name/); assert.equal(promptFor(s, 'web'), spec.prompts.web);
});

test('a published spec is never edited: a change is a new version', (t) => {
  const git = (...a) => execFileSync('git', a, { cwd: SPEC_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }).trim();
  let any = false; try { any = git('rev-parse', '--is-shallow-repository') === 'false'; } catch { /* no git here */ }
  if (!any) return t.skip('needs the git history');
  for (const f of fs.readdirSync(SPEC_DIR)) { const first = git('log', '--diff-filter=A', '--format=%H', '--', f).split('\n').pop(); if (first) assert.deepEqual(raw(f), JSON.parse(git('show', `${first}:./${f}`)), `${f} was changed after it was published`); }
  for (const f of git('log', '--diff-filter=A', '--name-only', '--format=', '--relative', '--', '.').split('\n').filter((x) => x.endsWith('.json'))) assert.ok(fs.existsSync(path.join(SPEC_DIR, f)), `${f} was published and is gone`);
});

test('scores: out of what was marked, business left out, and nothing marked is not 0', () => {
  const m = (o) => Object.fromEntries(Object.entries(o).map(([k, mark]) => [k, { mark }])), empty = scoreOf(spec, {});
  assert.equal(empty.scored, false); assert.deepEqual(Object.values(empty.parts).map((p) => p.pct), [null, null, null, null]); assert.deepEqual(Object.values(empty.parts).map((p) => p.of), [16, 9, 42, 5]);
  const s = scoreOf(spec, m({ view: 1, win: 0.5, rule1: 0, goal: 1, quality1: 0 })); assert.deepEqual(s.parts.told, { of: 16, marked: 3, pct: 50 }); assert.deepEqual(s.parts.qual, { of: 5, marked: 1, pct: 0 }); assert.equal(s.parts.work.pct, null); assert.equal(s.scored, true);
  assert.deepEqual([empty.all, s.all], [{ of: 72, marked: 0, pct: null }, { of: 72, marked: 4, pct: 38 }], 'all rows together, each counting the same');
  const at = (n) => `2027-01-02T10:0${n}:00Z`, r = (n, by, marks) => ({ created_at: at(n), reviewer: by, scores: { by, marks } });
  const all = [r(3, 'machine', { view: 0.5 }), r(1, 'machine', { view: 0, win: 1 }), r(2, 'owner', { view: 1 })];
  assert.deepEqual([marksOf(all).view.mark, marksOf(all).view.by, marksOf(all).view.machine, marksOf(all).win.by], [1, 'owner', 0.5, 'machine'], 'the owner beats a later machine mark');
  assert.deepEqual([marksOf([...all, r(4, 'owner', { view: null })]).view.mark, marksOf([r(1, 'owner', { view: 1 }), r(2, 'owner', { view: null })]).view], [0.5, undefined]);
});

test('which Forge wrote the document: a commit and a day, or not said', () => {
  assert.deepEqual(['c6b6958', 'C6B6958A1', 'v12', 'c6b69', '', null, {}].map(forgeVersionOf), ['c6b6958', 'c6b6958', null, null, null, null, null]);
  assert.deepEqual(['2027-01-02', '2027-01-02T09:30:00Z', '2027-02-31', '2 Jan 2027', 'today', null].map(forgeDateOf), ['2027-01-02', '2027-01-02', null, null, null, null]);
});

for (const [kind, make] of KINDS) test(`builds of a test game on ${kind}: found, scored by machine and owner, and nobody else`, async (ctx) => {
  let t = Date.parse('2027-01-02T12:00:00Z');
  const store = await make(), app = createApp({ store, teamCodes: [TEAM], viewCodes: ['look'], dashboardPin: PIN, authDelayMs: 0, now: () => new Date((t += 1000)) }), server = http.createServer((q, r) => app.handle(q, r)); await new Promise((r) => server.listen(0, '127.0.0.1', r)); ctx.after(async () => { server.closeAllConnections(); server.close(); await store.close(); });
  const base = `http://127.0.0.1:${server.address().port}`, call = async (p, body, headers = {}) => { const r = await fetch(base + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...headers }, body: body && JSON.stringify(body) }); return { status: r.status, headers: r.headers, json: await r.json().catch(() => null) }; };
  const tool = async (key, name, args) => { const r = (await call('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, { Authorization: `Bearer ${key}` })).json.result, x = r.content[0].text; return r.isError ? { error: x } : JSON.parse(x); };
  const Cookie = String((await call('/api/dash/login', { pin: PIN })).headers.get('set-cookie')).split(';')[0], mark = (body, h = { Cookie }) => call('/api/dash/test-marks', body, h);
  /* The dashboard keeps what it read for a few seconds; any press on the page, even a refused one, makes it read again. */
  const page = async () => { await mark({}); return (await call('/api/dash/test-games', null, { Cookie })).json.games[0]; };
  assert.equal((await call('/api/dash/test-games')).status, 401); assert.deepEqual((await page()).builds, []);

  const start = (id, versions, more = {}) => tool(BENCH, 'start_run', { run_id: id, cohort: 'control', game_name: 'Gravebolt', reporter: 'pc', engine: 'other', engine_version: 'Web: three.js', model: 'claude-opus-5-6', at: '2027-01-02T10:00:00Z', versions, ...more });
  const one = (await start('r1', { run: 'r1', test_game: 'gravebolt', spec_version: '1', made_from: 'prompt', place: 'web' }, { settings: { effort: 'high' } })).build_code, two = (await start('r2', { test_game: 'gravebolt' })).build_code, other = (await start('r3', {}, { game_name: 'Another' })).build_code;
  await tool(BENCH, 'start_run', { run_id: 'r1c', change_of: one, request_no: 'C1', cohort: 'control', engine: 'other', model: 'claude-opus-5-6', at: '2027-01-02T11:30:00Z' });
  let g = await page(), b = g.builds.find((x) => x.code === one); assert.equal(g.builds.length, 2, 'a change is not another build, and other games stay out');
  assert.deepEqual([b.place, b.made_from, b.effort, b.spec_version, b.status, b.minutes, b.changes, b.score.scored, b.can_score], ['Web', 'Plain prompt', 'high', '1', 'running', null, 1, false, true]);
  const c = g.builds.find((x) => x.code === two); assert.deepEqual([c.place, c.made_from, c.effort, c.spec_version, c.can_score, c.score], [null, null, null, null, false, null], 'what a run did not say is never guessed');
  assert.deepEqual([b.forge_version, b.forge_date], [null, null], 'a run without them works as before');
  /* Made from a Forge document: which Forge is kept, even after many other versions, and is never made up. */
  const many = Object.fromEntries(Array.from({ length: 14 }, (_, i) => ['x' + i, i])), forge = { test_game: 'gravebolt', spec_version: '1', made_from: 'forge', place: 'unreal' };
  const f1 = (await start('f1', { ...forge, ...many, forge_version: 'c6b6958', forge_date: '2027-01-02' })).build_code, f2 = (await start('f2', forge)).build_code, f3 = (await start('f3', { ...forge, forge_version: 'latest', forge_date: 'today' })).build_code;
  const fs3 = (await page()).builds; assert.deepEqual([f1, f2, f3].map((k) => { const x = fs3.find((y) => y.code === k); return [x.made_from, x.place, x.forge_version, x.forge_date]; }), [['Forge document', 'Unreal', 'c6b6958', '2027-01-02'], ['Forge document', 'Unreal', null, null], ['Forge document', 'Unreal', null, null]]);
  assert.match(JSON.stringify((await call('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/list' }, { Authorization: `Bearer ${BENCH}` })).json), /forge_version.*forge_date/);
  await tool(BENCH, 'finish_run', { build_code: one, outcome: 'shipped', at: '2027-01-02T11:00:00Z', cost_usd: 12.5, asset_usd: 1 }); b = (await page()).builds.find((x) => x.code === one); assert.deepEqual([b.minutes, b.usd, b.usd_reported, b.outcome], [60, 13.5, true, 'shipped']);

  /* A machine's marks, through ForgeBench's own key. */
  const sheet = (marks, more = {}) => ({ build_code: one, event_id: 'e1', reviewer: 'ForgeBench checks', sheet: { test_game: 'gravebolt', spec_version: '1', marks }, ...more });
  const sent = await tool(BENCH, 'record_review', sheet({ view: 1, win: 0.5, quality1: 0, goal: 1, nothing: 1, camera: 7 })); assert.deepEqual([sent.recorded, sent.marked, sent.ignored], [true, 3, ['goal', 'nothing', 'camera']]);
  assert.equal((await tool(BENCH, 'record_review', sheet({ view: 0 }))).note, 'already recorded');
  assert.match((await tool(BENCH, 'record_review', sheet({ view: 1 }, { event_id: 'e2', sheet: { spec_version: '2', marks: { view: 1 } } }))).error, /version 1/); assert.match((await tool(BENCH, 'record_review', sheet({ view: 1 }, { event_id: 'e3', build_code: two }))).error, /does not say/);
  assert.match((await tool(OPEN, 'record_review', sheet({ view: 0 }, { event_id: 'e4' }))).error, /can't score/);
  b = (await page()).builds.find((x) => x.code === one); assert.deepEqual([b.score.parts.told, b.score.parts.qual.pct, b.score.parts.work.pct, b.marks.view.by, b.marks.view.judge], [{ of: 16, marked: 2, pct: 75 }, 0, null, 'machine', 'ForgeBench checks']);

  /* The owner's, from the signed-in page only. */
  for (const h of [{}, { Authorization: `Bearer ${TEAM}` }, { Authorization: `Bearer ${BENCH}` }, { Authorization: 'Bearer look' }]) assert.equal((await mark({ build_code: one, marks: { win: 1 } }, h)).status, 401);
  assert.equal((await mark({ build_code: one, spec_version: '1', marks: { win: 1, who: 1 } })).status, 200); b = (await page()).builds.find((x) => x.code === one); assert.deepEqual([b.marks.win.by, b.marks.win.machine, b.score.parts.told.pct, b.score.parts.work.marked], ['owner', 0.5, 100, 1]);
  await mark({ build_code: one, marks: { win: null, who: null } }); b = (await page()).builds.find((x) => x.code === one); assert.deepEqual([b.marks.win.by, b.score.parts.told.pct, b.marks.who], ['machine', 75, undefined]);
  for (const body of [{ build_code: two, marks: { view: 1 } }, { build_code: other, marks: { view: 1 } }, { build_code: 'FB-NONE', marks: { view: 1 } }, { build_code: one, marks: { view: 2 } }, { build_code: one, marks: [] }, { build_code: one, marks: { price: 1 } }]) assert.equal((await mark(body)).status, 400);

  /* Marks are kept apart from the ordinary reviews everywhere else, and a run's own gate still counts. */
  await tool(BENCH, 'record_review', { build_code: one, event_id: 'gate', kind: 'gate', gate_passed: 3, gate_total: 4 });
  assert.deepEqual((await call(`/api/dash/run/${one}`, null, { Cookie })).json.reviews.map((r) => r.kind), ['gate']); assert.deepEqual((await app.service.listBuilds()).find((x) => x.build_code === one).reviews.map((r) => r.kind), ['gate']);
  assert.ok((await call('/api/report-check', null, { Authorization: `Bearer ${BENCH}` })).json.features.includes('test_sheet'));
});

test('the page opens, is linked from the dashboard, and names nobody', async () => {
  const pub = path.resolve(SPEC_DIR, '..', 'public'), html = fs.readFileSync(path.join(pub, 'test-games.html'), 'utf8');
  for (const [, js] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(js);
  for (const f of ['dashboard', 'problems']) assert.match(fs.readFileSync(path.join(pub, f + '.html'), 'utf8'), /href="test-games\.html"/);
  assert.match(html, /This prompt is locked\. Any change to it makes a new version\./);
  for (const t of [html, ...fs.readdirSync(SPEC_DIR).map((f) => JSON.stringify(raw(f))), fs.readFileSync(path.resolve(SPEC_DIR, '..', 'src', 'test-games.mjs'), 'utf8')]) assert.doesNotMatch(t, /\bEd(ward)?\b|\w@\w|https?:\/\/|\.internal\b/);
  const app = createApp({ store: createMemoryStore(), teamCodes: [TEAM], dashboardPin: PIN }), server = http.createServer((q, r) => app.handle(q, r)); await new Promise((r) => server.listen(0, '127.0.0.1', r));
  assert.equal((await fetch(`http://127.0.0.1:${server.address().port}/test-games.html`)).status, 200); server.closeAllConnections(); await new Promise((r) => server.close(r));
});
