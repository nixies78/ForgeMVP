/**
 * test-games.mjs - the games we build again and again to compare builds (2027-01-02). Each has one agreed spec: its words, its plain prompt, the
 * right answers and the quality to aim for. Every build of it is scored from that one list, so all reports are marked the same way.
 *
 * Adding a game is adding one file: test-games/<id>.v<version>.json. A file that has been published is never edited (tests/test-games.test.mjs
 * checks): a change is the next version, in a new file, and each build keeps the version it says it was made from.
 *
 * A run says what it is in start_run's `versions`: test_game (the shared id, the same wherever it is built), spec_version, made_from ("prompt" or
 * "forge") and place ("web", "unreal" or "fortnite"); its effort is in `settings`. A run made from a Forge document also says which Forge wrote that
 * document: forge_version (Forge's published commit, short) and forge_date (the day that version was published, YYYY-MM-DD). Marks are rows in the reviews table with kind "sheet": right 1,
 * close 0.5, wrong 0. They are only ever added; the newest counts, and the owner's beats a machine's. No mark is never the same as wrong.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SPEC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'test-games');
export const SHEET = 'sheet';
export const PARTS = [['told', 'Told'], ['work', 'Worked out'], ['small', 'Smaller choices'], ['qual', 'Quality']];
export const PLACES = { web: 'Web', unreal: 'Unreal', fortnite: 'Fortnite' };
export const MADE_FROM = { prompt: 'Plain prompt', forge: 'Forge document' };
const MARKS = [0, 0.5, 1], own = (o, k) => (Object.hasOwn(o, String(k)) ? o[k] : null);
const text = (v, n) => (['string', 'number'].includes(typeof v) ? String(v).replace(/\s+/g, ' ').trim().slice(0, n) || null : null);
/** Which Forge wrote the document: the first 7 characters of its commit, and its day. Anything else counts as not said. */
export const forgeVersionOf = (v) => (/^[0-9a-f]{7,40}$/i.test(text(v, 80) || '') ? text(v, 80).slice(0, 7).toLowerCase() : null);
export function forgeDateOf(v) { const d = (/^(\d{4}-\d{2}-\d{2})(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/.exec(text(v, 80) || '') || [])[1], t = d && new Date(d + 'T00:00:00Z'); return t && !Number.isNaN(t.getTime()) && t.toISOString().startsWith(d) ? d : null; }
const versionOf = (v) => (text(v, 20) || '').replace(/^v/i, '') || null;
const plain = (v) => Boolean(v && typeof v === 'object' && !Array.isArray(v));

/** The whole plain prompt for one place, as it is given to an AI. */
export const promptFor = (spec, place) => `${spec.places[place]}\n\n${spec.prompt}\n\n${spec.piece}`;

/** One spec file, checked. A choice's name (`id`) is its `k`; where a file uses one `k` twice, the second is "k.2", so each has its own mark. */
export function readSpec(s, file = 'spec') {
  const bad = (m) => { throw new Error(`${file}: ${m}`); };
  for (const k of ['test_game', 'name', 'spec_version', 'words', 'prompt', 'piece', 'quality', 'prompt_sha256']) if (!text(s[k], 20)) bad(`${k} is missing`);
  if (file !== 'spec' && file !== `${s.test_game}.v${s.spec_version}.json`) bad('the file name must be <test_game>.v<spec_version>.json');
  for (const p of Object.keys(PLACES)) if (!text(s.places && s.places[p], 20)) bad(`places.${p} is missing`);
  if (crypto.createHash('sha256').update(promptFor(s, 'web') + '\n').digest('hex') !== s.prompt_sha256) bad('the prompt is not the one that was agreed (prompt_sha256)');
  const seen = new Map(), rows = (Array.isArray(s.rows) ? s.rows : []).map((r) => {
    if (!PARTS.some(([c]) => c === r.c)) bad(`"${r.l}" has an unknown weight`);
    const n = (seen.get(r.k) || 0) + 1; seen.set(r.k, n);
    return { id: n > 1 ? `${r.k}.${n}` : r.k, section: r.s, choice: r.l, answer: r.a, also: r.o || null, part: r.c, scored: r.b !== true };
  });
  const rules = rows.filter((r) => /^rule\d+$/.test(r.id)).map((r) => r.choice);
  if (!rows.length || !rules.length) bad('there is nothing to score');
  if (new Set(rows.map((r) => r.id)).size !== rows.length) bad('two choices have the same name');
  return { id: s.test_game, name: s.name, version: String(s.spec_version), date: s.date || null, size: s.size || null, genre: s.genre || null, words: s.words, quality: s.quality, prompts: Object.fromEntries(Object.keys(PLACES).map((p) => [p, promptFor(s, p)])), rules, rows, not_scored: s.notscored || [] };
}
/** Every game with its versions, newest first. Gravebolt is the first game; the rest are in order of name. */
export function loadSpecs(dir = SPEC_DIR) {
  const games = new Map();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) { const s = readSpec(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), f); games.set(s.id, [...(games.get(s.id) || []), s].sort((a, b) => Number(b.version) - Number(a.version))); }
  return new Map([...games].sort(([a, [x]], [b, [y]]) => (b === 'gravebolt') - (a === 'gravebolt') || x.name.localeCompare(y.name)));
}

/** The score of each part, and of all rows together (each row counts the same), from the rows that have a mark. With no marks there is no percentage at all. */
export function scoreOf(spec, marks) {
  const sum = (rows) => { const done = rows.filter((r) => marks[r.id]); return { of: rows.length, marked: done.length, pct: done.length ? Math.round(done.reduce((n, r) => n + marks[r.id].mark, 0) / done.length * 100) : null }; };
  const scored = spec.rows.filter((r) => r.scored), all = sum(scored);
  return { scored: all.marked > 0, all, parts: Object.fromEntries(PARTS.map(([id]) => [id, sum(scored.filter((r) => r.part === id))])) };
}
/** What stands for each row: the owner's newest mark, else a machine's. Taking the owner's away (null) brings the machine's back. */
export function marksOf(reviews) {
  const by = { machine: {}, owner: {} };
  for (const r of [...reviews].sort((a, b) => new Date(a.created_at) - new Date(b.created_at))) {
    const s = r.scores || {}; if (!by[s.by] || !plain(s.marks)) continue;
    for (const [k, v] of Object.entries(s.marks)) if (v === null) delete by[s.by][k]; else by[s.by][k] = { mark: Number(v), by: s.by, judge: s.by === 'machine' ? r.reviewer : null, at: new Date(r.created_at).toISOString() };
  }
  return Object.fromEntries([...new Set([...Object.keys(by.machine), ...Object.keys(by.owner)])].map((k) => [k, { ...(by.owner[k] || by.machine[k]), ...(by.owner[k] && by.machine[k] ? { machine: by.machine[k].mark } : {}) }]));
}

export function createTestGames(store, { now = () => new Date(), specs = loadSpecs() } = {}) {
  const specFor = (v) => ((v && own(Object.fromEntries(specs), v.test_game)) || []).find((s) => s.version === versionOf(v.spec_version)) || null;

  /** Add marks to one build, from the list it was made from. Returns what was kept, and the names that are not on that list. */
  async function addMarks(build, { marks, test_game, spec_version } = {}, { by, reviewer = null, id = null, at = null }) {
    const v = build.versions || {}, spec = specFor(v);
    if (v.change_of) throw new Error('That is a change. Score the first build of the game.');
    if (!spec) throw new Error('That run does not say which test game and spec version it was made from, so it can\'t be scored.');
    if ((test_game != null && test_game !== spec.id) || (spec_version != null && versionOf(spec_version) !== spec.version)) throw new Error(`That run was made from ${spec.id} version ${spec.version}, so it is scored from that.`);
    if (!plain(marks)) throw new Error('marks is required: { "<choice>": 1, 0.5 or 0 }');
    const keep = {}, ignored = [];
    for (const [k, m] of Object.entries(marks).slice(0, 500)) { if (spec.rows.some((r) => r.id === k && r.scored) && (MARKS.includes(m) || (m === null && by === 'owner'))) keep[k] = m; else ignored.push(k.slice(0, 60)); }
    if (!Object.keys(keep).length) throw new Error('None of those marks can be used: give 1, 0.5 or 0 for choices on the list.');
    await store.insert('reviews', { id: id || crypto.randomUUID(), build_code: build.build_code, kind: SHEET, reviewer: by === 'machine' ? text(reviewer, 80) || 'Machine' : 'owner', gate_passed: null, gate_total: null, gate_skipped: null, scores: { by, test_game: spec.id, spec_version: spec.version, marks: keep }, overall: null, note: null, created_at: at || now().toISOString() });
    return { recorded: true, marked: Object.keys(keep).length, ...(ignored.length ? { ignored } : {}) };
  }

  /** What a page shows of one build, with its marks from the answer sheet: a function to use on each run the dashboard gives. */
  async function reader() {
    const sheets = new Map(); for (const r of await store.list('reviews', { kind: SHEET }, { orderBy: 'created_at', desc: true, limit: 5000 })) sheets.set(r.build_code, [...(sheets.get(r.build_code) || []), r]);
    return ({ row, versions: v, changes }) => {
      const spec = specFor(v), marks = spec ? marksOf(sheets.get(row.code) || []) : {}, set = v.settings || {};
      return { code: row.code, title: row.title, place: own(PLACES, v.place), made_from: own(MADE_FROM, v.made_from), forge_version: forgeVersionOf(v.forge_version), forge_date: forgeDateOf(v.forge_date), model: row.model_label, effort: text(set.effort ?? set.Effort ?? v.effort, 40), spec_version: versionOf(v.spec_version), can_score: Boolean(spec),
        started_at: row.started_at, status: row.status, outcome: row.outcome, minutes: row.status === 'finished' ? row.working ?? row.minutes : null, usd: row.spend.usd == null ? null : Math.round((row.spend.usd + row.assets_usd) * 100) / 100, usd_unknown: row.spend.unknown || null, usd_so_far: Boolean(row.spend.so_far), usd_at_least: Boolean(row.spend.at_least), usd_reported: row.spend.basis === 'reported', usd_note: row.spend.note, system: row.system_label, changes, score: spec ? scoreOf(spec, marks) : null, marks };
    };
  }
  /** The page: every game with its versions, and under it every build of it with its scores. `runs` comes from the dashboard (rows as it shows them). */
  async function page(runs) {
    const buildOf = await reader();
    return { parts: PARTS, games: [...specs].map(([id, versions]) => ({ id, name: versions[0].name, versions, builds: runs.filter((r) => r.versions.test_game === id).map(buildOf) })) };
  }
  const nameOf = (id) => (own(Object.fromEntries(specs), id) || [{}])[0].name || null;
  return { addMarks, page, reader, nameOf };
}
