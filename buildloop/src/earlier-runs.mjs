/**
 * earlier-runs.mjs - add ForgeBench runs that were not reported live, for example before their computer had a reporting key (2026-12-27). The person signs in with the
 * PIN, picks ForgeBench's results file, sees what would be added, then confirms. Safe by design:
 *   - only ever adds: nothing already on the dashboard is changed, and a run goes in the Benchmark group unless the file says
 *     `group: "control"` (Control runs count in control against test, so the page shows each run's group before anything is saved);
 *   - a run that is already there (same run id, started within ten minutes) is skipped, so using the same file twice adds nothing;
 *   - each run is marked as added later (versions.added_later), so it can never pass for one reported live;
 *   - one bad entry stops the whole file before anything is written;
 *   - pictures come separately: this only says which of a run's pictures are missing (by their sha256), and the page then sends those one at
 *     a time through the PIN-only screenshots route. A run already here gets its missing pictures and nothing else;
 *   - ids are worked out from the run itself, so if a save is cut short, running it again fills in what is missing.
 */
import { RUN_OUTCOMES, cleanFacts, cleanTime } from './run-facts.mjs';
import crypto from 'node:crypto';
import { cleanName } from './report-key.mjs';
import { findModel } from './models.mjs';
import { ENGINES } from './service.mjs';
import { LIMITS, MIMES, shotId, takenAt } from './screenshots.mjs';

const ADDABLE = ['benchmark', 'control'], CHECKS = ['checks_passed', 'checks_failed', 'checks_unclear', 'checks_not_applicable'];
const MAX_RUNS = 100, MAX_HOURS = 24, MAX_DAYS = 90, SAME_START = 10 * 60000;
const TOKENS = { input: 'tokens_in', output: 'tokens_out', cache_read: 'tokens_cache_read', cache_write: 'tokens_cache_write' };
const str = (v, n) => { const t = v == null ? '' : String(v).replace(/\s+/g, ' ').trim(); return t ? t.slice(0, n) : null; };
const hash = (...parts) => crypto.createHash('sha256').update(parts.join('|')).digest('hex');

export function createEarlierRuns(store, { now = () => new Date(), service }) {
  function clean(r, i) {
    const bad = (why) => { throw new Error(`Run ${i + 1}${r && r.run ? ` (${str(r.run, 40)})` : ''}: ${why}`); };
    if (!r || typeof r !== 'object' || Array.isArray(r)) bad('is not a run.');
    const run = str(r.run, 80) || bad('has no run id.'), game = str(r.game, 200) || bad('has no game name.'), computer = cleanName(r.computer) || bad('has no computer name.');
    const group = r.group == null || r.group === '' ? 'benchmark' : String(r.group).trim().toLowerCase();
    if (!ADDABLE.includes(group)) bad('has a group that can\'t be added here. Use benchmark or control.');
    const odd = Object.keys(r).find((k) => k.startsWith('checks_') && !CHECKS.includes(k)); if (odd) bad(`${str(odd, 40)} is not a known field. Use ${CHECKS.join(', ')}.`);
    const time = (k) => { const v = String(r[k] || ''); if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)$/.test(v) || Number.isNaN(Date.parse(v))) bad(`${k} must be a full date and time with its time zone.`); return Date.parse(v); };
    const start = time('started_at'), end = time('ended_at'), t = now().getTime();
    if (end <= start) bad('ends before it starts.');
    if (end > t + 60000) bad('ends in the future.');
    if (end - start > MAX_HOURS * 3600000) bad(`is longer than ${MAX_HOURS} hours.`);
    if (start < t - MAX_DAYS * 86400000) bad(`is more than ${MAX_DAYS} days old.`);
    const num = (k, max) => { if (r[k] == null) return null; const n = Number(r[k]); if (typeof r[k] === 'boolean' || r[k] === '' || !Number.isFinite(n) || n < 0 || n > max) bad(`${k} is not a sensible number.`); return n; };
    const engine = String(r.engine || 'unreal').toLowerCase(); if (!ENGINES.includes(engine)) bad(`engine must be one of ${ENGINES.join(', ')}.`);
    /* One model is often listed twice, once under the name its host uses ("anthropic.claude-..."). */
    const names = [...new Set([r.model].flat().map((m) => str(m, 120)).filter(Boolean).map((m) => m.replace(/^anthropic\./, '')))];
    const model = names.find((m) => findModel(m)) || names[0] || null;
    const [passed, failed, unclear, na] = CHECKS.map((k) => num(k, 1000));
    const outcome = RUN_OUTCOMES.includes(r.outcome) ? r.outcome : /^stopped$/i.test(String(r.result || '')) ? 'stopped' : /^(done|passed)$/i.test(String(r.result || '')) && !failed ? 'shipped' : 'partial';
    const build = num('build_minutes', MAX_HOURS * 60);
    const tokens = Object.fromEntries(Object.entries(TOKENS).map(([k, from]) => [k, Math.round(num(from, 1e12) || 0)]));
    const id = hash('earlier', computer, run, start);
    const on = str(r.build_code, 24); if (on && !/^FB-[A-Z0-9]{4,24}$/.test(on)) bad('build_code must look like FB-XXXXXXXX.');
    if (r.pictures != null && !Array.isArray(r.pictures)) bad('pictures must be a list.');
    const pictures = (r.pictures || []).map((x, k) => {
      const no = (why) => bad(`picture ${k + 1}: ${why}`);
      if (!x || typeof x !== 'object') no('is not a picture.');
      if (!MIMES[x.mime]) no('only JPEG, WebP or PNG pictures (mime).');
      if (!/^[0-9a-f]{64}$/.test(String(x.sha256 || '')) || !(Number(x.bytes) >= 100)) no('the picture data can\'t be read.');
      if (Number(x.bytes) > LIMITS.image_bytes) no(`is too big (${Math.round(x.bytes / 1024)} KB; the limit is ${LIMITS.image_bytes / 1024} KB).`);
      try { takenAt(x.taken_at, now()); } catch (e) { no(e.message); }
      return x.sha256;
    });
    if (pictures.length > LIMITS.per_target) bad(`has ${pictures.length} pictures. The limit is ${LIMITS.per_target}.`);
    return { code: 'FB-' + id.slice(0, 10).toUpperCase(), id, on, pictures, from: i, run, group, game, computer, start, end, engine, engine_version: str(r.engine_version, 40), model, outcome, build, tokens, facts: cleanFacts(r.facts), time: cleanTime(r.time), cost: num('cost_usd', 10000), cost_from: str(r.cost_from, 80),
      /* Checks that don't apply to this game are counted on their own: never in the total, never against the result. */
      checks: passed == null && failed == null && !unclear && !na ? null : { passed: passed || 0, failed: failed || 0, unclear: unclear || 0, not_applicable: na || 0, total: (passed || 0) + (failed || 0) + (unclear || 0) },
      failed: (Array.isArray(r.failed_checks) ? r.failed_checks : []).slice(0, 30).map((x) => str(x, 120)).filter(Boolean), note: str(r.note, 600) };
  }

  async function write(x) {
    const iso = (t) => new Date(t).toISOString();
    const once = async (table, id, row) => { if (!await store.get(table, id)) await store.insert(table, { id, ...row }); };
    if (!await store.get('builds', x.code)) {
      const joined = await service.merger.findMatch(x.game, x.computer);
      const game = joined || await service.saveGame({ name: x.game, engine: x.engine });
      const before = (await store.list('builds', { game_id: game.game_id }, { limit: 5000 })).filter((b) => new Date(b.started_at).getTime() < x.start).sort((a, b) => new Date(a.started_at) - new Date(b.started_at)).pop();
      await store.insert('builds', { build_code: x.code, game_id: game.game_id, revision_of: before ? before.build_code : null, revision_no: before ? Number(before.revision_no || 0) + 1 : 0, harness: 'ForgeBench', agent: 'Claude Code', model: x.model, engine: x.engine, engine_version: x.engine_version,
        reporter: x.computer, cohort: x.group, what_building: `A ForgeBench ${x.group} build of ${x.game} on ${x.computer}.${x.note ? ' ' + x.note : ''}`, started_at: iso(x.start), ended_at: iso(x.end), status: 'finished', outcome: x.outcome, summary: x.note, versions: { run: x.run, computer: x.computer, kind: 'ForgeBench', added_later: iso(now()), ...(x.facts ? { facts: x.facts } : {}), ...(x.checks ? { checks: x.checks } : {}) } });
    }
    if (x.build) {
      const mid = Math.min(x.end, x.start + x.build * 60000);
      await once('stages', x.id + '-build', { build_code: x.code, name: 'building', kind: 'building', status: 'done', started_at: iso(x.start), ended_at: iso(mid), note: 'Build minutes from the ForgeBench results file.' });
      if (x.end - mid >= 6000) await once('stages', x.id + '-check', { build_code: x.code, name: 'checking', kind: 'testing', status: 'done', started_at: iso(mid), ended_at: iso(x.end), note: 'The rest of the run: opening the project and checking the game.' });
    }
    if (x.time) await once('problems', x.id + '-time', { build_code: x.code, stage: 'metrics', error: 'Time by activity from the ForgeBench results file', cause: JSON.stringify({ source: 'run', time: x.time }), created_at: iso(x.end) });
    if (x.cost || Object.values(x.tokens).some(Boolean)) await once('problems', x.id + '-metrics', { build_code: x.code, stage: 'metrics', error: 'Token totals and cost from the ForgeBench results file', cause: JSON.stringify({ source: 'agent', tokens: x.tokens, ...(x.cost ? { cost_usd: x.cost, cost_from: x.cost_from } : {}) }), created_at: iso(x.end) });
    if (x.checks) await once('reviews', x.id + '-checks', { build_code: x.code, kind: 'gate', reviewer: 'ForgeBench checks', gate_passed: x.checks.passed, gate_total: x.checks.total, gate_skipped: x.checks.unclear, scores: {}, note: [x.failed.length ? 'Failed: ' + x.failed.join('; ') + '.' : '', x.checks.unclear ? `${x.checks.unclear} unclear.` : '', x.checks.not_applicable ? `${x.checks.not_applicable} not applicable.` : '', x.note || ''].filter(Boolean).join(' ') || null, created_at: iso(x.end) });
  }

  /** What a results file would add; with `confirm: true` it is added. */
  return async function earlierRuns({ runs, confirm } = {}) {
    if (!Array.isArray(runs) || !runs.length) throw new Error('No runs found in that file.');
    if (runs.length > MAX_RUNS) throw new Error(`Add at most ${MAX_RUNS} runs at a time.`);
    const list = runs.map(clean).sort((a, b) => a.start - b.start);
    if (new Set(list.map((x) => x.code)).size !== list.length) throw new Error('The file lists the same run twice.');
    const builds = await store.list('builds', {}, { orderBy: 'started_at', desc: true, limit: 5000 });
    /* Everything is checked before anything is saved, so a wrong build code stops the whole file too. */
    for (const x of list) if (x.on) {
      const b = builds.find((k) => k.build_code === x.on) || await store.get('builds', x.on), has = b && b.versions && b.versions.run;
      if (!b) throw new Error(`Run ${x.from + 1} (${x.run}): ${x.on} is not on this dashboard.`);
      if (has && has !== x.run) throw new Error(`Run ${x.from + 1} (${x.run}): ${x.on} is a different run (${str(has, 40)}).`);
      x.same = b;
    }
    const out = [];
    for (const x of list) {
      const same = x.same || builds.find((b) => b.build_code === x.code || (b.versions && b.versions.run === x.run && Math.abs(new Date(b.started_at).getTime() - x.start) < SAME_START)), there = Boolean(same);
      const partial = builds.some((b) => b.build_code === x.code);
      if (confirm === true && (!there || partial)) await write(x);
      const code = same ? same.build_code : x.code, have = same && x.pictures.length ? new Set((await store.list('screenshots', { kind: 'run', target: code }, { limit: 500 })).map((k) => k.id)) : new Set();
      const seen = new Set(), missing = x.pictures.flatMap((sha, k) => { const id = shotId(code, sha); if (have.has(id) || seen.has(id)) return []; seen.add(id); return [k]; });
      const room = Math.max(0, LIMITS.per_target - have.size);
      out.push({ from: x.from, pictures: { total: x.pictures.length, missing: missing.slice(0, room), no_room: Math.max(0, missing.length - room) }, code, run: x.run, group: same ? same.group_override || same.cohort || x.group : x.group, note: x.note, game: x.game, computer: x.computer, model: x.model, started_at: new Date(x.start).toISOString(), ended_at: new Date(x.end).toISOString(), minutes: Math.round((x.end - x.start) / 6000) / 10, cost: x.cost, outcome: x.outcome, checks: x.checks, already_there: there });
    }
    return { added: confirm === true ? out.filter((x) => !x.already_there).length : 0, to_add: out.filter((x) => !x.already_there).length, already_there: out.filter((x) => x.already_there).length, saved: confirm === true, runs: out };
  };
}
