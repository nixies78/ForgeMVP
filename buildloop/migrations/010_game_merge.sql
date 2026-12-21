-- 010_game_merge.sql: one game is one row. Duplicate games (the same project reported under spellings like "CrownAndCompass" and
-- "Crown and Compass") are merged by moving their runs onto one game. Nothing is deleted: a merged game row stays, marked merged_into,
-- and game_merges records which runs moved so a merge can be undone.
ALTER TABLE games ADD COLUMN merged_into text;
ALTER TABLE builds ADD COLUMN what_building text;   -- the one-line description this run came with (the game keeps the latest)
CREATE TABLE game_merges (
  id               text PRIMARY KEY,
  from_game_id     text NOT NULL,
  into_game_id     text NOT NULL,
  from_name        text,
  from_description text,
  build_codes      text NOT NULL,     -- JSON array of the runs that moved
  how              text NOT NULL,     -- auto or manual
  at               timestamptz NOT NULL,
  undone_at        timestamptz
);
