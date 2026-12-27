#!/usr/bin/env node
/**
 * forge-report.mjs - Claude Code hooks that report a Forge build to the build loop automatically (kit 1.1, 2026-12-14).
 *
 * The agent is still asked to report (AGENTS.md), but nothing depends on it remembering. This script is run by Claude
 * Code on every hook event set up in the project's .claude/settings.json, reads the event from stdin, and:
 *
 *   SessionStart        starts the build (start_run) with the model, the agent and the versions, snapshots the
 *                       project's Content folder, and tells the agent the build code so it never starts a second one;
 *   UserPromptSubmit    records every follow-up message from the person as a problem row ("follow-up"), and a pasted
 *                       compiler error as a "compile-error" row, with the stage the build was in;
 *   PostToolUse(+Failure) records every failed tool call ("tool-failure"); notes the stage when the agent logs one, and
 *                       when the agent finishes the run itself. Since 1.2.0 it also watches the editor and Verse tool
 *                       calls and, when the agent has not logged a stage for a while, logs the stage the work shows
 *                       (blockout, gameplay, ui, test) itself, so stage times exist even when the agent forgets;
 *   Stop                records assets that appeared in Content since the last check (request_asset, tagged with
 *                       where they came from), and (1.2.0) the Fortnite library assets placed in the level, read from
 *                       the level's actor files, into the shared asset library (add_library_asset, placed: true);
 *   SessionEnd          records the assets once more, then the session's numbers read from the transcript (models,
 *                       tokens, time working and time waiting for the person, tool calls and failures, and since 1.2.0
 *                       minutes by activity: testing, level, verse, ui, assets, reading, ...) as a "metrics"
 *                       row, and closes the build (finish_run, "partial") if the agent did not.
 *
 * Never blocks Claude Code: every call has a short timeout, errors go to .forge/hook.log, and the script always exits 0.
 * The team code is read from FORGE_BUILDLOOP_CODE or %USERPROFILE%\.forge\buildloop.code, never from the project folder
 * (UEFN projects sync to Epic's revision control). Zero dependencies.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HOOKS_VERSION = '1.2.1';
const TIMEOUT_MS = 8000;

const readStdin = () => new Promise((resolve) => {
  let data = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (c) => { data += c; });
  process.stdin.on('end', () => resolve(data));
  setTimeout(() => resolve(data), 3000);
});

function projectDir(ev) { return process.env.CLAUDE_PROJECT_DIR || ev.cwd || process.cwd(); }

function makeIo(dir) {
  const forge = path.join(dir, '.forge');
  fs.mkdirSync(forge, { recursive: true });
  const file = (n) => path.join(forge, n);
  const log = (msg) => { try { fs.appendFileSync(file('hook.log'), `${new Date().toISOString()} ${msg}\n`); } catch { /* ignore */ } };
  const readJson = (n, dflt) => { try { return JSON.parse(fs.readFileSync(file(n), 'utf8')); } catch { return dflt; } };
  /* Written to a temporary file and renamed, so a hook running at the same moment never reads half a file. */
  const writeJson = (n, v) => { const tmp = file(`${n}.${process.pid}.tmp`); fs.writeFileSync(tmp, JSON.stringify(v, null, 2)); fs.renameSync(tmp, file(n)); };
  return { file, log, readJson, writeJson };
}

function teamCode() {
  if (process.env.FORGE_BUILDLOOP_CODE) return process.env.FORGE_BUILDLOOP_CODE.trim();
  try { return fs.readFileSync(path.join(os.homedir(), '.forge', 'buildloop.code'), 'utf8').trim(); } catch { return ''; }
}

/** One MCP tools/call over streamable HTTP (initialize first, so the server records the harness). */
async function callTool(cfg, name, args) {
  const code = teamCode();
  if (!code) throw new Error('no team code (FORGE_BUILDLOOP_CODE or ~/.forge/buildloop.code)');
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${code}` };
  const post = async (body, sid) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(cfg.mcp_url, { method: 'POST', headers: sid ? { ...headers, 'Mcp-Session-Id': sid } : headers, body: JSON.stringify(body), signal: ctl.signal });
      const json = await res.json().catch(() => null);
      return { res, json };
    } finally { clearTimeout(t); }
  };
  const init = await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'claude-code', version: `forge-hooks-${HOOKS_VERSION}` } } });
  const sid = init.res.headers.get('mcp-session-id');
  const { json } = await post({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } }, sid);
  if (!json) throw new Error(`${name}: no answer`);
  if (json.error) throw new Error(`${name}: ${json.error.message}`);
  const r = json.result || {};
  const txt = (r.content || []).map((c) => c.text || '').join('');
  if (r.isError) throw new Error(`${name}: ${txt}`);
  try { return JSON.parse(txt); } catch { return r.structuredContent || { text: txt }; }
}

/* ------------------------------------------------------------------ assets ------------------------------------------------------------------ */

const ASSET_EXT = new Set(['.uasset', '.umap', '.verse', '.fbx', '.obj', '.png', '.jpg', '.jpeg', '.wav', '.ogg', '.mp3']);
const SKIP_DIR = /(^|[\\/])(__ExternalActors__|__ExternalObjects__|Developers|Collections)([\\/]|$)/;

function snapshot(dir) {
  const root = path.join(dir, 'Content');
  const out = {};
  const walk = (d) => {
    let list = [];
    try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      const p = path.join(d, e.name);
      const rel = path.relative(root, p).split(path.sep).join('/');
      if (e.isDirectory()) { if (!SKIP_DIR.test(rel)) walk(p); continue; }
      if (!ASSET_EXT.has(path.extname(e.name).toLowerCase())) continue;
      try { out[rel] = fs.statSync(p).size; } catch { /* gone */ }
    }
  };
  walk(root);
  return out;
}

function kindOf(rel) {
  const ext = path.extname(rel).toLowerCase();
  const stem = path.basename(rel, ext);
  if (ext === '.verse') return 'code';
  if (ext === '.umap') return 'level';
  if (['.wav', '.ogg', '.mp3'].includes(ext)) return 'sound';
  if (['.png', '.jpg', '.jpeg'].includes(ext)) return 'texture';
  if (['.fbx', '.obj'].includes(ext)) return 'model';
  const p = stem.split('_')[0].toUpperCase();
  return { SM: 'model', SK: 'model', M: 'material', MI: 'material', T: 'texture', S: 'sound', SC: 'sound', MS: 'sound', NS: 'effect', P: 'effect', WBP: 'ui', UI: 'ui', PF: 'prefab', EP: 'prefab' }[p] || (/prefab/i.test(rel) ? 'prefab' : 'other');
}

function sourceOf(rel) {
  const ext = path.extname(rel).toLowerCase();
  if (ext === '.verse') return 'source:written-by-agent';
  if (['.fbx', '.obj', '.png', '.jpg', '.jpeg', '.wav', '.ogg', '.mp3'].includes(ext)) return 'source:imported-file';
  return 'source:made-in-editor';
}

async function reportNewAssets(io, cfg, state, dir) {
  if (!state.build_code) return;
  const now = snapshot(dir);
  const seen = state.assets_seen || {};
  const fresh = Object.keys(now).filter((rel) => !(rel in seen) && !(rel in (state.snapshot || {})));
  for (const rel of fresh.slice(0, 40)) {
    const kind = kindOf(rel);
    if (kind === 'code') { seen[rel] = now[rel]; continue; } // Verse files are counted in the metrics, not as assets
    const stem = path.basename(rel, path.extname(rel)).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    try {
      await callTool(cfg, 'request_asset', { build_code: state.build_code, kind, title: path.basename(rel), description: `Appeared in the project during the build: Content/${rel} (${now[rel]} bytes). Recorded automatically.`, tags: ['made-in-build', sourceOf(rel), stem].slice(0, 6) });
      seen[rel] = now[rel];
    } catch (e) { io.log(`asset ${rel}: ${e.message}`); }
  }
  state.assets_seen = seen;
}

/* ------------------------------------------------------------------ library assets in the level ------------------------------------------------------------------ */

/**
 * The library assets placed in the level, read from the level's actor files (Content/__ExternalActors__, one .uasset
 * per placed actor). Each file names the class it was placed from ("/Path/Name.Name_C") and, for library pieces, the
 * playset prop it came from (".../PPID_..." or ".../Playsets/PID_..."). Returns { "<path to place>": { count, class } }.
 * The project's own content (its mount point), engine classes and Creative devices are left out.
 */
export function levelAssets(dir) {
  const root = path.join(dir, 'Content', '__ExternalActors__');
  const out = {};
  let mounts = [];
  try { mounts = fs.readdirSync(root); } catch { return out; }
  const own = new Set(mounts.map((x) => x.toLowerCase()));
  const skip = (p) => /^\/(Script|Engine|Temp|Memory)\//.test(p) || own.has(p.split('/')[1].toLowerCase()) || /\/(CRD_[^/]*|Creative\/Devices|Devices)\//.test(p) || /^\/(CreativeCoreDevices|Game\/Valkyrie)\//.test(p) || /\/Device_|\/Verse/i.test(p);
  const walk = (d) => {
    let list = [];
    try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!e.name.endsWith('.uasset')) continue;
      let s = '';
      try { s = fs.readFileSync(p).toString('latin1'); } catch { continue; }
      const refs = new Set(s.match(/\/[A-Za-z][A-Za-z0-9_]*(?:\/[A-Za-z0-9_.-]+)+/g) || []);
      let cls = null;
      for (const r of refs) { const mm = r.match(/^(.*\/([A-Za-z0-9_]+))\.\2_C$/); if (mm && !skip(mm[1])) { cls = mm[1]; break; } }
      if (!cls) continue;
      /* A playset prop (PPID) names the piece; a playset (PID) alone means the actor came in with a whole playset. */
      const libRef = (re) => [...refs].find((r) => re.test(r) && !skip(r));
      const from = libRef(/\/PPID_[A-Za-z0-9_]+$/) || libRef(/\/Playsets\/PID_[A-Za-z0-9_]+$/);
      const key = from || cls;
      out[key] = out[key] || { count: 0, class: cls };
      out[key].count++;
    }
  };
  walk(root);
  return out;
}

async function reportLevelAssets(io, cfg, state, dir) {
  if (!state.build_code) return;
  const inv = levelAssets(dir);
  const done = state.library_reported || {};
  for (const [p, info] of Object.entries(inv).filter(([k]) => !(k in done)).slice(0, 80)) {
    const name = (/\/PID_/.test(p) ? p : info.class).split('/').pop().replace(/^(BP_|CP_|PID_CP_|PID_|PPID_)/, '').replace(/_[0-9a-f]{8}$/, '').replace(/_/g, ' ');
    try {
      await callTool(cfg, 'add_library_asset', {
        build_code: state.build_code, path: p, kind: /PPID_/.test(p) ? 'playset-prop' : /\/PID_/.test(p) ? 'playset' : 'actor', title: name, source: 'fortnite-library', placed: true,
        notes: /\/PID_/.test(p) ? `Playset placed in ${cfg.game_name || 'a build'} (${info.count} pieces in the level). Recorded automatically from the level.` : `Placed ${info.count}x in ${cfg.game_name || 'a build'} (class ${info.class}). Recorded automatically from the level.`
      });
      done[p] = info.count;
    } catch (e) { io.log(`library ${p}: ${e.message}`); if (/Unknown tool/.test(e.message)) break; }
  }
  state.library_reported = done;
  state.level_assets = { kinds: Object.keys(inv).length, placed: Object.values(inv).reduce((n, x) => n + x.count, 0) };
}

/* ------------------------------------------------------------------ activity ------------------------------------------------------------------ */

const TEST_RE = /ApplyInput|CaptureGameViewport|ListClients|StartSession|StopSession|GetSessionStatus|PushChanges|SessionToolset|RecordVideo|Screenshot|capture|climb\(|approach\(|jump|playtest|render\.py/i;
const LEVEL_RE = /spawn_actor|AddToSceneFromAsset|set_actor_location|set_actor_rotation|set_actor_scale|destroy_actor|EditorActorSubsystem|LevelToolset|SceneGraph|CreateEntity|build\.py|gen2?\.py|fill\.py|holes\.py|dress\.py|reskin\.py|tower\d?\.json|layout/;

/**
 * What a tool call was for: testing, level, verse, ui, assets, reading, docs, reporting, editor-other or shell. Used for
 * the minutes-by-activity metric and to infer the stage. Checked on Bellreach: about half of the working time was testing.
 */
export function classifyTool(name, input) {
  const n = String(name || '');
  const s = JSON.stringify(input || {});
  if (/forge-build-reporter|hearthbot|ccd_|^ToolSearch$|^Skill$|SendUserFile|TodoWrite/.test(n)) return 'reporting';
  if (/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(n)) {
    const f = String((input && (input.file_path || input.path)) || '');
    if (/\.verse$/i.test(f)) return /(ui|hud|screen|widget)\w*\.verse$/i.test(f) ? 'ui' : 'verse';
    return 'docs';
  }
  if (/^mcp__uefn__/.test(n)) {
    if (/SemanticSearch|find_asset|ContentBrowser|AssetRegistry/.test(s)) return 'assets';
    if (/BuildAll|vbuild|VerseSource|digest/.test(s)) return 'verse';
    if (TEST_RE.test(s)) return 'testing';
    if (LEVEL_RE.test(s)) return 'level';
    return 'editor-other';
  }
  if (/^(Read|Grep|Glob|WebFetch|WebSearch)$/.test(n)) return 'reading';
  return 'shell';
}
const STAGE_OF = { level: 'blockout', assets: 'blockout', verse: 'gameplay', ui: 'ui', testing: 'test' };

/**
 * Infers the stage from the last few tool calls. When the agent has logged no stage for 20 minutes and three calls in a
 * row point at another stage, the hooks close their own stage and start that one (note: "inferred"). A stage the agent
 * logs itself always wins. Kept in its own file (stage.json), since this runs on many calls at once.
 */
async function inferStage(io, cfg, state, ev) {
  const cat = classifyTool(ev.tool_name, ev.tool_input);
  const next = STAGE_OF[cat];
  if (!next || !state.build_code || state.finished) return;
  const st = io.readJson('stage.json', {});
  if (st.build_code !== state.build_code) Object.assign(st, { build_code: state.build_code, recent: [], auto: null, agent_at: null, current: state.stage || null });
  st.recent = [...(st.recent || []), next].slice(-3);
  const now = Date.now();
  const agentRecent = st.agent_at && now - Date.parse(st.agent_at) < 20 * 60000;
  if (!agentRecent && st.recent.length === 3 && st.recent.every((x) => x === next) && st.current !== next) {
    try {
      if (st.auto) await callTool(cfg, 'log_stage', { build_code: state.build_code, stage: st.auto, status: 'done', note: 'Closed by the hooks: the work moved on.' });
      await callTool(cfg, 'log_stage', { build_code: state.build_code, stage: next, status: 'start', note: `Inferred by the hooks from the tool calls (${cat}); the agent had not logged a stage.` });
      Object.assign(st, { auto: next, current: next });
    } catch (e) { io.log(`infer stage: ${e.message}`); }
  }
  io.writeJson('stage.json', st);
}

/* ------------------------------------------------------------------ transcript metrics ------------------------------------------------------------------ */

export function transcriptMetrics(file) {
  const m = { models: {}, tokens: { input: 0, output: 0, cache_write: 0, cache_read: 0 }, assistant_messages: 0, prompts: 0, tool_calls: {}, tool_errors: 0, first: null, last: null, working_seconds: 0, waiting_seconds: 0, verse_files_written: [], activity_minutes: {} };
  /* Minutes by activity: the time from one model message to the next goes to what that message's first tool call was
     for (capped at 20 minutes; time waiting for the person is not counted). */
  let pending = null;
  const settle = (at) => { if (pending && at) m.activity_minutes[pending.cat] = (m.activity_minutes[pending.cat] || 0) + Math.min(Math.max(0, at - pending.at), 20 * 60000) / 60000; pending = null; };
  let lines = [];
  try { lines = fs.readFileSync(file, 'utf8').split('\n'); } catch { return null; }
  let lastAssistantAt = null;
  let promptAt = null;
  const verse = new Set();
  /* Claude Code writes one model message as several lines (thinking, text, each tool call), and every line repeats the whole message's
     usage. So usage, the model and the message are counted once per message id. A line with no id counts as its own message. */
  const messages = new Map();
  for (const line of lines) {
    if (!line.trim()) continue;
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    const at = e.timestamp ? Date.parse(e.timestamp) : null;
    if (at) { m.first = m.first == null ? at : Math.min(m.first, at); m.last = m.last == null ? at : Math.max(m.last, at); }
    const msg = e.message || {};
    if (e.version) m.claude_code_version = e.version;
    if (e.type === 'assistant') {
      const id = msg.id || messages.size;
      const seen = messages.get(id) || { model: null, input: 0, output: 0, cache_write: 0, cache_read: 0 };
      if (msg.model && msg.model !== '<synthetic>') seen.model = msg.model;
      const u = msg.usage || {};
      for (const [k, from] of [['input', 'input_tokens'], ['output', 'output_tokens'], ['cache_write', 'cache_creation_input_tokens'], ['cache_read', 'cache_read_input_tokens']]) seen[k] = Math.max(seen[k], u[from] || 0);
      messages.set(id, seen);
      for (const c of Array.isArray(msg.content) ? msg.content : []) {
        if (c.type !== 'tool_use') continue;
        m.tool_calls[c.name] = (m.tool_calls[c.name] || 0) + 1;
        const fp = c.input && (c.input.file_path || c.input.path);
        if (fp && /\.verse$/i.test(fp) && /^(Write|Edit|MultiEdit)$/.test(c.name)) verse.add(path.basename(fp));
      }
      if (at) lastAssistantAt = at;
      if (at) { settle(at); const first = (Array.isArray(msg.content) ? msg.content : []).find((c) => c.type === 'tool_use'); pending = { at, cat: first ? classifyTool(first.name, first.input) : 'thinking' }; }
    } else if (e.type === 'user') {
      const content = msg.content;
      const isToolResult = Array.isArray(content) && content.some((c) => c.type === 'tool_result');
      if (isToolResult) { for (const c of content) if (c.type === 'tool_result' && c.is_error) m.tool_errors++; continue; }
      if (e.isMeta || e.isCompactSummary) continue;
      pending = null;
      m.prompts++;
      if (at) {
        if (promptAt != null && lastAssistantAt != null && lastAssistantAt > promptAt) { m.working_seconds += (lastAssistantAt - promptAt) / 1000; m.waiting_seconds += Math.max(0, (at - lastAssistantAt) / 1000); }
        promptAt = at;
      }
    }
  }
  if (promptAt != null && lastAssistantAt != null && lastAssistantAt > promptAt) m.working_seconds += (lastAssistantAt - promptAt) / 1000;
  m.assistant_messages = messages.size;
  for (const x of messages.values()) {
    if (x.model) m.models[x.model] = (m.models[x.model] || 0) + 1;
    for (const k of Object.keys(m.tokens)) m.tokens[k] += x[k];
  }
  m.verse_files_written = [...verse];
  m.activity_minutes = Object.fromEntries(Object.entries(m.activity_minutes).map(([k, v]) => [k, Math.round(v)]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]));
  m.session_seconds = m.first != null ? Math.round((m.last - m.first) / 1000) : 0;
  m.working_seconds = Math.round(m.working_seconds);
  m.waiting_seconds = Math.round(m.waiting_seconds);
  delete m.first; delete m.last;
  m.tool_calls = Object.fromEntries(Object.entries(m.tool_calls).sort((a, b) => b[1] - a[1]).slice(0, 25));
  return m;
}

const mainModel = (models) => Object.entries(models || {}).sort((a, b) => b[1] - a[1]).map(([k]) => k)[0] || null;

function modelFromTranscript(file) {
  const m = transcriptMetrics(file);
  return m ? mainModel(m.models) : null;
}

/* ------------------------------------------------------------------ events ------------------------------------------------------------------ */

const COMPILE_ERROR = /(Script error \d+|\berror\b[^\n]{0,80}\.verse|\.verse\(\d+|Verse (build|compil)\w* (failed|error)|vErr:|E\d{4}:)/i;
const clip = (s, n) => { const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

async function onEvent(ev) {
  const dir = projectDir(ev);
  const io = makeIo(dir);
  const cfg = io.readJson('config.json', null);
  if (!cfg || !cfg.mcp_url) { io.log('no .forge/config.json: not a Forge build folder'); return null; }
  const state = io.readJson('state.json', {});
  const name = ev.hook_event_name;
  let out = null;
  const problem = async (stage, error, cause, fix) => {
    if (!state.build_code) return;
    try { await callTool(cfg, 'report_problem', { build_code: state.build_code, stage, error, cause, fix }); } catch (e) { io.log(`report_problem: ${e.message}`); }
  };

  if (name === 'SessionStart') {
    if (state.build_code && state.session_id === ev.session_id && !state.finished) {
      out = state.build_code; // resumed or compacted: same build
    } else {
      const model = ev.model || modelFromTranscript(ev.transcript_path) || null;
      try {
        const r = await callTool(cfg, 'start_run', {
          game_id: cfg.game_id || undefined, game_name: cfg.game_name, engine: cfg.engine || 'uefn', engine_version: cfg.engine_version || undefined,
          agent: 'Claude Code', model: model || 'not known at start (see metrics)', versions: { ...(cfg.versions || {}), hooks: HOOKS_VERSION },
          change_reason: state.build_code ? `New session on the same game (previous build ${state.build_code}).` : undefined
        });
        Object.assign(state, { build_code: r.build_code, game_id: r.game_id, session_id: ev.session_id, started_at: new Date().toISOString(), stage: 'setup', finished: false, prompts: 0, snapshot: snapshot(dir), assets_seen: {}, model_at_start: model });
        out = r.build_code;
        io.log(`start_run ${r.build_code} (${model || 'model unknown'})`);
      } catch (e) { io.log(`start_run failed: ${e.message}`); }
    }
    io.writeJson('state.json', state);
    if (out) {
      process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: `Forge build reporting: this session's build is already started. Build code: ${out} (game ${state.game_id}). Do NOT call start_run; use this build_code in every forge-build-reporter call (log_stage, report_problem, find_asset, add_library_asset, report_library_asset, request_asset, finish_run; assets come from the shared library first: find_asset before searching the editor). Problems, follow-ups, tool failures and new assets are also recorded automatically by hooks, so report causes and fixes when you know them.` } }));
    }
    return null;
  }

  if (name === 'UserPromptSubmit') {
    state.prompts = (state.prompts || 0) + 1;
    const text = String(ev.prompt || '');
    if (COMPILE_ERROR.test(text)) await problem(state.stage || 'gameplay', `Compile error pasted by the person: ${clip(text, 1500)}`, 'compile-error (recorded automatically)', '');
    else if (state.prompts > 1) await problem(state.stage || 'unknown', `Follow-up from the person: ${clip(text, 800)}`, 'follow-up (recorded automatically)', '');
    io.writeJson('state.json', state);
    return null;
  }

  if (name === 'PostToolUse' || name === 'PostToolUseFailure') {
    const tool = String(ev.tool_name || '');
    const resp = ev.tool_response;
    const failed = name === 'PostToolUseFailure' || (resp && typeof resp === 'object' && (resp.is_error === true || resp.isError === true || (resp.success === false)));
    if (!failed && !/forge-build-reporter__/.test(tool)) { await inferStage(io, cfg, state, ev); return null; } // state.json is left alone on this busy path
    if (/forge-build-reporter__log_stage$/.test(tool) && ev.tool_input) {
      if ((ev.tool_input.status || 'start') === 'start') {
        state.stage = String(ev.tool_input.stage || state.stage || '');
        /* The agent logged a stage itself: close the hooks' own inferred stage, and let the agent lead for a while. */
        const st = io.readJson('stage.json', {});
        if (st.build_code === state.build_code && st.auto && st.auto !== state.stage) {
          try { await callTool(cfg, 'log_stage', { build_code: state.build_code, stage: st.auto, status: 'done', note: 'Closed by the hooks: the agent started another stage.' }); } catch (e) { io.log(`close inferred stage: ${e.message}`); }
        }
        io.writeJson('stage.json', { ...st, build_code: state.build_code, auto: null, current: state.stage, agent_at: new Date().toISOString(), recent: [] });
      }
    }
    if (/forge-build-reporter__finish_run$/.test(tool) && !failed) state.finished = true;
    if (/forge-build-reporter__start_run$/.test(tool)) io.log('the agent called start_run itself even though the hook had started the build');
    if (failed && !/forge-build-reporter__/.test(tool)) {
      const err = ev.error || (resp && (resp.error || resp.stderr || resp.content)) || resp;
      await problem(state.stage || 'unknown', `Tool ${tool} failed: ${clip(typeof err === 'string' ? err : JSON.stringify(err), 1200)}`, 'tool-failure (recorded automatically)', `input: ${clip(JSON.stringify(ev.tool_input || {}), 600)}`);
    }
    io.writeJson('state.json', state);
    return null;
  }

  if (name === 'Stop') {
    await reportNewAssets(io, cfg, state, dir);
    await reportLevelAssets(io, cfg, state, dir);
    io.writeJson('state.json', state);
    return null;
  }

  if (name === 'SessionEnd') {
    await reportNewAssets(io, cfg, state, dir);
    const m = transcriptMetrics(ev.transcript_path) || {};
    await reportLevelAssets(io, cfg, state, dir);
    const made = Object.keys(state.assets_seen || {}).filter((r) => kindOf(r) !== 'code').length;
    const lvl = state.level_assets || { kinds: 0, placed: 0 };
    const metrics = { hooks: HOOKS_VERSION, end_reason: ev.reason || null, stage_at_end: state.stage || null, assets_recorded: made + lvl.kinds, assets_made: made, library_assets_in_level: lvl.kinds, actors_placed: lvl.placed, ...m };
    /* The row holds at most 2000 characters: drop the longest lists first so it always stays valid JSON. */
    let body = JSON.stringify(metrics);
    for (const k of ['tool_calls', 'verse_files_written']) if (body.length > 2000) { delete metrics[k]; body = JSON.stringify(metrics); }
    await problem('metrics', `Automatic session metrics (${mainModel(m.models) || 'model unknown'}, ${Math.round((m.session_seconds || 0) / 60)} min)`, body.slice(0, 2000), '');
    if (state.build_code && !state.finished) {
      try {
        await callTool(cfg, 'finish_run', { build_code: state.build_code, outcome: 'partial', summary: `Closed automatically when the session ended (${ev.reason || 'end'}) without finish_run. Main model ${mainModel(m.models) || 'unknown'}; ${Math.round((m.working_seconds || 0) / 60)} min working, ${Math.round((m.waiting_seconds || 0) / 60)} min waiting for the person; ${m.prompts || 0} messages from the person; ${m.tool_errors || 0} failed tool calls. Last stage: ${state.stage || 'unknown'}.` });
        state.finished = true;
      } catch (e) { io.log(`finish_run: ${e.message}`); }
    }
    io.writeJson('state.json', state);
    return null;
  }
  return null;
}

/* Run as a hook: read the event, do the work, never fail. SessionEnd hooks get about 1.5 s in all, so that one hands its
 * work to a detached copy of this script (--deferred <file>) and returns at once. */
const self = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(self)) {
  let ev = {};
  let deferredFile = null;
  try {
    const i = process.argv.indexOf('--deferred');
    if (i > 0) { deferredFile = process.argv[i + 1]; ev = JSON.parse(fs.readFileSync(deferredFile, 'utf8')); }
    else { const raw = await readStdin(); ev = JSON.parse(raw || '{}'); }
    if (!deferredFile && ev.hook_event_name === 'SessionEnd') {
      const io = makeIo(projectDir(ev));
      const file = io.file(`end-${Date.now()}.json`);
      fs.writeFileSync(file, JSON.stringify(ev));
      spawn(process.execPath, [self, '--deferred', file], { detached: true, stdio: 'ignore', windowsHide: true, cwd: projectDir(ev), env: process.env }).unref();
    } else {
      await onEvent(ev);
    }
  } catch (e) { try { makeIo(projectDir(ev)).log(`hook error: ${e && e.stack ? e.stack : e}`); } catch { /* ignore */ } }
  if (deferredFile) { try { fs.unlinkSync(deferredFile); } catch { /* ignore */ } }
  process.exit(0);
}

export { onEvent, snapshot, kindOf, sourceOf };
