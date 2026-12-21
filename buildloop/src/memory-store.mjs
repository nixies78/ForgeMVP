/**
 * memory-store.mjs - the store used by the tests and by a quick local run with no database (BUILDLOOP_STORE=memory).
 * Same five methods as pg-store.mjs; rows are plain objects. Nothing is kept after the process ends.
 */
import { TABLES } from './schema.mjs';

export function createMemoryStore() {
  const data = Object.fromEntries(Object.keys(TABLES).map((t) => [t, new Map()]));
  const table = (t) => { if (!TABLES[t]) throw new Error(`unknown table ${t}`); return data[t]; };
  const clone = (row) => (row ? structuredClone(row) : null);
  return {
    kind: 'memory',
    async insert(t, row) {
      const spec = TABLES[t];
      const out = Object.fromEntries(spec.cols.map((c) => [c, row[c] === undefined ? null : row[c]]));
      if (table(t).has(out[spec.pk])) throw new Error(`${t}: ${out[spec.pk]} already exists`);
      table(t).set(out[spec.pk], out);
      return clone(out);
    },
    async get(t, id) { return clone(table(t).get(id)); },
    async update(t, id, patch) {
      const row = table(t).get(id);
      if (!row) return null;
      for (const [k, v] of Object.entries(patch)) if (TABLES[t].cols.includes(k)) row[k] = v;
      return clone(row);
    },
    /** where: { column: value } equality only; orderBy: a column; desc: boolean. */
    async list(t, where = {}, { orderBy = null, desc = false, limit = 500 } = {}) {
      let rows = [...table(t).values()].filter((r) => Object.entries(where).every(([k, v]) => r[k] === v));
      if (orderBy) rows.sort((a, b) => (a[orderBy] < b[orderBy] ? -1 : a[orderBy] > b[orderBy] ? 1 : 0) * (desc ? -1 : 1));
      return rows.slice(0, limit).map(clone);
    },
    async remove(t, id) { return table(t).delete(id); },
    async close() {}
  };
}
