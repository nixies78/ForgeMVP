/**
 * The build feedback loop on the in-memory store (no database needed): the six tools over real MCP JSON-RPC, the team code,
 * the feedback page's API, the builds list, the kit, and that the SQL migration and the code agree on the tables.
 *
 * Run:  node buildloop/tests/buildloop.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.mjs';
import { createMemoryStore } from '../src/memory-store.mjs';
import { TABLES } from '../src/schema.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const CODE = 'test-team-code-123';

async function start({ codes = [CODE], views = [] } = {}) {
  let t = Date.parse('2026-12-11T10:00:00Z');
  const store = createMemoryStore();
  const app = createApp({ store, teamCodes: codes, viewCodes: views, now: () => new Date((t += 60000)) });
  const server = http.createServer((req, res) => app.handle(req, res));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (p, { method = 'GET', body, headers = {}, code = CODE } = {}) => {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(code ? { Authorization: `Bearer ${code}` } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, headers: res.headers, json: text && /json/.test(res.headers.get('content-type') || '') ? JSON.parse(text) : null, text };
  };
  return { base, call, store, close: () => new Promise((r) => server.close(r)) };
}

/** An MCP session the way a client opens it. */
async function mcpSession(s, clientName = 'claude-code') {
  const init = await s.call('/mcp', { method: 'POST', body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: clientName, version: '1' } } } });
  const sid = init.headers.get('mcp-session-id');
  assert.ok(sid);
  await s.call('/mcp', { method: 'POST', headers: { 'Mcp-Session-Id': sid }, body: { jsonrpc: '2.0', method: 'notifications/initialized' } });
  let n = 1;
  const tool = async (name, args) => {
    const r = await s.call('/mcp', { method: 'POST', headers: { 'Mcp-Session-Id': sid }, body: { jsonrpc: '2.0', id: (n += 1), method: 'tools/call', params: { name, arguments: args } } });
    const out = r.json.result;
    return { error: out.isError, data: out.isError ? out.content[0].text : JSON.parse(out.content[0].text) };
  };
  return { sid, tool, init };
}

test('the migrations and the code agree: every table and column in schema.mjs is in a migration', () => {
  const dir = path.join(here, '..', 'migrations');
  const sql = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
  for (const [name, spec] of Object.entries(TABLES)) {
    const block = sql.match(new RegExp(`CREATE TABLE ${name} \\(([\\s\\S]*?)\\n\\);`));
    assert.ok(block, `${name} has a CREATE TABLE`);
    /* A column added later (004_dashboard.sql) is an ALTER TABLE ... ADD COLUMN. */
    for (const col of spec.cols) assert.ok(new RegExp(`^\\s+${col}\\s`, 'm').test(block[1]) || new RegExp(`ALTER TABLE ${name}\\s+ADD COLUMN ${col}\\s`).test(sql), `${name}.${col}`);
  }
  assert.doesNotMatch(sql, /CREATE EXTENSION|gen_random_uuid|SERIAL/i, 'plain portable Postgres');
});

test('the twelve tools list with schemas, and the harness comes from the client name', async () => {
  const s = await start();
  const m = await mcpSession(s, 'cursor');
  assert.equal(m.init.json.result.serverInfo.name, 'forge-build-reporter');
  const list = await s.call('/mcp', { method: 'POST', headers: { 'Mcp-Session-Id': m.sid }, body: { jsonrpc: '2.0', id: 9, method: 'tools/list' } });
  assert.deepEqual(list.json.result.tools.map((t) => t.name), ['start_run', 'log_stage', 'log_human_input', 'report_problem', 'request_asset', 'find_asset', 'add_library_asset', 'report_library_asset', 'list_upgrades', 'suggest_upgrade', 'record_review', 'finish_run']);
  assert.ok(list.json.result.tools.every((t) => t.inputSchema.type === 'object' && t.description));
  const run = await m.tool('start_run', { engine: 'uefn', engine_version: '44.00', model: 'claude-x', game_name: 'Hide Out', versions: { template: '1.2', core: '1.1' } });
  assert.equal(run.data.harness, 'cursor');
  assert.match(run.data.build_code, /^FB-[A-Z2-9]{8}$/);
  assert.match(run.data.game_id, /^G-[A-Z2-9]{8}$/);
  await s.close();
});

test('a whole build: stages timed by the server, problems, assets merged, finish gives the feedback link, revisions chain', async () => {
  const s = await start();
  const m = await mcpSession(s);
  const run = (await m.tool('start_run', { engine: 'uefn', model: 'm', game_name: 'Hide Out' })).data;
  const code = run.build_code;
  assert.equal((await m.tool('log_stage', { build_code: code, stage: 'blockout', status: 'start' })).data.status, 'open');
  const done = (await m.tool('log_stage', { build_code: code, stage: 'blockout', status: 'done' })).data;
  assert.equal(done.minutes, 1, 'the server clock, one minute per call in this test');
  assert.equal((await m.tool('report_problem', { build_code: code, stage: 'blockout', error: 'Verse 3506', cause: 'wrong import', fix: 'added using', minutes: 12 })).data.recorded, true);
  const a1 = (await m.tool('request_asset', { build_code: code, kind: 'Model', description: 'a wooden door', tags: ['Door', 'wood'] })).data;
  const a2 = (await m.tool('request_asset', { build_code: code, kind: 'model', description: 'old door, wood', tags: ['wood', 'door'] })).data;
  assert.equal(a1.merged, false);
  assert.equal(a2.merged, true);
  assert.equal(a2.asset_id, a1.asset_id);
  assert.deepEqual((await m.tool('find_asset', { tags: ['door'] })).data, [], 'only approved assets are found');
  await s.store.update('assets', a1.asset_id, { status: 'approved', storage_uri: 'asset://door' });
  assert.equal((await m.tool('find_asset', { tags: ['door'] })).data[0].asset_id, a1.asset_id);
  await m.tool('log_stage', { build_code: code, stage: 'ui', status: 'start' });
  const fin = (await m.tool('finish_run', { build_code: code, outcome: 'partial', summary: 'Door done' })).data;
  assert.equal(fin.feedback_url, `${s.base}/feedback.html?code=${code}`);
  assert.equal((await m.tool('log_stage', { build_code: code, stage: 'x', status: 'start' })).error, true, 'a finished build takes no more stages');

  /* a second session on the same game is a revision of the first */
  const next = (await m.tool('start_run', { engine: 'uefn', game_id: run.game_id, change_reason: 'fix the door' })).data;
  assert.equal(next.revision_no, 1);
  const builds = (await s.call('/api/builds')).json.builds;
  assert.equal(builds.length, 2);
  const first = builds.find((b) => b.build_code === code);
  assert.equal(first.problems.length, 1);
  assert.equal(first.stages.find((x) => x.name === 'ui').status, 'unclosed');
  assert.equal(builds.find((b) => b.build_code === next.build_code).revision_of, code);
  assert.deepEqual(first.versions, { tools: '1.2.0' }, 'every build is stamped with the tool version');
  await s.close();
});

test('bad input is a tool error the agent can read, not a crash', async () => {
  const s = await start();
  const m = await mcpSession(s);
  assert.equal((await m.tool('start_run', {})).error, true);
  assert.equal((await m.tool('start_run', { engine: 'quake' })).error, true);
  assert.equal((await m.tool('log_stage', { build_code: 'FB-NOPE', stage: 'x' })).error, true);
  const run = (await m.tool('start_run', { engine: 'godot' })).data;
  assert.equal((await m.tool('finish_run', { build_code: run.build_code, outcome: 'great' })).error, true);
  const bad = await s.call('/mcp', { method: 'POST', body: { jsonrpc: '2.0', id: 5, method: 'nope' } });
  assert.equal(bad.json.error.code, -32601);
  await s.close();
});

test('the team code gates every write; the feedback page needs only the build code', async () => {
  const s = await start();
  assert.equal((await s.call('/mcp', { method: 'POST', code: null, body: { jsonrpc: '2.0', id: 1, method: 'ping' } })).status, 401);
  assert.equal((await s.call('/mcp', { method: 'POST', code: 'wrong-code-12345', body: { jsonrpc: '2.0', id: 1, method: 'ping' } })).status, 401);
  assert.equal((await s.call('/api/builds', { code: null })).status, 401);
  assert.equal((await s.call('/api/games', { method: 'POST', code: null, body: {} })).status, 401);
  assert.equal((await s.call('/healthz', { code: null })).status, 200);
  const none = await start({ codes: [] });
  assert.equal((await none.call('/api/builds')).status, 503, 'no code configured: writes refused, not open');
  await none.close();

  const m = await mcpSession(s);
  const run = (await m.tool('start_run', { engine: 'unity', game_name: 'Star Hold', model: 'm' })).data;
  const info = await s.call(`/api/feedback/${run.build_code}`, { code: null });
  assert.equal(info.json.game, 'Star Hold');
  assert.equal(info.json.done, false);
  assert.equal(info.json.harness, undefined, 'the page sees only what it needs');
  assert.equal((await s.call('/api/feedback/FB-ZZZZZZZZ', { code: null })).status, 404);
  assert.equal((await s.call(`/api/feedback/${run.build_code}`, { method: 'POST', code: null, body: { rating: 9 } })).status, 400);
  const sent = await s.call(`/api/feedback/${run.build_code}`, { method: 'POST', code: null, body: { rating: 4, went_wrong: 'the door', would_change: 'colours', keep_going: 'yes' } });
  assert.equal(sent.status, 200);
  const row = (await s.call('/api/builds')).json.builds[0];
  assert.equal(row.rating, 4);
  assert.equal(row.keep_going, true);
  assert.equal((await s.call(`/api/feedback/${run.build_code}`, { code: null })).json.done, true);
  await s.close();
});

test('wrong codes are slowed down; games and changes can be registered; the kit and pages are served', async () => {
  const s = await start();
  let last;
  for (let i = 0; i < 22; i += 1) last = await s.call('/api/builds', { code: 'wrong-code-12345' });
  assert.equal(last.status, 429);
  const t = await start();
  const g = await t.call('/api/games', { method: 'POST', body: { name: 'Gold Rush', engine: 'uefn', gdd: { chapters: 3 }, answers: { a: 1 } } });
  assert.match(g.json.game_id, /^G-/);
  assert.equal((await t.store.get('games', g.json.game_id)).gdd.chapters, 3);
  assert.equal((await t.call('/api/changes', { method: 'POST', body: { component: 'template', version: '1.3', summary: 'new chapter' } })).status, 200);
  assert.equal((await t.call('/api/changes', { method: 'POST', body: { component: '' } })).status, 400);
  const kit = await t.call(`/kit/AGENTS.md?game=${g.json.game_id}&engine=uefn`, { code: null });
  assert.equal(kit.status, 200);
  assert.ok(kit.text.includes(`${t.base}/mcp`) && kit.text.includes(g.json.game_id) && !kit.text.includes('{{'), 'placeholders filled');
  for (const tool of ['start_run', 'log_stage', 'log_human_input', 'report_problem', 'request_asset', 'find_asset', 'add_library_asset', 'report_library_asset', 'list_upgrades', 'suggest_upgrade', 'record_review', 'finish_run']) assert.ok(kit.text.includes(tool), tool);
  assert.equal((await t.call('/library.html', { code: null })).status, 200);
  assert.equal((await t.call('/feedback.html', { code: null })).status, 200);
  assert.equal((await t.call('/', { code: null })).status, 200);
  assert.equal((await t.call('/kit/..%2Fpackage.json', { code: null })).status, 404);
  await s.close();
  await t.close();
});

test('nothing secret or host-specific is in the build loop source', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]));
  for (const f of walk(path.join(here, '..')).filter((x) => /\.(mjs|js|html|md|sql|json)$/.test(x) && !x.endsWith('buildloop.test.mjs'))) {
    /* Public documentation links (the UEFN pack's sources) are not host-specific: only they are let through. */
    const body = fs.readFileSync(f, 'utf8').replace(/https:\/\/dev\.epicgames\.com\/documentation\/[\w/.-]+/g, '');
    assert.doesNotMatch(body, /myhomepage|run\.app|epicgames|postgres:\/\/[^:\s]+:[^@\s]+@/i, f);
  }
});

test('the kit carries the asset plan the creator chose', async () => {
  const s = await start();
  const a = await s.call('/kit/AGENTS.md?assets=library,blender&engine=uefn', { code: null });
  assert.ok(a.text.includes('Forge asset library') && a.text.includes('requires Blender installed') && !a.text.includes('{{'));
  assert.ok(!a.text.includes('### Safe royalty-free'));
  const b = await s.call('/kit/AGENTS.md?base=greybox', { code: null });
  assert.ok(b.text.includes('Placeholder grey boxes'));
  const c = await s.call('/kit/AGENTS.md', { code: null });
  assert.ok(c.text.includes('has not said'));
  await s.close();
});
