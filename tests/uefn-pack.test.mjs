/**
 * The UEFN engine pack (buildloop/kit/packs/uefn) and the pilot kit maker (tools/pilot-kit.mjs), 2026-12-14.
 * Static checks only: the Verse templates are not compiled here (that needs UEFN).
 *
 * Run:  node tests/uefn-pack.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeKit } from '../tools/pilot-kit.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packDir = path.join(root, 'buildloop', 'kit', 'packs', 'uefn');
const pack = JSON.parse(fs.readFileSync(path.join(packDir, 'pack.json'), 'utf8'));
const templates = Object.keys(pack.templates);
const read = (f) => fs.readFileSync(path.join(packDir, 'templates', f), 'utf8');

test('the pack lists only files that exist, and every template says its pack version', () => {
  for (const f of ['PACK.md', 'API.md', 'REVIEW.md']) assert.ok(fs.existsSync(path.join(packDir, f)), f);
  assert.deepEqual(fs.readdirSync(path.join(packDir, 'templates')).sort(), templates.slice().sort());
  for (const f of templates) assert.match(read(f), new RegExp(`uefn-pack ${pack.version.replace(/\./g, '\\.')}`), `${f} names uefn-pack ${pack.version}`);
  assert.match(fs.readFileSync(path.join(packDir, 'PACK.md'), 'utf8'), new RegExp(`uefn-pack ${pack.version.replace(/\./g, '\\.')}`));
});

test('no template imports both SpatialMath modules, and Scene Graph components are final_super', () => {
  for (const f of templates) {
    const s = read(f);
    const both = s.includes('using { /Verse.org/SpatialMath }') && s.includes('using { /UnrealEngine.com/Temporary/SpatialMath }');
    assert.ok(!both, `${f} imports both SpatialMath modules`);
    for (const m of s.matchAll(/^(\w+)<public> := class(<[^>]*>)?\(component\):/gm)) assert.equal(m[2], '<final_super>', `${m[1]} needs <final_super>`);
    assert.ok(!/\t/.test(s), `${f}: Verse templates indent with spaces`);
  }
});

test('every class or function a template uses from another template is defined in one of them', () => {
  const all = templates.map(read).join('\n');
  const code = all.replace(/"[^"\n]*"/g, '""').replace(/#.*$/gm, '');
  for (const name of code.match(/\bfg_[A-Za-z_]+\b/g)) {
    if (/_prefab$|_tag$/.test(name)) continue; // made in the editor, or by the game
    assert.ok(new RegExp(`^\\s*${name}(<[^>]*>)*( :=|\\()`, 'm').test(all), `${name} is defined`);
  }
});

test('each pilot walks the guide at jam depth and gets a full kit', async () => {
  for (const id of ['coin-rush', 'tile-drop']) {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), `pilot-${id}-`));
    const r = await makeKit(path.join(root, 'support', 'pilot', `${id}.json`), { out, gameId: 'G-TEST0000' });
    assert.ok(r.walked.length <= 14, `${id}: a jam answers a handful of pages (${r.walked.length})`);
    for (const f of ['.claude/settings.json', '.claude/hooks/forge-report.mjs', '.forge/config.json', 'AGENTS.md', 'CLAUDE.md', 'GDD.md', 'TECH-SPEC.md', 'REVIEW.md', 'PLAYTEST.md', 'ED-STEPS.md', 'game.json', 'uefn-pack/PACK.md', 'uefn-pack/templates/fg_game_manager.verse']) assert.ok(fs.existsSync(path.join(out, f)), `${id}: ${f}`);
    const agents = fs.readFileSync(path.join(out, 'AGENTS.md'), 'utf8');
    assert.ok(!/\{\{[A-Z_]+\}\}/.test(agents), `${id}: every placeholder in the kit is filled`);
    assert.match(agents, /G-TEST0000/);
    assert.match(fs.readFileSync(path.join(out, 'TECH-SPEC.md'), 'utf8'), /fg_game_manager_component/);
    assert.match(fs.readFileSync(path.join(out, 'GDD.md'), 'utf8'), /Corrections from the creator/);
    fs.rmSync(out, { recursive: true, force: true });
  }
});

test('the production pilots walk the guide at production depth and their kits carry the production documents', async () => {
  for (const [id, words] of [['coin-rush-pro', /golden bell/], ['bellreach', /golden bell/]]) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), `pilot-${id}-`));
  const r = await makeKit(path.join(root, 'support', 'pilot', `${id}.json`), { out, gameId: 'G-TEST0000' });
  assert.ok(r.walked.length > 30, `production depth asks most pages (${r.walked.length})`);
  assert.equal(r.record.gameTypeKey, 'platforming_parkour');
  const docs = ['ART-DIRECTION.md', 'ASSETS.md', 'AUDIO-FX.md', 'LEVEL-DESIGN.md', 'QUALITY-GATE.md', 'UI-AND-LOBBY.md'];
  for (const f of docs) assert.ok(fs.existsSync(path.join(out, f)), f);
  const agents = fs.readFileSync(path.join(out, 'AGENTS.md'), 'utf8');
  assert.match(agents, /QUALITY-GATE\.md` is what "done" means/);
  assert.ok(!agents.includes('\\`'), 'no stray escaped backticks in AGENTS.md');
  assert.match(fs.readFileSync(path.join(out, 'ED-STEPS.md'), 'utf8'), /production build/);
  const gdd = fs.readFileSync(path.join(out, 'GDD.md'), 'utf8');
  assert.match(gdd, /Screens and mock-ups/, 'production depth has the screens chapter');
  assert.match(gdd, words, 'the creator\'s look words reach the document');
  // Every template the tech spec names exists in the pack.
  const pilot = JSON.parse(fs.readFileSync(path.join(root, 'support', 'pilot', `${id}.json`), 'utf8'));
  for (const c of pilot.tech.components) if (c.template) assert.ok(fs.existsSync(path.join(out, 'uefn-pack', 'templates', c.template)), c.template);
  // Every asset path in the asset list is written as a full content path.
  for (const m of fs.readFileSync(path.join(out, 'ASSETS.md'), 'utf8').matchAll(/`(\/[A-Za-z_]+\/[^`]+)`/g)) assert.ok(!/\s/.test(m[1]), m[1]);
  fs.rmSync(out, { recursive: true, force: true });
  }
});

test('the asset seed catalogue: every entry has a path, kind, theme and source', () => {
  const seed = JSON.parse(fs.readFileSync(path.join(root, 'support', 'assets', 'fortnite-library-seed.json'), 'utf8'));
  assert.ok(seed.entries.length >= 30);
  const paths = new Set();
  for (const e of seed.entries) {
    assert.match(e.path, /^\/[A-Za-z0-9_]+\/\S+$/, e.path);
    assert.ok(e.kind && e.theme && e.source && e.caption, e.path);
    assert.ok(!paths.has(e.path), `duplicate ${e.path}`);
    paths.add(e.path);
  }
});

test('the reporting hooks: settings use only known events, and the transcript reader counts models, tokens and waits', async () => {
  const { hookSettings } = await import('../tools/pilot-kit.mjs');
  const { transcriptMetrics, kindOf, sourceOf } = await import('../buildloop/kit/hooks/forge-report.mjs');
  const known = ['SessionStart', 'UserPromptSubmit', 'PostToolUse', 'PostToolUseFailure', 'Stop', 'SessionEnd'];
  const s = hookSettings();
  assert.deepEqual(Object.keys(s.hooks).sort(), known.slice().sort());
  assert.ok(!s.hooks.SessionStart[0].hooks[0].async, 'SessionStart waits: the agent needs the build code');
  assert.ok(s.hooks.UserPromptSubmit[0].hooks[0].async, 'reporting a follow-up never slows the person down');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-hook-'));
  const file = path.join(dir, 't.jsonl');
  const at = (sec) => new Date(Date.UTC(2026, 11, 14, 10, 0, sec)).toISOString();
  fs.writeFileSync(file, [
    { type: 'user', timestamp: at(0), message: { content: 'build it' }, version: '2.1.345' },
    { type: 'assistant', timestamp: at(10), message: { model: 'claude-x', usage: { input_tokens: 5, output_tokens: 7, cache_read_input_tokens: 100 }, content: [{ type: 'tool_use', name: 'Write', input: { file_path: 'C:/p/Content/Forge/fg_util.verse' } }] } },
    { type: 'user', timestamp: at(11), message: { content: [{ type: 'tool_result', is_error: true, content: 'boom' }] } },
    { type: 'assistant', timestamp: at(20), message: { model: 'claude-y', usage: { output_tokens: 3 }, content: [] } },
    { type: 'user', timestamp: at(50), message: { content: 'it broke' } },
    { type: 'assistant', timestamp: at(55), message: { model: 'claude-x', usage: {}, content: [] } }
  ].map((x) => JSON.stringify(x)).join('\n'));
  const m = transcriptMetrics(file);
  assert.deepEqual(m.models, { 'claude-x': 2, 'claude-y': 1 });
  assert.equal(m.tokens.output, 10);
  assert.equal(m.prompts, 2);
  assert.equal(m.tool_errors, 1);
  assert.equal(m.working_seconds, 25, '20 s on the first message, 5 on the second');
  assert.equal(m.waiting_seconds, 30, 'from the last answer to the next message');
  assert.deepEqual(m.verse_files_written, ['fg_util.verse']);
  assert.equal(m.claude_code_version, '2.1.345');
  assert.equal(kindOf('Forge/SM_Coin.uasset'), 'model');
  assert.equal(kindOf('Forge/fg_coin_prefab.uasset'), 'prefab');
  assert.equal(sourceOf('Imports/coin.fbx'), 'source:imported-file');
  fs.rmSync(dir, { recursive: true, force: true });
});
