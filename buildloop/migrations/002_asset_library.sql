-- Build feedback loop, schema v2: the shared asset library (14 Dec 2026).
-- A catalogue of assets that builds can place without searching from scratch: Fortnite library paths first, later Fab
-- and assets made in builds. Builds query it (find_asset), add to it (add_library_asset) and report on it
-- (report_library_asset); every change is kept in library_events so an entry's history can be read back.
-- Plain PostgreSQL, like 001.

CREATE TABLE library_assets (
  lib_id               text PRIMARY KEY,     -- "<engine>:<path>", e.g. uefn:/CR_Legacy/Playsets/PID_CP_Pirates_XL_Ship_a
  engine               text NOT NULL,        -- uefn (later unreal, unity, godot)
  path                 text NOT NULL,        -- the content path the editor places it from
  source               text NOT NULL,        -- fortnite-library | fab-free | fab-owned | made-in-build | team
  licence              text,                 -- for Fab and team assets: the licence or listing link
  kind                 text NOT NULL,        -- playset | playset-prop | static-mesh | material | niagara | sound | ...
  theme                text,                 -- jungle-temple, pirate, medieval-village, ...
  title                text,                 -- one-line caption (the editor search index's own where there is one)
  tags                 jsonb NOT NULL DEFAULT '[]'::jsonb,
  zones                jsonb NOT NULL DEFAULT '[]'::jsonb,   -- where in a level it fits: start-area, landmark, platform, ...
  genres               jsonb NOT NULL DEFAULT '[]'::jsonb,   -- which kinds of game it suits: sky-climb, obby, adventure, ...
  size                 text,                 -- rough class: xs | s | m | l | xl
  size_m               jsonb,                -- measured bounds in metres, {"x":..,"y":..,"z":..}, when someone has measured
  memory_kb            numeric,              -- memory cost when placed, from the editor's memory tools
  thumbnail_uri        text,
  notes                text,                 -- how to use it well ("hide its purple underglow")
  status               text NOT NULL DEFAULT 'unverified',  -- verified | unverified | flagged | broken | retired
  verified_version     text,                 -- the newest engine version it was seen to load and place on
  verified_at          timestamptz,
  last_problem_version text,                 -- the engine version a missing/broken report came from
  replaced_by          text,                 -- lib_id of the entry to use instead (for retired or broken ones)
  use_count            integer NOT NULL DEFAULT 0,
  flag_count           integer NOT NULL DEFAULT 0,
  score_sum            numeric NOT NULL DEFAULT 0,          -- "how did it look" scores, 1 to 5
  score_n              integer NOT NULL DEFAULT 0,
  added_by_build       text,
  created_at           timestamptz NOT NULL,
  updated_at           timestamptz NOT NULL
);
CREATE INDEX library_assets_engine ON library_assets (engine, status);

CREATE TABLE library_events (
  id             text PRIMARY KEY,
  lib_id         text NOT NULL REFERENCES library_assets(lib_id),
  build_code     text,                       -- null when a person or the import tool made the change
  event          text NOT NULL,              -- added | imported | details | used | works | missing | broken | wrong-info | too-heavy | looks | reviewed
  engine_version text,
  score          integer,
  note           text,
  created_at     timestamptz NOT NULL
);
CREATE INDEX library_events_lib ON library_events (lib_id);
