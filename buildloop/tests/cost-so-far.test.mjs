/**
 * What a build has cost (2027-01-02): a ForgeBench build or a test game is never priced by the clock, a running one can say what it has cost so far, and
 * a guess is always called a guess. On the memory store and on real Postgres code (pglite), through the app. Every run here is made up.
 *
 * Run:  node buildloop/tests/cost-so-far.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { createApp } from '../src/app.mjs';
import { createDashboard } from '../src/dashboard.mjs';
import { createMemoryStore } from '../src/memory-store.mjs';
import { createPgStore } from '../src/pg-store.mjs';
import { migrate } from '../src/migrate.mjs';
import { createReportKeys } from '../src/report-key.mjs';
import { addCosts, averageCost, spendOf } from '../src/prices.mjs';

let PGlite = null; try { ({ PGlite } = await import('@electric-sql/pglite')); } catch { /* not installed */ }
const pgStore = async () => { const db = new PGlite(), store = await createPgStore({ pool: { async query(q, p) { if (!p || !p.length) { const r = await db.exec(q); return r[r.length - 1] || { rows: [] }; } return db.query(q, p); }, async end() { await db.close(); } } }); await migrate(store); return store; };
const KINDS = [['the memory store', async () => createMemoryStore()], ...(PGlite ? [['Postgres', pgStore]] : [])];
const TEAM = 'team-code-for-tests-1', keys = createReportKeys({ secretParts: [TEAM] }), BENCH = keys.mint({ name: 'ForgeBench', bench: true }), OPEN = keys.mint({ name: 'Sam', group: 'control' });
const T = (x) => `2027-01-02T${x}:00Z`, NOW = new Date(T('12:00'));
const html = fs.readFileSync(new URL('../public/dashboard.html', import.meta.url), 'utf8');
const costParts = new Function(html.slice(html.indexOf('function costParts('), html.indexOf('const costHtml =')) + '; return costParts;')();
const words = (c) => { const p = costParts(c); return [p.text, ...p.notes].join(' | '); };

for (const [kind, make] of KINDS) test(`costs on ${kind}: not known, so far, final, cut off and guessed`, async (ctx) => {
  const store = await make(), app = createApp({ store, teamCodes: [TEAM], dashboardPin: '4826', now: () => NOW }), server = http.createServer((q, r) => app.handle(q, r)); await new Promise((r) => server.listen(0, '127.0.0.1', r)); ctx.after(async () => { server.closeAllConnections(); server.close(); await store.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const tool = async (key, name, args) => { const r = await fetch(base + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), x = (await r.json()).result; return x.isError ? { error: x.content[0].text } : JSON.parse(x.content[0].text); };
  const start = async (id, more = {}) => (await tool(BENCH, 'start_run', { run_id: id, cohort: 'control', game_name: 'Made up', reporter: 'pc', engine: 'other', engine_version: 'Web: three.js', model: 'claude-opus-5-6', at: T('10:00'), versions: { run: id, computer: 'pc', test_game: 'gravebolt', spec_version: '1', made_from: 'prompt', place: 'web' }, ...more })).build_code;
  const so = (code, more = {}) => tool(BENCH, 'log_stage', { build_code: code, stage: 'building', status: 'start', kind: 'building', ...more });
  const dash = () => createDashboard(store, { now: () => NOW }), spend = async (code) => (await dash().run(code)).run.spend, total = async (code) => words((await dash().run(code)).build.total.cost);
  const row = async (code) => (await app.service.testGames.page(await dash().testRuns())).games[0].builds.find((b) => b.code === code);
  assert.ok((await (await fetch(base + '/api/report-check', { headers: { Authorization: `Bearer ${BENCH}` } })).json()).features.includes('cost_so_far'));

  /* Running, no cost. What ForgeBench sends today is answered exactly as before. */
  const a = await start('a'); assert.deepEqual(await so(a, { at: T('10:01') }), { stage: 'building', status: 'open' });
  assert.deepEqual(await so(a, { note: 'Half way' }), { stage: 'building', status: 'open', note: 'already open' });
  assert.deepEqual([(await spend(a)).usd, await total(a), (await row(a)).usd, (await row(a)).usd_unknown], [null, 'Not known yet', null, 'Not known yet']);

  /* Running, with a cost: repeated, late and simultaneous reports never lower or double it. */
  assert.deepEqual((await so(a, { at: T('10:20'), cost_usd: 2.86, tokens_out: 1000, tokens_cache_read: 5e6 })).so_far, { cost_usd: 2.86, tokens: { input: 0, output: 1000, cache_read: 5e6, cache_write: 0 } });
  for (const x of [{ at: T('10:20'), cost_usd: 2.86, tokens_out: 1000 }, { at: T('10:10'), cost_usd: 1.1, tokens_out: 400 }]) assert.equal((await so(a, x)).so_far.cost_usd, 2.86);
  await Promise.all([7.44, 3, 5, 7.44, 6].map((cost_usd) => so(a, { at: T('10:40'), cost_usd })));
  assert.deepEqual([(await spend(a)).usd, (await spend(a)).so_far, await total(a)], [7.44, true, '$7.44 so far']); assert.deepEqual([(await row(a)).usd, (await row(a)).usd_so_far], [7.44, true]);
  for (const cost_usd of [0, -5, 'lots', 99999]) assert.equal((await so(a, { cost_usd })).so_far, undefined);
  assert.equal((await spend(a)).usd, 7.44); assert.equal((await store.list('problems', { build_code: a })).length, 1, 'one record, however many reports');
  let v = await dash().run(a); assert.deepEqual([v.problems.length, v.run.problems], [0, 0], 'it is not a problem, and not a final figure');

  /* Finished: the final cost replaces it, even when it is lower, and nothing late brings the other back. */
  await so(a, { status: 'done', at: T('10:50') }); await tool(BENCH, 'finish_run', { build_code: a, outcome: 'shipped', at: T('11:00'), cost_usd: 7.4, tokens_out: 9000, asset_usd: 1 });
  assert.equal((await so(a, { at: T('10:55'), cost_usd: 9 })).note, 'already recorded');
  assert.deepEqual([(await spend(a)).usd, (await spend(a)).so_far, await total(a), (await row(a)).usd], [7.4, undefined, '$8.40', 8.4]);

  /* Cut off: what it last said, or more. With nothing said, nothing is made up. */
  const b = await start('b'), c = await start('c'); await so(b, { at: T('10:20'), cost_usd: 3.5 });
  for (const code of [b, c]) await tool(BENCH, 'finish_run', { build_code: code, outcome: 'abandoned', at: T('10:30') });
  assert.deepEqual([await total(b), await total(c), (await row(b)).usd_at_least, (await row(c)).usd_unknown], ['$3.50 or more', 'Not recorded', true, 'Not recorded']);
  /* Tokens only: an estimate so far, never a clock guess. */
  const d = await start('d'); await so(d, { at: T('10:20'), tokens_out: 1e6 }); assert.match(await total(d), /^~\$20\.00 so far$/);

  /* Another key can't send one, and a ForgeBench key can't send one for somebody else's run. */
  const old = (await tool(OPEN, 'start_run', { game_name: 'Older', engine: 'unreal', model: 'claude-opus-5-6' })).build_code;
  assert.equal((await tool(OPEN, 'log_stage', { build_code: old, stage: 'x', cost_usd: 5 })).so_far, undefined); assert.match((await so(old, { cost_usd: 5 })).error, /not started with a ForgeBench key/);

  /* An older build with only a clock: kept, and called a guess, on its own and in the total. */
  await store.update('builds', old, { started_at: T('09:00'), ended_at: T('09:30'), status: 'finished', outcome: 'shipped' }); for (const [i, x] of ['09:08', '09:16', '09:24'].entries()) await store.insert('problems', { id: 'made-up-' + i, build_code: old, stage: 'x', error: 'x', created_at: T(x) });
  const o = await dash().overview({}), g = o.runs.find((r) => r.code === old).spend, sum = o.kpis.spend; assert.equal(g.guess, true); assert.match(g.note, /^guessed from/); assert.ok(g.usd > 5);
  assert.deepEqual([sum.cost.guesses, sum.cost.guessed_usd, sum.cost.of, sum.cost.known], [1, g.usd, 5, 4]); assert.equal(words(sum.cost), `about $${sum.cost.usd.toFixed(2)} so far | about $${g.usd.toFixed(2)} of it is a guess | 1 not recorded`);
  assert.equal(words(o.game_rows.find((x) => x.runs === 1).spend.cost), `about $${g.usd.toFixed(2)} | a guess from the clock`);
  /* The same game, each way: a build with no cost is left out of the average, not counted as $0. */
  const way = o.same_game.find((x) => x.game === 'Made up').groups[0]; assert.deepEqual([way.builds, way.total_cost.known, way.total_usd], [4, 3, Math.round((8.4 + 3.5 + 20) / 3 * 100) / 100]); assert.match(words(way.total_cost), /so far \| from 3 of 4 builds/);
});

test('no clock guess for a ForgeBench build or a test game, however it got here', async () => {
  const store = createMemoryStore(), at = { started_at: T('10:00'), ended_at: T('10:40'), status: 'finished', outcome: 'shipped', model: 'claude-opus-5-6', engine: 'unreal' }; await store.insert('games', { game_id: 'G', name: 'G' });
  for (const [id, x] of [['bench', { versions: { unattended: true } }], ['filed', { versions: { added_later: true } }], ['test', { versions: { test_game: 'topple' } }], ['harness', { harness: 'ForgeBench', versions: {} }], ['person', { harness: 'claude-code', versions: {} }]]) await store.insert('builds', { build_code: id, game_id: 'G', ...at, ...x });
  const o = await createDashboard(store, { now: () => NOW }).overview({}); assert.deepEqual(Object.fromEntries(o.runs.map((r) => [r.code, r.spend.unknown || r.spend.basis])), { bench: 'Not recorded', filed: 'Not recorded', test: 'Not recorded', harness: 'Not recorded', person: 'minutes' });
});

test('costs in words, added up and averaged', () => {
  const x = (spend, assets_usd = 0) => ({ spend, assets_usd }), real = x({ usd: 10, basis: 'reported' }), guess = x({ usd: 4, basis: 'minutes', guess: true }), none = x({ usd: null, unknown: 'Not recorded' }, 2), wait = x({ usd: null, unknown: 'Not known yet' });
  assert.equal(words(addCosts([real])), '$10.00'); assert.equal(words(addCosts([guess])), 'about $4.00 | a guess from the clock'); assert.equal(words(addCosts([real, guess])), 'about $14.00 | about $4.00 of it is a guess');
  assert.equal(words(addCosts([real, wait])), '$10.00 | 1 not known yet'); assert.equal(words(addCosts([real, wait, none])), '$12.00 | 1 not known yet, 1 not recorded'); assert.equal(words(addCosts([none])), 'Not recorded'); assert.equal(words(addCosts([])), '–');
  const avg = (...a) => words(averageCost(a.map((y) => addCosts(y)))); assert.equal(avg([real], [guess]), 'about $7.00 | 1 guess from the clock in this'); assert.equal(avg([real], [real, wait]), '$10.00 | from 1 of 2 builds'); assert.equal(avg([real, wait]), '$10.00 | 1 not known yet'); assert.equal(avg([wait], [none]), 'Not known yet');
  assert.equal(spendOf({ model: 'claude-opus-5-6', tokens: { output: 1e6 }, so_far: { cost: 3 } }).usd, 20, 'final tokens beat an older, smaller figure'); assert.equal(spendOf({ model: 'claude-opus-5-6', tokens: { output: 1e5 }, so_far: { cost: 3 } }).usd, 3);
});
