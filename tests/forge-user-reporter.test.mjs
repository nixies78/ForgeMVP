/**
 * The user-level build reporter (buildloop/kit/user, 2026-12-17): one install covers every project, only UEFN projects report,
 * the game name defaults from the folder and is remembered in the user's folder, and nothing is written into a project.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-user-'));
process.env.FORGE_HOME = path.join(tmp, 'home', '.forge');
fs.mkdirSync(process.env.FORGE_HOME, { recursive: true });
delete process.env.CLAUDE_PROJECT_DIR; // set in Claude's own shell; the test passes the folder itself
const rep = await import('../buildloop/kit/user/forge-report.mjs');
const cli = await import('../buildloop/kit/user/forge.mjs');
const cfg = (extra = {}) => fs.writeFileSync(path.join(process.env.FORGE_HOME, 'config.json'), JSON.stringify({ user: 'Sam', mcp_url: 'http://x/mcp', ...extra }));
const project = (name, uefn = true) => {
  const d = path.join(tmp, 'projects', name);
  fs.mkdirSync(path.join(d, 'Content', 'deep'), { recursive: true });
  if (uefn) fs.writeFileSync(path.join(d, `${name}.uefnproject`), '{}');
  return d;
};
const snapshot = (d) => fs.readdirSync(d, { recursive: true }).sort().join('|');

test('before setup nothing reports', () => {
  assert.equal(rep.gateFor(project('Sky Climb')).ok, false);
});

test('a UEFN project reports as "<name> - <folder>" and the name is remembered in the user folder, not the project', () => {
  cfg();
  const d = project('Sky Climb');
  const before = snapshot(d);
  const g = rep.gateFor(d);
  assert.equal(g.ok, true);
  assert.equal(g.cfg.game_name, 'Sam - Sky Climb');
  assert.match(g.cfg.game_id, /^G-[A-Z0-9]{8}$/);
  assert.equal(rep.gateFor(d).cfg.game_id, g.cfg.game_id, 'the same folder keeps its game id');
  assert.equal(snapshot(d), before, 'nothing is written into the project');
  assert.ok(fs.existsSync(path.join(process.env.FORGE_HOME, 'projects.json')));
});

test('the gate carries the person and the description for the dashboard (reporter, what is being built)', () => {
  cfg();
  const d = project('Described');
  const key = Object.keys(rep.readJsonAt(path.join(process.env.FORGE_HOME, 'projects.json'), {}))[0];
  const g = rep.gateFor(d);
  assert.equal(g.cfg.reporter, 'Sam');
  const map = rep.readJsonAt(path.join(process.env.FORGE_HOME, 'projects.json'), {});
  const k = Object.keys(map).find((x) => x !== key) || Object.keys(map)[0];
  rep.writeJsonAt(path.join(process.env.FORGE_HOME, 'projects.json'), { ...map, [k]: { ...map[k], description: 'An obby on islands.' } });
  assert.equal(rep.gateFor(d).cfg.description, 'An obby on islands.');
});

test('the .uefnproject file is found from a subfolder, and the subfolder shares the game', () => {
  const d = project('Deep Game');
  const sub = path.join(d, 'Content', 'deep');
  assert.equal(rep.uefnRoot(sub), path.resolve(d));
  assert.equal(rep.gateFor(rep.projectDir({ cwd: sub })).cfg.game_id, rep.gateFor(d).cfg.game_id);
});

test('a folder that is not a UEFN project does not report unless switched on or include_all is set', () => {
  const d = project('Notes', false);
  assert.equal(rep.gateFor(d).ok, false);
  assert.match(rep.gateFor(d).reason, /not a UEFN project/);
  cfg({ include_all: true });
  assert.equal(rep.gateFor(d).ok, true);
  cfg();
});

test('pause, opt-out and the environment variable stop reporting', () => {
  const d = project('Pausable');
  cfg({ paused: true });
  assert.match(rep.gateFor(d).reason, /paused/);
  cfg();
  const key = rep.dirKey(d);
  const map = rep.readJsonAt(path.join(process.env.FORGE_HOME, 'projects.json'), {});
  rep.writeJsonAt(path.join(process.env.FORGE_HOME, 'projects.json'), { ...map, [key]: { off: true } });
  assert.match(rep.gateFor(d).reason, /switched off/);
  rep.writeJsonAt(path.join(process.env.FORGE_HOME, 'projects.json'), map);
  process.env.FORGE_REPORTING = 'off';
  assert.match(rep.gateFor(d).reason, /FORGE_REPORTING/);
  delete process.env.FORGE_REPORTING;
  assert.equal(rep.gateFor(d).ok, true);
});

test('a project that has the old per-project reporter is left to it (no double reporting)', () => {
  const d = project('Legacy');
  fs.mkdirSync(path.join(d, '.claude', 'hooks'), { recursive: true });
  fs.writeFileSync(path.join(d, '.claude', 'hooks', 'forge-report.mjs'), '//');
  assert.match(rep.gateFor(d).reason, /old per-project reporter/);
});

test('an override name in the project keeps the person\'s prefix', () => {
  const d = project('Named');
  fs.mkdirSync(path.join(d, '.forge'));
  fs.writeFileSync(path.join(d, '.forge', 'config.json'), JSON.stringify({ game_name: 'Cool Name' }));
  assert.equal(rep.gateFor(d).cfg.game_name, 'Sam - Cool Name');
});

test('the hooks merge keeps the person\'s own hooks and removes only ours', () => {
  const ours = cli.ourHooks();
  assert.deepEqual(Object.keys(ours).sort(), ['PostToolUse', 'PostToolUseFailure', 'SessionEnd', 'SessionStart', 'Stop', 'UserPromptSubmit']);
  const mine = { theme: 'dark', hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo mine' }] }, ...ours.Stop] } };
  const cleaned = cli.withoutOurs(mine);
  assert.equal(cleaned.theme, 'dark');
  assert.deepEqual(cleaned.hooks, { Stop: [{ hooks: [{ type: 'command', command: 'echo mine' }] }] });
  assert.equal(cli.withoutOurs({ hooks: ours }).hooks, undefined);
});
