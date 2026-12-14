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
    for (const f of ['AGENTS.md', 'CLAUDE.md', 'GDD.md', 'TECH-SPEC.md', 'REVIEW.md', 'PLAYTEST.md', 'ED-STEPS.md', 'game.json', 'uefn-pack/PACK.md', 'uefn-pack/templates/fg_game_manager.verse']) assert.ok(fs.existsSync(path.join(out, f)), `${id}: ${f}`);
    const agents = fs.readFileSync(path.join(out, 'AGENTS.md'), 'utf8');
    assert.ok(!/\{\{[A-Z_]+\}\}/.test(agents), `${id}: every placeholder in the kit is filled`);
    assert.match(agents, /G-TEST0000/);
    assert.match(fs.readFileSync(path.join(out, 'TECH-SPEC.md'), 'utf8'), /fg_game_manager_component/);
    assert.match(fs.readFileSync(path.join(out, 'GDD.md'), 'utf8'), /Corrections from the creator/);
    fs.rmSync(out, { recursive: true, force: true });
  }
});
