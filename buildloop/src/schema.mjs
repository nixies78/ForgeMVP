/**
 * schema.mjs - the tables the code may touch, mirrored from migrations/*.sql. Both stores read it, so a column that is
 * not listed here can never be written (and a table name from outside can never reach a query).
 * `json` columns hold objects or arrays (jsonb in Postgres).
 */
export const TABLES = {
  games: { pk: 'game_id', cols: ['game_id', 'name', 'engine', 'gdd', 'answers', 'created_at'], json: ['gdd', 'answers'] },
  builds: {
    pk: 'build_code',
    cols: ['build_code', 'game_id', 'revision_of', 'revision_no', 'change_reason', 'harness', 'agent', 'model', 'engine', 'engine_version', 'started_at', 'ended_at', 'status', 'outcome', 'summary', 'versions'],
    json: ['versions']
  },
  stages: { pk: 'id', cols: ['id', 'build_code', 'name', 'status', 'started_at', 'ended_at', 'note'], json: [] },
  problems: { pk: 'id', cols: ['id', 'build_code', 'stage', 'error', 'cause', 'fix', 'minutes_lost', 'created_at'], json: [] },
  assets: {
    pk: 'asset_id',
    cols: ['asset_id', 'kind', 'key', 'title', 'description', 'tags', 'status', 'storage_uri', 'merged_into', 'request_count', 'created_by_build', 'created_at'],
    json: ['tags']
  },
  asset_requests: { pk: 'id', cols: ['id', 'build_code', 'asset_id', 'raw_text', 'tags', 'created_at'], json: ['tags'] },
  feedback: { pk: 'build_code', cols: ['build_code', 'rating', 'went_wrong', 'would_change', 'keep_going', 'created_at'], json: [] },
  change_log: { pk: 'id', cols: ['id', 'component', 'version', 'summary', 'created_at'], json: [] }
};
