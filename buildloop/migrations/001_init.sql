-- Build feedback loop, schema v1. Plain PostgreSQL: no extensions, no cloud-specific features.
-- Applied in order by `node buildloop/src/migrate.mjs`; each file runs once (recorded in schema_migrations).
-- Times are timestamptz and are always set by the server, never by the agent.

CREATE TABLE games (
  game_id     text PRIMARY KEY,
  name        text,
  engine      text,
  gdd         jsonb,            -- the full game design document, as Forge makes it
  answers     jsonb,            -- the answers given when the game was set up
  created_at  timestamptz NOT NULL
);

CREATE TABLE builds (
  build_code     text PRIMARY KEY,
  game_id        text NOT NULL REFERENCES games(game_id),
  revision_of    text REFERENCES builds(build_code),  -- the build this one carries on from
  revision_no    integer NOT NULL DEFAULT 0,
  change_reason  text,
  harness        text,           -- Claude Code, Cursor, ... (from the MCP client's own name)
  agent          text,
  model          text,
  engine         text,
  engine_version text,
  started_at     timestamptz NOT NULL,
  ended_at       timestamptz,
  status         text NOT NULL DEFAULT 'running',     -- running | finished
  outcome        text,                                -- shipped | partial | abandoned
  summary        text,
  versions       jsonb NOT NULL DEFAULT '{}'::jsonb   -- template, engine pack, core model, tools, kit
);
CREATE INDEX builds_game ON builds (game_id);
CREATE INDEX builds_started ON builds (started_at);

CREATE TABLE stages (
  id          text PRIMARY KEY,
  build_code  text NOT NULL REFERENCES builds(build_code),
  name        text NOT NULL,
  status      text NOT NULL,      -- open | done | failed | unclosed
  started_at  timestamptz NOT NULL,
  ended_at    timestamptz,
  note        text
);
CREATE INDEX stages_build ON stages (build_code);

CREATE TABLE problems (
  id          text PRIMARY KEY,
  build_code  text NOT NULL REFERENCES builds(build_code),
  stage       text,
  error       text NOT NULL,
  cause       text,
  fix         text,
  minutes_lost numeric,
  created_at  timestamptz NOT NULL
);
CREATE INDEX problems_build ON problems (build_code);

CREATE TABLE assets (
  asset_id         text PRIMARY KEY,
  kind             text NOT NULL,
  key              text NOT NULL,       -- kind plus the sorted tags: requests with the same key are merged
  title            text,
  description      text,
  tags             jsonb NOT NULL DEFAULT '[]'::jsonb,
  status           text NOT NULL DEFAULT 'requested',   -- requested | made | approved
  storage_uri      text,
  merged_into      text REFERENCES assets(asset_id),
  request_count    integer NOT NULL DEFAULT 1,
  created_by_build text,
  created_at       timestamptz NOT NULL
);
CREATE INDEX assets_key ON assets (key);

CREATE TABLE asset_requests (
  id          text PRIMARY KEY,
  build_code  text NOT NULL REFERENCES builds(build_code),
  asset_id    text NOT NULL REFERENCES assets(asset_id),
  raw_text    text,
  tags        jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at  timestamptz NOT NULL
);

CREATE TABLE feedback (
  build_code   text PRIMARY KEY REFERENCES builds(build_code),
  rating       integer,
  went_wrong   text,
  would_change text,
  keep_going   boolean,
  created_at   timestamptz NOT NULL
);

CREATE TABLE change_log (
  id          text PRIMARY KEY,
  component   text NOT NULL,        -- template | instructions:<engine> | core-model | tools | kit
  version     text NOT NULL,
  summary     text,
  created_at  timestamptz NOT NULL
);
