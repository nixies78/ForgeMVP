-- 007_screenshots.sql: screenshots the owner pastes against a run or a game on the dashboard (private: only the signed-in dashboard reads them).
-- Metadata and image bytes are separate tables so lists never load the images. The image is base64 text, already shrunk in the browser (a few hundred KB).
CREATE TABLE screenshots (
  id         text PRIMARY KEY,
  kind       text NOT NULL,          -- 'run' or 'game'
  target     text NOT NULL,          -- the build code or the game id
  game_id    text,
  caption    text,
  mime       text NOT NULL,
  bytes      integer NOT NULL,
  created_at timestamptz NOT NULL
);
CREATE INDEX screenshots_target ON screenshots (kind, target, created_at);
CREATE TABLE screenshot_blobs (
  id   text PRIMARY KEY REFERENCES screenshots(id) ON DELETE CASCADE,
  data text NOT NULL
);
