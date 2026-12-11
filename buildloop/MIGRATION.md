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
