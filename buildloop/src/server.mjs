/**
 * server.mjs - starts the build feedback loop service. Everything comes from the environment:
 *   PORT                      (default 8811 locally, see Hub/ports.md; Cloud Run sets it)
 *   BUILDLOOP_STORE           pg (default when DATABASE_URL is set) or memory (nothing kept; for trying it out)
 *   DATABASE_URL              a PostgreSQL connection string
 *   BUILDLOOP_TEAM_CODES      one or more team codes, comma separated, at least 8 characters each
 *   BUILDLOOP_REVOKED_KEYS    optional: reporting keys to switch off, comma separated (a key id, or name:<Name>)
 *   BUILDLOOP_VIEW_CODES      optional short shared codes, comma separated, for the pages (read builds, library, upgrades;
 *                             add to and update the upgrades log). Never in the repo: set on the service.
 *   PGHOST, PGUSER, PGPASSWORD, PGDATABASE   the usual libpq variables, used instead of DATABASE_URL (Cloud Run: PGHOST is the /cloudsql/ socket)
 *   BUILDLOOP_AUTO_MIGRATE    1 = apply any new migrations when the service starts (safe to repeat)
 *   DASHBOARD_PIN             the PIN for the dashboard sign-in (else SITE_PIN, the Forge site's own). Never in the repo: set from a secret.
 *   BUILDLOOP_PUBLIC_URL      the address people reach it at (for the feedback link and the kit); else taken from the request
 */
import http from 'node:http';
import { createApp } from './app.mjs';
import { createMemoryStore } from './memory-store.mjs';

const useMemory = process.env.BUILDLOOP_STORE === 'memory' || (!process.env.DATABASE_URL && process.env.BUILDLOOP_STORE !== 'pg');
let store;
if (useMemory) {
  store = createMemoryStore();
  console.log('Build loop: using the in-memory store (nothing is kept). Set DATABASE_URL for Postgres.');
} else {
  const { createPgStore } = await import('./pg-store.mjs');
  store = await createPgStore();
  if (process.env.BUILDLOOP_AUTO_MIGRATE === '1') {
    const { migrate } = await import('./migrate.mjs');
    const applied = await migrate(store);
    console.log(`Build loop: migrations applied: ${applied.join(', ') || 'none new'}`);
  }
}
const app = createApp({
  store,
  teamCodes: String(process.env.BUILDLOOP_TEAM_CODES || '').split(',').map((s) => s.trim()).filter(Boolean),
  revokedKeys: String(process.env.BUILDLOOP_REVOKED_KEYS || '').split(',').map((x) => x.trim()).filter(Boolean),
  viewCodes: String(process.env.BUILDLOOP_VIEW_CODES || '').split(',').map((s) => s.trim()).filter(Boolean),
  publicUrl: process.env.BUILDLOOP_PUBLIC_URL || '',
  dashboardPin: process.env.DASHBOARD_PIN || process.env.SITE_PIN || ''
});
const port = Number(process.env.PORT) || 8811;
try { const merged = await app.autoMergeGames(); if (merged.length) console.log(`Build loop: merged ${merged.length} duplicate game(s)`); } catch (e) { console.log('Build loop: game merge skipped:', e.message); }
http.createServer((req, res) => { app.handle(req, res); }).listen(port, process.env.HOST || '127.0.0.1', () => console.log(`Build loop listening on port ${port}`));
