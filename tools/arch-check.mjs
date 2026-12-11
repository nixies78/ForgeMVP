/**
 * arch-check.mjs - checks one game's instance of Forge's game architecture (or all of them) from the command line.
 *
 *   node tools/arch-check.mjs public/data/architecture/tests/tetris.json   check one game, print the result
 *   node tools/arch-check.mjs --all                                        check every game in tests/, store each
 *                                                                          result in its file and rebuild index.json
 *
 * A game instance names the modules it switches on, the rules it picks, per-game lifetime changes, extra
 * capabilities and its extensions (see public/js/architecture/check.js). The stored result ("checker") is what
 * public/architecture-tests.html shows next to the game's review. Exit code 1 if any game breaks a rule.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkInstance } from '../public/js/architecture/check.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'public', 'data', 'architecture', 'tests');
const arch = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'architecture', 'core.json'), 'utf8'));

function run(file, store) {
  const inst = JSON.parse(fs.readFileSync(file, 'utf8'));
  const r = checkInstance(arch, inst);
  const checker = {
    modelVersion: arch.version,
    errors: r.errors, warnings: r.warnings, notes: r.notes,
    modules: r.modules, systems: r.active, capabilities: r.capabilities,
    usedSystems: r.usedSystems, totalSystems: r.totalSystems, usedPercent: r.usedPercent,
    usedModules: r.usedModules, totalModules: r.totalModules,
    extensionCount: r.extensionCount, extensionSystems: r.extensionSystems,
    scenarios: r.scenarios || []
  };
  if (store) fs.writeFileSync(file, `${JSON.stringify({ ...inst, checker }, null, 2)}\n`);
  return { inst, checker };
}

function print({ inst, checker: c }) {
  console.log(`\n${inst.name} (${inst.engine}): ${c.errors.length} errors, ${c.warnings.length} warnings, ${c.notes.length} notes`);
  console.log(`  ${c.usedModules}/${c.totalModules} modules, ${c.usedSystems}/${c.totalSystems} model systems (${c.usedPercent}%), ${c.extensionCount} extensions`);
  c.errors.forEach((e) => console.log(`  ERROR   [${e.rule}] ${e.text}`));
  c.warnings.forEach((e) => console.log(`  WARNING [${e.rule}] ${e.text}`));
  c.notes.forEach((e) => console.log(`  note    [${e.rule}] ${e.text}`));
}

const args = process.argv.slice(2);
let bad = 0;
if (args[0] === '--all') {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !['index.json', 'summary.json'].includes(f)).sort();
  const index = [];
  files.forEach((f) => {
    const res = run(path.join(dir, f), true);
    print(res);
    if (res.checker.errors.length) bad += 1;
    index.push(f.replace(/\.json$/, ''));
  });
  fs.writeFileSync(path.join(dir, 'index.json'), `${JSON.stringify({ modelVersion: arch.version, games: index }, null, 2)}\n`);
  console.log(`\n${files.length} games checked; ${bad} with errors. Index: public/data/architecture/tests/index.json`);
} else if (args[0]) {
  const res = run(path.resolve(args[0]), args.includes('--write'));
  print(res);
  if (res.checker.errors.length) bad = 1;
} else {
  console.log('Usage: node tools/arch-check.mjs <instance.json> [--write] | --all');
}
process.exit(bad ? 1 : 0);
