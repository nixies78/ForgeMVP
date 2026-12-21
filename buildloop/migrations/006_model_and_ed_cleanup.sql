-- 006_model_and_ed_cleanup.sql: one-off data clean-up asked for by the owner (2026-12-18). Nothing is deleted.
-- Every existing run is set to Sonnet 5.5, and runs/reports with no person are set to "Ed" (rows that already have a person,
-- including Sam's, are left alone; runs whose game name starts with "Name - " are treated as that person's).
-- Only runs started before 2026-12-19 00:00 UTC are touched (a run started later, e.g. on another model, keeps what it reported). This file runs once, when it is first applied; it is recorded and never re-run.
-- The old values are kept in data_fix_20261218 first.
-- RESTORE: UPDATE builds b SET model = d.old_model, reporter = d.old_reporter FROM data_fix_20261218 d WHERE d.kind = 'build' AND d.key = b.build_code;
--          UPDATE reports r SET reporter = d.old_reporter FROM data_fix_20261218 d WHERE d.kind = 'report' AND d.key = r.id::text;
CREATE TABLE IF NOT EXISTS data_fix_20261218 (
  kind         text NOT NULL,
  key          text NOT NULL,
  old_model    text,
  old_reporter text,
  at           timestamptz NOT NULL DEFAULT now()
);
INSERT INTO data_fix_20261218 (kind, key, old_model, old_reporter)
  SELECT 'build', build_code, model, reporter FROM builds;
INSERT INTO data_fix_20261218 (kind, key, old_model, old_reporter)
  SELECT 'report', id::text, NULL, reporter FROM reports;

UPDATE builds SET model = 'claude-sonnet-5-5' WHERE started_at < '2026-12-19T00:00:00Z';
UPDATE builds b SET reporter = 'Ed'
  WHERE b.reporter IS NULL AND b.started_at < '2026-12-19T00:00:00Z'
    AND NOT EXISTS (SELECT 1 FROM games g WHERE g.game_id = b.game_id AND g.name ~ '^.{1,30}? - ' AND g.name !~* '^zz test|smoke test');
UPDATE reports r SET reporter = 'Ed'
  WHERE r.reporter IS NULL
    AND EXISTS (SELECT 1 FROM builds b WHERE b.build_code = r.build_code AND b.reporter = 'Ed');
