-- 008_human_inputs.sql: each message the person gives the agent during a run, as the agent reports it (kind + a one-line summary, no private content).
-- Lets the dashboard count prompts and corrections per run. Self-reported, so it can miss some.
CREATE TABLE human_inputs (
  id         text PRIMARY KEY,
  build_code text NOT NULL,
  kind       text NOT NULL,   -- start, new_instruction, correction, answer, approval, first_working
  summary    text,
  at         timestamptz NOT NULL
);
CREATE INDEX human_inputs_build ON human_inputs (build_code, at);
