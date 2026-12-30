/**
 * The Problems page (2026-12-30): the three answers and who gave them, causes that repeat, fixes made and problems that came back, before and after,
 * and reporters from before the new fields. Everything runs on the memory store and on real Postgres code (pglite), through the app.
 *
 * Run:  node buildloop/tests/problems.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.mjs';
import { createMemoryStore } from '../src/memory-store.mjs';
import { createPgStore } from '../src/pg-store.mjs';
import { migrate } from '../src/migrate.mjs';
import { LISTS, answersFor, autoGroup, cleanAnswers, plainKind, typeInText } from '../src/problem-sort.mjs';
import { beforeAfter, fixesOf } from '../src/problem-report.mjs';
import { TOOL_DEFS } from '../src/mcp.mjs';
import { sortPrompt } from '../tools/sort-problems.mjs';

let PGlite = null; try { ({ PGlite } = await import('@electric-sql/pglite')); } catch { /* not installed */ }
const pgStore = async () => { const db = new PGlite(), store = await createPgStore({ pool: { async query(q, p) { if (!p || !p.length) { const r = await db.exec(q); return r[r.length - 1] || { rows: [] }; } return db.query(q, p); }, async end() { await db.close(); } } }); await migrate(store); return store; };
const KINDS = [['the memory store', async () => createMemoryStore()], ...(PGlite ? [['Postgres', pgStore]] : [])];
const TEAM = 'team-code-for-tests-1', PIN = '4826';

async function start(make) {
  let t = Date.parse('2026-12-20T09:00:00Z');
  const store = await make(), app = createApp({ store, teamCodes: [TEAM], dashboardPin: PIN, authDelayMs: 0, now: () => new Date((t += 1000)) }), server = http.createServer((q, r) => app.handle(q, r));
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}`; let cookie = '';
  const raw = (p, body, headers = {}) => fetch(base + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...headers }, body: body && JSON.stringify(body) });
  cookie = String((await raw('/api/dash/login', { pin: PIN })).headers.get('set-cookie')).split(';')[0];
  const send = async (what, body) => { const r = await raw('/api/dash/' + what, body, { Cookie: cookie }); return { status: r.status, ...(await r.json()) }; };
  /** A build with its problems. It runs for `long` minutes from `at`. */
  const build = async (game, at, problems = [], { long = 60, versions = {}, engine = 'uefn' } = {}) => {
    t = Date.parse(at); const T = app.service.tools, b = await T.start_run({ game_name: game, engine, model: 'claude-sonnet-5-5', versions }); const out = [];
    for (let m = 5; m < long; m += 5) { t = Date.parse(at) + m * 60000; await T.log_stage({ build_code: b.build_code, stage: 's' + m, status: 'start', kind: 'building' }); }
    for (const p of problems) out.push(await T.report_problem({ build_code: b.build_code, ...p }));
    t = Date.parse(at) + long * 60000; await T.finish_run({ build_code: b.build_code, outcome: 'partial' }); return { code: b.build_code, out };
  };
  return { store, raw, send, build, tools: app.service.tools, clock: (v) => { t = Date.parse(v); }, page: async (q = '') => { await send('problem-ai', {}); /* reads afresh: the page is kept for five seconds */ const r = await raw('/api/dash/problems' + q, null, { Cookie: cookie }); return r.json(); }, close: async () => { server.closeAllConnections(); await new Promise((r) => server.close(r)); await store.close(); } };
}
const by = (page, words) => page.problems.find((p) => p.error.includes(words));
const JUMP = { error: 'The gap was too wide to jump', minutes: 30, what_broke: 'level', what_detail: 'cannot-get-through', why_slow: 'only-by-playing', fix_where: 'design-document' };

test('the lists: every name is used once, has words for people, and the reporting tool offers the same ones', () => {
  const all = [...LISTS.what_broke, ...LISTS.what_broke.flatMap((g) => g.details), ...LISTS.why_slow, ...LISTS.fix_where];
  assert.equal(new Set(all.map((x) => x.id)).size, all.length); for (const x of all) assert.ok(x.title && /^[a-z-]+$/.test(x.id), x.id);
  const f = TOOL_DEFS.find((x) => x.name === 'report_problem').inputSchema;
  assert.deepEqual(f.properties.what_broke.enum, LISTS.what_broke.map((x) => x.id)); assert.deepEqual(f.properties.fix_where.enum, LISTS.fix_where.map((x) => x.id)); assert.deepEqual(f.required, ['build_code', 'error'], 'nothing new is required');
  for (const [k, v] of Object.entries(LISTS.forgebench_types)) if (k !== 'about') assert.ok(LISTS.what_broke.find((g) => g.id === v.what_broke).details.some((d) => d.id === v.detail), k);
});

test('sorting: nothing is guessed from the words, and a wrong name is left out instead of losing the report', () => {
  const plain = { error: 'The mesh would not spawn on the device', cause: 'asset library' };
  const a = answersFor(plain); assert.deepEqual([a.kind, a.broke, a.slow, a.where], ['problem', null, null, null], 'these words used to make it an asset problem');
  assert.deepEqual(cleanAnswers({ what_detail: 'gaps-and-holes' }).row.broke, 'level'); assert.deepEqual(cleanAnswers({ what_broke: 'code', what_detail: 'gaps-and-holes' }), { row: { ...cleanAnswers({ what_broke: 'code' }).row }, ignored: ['what_detail'] });
  assert.deepEqual(cleanAnswers({ what_broke: 'gremlins', why_slow: 'unsure' }).ignored, ['what_broke']);
  assert.equal(plainKind({ error: 'Tool x failed: y', cause: 'tool-failure (recorded automatically)' }), 'auto'); assert.equal(plainKind({ error: 'x', cause: 'tool-failure (recorded automatically)', minutes_lost: 5 }), 'problem');
  assert.equal(plainKind({ error: 'Jump test results: jog 550 cm/s', cause: 'measure' }), 'measurement'); assert.equal(plainKind({ error: 'x', cause: 'We could not measure it' }), 'problem'); assert.equal(plainKind({ error: 'x', cause: 'follow-up (recorded automatically)' }), 'follow-up');
  assert.deepEqual(typeInText({ error: '[Build error] boom' }), { broke: 'code', detail: 'will-not-build' }); assert.equal(typeInText({ error: '[Time or money] boom' }), null, 'a type that does not say what broke stays unsorted'); assert.equal(typeInText({ error: '[about] x' }), null);
  assert.equal(autoGroup({ error: 'Tool mcp__uefn__call_tool failed: Request 12 timed out after 60s' }).id, autoGroup({ error: 'Tool mcp__uefn__call_tool failed: Request 98 timed out after 30s' }).id);
});

test('who said it: a person beats the builder, the builder beats the AI, each answer on its own', () => {
  const p = { error: 'x' }, row = (sorted_by, at, o) => ({ sorted_by, at, kind: null, broke: null, detail: null, slow: null, fix_where: null, minutes_finding: null, minutes_fixing: null, ...o });
  const ai = row('ai', '2026-12-30T12:00:00Z', { broke: 'art', detail: 'looks-wrong', slow: 'guessing', fix_where: 'asset-library' }), builder = row('builder', '2026-12-20T12:00:00Z', { broke: 'level' }), person = row('person', '2026-12-21T12:00:00Z', { fix_where: 'test-tools' });
  const a = answersFor(p, [ai, builder, person]); assert.deepEqual([a.broke, a.detail, a.slow, a.where], ['level', null, 'guessing', 'test-tools'], 'the detail never comes from somebody who named another group'); assert.deepEqual([a.by.broke, a.by.slow, a.by.where], ['builder', 'ai', 'person']);
  const b = answersFor(p, [ai, row('person', '2026-12-21T12:00:00Z', { broke: 'unsorted' })]); assert.equal(b.broke, null, 'a person may also say it cannot be sorted'); assert.equal(b.by.broke, 'person');
});

for (const [kind, make] of KINDS) {
  test(`reports on ${kind}: the new answers are kept, and an older reporter works as before`, async () => {
    const s = await start(make);
    const { out } = await s.build('Tower', '2026-12-20T10:00:00Z', [{ ...JUMP, minutes: undefined, minutes_finding: 25, minutes_fixing: 5 }, { error: 'Old style, no new fields', cause: 'c', fix: 'f', minutes: 7 }, { error: 'Odd names', what_broke: 'gremlins', why_slow: 'quick-fix', minutes: 2 }]);
    assert.deepEqual(out[1], { recorded: true }); assert.deepEqual(out[2].ignored, ['what_broke']);
    const p = await s.page(), jump = by(p, 'too wide'), old = by(p, 'Old style'), odd = by(p, 'Odd');
    assert.deepEqual([jump.broke, jump.detail, jump.slow, jump.where, jump.minutes_lost, jump.finding, jump.fixing, jump.by.broke], ['level', 'cannot-get-through', 'only-by-playing', 'design-document', 30, 25, 5, 'builder']);
    assert.deepEqual([old.broke, old.slow, old.where, old.minutes_lost, old.cause, old.fix], [null, null, null, 7, 'c', 'f']); assert.deepEqual([odd.broke, odd.slow], [null, 'quick-fix']);
    assert.equal(p.data_notes.unsorted, 2); await s.close();
  });

  test(`counts on ${kind}: every problem in full; tool errors, follow-ups and measurements are kept apart`, async () => {
    const s = await start(make), long = 'A long story. '.repeat(200).trim();
    await s.build('Tower', '2026-12-20T10:00:00Z', [...[1, 2, 3, 4, 5].map((n) => ({ ...JUMP, error: `Jump ${n} ${long}`, cause: long.slice(0, 1900), minutes: n })), ...[1, 2, 3].map((n) => ({ error: `Tool mcp__uefn__call_tool failed: timed out after ${n}0s`, cause: 'tool-failure (recorded automatically)' })), { error: 'Follow-up from the person: higher', cause: 'follow-up (recorded automatically)' }, { error: 'Jog 550 cm/s', cause: 'measure', minutes: 25 }]);
    const p = await s.page(); assert.equal(p.total_problems, 5); assert.equal(p.problems.length, 5); assert.equal(p.minutes_lost, 15); assert.ok(p.problems.every((x) => x.error.endsWith('A long story.') && x.error.length > 2500 && x.cause.length > 1800), 'no clipped text');
    assert.equal(p.tool_errors.count, 3); assert.equal(p.tool_errors.groups.length, 1); assert.equal(p.tool_errors.groups[0].items.length, 3); assert.equal(p.follow_ups_left_out, 1); assert.equal(p.measurements.length, 1);
    assert.equal((await s.page('?system=unreal')).total_problems, 0); assert.equal((await s.page('?from=2026-12-21T00:00:00Z')).total_problems, 0); assert.equal((await s.page('?game=' + p.problems[0].game_id)).total_problems, 5);
    await s.close();
  });

  test(`sorted by hand on ${kind}: a click is kept, and nothing automatic changes it afterwards`, async () => {
    const s = await start(make); await s.build('Tower', '2026-12-20T10:00:00Z', [{ error: 'Holes', minutes: 9 }, JUMP]);
    const holes = by(await s.page(), 'Holes').id, jump = by(await s.page(), 'too wide').id, was = JSON.stringify(await s.store.get('problems', holes));
    assert.equal((await s.raw('/api/dash/problem-sort', { id: holes, why_slow: 'redone' })).status, 401); assert.equal((await s.raw('/api/dash/problem-sort', { id: holes, why_slow: 'redone' }, { Authorization: `Bearer ${TEAM}` })).status, 401, 'the team code may not sort either');
    assert.equal((await s.send('problem-sort', { id: holes, what_broke: 'level', what_detail: 'gaps-and-holes' })).status, 200); assert.equal((await s.send('problem-sort', { id: holes, fix_where: 'test-tools' })).status, 200);
    assert.equal((await s.send('problem-sort', { id: jump, fix_where: 'unsorted' })).status, 200); assert.equal((await s.send('problem-sort', { id: holes, what_broke: 'gremlins' })).status, 400);
    const r = await s.send('problem-ai', { sorts: [{ problem_id: holes, what_broke: 'art', what_detail: 'looks-wrong', why_slow: 'guessing', fix_where: 'asset-library' }, { problem_id: jump, fix_where: 'asset-library' }, { problem_id: 'nobody', what_broke: 'art' }] }); assert.deepEqual([r.sorted, r.unknown], [2, 1]);
    const p = await s.page(), h = by(p, 'Holes'), j = by(p, 'too wide'); assert.deepEqual([h.broke, h.detail, h.where, h.slow], ['level', 'gaps-and-holes', 'test-tools', 'guessing'], 'the AI only fills what nobody had answered'); assert.equal(j.where, null, 'unsorted by hand stays unsorted');
    assert.equal((await s.send('problem-ai', { sorts: [{ problem_id: holes, why_slow: 'redone' }] })).kept, 1, 'each problem is read once'); assert.equal(by(await s.page(), 'Holes').slow, 'guessing');
    await s.send('problem-sort', { id: holes, kind: 'measurement' }); assert.equal((await s.page()).total_problems, 1); assert.equal(JSON.stringify(await s.store.get('problems', holes)), was, 'the report itself is never rewritten'); await s.close();
  });

  test(`shared causes on ${kind}: suggested, joined only on a yes, and a no is remembered`, async () => {
    const s = await start(make); await s.build('Tower', '2026-12-20T10:00:00Z', [JUMP, { ...JUMP, error: 'The fall was not caught', minutes: 50 }]); await s.build('Ship', '2026-12-20T12:00:00Z', [{ ...JUMP, error: 'The mast could not be climbed', minutes: 20 }, { error: 'Unrelated', minutes: 1 }]);
    const p0 = await s.page(), id = (w) => by(p0, w).id, ask = { causes: [{ cause: 'Jumps and falls are not checked', fix: 'Safe sizes in the document', fix_where: 'design-document', problem_ids: ['too wide', 'not caught', 'mast', 'Unrelated'].map(id) }, { cause: 'One is not a pattern', problem_ids: [id('mast')] }] };
    assert.equal((await s.send('problem-ai', ask)).causes, 1); let p = await s.page(); assert.equal(p.fixes.length, 1); assert.deepEqual([p.fixes[0].status, p.fixes[0].minutes, p.fixes[0].times, p.fixes[0].upgrade_id], ['suggested', 101, 4, null]); assert.ok(p.problems.every((x) => !x.upgrade_id)); assert.equal((await s.store.list('upgrades')).length, 0, 'builders do not see it before a yes');
    assert.equal((await s.send('cause-decide', { id: p.fixes[0].id, yes: true, problem_ids: ['too wide', 'not caught', 'mast'].map(id) })).status, 200);
    p = await s.page(); const row = p.fixes[0]; assert.equal(p.fixes.length, 1); assert.deepEqual([row.status, row.minutes, row.times, [...row.games].sort(), row.where_title, row.fix], ['todo', 100, 3, ['Ship', 'Tower'], 'Design document', 'Safe sizes in the document']); assert.equal(by(p, 'Unrelated').upgrade_id, null);
    assert.equal((await s.store.list('upgrades'))[0].status, 'proposed', 'it is one list: the upgrades log'); assert.equal((await s.send('problem-ai', ask)).causes, 1); const again = (await s.page()).fixes.find((x) => x.status === 'suggested'); assert.equal(again, undefined, 'what is already joined is not suggested again');
    const two = { causes: [{ cause: 'Pair', problem_ids: [id('Unrelated'), id('mast')] }] }; await s.send('problem-ai', two); const [c] = (await s.store.list('problem_causes')).filter((x) => x.cause === 'Pair'); await s.send('cause-decide', { id: c.id, yes: false }); assert.equal((await s.send('problem-ai', two)).causes, 0, 'a no is remembered');
    /* By hand: out of one row, and into a new one. */
    await s.send('problem-cause', { id: id('mast'), cause: 'Masts are slippery' }); p = await s.page(); assert.equal(p.fixes.find((x) => x.cause === 'Masts are slippery').times, 1); assert.equal(p.fixes.find((x) => x.id === row.id).times, 2);
    await s.send('problem-cause', { id: id('mast'), upgrade_id: row.id }); assert.equal((await s.page()).fixes.length, 1); await s.send('problem-cause', { id: id('mast'), upgrade_id: null }); assert.equal((await s.page()).fixes[0].times, 2);
    assert.equal((await s.send('cause-edit', { upgrade_id: row.id, cause: 'Jumps', fix: 'Measure them', fix_where: 'test-tools' })).status, 200); const e = (await s.page()).fixes[0]; assert.deepEqual([e.cause, e.fix, e.where], ['Jumps', 'Measure them', 'test-tools']); await s.close();
  });

  test(`fixes on ${kind}: only a person marks one; came back means a build that started after it; before and after need enough builds`, async () => {
    const s = await start(make), had = (n) => ({ ...JUMP, minutes: n, suggested_upgrade: 'Put safe jump sizes in the document' }), v = { pack: 'uefn-1' };
    await s.build('A', '2026-12-20T10:00:00Z', [had(60)], { versions: v }); await s.build('B', '2026-12-20T12:00:00Z', [had(30)], { versions: v }); await s.build('Web', '2026-12-20T13:00:00Z', [], { engine: 'other' });
    let row = (await s.page()).fixes[0]; assert.deepEqual([row.status, row.times, row.minutes, row.measure], ['todo', 2, 90, null]);
    /* A build that is still going when the fix is made started before it. */
    await s.build('C', '2026-12-20T14:00:00Z', [], { versions: v, long: 300 }); s.clock('2026-12-20T19:30:00Z');
    assert.equal((await s.raw('/api/dash/fix-made', { upgrade_id: row.id, made: true }, { Authorization: `Bearer ${TEAM}` })).status, 401); assert.ok(!TOOL_DEFS.some((x) => /fix/.test(x.name)), 'a building AI has no way to mark it');
    await s.raw(`/api/upgrades/${row.id}`, { status: 'done' }, { Authorization: `Bearer ${TEAM}` }); row = (await s.page()).fixes[0]; assert.deepEqual([row.status, row.marked_done], ['todo', true], 'done in the log is not the same as a fix marked by hand');
    assert.equal((await s.send('fix-made', { upgrade_id: row.id, made: true, made_at: '2027-05-01T00:00:00Z' })).status, 400);
    assert.equal((await s.send('fix-made', { upgrade_id: row.id, made: true, made_at: '2026-12-20T15:00:00Z', note: 'Sizes added' })).status, 200);
    row = (await s.page()).fixes[0]; assert.equal(row.status, 'made'); assert.equal(row.measure.enough, false); assert.deepEqual([row.measure.before.builds, row.measure.after.builds], [3, 0], 'the web build cannot have this problem, so it is not counted'); assert.equal(row.measure.before.minutes_per_build, 30); assert.deepEqual(row.measure.before.versions.pack, ['uefn-1']);
    await s.build('D', '2026-12-21T10:00:00Z', [], { versions: { pack: 'uefn-2' } }); await s.build('Short', '2026-12-21T11:00:00Z', [], { long: 3 }); await s.build('E', '2026-12-21T12:00:00Z', []); assert.equal((await s.page()).fixes[0].measure.after.builds, 2, 'a build of three minutes says nothing');
    await s.build('F', '2026-12-21T14:00:00Z', [{ ...had(6), upgrade_id: row.id }]);
    row = (await s.page()).fixes[0]; assert.equal(row.status, 'back'); assert.deepEqual([row.back.times, row.back.minutes], [1, 6]); assert.equal(row.measure.enough, true); assert.deepEqual([row.measure.before.minutes_per_build, row.measure.after.minutes_per_build, row.measure.after.builds, row.measure.after.times_per_build], [30, 2, 3, 0.33]);
    const week = (await s.page('?from=2026-12-21T00:00:00Z')).fixes[0]; assert.equal(week.times, 1, 'the row follows the period'); assert.equal(week.measure.before.builds, 3, 'before and after does not');
    s.clock('2026-12-22T10:00:00Z'); await s.send('fix-made', { upgrade_id: row.id, made: true, note: 'Second try' }); row = (await s.page()).fixes[0]; assert.equal(row.status, 'made', 'a new fix starts again'); assert.equal(row.earlier_fixes.length, 1);
    await s.send('fix-made', { upgrade_id: row.id, made: false }); assert.equal((await s.page()).fixes[0].status, 'back'); await s.send('fix-made', { upgrade_id: row.id, made: false }); assert.equal((await s.page()).fixes[0].status, 'todo'); assert.equal((await s.send('fix-made', { upgrade_id: row.id, made: false })).status, 400); await s.close();
  });
}

test('before and after leave out examples, tests and builds that could not report', () => {
  const b = (code, day, o = {}) => ({ code, started_at: `2026-12-${day}T10:00:00Z`, system: 'uefn', working: 60, versions: {}, ...o }), mine = [{ id: 'p', run: 'a', system_id: 'uefn', minutes_lost: 10 }];
  const m = beforeAfter(mine, [b('a', '20'), b('ex', '20', { example: true }), b('t', '20', { test: true }), b('l', '20', { added_later: true }), b('alone', '20', { unattended: true }), b('z', '30')], new Map([['a', 1]]), '2026-12-25T00:00:00Z');
  assert.deepEqual([m.before.builds, m.after.builds, m.enough], [1, 1, false]); assert.deepEqual(fixesOf([{ action: 'made', made_at: '2026-12-01', at: '2026-12-02' }, { action: 'undone', at: '2026-12-03' }]), []);
});

test('the dashboard still opens before the new tables exist, and a report still arrives', async () => {
  const mem = createMemoryStore(), no = (t) => { if (/^problem_|^fix_marks/.test(t)) throw new Error('no such table'); };
  const s = await start(async () => ({ ...mem, insert: async (t, r) => { no(t); return mem.insert(t, r); }, list: async (t, ...a) => { no(t); return mem.list(t, ...a); } }));
  const { out } = await s.build('Tower', '2026-12-20T10:00:00Z', [JUMP]); assert.equal(out[0].recorded, true); assert.equal((await s.page()).total_problems, 1); await s.close();
});

test('the page and the lists are served; nothing private goes to the AI that sorts', async () => {
  const s = await start(async () => createMemoryStore()), l = await s.raw('/problem-lists.json'); assert.equal(l.status, 200); assert.deepEqual(await l.json(), LISTS);
  const html = await (await s.raw('/problems.html')).text(); assert.match(html, /Not sorted yet/); assert.doesNotMatch(html, /Something else went wrong/);
  const t = sortPrompt({ error: 'Failed in C:\\Users\\jane.doe\\game, mail jane@example.com', cause: 'token=abcdefgh12345678', fix: null }); assert.doesNotMatch(t, /jane|abcdefgh/); await s.close();
});
