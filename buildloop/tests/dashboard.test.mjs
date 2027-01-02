/**
 * The dashboard (2026-12-18): sign-in with the Forge PIN and its lockout, the report log and the new optional fields (reporter,
 * game description, stage kind), the overview and one run, filters, test rows hidden by default.
 * The PIN below is made up for the test; nothing real is in this file.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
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
  await mcp(s, 'report_problem', { build_code: a.build_code, error: 'Templates failed to compile: 3512', minutes: 5, what_detail: 'will-not-build' });
  await mcp(s, 'finish_run', { build_code: a.build_code, outcome: 'partial' });
  const b = await mcp(s, 'start_run', { engine: 'uefn', game_name: 'Ben - Coin Rush', game_id: 'G-COINRUSH1' });
  await mcp(s, 'report_problem', { build_code: b.build_code, error: 'Parameter error: Unable to import JSON', minutes: 1, what_broke: 'editor', what_detail: 'command-wrong' });
  const o = (await s.call('/api/dash/overview', { bearer: TEAM })).json;
  assert.equal(o.game_rows.length, 1);
  assert.equal(o.game_rows[0].runs, 2); assert.equal(o.game_rows[0].top_problem.title, 'Game code: code won\'t build');
  const gm = (await s.call(`/api/dash/game/${o.game_rows[0].id}`, { bearer: TEAM })).json;
  assert.equal(gm.totals.runs, 2); assert.deepEqual(gm.problem_groups.map((x) => x.id), ['will-not-build', 'command-wrong']);
  assert.equal((await s.call('/api/dash/game/G-NOSUCHGAME', { bearer: TEAM })).status, 404);
  assert.equal((await s.call(`/api/dash/game/${o.game_rows[0].id}`)).status, 401);
  const r = (await s.call(`/api/dash/run/${a.build_code}`, { bearer: TEAM })).json;
  assert.equal(r.problem_groups[0].id, 'will-not-build');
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
  const { mergeClaude, mergeMcp, POINTER, POINTER_FILES, pointerText, mergePointer, makeZip } = new Function(`${lib}; return { mergeClaude, mergeMcp, POINTER, POINTER_FILES, pointerText, mergePointer, makeZip };`)();
  assert.deepEqual(POINTER_FILES.map((f) => f.path), ['CLAUDE.md', 'GEMINI.md', '.github/copilot-instructions.md', '.cursor/rules/forge.mdc', '.windsurf/rules/forge.md', '.clinerules/forge.md']);
  for (const f of POINTER_FILES) { const t = pointerText(f, 'AGENTS.md'); assert.match(t, /AGENTS\.md/); assert.doesNotMatch(t, /fr1\.|Bearer|http/i, f.path + ' must never hold the key'); }
  assert.ok(pointerText(POINTER_FILES[3], 'AGENTS.md').startsWith('---\nd'), 'cursor rule has its header');
  const once = mergePointer('# mine\n', POINTER); assert.ok(once.startsWith('# mine') && once.includes('Forge')); assert.equal(mergePointer(once, POINTER), once);
  const zip = Buffer.from(await makeZip([{ name: 'AGENTS.md', text: 'hello' }, { name: '.github/x.md', text: 'there' }]).arrayBuffer());
  assert.equal(zip.readUInt32LE(0), 0x04034b50); assert.ok(zip.includes(Buffer.from('.github/x.md')) && zip.includes(Buffer.from('hello')));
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

test('the all-projects instructions are served filled in, and the setup page builds a command that adds nothing twice', async () => {
  const s = await start();
  const u = await s.call('/kit/USER.md');
  assert.equal(u.status, 200); assert.ok(!u.text.includes('{{'), 'placeholders filled'); assert.match(u.text, /\.uefnproject/); assert.match(u.text, new RegExp(s.base.replace(/[.:/]/g, '\\$&') + '/mcp'));
  const page = (await s.call('/setup.html')).text;
  for (const needle of ['claude mcp remove forge-build-reporter --scope user', 'claude mcp add --scope user --transport http forge-build-reporter', 'kit/USER.md', 'forge-reporting.md', 'claude mcp list', 'Connected', 'Never sends']) assert.ok(page.includes(needle), needle);
  assert.doesNotMatch(page, /fr1\./);
  await s.close();
});

test('model labels, by=model default, and the model filter', async () => {
  const { modelLabel } = await import('../src/dashboard.mjs');
  assert.equal(modelLabel('claude-sonnet-5-5'), 'Claude Sonnet 5.5');
  assert.equal(modelLabel('anthropic/claude-sonnet-5.5'), 'Claude Sonnet 5.5', 'one model however it is spelled');
  assert.equal(modelLabel('claude-opus-4-8'), modelLabel('claude-opus-4.8'));
  assert.equal(modelLabel('cline-pass/deepseek-v4.1-flash'), 'DeepSeek V4.1 Flash');
  assert.equal(modelLabel('some-new-model-x'), 'unknown model (some-new-model-x)');
  for (const v of [null, '', 'test', 'm', 'claude-test', 'not known at start (see metrics)']) assert.equal(modelLabel(v), 'unknown model', String(v));
});

test('rough spend: from reported tokens, else from minutes, never for an unknown model', async () => {
  const { spendOf, priceKeyOf } = await import('../src/prices.mjs');
  assert.equal(priceKeyOf('claude-opus-5-5'), 'claude-opus-5.5');
  assert.equal(priceKeyOf('cline-pass/deepseek-v4.1-flash'), 'deepseek-v4.1-flash');
  assert.equal(priceKeyOf('some-new-model-x'), null);
  const t = spendOf({ model: 'claude-opus-5-5', tokens: { input: 3008, output: 1110185, cache_write: 2689695, cache_read: 349441315 }, minutes: 187.8 });
  assert.equal(t.basis, 'tokens'); assert.ok(t.usd > 100 && t.usd < 110, String(t.usd));
  const m = spendOf({ model: 'claude-opus-5-5', minutes: 187.8 });
  assert.equal(m.basis, 'minutes'); assert.ok(Math.abs(m.usd - t.usd) < 5);
  assert.equal(spendOf({ model: 'test', minutes: 60 }).usd, null);
  assert.equal(spendOf({ model: 'claude-sonnet-5-5', minutes: null }).usd, null);
});

test('tokens: old reporters are marked as too high, and the agent and hook totals are never added together', async () => {
  const { tokensOf, overcounted } = await import('../src/dashboard.mjs');
  const { spendOf } = await import('../src/prices.mjs');
  const row = (x, n) => ({ stage: 'metrics', cause: JSON.stringify({ ...x, tokens: { input: 0, output: n, cache_write: 0, cache_read: 0 } }) });
  for (const v of ['1.1.0', '1.2.0', '1.3.0', '1.4.0']) assert.equal(overcounted([row({ hooks: v }, 5)]), true, v);
  for (const v of ['1.2.1', '1.4.1', '1.5.0', '2.0.0']) assert.equal(overcounted([row({ hooks: v }, 5)]), false, v);
  const agent = row({ source: 'agent' }, 100);
  assert.equal(tokensOf([agent, row({ hooks: '1.4.1' }, 90)]).output, 90);
  assert.equal(tokensOf([agent, row({ hooks: '1.4.0' }, 250)]).output, 100, 'the agent total beats one counted too high');
  assert.equal(overcounted([agent, row({ hooks: '1.4.0' }, 250)]), false);
  assert.equal(tokensOf([agent]).output, 100); assert.equal(tokensOf([]), null);
  assert.match(spendOf({ model: 'claude-opus-5-5', tokens: { output: 5 }, overcounted: true }).note, /Too high/);
});

test('chart bars follow the viewer\'s own days, and clock changes do not break them', async () => {
  const { bucketEdges, zoneOf } = await import('../src/dashboard.mjs');
  const days = (a, b, tz) => bucketEdges(Date.parse(a), Date.parse(b), 'day', tz).map((t) => new Date(t).toISOString().slice(0, 16));
  assert.deepEqual(days('2026-12-14T09:00Z', '2026-12-15T10:00Z', 'UTC'), ['2026-12-14T00:00', '2026-12-15T00:00', '2026-12-16T00:00']);
  assert.deepEqual(days('2026-12-14T03:00Z', '2026-12-14T06:00Z', 'America/New_York'), ['2026-12-13T05:00', '2026-12-14T05:00', '2026-12-15T05:00'], '3 am UTC is still the 13th in New York');
  assert.deepEqual(days('2026-10-24T12:00Z', '2026-10-26T12:00Z', 'Europe/London'), ['2026-10-23T23:00', '2026-10-24T23:00', '2026-10-26T00:00', '2026-10-27T00:00'], 'a 25 hour day');
  assert.equal(new Date(bucketEdges(Date.parse('2026-12-14T09:40Z'), Date.parse('2026-12-14T09:50Z'), 'hour', 'Asia/Kolkata')[0]).toISOString(), '2026-12-14T09:30:00.000Z');
  assert.equal(zoneOf('Nowhere/Land'), 'UTC'); assert.equal(zoneOf(undefined), 'UTC');
});

test('a bar and the filter from clicking it hold the same reports, and empty days get a bar', async () => {
  const s = await start({ seed: true });
  const get = async (q) => (await s.call('/api/dash/overview?tz=America/New_York&' + q, { bearer: TEAM })).json.activity;
  const all = await get('bucket=day');
  assert.equal(all.edges.length, all.buckets.length + 1); assert.equal(all.tz, 'America/New_York');
  const i = all.total.indexOf(Math.max(...all.total));
  const one = await get(`bucket=hour&active=1&from=${all.edges[i]}&to=${all.edges[i + 1]}`);
  assert.equal(one.total.reduce((a, b) => a + b, 0), all.total[i]);
  assert.ok(one.buckets.length <= 25 && one.buckets[0] === all.buckets[i]);
  const from = new Date(Date.parse(all.edges[0]) - 5 * 86400000).toISOString();
  const wide = await get('bucket=day&from=' + from);
  assert.equal(wide.buckets.length, all.buckets.length + 5); assert.equal(wide.total[0], 0);
  const old = await get('bucket=hour&from=2020-01-01T00:00:00Z');
  assert.ok(old.trimmed && old.buckets.length <= 800 && old.total.length === old.buckets.length);
  await s.close();
});

/* A store holding exactly these runs, read through the dashboard as the page does. */
async function clockStore(runs) {
  const { createDashboard } = await import('../src/dashboard.mjs');
  const store = createMemoryStore();
  await store.insert('games', { game_id: 'G-CLOCK001', name: 'Night Game', engine: 'uefn', gdd: null, answers: null, description: null, created_at: '2026-12-01T00:00:00Z' });
  for (const [i, r] of runs.entries()) {
    const code = `FB-CLOCK${String(i).padStart(3, '0')}`;
    await store.insert('builds', { build_code: code, game_id: 'G-CLOCK001', revision_of: null, revision_no: 0, harness: 'claude-code', agent: 'Claude Code', model: 'claude-opus-5-5', engine: 'uefn', started_at: r.start, ended_at: r.end || null, status: r.end ? 'finished' : 'running', outcome: r.end ? 'partial' : null, reporter: r.who || 'Sam' });
    for (const [k, at] of (r.at || []).entries()) await store.insert('problems', { id: `${code}-${k}`, build_code: code, stage: 'test', error: 'x', cause: null, fix: null, minutes_lost: null, created_at: at });
  }
  const dash = createDashboard(store, { now: () => new Date('2026-12-18T10:00:00Z'), ttlMs: 0 });
  return (q) => dash.overview({ bucket: 'day', tz: 'Europe/London', active: '1', ...q });
}
const every = (from, to, step = 5) => { const out = []; for (let t = Date.parse(from); t <= Date.parse(to); t += step * 60000) out.push(new Date(t).toISOString()); return out; };
const dayTotals = (a) => Object.fromEntries(a.buckets.map((b, i) => [b.slice(0, 10), a.time.total[i]]).filter(([, v]) => v > 0));

test('working time: a run that crosses midnight is shared between its two days, idle gaps left out', async () => {
  /* 23:00 to 00:40 with a report every 5 minutes, then a 2 hour gap, then 20 minutes more. */
  const o = await clockStore([{ start: '2026-12-14T23:00:00Z', end: '2026-12-15T03:00:00Z', at: [...every('2026-12-14T23:05:00Z', '2026-12-15T00:40:00Z'), ...every('2026-12-15T02:40:00Z', '2026-12-15T02:55:00Z')] }]);
  const all = await o({});
  assert.deepEqual(dayTotals(all.activity), { '2026-12-14': 60, '2026-12-15': 60 });
  assert.equal(all.runs[0].working, 120); assert.equal(all.runs[0].minutes, 240, 'start to end still has the gap in it');
  assert.equal(all.kpis.working, 120);
  /* The second day on its own: the run started the day before, and still counts for its part. */
  const day = await o({ from: '2026-12-15T00:00:00Z', to: '2026-12-16T00:00:00Z' });
  assert.equal(day.runs.length, 1); assert.equal(day.runs[0].working_in, 60); assert.equal(day.runs[0].working, 120);
  assert.equal(day.kpis.working, 60); assert.equal(day.game_rows[0].working, 60);
  assert.deepEqual(day.activity.tests[0], [['FB-CLOCK000', 60]]);
  /* In New York it was all one evening. */
  assert.deepEqual(Object.values(dayTotals((await o({ tz: 'America/New_York' })).activity)), [120]);
  /* By the hour. */
  assert.deepEqual((await o({ bucket: 'hour', from: '2026-12-14T23:00:00Z', to: '2026-12-15T02:00:00Z' })).activity.time.total, [60, 40, 0]);
});

test('working time: a run with nothing reported in between is an estimate and says so; one seen too rarely is listed with no time', async () => {
  const o = await clockStore([
    { start: '2026-12-14T09:00:00Z', end: '2026-12-14T10:30:00Z' },
    { start: '2026-12-14T09:00:00Z', end: '2026-12-14T09:20:00Z', at: every('2026-12-14T09:05:00Z', '2026-12-14T09:15:00Z'), who: 'Ana' },
    { start: '2026-12-15T09:00:00Z', at: ['2026-12-15T11:00:00Z'], who: 'Ana' },
    { start: '2026-12-16T22:00:00Z', end: '2026-12-17T02:00:00Z' }
  ]);
  const r = await o({ by: 'person' }), a = r.activity;
  assert.deepEqual(dayTotals(a), { '2026-12-14': 110, '2026-12-16': 120, '2026-12-17': 120 });
  assert.equal(a.time.rough.Sam[0], 90); assert.equal(a.time.rough.Ana[0], 0); assert.equal(a.time.any_rough[0], true);
  assert.equal(a.runs['FB-CLOCK000'].rough, true); assert.equal(a.runs['FB-CLOCK001'].rough, false);
  assert.deepEqual(a.tests[1], [['FB-CLOCK002', 0]]);
  assert.equal(r.kpis.working_rough, 2);
  /* Its own start and finish calls are not "something in between". */
  const ends = await (await clockStore([{ start: '2026-12-14T09:00:00Z', end: '2026-12-14T12:00:00Z', at: ['2026-12-14T09:00:02Z', '2026-12-14T11:59:58Z'] }]))({});
  assert.equal(ends.runs[0].working, 180); assert.equal(ends.runs[0].working_rough, true);
  /* An hour in the middle of the estimate has no report of its own, but the run is still in the list. */
  const mid = await o({ from: '2026-12-16T23:00:00Z', to: '2026-12-17T00:00:00Z' });
  assert.equal(mid.kpis.working, 60); assert.equal(mid.runs.length, 1);
});

test('working time: the bars, the run times, the games and the headline total all agree', async () => {
  const s = await start({ seed: true });
  const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.2, `${m}: ${a} and ${b}`);
  const add = (list) => list.reduce((x, y) => x + y, 0);
  const get = async (q) => (await s.call('/api/dash/overview?tz=Europe/London&' + q, { bearer: TEAM })).json;
  for (const q of ['bucket=day&by=model', 'bucket=day&by=game', 'bucket=hour&by=person', 'bucket=day&active=1&from=2026-12-10T00:00:00Z']) {
    const o = await get(q), a = o.activity;
    assert.ok(o.kpis.working > 0 && !a.trimmed, q);
    near(add(a.time.total), o.kpis.working, `${q} bars and headline`);
    near(add(o.runs.map((r) => r.working_in)), o.kpis.working, `${q} runs and headline`);
    near(add(o.game_rows.map((g) => g.working)), o.kpis.working, `${q} games and headline`);
    a.buckets.forEach((b, i) => near(add(a.tests[i].map(([, m]) => m)), a.time.total[i], `${q} tests listed for ${b}`));
    for (const r of o.runs) near(r.working, r.working_rough ? r.minutes : r.active_minutes, r.code);
  }
  /* A day's total is the same whichever period it is seen in, and clicking it gives the same number. */
  const all = (await get('bucket=day')).activity, week = (await get('bucket=day&active=1&from=2026-12-11T00:00:00Z')).activity;
  week.buckets.forEach((b, i) => near(week.time.total[i], all.time.total[all.buckets.indexOf(b)], b));
  const i = all.time.total.indexOf(Math.max(...all.time.total));
  const day = await get(`bucket=hour&active=1&from=${all.edges[i]}&to=${all.edges[i + 1]}`);
  near(day.kpis.working, all.time.total[i], 'clicked day');
  assert.deepEqual(day.runs.map((r) => r.code).sort(), all.tests[i].map(([c]) => c).sort());
  await s.close();
});

test('finish_run keeps reported tokens once, and the dashboard prices the run', async () => {
  const s = await start();
  const init = await s.call('/mcp', { method: 'POST', bearer: TEAM, body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'dsh-test' } } } });
  const sid = init.headers.get('mcp-session-id');
  const tool = async (name, args) => (await s.call('/mcp', { method: 'POST', bearer: TEAM, headers: { 'Mcp-Session-Id': sid }, body: { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } } })).json.result;
  const r = await tool('start_run', { engine: 'uefn', game_name: 'Spend Game', model: 'deepseek/deepseek-v4.1-flash' });
  const code = JSON.parse(r.content[0].text).build_code;
  for (let i = 0; i < 2; i++) await tool('finish_run', { build_code: code, outcome: 'partial', tokens_in: 1000000, tokens_out: 500000 });
  const lg = await s.login(PIN); const cookie = String(lg.headers.get('set-cookie') || '').split(';')[0];
  const o = await s.call('/api/dash/overview', { cookie });
  const row = o.json.runs.find((x) => x.code === code);
  assert.equal(row.spend.basis, 'tokens');
  const { priceFor } = await import('../src/prices.mjs'); const pr = priceFor('deepseek/deepseek-v4.1-flash');
  assert.equal(row.spend.usd, Math.round((pr.in + 0.5 * pr.out) * 100) / 100, 'once, not twice: 1M in + 0.5M out at the list price');
  await s.close();
});

test('time split and the most-common-problems report obey the filters', async () => {
  const s = await start({ seed: true });
  const lg = await s.login(PIN); const cookie = String(lg.headers.get('set-cookie') || '').split(';')[0];
  const o = await s.call('/api/dash/overview', { cookie });
  assert.ok(o.json.time_split.parts.length > 0 && o.json.time_split.total_min > 0);
  assert.ok(Math.abs(o.json.time_split.parts.reduce((n, p) => n + p.pct, 0) - 100) < 1);
  const p = await s.call('/api/dash/problems', { cookie });
  assert.equal(p.status, 200);
  assert.ok(p.json.problems.length > 0 && p.json.tool_errors);
  assert.equal(p.json.problems.length, p.json.total_problems, 'every problem is there, not the first three');
  assert.equal(p.json.by_system.reduce((n, g) => n + g.total_problems, 0), p.json.total_problems);
  const g = o.json.games[0];
  const one = await s.call('/api/dash/problems?game=' + g.id, { cookie });
  assert.ok(one.json.total_problems <= p.json.total_problems);
  assert.equal((await s.call('/api/dash/problems')).status, 401);
  assert.equal((await s.call('/problems.html')).status, 200);
  await s.close();
});

test('screenshots: PIN-only, limits, newest first, counts on rows, delete', async () => {
  const s = await start({ seed: true });
  const lg = await s.login(PIN); const cookie = String(lg.headers.get('set-cookie') || '').split(';')[0];
  const o = await s.call('/api/dash/overview', { cookie });
  const run = o.json.runs[0];
  // a tiny real PNG (1x1)
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(120, 1)]).toString('base64');
  const post = (body, opts = {}) => s.call('/api/dash/screenshots', { method: 'POST', body, ...opts });
  assert.equal((await post({ kind: 'run', target: run.code, mime: 'image/png', data: png })).status, 401, 'no cookie');
  assert.equal((await post({ kind: 'run', target: run.code, mime: 'image/png', data: png }, { bearer: TEAM })).status, 401, 'a team code is not enough');
  const a = await post({ kind: 'run', target: run.code, caption: 'first', mime: 'image/png', data: png }, { cookie });
  assert.equal(a.status, 200, a.text);
  const b = await post({ kind: 'run', target: run.code, caption: 'second', mime: 'image/png', data: png }, { cookie });
  const list = await s.call(`/api/dash/screenshots?kind=run&target=${run.code}`, { cookie });
  assert.deepEqual(list.json.screenshots.map((x) => x.caption), ['second', 'first']);
  assert.equal((await post({ kind: 'run', target: run.code, mime: 'image/png', data: Buffer.alloc(800 * 1024, 1).toString('base64') }, { cookie })).status, 413);
  assert.equal((await post({ kind: 'run', target: run.code, mime: 'image/png', data: Buffer.alloc(200, 7).toString('base64') }, { cookie })).status, 400, 'not really a PNG');
  assert.equal((await post({ kind: 'run', target: 'FB-NOPE', mime: 'image/png', data: png }, { cookie })).status, 404);
  const img = await fetch(s.base + '/api/dash/screenshot/' + a.json.id, { headers: { Cookie: cookie } });
  assert.equal(img.status, 200); assert.equal(img.headers.get('content-type'), 'image/png');
  assert.equal((await fetch(s.base + '/api/dash/screenshot/' + a.json.id)).status, 401);
  const o2 = await s.call('/api/dash/overview', { cookie });
  assert.equal(o2.json.runs.find((r) => r.code === run.code).shots, 2);
  assert.equal(o2.json.game_rows.find((g) => g.id === run.game_id).shots, 2);
  const g = await s.call(`/api/dash/screenshots?kind=game&target=${run.game_id}`, { cookie });
  assert.equal(g.json.screenshots.length, 2, 'a game gallery includes its runs');
  for (let i = 0; i < 18; i++) assert.equal((await post({ kind: 'run', target: run.code, mime: 'image/png', data: png }, { cookie })).status, 200);
  assert.equal((await post({ kind: 'run', target: run.code, mime: 'image/png', data: png }, { cookie })).status, 409, 'per-run limit of 20');
  assert.equal((await s.call('/api/dash/screenshots/' + b.json.id, { method: 'DELETE' })).status, 401);
  assert.equal((await s.call('/api/dash/screenshots/' + b.json.id, { method: 'DELETE', cookie })).status, 200);
  assert.equal((await s.call(`/api/dash/screenshots?kind=run&target=${run.code}`, { cookie })).json.screenshots.length, 19);
  await s.close();
});

test('log_human_input: prompts, corrections and prompts to first working, in the run list and the control-against-test table', async () => {
  const s = await start();
  const init = await s.call('/mcp', { method: 'POST', bearer: TEAM, body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'dsh-test' } } } });
  const sid = init.headers.get('mcp-session-id');
  const tool = async (name, args) => (await s.call('/mcp', { method: 'POST', bearer: TEAM, headers: { 'Mcp-Session-Id': sid }, body: { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } } })).json.result;
  const code = JSON.parse((await tool('start_run', { engine: 'uefn', game_name: 'Prompt Game', model: 'claude-sonnet-5-5' })).content[0].text).build_code;
  for (const [kind, summary] of [['start', 'asked for a coin game'], ['correction', 'said the coins fall through the floor'], ['first_working', null], ['new_instruction', 'asked for a timer']]) await tool('log_human_input', { build_code: code, kind, summary });
  const bad = await tool('log_human_input', { build_code: code, kind: 'nonsense' });
  assert.ok(bad.isError || /kind must be/.test(JSON.stringify(bad)));
  const lg = await s.login(PIN); const cookie = String(lg.headers.get('set-cookie') || '').split(';')[0];
  const o = await s.call('/api/dash/overview', { cookie });
  const row = o.json.runs.find((r) => r.code === code);
  assert.equal(row.prompts, 3); assert.equal(row.corrections, 1); assert.equal(row.prompts_to_working, 2); assert.equal(row.human_basis, 'agent-reported');
  const d = await s.call('/api/dash/run/' + code, { cookie });
  assert.equal(d.json.human_inputs.length, 4);
  await s.close();
});

test('the owner can set the model on runs: override beside the reported value, bulk, reset, game default; PIN only', async () => {
  const s = await start({ seed: true });
  const lg = await s.login(PIN); const cookie = String(lg.headers.get('set-cookie') || '').split(';')[0];
  const o = await s.call('/api/dash/overview?tests=1', { cookie });
  const unknown = o.json.runs.filter((r) => r.model_label === 'unknown model');
  const run = o.json.runs.find((r) => r.model_label !== 'unknown model');
  const post = (path, body, opts = {}) => s.call(path, { method: 'POST', body, ...opts });
  assert.equal((await post('/api/dash/model', { codes: [run.code], model: 'deepseek-v4.1-flash' })).status, 401);
  assert.equal((await post('/api/dash/model', { codes: [run.code], model: 'deepseek-v4.1-flash' }, { bearer: TEAM })).status, 401, 'a team code cannot edit');
  assert.equal((await post('/api/dash/model', { codes: [run.code], model: 'deepseek-v4.1-flash' }, { cookie })).json.changed, 1);
  let r = (await s.call('/api/dash/overview?tests=1', { cookie })).json.runs.find((x) => x.code === run.code);
  assert.equal(r.model_source, 'override'); assert.equal(r.model_label, 'DeepSeek V4.1 Flash'); assert.ok(r.model_reported, 'the reported value is kept');
  const stored = await s.store.get('builds', run.code);
  assert.equal(stored.model_override, 'deepseek-v4.1-flash'); assert.equal(stored.model_override_by, 'dashboard'); assert.ok(stored.model_override_at);
  assert.notEqual(stored.model, 'deepseek-v4.1-flash', 'the reported model is not overwritten');
  await post('/api/dash/model', { codes: [run.code], model: null }, { cookie });
  r = (await s.call('/api/dash/overview?tests=1', { cookie })).json.runs.find((x) => x.code === run.code);
  assert.equal(r.model_source, 'reported');
  if (unknown.length) {
    await post('/api/dash/model', { codes: unknown.map((x) => x.code), model: 'claude-sonnet-5-5' }, { cookie });
    const after = (await s.call('/api/dash/overview?tests=1', { cookie })).json;
    assert.equal(after.unknown_models, 0);
    assert.ok(after.runs.filter((x) => unknown.some((u) => u.code === x.code)).every((x) => x.model_label === 'Claude Sonnet 5.5'));
  }
  const game = o.json.games[0];
  assert.equal((await post('/api/dash/game-model', { game_id: game.id, model: 'claude-opus-5-5' }, { cookie })).json.default_model, 'claude-opus-5.5', 'stored under the one canonical id');
  assert.equal((await post('/api/dash/model', { codes: [], model: 'x' }, { cookie })).status, 400);
  await s.close();
});

test('one game is one row: matching by person and normalised name, merge, undo, and a leftover-safe auto merge', async () => {
  const { normName, createGameMerger } = await import('../src/game-merge.mjs');
  assert.equal(normName('CrownAndCompass'), normName('Crown and Compass'));
  assert.equal(normName('crown-and-compass'), normName('Sam - Crown and Compass!'));
  assert.notEqual(normName('Crown Compass'), normName('Crown and Compass'));
  const s = await start();
  const call = async (key, name, args) => {
    const init = await s.call('/mcp', { method: 'POST', bearer: key, body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'claude-code' } } } });
    const sid = init.headers.get('mcp-session-id');
    const r = (await s.call('/mcp', { method: 'POST', bearer: key, headers: { 'Mcp-Session-Id': sid }, body: { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } } })).json.result;
    return JSON.parse(r.content[0].text);
  };
  const mint = async (name) => (await s.call(`/kit/mcp.json?name=${name}&group=test`)).json.mcpServers['forge-build-reporter'].headers.Authorization.slice(7);
  const sam = await mint('Sam'), ed = await mint('Ed');
  const a = await call(sam, 'start_run', { engine: 'uefn', game_name: 'CrownAndCompass', what_building: 'first line', model: 'm1' });
  const b = await call(sam, 'start_run', { engine: 'uefn', game_name: 'Crown and Compass', what_building: 'second line', model: 'm1' });
  const c = await call(sam, 'start_run', { engine: 'uefn', game_name: 'crown-and-compass', model: 'm1' });
  assert.equal(b.game_id, a.game_id); assert.equal(c.game_id, a.game_id);
  const other = await call(ed, 'start_run', { engine: 'uefn', game_name: 'Crown and Compass', model: 'm1' });
  assert.notEqual(other.game_id, a.game_id, "another person's game of the same name stays apart");
  const byId = await call(sam, 'start_run', { engine: 'uefn', game_id: a.game_id, game_name: 'Whatever', model: 'm1' });
  assert.equal(byId.game_id, a.game_id, 'an explicit id wins');
  assert.equal((await s.store.get('games', a.game_id)).name, 'CrownAndCompass', 'the first spelling is kept');
  // existing duplicates (made the old way) are merged, once, with a log
  const g1 = await s.store.insert('games', { game_id: 'G-OLD11111', name: 'Sam - Old Game', created_at: '2026-12-01T00:00:00Z', description: 'one' });
  const g2 = await s.store.insert('games', { game_id: 'G-OLD22222', name: 'OldGame', created_at: '2026-12-02T00:00:00Z', description: 'two' });
  const gz = await s.store.insert('games', { game_id: 'G-ZZ111111', name: 'ZZ TEST x', created_at: '2026-12-01T00:00:00Z' });
  const gz2 = await s.store.insert('games', { game_id: 'G-ZZ222222', name: 'ZZ TEST x', created_at: '2026-12-02T00:00:00Z' });
  for (const [code, gid, rep] of [['FB-OLD1AAAA', 'G-OLD11111', null], ['FB-OLD2BBBB', 'G-OLD22222', 'Sam'], ['FB-ZZ1AAAAA', 'G-ZZ111111', 'Sam'], ['FB-ZZ2BBBBB', 'G-ZZ222222', 'Sam']]) await s.store.insert('builds', { build_code: code, game_id: gid, revision_no: 0, engine: 'uefn', started_at: '2026-12-03T00:00:00Z', status: 'finished', reporter: rep });
  const merger = createGameMerger(s.store);
  const done = await merger.autoMerge();
  assert.equal(done.length, 1); assert.equal(done[0].from, 'G-OLD22222'); assert.equal(done[0].into, 'G-OLD11111');
  assert.equal((await s.store.get('builds', 'FB-OLD2BBBB')).game_id, 'G-OLD11111');
  assert.equal((await s.store.get('builds', 'FB-OLD2BBBB')).what_building, 'two', "the dropped game's description stays on its run");
  assert.equal((await s.store.get('games', 'G-ZZ222222')).merged_into, null, 'ZZ TEST rows are left as they are');
  assert.equal((await merger.autoMerge()).length, 0, 'running again does nothing');
  await merger.undo(done[0].merge);
  assert.equal((await s.store.get('builds', 'FB-OLD2BBBB')).game_id, 'G-OLD22222');
  assert.equal((await merger.autoMerge()).length, 0, 'an undone merge is not redone');
  // the manual route: PIN only, and the dashboard shows one game
  const lg = await s.login(PIN); const cookie = String(lg.headers.get('set-cookie') || '').split(';')[0];
  assert.equal((await s.call('/api/dash/game-merge', { method: 'POST', body: { from: 'G-OLD22222', into: 'G-OLD11111' } })).status, 401);
  const m = await s.call('/api/dash/game-merge', { method: 'POST', body: { from: 'G-OLD22222', into: 'G-OLD11111' }, cookie });
  assert.equal(m.json.moved, 1);
  const o = await s.call('/api/dash/overview', { cookie });
  assert.equal(o.json.games.filter((g) => /old ?game/i.test(g.name)).length, 1);
  assert.equal((await s.call('/api/dash/game/G-OLD11111', { cookie })).json.merges.filter((x) => !x.undone).length, 1);
  await s.close();
});

test('the model list: sources, aliases and the picker data', async () => {
  const { modelList, findModel } = await import('../src/models.mjs');
  const list = modelList();
  assert.ok(list.length > 50);
  for (const v of ['genmedia', 'openrouter', 'direct']) assert.ok(list.some((m) => m.via.includes(v)), v);
  assert.ok(!JSON.stringify(list).includes('epic' + 'games'), 'no internal address in the list');
  assert.equal(new Set(list.map((m) => m.id)).size, list.length, 'one entry per model');
  for (const m of list) for (const a of [m.id, ...m.aliases]) assert.equal(findModel(a).id, m.id, a + ' maps back to its model');
  for (const id of ['claude-sonnet-5.5', 'claude-opus-5.5', 'claude-haiku-5.5', 'claude-fable-5.2', 'deepseek-v4.1-flash']) assert.ok(findModel(id), id);
  const s = await start({ seed: true });
  const lg = await s.login(PIN); const cookie = String(lg.headers.get('set-cookie') || '').split(';')[0];
  const o = (await s.call('/api/dash/overview', { cookie })).json;
  assert.ok(o.model_options.models.length === list.length && Array.isArray(o.model_options.recent) && o.model_options.checked);
  await s.close();
});

test('group: the owner can override it per run, per game and as a default; unreported runs default to control; PIN only', async () => {
  const s = await start({ seed: true });
  const lg = await s.login(PIN); const cookie = String(lg.headers.get('set-cookie') || '').split(';')[0];
  const post = (path, body, opts = {}) => s.call(path, { method: 'POST', body, ...opts });
  let o = (await s.call('/api/dash/overview?tests=1', { cookie })).json;
  assert.equal(o.default_group, 'control');
  const unrep = o.runs.filter((r) => !r.cohort_reported);
  assert.ok(unrep.length, 'sample has runs that reported no group');
  assert.ok(unrep.every((r) => r.cohort === 'control' && r.cohort_source === 'default'));
  assert.equal(o.default_group_runs, o.runs.filter((r) => r.cohort_source === 'default').length);
  const run = unrep[0];
  assert.equal((await post('/api/dash/group', { codes: [run.code], group: 'test' })).status, 401);
  assert.equal((await post('/api/dash/group', { codes: [run.code], group: 'test' }, { bearer: TEAM })).status, 401, 'a team code cannot edit');
  assert.equal((await post('/api/dash/group', { codes: [run.code], group: 'maybe' }, { cookie })).status, 400);
  assert.equal((await post('/api/dash/group', { codes: [run.code], group: 'test' }, { cookie })).json.changed, 1);
  let row = (await s.call('/api/dash/overview?tests=1', { cookie })).json.runs.find((r) => r.code === run.code);
  assert.equal(row.cohort, 'test'); assert.equal(row.cohort_source, 'override'); assert.equal(row.cohort_reported, null);
  assert.ok((await s.call('/api/dash/overview?cohort=test&tests=1', { cookie })).json.runs.some((r) => r.code === run.code), 'the Group filter uses the effective group');
  await post('/api/dash/group', { codes: [run.code], group: null }, { cookie });
  row = (await s.call('/api/dash/overview?tests=1', { cookie })).json.runs.find((r) => r.code === run.code);
  assert.equal(row.cohort_source, 'default');
  /* the dashboard-wide default, and a game default that beats it */
  assert.equal((await post('/api/dash/default-group', { group: 'test' }, { cookie })).json.default_group, 'test');
  o = (await s.call('/api/dash/overview?tests=1', { cookie })).json;
  assert.equal(o.default_group, 'test'); assert.ok(o.runs.filter((r) => r.cohort_source === 'default').every((r) => r.cohort === 'test'));
  assert.equal((await post('/api/dash/game-group', { game_id: run.game_id, group: 'control' }, { cookie })).json.default_group, 'control');
  row = (await s.call('/api/dash/overview?tests=1', { cookie })).json.runs.find((r) => r.code === run.code);
  assert.equal(row.cohort, 'control'); assert.equal(row.cohort_source, 'game default');
  /* a reported group is never overridden by a default */
  const rep = o.runs.find((r) => r.cohort_reported);
  if (rep) assert.equal(rep.cohort, rep.cohort_reported);
  await s.close();
});

test('spend from minutes counts active minutes only and flags overlaps', async () => {
  const { activeMinutes } = await import('../src/dashboard.mjs');
  const t0 = Date.parse('2026-12-18T10:00:00Z'), m = (x) => t0 + x * 60000;
  assert.equal(activeMinutes([m(0), m(5), m(9), m(40), m(45)]), 14, 'the 31 minute gap is idle');
  assert.equal(activeMinutes([m(0)]), 0);
  const { spendOf } = await import('../src/prices.mjs');
  const full = spendOf({ model: 'claude-opus-5-5', tokens: null, minutes: 60 }), idle = spendOf({ model: 'claude-opus-5-5', tokens: null, minutes: 20, elapsed: 60 });
  assert.ok(idle.usd < full.usd / 2); assert.match(idle.note, /active minutes.*40 min of long quiet gaps left out/);
});

/* ---------- the Benchmark group (ForgeBench) ---------- */
const BENCH_FILE = { runs: [
  { run: 'Demo_R01', game: 'Demo Bugs', computer: 'laptop-1', started_at: '2026-12-17T14:23:04+00:00', ended_at: '2026-12-17T14:42:02+00:00', build_minutes: 16.7, model: ['anthropic.claude-sonnet-5-6', 'claude-sonnet-5-6'], engine: 'unreal', engine_version: '5.8.4', cost_usd: 3.7833, tokens_in: 140, tokens_out: 119124, tokens_cache_read: 13641993, tokens_cache_write: 306907, result: 'done', checks_passed: 11, checks_failed: 0, checks_unclear: 0, failed_checks: [], note: '' },
  { run: 'Demo_R02', game: 'Demo Bugs', computer: 'laptop-1', started_at: '2026-12-17T15:00:00+00:00', ended_at: '2026-12-17T15:10:00+00:00', build_minutes: 8, model: 'claude-haiku-5-5', cost_usd: 0.6, result: 'done', checks_passed: 7, checks_failed: 1, checks_unclear: 2, failed_checks: ['R starts a new game'], note: 'Rehearsal' }
] };

test('benchmark: a key carries the group; its runs show by default, are timed and filtered, and stay out of control against test', async () => {
  const s = await start();
  const tool = async (key, name, args) => JSON.parse((await s.call('/mcp', { method: 'POST', bearer: key, body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } } })).json.result.content[0].text);
  const key = (await s.call('/kit/mcp.json?name=laptop-1&group=benchmark')).json.mcpServers['forge-build-reporter'].headers.Authorization.slice(7);
  /* exactly what ForgeBench sends today, name and harness included */
  const old = await tool(key, 'start_run', { game_name: 'Centipede smoke test (ForgeBench, laptop-1)', harness: 'ForgeBench smoke test', engine: 'unreal', reporter: 'someone else' });
  const named = await tool(key, 'start_run', { game_name: 'Centipede', harness: 'ForgeBench', engine: 'unreal' });
  const again = await tool(key, 'start_run', { game_name: 'Centipede', harness: 'ForgeBench', engine: 'unreal' });
  assert.equal(again.game_id, named.game_id, 'with a plain name, runs of one game share a row');
  await tool(key, 'finish_run', { build_code: named.build_code, outcome: 'shipped', cost_usd: 3.78 });
  await mcp(s, 'start_run', { game_name: 'Sam - Real', engine: 'uefn', cohort: 'test' });
  await mcp(s, 'start_run', { game_name: 'Sam - Plain', engine: 'uefn' });
  await mcp(s, 'start_run', { game_name: 'ZZ TEST bench', engine: 'unreal', cohort: 'benchmark' });
  const o = (await s.call('/api/dash/overview', { bearer: TEAM })).json;
  const row = (c) => o.runs.find((r) => r.code === c);
  for (const c of [old, named, again]) { assert.equal(row(c.build_code).cohort, 'benchmark'); assert.equal(row(c.build_code).cohort_source, 'reported'); assert.equal(row(c.build_code).person, 'laptop-1'); assert.equal(row(c.build_code).test, false); }
  assert.equal(row(named.build_code).spend.usd, 3.78); assert.equal(row(named.build_code).spend.basis, 'reported');
  assert.equal(o.tests_count, 1, 'a zz test row is still hidden');
  assert.deepEqual(Object.keys(o.compare).sort(), ['control', 'test']);
  assert.equal(o.compare.control.runs, 1); assert.equal(o.compare.test.runs, 1);
  assert.equal(o.kpis.people, 1, 'a benchmark computer is not a person');
  assert.ok(o.game_rows.some((g) => g.game === 'Centipede' && g.cohorts.includes('benchmark')));
  const only = (await s.call('/api/dash/overview?cohort=benchmark', { bearer: TEAM })).json;
  assert.equal(only.runs.length, 3); assert.equal(only.compare, null);
  /* it can be set by hand, but not as the default for every run that says nothing */
  const cookie = s.cookieOf(await s.login(PIN));
  assert.equal((await s.call('/api/dash/group', { method: 'POST', cookie, body: { codes: [named.build_code], group: 'benchmark' } })).status, 200);
  assert.equal((await s.call('/api/dash/default-group', { method: 'POST', cookie, body: { group: 'benchmark' } })).status, 400);
  await s.close();
});

test('earlier runs: PIN only, shown before saving, real times and cost kept, and the same file twice adds nothing', async () => {
  const s = await start();
  const send = (body, o) => s.call('/api/dash/earlier-runs', { method: 'POST', body, ...o });
  const key = (await s.call('/kit/mcp.json?name=laptop-1&group=benchmark')).json.mcpServers['forge-build-reporter'].headers.Authorization.slice(7);
  for (const bearer of [undefined, TEAM, key]) assert.equal((await send({ ...BENCH_FILE, confirm: true }, { bearer })).status, 401);
  const cookie = s.cookieOf(await s.login(PIN));
  const seen = (await send(BENCH_FILE, { cookie })).json;
  assert.equal(seen.to_add, 2); assert.equal(seen.saved, false);
  assert.equal((await s.store.list('builds')).length, 0, 'looking writes nothing');
  assert.equal((await send({ ...BENCH_FILE, confirm: true }, { cookie })).json.added, 2);
  const twice = (await send({ ...BENCH_FILE, confirm: true }, { cookie })).json;
  assert.equal(twice.added, 0); assert.equal(twice.already_there, 2);
  assert.equal((await s.store.list('builds')).length, 2); assert.equal((await s.store.list('games')).length, 1); assert.equal((await s.store.list('stages')).length, 4);
  const o = (await s.call('/api/dash/overview', { cookie })).json;
  const r = o.runs.find((x) => x.started_at === '2026-12-17T14:23:04.000Z'), r2 = o.runs.find((x) => x !== r);
  assert.equal(r.ended_at, '2026-12-17T14:42:02.000Z'); assert.equal(r.cohort, 'benchmark'); assert.equal(r.added_later, true);
  assert.equal(r.model_label, 'Claude Sonnet 5.6'); assert.equal(r.spend.usd, 3.78); assert.equal(r.spend.basis, 'reported');
  assert.equal(r.working, 18.967, 'the whole run is work, not an idle gap'); assert.equal(r.working_rough, false);
  assert.equal(r.outcome, 'shipped'); assert.equal(r2.outcome, 'partial'); assert.equal(r2.revision, 1);
  assert.equal(o.compare, null); assert.ok(Math.abs(o.activity.time.total.reduce((n, x) => n + x, 0) - 28.967) < 0.01);
  const one = (await s.call('/api/dash/run/' + r2.code, { cookie })).json;
  assert.equal(one.reviews[0].gate, '7/10'); assert.match(one.reviews[0].note, /R starts a new game/);
  await s.close();
});

test('earlier runs: a Control run counts in control against test, and checks that do not apply never make it partial', async () => {
  const s = await start(), cookie = s.cookieOf(await s.login(PIN));
  const live = await mcp(s, 'start_run', { game_name: 'Sam - Live', engine: 'uefn', cohort: 'control' });
  await mcp(s, 'report_problem', { build_code: live.build_code, stage: 'building', error: 'a real problem', minutes: 4 });
  const run = { ...BENCH_FILE.runs[0], run: 'Own_R01', game: 'Own Game', group: 'Control', checks_passed: 2, checks_failed: 0, checks_unclear: 1, checks_not_applicable: 9, note: 'Control run, no Forge' };
  const none = { ...run, run: 'Own_R02', started_at: '2026-12-17T15:00:00Z', ended_at: '2026-12-17T15:10:00Z', build_minutes: 8, checks_passed: 0, checks_unclear: 0 };
  const send = async (confirm, runs = [run, none, BENCH_FILE.runs[1]]) => (await s.call('/api/dash/earlier-runs', { method: 'POST', cookie, body: { runs, confirm } })).json;
  const seen = await send(false), own = seen.runs.find((r) => r.run === 'Own_R01');
  assert.deepEqual(seen.runs.map((r) => r.group).sort(), ['benchmark', 'control', 'control'], 'the group is shown before saving, Benchmark when the file says nothing');
  assert.equal(own.note, 'Control run, no Forge'); assert.deepEqual(own.checks, { passed: 2, failed: 0, unclear: 1, not_applicable: 9, total: 3 });
  assert.equal((await send(true)).added, 3); assert.equal((await send(true)).added, 0);
  assert.equal((await send(false, [{ ...run, group: 'benchmark' }])).runs[0].group, 'control', 'a run already here shows the group it has');
  const o = (await s.call('/api/dash/overview', { cookie })).json, rows = o.runs.filter((r) => r.game === 'Own Game');
  assert.equal(rows.length, 2); for (const r of rows) { assert.equal(r.cohort, 'control'); assert.equal(r.outcome, 'shipped'); assert.equal(r.added_later, true); assert.match(r.what_building, /control build of Own Game on laptop-1\. Control run, no Forge/); }
  assert.equal(o.compare.control.runs, 3); assert.equal(o.compare.control.avg_problems, 1, 'no problem log is not the same as no problems'); assert.equal(o.compare.control.avg_minutes_lost, 4);
  assert.equal(o.kpis.people, 1, 'the computer is not a person');
  const one = (await s.call('/api/dash/run/' + own.code, { cookie })).json;
  assert.equal(one.reviews[0].gate, '2/3'); assert.match(one.reviews[0].note, /1 unclear\. 9 not applicable\. Control run, no Forge/); assert.equal(one.versions.checks.not_applicable, 9);
  await s.close();
});

/* small stand-ins that pass the "is it really a picture" check; each number gives a different one */
const pngOf = (n, size = 200) => { const b = Buffer.alloc(size, n); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b); return b; };
const aboutOf = (b, more = {}) => ({ mime: 'image/png', bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex'), ...more });

test('earlier runs with pictures: the missing ones are named, a run already here gets only those, and nothing doubles', async () => {
  const s = await start(), cookie = s.cookieOf(await s.login(PIN));
  const [one, two, three] = [pngOf(1), pngOf(2), pngOf(3)], base = BENCH_FILE.runs[0];
  const ask = async (run, confirm = false) => s.call('/api/dash/earlier-runs', { method: 'POST', cookie, body: { runs: [run], confirm } });
  const send = (target, b, more = {}) => s.call('/api/dash/screenshots', { method: 'POST', cookie, body: { kind: 'run', target, mime: 'image/png', data: b.toString('base64'), once: true, ...more } });
  const list = async (target) => (await s.call('/api/dash/screenshots?kind=run&target=' + target, { cookie })).json.screenshots;
  const run = { ...base, pictures: [aboutOf(one), aboutOf(two), aboutOf(one)] };
  assert.deepEqual((await ask(run)).json.runs[0].pictures, { total: 3, missing: [0, 1], no_room: 0 }, 'the same picture twice counts once');
  const code = (await ask(run, true)).json.runs[0].code;
  assert.equal((await send(code, one, { caption: 'Start', taken_at: '2026-12-17T14:30:00Z' })).status, 200);
  assert.deepEqual((await ask(run)).json.runs[0].pictures.missing, [1], 'a picture that did not arrive can be sent again');
  await send(code, two); const again = await send(code, two); assert.equal(again.status, 200); assert.equal(again.json.already_there, true);
  const now = await list(code); assert.equal(now.length, 2); assert.equal(now.find((x) => x.caption === 'Start').created_at, '2026-12-17T14:30:00.000Z');
  assert.deepEqual((await ask(run, true)).json.runs[0].pictures.missing, []);
  /* a live run, matched by its build code although the times differ */
  await s.store.insert('games', { game_id: 'G-LIVE', name: 'Demo Mines' });
  await s.store.insert('builds', { build_code: 'FB-LIVE1234', game_id: 'G-LIVE', started_at: '2026-12-17T18:00:00.000Z', status: 'finished', cohort: 'benchmark', versions: { run: 'Mines_R01' } });
  const live = { ...base, run: 'Mines_R01', game: 'Demo Mines', build_code: 'FB-LIVE1234', pictures: [aboutOf(three)] }, before = await s.store.get('builds', 'FB-LIVE1234');
  const seen = (await ask(live, true)).json; assert.equal(seen.added, 0); assert.equal(seen.runs[0].code, 'FB-LIVE1234'); assert.deepEqual(seen.runs[0].pictures.missing, [0]);
  assert.equal((await send('FB-LIVE1234', three)).status, 200); assert.deepEqual((await ask(live)).json.runs[0].pictures.missing, []);
  assert.equal((await s.store.list('builds')).length, 2); assert.deepEqual(await s.store.get('builds', 'FB-LIVE1234'), before, 'the live run itself is untouched');
  /* a wrong build code or picture stops the file before anything is saved */
  for (const [patch, why] of [[{ build_code: 'FB-NOPE1234' }, /not on this dashboard/], [{ run: 'Other_R01' }, /different run/], [{ pictures: 'x' }, /must be a list/], [{ pictures: [aboutOf(one, { mime: 'image/gif' })] }, /picture 1: only JPEG/], [{ pictures: [aboutOf(one, { bytes: 900 * 1024 })] }, /too big/], [{ pictures: [aboutOf(one, { sha256: '' })] }, /can't be read/], [{ pictures: [aboutOf(one, { taken_at: '2026-12-17 14:30' })] }, /time zone/], [{ pictures: Array.from({ length: 21 }, (_, i) => aboutOf(pngOf(i))) }, /limit is 20/]]) {
    const r = await ask({ ...live, ...patch }, true); assert.equal(r.status, 400); assert.match(r.json.error, why);
  }
  /* room for only some of them */
  for (let i = 0; i < 18; i++) await send('FB-LIVE1234', pngOf(100 + i));
  assert.deepEqual((await ask({ ...live, pictures: [aboutOf(pngOf(50)), aboutOf(pngOf(51)), aboutOf(pngOf(52))] })).json.runs[0].pictures, { total: 3, missing: [0], no_room: 2 });
  /* a picture whose data could not be stored leaves nothing behind */
  const real = s.store.insert; s.store.insert = async (t, r) => { if (t === 'screenshot_blobs') throw new Error('disk'); return real(t, r); };
  assert.equal((await send(code, three)).status, 500); s.store.insert = real; assert.equal((await list(code)).length, 2);
  await s.close();
});

test('a reporting key adds pictures only to runs it reported, reads nothing, and is limited', async () => {
  const s = await start(), cookie = s.cookieOf(await s.login(PIN));
  const keyFor = async (name) => (await s.call(`/kit/mcp.json?name=${name}&group=benchmark`)).json.mcpServers['forge-build-reporter'].headers.Authorization.slice(7);
  const begin = async (bearer, args = {}) => JSON.parse((await s.call('/mcp', { method: 'POST', bearer, body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'start_run', arguments: { engine: 'unreal', game_name: 'Demo', ...args } } } })).json.result.content[0].text).build_code;
  const send = (bearer, build_code, b = pngOf(1), more = {}, opts = {}) => s.call('/api/run-pictures', { method: 'POST', bearer, body: { build_code, mime: 'image/png', data: b.toString('base64'), ...more }, ...opts });
  const mine = await keyFor('laptop-1'); await new Promise((r) => setTimeout(r, 1100)); const twin = await keyFor('laptop-1'), other = await keyFor('laptop-2');
  assert.notEqual(mine, twin); const code = await begin(mine);
  const ok = await send(mine, code, pngOf(1), { caption: 'Start', taken_at: '2026-12-18T09:00:00Z' });
  assert.equal(ok.status, 200); assert.deepEqual(ok.json, { saved: true }, 'nothing is read back');
  assert.deepEqual((await send(mine, code)).json, { saved: true }); assert.equal((await s.store.list('screenshots')).length, 1, 'sent twice, kept once');
  /* another computer's key, and even a second key with the same name, are refused with the same words as a run that is not there */
  const none = await send(mine, 'FB-NOPE1234'); assert.equal(none.status, 404);
  for (const k of [other, twin]) { const r = await send(k, code, pngOf(2)); assert.equal(r.status, 404); assert.equal(r.text, none.text); }
  /* a run started without a key belongs to no key, even if the caller claims otherwise */
  const print = (await s.store.get('builds', code)).versions.reported_with; assert.ok(print && !mine.includes(print));
  const teamRun = await begin(TEAM, { versions: { reported_with: print } }), claimed = await begin(other, { versions: { reported_with: print } });
  for (const c of [teamRun, claimed]) assert.equal((await send(mine, c, pngOf(2))).status, 404);
  assert.equal((await send(undefined, code)).status, 401); assert.equal((await send(mine.slice(0, -1) + (mine.endsWith('A') ? 'B' : 'A'), code)).status, 401); assert.equal((await send(TEAM, code)).status, 403);
  assert.equal((await send(undefined, code, pngOf(2), {}, { cookie })).status, 401, 'the PIN sign-in has its own route');
  /* write only */
  const id = (await s.store.list('screenshots'))[0].id;
  assert.equal((await s.call('/api/run-pictures', { bearer: mine })).status, 405);
  assert.equal((await s.call('/api/dash/screenshots?kind=run&target=' + code, { bearer: mine })).status, 401);
  assert.equal((await s.call('/api/dash/screenshot/' + id, { bearer: mine })).status, 401);
  assert.equal((await s.call('/api/dash/screenshots/' + id, { method: 'DELETE', bearer: mine })).status, 401);
  assert.equal((await s.call('/api/dash/screenshots', { method: 'POST', bearer: mine, body: { kind: 'run', target: code, mime: 'image/png', data: pngOf(9).toString('base64') } })).status, 401);
  const view = (await s.call('/api/dash/run/' + code, { cookie })).json; assert.equal(view.versions.reported_with, undefined);
  /* limits: type, size, twenty a run, sixty an hour */
  assert.equal((await send(mine, code, Buffer.alloc(300, 7))).status, 400); assert.equal((await send(mine, code, pngOf(3, 800 * 1024))).status, 413); assert.equal((await send(mine, code, pngOf(3, 1200 * 1024))).status, 413);
  for (let i = 0; i < 19; i++) assert.equal((await send(mine, code, pngOf(20 + i))).status, 200);
  assert.equal((await send(mine, code, pngOf(99))).status, 409);
  let last; for (let i = 0; i < 40; i++) last = await send(mine, code); assert.equal(last.status, 429);
  assert.equal((await s.store.list('screenshots')).length, 20); assert.equal((await send(other, claimed)).status, 200, 'one busy key does not stop another');
  await s.close();
});

test('earlier runs: one bad entry stops the whole file; a live run is never added again; a save cut short is completed', async () => {
  const s = await start();
  const cookie = s.cookieOf(await s.login(PIN));
  const send = (runs) => s.call('/api/dash/earlier-runs', { method: 'POST', cookie, body: { runs, confirm: true } });
  const [a, b] = BENCH_FILE.runs;
  for (const [patch, why] of [[{ ended_at: a.started_at }, /ends before/], [{ started_at: '2026-12-17 14:23:04' }, /time zone/], [{ ended_at: '2026-12-19T00:00:00Z' }, /future/], [{ group: 'test' }, /benchmark or control/], [{ checks_na: 3 }, /checks_not_applicable/], [{ cost_usd: -1 }, /cost_usd/], [{ run: '' }, /no run id/], [{ computer: '' }, /computer/]]) {
    const r = await send([b, { ...a, ...patch }]); assert.equal(r.status, 400); assert.match(r.json.error, why);
  }
  assert.equal((await send([])).status, 400); assert.equal((await send([a, a])).status, 400);
  assert.equal((await s.store.list('builds')).length, 0, 'nothing from a refused file is kept');
  await s.store.insert('games', { game_id: 'G-LIVE', name: 'Demo Bugs' });
  await s.store.insert('builds', { build_code: 'FB-LIVE1234', game_id: 'G-LIVE', started_at: '2026-12-17T14:23:06.000Z', status: 'finished', versions: { run: a.run } });
  assert.equal((await send([a])).json.added, 0);
  assert.equal((await send([b])).json.added, 1);
  const m = (await s.store.list('problems'))[0]; await s.store.remove('problems', m.id);
  await send([b]); assert.equal((await s.store.list('problems')).length, 1);
  await s.close();
});

test('a ForgeBench key: made only by the signed-in dashboard; each run names its group, computer and true times; nothing doubles; still report-only', async () => {
  const s = await start(), cookie = s.cookieOf(await s.login(PIN)), pub = async (group) => (await s.call(`/kit/mcp.json?name=laptop-1&group=${group}`)).json.mcpServers['forge-build-reporter'].headers.Authorization.slice(7);
  const make = (o) => s.call('/api/dash/report-key', { method: 'POST', body: { name: 'ForgeBench' }, ...o }), check = (bearer) => s.call('/api/report-check', { bearer });
  const plain = await pub('benchmark'), odd = await pub('control&bench=true&m=1');
  for (const o of [{}, { bearer: TEAM }, { bearer: plain }]) assert.equal((await make(o)).status, 401);
  const key = (await make({ cookie })).json.mcpServers['forge-build-reporter'].headers.Authorization.slice(7);
  /* the free check */
  const c = (await check(key)).json; assert.equal(c.ok, true); assert.deepEqual(c.groups, ['control', 'control-assets', 'test', 'benchmark', 'ai-choice']); assert.ok(c.features.includes('at'));
  for (const k of [plain, odd]) assert.deepEqual((await check(k)).json.features, [], 'an open key never gets these');
  assert.equal((await check()).status, 401); assert.equal((await check(key.slice(0, -1) + (key.endsWith('A') ? 'B' : 'A'))).status, 401); assert.equal((await s.store.list('builds')).length, 0);
  const tool = async (bearer, name, args) => { const r = (await s.call('/mcp', { method: 'POST', bearer, body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } } })).json.result; return r.isError ? { error: r.content[0].text } : JSON.parse(r.content[0].text); };
  const first = { run_id: 'laptop-1/Demo_R01', cohort: 'control', game_name: 'Demo', reporter: 'laptop-1', engine: 'unreal', model: 'claude-sonnet-5-6', what_building: 'A demo', at: '2026-12-18T07:01:00+00:00', versions: { run: 'Demo_R01', unattended: 'x' } };
  for (const [patch, why] of [[{ cohort: undefined }, /cohort is required/], [{ cohort: 'doom' }, /cohort is required/], [{ run_id: '' }, /run_id/], [{ at: '2026-12-18 07:00:00' }, /time zone/], [{ at: '2026-12-19T00:00:00Z' }, /future/], [{ at: '2026-01-01T00:00:00Z' }, /90 days/]]) assert.match((await tool(key, 'start_run', { ...first, ...patch })).error, why);
  assert.equal((await s.store.list('builds')).length + (await s.store.list('games')).length, 0, 'a refused start leaves nothing');
  const code = (await tool(key, 'start_run', first)).build_code; assert.equal((await tool(key, 'start_run', first)).build_code, code); assert.equal((await s.store.list('builds')).length, 1);
  const stage = (stage, status, at, note) => tool(key, 'log_stage', { build_code: code, stage, status, at, note, kind: stage === 'checking' ? 'testing' : 'building' });
  for (let i = 0; i < 2; i++) await stage('building', 'start', '2026-12-18T07:01:00Z');
  await stage('building', 'start', undefined, '12 minutes so far'); let st = await s.store.list('stages'); assert.equal(st.length, 1); assert.equal(st[0].note, '12 minutes so far');
  let row = (await s.call('/api/dash/overview', { cookie })).json.runs[0]; assert.equal(row.status, 'running'); assert.equal(row.cohort, 'control'); assert.equal(row.person, 'laptop-1');
  const end = async () => { await stage('building', 'done', '2026-12-18T07:36:00Z'); await stage('checking', 'start', '2026-12-18T07:36:00Z'); await stage('checking', 'done', '2026-12-18T07:39:00Z');
    await tool(key, 'record_review', { build_code: code, event_id: 'r', kind: 'gate', gate_passed: 5, gate_total: 6, gate_skipped: 1, gate_not_applicable: 4, note: 'Not fully checked', at: '2026-12-18T07:39:00Z' });
    return tool(key, 'finish_run', { build_code: code, outcome: 'partial', started_at: '2026-12-18T07:00:00Z', at: '2026-12-18T07:39:00Z', cost_usd: 8.78, tokens_out: 5 }); };
  await end(); assert.ok(!(await end()).error, 'all of it sent twice'); await new Promise((r) => setTimeout(r, 5100));
  st = await s.store.list('stages'); assert.equal(st.length, 2); assert.equal((await s.store.list('reviews')).length, 1); assert.equal((await s.store.list('problems')).length, 1);
  const d = (await s.call('/api/dash/run/' + code, { cookie })).json; row = d.run;
  assert.equal(row.started_at, '2026-12-18T07:00:00.000Z'); assert.equal(row.minutes, 39); assert.equal(row.working, 39, 'nobody to wait for: the 36 quiet minutes were work'); assert.equal(row.spend.usd, 8.78); assert.equal(row.added_later, false);
  assert.deepEqual(d.stages.map((x) => [x.name, x.minutes]), [['building', 36], ['checking', 3]]); assert.deepEqual(d.versions.checks, { passed: 5, failed: 0, unclear: 1, not_applicable: 4, total: 6 }); assert.equal(d.reviews[0].gate, '5/6'); assert.equal(d.versions.reported_with, undefined);
  assert.ok(d.report_log.filter((x) => x.tool !== 'log_stage').every((x) => x.at < '2026-12-18T07:40'), 'the log shows when it happened');
  /* the same run in a results file is already here */
  const f = await s.call('/api/dash/earlier-runs', { method: 'POST', cookie, body: { runs: [{ run: 'Demo_R01', group: 'control', game: 'Demo', computer: 'laptop-1', started_at: '2026-12-18T07:00:00Z', ended_at: '2026-12-18T07:39:00Z' }], confirm: true } }); assert.equal(f.json.added, 0);
  /* a replacement key can finish the job; an ordinary key can't add its pictures; neither can read */
  await new Promise((r) => setTimeout(r, 1100)); const next = (await make({ cookie })).json.mcpServers['forge-build-reporter'].headers.Authorization.slice(7), pic = (bearer) => s.call('/api/run-pictures', { method: 'POST', bearer, body: { build_code: code, mime: 'image/png', data: pngOf(1).toString('base64') } });
  assert.notEqual(next, key); assert.equal((await pic(next)).status, 200); assert.equal((await pic(plain)).status, 404);
  for (const p of ['/api/dash/overview', '/api/dash/run/' + code, '/api/builds']) assert.equal((await s.call(p, { bearer: key })).status, 401);
  /* everybody else: the group is the key's own, and the times are the server's */
  const o = (await tool(plain, 'start_run', { ...first, run_id: 'x', cohort: 'control' })).build_code, b = await s.store.get('builds', o); assert.equal(b.cohort, 'benchmark'); assert.equal(b.versions.unattended, undefined); assert.ok(b.started_at > '2026-12-18T10:00'); assert.notEqual(o, code);
  const late = (await tool(plain, 'log_stage', { build_code: o, stage: 'building', at: '2026-12-18T07:01:00Z' })); assert.equal(late.status, 'open'); assert.ok((await s.store.list('stages', { build_code: o }))[0].started_at > '2026-12-18T10:00');
  /* it can't touch a run ForgeBench didn't start, or use any other tool */
  const before = JSON.stringify([await s.store.get('builds', o), await s.store.list('stages', { build_code: o })]);
  for (const [n, x] of [['finish_run', { outcome: 'partial' }], ['log_stage', { stage: 'building', status: 'done' }], ['record_review', { event_id: 'r', kind: 'gate', gate_passed: 1, gate_total: 1 }]]) assert.match((await tool(key, n, { build_code: o, ...x })).error, /not started with a ForgeBench key/);
  assert.equal(JSON.stringify([await s.store.get('builds', o), await s.store.list('stages', { build_code: o })]), before);
  for (const n of ['find_asset', 'list_upgrades', 'request_asset', 'report_library_asset', 'suggest_upgrade', 'log_human_input']) assert.match((await tool(key, n, { build_code: code, error: 'x' })).error, /can't use/);
  /* the other order: added from a file first, then reported. The same run comes back and stays as it is; the same name on another computer is another run */
  const file = { run: 'Demo_R02', group: 'control', game: 'Demo', computer: 'laptop-1', started_at: '2026-12-18T08:00:00Z', ended_at: '2026-12-18T08:30:00Z' }; await s.call('/api/dash/earlier-runs', { method: 'POST', cookie, body: { runs: [file], confirm: true } });
  const two = { ...first, run_id: 'laptop-1/Demo_R02', at: '2026-12-18T08:03:00Z', versions: { run: 'Demo_R02', computer: 'laptop-1' } }, n0 = (await s.store.list('builds')).length, got = await tool(key, 'start_run', two);
  assert.equal(got.already_added, true); assert.equal((await s.store.list('builds')).length, n0); assert.match((await tool(key, 'finish_run', { build_code: got.build_code, outcome: 'abandoned' })).error, /not started with/); assert.equal((await pic(key)).status, 200);
  assert.equal((await tool(key, 'start_run', { ...two, run_id: 'laptop-2/Demo_R02', reporter: 'laptop-2', versions: { run: 'Demo_R02', computer: 'laptop-2' } })).already_added, undefined); assert.equal((await s.store.list('builds')).length, n0 + 1);
  await s.close();
});

test('a group label never takes the style of the side panel\'s close button', () => {
  const html = fs.readFileSync(new URL('../public/dashboard.html', import.meta.url), 'utf8'), css = html.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, s, body]) => s.split(',').map((x) => [x.trim(), body]));
  const names = [...html.match(/const grpClass = .*/)[0].matchAll(/[?:] '(\w+)'/g)].map((m) => m[1]); assert.ok(names.includes('x') && names.length >= 5);
  for (const k of ['tag', ...names]) for (const [s, body] of rules) if (new RegExp('\\.' + k + '(?![\\w-])[^ >+~]*$').test(s)) assert.doesNotMatch(body, /position\s*:|float\s*:/, s + ' would move the label');
  assert.doesNotMatch(html.match(/<button[^>]*id="dx"[^>]*>/)[0], /class=/);
  assert.match(rules.find(([s]) => s === '#dx')[1], /position:sticky;.*z-index:\d/);
  assert.match(rules.find(([s]) => s === '#cmpCard')[1], /overflow-x:auto/, 'a wide table would push the panel off a phone screen');
});
