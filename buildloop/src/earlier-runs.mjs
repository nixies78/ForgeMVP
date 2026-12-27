/**
 * earlier-runs.mjs - add benchmark runs that finished before their computer had a reporting key (2026-12-27). The person signs in with the
 * PIN, picks ForgeBench's results file, sees what would be added, then confirms. Safe by design:
 *   - only ever adds: nothing already on the dashboard is changed, and every run added goes in the Benchmark group;
 *   - a run that is already there (same run id, started within ten minutes) is skipped, so using the same file twice adds nothing;
 *   - each run is marked as added later (versions.added_later), so it can never pass for one reported live;
 *   - one bad entry stops the whole file before anything is written;
 *   - ids are worked out from the run itself, so if a save is cut short, running it again fills in what is missing.
 */
import crypto from 'node:crypto';
import { cleanName } from './report-key.mjs';
import { findModel } from './models.mjs';
import { ENGINES } from './service.mjs';

const MAX_RUNS = 100, MAX_HOURS = 24, MAX_DAYS = 90, SAME_START = 10 * 60000;
const TOKENS = { input: 'tokens_in', output: 'tokens_out', cache_read: 'tokens_cache_read', cache_write: 'tokens_cache_write' };
const str = (v, n) => { const t = v == null ? '' : String(v).replace(/\s+/g, ' ').trim(); return t ? t.slice(0, n) : null; };
const hash = (...parts) => crypto.createHash('sha256').update(parts.join('|')).digest('hex');

export function createEarlierRuns(store, { now = () => new Date(), service }) {
  function clean(r, i) {
    const bad = (why) => { throw new Error(`Run ${i + 1}${r && r.run ? ` (${str(r.run, 40)})` : ''}: ${why}`); };
    if (!r || typeof r !== 'object' || Array.isArray(r)) bad('is not a run.');
    const run = str(r.run, 80) || bad('has no run id.'), game = str(r.game, 200) || bad('has no game name.'), computer = cleanName(r.computer) || bad('has no computer name.');
    if (r.group != null && String(r.group).toLowerCase() !== 'benchmark') bad('is not a benchmark run. Only benchmark runs can be added here.');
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
    const passed = num('checks_passed', 1000), failed = num('checks_failed', 1000), unclear = num('checks_unclear', 1000);
    const outcome = ['shipped', 'partial', 'abandoned'].includes(r.outcome) ? r.outcome : /^(done|passed)$/i.test(String(r.result || '')) && !failed ? 'shipped' : 'partial';
    const build = num('build_minutes', MAX_HOURS * 60);
    const tokens = Object.fromEntries(Object.entries(TOKENS).map(([k, from]) => [k, Math.round(num(from, 1e12) || 0)]));
    const id = hash('earlier', computer, run, start);
    return { code: 'FB-' + id.slice(0, 10).toUpperCase(), id, run, game, computer, start, end, engine, engine_version: str(r.engine_version, 40), model, outcome, build, tokens, cost: num('cost_usd', 10000), cost_from: str(r.cost_from, 80),
      checks: passed == null && failed == null ? null : { passed: passed || 0, total: (passed || 0) + (failed || 0) + (unclear || 0), unclear: unclear || 0 },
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
        reporter: x.computer, cohort: 'benchmark', what_building: `A ForgeBench benchmark build of ${x.game} on ${x.computer}.`, started_at: iso(x.start), ended_at: iso(x.end), status: 'finished', outcome: x.outcome, summary: x.note, versions: { run: x.run, computer: x.computer, kind: 'ForgeBench', added_later: iso(now()) } });
    }
    if (x.build) {
      const mid = Math.min(x.end, x.start + x.build * 60000);
      await once('stages', x.id + '-build', { build_code: x.code, name: 'building', kind: 'building', status: 'done', started_at: iso(x.start), ended_at: iso(mid), note: 'Build minutes from the ForgeBench results file.' });
      if (x.end - mid >= 6000) await once('stages', x.id + '-check', { build_code: x.code, name: 'checking', kind: 'testing', status: 'done', started_at: iso(mid), ended_at: iso(x.end), note: 'The rest of the run: opening the project and checking the game.' });
    }
    if (x.cost || Object.values(x.tokens).some(Boolean)) await once('problems', x.id + '-metrics', { build_code: x.code, stage: 'metrics', error: 'Token totals and cost from the ForgeBench results file', cause: JSON.stringify({ source: 'agent', tokens: x.tokens, ...(x.cost ? { cost_usd: x.cost, cost_from: x.cost_from } : {}) }), created_at: iso(x.end) });
    if (x.checks) await once('reviews', x.id + '-checks', { build_code: x.code, kind: 'gate', reviewer: 'ForgeBench checks', gate_passed: x.checks.passed, gate_total: x.checks.total, gate_skipped: x.checks.unclear, scores: {}, note: [x.failed.length ? 'Failed: ' + x.failed.join('; ') + '.' : '', x.checks.unclear ? `${x.checks.unclear} unclear.` : '', x.note || ''].filter(Boolean).join(' ') || null, created_at: iso(x.end) });
  }

  /** What a results file would add; with `confirm: true` it is added. */
  return async function earlierRuns({ runs, confirm } = {}) {
    if (!Array.isArray(runs) || !runs.length) throw new Error('No runs found in that file.');
    if (runs.length > MAX_RUNS) throw new Error(`Add at most ${MAX_RUNS} runs at a time.`);
    const list = runs.map(clean).sort((a, b) => a.start - b.start);
    if (new Set(list.map((x) => x.code)).size !== list.length) throw new Error('The file lists the same run twice.');
    const builds = await store.list('builds', {}, { orderBy: 'started_at', desc: true, limit: 5000 });
    const out = [];
    for (const x of list) {
      const there = builds.some((b) => b.build_code === x.code || (b.versions && b.versions.run === x.run && Math.abs(new Date(b.started_at).getTime() - x.start) < SAME_START));
      const partial = builds.some((b) => b.build_code === x.code);
      if (confirm === true && (!there || partial)) await write(x);
      out.push({ code: x.code, run: x.run, game: x.game, computer: x.computer, model: x.model, started_at: new Date(x.start).toISOString(), ended_at: new Date(x.end).toISOString(), minutes: Math.round((x.end - x.start) / 6000) / 10, cost: x.cost, outcome: x.outcome, checks: x.checks, already_there: there });
    }
    return { added: confirm === true ? out.filter((x) => !x.already_there).length : 0, to_add: out.filter((x) => !x.already_there).length, already_there: out.filter((x) => x.already_there).length, saved: confirm === true, runs: out };
  };
}
