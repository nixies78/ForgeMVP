-- 011_group_override.sql: the owner can set which group (control or test) a run counts in, from the dashboard.
-- What the run reported (builds.cohort) is kept as it was; the override sits beside it with who and when.
-- games.default_group applies to that game's runs that reported no group. dash_settings holds dashboard-wide settings
-- (today: default_group, what a run that reported no group counts as).
ALTER TABLE builds ADD COLUMN group_override    text;
ALTER TABLE builds ADD COLUMN group_override_by text;
ALTER TABLE builds ADD COLUMN group_override_at timestamptz;
ALTER TABLE games  ADD COLUMN default_group     text;
CREATE TABLE dash_settings (
  key        text PRIMARY KEY,
  value      text,
  updated_by text,
  updated_at timestamptz
);
