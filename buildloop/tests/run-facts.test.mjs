// A run stopped on purpose, where a run's time went, and what it used (2026-12-30). The field names are ForgeBench's own; the figures are those of a real stopped run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryStore } from '../src/memory-store.mjs';
import { createPgStore } from '../src/pg-store.mjs';
import { migrate } from '../src/migrate.mjs';
import { createService } from '../src/service.mjs';
import { createDashboard } from '../src/dashboard.mjs';
import { TOOL_DEFS } from '../src/mcp.mjs';
import { cleanFacts, cleanTime, factsOf } from '../src/run-facts.mjs';
let PGlite = null; try { ({ PGlite } = await import('@electric-sql/pglite')); } catch { /* optional */ }
const poolOf = (db) => { const query = (q, p) => (p && p.length ? db.query(q, p) : db.exec(q).then((r) => r[r.length - 1] || { rows: [] })); return { query, connect: async () => ({ query, release() {} }), end: async () => {} }; };
const stores = { memory: async () => createMemoryStore(), ...(PGlite ? { postgres: async () => { const s = await createPgStore({ pool: poolOf(new PGlite()) }); await migrate(s); return s; } } : {}) };
const ctx = { identity: { name: 'ForgeBench', group: null, bench: true, print: 'p1' } }, T = (hm) => `2026-12-18T${hm}:00Z`, now = () => new Date('2026-12-18T20:00:00Z');
const TIME = { activity: { setup: 1.4, code: 1.2, art: 1.2, level: 3.7, testing: 0.0, waiting: 0.2 }, total: 7.6, ai_writing: 7.2, tools_running: 0.2, start_up: 0.2, final_check: 0.0 };
const FACTS = { machine: 'lab-1', model: 'x', minutes_limit: 90, usd_limit: 25, engine: 'Unreal 5.8.4', forgebench: '23', brief: '412 words, version 3a1f', design_document: 'none', working_rules: 'version 9c2e', assets: 'made by the AI itself, no asset service', tools: 'closed box: our tools only' };

for (const [kind, open] of Object.entries(stores)) test(`stopped on purpose, time and facts on ${kind}`, async () => {
  const store = await open(), t = createService(store, { now }).tools, dash = createDashboard(store, { now, ttlMs: 0 });
  const run = async (id, from, to, usd, end = {}, o = {}) => {
    const { build_code: c } = await t.start_run({ run_id: 'pc/' + id, cohort: 'control', game_name: 'Cinder', reporter: 'pc', engine: 'unreal', model: 'claude-opus-5-6', at: T(from), versions: { run: id, computer: 'pc' }, ...o }, ctx);
    await t.report_problem({ build_code: c, event_id: id + '/1', error: '[Build error] it would not compile', minutes: 5, at: T(from) }, ctx);
    await t.finish_run({ build_code: c, outcome: 'shipped', at: T(to), cost_usd: usd, ...end }, ctx); return c;
  };
  const good = await run('R1', '08:00', '08:40', 8, { time: TIME, facts: FACTS });
  const old = await run('R2', '09:00', '09:20', 4);
  const cut = await run('R3', '10:00', '10:08', 0.97, { outcome: 'stopped', time: TIME, facts: { ...FACTS, brief: '20 words, version ffff' } });
  let o = await dash.overview({}); const row = (c) => o.runs.find((r) => r.code === c);

  /* Kept in the list with its cost, and in no average, comparison or count of what went wrong. */
  assert.deepEqual([o.kpis.runs, o.kpis.stopped, o.kpis.spend.usd, o.kpis.problems, o.kpis.minutes_lost], [3, 1, 12.97, 2, 10]);
  assert.deepEqual([row(cut).outcome, row(cut).stopped, row(cut).spend.usd, row(cut).problems], ['stopped', true, 0.97, 1]);
  assert.deepEqual([o.compare.control.runs, o.compare.control.shipped, o.compare.control.avg_minutes], [2, 2, 30]);
  assert.deepEqual([o.same_game[0].groups[0].builds, o.same_game[0].groups[0].total_usd], [2, 6]);
  assert.deepEqual([o.game_rows[0].runs, o.game_rows[0].stopped, o.game_rows[0].problems, o.game_rows[0].spend.usd], [3, 1, 2, 12.97]);
  const p = await dash.problems({}); assert.deepEqual([p.runs, p.total_problems, p.data_notes.stopped_runs, p.data_notes.stopped_problems], [2, 2, 1, 1]);
  assert.equal((await dash.run(cut)).problems.filter((x) => !x.metrics).length, 1, 'its own page still shows everything');
  assert.deepEqual((await dash.overview({ status: 'stopped' })).runs.map((r) => r.code), [cut]);

  /* The split reaches the time chart, in the reporter's own numbers. */
  assert.deepEqual(row(good).breakdown, { source: 'measured', parts: [{ k: 'setup', min: 1.4 }, { k: 'code', min: 1.2 }, { k: 'art', min: 1.2 }, { k: 'level', min: 3.7 }, { k: 'waiting', min: 0.2 }], working: 7.5, waiting: null });
  assert.equal(o.time_split.parts.find((x) => x.k === 'level').min, 7.4);
  assert.equal(row(good).prompts, null, 'a time split is not a count of prompts');
  assert.equal(row(good).spend.usd, 8);

  /* What it used: kept, filtered and compared. The model, the limits and the engine have their own places, so they are not kept twice. */
  assert.deepEqual(row(good).facts, { machine: 'lab-1', brief: '412 words, version 3a1f', design_document: 'none', working_rules: 'version 9c2e', assets: 'made by the AI itself, no asset service', tools: 'closed box: our tools only', forgebench: '23' });
  assert.deepEqual(row(old).facts, { machine: 'pc' }, 'an older report still says which computer it was');
  assert.deepEqual((await dash.overview({ brief: '412 words, version 3a1f' })).runs.map((r) => r.code), [good]);
  assert.deepEqual((await dash.overview({ brief: 'not recorded' })).runs.map((r) => r.code), [old]);
  assert.deepEqual(o.facts.find((x) => x.id === 'machine').values, [{ value: 'lab-1', runs: 2 }, { value: 'pc', runs: 1 }]);
  assert.equal(o.compare_by, null);
  const by = (await dash.overview({ compare: 'machine' })).compare_by;
  assert.deepEqual(by.rows.map((r) => [r.value, r.runs, r.stopped, r.counted, r.avg_usd, r.avg_minutes, r.avg_problems, r.time.length]), [['lab-1', 2, 1, 1, 8, 40, 1, 5], ['pc', 1, 0, 1, 4, 20, 1, 0]]);
  assert.equal((await dash.overview({ compare: '__proto__' })).compare_by, null);

  /* The same report again, or a later one that says something else, changes nothing that was said. */
  const saved = JSON.stringify([await store.get('builds', good), (await store.list('problems', { build_code: good })).length]);
  await t.finish_run({ build_code: good, outcome: 'abandoned', at: T('08:50'), cost_usd: 8, time: { activity: { code: 99 } }, facts: { machine: 'other' } }, ctx);
  assert.equal(JSON.stringify([await store.get('builds', good), (await store.list('problems', { build_code: good })).length]), saved);

  /* The owner's word on an older run: the run's own report stays, and it can be taken back. */
  const was = JSON.stringify(await store.get('builds', old)), bad = await run('R4', '11:00', '11:10', 1, { outcome: 'abandoned' });
  assert.equal((await dash.overview({})).compare.control.runs, 3, 'one that did not work out does count');
  await dash.setStopped({ code: bad }); o = await dash.overview({});
  assert.deepEqual([row(bad).outcome, row(bad).outcome_reported, o.compare.control.runs, (await store.get('builds', bad)).outcome], ['stopped', 'abandoned', 2, 'abandoned']);
  assert.equal((await createService(store, { now }).listBuilds()).find((b) => b.build_code === bad).outcome, 'stopped');
  await dash.setStopped({ code: bad, stopped: false }); o = await dash.overview({}); assert.equal(row(bad).outcome, 'abandoned');
  assert.equal(JSON.stringify(await store.get('builds', old)), was);
  await assert.rejects(dash.setStopped({ code: cut, stopped: false }), /said itself/); await assert.rejects(dash.setStopped({ code: 'FB-NONE' }), /Unknown/);

  /* A stopped change is not "didn't work". Its money is in what the build took, not in the comparison. */
  await t.log_change({ build_code: good, request_no: 'C01', words: 'Darker', type: 'change', round: 1, asked_at: T('12:00') }, ctx);
  await run('c1', '12:10', '12:20', 2, { outcome: 'stopped' }, { change_of: good, request_no: 'C01', attempt: 1 });
  const b = (await dash.run(good)).build; assert.deepEqual([b.requests[0].state, b.total.usd, b.fair_total.usd], ['stopped on purpose', 10, 8]);
});

test('any reporter may send them, or leave them out, and rubbish is dropped', async () => {
  const store = createMemoryStore(), t = createService(store, { now }).tools, dash = createDashboard(store, { now, ttlMs: 0 });
  const { build_code: c } = await t.start_run({ game_name: 'Garden', engine: 'uefn', model: 'claude-opus-5-6', reporter: 'Kim', facts: { computer: 'desk', brief_version: 'v3', design_version: '2b9c', assets: ['Fab', 'our own'], tools: { no: 1 }, secret: 'x' }, versions: { facts: 'x', pack: '1' } });
  await t.finish_run({ build_code: c, outcome: 'Stopped', time: { activity: { code: 3, sorting: 2, art: -1, level: 'many' } } });
  const r = (await dash.overview({})).runs[0];
  assert.deepEqual(r.facts, { machine: 'desk', brief: 'v3', design_document: '2b9c', assets: 'Fab, our own' });
  assert.deepEqual(r.breakdown.parts, [{ k: 'code', min: 3 }, { k: 'other', min: 2 }]);
  assert.equal(r.stopped, true);
  const { build_code: d } = await t.start_run({ game_name: 'Plain', engine: 'uefn', model: 'claude-opus-5-6' }); await t.finish_run({ build_code: d, outcome: 'partial' });
  assert.deepEqual((await dash.run(d)).run.facts, {});
  await assert.rejects(t.finish_run({ build_code: d, outcome: 'gave up' }), /stopped/);
  for (const v of [null, 'x', [], {}, { activity: {} }, { activity: { code: 0 } }, { activity: 'x' }]) assert.equal(cleanTime(v), null);
  for (const v of [null, 'x', [], {}, { machine: '' }]) assert.equal(cleanFacts(v), null);
  assert.equal(cleanFacts({ brief: 'x'.repeat(999) }).brief.length, 160);
  assert.deepEqual(factsOf(null), {}); assert.deepEqual(factsOf({ design: '7', facts: { design_document: '8' } }), { design_document: '8' });
  const f = TOOL_DEFS.find((x) => x.name === 'finish_run').inputSchema; assert.ok(f.properties.outcome.enum.includes('stopped') && f.properties.time && f.properties.facts); assert.deepEqual(f.required, ['build_code', 'outcome']);
});
