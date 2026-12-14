/**
 * Tuning check for a trial file anywhere on disk (tools/arch-tuning.mjs only reads tests/).
 *   node support/architecture-review/cheap-trial/tools/tuning.mjs <path-to-game.json>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tuningProblems, contentFor, statsFor } from '../../../../public/js/architecture/explorer.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const arch = JSON.parse(fs.readFileSync(path.join(root, 'public/data/architecture/core.json'), 'utf8'));
const g = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const problems = tuningProblems(arch, g);
const tables = contentFor(arch, g);
const tuned = tables.filter((t) => t.tuned);
console.log(`${g.id}: ${tuned.length} of ${tables.length} content tables tuned, ${problems.length} problem(s)`);
problems.forEach((p) => console.log(`  PROBLEM ${p.table}${p.row != null ? ` / ${p.row}` : ''}: ${p.text}`));
const missing = tables.filter((t) => !t.tuned).map((t) => t.id);
if (missing.length) console.log(`  not tuned: ${missing.join(', ')}`);
process.exit(problems.length || missing.length ? 1 : 0);
