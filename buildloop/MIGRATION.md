# Build feedback loop: running it, and moving it to Epic's hosting later

This service is built to be moved. The pilot may run on a personal Google Cloud project; the data is not secret, but it is
test data, and it should end up on Epic's hosting once the MCP reporting server is signed off.

## What makes it portable

- **Plain PostgreSQL.** No extensions, no cloud-specific features. The schema is `migrations/001_init.sql`, applied in file
  order by `node src/migrate.mjs`. Add changes as `002_...sql`, never edit an applied file.
- **All configuration is environment variables**, nothing hard-coded: `DATABASE_URL`, `BUILDLOOP_TEAM_CODES`,
  `BUILDLOOP_PUBLIC_URL`, `PORT`, `HOST`, `BUILDLOOP_STORE`.
- **One small store interface** (`insert`, `get`, `update`, `list`, `close`) with two implementations, `memory-store.mjs` and
  `pg-store.mjs`. Nothing else touches the database. File storage for assets will sit behind the same kind of interface
  (a `storage_uri` column holds an address; the bucket can change without a schema change).
- **One container, no framework.** A Node service whose only dependency is `pg`.
- **The data stays out of the public repository.** Only code and the empty schema are committed.

## Run it locally

```
cd buildloop
npm install                         # installs pg (only needed for a real database)
set BUILDLOOP_TEAM_CODES=choose-a-long-code
set BUILDLOOP_STORE=memory          # nothing is kept: for trying it out
node src/server.mjs                 # http://127.0.0.1:8811  (the port is listed in Hub/ports.md)
```

With a database:

```
set DATABASE_URL=<a PostgreSQL connection string>
node src/migrate.mjs                # creates the tables
node src/server.mjs
```

Tests need no database: `node tests/buildloop.test.mjs` (also part of the repo's `npm test`).

The pg store has not yet been run against a real PostgreSQL (none was installed on the machine that wrote it). Before the
pilot, run the migration and one full build against a real database.

## Moving to Epic's hosting

1. Stand up PostgreSQL on the new host (any recent version) and a container host for the service.
2. Run the migrations against the new, empty database: `DATABASE_URL=<new> node src/migrate.mjs`.
3. Stop writes (turn the pilot service off, or change its team code) so nothing is added during the move.
4. Export from the pilot, one JSON file per table, parents first:
   `DATABASE_URL=<old> node src/migrate.mjs export ./export`
   (`pg_dump --data-only --inserts` works too.)
5. Import into the new database: `DATABASE_URL=<new> node src/migrate.mjs import ./export`.
   Rows are inserted in foreign-key order, into an empty database.
6. Copy any asset files from the old bucket to the new storage, and update `assets.storage_uri` to the new addresses.
7. Set `BUILDLOOP_PUBLIC_URL` and the team codes on the new service, point the build kit (`/kit/AGENTS.md`) at the new
   address, and tell the people building. Every old feedback link (`feedback.html?code=...`) keeps working only if the
   same address is kept or redirected.
8. Check: `/health`, one build through the six tools, the builds list showing the imported rows.

Anything that must change in the new environment is a setting, not code: the connection string, the team codes, the public
address, and (later) the storage location.

## Asset library (tools 1.1.0, 14 Dec 2026)

Adds `migrations/002_asset_library.sql` (tables `library_assets`, `library_events`), two MCP tools (`add_library_asset`,
`report_library_asset`), a wider `find_asset`, the team-gated `/api/library*` routes and the `/library.html` page. How the
library works and how to keep it up: `support/assets/README.md`.

To put it live on the pilot:

1. From the repository root, on a machine with gcloud signed in to the pilot project:
   `gcloud run deploy forge-buildloop --source buildloop/ --region us-central1` (the service keeps its settings and secrets).
   `BUILDLOOP_AUTO_MIGRATE=1` applies 002 when the new revision starts. Cloud Run moves traffic once the new revision is
   healthy, so a build that is reporting at the time loses nothing: the six existing tools keep their names and arguments,
   and a session made on the old revision still works (only its harness name is not remembered).
2. Check: `/health` shows `"tools":"1.1.0","library":"1.0.0"`.
3. Load the seed: `node tools/asset-library.mjs import`, then `node tools/asset-library.mjs stats` (43 entries, 37 verified).
4. Record it: `/api/changes` with component `tools`, version `1.1.0` (and `kit` `1.1.0`), so builds after it can be told apart.

Moving hosts: the library tables are in the export and import order, after the build tables.

## Upgrades log, run reviews and the view code (tools 1.2.0, kit 1.2.0, hooks 1.2.0, 15 Dec 2026)

Adds `migrations/003_upgrades_and_reviews.sql` (tables `upgrades`, `reviews`), three MCP tools (`list_upgrades`,
`suggest_upgrade`, `record_review`), `report_problem` arguments that link a problem to an upgrade, the `/api/upgrades*`
routes, and two pages: `/runs.html` (runs side by side: rating, time by activity, problems, assets) and `/upgrades.html`.
A stage logged only as `done` is now timed from the end of the stage before. The reporting hooks (1.2.0, copied into each
game by `tools/pilot-kit.mjs`) infer stages from the editor calls, record library assets placed in the level, and add
minutes by activity to the session metrics.

**The view code.** `BUILDLOOP_VIEW_CODES` (comma separated, any length) opens the pages' data: reading builds, the
library and the upgrades log, and adding to or updating the log. It does not open `/mcp`, imports or registrations, which
keep the team code. It is a low-security shared code by choice (the data is not private); wrong codes are still slowed
down. Set it on the service, never in the repository.

To put it live on the pilot (with the 1.1.0 asset library, if that is not live yet: the same deploy does both):

1. From the repository root, on a machine with gcloud signed in to the pilot project:
   `gcloud run deploy forge-buildloop --source buildloop/ --region us-central1 --update-env-vars BUILDLOOP_VIEW_CODES=<the code>`
   (`BUILDLOOP_AUTO_MIGRATE=1` applies 002 and 003 when the new revision starts; the existing tools keep their names
   and arguments).
2. Check: `/health` shows `"tools":"1.2.0"`.
3. Load the starting upgrades: `node tools/upgrades.mjs import`, then `node tools/upgrades.mjs list` (26 entries).
4. Record it: `/api/changes` with component `tools`, version `1.2.0` (and `kit` `1.2.0`).
5. Copy `buildloop/kit/hooks/forge-report.mjs` into any game folder made before this (`.claude/hooks/`), and widen its
   PostToolUse matcher to `mcp__forge-build-reporter__.*|mcp__uefn__.*|Write|Edit|MultiEdit`; new kits have both.

Until then, `node tools/build-watch.mjs` serves both pages locally (no code asked), showing the seed in place of the log.

## What is not decided yet

- Where asset files will live (the `storage_uri` interface is ready; no storage code is written).
- Sign-in for the builds list. For now a team code gates every read and write.

## What the pilot created (Google Cloud, the pilot project, us-central1; the project id is kept out of the repo)

Names only; no secrets are written anywhere in the repo.

- Cloud SQL instance `forge-buildloop-db` (PostgreSQL 16, db-f1-micro, 10 GB SSD, zonal), database `buildloop`, user `buildloop`.
- Secret Manager: `forge-buildloop-db-password`, `forge-buildloop-team-code`.
- Service account `forge-buildloop-run` (roles: Cloud SQL Client; secret accessor on the two secrets).
- Cloud Run service `forge-buildloop`, deployed from this folder with `gcloud run deploy forge-buildloop --source buildloop/`
  (env: BUILDLOOP_STORE=pg, HOST=0.0.0.0, BUILDLOOP_AUTO_MIGRATE=1, PGHOST=/cloudsql/<connection name>, PGUSER, PGDATABASE,
  BUILDLOOP_PUBLIC_URL; secrets: PGPASSWORD, BUILDLOOP_TEAM_CODES). `/health` is the health check (Cloud Run reserves `/healthz`).
- APIs enabled: sqladmin, cloudbilling.

Cost, from the Cloud Billing price list: about $7.67 a month for the instance, $1.70 for storage, cents for backups.

To remove everything: `gcloud run services delete forge-buildloop`, then turn off deletion protection and delete the instance
(`gcloud sql instances patch forge-buildloop-db --no-deletion-protection` then `gcloud sql instances delete forge-buildloop-db`),
then delete the two secrets and the service account.
