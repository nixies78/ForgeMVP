#!/usr/bin/env node
/**
 * forge.mjs - the one command for Forge build reporting at USER level (1.3.0, 2026-12-17).
 *
 *   node forge.mjs setup      (run by forge-setup.ps1) check the code, store it, connect Claude Code, register the hooks in
 *                             ~/.claude/settings.json, load the reporting instructions from ~/.claude/CLAUDE.md
 *   node forge.mjs doctor     plain pass/fail check of every piece, with the next step for each failure
 *   node forge.mjs pause | resume          stop / restart all reporting
 *   node forge.mjs off | on                stop / force reporting for the folder you are in (on also covers a non-UEFN folder)
 *   node forge.mjs rename "Sky Climb"      the game name for the folder you are in (becomes "<you> - Sky Climb")
 *   node forge.mjs describe "text"        one or two lines on what the game is and what you are building (shown on the dashboard)
 *   node forge.mjs status                  who you are, and the game name for this folder
 *   node forge.mjs uninstall               remove everything it added (settings are backed up first)
 *
 * Nothing is ever written into a project folder. The code is read from FORGE_CODE (setup) and kept in ~/.forge/buildloop.code.
 * Zero dependencies. Set FORGE_HOME / CLAUDE_CONFIG_DIR to test against a copy of your folders.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { FORGE_HOME, readJsonAt, writeJsonAt, dirKey, uefnRoot, gateFor, callTool } from './forge-report.mjs';

/* The server address is given by forge-setup.ps1 (--service) and then read back from the saved config. */
let SERVICE = process.env.FORGE_SERVICE || '';
const CLAUDE_DIR = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const SETTINGS = path.join(CLAUDE_DIR, 'settings.json');
const CLAUDE_MD = path.join(CLAUDE_DIR, 'CLAUDE.md');
const CONFIG = path.join(FORGE_HOME, 'config.json');
const MAP = path.join(FORGE_HOME, 'projects.json');
const REPORTER = path.join(FORGE_HOME, 'forge-report.mjs');
const INSTRUCTIONS = path.join(FORGE_HOME, 'FORGE-REPORTING.md');
const CODE_FILE = path.join(FORGE_HOME, 'buildloop.code');
const MARK_START = '<!-- forge-reporting:start (added by forge-setup; remove with: node ~/.forge/forge.mjs uninstall) -->';
const MARK_END = '<!-- forge-reporting:end -->';
const OURS = /forge-report\.mjs/;
const slash = (p) => p.replace(/\\/g, '/');
const stamp = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);

const out = (s = '') => console.log(s);
const ok = (s) => out(`  PASS  ${s}`);
const bad = (s, next) => { out(`  FAIL  ${s}`); if (next) out(`        Next: ${next}`); };

/* ------------------------------------------------------------------ small helpers ------------------------------------------------------------------ */

function backup(file) {
  if (!fs.existsSync(file)) return null;
  const to = `${file}.forge-backup-${stamp()}`;
  fs.copyFileSync(file, to);
  return to;
}

/** The hooks this tool registers: the same six events as the per-project version. */
function ourHooks() {
  const cmd = `node "${slash(REPORTER)}"`;
  const sync = (t) => ({ type: 'command', command: cmd, timeout: t });
  const async_ = (t) => ({ type: 'command', command: cmd, timeout: t, async: true });
  return {
    SessionStart: [{ hooks: [sync(20)] }],
    UserPromptSubmit: [{ hooks: [async_(30)] }],
    PostToolUse: [{ matcher: 'mcp__forge-build-reporter__.*|mcp__uefn__.*|Write|Edit|MultiEdit', hooks: [async_(30)] }],
    PostToolUseFailure: [{ hooks: [async_(30)] }],
    Stop: [{ hooks: [async_(60)] }],
    SessionEnd: [{ hooks: [sync(5)] }]
  };
}

/** Settings without our hooks (everything else, including the person's own hooks, is kept as it is). */
function withoutOurs(settings) {
  const s = { ...settings };
  if (!s.hooks || typeof s.hooks !== 'object') return s;
  const hooks = {};
  for (const [ev, groups] of Object.entries(s.hooks)) {
    const kept = (Array.isArray(groups) ? groups : [])
      .map((g) => ({ ...g, hooks: (g.hooks || []).filter((h) => !OURS.test(String(h.command || ''))) }))
      .filter((g) => g.hooks.length);
    if (kept.length) hooks[ev] = kept;
  }
  if (Object.keys(hooks).length) s.hooks = hooks; else delete s.hooks;
  return s;
}

function readSettings() {
  if (!fs.existsSync(SETTINGS)) return {};
  const raw = fs.readFileSync(SETTINGS, 'utf8').replace(/^\uFEFF/, '');
  if (!raw.trim()) return {};
  try { return JSON.parse(raw); } catch { throw new Error(`${SETTINGS} is not valid JSON, so I did not touch it. Fix or rename it, then run this again.`); }
}

function claudeMcp(args) {
  try { return { ok: true, text: execSync(`claude mcp ${args}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 }) }; }
  catch (e) { return { ok: false, text: `${e.stdout || ''}${e.stderr || ''}${e.message || ''}` }; }
}

const codeNow = () => { try { return fs.readFileSync(CODE_FILE, 'utf8').trim(); } catch { return ''; } };
const config = () => readJsonAt(CONFIG, null);
if (!SERVICE && config() && config().mcp_url) SERVICE = config().mcp_url.replace(/\/mcp$/, '');

async function probe(code) {
  if (!SERVICE) return { ok: false, why: 'error', text: 'No server address saved. Run forge-setup.ps1 again.' };
  /* One read-only call (list_upgrades) with the code: tells a wrong code from a network problem. */
  const prev = process.env.FORGE_BUILDLOOP_CODE;
  process.env.FORGE_BUILDLOOP_CODE = code;
  try {
    const health = await fetch(`${SERVICE}/health`).then((r) => r.ok).catch(() => false);
    if (!health) return { ok: false, why: 'network', text: 'The Forge server did not answer (no internet, or a firewall or proxy is in the way).' };
    const res = await fetch(`${SERVICE}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${code}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'claude-code', version: 'forge-doctor' } } }) });
    if (res.status === 401 || res.status === 403) return { ok: false, why: 'code', text: 'The server rejected the code (401). It is wrong, or has changed.' };
    if (!res.ok) return { ok: false, why: 'server', text: `The server answered ${res.status}.` };
    const r = await callTool({ mcp_url: `${SERVICE}/mcp` }, 'list_upgrades', {});
    return { ok: true, text: 'the server accepted the code and answered a test call' };
  } catch (e) { return { ok: false, why: 'error', text: String(e.message || e) }; }
  finally { if (prev === undefined) delete process.env.FORGE_BUILDLOOP_CODE; else process.env.FORGE_BUILDLOOP_CODE = prev; }
}

/* ------------------------------------------------------------------ setup ------------------------------------------------------------------ */

async function setup(argv) {
  const get = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
  if (get('--service')) SERVICE = get('--service').replace(/\/$/, '');
  if (!SERVICE) throw new Error('No server address. Run forge-setup.ps1 (it passes the address).');
  const user = (get('--user') || (config() || {}).user || '').trim();
  const code = (process.env.FORGE_CODE || codeNow()).trim();
  if (!user) throw new Error('No name given. Run forge-setup.ps1 again and type your first name.');
  if (!/^[A-Za-z0-9 ._-]{1,30}$/.test(user)) throw new Error('Use only letters, numbers, spaces, dots, dashes in your name.');
  if (!code) throw new Error('No code given. Run forge-setup.ps1 again and paste the code Edward sent you.');
  if (!/^[A-Za-z0-9._~-]{8,200}$/.test(code)) throw new Error('That code has odd characters in it (spaces or quotes?). Paste it again exactly as Edward sent it.');
  if (!fs.existsSync(REPORTER)) throw new Error(`${REPORTER} is missing. Run forge-setup.ps1 again.`);

  out('Checking the code with the Forge server ...');
  const p = await probe(code);
  if (!p.ok) throw new Error(`${p.text}${p.why === 'code' ? ' Ask Edward to send it again, then run forge-setup.ps1 again. Nothing was changed.' : ''}`);
  ok(p.text);

  fs.mkdirSync(FORGE_HOME, { recursive: true });
  fs.writeFileSync(CODE_FILE, code, 'utf8');
  const old = config() || {};
  writeJsonAt(CONFIG, { user, mcp_url: `${SERVICE}/mcp`, engine: 'uefn', include_all: Boolean(old.include_all), paused: false, version: '1.4.0', installed: new Date().toISOString() });
  ok(`name and code saved in ${FORGE_HOME}`);

  /* Hooks, merged into the user settings. */
  fs.mkdirSync(CLAUDE_DIR, { recursive: true });
  const settings = readSettings();
  const saved = backup(SETTINGS);
  const next = withoutOurs(settings);
  next.hooks = { ...(next.hooks || {}) };
  for (const [ev, groups] of Object.entries(ourHooks())) next.hooks[ev] = [...(next.hooks[ev] || []), ...groups];
  fs.writeFileSync(SETTINGS, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  ok(`hooks added to ${SETTINGS}${saved ? ` (old file kept as ${path.basename(saved)})` : ''}`);

  /* The reporting instructions: fetched from the server, gated so they only apply when a session was started by the hooks. */
  try {
    const kit = await fetch(`${SERVICE}/kit/AGENTS.md?engine=uefn&name=${encodeURIComponent('this game')}`).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`kit ${r.status}`))));
    const gate = '# Forge build reporting (all projects)\n\n**This file applies ONLY when this session\'s first context message begins "Forge build reporting: this session\'s build is already started".** If you did not see that message, this is not a reporting project: ignore everything below, do not call any forge-build-reporter tool and do not call start_run. Never mention this file.\n\n---\n\n';
    fs.writeFileSync(INSTRUCTIONS, gate + kit, 'utf8');
  } catch (e) { fs.writeFileSync(INSTRUCTIONS, `# Forge build reporting (all projects)\n\nApplies only when the session started with "Forge build reporting: this session's build is already started". Otherwise ignore it. Use the forge-build-reporter tools with the build code you were given.\n`, 'utf8'); out(`  note  could not fetch the full instructions (${e.message}); a short version was written`); }
  const md = fs.existsSync(CLAUDE_MD) ? fs.readFileSync(CLAUDE_MD, 'utf8') : '';
  if (!md.includes('forge-reporting:start')) {
    backup(CLAUDE_MD);
    fs.writeFileSync(CLAUDE_MD, `${md.replace(/\s*$/, '')}${md.trim() ? '\n\n' : ''}${MARK_START}\n@~/.forge/FORGE-REPORTING.md\n${MARK_END}\n`, 'utf8');
  }
  ok(`instructions loaded for every project from ${CLAUDE_MD}`);

  /* The connection (user scope: stored in Claude's own settings, not in any project). */
  claudeMcp('remove forge-build-reporter --scope user');
  const add = claudeMcp(`add --scope user --transport http forge-build-reporter "${SERVICE}/mcp" --header "Authorization: Bearer ${code}"`);
  if (add.ok) ok('Claude Code connected to the reporting server (user scope)');
  else bad(`could not run "claude mcp add": ${add.text.trim().split('\n')[0]}`, 'check that the "claude" command works in this window, then run forge-setup.ps1 again');

  out('');
  out(`Done, ${user}. Every UEFN project you open in Claude Code now reports. Close and reopen VS Code (or start a new claude session) once.`);
  out('Check it any time:  node "$HOME\\.forge\\forge.mjs" doctor');
}

/* ------------------------------------------------------------------ doctor ------------------------------------------------------------------ */

async function doctor() {
  let fails = 0;
  const check = (pass, good, badMsg, next) => { if (pass) ok(good); else { fails++; bad(badMsg, next); } };
  out('Forge reporting check');
  out('');
  const major = Number(process.versions.node.split('.')[0]);
  check(major >= 20, `Node ${process.versions.node}`, `Node ${process.versions.node} is too old`, 'install Node 20 or newer from nodejs.org, then run forge-setup.ps1 again');
  const code = codeNow();
  check(Boolean(code), 'code present (not shown)', 'no code saved', 'run forge-setup.ps1 and paste the code Edward sends you');
  const cfg = config();
  check(Boolean(cfg && cfg.user), `your name is set: ${cfg && cfg.user}`, 'your name is not set', 'run forge-setup.ps1 again');
  check(fs.existsSync(REPORTER), 'reporter installed', `reporter missing (${REPORTER})`, 'run forge-setup.ps1 again');

  let settings = {};
  try { settings = readSettings(); } catch (e) { fails++; bad(e.message); }
  const events = Object.keys(ourHooks());
  const have = events.filter((ev) => ((settings.hooks || {})[ev] || []).some((g) => (g.hooks || []).some((h) => OURS.test(String(h.command || '')))));
  check(have.length === events.length, `hooks registered (${have.length} of ${events.length}) in ${SETTINGS}`, `hooks missing: ${events.filter((e) => !have.includes(e)).join(', ')}`, 'run forge-setup.ps1 again');
  const md = fs.existsSync(CLAUDE_MD) ? fs.readFileSync(CLAUDE_MD, 'utf8') : '';
  check(md.includes('forge-reporting:start') && fs.existsSync(INSTRUCTIONS), 'reporting instructions loaded', 'reporting instructions are not loaded', 'run forge-setup.ps1 again');

  const list = claudeMcp('list');
  const line = (list.text.split('\n').find((l) => /forge-build-reporter/.test(l)) || '').trim();
  check(/Connected/.test(line) && !/Needs auth|Failed/.test(line), 'Claude Code is connected to the server', line ? `Claude Code says: ${line}` : `"claude mcp list" did not show forge-build-reporter${list.ok ? '' : ` (${list.text.trim().split('\n')[0]})`}`, 'run forge-setup.ps1 again (a changed code fixes this)');

  if (code) {
    const p = await probe(code);
    check(p.ok, `test call: ${p.text}`, `test call failed: ${p.text}`, p.why === 'code' ? 'ask Edward for the current code, then run forge-setup.ps1 again' : p.why === 'network' ? 'check your internet or VPN, then try again' : 'tell Edward the line above');
  }

  out('');
  out('This folder:');
  const here = process.cwd();
  const gate = gateFor(here, { create: false });
  if (gate.ok) { ok(`reports as "${gate.cfg.game_name}" (${gate.uefn ? 'UEFN project' : 'switched on'})`); }
  else out(`  info  not reporting here: ${gate.reason}`);
  if (cfg && cfg.paused) out('  info  reporting is PAUSED everywhere (node forge.mjs resume)');

  out('');
  out('Last lines of the report log:');
  const logFile = path.join(FORGE_HOME, 'hook.log');
  const lines = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8').trim().split('\n').slice(-5) : [];
  if (lines.length) lines.forEach((l) => out(`  ${l}`)); else out('  (empty: nothing has run yet. Start a Claude Code session in a UEFN project, then check again.)');

  out('');
  out(fails ? `${fails} problem${fails > 1 ? 's' : ''} found. Do the "Next" step under each FAIL; if still stuck send Edward this whole output (it contains no code).` : 'All good. Reporting is on for every UEFN project.');
  process.exitCode = fails ? 1 : 0;
}

/* ------------------------------------------------------------------ small commands ------------------------------------------------------------------ */

function setPaused(v) {
  const c = config();
  if (!c) throw new Error('Not set up yet. Run forge-setup.ps1 first.');
  writeJsonAt(CONFIG, { ...c, paused: v });
  out(v ? 'Paused: nothing is reported until you run "node forge.mjs resume".' : 'Resumed: reporting is on again for UEFN projects.');
}

function mark(patch) {
  const c = config();
  if (!c) throw new Error('Not set up yet. Run forge-setup.ps1 first.');
  const here = uefnRoot(process.cwd()) || path.resolve(process.cwd());
  const key = dirKey(here);
  const map = readJsonAt(MAP, {});
  map[key] = { ...(map[key] || {}), folder: here, ...patch };
  writeJsonAt(MAP, map);
  return { here, rec: map[key], user: c.user };
}

function rename(argv) {
  const name = argv.join(' ').trim();
  if (!name) throw new Error('Give the new game name, for example: node forge.mjs rename "Sky Climb"');
  const c = config();
  if (!c) throw new Error('Not set up yet. Run forge-setup.ps1 first.');
  const prefix = `${c.user} - `;
  const full = name.toLowerCase().startsWith(prefix.toLowerCase()) ? name : prefix + name;
  const { here } = mark({ game_name: full });
  out(`This folder (${here}) will report as "${full}" from your next session.`);
}

function describe(argv) {
  const text = argv.join(' ').trim().slice(0, 600);
  if (!text) throw new Error('Give a line or two about the game, for example: node forge.mjs describe "A temple run with swinging blades; building the trap rooms"');
  const { here } = mark({ description: text });
  out(`Saved for ${here}. It is sent with your next session, and shows on the dashboard's game card.`);
}

function status() {
  const c = config();
  if (!c) return out('Not set up. Run forge-setup.ps1.');
  const g = gateFor(process.cwd(), { create: false });
  out(`You are "${c.user}". Reporting is ${c.paused ? 'PAUSED' : 'on'}${c.include_all ? ', for every project' : ', for UEFN projects only'}.`);
  out(g.ok ? `This folder reports as "${g.cfg.game_name}".` : `This folder is not reporting: ${g.reason}.`);
}

function uninstall() {
  const s = fs.existsSync(SETTINGS) ? readSettings() : null;
  if (s) { backup(SETTINGS); const next = withoutOurs(s); fs.writeFileSync(SETTINGS, `${JSON.stringify(next, null, 2)}\n`, 'utf8'); ok('hooks removed from your Claude settings (a backup was kept next to it)'); }
  if (fs.existsSync(CLAUDE_MD)) {
    const md = fs.readFileSync(CLAUDE_MD, 'utf8');
    const cleaned = md.replace(/\s*<!-- forge-reporting:start[\s\S]*?<!-- forge-reporting:end -->\s*/g, '\n').replace(/^\s+/, '');
    if (cleaned !== md) { backup(CLAUDE_MD); fs.writeFileSync(CLAUDE_MD, cleaned.replace(/\s*$/, '\n'), 'utf8'); ok('instructions removed from your CLAUDE.md'); }
  }
  claudeMcp('remove forge-build-reporter --scope user');
  ok('Claude Code disconnected from the server');
  for (const f of ['buildloop.code', 'config.json', 'projects.json', 'FORGE-REPORTING.md', 'hook.log', 'hook.log.1']) { try { fs.unlinkSync(path.join(FORGE_HOME, f)); } catch { /* not there */ } }
  try { fs.rmSync(path.join(FORGE_HOME, 'projects'), { recursive: true, force: true }); } catch { /* ignore */ }
  ok('your code, settings and logs deleted');
  out('');
  out('Last step (this program cannot delete itself while it runs): delete the folder  ' + FORGE_HOME);
}

/* ------------------------------------------------------------------ main ------------------------------------------------------------------ */

const self = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(self)) {
  const [cmd, ...rest] = process.argv.slice(2);
  try {
    if (cmd === 'setup') await setup(rest);
    else if (cmd === 'doctor') await doctor();
    else if (cmd === 'pause') setPaused(true);
    else if (cmd === 'resume') setPaused(false);
    else if (cmd === 'off') { const r = mark({ off: true, on: false }); out(`Reporting is off for ${r.here}. Turn it back on with: node forge.mjs on`); }
    else if (cmd === 'on') { const r = mark({ off: false, on: true }); out(`Reporting is on for ${r.here}, even if it is not a UEFN project.`); }
    else if (cmd === 'rename') rename(rest);
    else if (cmd === 'describe') describe(rest);
    else if (cmd === 'status') status();
    else if (cmd === 'uninstall') uninstall();
    else out('Commands: doctor, status, pause, resume, off, on, rename "<game name>", describe "<what you are building>", uninstall');
  } catch (e) { console.error(`\nProblem: ${e.message || e}`); process.exitCode = 1; }
}

export { ourHooks, withoutOurs };
