-- 004_dashboard.sql: what the dashboard needs that was not kept before (all optional, so existing rows and old reporters keep working).
ALTER TABLE builds ADD COLUMN reporter text;          -- the person who ran the build (from the reporter's own name setting); null on older builds
ALTER TABLE games  ADD COLUMN description text;       -- one or two lines: what the game is and what is being built
ALTER TABLE stages ADD COLUMN kind text;              -- building | testing | waiting | fixing | planning | publishing | other (null: worked out from the name)

-- One row per report call, append-only: when, who, which tool, which build. The dashboard's activity bar reads this.
CREATE TABLE reports (
  id         text PRIMARY KEY,
  at         timestamptz NOT NULL,
  build_code text,
  game_id    text,
  reporter   text,
  tool       text NOT NULL,
  harness    text,
  ok         boolean NOT NULL,
  ms         integer,
  detail     text            -- a short note: the stage, the first words of the error. Never the code, never file contents.
);
CREATE INDEX reports_at ON reports (at);
CREATE INDEX reports_build ON reports (build_code);
CREATE INDEX reports_reporter ON reports (reporter, at);

-- Dashboard sign-ins, so wrong guesses can be seen. No PIN is ever stored here.
CREATE TABLE auth_events (
  id    text PRIMARY KEY,
  at    timestamptz NOT NULL,
  ip    text,
  ok    boolean NOT NULL,
  note  text
);
CREATE INDEX auth_events_at ON auth_events (at);
