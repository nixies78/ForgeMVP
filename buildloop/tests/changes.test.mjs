// Changes asked for after a build: what each one cost, the running total, how many were needed, names, and the three groups.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryStore } from '../src/memory-store.mjs';
import { createPgStore } from '../src/pg-store.mjs';
import { migrate } from '../src/migrate.mjs';
import { createService } from '../src/service.mjs';
import { createDashboard } from '../src/dashboard.mjs';
let PGlite = null; try { ({ PGlite } = await import('@electric-sql/pglite')); } catch { /* optional */ }
const poolOf = (db) => ({ query: (q, p) => (p && p.length ? db.query(q, p) : db.exec(q).then((r) => r[r.length - 1] || { rows: [] })), connect: async () => ({ query: (q, p) => (p && p.length ? db.query(q, p) : db.exec(q).then((r) => r[r.length - 1] || { rows: [] })), release() {} }), end: () => db.close() });
const stores = { memory: async () => createMemoryStore(), ...(PGlite ? { postgres: async () => { const s = await createPgStore({ pool: poolOf(new PGlite()) }); await migrate(s); return s; } } : {}) };
const ctx = { identity: { name: 'ForgeBench', group: null, bench: true, print: 'p1' } }, T = (hm) => `2026-12-18T${hm}:00Z`;

for (const [kind, open] of Object.entries(stores)) test(`changes on ${kind}: counted, costed, totalled, labelled and compared`, async () => {
  const store = await open(), now = () => new Date('2026-12-18T20:00:00Z'), t = createService(store, { now }).tools, dash = createDashboard(store, { now, ttlMs: 0 });
  const run = async (id, from, to, usd, o = {}, end = {}) => { const { build_code: c } = await t.start_run({ run_id: 'pc/' + id, cohort: 'control', game_name: 'Cinder', reporter: 'pc', engine: 'unreal', model: 'claude-opus-5-6', at: T(from), versions: { run: id, computer: 'pc' }, ...o }, ctx); await t.finish_run({ build_code: c, outcome: 'shipped', at: T(to), cost_usd: usd, ...end }, ctx); return c; };
  const first = await run('Cinder_R01', '08:00', '08:40', 7.73, { settings: { model: 'claude-opus-5-6', minutes: 90, asset_services: [] } });
  const ask = (no, words, type, o = {}) => t.log_change({ build_code: first, request_no: no, words, type, round: 1, asked_at: T('09:00'), ...o }, ctx);
  await ask('C01', 'The door is stuck', 'bug'); await ask('C02', 'I want a map', 'missing'); await ask('C03', 'Make it "darker" <b>', 'change', { round: 2, asked_at: T('12:00') });
  let g = (await dash.run(first)).build; assert.deepEqual(g.requests.map((q) => q.state), ['waiting', 'waiting', 'waiting']); assert.deepEqual(g.needed, { total: 3, bug: 1, missing: 1, change: 1 }); assert.equal(g.total.usd, 7.73);
  const change = (id, no, attempt, from, to, usd, end) => run(id, from, to, usd, { change_of: first, request_no: no, attempt, cohort: 'control', change_reason: 'x' }, end);
  await change('c1', 'C01', 1, '09:10', '09:20', 1.1); g = (await dash.run(first)).build; assert.equal(g.requests[0].state, 'done, not judged yet');
  await ask('C01', 'other words', 'bug', { status: 'again', status_at: T('09:30') }); g = (await dash.run(first)).build; assert.equal(g.requests[0].state, 'needs another go'); assert.equal(g.requests[0].words, 'The door is stuck', 'the words never change');
  await change('c1b', 'C01', 2, '09:40', '09:45', 0.5); await ask('C01', '', 'bug', { status: 'fixed', status_at: T('10:00') }); await ask('C01', '', 'bug', { status: 'open', status_at: T('09:00') });
  const c2 = await change('c2', 'C02', 1, '10:00', '11:30', 2, { asleep_minutes: 60 }); await change('c3', 'C03', 1, '12:10', '12:20', 0.25, { outcome: 'abandoned' });
  /* everything sent a second time changes nothing */
  await change('c2', 'C02', 1, '10:00', '11:30', 2, { asleep_minutes: 60 });
  g = (await dash.run(first)).build;
  assert.deepEqual(g.requests.map((q) => [q.no, q.state, q.tries.length, q.usd, q.minutes]), [['C01', 'fixed', 2, 1.6, 15], ['C02', 'done, not judged yet', 1, 2, 30], ['C03', "didn't work", 1, 0.25, 10]]);
  assert.deepEqual(g.steps.map((x) => [x.request, x.attempt, x.total_usd, x.total_minutes]), [['C01', 1, 8.83, 50], ['C01', 2, 9.33, 55], ['C02', 1, 11.33, 85], ['C03', 1, 11.58, 95]]);
  assert.equal(g.total.usd, 11.58); assert.equal(g.total.minutes, 95); assert.equal(g.needed.total, 3); assert.equal(g.rounds, 2);
  assert.equal((await dash.run(c2)).build.code, first, 'a change shows the game it belongs to');
  /* finished: the total is fixed at that moment, and later work still adds to the running one */
  await t.mark_finished({ build_code: first, at: T('12:30') }, ctx); await ask('C04', 'One more', 'change', { round: 3, asked_at: T('13:00') }); await change('c4', 'C04', 1, '13:10', '13:20', 1);
  g = (await dash.run(first)).build; assert.equal(g.finished.usd, 11.58); assert.equal(g.finished.needed, 3); assert.equal(g.total.usd, 12.58); assert.equal(g.needed.total, 4);
  await ask('C04', '', 'change', { status: 'dropped', status_at: T('14:00') }); g = (await dash.run(first)).build; assert.equal(g.needed.total, 3, 'a dropped request is not a failure'); assert.equal(g.total.usd, 12.58, 'but its money was spent');
  /* the game it copies is the main name; undo puts it all back */
  const before = JSON.stringify((await store.list('builds')).map((b) => [b.build_code, b.game_id]).sort()), was = (await store.get('builds', first)).versions, home = (await store.get('builds', first)).game_id;
  const other = await run('Else_R01', '08:00', '08:05', 1, { game_name: 'Else' }), el = JSON.stringify(await store.get('builds', other));
  await t.label_run({ build_code: first, copies: 'Doom clone', title: 'Cinderhold' }, ctx); await t.label_run({ build_code: first, copies: 'Doom clone', title: 'Cinderhold' }, ctx);
  let o = await dash.overview({}); assert.ok(o.runs.filter((r) => r.code !== other).every((r) => r.game === 'Doom clone' && r.title === 'Cinderhold')); assert.equal(JSON.stringify(await store.get('builds', other)), el);
  const gr = o.game_rows.find((x) => x.game === 'Doom clone'); assert.equal(gr.needed, 3); assert.equal(gr.faults, 2, 'a bug and something missing'); assert.equal(gr.follow_ups, 1, 'a new wish is not a fault'); assert.deepEqual(gr.titles, ['Cinderhold']); assert.equal(o.game_rows.some((x) => x.game === 'Cinder'), false);
  assert.equal((await t.label_run({ build_code: first, undo: true }, ctx)).labelled, false);
  assert.equal(JSON.stringify((await store.list('builds')).filter((b) => b.build_code !== other).map((b) => [b.build_code, b.game_id]).sort()), before); assert.deepEqual((await store.get('builds', first)).versions, was); assert.equal((await store.get('games', home)).merged_into || null, null);
  await t.label_run({ build_code: first, copies: 'Doom clone', title: 'Cinderhold' }, ctx);
  /* the same game three ways, from another computer, told apart by settings */
  const again = await run('Dread_R01', '15:00', '15:30', 5, { game_name: 'Doom clone', title: 'Dreadkeep', reporter: 'laptop', settings: { model: 'claude-opus-5-6', minutes: 45, asset_services: [] } });
  o = await dash.overview({}); let sg = o.same_game.find((x) => x.game === 'Doom clone'); assert.deepEqual(sg.groups.map((x) => [x.name, x.builds]), [['Control', 2], ['Control + assets', 0], ['Test', 0], ["AI's choice (no Unreal)", 0]]);
  assert.deepEqual(sg.groups[0].list.find((b) => b.code === again).different, [{ what: 'Time limit (min)', value: '45' }]); assert.equal(sg.groups[0].needed, 1.5);
  const art = await run('Gloom_R01', '16:00', '16:20', 4, { game_name: 'Doom clone', title: 'Gloom', cohort: 'control-assets', settings: { asset_services: ['images'], asset_usd: 5 } }, { asset_usd: 1.25 });
  await run('Forged_R01', '17:00', '17:20', 3, { game_name: 'Doom clone', title: 'Forged', cohort: 'test' });
  o = await dash.overview({}); sg = o.same_game.find((x) => x.game === 'Doom clone'); assert.deepEqual(sg.groups.map((x) => x.builds), [2, 1, 1, 0]); assert.equal(sg.groups[1].assets_usd, 1.25); assert.equal(sg.groups[1].total_usd, 5.25);
  assert.equal(o.kpis.spend ? o.kpis.spend.usd : o.spend.usd, 12.58 + 1 + 5 + 5.25 + 3);
  assert.equal((await dash.overview({ cohort: 'control-assets' })).runs.length, 1); assert.equal((await dash.run(art)).build.total.assets_usd, 1.25);
  const gd = await dash.game(sg.game_id); assert.equal(gd.builds.length, 4); assert.equal(gd.same_game.groups.length, 4);
  /* refused: a change to a change, a wrong type, missing words, an ordinary key, and a change to a run this key didn't start */
  for (const [f, why] of [[() => t.log_change({ build_code: c2, request_no: 'C09', words: 'x', type: 'bug' }, ctx), /not the first build/], [() => ask('C09', 'x', 'moan'), /type must be/], [() => ask('C09', '', 'bug'), /words/], [() => t.log_change({ build_code: first, request_no: 'C09', words: 'x', type: 'bug' }, { identity: { name: 'pc', group: 'control' } }), /./], [() => t.label_run({ build_code: first, copies: 'Chess' }, {}), /./], [() => t.mark_finished({ build_code: first }, {}), /./]]) await assert.rejects(f, why);
  const plain = (await t.start_run({ game_name: 'Mine', engine: 'unreal', reporter: 'sam', title: 'x', change_of: first, settings: { a: 1 } }, {})).build_code, pv = (await store.get('builds', plain)).versions; assert.ok(!pv.change_of && !pv.title && !pv.settings);
  await assert.rejects(() => t.log_change({ build_code: plain, request_no: 'C01', words: 'x', type: 'bug' }, ctx), /not started with/); await assert.rejects(() => run('c9', '18:00', '18:01', 1, { change_of: plain, request_no: 'C01' }), /./);
  assert.equal((await store.list('change_requests')).length, 4);
  if (store.close) await store.close();
});
