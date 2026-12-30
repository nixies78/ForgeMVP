-- 013_problem_answers.sql: what makes a problem useful afterwards (2026-12-30). Four new tables; no existing table or row is changed.

-- What broke, why it took so long and where the fix goes, as said by the builder, by an AI that read it afterwards, or by a person. Only ever added
-- to: the newest row of each counts, and a person's beats the builder's, which beats the AI's (src/problem-sort.mjs).
CREATE TABLE problem_sorts (
  id              text PRIMARY KEY,
  problem_id      text NOT NULL,
  sorted_by       text NOT NULL,        -- builder | ai | person
  kind            text,                 -- problem | auto | follow-up | measurement (null: worked out)
  broke           text,                 -- ids from public/problem-lists.json; 'unsorted' when a person says it can't be sorted
  detail          text,
  slow            text,
  fix_where       text,
  minutes_finding numeric,
  minutes_fixing  numeric,
  note            text,
  at              timestamptz NOT NULL
);
CREATE INDEX problem_sorts_problem ON problem_sorts (problem_id);

-- Problems that share a cause. An AI suggests; nothing is joined until a person confirms. A confirmed one belongs to an upgrade in the upgrades log.
CREATE TABLE problem_causes (
  id           text PRIMARY KEY,
  state        text NOT NULL,           -- suggested | confirmed | joined (added to an upgrade that was there) | dismissed
  upgrade_id   text,                    -- the upgrade it became, or the one it should be added to
  cause        text NOT NULL,
  fix          text,
  fix_where    text,
  problem_ids  jsonb NOT NULL DEFAULT '[]'::jsonb,
  said_by      text NOT NULL,           -- ai | person
  at           timestamptz NOT NULL,
  decided_at   timestamptz
);

-- Which problem belongs to which upgrade, on top of upgrades.problem_ids. Only ever added to; the newest row for a pair counts.
CREATE TABLE problem_links (
  id          text PRIMARY KEY,
  problem_id  text NOT NULL,
  upgrade_id  text NOT NULL,
  state       text NOT NULL,            -- joined | left
  at          timestamptz NOT NULL
);

-- When a person said a fix was made (or took that back), so builds before and after it can be compared. Only ever added to.
CREATE TABLE fix_marks (
  id          text PRIMARY KEY,
  upgrade_id  text NOT NULL,
  action      text NOT NULL,            -- made | undone
  made_at     timestamptz,
  note        text,
  at          timestamptz NOT NULL
);
