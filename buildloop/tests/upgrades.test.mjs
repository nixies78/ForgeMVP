/**
 * The upgrades log, run reviews, the view code and the reporting fixes of tools 1.2.0 / hooks 1.2.0, on the in-memory
 * store over real MCP JSON-RPC and HTTP.
 *
 * Run:  node buildloop/tests/upgrades.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.mjs';
import { createMemoryStore } from '../src/memory-store.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const CODE = 'test-team-code-123';
const VIEW = '0000';

async function start() {
  let t = Date.parse('2026-12-15T10:00:00Z');
  const store = createMemoryStore();
  const app = createApp({ store, teamCodes: [CODE], viewCodes: [VIEW], now: () => new Date((t += 60000)) });
  const server = http.createServer((req, res) => app.handle(req, res));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (p, { method = 'GET', body, code = CODE } = {}) => {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(code ? { Authorization: `Bearer ${code}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, json: text && /json/.test(res.headers.get('content-type') || '') ? JSON.parse(text) : null, text };
  };
  const init = await call('/mcp', { method: 'POST', body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'claude-code', version: '1' } } } });
  void init;
  let n = 1;
  const tool = async (name, args) => {
    const r = await call('/mcp', { method: 'POST', body: { jsonrpc: '2.0', id: (n += 1), method: 'tools/call', params: { name, arguments: args } } });
    const out = r.json.result;
    return { error: out.isError, data: out.isError ? out.content[0].text : JSON.parse(out.content[0].text) };
  };
  return { call, tool, store, close: () => new Promise((r) => server.close(r)) };
}

test('upgrades: agents propose and back them, problems link to them, people change the status', async () => {
  const s = await start();
  try {
    const code = (await s.tool('start_run', { engine: 'uefn', game_name: 'Bellreach' })).data.build_code;
    const a = (await s.tool('suggest_upgrade', { build_code: code, title: 'Analytic jump-reach check', area: 'testing', problem: 'Bot missed hops for 90 min', solution: 'Check every gap against measured jump limits', expected_gain: '90 -> 5 min', effort: 'm' })).data;
    assert.match(a.upgrade_id, /^U-[A-Z2-9]{8}$/);
    assert.equal(a.status, 'proposed');
    assert.equal(a.merged, false);
    assert.equal((await s.tool('suggest_upgrade', { build_code: code, title: 'analytic jump reach check!', area: 'testing' })).data.merged, true, 'same title, punctuation aside, is merged');
    assert.equal((await s.tool('suggest_upgrade', { build_code: code, title: 'No area' })).error, true, 'a new upgrade needs an area');
    assert.equal((await s.tool('suggest_upgrade', { build_code: code, title: 'X', area: 'cooking' })).error, true);

    const p = (await s.tool('report_problem', { build_code: code, stage: 'blockout', error: 'Spiral not climbable', minutes: 40, upgrade_id: a.upgrade_id })).data;
    assert.equal(p.upgrade_id, a.upgrade_id);
    const q = (await s.tool('report_problem', { build_code: code, stage: 'blockout', error: 'Layout dull', suggested_upgrade: 'Pre-made climb modules', upgrade_area: 'level-layout', suggested_solution: 'A kit of measured pieces' })).data;
    assert.equal(q.upgrade_merged, false);

    const brief = (await s.tool('list_upgrades', {})).data;
    assert.equal(brief.length, 2);
    assert.deepEqual(Object.keys(brief[0]).sort(), ['area', 'builds', 'solution', 'status', 'title', 'upgrade_id']);
    assert.equal((await s.tool('list_upgrades', { area: 'level-layout' })).data.length, 1);

    /* People: the view code reads and updates the log; status changes are kept in the history. */
    const up = await s.call(`/api/upgrades/${a.upgrade_id}`, { method: 'POST', code: VIEW, body: { status: 'accepted', note: 'Do this first' } });
    assert.equal(up.status, 200);
    assert.equal((await s.call(`/api/upgrades/${a.upgrade_id}`, { method: 'POST', body: { status: 'maybe' } })).status, 400);
    const full = (await s.call('/api/upgrades', { code: VIEW })).json.upgrades;
    const one = full.find((u) => u.upgrade_id === a.upgrade_id);
    assert.equal(one.status, 'accepted');
    assert.equal(full[0].upgrade_id, a.upgrade_id, 'accepted before proposed');
    assert.equal(one.problems.length, 1);
    assert.equal(one.problems[0].error, 'Spiral not climbable');
    assert.equal(one.history.at(-1).status, 'accepted');
    assert.equal((await s.tool('list_upgrades', { status: 'accepted' })).data.length, 1);

    const added = (await s.call('/api/upgrades', { method: 'POST', code: VIEW, body: { title: 'Run agents in parallel', area: 'parallel', status: 'accepted' } })).json;
    assert.equal(added.status, 'accepted', 'a person may add one already accepted');
    assert.equal((await s.call('/api/upgrades/import', { method: 'POST', code: VIEW, body: { entries: [] } })).status, 401, 'the seed import needs the team code');
    const imp = (await s.call('/api/upgrades/import', { method: 'POST', body: { entries: [{ title: 'Run agents in parallel', area: 'parallel' }, { title: 'Stage logging', area: 'reporting', status: 'done' }, { title: 'Bad', area: 'nope' }] } })).json;
    assert.deepEqual([imp.added, imp.kept, imp.errors.length], [1, 1, 1]);
    assert.equal((await s.call('/api/upgrades?status=done')).json.upgrades[0].title, 'Stage logging');

    /* The builds list shows which upgrade each problem is linked to. */
    const b = (await s.call('/api/builds', { code: VIEW })).json.builds[0];
    assert.deepEqual(b.problems.find((x) => x.error === 'Spiral not climbable').upgrades, [a.upgrade_id]);
  } finally { await s.close(); }
});

test('reviews rate a run; the builds list carries them; a stage logged only as done still gets its time', async () => {
  const s = await start();
  try {
    const code = (await s.tool('start_run', { engine: 'uefn', game_name: 'Bellreach' })).data.build_code;
    await s.tool('log_stage', { build_code: code, stage: 'setup', status: 'start' });
    await s.tool('log_stage', { build_code: code, stage: 'setup', status: 'done' });
    await s.tool('report_problem', { build_code: code, error: 'x' });
    const audio = (await s.tool('log_stage', { build_code: code, stage: 'audio', status: 'done' })).data;
    assert.equal(audio.minutes, 2, 'from the end of setup (two calls before) to now');
    assert.match(audio.note, /start/);
    const r = (await s.tool('record_review', { build_code: code, gate_passed: 18, gate_total: 30, gate_skipped: 9, scores: { movement: 6, Level: 4.44, bogus: 'x', huge: 99 }, overall: 5.5, reviewer: 'claude-opus' })).data;
    assert.equal(r.gate_pct, 60);
    assert.equal((await s.tool('record_review', { build_code: code, gate_passed: 5, gate_total: 3 })).error, true);
    assert.equal((await s.tool('record_review', { build_code: code })).error, true, 'a review needs something to say');
    assert.equal((await s.tool('record_review', { build_code: code, kind: 'vibes', overall: 3 })).error, true);
    await s.tool('record_review', { build_code: code, kind: 'person', overall: 7 });
    const b = (await s.call('/api/builds')).json.builds[0];
    assert.equal(b.reviews.length, 2);
    assert.deepEqual(b.reviews[0].scores, { movement: 6, level: 4.4, huge: 10 });
    assert.equal(b.reviews[1].kind, 'person');
    assert.equal(b.stages.find((x) => x.name === 'audio').minutes, 2);
  } finally { await s.close(); }
});

test('the view code opens the pages\' data but not reporting or imports', async () => {
  const s = await start();
  try {
    assert.equal((await s.call('/api/builds', { code: VIEW })).status, 200);
    assert.equal((await s.call('/api/builds', { code: '1234' })).status, 401);
    assert.equal((await s.call('/api/library', { code: VIEW })).status, 200);
    assert.equal((await s.call('/api/library/import', { method: 'POST', code: VIEW, body: { entries: [] } })).status, 401);
    assert.equal((await s.call('/mcp', { method: 'POST', code: VIEW, body: { jsonrpc: '2.0', id: 1, method: 'ping' } })).status, 401);
    assert.equal((await s.call('/api/games', { method: 'POST', code: VIEW, body: { name: 'x' } })).status, 401);
    for (const page of ['/runs.html', '/upgrades.html']) assert.equal((await s.call(page, { code: null })).status, 200, page);
  } finally { await s.close(); }
});

test('hooks 1.2.0: tool calls are sorted by activity, minutes by activity, and library assets read from the level', async () => {
  const { classifyTool, transcriptMetrics, levelAssets } = await import('../kit/hooks/forge-report.mjs');
  const py = (content) => ({ toolset_name: 'editor_toolset.toolsets.python_scripting.PythonScriptingTools', tool_name: 'execute_python', arguments: { script: { content } } });
  assert.equal(classifyTool('mcp__uefn__call_tool', { toolset_name: 'ValkyrieFortniteToolset.SessionToolset', tool_name: 'StartSession' }), 'testing');
  assert.equal(classifyTool('mcp__uefn__call_tool', py('log,i = await climb(0, 10)')), 'testing');
  assert.equal(classifyTool('mcp__uefn__call_tool', py("a = unreal.EditorLevelLibrary.spawn_actor_from_object(o, loc)")), 'level');
  assert.equal(classifyTool('mcp__uefn__call_tool', py("await call_tool('SemanticSearchToolset.SemanticSearchToolset.Search', query='cloud')")), 'assets');
  assert.equal(classifyTool('mcp__uefn__call_tool', py("r = await call_tool('SolarisEditor.VerseSourceEditorSubsystem.BuildAll')")), 'verse');
  assert.equal(classifyTool('Write', { file_path: 'C:/p/Content/Forge/fg_ui.verse' }), 'ui');
  assert.equal(classifyTool('Edit', { file_path: 'C:/p/Content/Forge/fg_game_manager.verse' }), 'verse');
  assert.equal(classifyTool('mcp__forge-build-reporter__log_stage', {}), 'reporting');
  assert.equal(classifyTool('Read', {}), 'reading');

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-hook12-'));
  try {
    const file = path.join(dir, 't.jsonl');
    const at = (min) => new Date(Date.UTC(2026, 11, 15, 10, min, 0)).toISOString();
    const use = (name, input) => ({ type: 'tool_use', name, input });
    fs.writeFileSync(file, [
      { type: 'user', timestamp: at(0), message: { content: 'build it' } },
      { type: 'assistant', timestamp: at(1), message: { model: 'm', usage: {}, content: [use('mcp__uefn__call_tool', py('await climb(0, 5)'))] } },
      { type: 'user', timestamp: at(9), message: { content: [{ type: 'tool_result', content: 'ok' }] } },
      { type: 'assistant', timestamp: at(10), message: { model: 'm', usage: {}, content: [use('Write', { file_path: 'x/fg_util.verse' })] } },
      { type: 'assistant', timestamp: at(13), message: { model: 'm', usage: {}, content: [] } },
      { type: 'user', timestamp: at(50), message: { content: 'again' } },
      { type: 'assistant', timestamp: at(51), message: { model: 'm', usage: {}, content: [use('mcp__uefn__call_tool', py('await climb(5, 9)'))] } },
      { type: 'assistant', timestamp: at(55), message: { model: 'm', usage: {}, content: [] } }
    ].map((x) => JSON.stringify(x)).join('\n'));
    const m = transcriptMetrics(file);
    assert.deepEqual(m.activity_minutes, { testing: 13, verse: 3 }, 'waiting for the person (13 -> 50) is not counted');

    /* Two placed actors from one playset prop, one from a playset, one of the project's own, one engine actor. */
    const ext = path.join(dir, 'Content', '__ExternalActors__', 'MyGame', '1', 'AB');
    fs.mkdirSync(ext, { recursive: true });
    const actor = (name, refs) => fs.writeFileSync(path.join(ext, `${name}.uasset`), Buffer.from(`\u0000\u0001${refs.join('\u0000\u0003')}\u0000`, 'latin1'));
    const floor = ['/Script/Engine', '/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_JungleTemple_Floor1', '/CR_Legacy/Playsets/PID_CP_JungleTemple_M_Temple_a', '/Game/Building/ActorBlueprints/JungleTemple/Floor/JungleTemple_Floor1', '/Game/Building/ActorBlueprints/JungleTemple/Floor/JungleTemple_Floor1.JungleTemple_Floor1_C'];
    actor('A', floor); actor('B', floor);
    actor('C', ['/CR_Legacy/Playsets/PID_CP_JungleTemple_M_Temple_a', '/Game/Building/ActorBlueprints/JungleTemple/Walls/JungleTemple_Wall_01b.JungleTemple_Wall_01b_C']);
    actor('D', ['/MyGame/Forge/BP_Mine.BP_Mine_C']);
    actor('E', ['/Script/Engine.StaticMeshActor', '/CRD_PlayerSpawn/BP_Creative_Player_Spawner_Prop.BP_Creative_Player_Spawner_Prop_C']);
    const inv = levelAssets(dir);
    assert.deepEqual(Object.keys(inv).sort(), ['/CR_Legacy/Playsets/PID_CP_JungleTemple_M_Temple_a', '/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_JungleTemple_Floor1']);
    assert.equal(inv['/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_JungleTemple_Floor1'].count, 2);
    assert.deepEqual(levelAssets(path.join(dir, 'nothing')), {});
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a message split over several transcript lines is counted once, in both kits', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-tokens-'));
  const usage = { input_tokens: 3, output_tokens: 50, cache_creation_input_tokens: 200, cache_read_input_tokens: 1000 };
  const line = (min, id, content, u = usage) => ({ type: 'assistant', timestamp: new Date(Date.UTC(2026, 11, 15, 10, min)).toISOString(), message: { id, model: 'claude-x', usage: u, content } });
  try {
    const file = path.join(dir, 't.jsonl');
    fs.writeFileSync(file, [
      { type: 'user', timestamp: new Date(Date.UTC(2026, 11, 15, 10, 0)).toISOString(), message: { content: 'build it' } },
      line(1, 'msg_1', [{ type: 'thinking' }]), line(1, 'msg_1', [{ type: 'text' }]), line(1, 'msg_1', [{ type: 'tool_use', name: 'Read', input: {} }]),
      { type: 'user', message: { content: [{ type: 'tool_result', content: 'ok' }] } },
      line(2, 'msg_1', [{ type: 'tool_use', name: 'Write', input: { file_path: 'a/fg_ui.verse' } }]), // the same message again, after a tool result
      line(3, 'msg_2', [{ type: 'text' }], { ...usage, output_tokens: 1 }), line(3, 'msg_2', [{ type: 'text' }]), // a part-way figure, then the full one
      line(4, undefined, []), line(5, undefined, []) // no id: each line stands for itself
    ].map((x) => JSON.stringify(x)).join('\n'));
    for (const kit of ['hooks', 'user']) {
      const { transcriptMetrics } = await import(`../kit/${kit}/forge-report.mjs`);
      const m = transcriptMetrics(file);
      assert.deepEqual(m.tokens, { input: 12, output: 200, cache_write: 800, cache_read: 4000 }, kit);
      assert.equal(m.assistant_messages, 4, kit);
      assert.deepEqual(m.models, { 'claude-x': 4 }, kit);
      assert.deepEqual(m.tool_calls, { Read: 1, Write: 1 }, `${kit}: every tool call still counts`);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the seed upgrades file loads cleanly', async () => {
  const file = path.join(here, '..', '..', 'support', 'upgrades', 'seed.json');
  const seed = JSON.parse(fs.readFileSync(file, 'utf8'));
  const s = await start();
  try {
    const r = (await s.call('/api/upgrades/import', { method: 'POST', body: { entries: seed.entries } })).json;
    assert.deepEqual(r.errors, []);
    assert.equal(r.added, seed.entries.length);
    for (const area of ['testing', 'level-layout', 'parallel', 'reporting']) assert.ok(seed.entries.some((e) => e.area === area), area);
  } finally { await s.close(); }
});
