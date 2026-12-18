/**
 * dashboard.mjs - what the dashboard page reads (2026-12-18): one overview (counts, the activity bar's series, people, games and
 * the runs table rows) and one run in full (stages, problems, report log, reviews, game card). Pure functions over the store, no
 * HTTP. Filters: from, to, person, game, status, tests (test rows are left out unless asked for).
 *
 * Scale: every table is read once per request (the store caps a read at 5000 rows, newest kept for problems and reports) and
 * the result is kept for a few seconds, so a page that refreshes often costs one read per table per few seconds. That serves a few
 * hundred runs; past about 2000 runs or 5000 reports a day the overview should move to SQL aggregates (see the notes at the
 * foot of the dashboard page).
 */

import { groupProblems, plainProblem } from './problem-words.mjs';

const TEST_NAME = /^zz test|smoke test/i;
const iso = (d) => new Date(d).toISOString();
const mins = (a, b) => (a && b ? Math.round(((new Date(b) - new Date(a)) / 60000) * 10) / 10 : null);
const clip = (s, n) => (s == null ? s : String(s).replace(/\s+/g, ' ').slice(0, n));

/** The stage name's usual kind, for stages logged before kinds existed. */
export const KIND_OF_NAME = [
  [/^(test|playtest|qa|verify)/i, 'testing'],
  [/^(fix|debug|repair)/i, 'fixing'],
  [/^(wait|idle|blocked)/i, 'waiting'],
  [/^(setup|plan|design|research|brief)/i, 'planning'],
  [/^(publish|release|ship|upload)/i, 'publishing']
];
export const kindOfStage = (s) => s.kind || ((KIND_OF_NAME.find(([re]) => re.test(s.name)) || [])[1]) || 'building';

/** The person: the build's reporter, else the "<Name> - " the game name starts with, else unknown. */
export function personOf(build, game) {
  if (build.reporter) return { name: build.reporter, from: 'reporter' };
  const m = String((game && game.name) || '').match(/^(.{1,30}?) - /);
  if (m && !TEST_NAME.test(game.name)) return { name: m[1], from: 'game name' };
  return { name: null, from: null };
}
export const isTest = (build, game) => TEST_NAME.test((game && game.name) || '') || /smoke/i.test(build.harness || '');

function metricsOf(problems) {
  const row = problems.find((p) => p.stage === 'metrics' && p.cause);
  if (!row) return null;
  try { const m = JSON.parse(row.cause); return m && typeof m === 'object' ? m : null; } catch { return null; }
}

/** Where the time went: measured activity minutes from the session's metrics row when there is one, else stage minutes by kind. */
export function breakdownOf(stages, problems, b) {
  const m = metricsOf(problems);
  if (m && m.activity_minutes && Object.keys(m.activity_minutes).length) {
    const parts = Object.entries(m.activity_minutes).map(([k, v]) => ({ k, min: Number(v) || 0 })).filter((x) => x.min > 0);
    return { source: 'measured', parts, working: Math.round((m.working_seconds || 0) / 6) / 10, waiting: Math.round((m.waiting_seconds || 0) / 6) / 10 };
  }
  const by = {};
  for (const s of stages) { const k = kindOfStage(s); by[k] = (by[k] || 0) + (mins(s.started_at, s.ended_at) || 0); }
  const parts = Object.entries(by).map(([k, min]) => ({ k, min: Math.round(min * 10) / 10 })).filter((x) => x.min > 0);
  return { source: parts.length ? 'stages' : 'none', parts, working: null, waiting: m ? Math.round((m.waiting_seconds || 0) / 6) / 10 : null };
}

export function createDashboard(store, { now = () => new Date(), ttlMs = 5000 } = {}) {
  let cache = null;

  async function load() {
    if (cache && Date.now() - cache.t < ttlMs) return cache.v;
    const big = { limit: 5000 };
    const [builds, games, stages, problems, reports, reviews, feedback] = await Promise.all([
      store.list('builds', {}, { orderBy: 'started_at', desc: true, limit: 5000 }), store.list('games', {}, big), store.list('stages', {}, big),
      store.list('problems', {}, { orderBy: 'created_at', desc: true, limit: 5000 }), store.list('reports', {}, { orderBy: 'at', desc: true, limit: 5000 }),
      store.list('reviews', {}, big), store.list('feedback', {}, big)
    ]);
    const group = (rows, key) => { const m = new Map(); for (const r of rows) { const k = r[key]; if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };
    const v = { builds, games: new Map(games.map((g) => [g.game_id, g])), stages: group(stages, 'build_code'), problems: group(problems, 'build_code'), reports: group(reports, 'build_code'), allReports: reports, reviews: group(reviews, 'build_code'), feedback: new Map(feedback.map((f) => [f.build_code, f])) };
    cache = { t: Date.now(), v };
    return v;
  }

  const filterOf = (q = {}) => ({
    from: q.from ? new Date(q.from).getTime() : null, to: q.to ? new Date(q.to).getTime() : null,
    person: q.person ? String(q.person).slice(0, 60) : null, game: q.game ? String(q.game).slice(0, 40) : null,
    status: ['running', 'finished'].includes(q.status) ? q.status : null, cohort: ['control', 'test'].includes(q.cohort) ? q.cohort : null, tests: q.tests === '1' || q.tests === 1 || q.tests === true
  });

  function rowOf(b, d) {
    const g = d.games.get(b.game_id) || null;
    const stages = (d.stages.get(b.build_code) || []).sort((x, y) => new Date(x.started_at) - new Date(y.started_at));
    const problems = d.problems.get(b.build_code) || [];
    const who = personOf(b, g);
    const real = problems.filter((p) => p.stage !== 'metrics');
    const rep = d.reports.get(b.build_code) || [];
    const fb = d.feedback.get(b.build_code);
    return {
      code: b.build_code, game_id: b.game_id, game: (g && g.name) || b.game_id, person: who.name, person_from: who.from, cohort: b.cohort || null, test: isTest(b, g),
      started_at: iso(b.started_at), ended_at: b.ended_at ? iso(b.ended_at) : null, minutes: mins(b.started_at, b.ended_at), status: b.status, outcome: b.outcome,
      rating: fb ? fb.rating : null, engine: b.engine, harness: b.harness, model: b.model, revision: b.revision_no,
      stages: stages.length, problems: real.length, follow_ups: real.filter((p) => /follow-up/.test(p.cause || '')).length,
      minutes_lost: Math.round(real.reduce((n, p) => n + (Number(p.minutes_lost) || 0), 0) * 10) / 10, reports: rep.length,
      breakdown: breakdownOf(stages, problems, b)
    };
  }

  const keep = (row, f) => {
    const t = new Date(row.started_at).getTime();
    if (!f.tests && row.test) return false;
    if (f.from && t < f.from) return false;
    if (f.to && t >= f.to) return false;
    if (f.person && (f.person === '(unknown)' ? row.person : row.person !== f.person)) return false;
    if (f.game && row.game_id !== f.game) return false;
    if (f.status && row.status !== f.status) return false;
    if (f.cohort && row.cohort !== f.cohort) return false;
    return true;
  };

  /** The activity bar: report calls per bucket, split by person or game. Before the report log began, stages, problems and run starts stand in for it. */
  function activity(d, f, rows, { bucket, by }) {
    const allowed = new Set(rows.map((r) => r.code));
    const info = new Map(d.builds.map((b) => [b.build_code, b]));
    const events = [];
    const cut = d.allReports.length ? Math.min(...d.allReports.map((r) => new Date(r.at).getTime())) : Infinity;
    for (const r of d.allReports) if (r.build_code && allowed.has(r.build_code)) events.push({ t: new Date(r.at).getTime(), code: r.build_code });
    for (const b of d.builds) {
      if (!allowed.has(b.build_code)) continue;
      const early = (t) => t < cut;
      if (early(new Date(b.started_at).getTime())) events.push({ t: new Date(b.started_at).getTime(), code: b.build_code });
      for (const s of d.stages.get(b.build_code) || []) if (early(new Date(s.started_at).getTime())) events.push({ t: new Date(s.started_at).getTime(), code: b.build_code });
      for (const p of d.problems.get(b.build_code) || []) if (early(new Date(p.created_at).getTime())) events.push({ t: new Date(p.created_at).getTime(), code: b.build_code });
    }
    const rowBy = new Map(rows.map((r) => [r.code, r]));
    const label = (code) => { const r = rowBy.get(code); return by === 'game' ? r.game : r.person || '(unknown)'; };
    const step = bucket === 'hour' ? 3600000 : 86400000;
    const floor = (t) => (bucket === 'hour' ? Math.floor(t / step) * step : Date.UTC(new Date(t).getUTCFullYear(), new Date(t).getUTCMonth(), new Date(t).getUTCDate()));
    const inRange = events.filter((e) => (!f.from || e.t >= f.from) && (!f.to || e.t < f.to));
    if (!inRange.length) return { bucket, by, buckets: [], keys: [], series: {}, total: [], cutover: Number.isFinite(cut) ? iso(cut) : null };
    const lo = floor(Math.min(...inRange.map((e) => e.t)));
    const hi = floor(Math.max(...inRange.map((e) => e.t), now().getTime()));
    const buckets = [];
    for (let t = lo; t <= hi && buckets.length < 800; t += step) buckets.push(t);
    const count = new Map();
    for (const e of inRange) { const k = label(e.code); count.set(k, (count.get(k) || 0) + 1); }
    const top = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k]) => k);
    const keys = count.size > 8 ? [...top, 'Other'] : top;
    const series = Object.fromEntries(keys.map((k) => [k, buckets.map(() => 0)]));
    for (const e of inRange) { const k = top.includes(label(e.code)) ? label(e.code) : 'Other'; const i = Math.round((floor(e.t) - lo) / step); if (series[k] && i >= 0 && i < buckets.length) series[k][i]++; }
    const total = buckets.map((_, i) => keys.reduce((n, k) => n + series[k][i], 0));
    return { bucket, by, buckets: buckets.map(iso), keys, series, total, cutover: Number.isFinite(cut) ? iso(cut) : null };
  }

  async function overview(q = {}) {
    const d = await load();
    const f = filterOf(q);
    const allRows = d.builds.map((b) => rowOf(b, d));
    /* The filter lists show everything that exists (minus tests unless asked), so choosing one does not empty the other. */
    const visible = allRows.filter((r) => f.tests || !r.test);
    const rows = visible.filter((r) => keep(r, f));
    const span = f.from ? ((f.to || now().getTime()) - f.from) : rows.length ? now().getTime() - Math.min(...rows.map((r) => new Date(r.started_at).getTime())) : 0;
    const bucket = q.bucket === 'hour' || q.bucket === 'day' ? q.bucket : span <= 4 * 86400000 ? 'hour' : 'day';
    const by = q.by === 'game' ? 'game' : 'person';
    const people = new Map();
    const games = new Map();
    for (const r of visible) {
      const p = people.get(r.person || '(unknown)') || { name: r.person || '(unknown)', from: r.person_from, runs: 0, reports: 0, last: null };
      p.runs++; p.reports += r.reports; if (!p.last || r.started_at > p.last) p.last = r.started_at; people.set(p.name, p);
      const g = games.get(r.game_id) || { id: r.game_id, name: r.game, description: (d.games.get(r.game_id) || {}).description || null, runs: 0, people: new Set(), last: null };
      g.runs++; if (r.person) g.people.add(r.person); if (!g.last || r.started_at > g.last) g.last = r.started_at; games.set(r.game_id, g);
    }
    const sum = (k) => rows.reduce((n, r) => n + (r[k] || 0), 0);
    return {
      as_of: iso(now()), filters: { ...q }, tests_hidden: !f.tests, tests_count: allRows.filter((r) => r.test).length, total_runs: visible.length,
      kpis: { runs: rows.length, running: rows.filter((r) => r.status === 'running').length, people: new Set(rows.map((r) => r.person).filter(Boolean)).size, games: new Set(rows.map((r) => r.game_id)).size,
        minutes: Math.round(sum('minutes')), problems: sum('problems'), minutes_lost: Math.round(sum('minutes_lost')), reports: sum('reports') },
      activity: activity(d, f, rows, { bucket, by }),
      people: [...people.values()].sort((a, b) => b.runs - a.runs), games: [...games.values()].map((g) => ({ ...g, people: [...g.people] })).sort((a, b) => (a.last < b.last ? 1 : -1)),
      compare: compareOf(rows),
      game_rows: gameRows(rows, d).sort((a, b) => (a.last < b.last ? 1 : -1)),
      runs: rows.slice(0, 500), runs_total: rows.length
    };
  }

  const mergeParts = (rows) => {
    const by = {}; let waiting = 0, working = 0, seenW = false;
    for (const r of rows) { for (const p of r.breakdown.parts) by[p.k] = (by[p.k] || 0) + p.min; if (r.breakdown.waiting != null) { waiting += r.breakdown.waiting; seenW = true; } if (r.breakdown.working != null) working += r.breakdown.working; }
    return { parts: Object.entries(by).map(([k, min]) => ({ k, min: Math.round(min * 10) / 10 })).filter((x) => x.min > 0).sort((a, b) => b.min - a.min), waiting: seenW ? Math.round(waiting * 10) / 10 : null, working: seenW ? Math.round(working * 10) / 10 : null };
  };
  const problemRows = (rows, d) => rows.flatMap((r) => (d.problems.get(r.code) || []).filter((p) => p.stage !== 'metrics').map((p) => ({ run: r.code, stage: p.stage, error: p.error, cause: p.cause, fix: p.fix, minutes_lost: p.minutes_lost })));

  /** Control against test: per run averages, only when runs are marked. */
  function compareOf(rows) {
    const out = {};
    for (const c of ['control', 'test']) {
      const rs = rows.filter((r) => r.cohort === c); if (!rs.length) continue;
      const done = rs.filter((r) => r.minutes != null);
      const avg = (a, k) => (a.length ? Math.round(a.reduce((n, r) => n + (r[k] || 0), 0) / a.length * 10) / 10 : null);
      out[c] = { runs: rs.length, games: new Set(rs.map((r) => r.game_id)).size, avg_minutes: avg(done, 'minutes'), avg_problems: avg(rs, 'problems'), avg_minutes_lost: avg(rs, 'minutes_lost'), shipped: rs.filter((r) => r.outcome === 'shipped').length };
    }
    return Object.keys(out).length ? out : null;
  }

  /** One row per game, from the runs that pass the filters. */
  function gameRows(rows, d) {
    const by = new Map();
    for (const r of rows) { if (!by.has(r.game_id)) by.set(r.game_id, []); by.get(r.game_id).push(r); }
    return [...by.entries()].map(([id, rs]) => {
      rs.sort((a, b) => (a.started_at < b.started_at ? 1 : -1));
      const g = d.games.get(id) || {};
      const top = groupProblems(problemRows(rs, d))[0] || null;
      const m = mergeParts(rs);
      return { id, game: rs[0].game, description: g.description || null, test: rs.every((r) => r.test), runs: rs.length, open: rs.filter((r) => r.status === 'running').length,
        people: [...new Set(rs.map((r) => r.person).filter(Boolean))], cohorts: [...new Set(rs.map((r) => r.cohort).filter(Boolean))], first: rs[rs.length - 1].started_at, last: rs[0].started_at, last_code: rs[0].code, outcome: rs[0].status === 'running' ? 'open' : rs[0].outcome,
        minutes: Math.round(rs.reduce((n, r) => n + (r.minutes || 0), 0) * 10) / 10, problems: rs.reduce((n, r) => n + r.problems, 0), minutes_lost: Math.round(rs.reduce((n, r) => n + r.minutes_lost, 0) * 10) / 10,
        reports: rs.reduce((n, r) => n + r.reports, 0), breakdown: { parts: m.parts, waiting: m.waiting, working: m.working }, top_problem: top ? { title: top.title, count: top.count, minutes_lost: top.minutes_lost } : null };
    });
  }

  /** One game in full: every run together, where the time went, and the problems in plain English. */
  async function game(id, q = {}) {
    const d = await load();
    const g = d.games.get(id);
    const all = d.builds.filter((b) => b.game_id === id).map((b) => rowOf(b, d));
    if (!g && !all.length) return null;
    const f = filterOf(q);
    const rows = all.filter((r) => f.tests || !r.test).sort((a, b) => (a.started_at < b.started_at ? 1 : -1));
    const m = mergeParts(rows);
    const probs = problemRows(rows, d);
    const groups = groupProblems(probs);
    const stepIns = probs.filter((p) => plainProblem(p).id === 'follow-up').length;
    return {
      game: { id, name: (g && g.name) || id, description: (g && g.description) || null, engine: (g && g.engine) || (rows[0] && rows[0].engine) || null, has_design: Boolean(g && g.gdd) },
      people: [...new Set(rows.map((r) => r.person).filter(Boolean))], runs: rows.map((r) => ({ code: r.code, started_at: r.started_at, minutes: r.minutes, status: r.status, outcome: r.outcome, person: r.person, problems: r.problems, minutes_lost: r.minutes_lost, revision: r.revision })),
      totals: { runs: rows.length, minutes: Math.round(rows.reduce((n, r) => n + (r.minutes || 0), 0) * 10) / 10, problems: probs.length - stepIns, minutes_lost: Math.round(rows.reduce((n, r) => n + r.minutes_lost, 0) * 10) / 10, step_ins: stepIns, reports: rows.reduce((n, r) => n + r.reports, 0) },
      breakdown: m, problem_groups: groups
    };
  }

  async function run(code) {
    const d = await load();
    const b = d.builds.find((x) => x.build_code === code);
    if (!b) return null;
    const g = d.games.get(b.game_id) || null;
    const row = rowOf(b, d);
    const stages = (d.stages.get(code) || []).sort((x, y) => new Date(x.started_at) - new Date(y.started_at)).map((s) => ({ name: s.name, kind: kindOfStage(s), status: s.status, started_at: iso(s.started_at), minutes: mins(s.started_at, s.ended_at), note: clip(s.note, 300) }));
    const rawProblems = (d.problems.get(code) || []).filter((p) => p.stage !== 'metrics').map((p) => ({ run: code, stage: p.stage, error: p.error, cause: p.cause, fix: p.fix, minutes_lost: p.minutes_lost }));
    const problems = (d.problems.get(code) || []).sort((x, y) => new Date(x.created_at) - new Date(y.created_at)).map((p) => ({ at: iso(p.created_at), stage: p.stage, error: clip(p.error, 1500), cause: p.stage === 'metrics' ? null : clip(p.cause, 600), fix: clip(p.fix, 600), minutes_lost: p.minutes_lost == null ? null : Number(p.minutes_lost), metrics: p.stage === 'metrics' }));
    const log = (d.reports.get(code) || []).sort((x, y) => new Date(x.at) - new Date(y.at)).map((r) => ({ at: iso(r.at), tool: r.tool, ok: r.ok, ms: r.ms, detail: r.detail }));
    const all = d.builds.filter((x) => x.game_id === b.game_id).map((x) => ({ code: x.build_code, started_at: iso(x.started_at), status: x.status, outcome: x.outcome })).sort((x, y) => (x.started_at < y.started_at ? 1 : -1));
    const fb = d.feedback.get(code);
    return {
      run: row, stages, problems, problem_groups: groupProblems(rawProblems), step_ins: rawProblems.filter((p) => plainProblem(p).id === 'follow-up').length, report_log: log, report_log_note: log.length ? null : 'No report calls were logged for this run (it ran before the report log existed). The problems and stages above are what was kept.',
      reviews: (d.reviews.get(code) || []).map((r) => ({ kind: r.kind, reviewer: r.reviewer, gate: r.gate_total ? `${r.gate_passed}/${r.gate_total}` : null, overall: r.overall == null ? null : Number(r.overall), scores: r.scores, note: clip(r.note, 600) })),
      feedback: fb ? { rating: fb.rating, went_wrong: clip(fb.went_wrong, 600), would_change: clip(fb.would_change, 600), keep_going: fb.keep_going } : null,
      game: { id: b.game_id, name: (g && g.name) || b.game_id, description: (g && g.description) || null, engine: (g && g.engine) || b.engine, runs: all, has_design: Boolean(g && g.gdd) },
      versions: b.versions, revision_of: b.revision_of, change_reason: b.change_reason
    };
  }

  return { overview, run, game, clear() { cache = null; } };
}
