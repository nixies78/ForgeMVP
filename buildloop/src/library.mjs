/**
 * library.mjs - the shared asset library: a catalogue of assets builds can place without searching from scratch
 * (Fortnite library paths first; later Fab, team and made-in-build assets). Used by service.mjs for the agent tools
 * (find_asset, add_library_asset, report_library_asset) and by app.mjs for the library page and the import tool.
 *
 * How an entry's status moves (every change is also written to library_events):
 *   unverified  added by a build or an import that has not seen it place yet
 *   verified    seen to load and place; `verified_version` is the newest engine version that happened on
 *   flagged     loads, but its information was reported wrong or it was too heavy; still offered, with the note
 *   broken      reported missing or broken on an engine version at least as new as its verified one; hidden by default.
 *               A later `works` report on that version or newer puts it back to verified.
 *   retired     a person took it out (replaced_by may name the entry to use instead); only a person brings it back
 * An entry is "stale" for a build when the build's engine version is newer than its verified_version: it is still offered,
 * and the agent is asked to report `works` once it has placed it, which re-verifies it for the new version.
 */
import crypto from 'node:crypto';

export const LIBRARY_VERSION = '1.0.0';
export const STATUSES = ['verified', 'unverified', 'flagged', 'broken', 'retired'];
export const SOURCES = ['fortnite-library', 'fab-free', 'fab-owned', 'made-in-build', 'team'];
export const OUTCOMES = ['used', 'works', 'missing', 'broken', 'wrong-info', 'too-heavy', 'looks'];
export const SIZES = ['xs', 's', 'm', 'l', 'xl'];
/* Suggested words, shown to agents in the tool descriptions. Free words are accepted too (lowercased). */
export const ZONE_WORDS = ['start-area', 'landmark', 'platform', 'climb-path', 'wall', 'roof', 'backdrop', 'decor', 'goal', 'effect', 'moving', 'hazard'];
export const GENRE_WORDS = ['sky-climb', 'obby', 'race', 'adventure', 'exploration', 'party', 'pvp', 'tycoon', 'roleplay', 'survival', 'horror'];

const str = (v, n = 400) => (v === undefined || v === null ? null : String(v).replace(/\u0000/g, '').trim().slice(0, n) || null);
const words = (v, n = 16) => (Array.isArray(v) ? [...new Set(v.map((x) => String(x).toLowerCase().trim().replace(/\s+/g, '-').slice(0, 40)).filter(Boolean))].slice(0, n).sort() : []);
const union = (a, b, n = 24) => [...new Set([...(a || []), ...(b || [])])].slice(0, n).sort();
const number = (v) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Math.max(0, Math.min(Number(v), 10_000_000)));
const PATH = /^\/[A-Za-z0-9_][A-Za-z0-9_.-]*\/\S{1,300}$/;

/** Compare engine versions like "44.00", "44.10", "45.0": -1, 0 or 1. A missing version is older than any. */
export function compareVersions(a, b) {
  if (!a && !b) return 0;
  if (!a) return -1;
  if (!b) return 1;
  const pa = String(a).split(/[^0-9]+/).filter(Boolean).map(Number);
  const pb = String(b).split(/[^0-9]+/).filter(Boolean).map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}
const newer = (a, b) => (compareVersions(a, b) >= 0 ? a : b);

function sizeM(v) {
  if (!v || typeof v !== 'object') return null;
  const out = {};
  for (const k of ['x', 'y', 'z']) { const n = number(v[k]); if (n === null) return null; out[k] = Math.round(n * 100) / 100; }
  return out;
}

/** The optional details an agent or a person can send with an entry or a report. Only fields that were given. */
function details(d = {}) {
  const out = {};
  if (d.kind !== undefined && str(d.kind, 40)) out.kind = str(d.kind, 40).toLowerCase();
  if (d.theme !== undefined && str(d.theme, 60)) out.theme = str(d.theme, 60).toLowerCase().replace(/\s+/g, '-');
  if (d.title !== undefined && str(d.title, 200)) out.title = str(d.title, 200);
  if (d.caption !== undefined && !out.title && str(d.caption, 200)) out.title = str(d.caption, 200);
  if (Array.isArray(d.tags)) out.tags = words(d.tags);
  if (Array.isArray(d.zones)) out.zones = words(d.zones);
  if (Array.isArray(d.genres)) out.genres = words(d.genres);
  if (d.size !== undefined && SIZES.includes(String(d.size).toLowerCase())) out.size = String(d.size).toLowerCase();
  if (sizeM(d.size_m)) out.size_m = sizeM(d.size_m);
  if (number(d.memory_kb) !== null) out.memory_kb = number(d.memory_kb);
  if (d.thumbnail_uri !== undefined && /^(https:\/\/|asset:\/\/|gs:\/\/)\S+$/.test(String(d.thumbnail_uri))) out.thumbnail_uri = String(d.thumbnail_uri).slice(0, 500);
  if (d.licence !== undefined && str(d.licence, 300)) out.licence = str(d.licence, 300);
  if (d.notes !== undefined && str(d.notes, 1000)) out.notes = str(d.notes, 1000);
  return out;
}

/** Merge details into a row: lists are added to, scalars are filled (or replaced when `overwrite`), notes are appended. */
function merge(row, d, { overwrite = false } = {}) {
  const patch = {};
  for (const k of ['tags', 'zones', 'genres']) if (d[k] && d[k].length) { const u = overwrite ? d[k] : union(row[k], d[k]); if (JSON.stringify(u) !== JSON.stringify(row[k] || [])) patch[k] = u; }
  for (const k of ['kind', 'theme', 'title', 'size', 'size_m', 'memory_kb', 'thumbnail_uri', 'licence']) {
    if (d[k] === undefined) continue;
    if (overwrite || row[k] === null || row[k] === undefined || k === 'size_m' || k === 'memory_kb') if (JSON.stringify(row[k]) !== JSON.stringify(d[k])) patch[k] = d[k];
  }
  if (d.notes && !(row.notes || '').includes(d.notes)) patch.notes = overwrite || !row.notes ? d.notes : `${row.notes} ${d.notes}`.slice(0, 2000);
  return patch;
}

export function createLibrary(store, { stamp }) {
  const newId = () => crypto.randomUUID();
  const libId = (engine, p) => `${engine}:${p}`;

  function checkPath(p) {
    const s = str(p, 320);
    if (!s || !PATH.test(s)) return null;
    return s;
  }

  async function event(lib_id, ev, { build_code = null, engine_version = null, score = null, note = null } = {}) {
    await store.insert('library_events', { id: newId(), lib_id, build_code, event: ev, engine_version: str(engine_version, 40), score, note: str(note, 1000), created_at: stamp() });
  }

  /** One entry as an agent sees it. `engineVersion` is the build's, to mark entries not yet checked on it. */
  function view(x, engineVersion = null) {
    const stale = Boolean(engineVersion) && x.status !== 'broken' && compareVersions(x.verified_version, engineVersion) < 0;
    return {
      path: x.path, source: x.source, kind: x.kind, theme: x.theme, title: x.title, tags: x.tags || [], zones: x.zones || [], genres: x.genres || [],
      size: x.size, size_m: x.size_m || null, memory_kb: x.memory_kb === null || x.memory_kb === undefined ? null : Number(x.memory_kb),
      notes: x.notes, licence: x.licence, status: x.status, checked_on: x.verified_version, stale, uses: Number(x.use_count || 0),
      score: Number(x.score_n) ? Math.round((Number(x.score_sum) / Number(x.score_n)) * 10) / 10 : null, replaced_by: x.replaced_by ? x.replaced_by.replace(/^[a-z]+:/, '') : null
    };
  }

  /**
   * Search. Every filter is optional. `include`: working (default: verified, unverified, flagged), verified, or all.
   * Ranked by tag, zone, genre and word matches, then verified first, then by how often builds used it.
   */
  async function find(a = {}, { engine = 'uefn', engineVersion = null, limit = 20 } = {}) {
    const want = words(a.tags);
    const zone = a.zone ? words([a.zone])[0] : null;
    const genre = a.genre ? words([a.genre])[0] : null;
    const theme = str(a.theme, 60) ? str(a.theme, 60).toLowerCase().replace(/\s+/g, '-') : null;
    const kind = str(a.kind, 40) ? str(a.kind, 40).toLowerCase() : null;
    const size = str(a.size, 4) ? str(a.size, 4).toLowerCase() : null;
    const source = str(a.source, 40) ? str(a.source, 40).toLowerCase() : null;
    const q = (str(a.query, 200) || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
    const include = ['verified', 'all'].includes(a.include) ? a.include : 'working';
    const rows = (await store.list('library_assets', { engine }, { limit: 5000 }))
      .filter((x) => (include === 'all' ? true : include === 'verified' ? x.status === 'verified' : ['verified', 'unverified', 'flagged'].includes(x.status)))
      .filter((x) => (!kind || x.kind === kind) && (!theme || x.theme === theme) && (!size || x.size === size) && (!source || x.source === source))
      .filter((x) => (!zone || (x.zones || []).includes(zone)) && (!genre || (x.genres || []).includes(genre)));
    const scored = rows.map((x) => {
      const hay = `${x.title || ''} ${x.path} ${(x.tags || []).join(' ')} ${x.theme || ''} ${x.notes || ''}`.toLowerCase();
      const hits = want.filter((t) => (x.tags || []).includes(t) || x.theme === t).length * 2 + q.filter((w) => hay.includes(w)).length;
      return { x, hits };
    }).filter((r) => (want.length || q.length ? r.hits > 0 : true));
    const rank = { verified: 0, flagged: 1, unverified: 2, broken: 3, retired: 4 };
    scored.sort((p, r) => r.hits - p.hits || rank[p.x.status] - rank[r.x.status] || Number(r.x.use_count || 0) - Number(p.x.use_count || 0) || (p.x.path < r.x.path ? -1 : 1));
    return scored.slice(0, limit).map(({ x }) => view(x, engineVersion));
  }

  /** A build adds an asset it found (or made). Known paths are merged, never duplicated. */
  async function add(a, build) {
    const engine = (build && build.engine) || 'uefn';
    const p = checkPath(a.path);
    if (!p) return { error: 'path must be a full content path like /CR_Legacy/Playsets/PID_CP_Pirates_XL_Ship_a' };
    const d = details(a);
    if (!d.kind) return { error: 'kind is required (playset, playset-prop, static-mesh, material, niagara, sound, ...)' };
    const source = SOURCES.includes(String(a.source || '').toLowerCase()) ? String(a.source).toLowerCase() : 'fortnite-library';
    const placed = a.placed === true || a.placed === 'true';
    const version = str(a.engine_version, 40) || (build && build.engine_version) || null;
    const id = libId(engine, p);
    const have = await store.get('library_assets', id);
    const t = stamp();
    if (!have) {
      await store.insert('library_assets', {
        lib_id: id, engine, path: p, source, licence: d.licence || null, kind: d.kind, theme: d.theme || null, title: d.title || null, tags: d.tags || [], zones: d.zones || [], genres: d.genres || [],
        size: d.size || null, size_m: d.size_m || null, memory_kb: d.memory_kb ?? null, thumbnail_uri: d.thumbnail_uri || null, notes: d.notes || null,
        status: placed && version ? 'verified' : 'unverified', verified_version: placed && version ? version : null, verified_at: placed && version ? t : null,
        last_problem_version: null, replaced_by: null, use_count: placed ? 1 : 0, flag_count: 0, score_sum: 0, score_n: 0, added_by_build: build ? build.build_code : null, created_at: t, updated_at: t
      });
      await event(id, 'added', { build_code: build && build.build_code, engine_version: version, note: placed ? 'placed in the build' : null });
      return { path: p, status: placed && version ? 'verified' : 'unverified', created: true };
    }
    const out = await report({ path: p, outcome: placed ? 'used' : null, engine_version: version, details: d }, build, { quietOutcome: !placed });
    return { path: p, status: out.status, created: false, note: 'already in the library: details merged' };
  }

  /**
   * A program adds what a run it reported used. Add only: a new entry always waits as unverified, and one that is there already is left exactly as it is,
   * with a line in its history. A web game's own file ("models/tree.glb") has no engine path, so it is kept under the game.
   */
  async function addOnly(a, build) {
    const raw = str(a.path, 320) || '', own = build.engine !== 'uefn' && build.engine !== 'unreal' && !raw.startsWith('/');
    const file = own && raw && !/^[a-z][a-z0-9+.-]*:|\\|(?:^|\/)\.\.(?:\/|$)/i.test(raw) ? `/${build.game_id}/${raw.replace(/^\.\//, '').replace(/\s+/g, '%20')}` : raw, p = checkPath(file);
    if (!p) return { error: 'path must be a full content path like /Game/Props/SM_Crate, or the file\'s path inside the project for a game built without Unreal' };
    const id = libId(build.engine || 'uefn', p), have = await store.get('library_assets', id);
    if (!have) {
      const made = await add({ ...a, path: p, placed: false, source: a.source || (build.engine === 'uefn' ? undefined : 'made-in-build'), engine_version: build.engine_version }, build);
      return made.error ? made : { path: p, status: 'unverified', created: true };
    }
    if (!(await store.list('library_events', { lib_id: id, build_code: build.build_code }, { limit: 1 })).length) await event(id, 'used', { build_code: build.build_code, engine_version: build.engine_version, note: 'reported with a ForgeBench key' });
    return { path: p, created: false, note: 'already in the library: nothing in it was changed' };
  }

  /**
   * A build reports on an entry: used, works, missing, broken, wrong-info, too-heavy or looks (score 1-5).
   * `details` (tags, zones, genres, size, size_m, memory_kb, theme, title, notes) are merged in with any outcome.
   */
  async function report(a, build, { quietOutcome = false } = {}) {
    const engine = (build && build.engine) || 'uefn';
    const p = checkPath(a.path);
    if (!p) return { error: 'path must be a full content path' };
    const id = libId(engine, p);
    const row = await store.get('library_assets', id);
    if (!row) return { error: `${p} is not in the library: add it with add_library_asset` };
    const outcome = a.outcome ? String(a.outcome).toLowerCase() : null;
    if (!quietOutcome && !OUTCOMES.includes(outcome)) return { error: `outcome must be one of ${OUTCOMES.join(', ')}` };
    const version = str(a.engine_version, 40) || (build && build.engine_version) || null;
    const d = details(a.details && typeof a.details === 'object' ? a.details : {});
    const patch = merge(row, d);
    let score = null;
    const loads = (outcome === 'used' || outcome === 'works') && version;
    if (outcome === 'used') patch.use_count = Number(row.use_count || 0) + 1;
    if (loads && row.status !== 'retired') {
      const fixedAfterProblem = row.status !== 'broken' || compareVersions(version, row.last_problem_version) >= 0;
      if (fixedAfterProblem) {
        if (row.status === 'unverified' || row.status === 'broken') patch.status = 'verified';
        if (compareVersions(version, row.verified_version) >= 0) { patch.verified_version = newer(version, row.verified_version); patch.verified_at = stamp(); }
      }
    }
    if (outcome === 'missing' || outcome === 'broken') {
      patch.flag_count = Number(row.flag_count || 0) + 1;
      /* A report from an older editor than the one it was last seen working on is kept as history but changes nothing. */
      if (row.status !== 'retired' && compareVersions(version, row.verified_version) >= 0) { patch.status = 'broken'; patch.last_problem_version = version; }
    }
    if (outcome === 'wrong-info' || outcome === 'too-heavy') {
      patch.flag_count = Number(row.flag_count || 0) + 1;
      if (['verified', 'unverified'].includes(row.status)) patch.status = 'flagged';
    }
    if (outcome === 'looks') {
      score = Number(a.score);
      if (!Number.isInteger(score) || score < 1 || score > 5) return { error: 'looks needs a score from 1 to 5' };
      patch.score_sum = Number(row.score_sum || 0) + score;
      patch.score_n = Number(row.score_n || 0) + 1;
    }
    if (!Object.keys(patch).length && quietOutcome) return { path: p, status: row.status };
    patch.updated_at = stamp();
    const next = await store.update('library_assets', id, patch);
    const note = [str(a.note, 800), Object.keys(d).length ? `details: ${Object.keys(d).join(', ')}` : null].filter(Boolean).join(' | ') || null;
    await event(id, outcome || 'details', { build_code: build && build.build_code, engine_version: version, score, note });
    return { path: p, status: next.status, checked_on: next.verified_version };
  }

  /* ------------------------------- for people ------------------------------- */

  /** Load or refresh entries (the seed file, an export, a sweep). Never downgrades: lists are added to, versions only rise. */
  async function importEntries(entries, { engine = 'uefn', engineVersion = null, note = null } = {}) {
    if (!Array.isArray(entries)) throw new Error('entries must be a list');
    const counts = { added: 0, updated: 0, unchanged: 0, skipped: [] };
    for (const e of entries.slice(0, 5000)) {
      const p = checkPath(e && e.path);
      const d = details(e || {});
      if (!p || !d.kind) { counts.skipped.push(String((e && e.path) || '?').slice(0, 120)); continue; }
      const id = libId(String(e.engine || engine).toLowerCase(), p);
      const version = str(e.verified_version, 40) || (e.status === 'verified' || e.verified === true ? engineVersion : null);
      const source = SOURCES.includes(String(e.source || '').toLowerCase()) ? String(e.source).toLowerCase() : 'fortnite-library';
      const have = await store.get('library_assets', id);
      const t = stamp();
      if (!have) {
        const status = STATUSES.includes(e.status) && e.status !== 'verified' ? e.status : version ? 'verified' : 'unverified';
        await store.insert('library_assets', {
          lib_id: id, engine: id.split(':')[0], path: p, source, licence: d.licence || null, kind: d.kind, theme: d.theme || null, title: d.title || null, tags: d.tags || [], zones: d.zones || [], genres: d.genres || [],
          size: d.size || null, size_m: d.size_m || null, memory_kb: d.memory_kb ?? null, thumbnail_uri: d.thumbnail_uri || null, notes: d.notes || null,
          status, verified_version: status === 'verified' ? version : null, verified_at: status === 'verified' ? t : null, last_problem_version: null,
          replaced_by: e.replaced_by && checkPath(e.replaced_by) ? libId(id.split(':')[0], checkPath(e.replaced_by)) : null,
          use_count: Math.round(number(e.uses) || 0), flag_count: 0, score_sum: 0, score_n: 0, added_by_build: null, created_at: t, updated_at: t
        });
        await event(id, 'imported', { engine_version: version, note });
        counts.added += 1;
        continue;
      }
      const patch = merge(have, d);
      if (version && have.status !== 'retired' && have.status !== 'broken' && compareVersions(version, have.verified_version) > 0) {
        patch.verified_version = version;
        patch.verified_at = t;
        if (have.status === 'unverified') patch.status = 'verified';
      }
      if (!Object.keys(patch).length) { counts.unchanged += 1; continue; }
      patch.updated_at = t;
      await store.update('library_assets', id, patch);
      await event(id, 'imported', { engine_version: version, note: `${note || 'import'}: ${Object.keys(patch).filter((k) => k !== 'updated_at').join(', ')}` });
      counts.updated += 1;
    }
    return counts;
  }

  /** A person's decision on one entry: a status, a replacement, or corrected details (these replace, not add). */
  async function review(a, { engine = 'uefn' } = {}) {
    const p = checkPath(a.path);
    if (!p) throw new Error('path must be a full content path');
    const id = libId(engine, p);
    const row = await store.get('library_assets', id);
    if (!row) throw new Error('not in the library');
    const patch = merge(row, details(a), { overwrite: true });
    if (a.status !== undefined) {
      if (!STATUSES.includes(a.status)) throw new Error(`status must be one of ${STATUSES.join(', ')}`);
      patch.status = a.status;
      if (a.status === 'verified' && str(a.engine_version, 40)) { patch.verified_version = str(a.engine_version, 40); patch.verified_at = stamp(); }
    }
    if (a.replaced_by !== undefined) patch.replaced_by = a.replaced_by && checkPath(a.replaced_by) ? libId(engine, checkPath(a.replaced_by)) : null;
    patch.updated_at = stamp();
    await store.update('library_assets', id, patch);
    await event(id, 'reviewed', { engine_version: str(a.engine_version, 40), note: str(a.note, 800) || Object.keys(patch).join(', ') });
    return { path: p, status: patch.status || row.status };
  }

  /** Every entry, for the library page and the export (people only). `staleFor`: mark entries not checked on that version. */
  async function listAll({ engine = 'uefn', staleFor = null } = {}) {
    const rows = await store.list('library_assets', engine === 'all' ? {} : { engine }, { limit: 5000 });
    return rows.sort((x, y) => (x.theme || '').localeCompare(y.theme || '') || x.path.localeCompare(y.path)).map((x) => ({ ...view(x, staleFor), engine: x.engine, flags: Number(x.flag_count || 0), added_by_build: x.added_by_build, updated_at: x.updated_at ? new Date(x.updated_at).toISOString() : null }));
  }

  async function history(p, { engine = 'uefn' } = {}) {
    const path = checkPath(p);
    if (!path) return [];
    return (await store.list('library_events', { lib_id: libId(engine, path) }, { orderBy: 'created_at', limit: 500 }))
      .map((e) => ({ event: e.event, build_code: e.build_code, engine_version: e.engine_version, score: e.score, note: e.note, at: new Date(e.created_at).toISOString() }));
  }

  return { find, add, addOnly, report, importEntries, review, listAll, history };
}
