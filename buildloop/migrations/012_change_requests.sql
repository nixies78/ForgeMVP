-- 012_change_requests.sql: every change the owner asks for after a game is built (2026-12-28). One row per request, in his own words.
-- Each go at a request is a run of its own (versions.change_of and versions.request), so its time and cost are counted like any run's.
CREATE TABLE change_requests (
  id           text PRIMARY KEY,
  build_code   text NOT NULL REFERENCES builds(build_code),  -- the first build of the game being changed
  request_no   text NOT NULL,     -- C01, C02...
  words        text NOT NULL,     -- exactly what was asked
  type         text NOT NULL,     -- bug | missing | change
  round        integer NOT NULL,
  asked_at     timestamptz NOT NULL,
  status       text NOT NULL,     -- open | again | fixed | put_back | dropped
  status_at    timestamptz NOT NULL,
  status_note  text,
  created_at   timestamptz NOT NULL
);
CREATE INDEX change_requests_build ON change_requests (build_code);
