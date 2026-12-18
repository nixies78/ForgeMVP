-- 005_cohort.sql: which group a run belongs to (control or test), set by the reporting key. Optional; null on older builds.
ALTER TABLE builds ADD COLUMN cohort text;
