-- Build feedback loop, schema v3: the upgrades log and run reviews (15 Dec 2026).
-- upgrades: problems seen in builds, each with a proposed fix to the pipeline (pack, kit, tools, templates, process) and
-- its status. Agents propose and add evidence (suggest_upgrade); people accept, reject and mark them done.
-- reviews: how a finished run was rated (quality-gate ticks, benchmark scores, an overall mark), so runs can be compared.
-- Plain PostgreSQL, like 001.

CREATE TABLE upgrades (
  upgrade_id     text PRIMARY KEY,                     -- U-XXXXXXXX
  area           text NOT NULL,                        -- testing | level-layout | parallel | verse | ui | audio | assets | reporting | editor | process | other
  title          text NOT NULL,                        -- one line: the upgrade itself
  problem        text,                                 -- what goes wrong today, with numbers where there are some
  solution       text,                                 -- what to build or change
  status         text NOT NULL DEFAULT 'proposed',     -- proposed | accepted | in-progress | done | rejected
  expected_gain  text,                                 -- for example "testing 100 min -> 10 min a run"
  effort         text,                                 -- s | m | l
  priority       integer,                              -- 1 (do first) to 3
  build_codes    jsonb NOT NULL DEFAULT '[]'::jsonb,   -- builds that showed the problem
  problem_ids    jsonb NOT NULL DEFAULT '[]'::jsonb,   -- problems rows that are evidence for it
  history        jsonb NOT NULL DEFAULT '[]'::jsonb,   -- [{at, by, status?, note}] newest last
  proposed_by    text,                                 -- person | agent | seed
  created_at     timestamptz NOT NULL,
  updated_at     timestamptz NOT NULL
);
CREATE INDEX upgrades_status ON upgrades (status);

CREATE TABLE reviews (
  id            text PRIMARY KEY,
  build_code    text NOT NULL REFERENCES builds(build_code),
  kind          text NOT NULL,      -- self (the building agent) | fresh (a new session or another model) | person | gate
  reviewer      text,               -- model or person
  gate_passed   integer,            -- quality-gate lines ticked
  gate_total    integer,            -- quality-gate lines in all
  gate_skipped  integer,            -- lines skipped (on the person's say-so, or not reached)
  scores        jsonb NOT NULL DEFAULT '{}'::jsonb,  -- benchmark scores, 0 to 10, e.g. {"movement":7,"level":5,"look":6}
  overall       numeric,            -- 0 to 10
  note          text,
  created_at    timestamptz NOT NULL
);
CREATE INDEX reviews_build ON reviews (build_code);
