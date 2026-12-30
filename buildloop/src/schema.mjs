/**
 * schema.mjs - the tables the code may touch, mirrored from migrations/*.sql. Both stores read it, so a column that is
 * not listed here can never be written (and a table name from outside can never reach a query).
 * `json` columns hold objects or arrays (jsonb in Postgres).
 */
export const TABLES = {
  games: { pk: 'game_id', cols: ['game_id', 'name', 'engine', 'gdd', 'answers', 'created_at', 'description', 'default_model', 'merged_into', 'default_group'], json: ['gdd', 'answers'] },
  builds: {
    pk: 'build_code',
    cols: ['build_code', 'game_id', 'revision_of', 'revision_no', 'change_reason', 'harness', 'agent', 'model', 'engine', 'engine_version', 'started_at', 'ended_at', 'status', 'outcome', 'summary', 'versions', 'reporter', 'cohort', 'model_override', 'model_override_by', 'model_override_at', 'what_building', 'group_override', 'group_override_by', 'group_override_at'],
    json: ['versions']
  },
  stages: { pk: 'id', cols: ['id', 'build_code', 'name', 'status', 'started_at', 'ended_at', 'note', 'kind'], json: [] },
  problems: { pk: 'id', cols: ['id', 'build_code', 'stage', 'error', 'cause', 'fix', 'minutes_lost', 'created_at'], json: [] },
  assets: {
    pk: 'asset_id',
    cols: ['asset_id', 'kind', 'key', 'title', 'description', 'tags', 'status', 'storage_uri', 'merged_into', 'request_count', 'created_by_build', 'created_at'],
    json: ['tags']
  },
  asset_requests: { pk: 'id', cols: ['id', 'build_code', 'asset_id', 'raw_text', 'tags', 'created_at'], json: ['tags'] },
  feedback: { pk: 'build_code', cols: ['build_code', 'rating', 'went_wrong', 'would_change', 'keep_going', 'created_at'], json: [] },
  change_log: { pk: 'id', cols: ['id', 'component', 'version', 'summary', 'created_at'], json: [] },
  /* 002_asset_library.sql */
  library_assets: {
    pk: 'lib_id',
    cols: ['lib_id', 'engine', 'path', 'source', 'licence', 'kind', 'theme', 'title', 'tags', 'zones', 'genres', 'size', 'size_m', 'memory_kb', 'thumbnail_uri', 'notes',
      'status', 'verified_version', 'verified_at', 'last_problem_version', 'replaced_by', 'use_count', 'flag_count', 'score_sum', 'score_n', 'added_by_build', 'created_at', 'updated_at'],
    json: ['tags', 'zones', 'genres', 'size_m']
  },
  library_events: { pk: 'id', cols: ['id', 'lib_id', 'build_code', 'event', 'engine_version', 'score', 'note', 'created_at'], json: [] },
  /* 003_upgrades_and_reviews.sql */
  upgrades: {
    pk: 'upgrade_id',
    cols: ['upgrade_id', 'area', 'title', 'problem', 'solution', 'status', 'expected_gain', 'effort', 'priority', 'build_codes', 'problem_ids', 'history', 'proposed_by', 'created_at', 'updated_at'],
    json: ['build_codes', 'problem_ids', 'history']
  },
  reviews: { pk: 'id', cols: ['id', 'build_code', 'kind', 'reviewer', 'gate_passed', 'gate_total', 'gate_skipped', 'scores', 'overall', 'note', 'created_at'], json: ['scores'] },
  /* 004_dashboard.sql */
  reports: { pk: 'id', cols: ['id', 'at', 'build_code', 'game_id', 'reporter', 'tool', 'harness', 'ok', 'ms', 'detail'], json: [] },
  game_merges: { pk: 'id', cols: ['id', 'from_game_id', 'into_game_id', 'from_name', 'from_description', 'build_codes', 'how', 'at', 'undone_at'], json: [] },
  human_inputs: { pk: 'id', cols: ['id', 'build_code', 'kind', 'summary', 'at'], json: [] },
  screenshots: { pk: 'id', cols: ['id', 'kind', 'target', 'game_id', 'caption', 'mime', 'bytes', 'created_at'], json: [] },
  screenshot_blobs: { pk: 'id', cols: ['id', 'data'], json: [] },
  /* 012_change_requests.sql */
  change_requests: { pk: 'id', cols: ['id', 'build_code', 'request_no', 'words', 'type', 'round', 'asked_at', 'status', 'status_at', 'status_note', 'created_at'], json: [] },
  /* 013_problem_answers.sql */
  problem_sorts: { pk: 'id', cols: ['id', 'problem_id', 'sorted_by', 'kind', 'broke', 'detail', 'slow', 'fix_where', 'minutes_finding', 'minutes_fixing', 'note', 'at'], json: [] },
  problem_causes: { pk: 'id', cols: ['id', 'state', 'upgrade_id', 'cause', 'fix', 'fix_where', 'problem_ids', 'said_by', 'at', 'decided_at'], json: ['problem_ids'] },
  problem_links: { pk: 'id', cols: ['id', 'problem_id', 'upgrade_id', 'state', 'at'], json: [] },
  fix_marks: { pk: 'id', cols: ['id', 'upgrade_id', 'action', 'made_at', 'note', 'at'], json: [] },
  /* 011_group_override.sql */
  dash_settings: { pk: 'key', cols: ['key', 'value', 'updated_by', 'updated_at'], json: [] },
  auth_events: { pk: 'id', cols: ['id', 'at', 'ip', 'ok', 'note'], json: [] }
};
