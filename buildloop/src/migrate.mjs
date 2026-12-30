/**
 * migrate.mjs - applies buildloop/migrations/*.sql, in file-name order, each once.
 *   DATABASE_URL=postgres://... node buildloop/src/migrate.mjs
 * Also exports a table-by-table JSON export and import (see MIGRATION.md):
 *   node buildloop/src/migrate.mjs export <folder>     one <table>.json per table
 *   node buildloop/src/migrate.mjs import <folder>     loads them into an empty, migrated database
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPgStore } from './pg-store.mjs';
import { TABLES } from './schema.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations');
/* Parents before children, so an import never breaks a foreign key. */
const ORDER = ['games', 'builds', 'stages', 'problems', 'assets', 'asset_requests', 'feedback', 'change_log', 'library_assets', 'library_events', 'upgrades', 'reviews', 'reports', 'auth_events', 'human_inputs', 'change_requests', 'problem_sorts', 'problem_causes', 'problem_links', 'fix_marks', 'game_merges', 'screenshots', 'screenshot_blobs'];

export async function migrate(store) {
  await store.pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const done = new Set((await store.pool.query('SELECT version FROM schema_migrations')).rows.map((r) => r.version));
  const applied = [];
  for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(file)) continue;
    await store.pool.query('BEGIN');
    try {
      await store.pool.query(fs.readFileSync(path.join(DIR, file), 'utf8'));
      await store.pool.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
      await store.pool.query('COMMIT');
      applied.push(file);
    } catch (e) {
      await store.pool.query('ROLLBACK');
      throw e;
    }
  }
  return applied;
}

export async function exportAll(store, folder) {
  fs.mkdirSync(folder, { recursive: true });
  for (const t of ORDER) fs.writeFileSync(path.join(folder, `${t}.json`), JSON.stringify(await store.list(t, {}, { limit: 5000 }), null, 1));
}

export async function importAll(store, folder) {
  for (const t of ORDER) {
    const file = path.join(folder, `${t}.json`);
    if (!fs.existsSync(file)) continue;
    for (const row of JSON.parse(fs.readFileSync(file, 'utf8'))) await store.insert(t, row);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const store = await createPgStore();
  try {
    const [cmd, folder] = process.argv.slice(2);
    if (cmd === 'export' && folder) await exportAll(store, folder);
    else if (cmd === 'import' && folder) await importAll(store, folder);
    else console.log('applied:', (await migrate(store)).join(', ') || 'nothing new');
  } finally {
    await store.close();
  }
}
void TABLES;
