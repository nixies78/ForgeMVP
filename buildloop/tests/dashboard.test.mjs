/**
 * The dashboard (2026-12-18): sign-in with the Forge PIN and its lockout, the report log and the new optional fields (reporter,
 * game description, stage kind), the overview and one run, filters, test rows hidden by default.
 * The PIN below is made up for the test; nothing real is in this file.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.mjs';
import { createMemoryStore } from '../src/memory-store.mjs';
import { seedSample } from '../src/sample-data.mjs';

const TEAM = 'team-code-for-tests-1';
const PIN = '4826';

async function start({ pin = PIN, seed = false } = {}) {
  let t = Date.parse('2026-12-18T10:00:00Z');
  const store = createMemoryStore();
  if (seed) await seedSample(store, { now: new Date('2026-12-18T10:00:00Z'), runs: 60 });
  const app = createApp({ store, teamCodes: [TEAM], dashboardPin: pin, authDelayMs: 0, now: () => new Date((t += 1000)) });
  const server = http.createServer((req, res) => app.handle(req, res));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (p, { method = 'GET', body, headers = {}, bearer, cookie } = {}) => {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
    const text = await res.text();
    return { status: res.status, headers: res.headers, json: text && /json/.test(res.headers.get('content-type') || '') ? JSON.parse(text) : null, text };
  };
  const login = async (pin, headers = {}) => call('/api/dash/login', { method: 'POST', body: { pin }, headers });
  const cookieOf = (r) => String(r.headers.get('set-cookie') || '').split(';')[0];
  return { call, login, cookieOf, store, base, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) };
}

async function mcp(s, name, args) {
  const init = await s.call('/mcp', { method: 'POST', bearer: TEAM, body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'claude-code' } } } });
  const sid = init.headers.get('mcp-session-id');
  const r = await s.call('/mcp', { method: 'POST', bearer: TEAM, headers: { 'Mcp-Session-Id': sid }, body: { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } } });
  const out = r.json.result;
  return out.isError ? { error: out.content[0].text } : JSON.parse(out.content[0].text);
}

test('the dashboard needs a sign-in; the right PIN sets a safe cookie that opens it', async () => {
  const s = await start();
  assert.equal((await s.call('/api/dash/overview')).status, 401);
  assert.equal((await s.call('/api/dash/session')).json.signed_in, false);
  const bad = await s.login('0000');
  assert.equal(bad.status, 401);
  assert.doesNotMatch(bad.text, new RegExp(PIN));
  const ok = await s.login(PIN, { 'x-forwarded-proto': 'https' });
  assert.equal(ok.status, 200);
  const raw = ok.headers.get('set-cookie');
  assert.match(raw, /HttpOnly/); assert.match(raw, /SameSite=Strict/); assert.match(raw, /Secure/); assert.match(raw, /Max-Age=43200/);
  assert.doesNotMatch(raw, new RegExp(PIN));
  const cookie = s.cookieOf(ok);
  assert.equal((await s.call('/api/dash/overview', { cookie })).status, 200);
  assert.equal((await s.call('/api/dash/session', { cookie })).json.signed_in, true);
  assert.equal((await s.call('/api/dash/overview', { cookie: cookie.slice(0, -2) + 'xx' })).status, 401, 'a changed cookie is refused');
  assert.equal((await s.call('/api/builds', { cookie })).status, 200, 'the session also reads what the view code reads');
  assert.equal((await s.call('/mcp', { method: 'POST', cookie, body: { jsonrpc: '2.0', id: 1, method: 'ping' } })).status, 401, 'but never the reporting endpoint: that stays on the team code');
  assert.equal((await s.call('/api/games', { method: 'POST', cookie, body: { name: 'x' } })).status, 401, 'nor any write');
  const out = await s.call('/api/dash/logout', { method: 'POST', cookie });
  assert.match(out.headers.get('set-cookie'), /Max-Age=0/);
  await s.close();
});

test('the team code still reads the dashboard data, and without a PIN set sign-in is off', async () => {
  const none = await start({ pin: '' });
  assert.equal((await none.login('1234')).status, 503);
  assert.equal((await none.call('/api/dash/overview', { bearer: TEAM })).status, 200);
  assert.equal((await none.call('/api/dash/overview')).status, 401);
  assert.equal((await none.call('/api/dash/session')).json.sign_in_available, false);
  await none.close();
});

test('wrong PINs lock the address out with a growing wait, a right one resets, and tries are logged without the PIN', async () => {
  const s = await start();
  const ip = { 'x-forwarded-for': '9.9.9.9' };
  for (let i = 0; i < 5; i++) assert.equal((await s.login('1111', ip)).status, 401);
  const locked = await s.login(PIN, ip);
  assert.equal(locked.status, 429, 'even the right PIN waits while locked');
  assert.ok(locked.json.retry_after > 0);
  assert.equal((await s.login('1111', { 'x-forwarded-for': '8.8.8.8' })).status, 401, 'another address is not locked');
  assert.equal((await s.login(PIN, { 'x-forwarded-for': '8.8.8.8' })).status, 200);
  const events = await s.store.list('auth_events', {});
  assert.ok(events.length >= 8);
  assert.ok(events.some((e) => e.ok === false) && events.some((e) => e.ok === true));
  assert.ok(!JSON.stringify(events).includes('1111') && !JSON.stringify(events).includes(PIN));
  /* the address that counts is the last one in X-Forwarded-For: a caller cannot dodge the lock by writing another first */
  assert.equal((await s.login(PIN, { 'x-forwarded-for': '7.7.7.7, 9.9.9.9' })).status, 429);
  await s.close();
});

test('start_run takes a reporter and a description, log_stage a kind, and every call lands in the report log', async () => {
  const s = await start();
  const run = await mcp(s, 'start_run', { engine: 'uefn', game_name: 'Sam - Sky Climb', reporter: 'Sam', what_building: 'An obby on floating islands.' });
  await mcp(s, 'log_stage', { build_code: run.build_code, stage: 'blockout', status: 'start', kind: 'building' });
  await mcp(s, 'log_stage', { build_code: run.build_code, stage: 'blockout', status: 'done' });
  await mcp(s, 'report_problem', { build_code: run.build_code, error: 'Verse build failed', minutes: 12 });
  assert.equal((await mcp(s, 'log_stage', { build_code: 'FB-NOPE', stage: 'x' })).error, 'unknown build_code FB-NOPE');
  await mcp(s, 'finish_run', { build_code: run.build_code, outcome: 'partial' });
  const login = await s.login(PIN);
  const cookie = s.cookieOf(login);
  const d = (await s.call(`/api/dash/run/${run.build_code}`, { cookie })).json;
  assert.equal(d.run.person, 'Sam'); assert.equal(d.run.person_from, 'reporter');
  assert.equal(d.game.description, 'An obby on floating islands.');
  assert.equal(d.stages[0].kind, 'building');
  assert.deepEqual(d.report_log.map((r) => r.tool), ['start_run', 'log_stage', 'log_stage', 'report_problem', 'finish_run']);
  assert.ok(d.report_log.every((r) => r.ok) && d.report_log[3].detail.includes('Verse build failed'));
  assert.equal(d.run.minutes_lost, 12);
  const all = await s.store.list('reports', {});
  assert.ok(all.some((r) => r.tool === 'log_stage' && r.ok === false), 'a failed call is logged too');
  assert.ok(!JSON.stringify(all).includes(TEAM), 'no code in the log');
  await s.close();
});

test('an old reporter (no reporter field) still works: the person is read from the game name, else unknown', async () => {
  const s = await start();
  const a = await mcp(s, 'start_run', { engine: 'uefn', game_name: 'Ben - Coin Rush' });
  const b = await mcp(s, 'start_run', { engine: 'uefn', game_name: 'Nameless Game' });
  const o = (await s.call('/api/dash/overview', { bearer: TEAM })).json;
  const byCode = Object.fromEntries(o.runs.map((r) => [r.code, r]));
  assert.equal(byCode[a.build_code].person, 'Ben'); assert.equal(byCode[a.build_code].person_from, 'game name');
  assert.equal(byCode[b.build_code].person, null);
  assert.equal((await s.call(`/api/dash/run/${b.build_code}`, { bearer: TEAM })).json.report_log_note, null);
  await s.close();
});

test('the overview: test rows hidden unless asked, filters by person and game, the activity series adds up', async () => {
  const s = await start({ seed: true });
  const o = (await s.call('/api/dash/overview', { bearer: TEAM })).json;
  assert.equal(o.tests_hidden, true);
  assert.ok(o.tests_count > 0 && o.runs.every((r) => !r.test));
  const withTests = (await s.call('/api/dash/overview?tests=1', { bearer: TEAM })).json;
  assert.ok(withTests.runs.some((r) => r.test) && withTests.kpis.runs > o.kpis.runs);
  const person = o.people.find((p) => p.name !== '(unknown)').name;
  const mine = (await s.call(`/api/dash/overview?person=${person}`, { bearer: TEAM })).json;
  assert.ok(mine.runs.length > 0 && mine.runs.every((r) => r.person === person));
  const game = o.games[0].id;
  const g = (await s.call(`/api/dash/overview?game=${game}`, { bearer: TEAM })).json;
  assert.ok(g.runs.every((r) => r.game_id === game));
  const a = o.activity;
  assert.equal(a.total.reduce((x, y) => x + y, 0), a.keys.reduce((n, k) => n + a.series[k].reduce((x, y) => x + y, 0), 0));
  assert.equal((await s.call('/api/dash/overview?by=game&bucket=hour', { bearer: TEAM })).json.activity.bucket, 'hour');
  const unknown = (await s.call('/api/dash/overview?person=(unknown)', { bearer: TEAM })).json;
  assert.ok(unknown.runs.every((r) => !r.person));
  assert.equal((await s.call('/api/dash/run/FB-ZZZZZZZZ', { bearer: TEAM })).status, 404);
  await s.close();
});

test('plain-English problems: the Coin Rush messages get readable names, grouped and ranked', async () => {
  const { plainProblem, groupProblems } = await import('../src/problem-words.mjs');
  assert.equal(plainProblem({ error: 'Templates failed to compile: 3506 unknown identifier `player`; 3512 no_rollback' }).id, 'verse-effects');
  assert.equal(plainProblem({ error: 'Tool mcp__uefn__call_tool failed: Parameter error: Unable to import JSON value into property script' }).id, 'bad-tool-input');
  assert.equal(plainProblem({ error: 'something odd', cause: 'follow-up message' }).id, 'follow-up');
  assert.equal(plainProblem({ error: 'zzz' }).id, 'other');
  const g = groupProblems([{ run: 'A', error: 'Unable to import JSON', minutes_lost: 2 }, { run: 'B', error: 'Unable to import JSON', minutes_lost: 1 }, { run: 'A', error: 'failed to compile', minutes_lost: 9, fix: 'add import' }, { run: 'A', error: 'x', cause: 'follow-up' }]);
  assert.deepEqual(g.map((x) => x.id), ['compile', 'bad-tool-input'], 'worst first, follow-ups left out');
  assert.equal(g[1].count, 2); assert.equal(g[1].runs.length, 2); assert.equal(g[0].usual_fix, 'add import');
});

test('one row per game, with the game view combining its runs', async () => {
  const s = await start();
  const a = await mcp(s, 'start_run', { engine: 'uefn', game_name: 'Ben - Coin Rush', game_id: 'G-COINRUSH1' });
  await mcp(s, 'report_problem', { build_code: a.build_code, error: 'Templates failed to compile: 3512', minutes: 5 });
  await mcp(s, 'finish_run', { build_code: a.build_code, outcome: 'partial' });
  const b = await mcp(s, 'start_run', { engine: 'uefn', game_name: 'Ben - Coin Rush', game_id: 'G-COINRUSH1' });
  await mcp(s, 'report_problem', { build_code: b.build_code, error: 'Parameter error: Unable to import JSON', minutes: 1 });
  const o = (await s.call('/api/dash/overview', { bearer: TEAM })).json;
  assert.equal(o.game_rows.length, 1);
  assert.equal(o.game_rows[0].runs, 2); assert.equal(o.game_rows[0].top_problem.title, 'Verse code broke an "effects" rule');
  const gm = (await s.call(`/api/dash/game/${o.game_rows[0].id}`, { bearer: TEAM })).json;
  assert.equal(gm.totals.runs, 2); assert.deepEqual(gm.problem_groups.map((x) => x.id), ['verse-effects', 'bad-tool-input']);
  assert.equal((await s.call('/api/dash/game/G-NOSUCHGAME', { bearer: TEAM })).status, 404);
  assert.equal((await s.call(`/api/dash/game/${o.game_rows[0].id}`)).status, 401);
  const r = (await s.call(`/api/dash/run/${a.build_code}`, { bearer: TEAM })).json;
  assert.equal(r.problem_groups[0].id, 'verse-effects');
  await s.close();
});

test('reporting keys: they carry the person and group, open only /mcp, and a changed or revoked key is refused', async () => {
  const s = await start();
  const kit = await s.call('/kit/mcp.json?name=Edward&group=control');
  assert.equal(kit.status, 200);
  const entry = kit.json.mcpServers['forge-build-reporter'];
  assert.equal(entry.type, 'http'); assert.match(entry.url, /\/mcp$/);
  const key = entry.headers.Authorization.replace('Bearer ', '');
  assert.match(key, /^fr1\./);
  const call = (k, body, sid) => s.call('/mcp', { method: 'POST', bearer: k, headers: sid ? { 'Mcp-Session-Id': sid } : {}, body });
  const init = await call(key, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { clientInfo: { name: 'claude-code' } } });
  assert.equal(init.status, 200);
  const sid = init.headers.get('mcp-session-id');
  const start1 = await call(key, { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'start_run', arguments: { engine: 'uefn', game_name: 'Key Test' } } }, sid);
  const code = JSON.parse(start1.json.result.content[0].text).build_code;
  const o = (await s.call('/api/dash/overview?tests=1', { bearer: TEAM })).json;
  const row = o.runs.find((r) => r.code === code);
  assert.equal(row.person, 'Edward'); assert.equal(row.person_from, 'reporter'); assert.equal(row.cohort, 'control');
  assert.equal((await s.call('/api/dash/overview?cohort=test&tests=1', { bearer: TEAM })).json.runs.some((r) => r.code === code), false);
  assert.equal((await s.call('/api/dash/overview?tests=1', { bearer: TEAM })).json.compare.control.runs, 1);
  /* the key reads nothing and writes nothing outside the tools */
  assert.equal((await s.call('/api/builds', { bearer: key })).status, 401);
  assert.equal((await s.call('/api/dash/overview', { bearer: key })).status, 401);
  assert.equal((await s.call('/api/games', { method: 'POST', bearer: key, body: { name: 'x' } })).status, 401);
  /* a tampered key, a made-up key and no key are refused */
  const bad = key.slice(0, -2) + (key.endsWith('A') ? 'BB' : 'AA');
  assert.equal((await call(bad, { jsonrpc: '2.0', id: 3, method: 'ping' })).status, 401);
  assert.equal((await call('fr1.eyJuIjoiWCJ9.AAAAAAAAAAAAAAAAAAAAAA', { jsonrpc: '2.0', id: 3, method: 'ping' })).status, 401);
  assert.equal((await call('', { jsonrpc: '2.0', id: 3, method: 'ping' })).status, 401);
  assert.equal((await s.call('/kit/mcp.json')).status, 400, 'a name is required');
  const group = (await s.call('/kit/mcp.json?name=Ann&group=nonsense')).json.mcpServers['forge-build-reporter'].headers.Authorization;
  assert.equal(JSON.parse(Buffer.from(group.split('.')[1], 'base64url').toString()).g, null, 'only control or test');
  await s.close();
  const { createReportKeys } = await import('../src/report-key.mjs');
  const k = createReportKeys({ secretParts: ['abc'], revoked: ['name:Gone'] });
  assert.equal(k.verify(k.mint({ name: 'Gone' })), null, 'a revoked name is refused');
  assert.equal(k.verify(k.mint({ name: 'Fine' })).name, 'Fine');
  assert.equal(createReportKeys({ secretParts: ['other'] }).verify(k.mint({ name: 'Fine' })), null, 'another team code means another key');
});

test('the setup page is served, and its merge helpers keep what is already in a project folder', async () => {
  const s = await start();
  const page = await s.call('/setup.html');
  assert.equal(page.status, 200); assert.match(page.text, /Set up Forge tracking/);
  assert.doesNotMatch(page.text, /fr1\./, 'no key is baked into the page');
  const lib = page.text.split('/*LIB*/')[1].split('/*END*/')[0];
  const { mergeClaude, mergeMcp, POINTER } = new Function(`${lib}; return { mergeClaude, mergeMcp, POINTER };`)();
  assert.equal(mergeClaude('', POINTER), POINTER);
  const kept = mergeClaude('# My rules\nBe nice.\n', POINTER);
  assert.ok(kept.startsWith('# My rules\nBe nice.') && kept.includes('AGENTS.md'));
  assert.equal(mergeClaude(kept, POINTER), kept, 'running it twice adds nothing');
  const entry = { type: 'http', url: 'https://x/mcp', headers: { Authorization: 'Bearer k' } };
  const fresh = JSON.parse(mergeMcp('', entry).text);
  assert.deepEqual(fresh.mcpServers['forge-build-reporter'], entry);
  const other = JSON.parse(mergeMcp(JSON.stringify({ mcpServers: { uefn: { command: 'x' } }, other: 1 }), entry).text);
  assert.ok(other.mcpServers.uefn && other.mcpServers['forge-build-reporter'] && other.other === 1, 'other servers kept');
  assert.ok(mergeMcp('{ not json', entry).error, 'a broken file is left alone');
  await s.close();
});
