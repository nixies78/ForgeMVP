-- 009_model_override.sql: the owner can set or correct the model on a run from the dashboard. What the agent reported stays in builds.model;
-- the owner's value sits beside it. games.default_model is used for runs that report no usable model.
ALTER TABLE builds ADD COLUMN model_override text;
ALTER TABLE builds ADD COLUMN model_override_by text;
ALTER TABLE builds ADD COLUMN model_override_at timestamptz;
ALTER TABLE games ADD COLUMN default_model text;
