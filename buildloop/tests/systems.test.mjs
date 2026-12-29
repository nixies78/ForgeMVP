/**
 * The system a run was built in (UEFN, Unreal or AI's choice), the AI's choice group, problems counted by system, and what a ForgeBench key may and
 * may not do with problems and library assets (2026-12-29). The secrets below are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.mjs';
import { createMemoryStore } from '../src/memory-store.mjs';
import { createPgStore } from '../src/pg-store.mjs';
import { migrate } from '../src/migrate.mjs';
import { createService } from '../src/service.mjs';
import { createDashboard } from '../src/dashboard.mjs';
import { createReportKeys, GROUPS } from '../src/report-key.mjs';
import { systemOf } from '../src/systems.mjs';
import { scrub } from '../src/scrub.mjs';
let PGlite = null; try { ({ PGlite } = await import('@electric-sql/pglite')); } catch { /* optional */ }
const poolOf = (db) => ({ query: (q, p) => (p && p.length ? db.query(q, p) : db.exec(q).then((r) => r[r.length - 1] || { rows: [] })), connect: async () => ({ query: (q, p) => (p && p.length ? db.query(q, p) : db.exec(q).then((r) => r[r.length - 1] || { rows: [] })), release() {} }), end: () => db.close() });
const stores = { memory: async () => createMemoryStore(), ...(PGlite ? { postgres: async () => { const s = await createPgStore({ pool: poolOf(new PGlite()) }); await migrate(s); return s; } } : {}) };
const BENCH = { identity: { name: 'ForgeBench', group: null, bench: true, print: 'p1' } }, PERSON = { identity: { name: 'Sam', group: 'control', bench: false, print: 'p2' } };
const now = () => new Date('2026-12-29T20:00:00Z'), T = (hm) => `2026-12-29T${hm}:00Z`;

test('the system comes from engine and engine_version, and says unknown when nobody said', () => {
  const of = (engine, engine_version) => { const s = systemOf({ engine, engine_version }); return [s.id, s.label]; };
  assert.deepEqual(of('uefn', '44.00'), ['uefn', 'UEFN 44.00']); assert.deepEqual(of('unreal', '5.6'), ['unreal', 'Unreal 5.6']); assert.deepEqual(of('unreal', 'Unreal 5.6'), ['unreal', 'Unreal 5.6']); assert.deepEqual(of('unreal', null), ['unreal', 'Unreal']);
  assert.deepEqual(of('other', 'Web: three.js'), ['ai-choice', 'Web: three.js']); assert.deepEqual(of('godot', '4.4'), ['ai-choice', 'Godot 4.4']);
  assert.equal(of('other', null)[0], 'ai-choice'); assert.match(of('other', null)[1], /^Unknown/); assert.deepEqual(of(null, null), ['unknown', 'Unknown']); assert.equal(systemOf(null).id, 'unknown');
});

for (const [kind, open] of Object.entries(stores)) {
  const setup = async () => {
    const store = await open(), t = createService(store, { now }).tools, dash = createDashboard(store, { now, ttlMs: 0 });
    const run = async (id, o = {}) => { const { build_code: c } = await t.start_run({ run_id: 'pc/' + id, cohort: 'control', game_name: 'Doom clone', title: id, reporter: 'pc', engine: 'unreal', engine_version: '5.6', model: 'claude-opus-5-6', at: T('08:00'), versions: { run: id, computer: 'pc' }, ...o }, BENCH); await t.finish_run({ build_code: c, outcome: 'shipped', at: T('08:30'), cost_usd: 2 }, BENCH); return c; };
    return { store, t, dash, run, close: async () => { if (store.close) await store.close(); } };
  };

  test(`AI's choice on ${kind}: its own group and total, never Control's; old runs stay where they are`, async () => {
    const { store, t, dash, run, close } = await setup();
    const unreal = await run('Unreal_R01'), old = (await t.start_run({ game_name: 'Old', engine: 'uefn', engine_version: '44.00', model: 'claude-opus-5-6', cohort: 'test' }, {})).build_code;
    await store.insert('builds', { build_code: 'FB-VERYOLD', game_id: (await store.get('builds', old)).game_id, revision_no: 0, started_at: T('07:00'), status: 'finished', ended_at: T('07:20'), versions: {} });
    const before = await dash.overview({}), was = Object.fromEntries(before.runs.map((r) => [r.code, r.cohort]));
    const web = await run('Web_R01', { cohort: 'ai-choice', engine: 'other', engine_version: 'Web: three.js' });
    const o = await dash.overview({}), row = (c) => o.runs.find((r) => r.code === c);
    assert.equal(row(web).cohort, 'ai-choice'); assert.equal(row(web).system_label, 'Web: three.js'); assert.equal(row(unreal).system_label, 'Unreal 5.6'); assert.equal(row(old).system_label, 'UEFN 44.00'); assert.equal(row('FB-VERYOLD').system_label, 'Unknown');
    for (const [c, g] of Object.entries(was)) assert.equal(row(c).cohort, g, 'an old run keeps its group');
    assert.deepEqual(o.compare.control, before.compare.control, "Control's totals do not move"); assert.equal(o.compare['ai-choice'].runs, 1);
    const g = Object.fromEntries(o.same_game.find((x) => x.game === 'Doom clone').groups.map((x) => [x.group, x])); assert.equal(g.control.builds, 1); assert.equal(g['ai-choice'].builds, 1); assert.deepEqual([g.control.list[0].system, g['ai-choice'].list[0].system], ['Unreal 5.6', 'Web: three.js']); assert.equal(g['ai-choice'].name, "AI's choice (no Unreal)");
    assert.deepEqual((await dash.overview({ cohort: 'ai-choice' })).runs.map((r) => r.code), [web]); assert.ok(!(await dash.overview({ cohort: 'control' })).runs.some((r) => r.code === web));
    for (const [system, code] of [['ai-choice', web], ['unreal', unreal], ['uefn', old], ['unknown', 'FB-VERYOLD']]) assert.deepEqual((await dash.overview({ system })).runs.map((r) => r.code), [code], system);
    assert.deepEqual(o.systems.map((x) => [x.id, x.runs]), [['uefn', 1], ['unreal', 1], ['ai-choice', 1], ['unknown', 1]]); assert.deepEqual(o.game_rows.find((x) => x.game === 'Doom clone').systems.sort(), ['Unreal 5.6', 'Web: three.js']);
    assert.equal((await dash.run(web)).build.settings.system, 'Web: three.js'); assert.equal((await dash.run(unreal)).build.settings.system, 'Unreal 5.6'); assert.ok(!('engine_version' in (await dash.run(web)).build.settings));
    assert.equal((await dash.setGroup({ codes: [unreal], group: 'ai-choice' })).group, 'ai-choice'); await assert.rejects(() => dash.setDefaultGroup({ group: 'ai-choice' }), /control or test/);
    await close();
  });

  test(`problems on ${kind}: a ForgeBench key adds them to its own runs, scrubbed and once; they are counted by system`, async () => {
    const { store, t, dash, run, close } = await setup();
    const unreal = await run('Unreal_R01'), web = await run('Web_R01', { cohort: 'ai-choice', engine: 'other', engine_version: 'Web: three.js' }), sams = (await t.start_run({ game_name: "Sam's", engine: 'uefn', model: 'x' }, PERSON)).build_code;
    const add = (code, error, o = {}, ctx = BENCH) => t.report_problem({ build_code: code, stage: 'building', error, minutes: 4, at: T('08:10'), ...o }, ctx);
    await add(web, 'Failed to load C:\\Users\\jane.doe\\game\\main.js, mail jane@example.com', { cause: 'token=abcdefgh12345678', fix: 'Used Bearer abcdefghijklmnop1234', suggested_upgrade: 'Do it better' });
    const [p] = await store.list('problems', { build_code: web, stage: 'building' }); assert.doesNotMatch(JSON.stringify(p), /jane|abcdefgh/); assert.match(p.error, /main\.js/); assert.equal(new Date(p.created_at).toISOString(), '2026-12-29T08:10:00.000Z');
    assert.equal((await store.list('upgrades')).length, 0, 'the upgrades log is not touched');
    const all = async () => JSON.stringify((await store.list('problems')).map((x) => ({ ...x, created_at: new Date(x.created_at).toISOString() })).sort((a, b) => (a.id < b.id ? -1 : 1))), one = await all();
    assert.equal((await add(web, 'Failed to load C:\\Users\\jane.doe\\game\\main.js, mail jane@example.com', { fix: 'another fix' })).note, 'already recorded'); assert.equal(await all(), one, 'sent again: nothing is added or changed');
    await add(web, 'Second', { event_id: 'e2' }); await add(web, 'Second, worded differently', { event_id: 'e2' }); await add(unreal, 'Shader would not compile');
    const three = await all(), spend = (await dash.run(web)).run.spend.usd;
    await assert.rejects(() => add(sams, 'x'), /not started with a ForgeBench key/); await assert.rejects(() => add(web, 'x', { stage: 'Metrics', cause: '{"cost_usd":9999}' }), /metrics/); await assert.rejects(() => add(web, ''), /error/); await assert.rejects(() => add(web, 'x', { at: T('23:00') }), /future/);
    assert.equal(await all(), three, 'a refused problem leaves nothing'); assert.equal((await dash.run(web)).run.spend.usd, spend);
    await add(sams, 'Verse error 3512', {}, PERSON);
    const r = await dash.problems({}), by = Object.fromEntries(r.by_system.map((x) => [x.id, x]));
    assert.equal(r.total_problems, 4); assert.deepEqual(['uefn', 'unreal', 'ai-choice'].map((k) => [by[k].total_problems, by[k].runs, by[k].runs_with_problems]), [[1, 1, 1], [1, 1, 1], [2, 1, 1]]);
    assert.deepEqual(by['ai-choice'].built_with, ['Web: three.js']); assert.equal(by['ai-choice'].top.reduce((n, x) => n + x.count, 0), 2);
    const f = await dash.problems({ system: 'ai-choice' }); assert.equal(f.total_problems, 2); assert.equal(f.runs, 1); assert.ok(f.by_type.every((x) => x.examples.every((y) => y.run === web))); assert.deepEqual(f.by_system, r.by_system, 'every system is still counted beside it');
    for (const [k, v] of [['kept', 200]]) { for (let i = 0; i < v; i++) await add(unreal, `n ${i}`).catch(() => {}); assert.equal((await store.list('problems', { build_code: unreal })).length, v, k); }
    await close();
  });

  test(`library assets on ${kind}: a ForgeBench key adds, and never changes, checks off or deletes`, async () => {
    const { store, t, run, close } = await setup();
    const unreal = await run('Unreal_R01'), web = await run('Web_R01', { cohort: 'ai-choice', engine: 'other', engine_version: 'Web: three.js' }), sams = (await t.start_run({ game_name: "Sam's", engine: 'unreal', engine_version: '5.6', model: 'x' }, PERSON)).build_code;
    await t.add_library_asset({ build_code: sams, path: '/Game/Props/Crate', kind: 'static-mesh', title: 'A crate', placed: true, source: 'team' }, PERSON);
    const crate = async () => JSON.stringify(await store.get('library_assets', 'unreal:/Game/Props/Crate')), was = await crate();
    const add = (code, path, o = {}) => t.add_library_asset({ build_code: code, path, kind: 'model', placed: true, status: 'verified', ...o }, BENCH);
    assert.equal((await add(unreal, '/Game/Props/Crate', { title: 'Mine now', tags: ['x'], notes: 'changed' })).created, false); await add(unreal, '/Game/Props/Crate'); assert.equal(await crate(), was, "somebody else's entry is left as it is"); assert.equal((await store.list('library_events', { build_code: unreal })).length, 1);
    const made = await add(web, 'models/old tree.glb', { title: 'A tree by jane@example.com' }); assert.equal(made.status, 'unverified'); assert.equal(made.created, true);
    const tree = (await store.list('library_assets')).find((x) => /tree/.test(x.path)); assert.equal(tree.engine, 'other'); assert.equal(tree.status, 'unverified', 'nothing is approved by a program'); assert.equal(tree.verified_version, null); assert.equal(tree.source, 'made-in-build'); assert.doesNotMatch(tree.title, /jane/);
    for (const bad of ['../../secret.txt', 'C:\\Users\\jane\\a.glb', 'https://x.y/z.glb', '']) await assert.rejects(() => add(web, bad), /path/, bad);
    await assert.rejects(() => add(sams, '/Game/A/B'), /not started with a ForgeBench key/);
    for (const n of ['report_library_asset', 'request_asset', 'find_asset', 'suggest_upgrade', 'list_upgrades']) await assert.rejects(() => t[n]({ build_code: web, path: tree.path, outcome: 'broken', kind: 'model', description: 'x', title: 'x' }, BENCH), /can't use/);
    assert.equal((await store.list('library_assets')).length, 2);
    await close();
  });
}

test('only a ForgeBench key can name the new group; the pages open with it', async () => {
  const TEAM = 'team-code-for-tests-1', keys = createReportKeys({ secretParts: [TEAM] });
  assert.equal(keys.verify(keys.mint({ name: 'Sam', group: 'ai-choice' })).group, null); assert.equal(keys.verify(keys.mint({ name: 'Sam', group: 'control' })).group, 'control');
  const app = createApp({ store: createMemoryStore(), teamCodes: [TEAM], dashboardPin: '4826', authDelayMs: 0 }), server = http.createServer((q, r) => app.handle(q, r)); await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`, call = (p, key, body) => fetch(base + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) }, body: body && JSON.stringify(body) });
  const open = (await (await call('/kit/mcp.json?name=Sam&group=ai-choice')).json()).mcpServers['forge-build-reporter'].headers.Authorization.slice(7); assert.deepEqual((await (await call('/api/report-check', open)).json()).groups, []);
  const c = await (await call('/api/report-check', keys.mint({ name: 'ForgeBench', bench: true }))).json(); assert.deepEqual(c.groups, GROUPS); assert.ok(c.groups.includes('ai-choice') && c.features.includes('problems') && c.features.includes('assets'));
  const bench = keys.mint({ name: 'ForgeBench', bench: true }); for (const [p, body] of [['/api/library'], ['/api/library/review', { path: '/Game/A/B', status: 'verified' }], ['/api/library/import', { entries: [] }], ['/api/upgrades'], ['/api/dash/problems'], ['/api/dash/group', { codes: ['x'], group: 'test' }], ['/api/dash/default-group', { group: 'test' }]]) assert.equal((await call(p, bench, body)).status, 401, p);
  for (const p of ['dashboard', 'problems', 'library', 'runs', 'builds']) { const html = await (await call(`/${p}.html`)).text(); for (const [, js] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(js.replace(/^import .*$/gm, '')); }
  server.closeAllConnections(); await new Promise((r) => server.close(r));
});

test('scrubbing takes out keys, emails and names in paths, and leaves the message readable', () => {
  for (const [from, gone] of [['key sk-abcdefghijklmnop1234', /abcdefg/], ['API_KEY="hunter2hunter2"', /hunter2/], ['Authorization: Bearer abcdefghijklmnop', /abcdefg/], ['postgres:' + '//sam:pass1234@db/x', /pass1234/], ['/home/jane/x and /Users/jane/y', /jane/], ['C:/Users/Jane Doe/x.js', /Jane|Doe/], ['password: letmein99', /letmein/], ['open C:\\\\Users\\\\jane\\\\x', /jane/]]) assert.doesNotMatch(scrub(from), gone, from);
  for (const t of ['Cannot read properties of undefined (reading "x")', 'Shader M_Lava failed at line 12: expected ; near token', '/Game/Props/SM_Crate would not load', 'The key pickup does not open the door']) assert.equal(scrub(t), t);
});
