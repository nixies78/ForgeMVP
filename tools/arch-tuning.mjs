/**
 * arch-tuning.mjs - checks the real numbers (the "tuning" block) of one test game, or all of them.
 *
 *   node tools/arch-tuning.mjs kingdom-rush     one game: problems, which tables have numbers, and each tuned row's
 *                                              stats at a glance (health, speed, damage), as the explorer shows them
 *   node tools/arch-tuning.mjs --all            every game: a line each; exit code 1 if any has problems
 *
 * The tuning block is { "tuning": { "EntityDefs": [rows], "MovementDefs": [rows], ... } } in the game's file in
 * public/data/architecture/tests/. The checks are tuningProblems in public/js/architecture/explorer.js.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tuningProblems, contentFor, statsFor } from '../public/js/architecture/explorer.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'public', 'data', 'architecture', 'tests');
const arch = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'architecture', 'core.json'), 'utf8'));
const load = (id) => JSON.parse(fs.readFileSync(path.join(dir, `${id.replace(/\.json$/, '')}.json`), 'utf8'));
const ids = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !['index.json', 'summary.json'].includes(f)).map((f) => f.slice(0, -5));

function report(id, full) {
  const g = load(id);
  const problems = tuningProblems(arch, g);
  const tables = contentFor(arch, g);
  const tuned = tables.filter((t) => t.tuned);
  const extra = Object.keys(g.tuning || {}).filter((k) => !tables.some((t) => t.id === k));
  console.log(`${id}: ${tuned.length} of ${tables.length} content tables tuned${extra.length ? ` (+ ${extra.join(', ')})` : ''}, ${problems.length} problem(s)`);
  if (!full) return problems.length;
  problems.forEach((p) => console.log(`  PROBLEM ${p.table}${p.row != null ? ` / ${p.row}` : ''}: ${p.text}`));
  const missing = tables.filter((t) => !t.tuned).map((t) => t.id);
  if (missing.length) console.log(`  not tuned: ${missing.join(', ')}`);
  tuned.forEach((t) => {
    console.log(`  ${t.id} (${t.rows.length})`);
    t.rows.forEach((r) => {
      const s = statsFor(arch, g, t.id, r);
      if (s.length) console.log(`    ${Object.values(r)[0]}: ${s.map(([k, v]) => `${k} ${v}`).join(', ')}`);
    });
  });
  return problems.length;
}

const arg = process.argv[2];
if (!arg) { console.log('usage: node tools/arch-tuning.mjs <game-id> | --all'); process.exit(2); }
const bad = arg === '--all' ? ids.reduce((n, id) => n + report(id, false), 0) : report(arg, true);
process.exit(bad ? 1 : 0);
