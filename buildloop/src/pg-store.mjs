/**
 * pg-store.mjs - the same store on plain PostgreSQL. The connection comes only from DATABASE_URL (or the usual PG* variables
 * that the `pg` package reads); nothing about the host is in the code. `pg` is loaded when the store is made, so the rest
 * of the code and the tests need no dependency.
 *
 * Tested against real Postgres code through the dev-only pglite package (tests/pg-store.test.mjs).
 */
import { TABLES } from './schema.mjs';

export async function createPgStore({ connectionString = process.env.DATABASE_URL, pool: given = null } = {}) {
  /* `pool` lets the tests hand in anything with query() and end() (the dev-only pglite wrapper in tests/). */
  let pool = given;
  if (!pool) {
    let pg;
    try {
      pg = (await import('pg')).default;
    } catch {
      throw new Error('The "pg" package is not installed: run `npm install` in the buildloop folder.');
    }
    pool = new pg.Pool({ connectionString, max: 5 });
  }
  const spec = (t) => { if (!TABLES[t]) throw new Error(`unknown table ${t}`); return TABLES[t]; };
  const enc = (t, col, v) => (v === undefined || v === null ? null : spec(t).json.includes(col) ? JSON.stringify(v) : v);
  return {
    kind: 'pg',
    pool,
    async insert(t, row) {
      const s = spec(t);
      const vals = s.cols.map((c) => enc(t, c, row[c]));
      const marks = s.cols.map((c, i) => (s.json.includes(c) ? `$${i + 1}::jsonb` : `$${i + 1}`));
      const res = await pool.query(`INSERT INTO ${t} (${s.cols.join(', ')}) VALUES (${marks.join(', ')}) RETURNING *`, vals);
      return res.rows[0];
    },
    async get(t, id) {
      const res = await pool.query(`SELECT * FROM ${t} WHERE ${spec(t).pk} = $1`, [id]);
      return res.rows[0] || null;
    },
    async update(t, id, patch) {
      const s = spec(t);
      const keys = Object.keys(patch).filter((k) => s.cols.includes(k) && k !== s.pk);
      if (!keys.length) return this.get(t, id);
      const sets = keys.map((k, i) => `${k} = $${i + 2}${s.json.includes(k) ? '::jsonb' : ''}`);
      const res = await pool.query(`UPDATE ${t} SET ${sets.join(', ')} WHERE ${s.pk} = $1 RETURNING *`, [id, ...keys.map((k) => enc(t, k, patch[k]))]);
      return res.rows[0] || null;
    },
    async list(t, where = {}, { orderBy = null, desc = false, limit = 500 } = {}) {
      const s = spec(t);
      const keys = Object.keys(where).filter((k) => s.cols.includes(k));
      const clause = keys.length ? `WHERE ${keys.map((k, i) => `${k} = $${i + 1}`).join(' AND ')}` : '';
      const order = orderBy && s.cols.includes(orderBy) ? `ORDER BY ${orderBy} ${desc ? 'DESC' : 'ASC'}` : '';
      const res = await pool.query(`SELECT * FROM ${t} ${clause} ${order} LIMIT ${Math.min(Math.max(Number(limit) || 500, 1), 5000)}`, keys.map((k) => where[k]));
      return res.rows;
    },
    async remove(t, id) { const res = await pool.query(`DELETE FROM ${t} WHERE ${spec(t).pk} = $1`, [id]); return res.rowCount > 0; },
    async close() { await pool.end(); }
  };
}
