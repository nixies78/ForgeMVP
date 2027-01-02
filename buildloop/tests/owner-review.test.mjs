/**
 * The owner's own review of a build (2027-01-02): ten scores from 1 to 10, notes, and a sign-off, on the memory store and on real Postgres code (pglite),
 * through the app. Every run here is made up.
 *
 * Run:  node buildloop/tests/owner-review.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { createApp } from '../src/app.mjs';
import { createMemoryStore } from '../src/memory-store.mjs';
import { createPgStore } from '../src/pg-store.mjs';
import { migrate } from '../src/migrate.mjs';
import { createReportKeys } from '../src/report-key.mjs';
import { PARTS } from '../src/owner-review.mjs';

let PGlite = null; try { ({ PGlite } = await import('@electric-sql/pglite')); } catch { /* not installed */ }
const pgStore = async () => { const db = new PGlite(), store = await createPgStore({ pool: { async query(q, p) { if (!p || !p.length) { const r = await db.exec(q); return r[r.length - 1] || { rows: [] }; } return db.query(q, p); }, async end() { await db.close(); } } }); await migrate(store); return store; };
const KINDS = [['the memory store', async () => createMemoryStore()], ...(PGlite ? [['Postgres', pgStore]] : [])];
const TEAM = 'team-code-for-tests-1', keys = createReportKeys({ secretParts: [TEAM] }), BENCH = keys.mint({ name: 'ForgeBench', bench: true }), T = (x) => `2027-01-02T${x}:00Z`;
const page = (f) => fs.readFileSync(new URL(`../public/${f}.html`, import.meta.url), 'utf8'), fn = (s, name) => s.slice(s.indexOf(`function ${name}(`), s.indexOf('\n}\n', s.indexOf(`function ${name}(`)) + 2);

test('the ten, in the agreed order, and one set of words for a cost', () => {
  assert.deepEqual(PARTS.map((p) => p.name), ['Gameplay', 'Controls', 'Environment', 'Level layout', 'Music', 'Sound effects', 'FX', 'UI', 'Skeletal meshes', 'Animations']);
  assert.ok(fn(page('review'), 'costParts').length > 300); assert.equal(fn(page('review'), 'costParts'), fn(page('dashboard'), 'costParts'));
});

for (const [kind, make] of KINDS) test(`a review on ${kind}: scores, notes, sign off, compare`, async (ctx) => {
  let clock = T('12:00'); const store = await make(), app = createApp({ store, teamCodes: [TEAM], viewCodes: ['look'], dashboardPin: '4826', now: () => new Date(clock) }), server = http.createServer((q, r) => app.handle(q, r)); await new Promise((r) => server.listen(0, '127.0.0.1', r)); ctx.after(async () => { server.closeAllConnections(); server.close(); await store.close(); });
  const base = `http://127.0.0.1:${server.address().port}`, call = async (path, { method = 'GET', body, ...headers } = {}) => { const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body && JSON.stringify(body) }); return { status: r.status, j: await r.json().catch(() => null), cookie: String(r.headers.get('set-cookie')).split(';')[0] }; };
  const tool = async (name, args) => { const x = (await call('/mcp', { method: 'POST', Authorization: `Bearer ${BENCH}`, body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } } })).j.result; return x.isError ? { error: x.content[0].text } : JSON.parse(x.content[0].text); };
  const start = async (id, more = {}, v = {}) => (await tool('start_run', { run_id: id, cohort: 'control', game_name: 'Gravebolt', reporter: 'pc', engine: 'other', model: 'claude-opus-5-6', at: T('10:00'), versions: { run: id, computer: 'pc', test_game: 'gravebolt', spec_version: '1', made_from: 'prompt', place: 'web', ...v }, ...more })).build_code;
  const PIN = { Cookie: (await call('/api/dash/login', { method: 'POST', body: { pin: '4826' } })).cookie };
  const a = await start('a'); await tool('log_stage', { build_code: a, stage: 'building', status: 'start', at: T('10:00') }); await tool('finish_run', { build_code: a, outcome: 'shipped', at: T('10:30'), cost_usd: 10 });
  await tool('log_change', { build_code: a, request_no: 'C01', words: 'Darker', type: 'change', asked_at: T('10:40') }); const c = await start('c', { change_of: a, request_no: 'C01', at: T('10:45') }); await tool('log_stage', { build_code: c, stage: 'building', status: 'start', at: T('10:45') }); await tool('finish_run', { build_code: c, outcome: 'shipped', at: T('11:00'), cost_usd: 2.5 });
  const b = await start('b', { at: T('11:10') }, { made_from: 'forge', forge_version: 'c6b6958', forge_date: '2027-01-01' });
  const open = async (code = a) => (await call('/api/dash/review/' + code, PIN)).j.build, save = (body, who = PIN) => call('/api/dash/review', { method: 'POST', ...who, body: { build_code: a, ...body } }), sign = (signed_off, who = PIN) => call('/api/dash/review-sign', { method: 'POST', ...who, body: { build_code: a, signed_off } });

  /* What is at the top: time and cost with the later change in them, and the change's own page opens the first build. */
  let v = await open(c); assert.deepEqual([v.code, v.game, v.place, v.made_from, v.changes, v.first.cost.usd, v.total.cost.usd, v.compare], [a, 'Gravebolt', 'Web', 'Plain prompt', 1, 10, 12.5, 'gravebolt']);
  const panel = (await call('/api/dash/run/' + a, PIN)).j.build; assert.deepEqual([v.total.minutes, v.total.cost], [panel.total.minutes, panel.total.cost], 'the same as the side panel'); assert.ok(v.total.minutes > v.first.minutes);
  assert.deepEqual([v.review.rated, v.review.average, v.review.signed_off_at], [0, null, null], 'not rated is never 0');
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(200)]).toString('base64'); for (const target of [a, c]) assert.equal((await call('/api/dash/screenshots', { method: 'POST', ...PIN, body: { kind: 'run', target, mime: 'image/png', data: png } })).status, 200);
  assert.deepEqual((await open()).pictures.map((x) => x.change), [null, 'C01']);

  /* Scores and notes: each save changes only what it names. */
  await save({ scores: { gameplay: 8, music: 5 }, notes: { gameplay: 'Fast & "fun"\nbut <b>short</b>' } }); await save({ scores: { ui: 10 } });
  await Promise.all([['controls', 7], ['fx', 1], ['animations', 9]].map(([k, n]) => save({ scores: { [k]: n } })));
  v = (await save({ scores: { music: null } })).j.review; assert.deepEqual([v.scores, v.rated, v.of, v.average, v.notes], [{ gameplay: 8, ui: 10, controls: 7, fx: 1, animations: 9 }, 5, 10, 7, { gameplay: 'Fast & "fun"\nbut <b>short</b>' }]);
  for (const scores of [{ gameplay: 0 }, { gameplay: 11 }, { gameplay: 7.5 }, { gameplay: '8' }, { graphics: 5 }, { constructor: 5 }, [], 'x']) assert.equal((await save({ scores })).status, 400, JSON.stringify(scores));
  for (const notes of [{ gameplay: 5 }, { gameplay: 'x'.repeat(8001) }, { graphics: 'x' }]) assert.equal((await save({ notes })).status, 400);
  assert.equal((await save({ build_code: 'FB-NOPE', scores: { ui: 1 } })).status, 400); assert.match((await save({ build_code: c, scores: { ui: 1 } })).j.error, /first build/);

  /* A note changed on another device is never written over. */
  const clash = await save({ notes: { gameplay: 'Mine' }, scores: { ui: 2 }, was: { gameplay: 'What I last saw' } }); assert.equal(clash.status, 409); assert.deepEqual([clash.j.notes, clash.j.review.notes.gameplay, clash.j.review.scores.ui], [['gameplay'], v.notes.gameplay, 10]);
  assert.equal((await save({ notes: { gameplay: 'Mine' }, was: { gameplay: v.notes.gameplay } })).status, 200); assert.equal((await save({ notes: { gameplay: 'Mine' }, was: { gameplay: v.notes.gameplay } })).status, 200, 'the same save again is fine'); assert.equal((await save({ notes: { gameplay: '  ' } })).j.review.notes.gameplay, undefined);

  /* Signed off with rows left blank; then locked, until it is reopened. */
  clock = T('12:10'); assert.equal((await sign(true)).j.review.signed_off_at, '2027-01-02T12:10:00.000Z'); clock = T('12:20'); assert.equal((await sign(true)).j.review.signed_off_at, '2027-01-02T12:10:00.000Z');
  assert.equal((await save({ scores: { ui: 3 } })).status, 409); assert.equal((await open()).changed_since, false);
  const row = async (who) => (await call('/api/dash/test-games', who)).j.games[0].builds.find((x) => x.code === a); assert.deepEqual([(await row(PIN)).review.average, Boolean((await row(PIN)).review.signed_off_at)], [7, true]);
  await sign(false); assert.equal((await save({ scores: { ui: 3 } })).j.review.scores.ui, 3); assert.equal((await open()).review.signed_off_at, null); await save({ notes: { ui: 'private words' } });

  /* The answer sheet stays apart, both ways. */
  assert.equal((await call('/api/dash/test-marks', { method: 'POST', ...PIN, body: { build_code: a, marks: { rule1: 1 } } })).status, 200); v = await open(); assert.equal(v.sheet.all.marked, 1); assert.equal(v.review.rated, 5);
  const run = (await call('/api/dash/run/' + a, PIN)).j; assert.deepEqual([run.reviews, run.review.rated], [[], 5]);

  /* Only the PIN sign-in reads or writes it, and no reporting tool can. */
  for (const who of [{}, { Authorization: 'Bearer look' }, { Authorization: `Bearer ${TEAM}` }, { Authorization: `Bearer ${BENCH}` }]) assert.deepEqual([(await save({ scores: { ui: 1 } }, who)).status, (await sign(true, who)).status, (await call('/api/dash/review/' + a, who)).status, (await call('/api/dash/reviews?game=gravebolt', who)).status], [401, 401, 401, 401]);
  for (const path of ['/api/dash/test-games', '/api/dash/run/' + a, '/api/dash/overview', '/api/builds']) assert.ok(!/private words|owner-review/.test(JSON.stringify((await call(path, { Authorization: 'Bearer look' })).j)), path);
  for (const k of ['owner-review', 'sheet']) assert.match((await tool('record_review', { build_code: a, event_id: 'x' + k, kind: k, scores: { gameplay: 10 } })).error, /kind must be/); await tool('record_review', { build_code: a, event_id: 'self', kind: 'self', scores: { gameplay: 10 }, overall: 10 }); assert.equal((await open()).review.scores.gameplay, 8);

  /* Side by side. */
  const g = (await call('/api/dash/reviews?game=gravebolt', PIN)).j; assert.deepEqual([g.game, g.parts.length, g.builds.map((x) => [x.code, x.forge_version, x.status, x.review.rated])], ['Gravebolt', 10, [[b, 'c6b6958', 'running', 0], [a, null, 'finished', 5]]]);
  assert.equal(g.builds[0].total.cost.usd, null); assert.equal((await call('/api/dash/reviews?game=nothing', PIN)).status, 404); assert.equal((await call('/review.html')).status, 200);
});
