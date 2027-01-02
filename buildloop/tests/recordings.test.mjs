/**
 * Links to video recordings of a build (2027-01-02): who may add, see and remove them, and which links are taken. On the memory store and on real
 * Postgres code (pglite), through the app. Every run and link here is made up.
 *
 * Run:  node buildloop/tests/recordings.test.mjs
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
import { MOST, driveLink } from '../src/recordings.mjs';

let PGlite = null; try { ({ PGlite } = await import('@electric-sql/pglite')); } catch { /* not installed */ }
const pgStore = async () => { const db = new PGlite(), store = await createPgStore({ pool: { async query(q, p) { if (!p || !p.length) { const r = await db.exec(q); return r[r.length - 1] || { rows: [] }; } return db.query(q, p); }, async end() { await db.close(); } } }); await migrate(store); return store; };
const KINDS = [['the memory store', async () => createMemoryStore()], ...(PGlite ? [['Postgres', pgStore]] : [])];
const TEAM = 'team-code-for-tests-1', keys = createReportKeys({ secretParts: [TEAM] }), BENCH = keys.mint({ name: 'ForgeBench', bench: true }), OPEN = keys.mint({ name: 'Sam', group: 'control' });
const T = (x) => `2027-01-02T${x}:00Z`, NOW = new Date(T('12:00')), video = (n) => `https://drive.google.com/file/d/made-up-video-${n}/view`;

test('only a https link to one thing on drive.google.com is taken', () => {
  for (const u of [video(1), video(1) + '?usp=sharing', 'https://drive.google.com/file/u/0/d/made-up-video-1/view', 'https://drive.google.com/open?id=made-up-video-1']) assert.equal(driveLink(u).file, 'made-up-video-1');
  assert.ok(driveLink('https://drive.google.com/drive/folders/made-up-folder-1'));
  for (const u of ['http://drive.google.com/file/d/made-up-video-1/view', 'https://drive.google.com.evil.example/file/d/made-up-video-1/view', 'https://evil.example/file/d/made-up-video-1/view', 'https://drive.google.com@evil.example/file/d/made-up-video-1/view', 'https://me:pw@drive.google.com/file/d/made-up-video-1/view', 'https://drive.google.com:8443/file/d/made-up-video-1/view', 'https://docs.google.com/file/d/made-up-video-1/view', 'javascript:alert(1)//drive.google.com/d/made-up-video-1', 'data:text/html,x', '//drive.google.com/file/d/made-up-video-1/view', 'https://drive.google.com/', 'https://drive.google.com/drive/my-drive', video(1) + '"onclick="x', 'https://drive.google.com\\@evil.example/d/made-up-video-1', video('x'.repeat(600)), '', null, 7, {}, [video(1)]]) assert.equal(driveLink(u), null, String(u));
});

for (const [kind, make] of KINDS) test(`recordings on ${kind}: add, repeat, see, remove`, async (ctx) => {
  const store = await make(), app = createApp({ store, teamCodes: [TEAM], viewCodes: ['look'], dashboardPin: '4826', now: () => NOW }), server = http.createServer((q, r) => app.handle(q, r)); await new Promise((r) => server.listen(0, '127.0.0.1', r)); ctx.after(async () => { server.closeAllConnections(); server.close(); await store.close(); });
  const base = `http://127.0.0.1:${server.address().port}`, call = async (path, { method = 'GET', body, ...headers } = {}) => { const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body && JSON.stringify(body) }); return { status: r.status, j: await r.json().catch(() => null), cookie: String(r.headers.get('set-cookie')).split(';')[0] }; };
  const tool = async (key, name, args) => { const x = (await call('/mcp', { method: 'POST', Authorization: `Bearer ${key}`, body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } } })).j.result; return x.isError ? { error: x.content[0].text } : JSON.parse(x.content[0].text); };
  const start = async (id, more = {}) => (await tool(BENCH, 'start_run', { run_id: id, cohort: 'control', game_name: 'Made up', reporter: 'pc', engine: 'other', model: 'claude-opus-5-6', at: T('10:00'), versions: { run: id, computer: 'pc', test_game: 'gravebolt', spec_version: '1', made_from: 'prompt', place: 'web' }, ...more })).build_code;
  const PIN = { Cookie: (await call('/api/dash/login', { method: 'POST', body: { pin: '4826' } })).cookie };
  const seen = async () => (await call('/api/dash/recordings', PIN)).j.recordings, row = async (code, who = PIN) => (await call('/api/dash/test-games', who)).j.games[0].builds.find((b) => b.code === code);
  assert.ok((await call('/api/report-check', { Authorization: `Bearer ${BENCH}` })).j.features.includes('recordings'));

  /* A finished build. */
  const a = await start('a'); await tool(BENCH, 'finish_run', { build_code: a, outcome: 'shipped', at: T('11:00'), cost_usd: 7.4 }); const before = (await call('/api/dash/run/' + a, PIN)).j;
  const add = (url, more = {}) => tool(BENCH, 'add_recording', { build_code: a, url, title: 'First play', recorded_at: '2027-01-01', ...more });
  const one = await add(video(1) + '?usp=sharing'); assert.equal(one.recorded, true); assert.match(one.id, /^RC-[A-F0-9]{12}$/);
  for (const again of [video(1) + '?usp=sharing', video(1), 'https://drive.google.com/open?id=made-up-video-1']) assert.equal((await add(again, { title: 'Another title', recorded_at: '2026-12-01' })).note, 'already recorded');
  await Promise.all([1, 2, 3].map(() => add(video(2), { title: '<img src=x onerror=alert(1)> "two"\n', recorded_at: '2027-01-02T09:30:00+01:00' })));
  const list = (await row(a)).recordings; assert.deepEqual(list.map((x) => [x.title, x.recorded_on, x.url]), [['<img src=x onerror=alert(1)> "two"', '2027-01-02', video(2)], ['First play', '2027-01-01', video(1) + '?usp=sharing']]); assert.equal((await seen()).length, 2);

  /* Nothing else about the run changes. */
  const after = (await call('/api/dash/run/' + a, PIN)).j; assert.deepEqual([after.problems.filter((p) => !p.metrics).length, after.reviews, after.versions], [0, before.reviews, before.versions]); assert.equal((await row(a)).usd, 7.4);

  /* What is not taken. */
  for (const [x, why] of [[{ url: 'https://evil.example/file/d/made-up-video-9/view' }, /Google Drive link/], [{ title: '  ' }, /title is required/], [{ title: { a: 1 } }, /title is required/], [{ recorded_at: undefined }, /recorded_at is required/], [{ recorded_at: '2027-02-31' }, /recorded_at is required/], [{ recorded_at: '2027-01-09' }, /future/], [{ build_code: 'FB-NOPE' }, /unknown build_code/]]) assert.match((await add(video(9), x)).error, why);
  const theirs = (await tool(OPEN, 'start_run', { game_name: 'Theirs', engine: 'unreal', model: 'claude-opus-5-6' })).build_code;
  assert.match((await add(video(9), { build_code: theirs })).error, /not started with a ForgeBench key/); for (const name of ['add_recording', 'remove_recording']) assert.match((await tool(OPEN, name, { build_code: a, url: video(1), title: 'x', recorded_at: '2027-01-01' })).error, /Only a ForgeBench key/);

  /* Seen, added and removed with the PIN only. */
  const body = { build_code: theirs, url: video(3), title: 'Mine', recorded_at: '2027-01-02' };
  for (const who of [{}, { Authorization: 'Bearer look' }, { Authorization: `Bearer ${TEAM}` }, { Authorization: `Bearer ${BENCH}` }]) for (const [path, method] of [['/api/dash/recordings', 'GET'], ['/api/dash/recordings', 'POST'], ['/api/dash/recordings/' + one.id, 'DELETE']]) assert.equal((await call(path, { method, ...who, ...(method === 'POST' ? { body } : {}) })).status, 401);
  const look = { Authorization: 'Bearer look' }; for (const path of ['/api/dash/test-games', '/api/dash/run/' + a, '/api/dash/overview', '/api/builds']) { const r = await call(path, look); assert.equal(r.status, 200); assert.ok(!JSON.stringify(r.j).includes('made-up-video'), path); }
  assert.equal((await call('/api/dash/recordings', { method: 'POST', ...PIN, body })).j.recorded, true); assert.match((await call('/api/dash/recordings', { method: 'POST', ...PIN, body: { ...body, url: 'https://evil.example' } })).j.error, /Google Drive link/); assert.equal((await call('/api/dash/recordings', { method: 'POST', ...PIN, body: { ...body, build_code: 'FB-NOPE' } })).status, 400);

  /* Off again: by either, and asking twice is harmless. */
  assert.deepEqual([await tool(BENCH, 'remove_recording', { build_code: a, url: video(1) }), await tool(BENCH, 'remove_recording', { build_code: a, url: video(1) })], [{ removed: true }, { removed: false }]);
  const mine = (await seen()).find((x) => x.title === 'Mine'); assert.deepEqual((await call('/api/dash/recordings/' + mine.id, { method: 'DELETE', ...PIN })).j, { removed: true });
  assert.deepEqual((await seen()).map((x) => x.url), [video(2)]); assert.equal((await add(video(1))).note, undefined, 'it can be put back');

  /* One of a later change shows on the game's first build too. */
  await tool(BENCH, 'log_change', { build_code: a, request_no: 'C01', words: 'Darker', type: 'change', asked_at: T('11:10') }); const c = await start('c', { change_of: a, request_no: 'C01', at: T('11:20') });
  await add(video(4), { build_code: c, title: 'After', recorded_at: '2027-01-02' }); assert.equal((await row(a)).recordings.find((x) => x.title === 'After').change, 'C01');

  for (let i = 10; i < 8 + MOST; i++) assert.equal((await add(video(i))).recorded, true); assert.match((await add(video(99))).error, /already has 20/);
});

test('both pages open a recording safely, with its title escaped', () => {
  for (const f of ['dashboard', 'test-games']) { const html = fs.readFileSync(new URL(`../public/${f}.html`, import.meta.url), 'utf8'); assert.match(html, /<a href="' \+ esc\(x\.url\) \+ '" target="_blank" rel="noopener noreferrer">Watch recording<\/a>/); assert.match(html, /esc\(x\.title\)/); assert.ok(!/[^c]\(x\.title\)|\+ x\.title/.test(html.slice(html.indexOf('Watch recording'), html.indexOf('Watch recording') + 500))); }
});
