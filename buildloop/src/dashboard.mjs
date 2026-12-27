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
import { modelName, modelList, MODELS_CHECKED, findModel } from './models.mjs';
export const modelLabel = (raw) => modelName(raw);
const isUnknownLabel = (l) => String(l).startsWith('unknown model');
const groupLabel = (l) => (isUnknownLabel(l) ? 'unknown model' : l);

/** Rows left out unless asked for. A benchmark run is real work even when it is called a smoke test, so only "zz test" hides one. */
export const isTest = (build, game, group) => (group === 'benchmark' ? /^zz test/i.test((game && game.name) || '') : TEST_NAME.test((game && game.name) || '') || /smoke/i.test(build.harness || ''));

import { spendOf, PRICES, HOURLY_PROFILE } from './prices.mjs';

import { GROUPS, COMPARED } from './report-key.mjs';
export { GROUPS };
/** The group a run counts in: the owner's override, else what the run reported, else its game's default, else the dashboard-wide default (Control until Forge itself sets groups). */
export function effectiveGroup(b, g, def = 'control') {
  if (GROUPS.includes(b.group_override)) return { group: b.group_override, source: 'override' };
  if (GROUPS.includes(b.cohort)) return { group: b.cohort, source: 'reported' };
  if (g && GROUPS.includes(g.default_group)) return { group: g.default_group, source: 'game default' };
  return { group: def, source: 'default' };
}

/* ---------- the viewer's own days and hours ---------- */
const MAX_BARS = 800;
/** The time zone the browser asked for, or UTC when it is missing or not a real one. */
export function zoneOf(tz) { try { return new Intl.DateTimeFormat('en-GB', { timeZone: String(tz || 'UTC').slice(0, 60) }).resolvedOptions().timeZone; } catch { return 'UTC'; } }
const zones = new Map();
/** How far a zone's clock is ahead of UTC at one moment, in ms. */
function aheadBy(t, tz) {
  if (!zones.has(tz)) { if (zones.size > 50) zones.clear(); zones.set(tz, new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })); }
  const p = Object.fromEntries(zones.get(tz).formatToParts(t).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000;
}
/** The moments where bars start, from the one holding `first` to the one holding `last`, plus the end of that last bar. */
export function bucketEdges(first, last, bucket, tz) {
  const HOUR = 3600000, DAY = 24 * HOUR, edges = [];
  if (bucket === 'hour') {
    const ahead = aheadBy(first, tz);
    for (let t = Math.floor((first + ahead) / HOUR) * HOUR - ahead; ; t += HOUR) { edges.push(t); if (t > last) return edges; }
  }
  const midnight = (day) => { let t = day - aheadBy(day, tz); t = day - aheadBy(t, tz); return t; }; // twice: the clocks may change in between
  for (let day = Math.floor((first + aheadBy(first, tz)) / DAY) * DAY; ; day += DAY) { const t = midnight(day); edges.push(t); if (t > last) return edges; }
}

/** A run's active minutes: the time between its first start and its last sign of life, but a gap of more than IDLE_GAP minutes with nothing reported counts as idle and is left out. */
export const IDLE_GAP = 10;
export const activeMinutes = (times) => Math.round(spanMinutes(activeSpans(times)) * 10) / 10;
/** The same time as stretches of [from, to] in ms, so it can be shared out over the days (or hours) it happened in. */
export function activeSpans(times) {
  const t = times.filter((x) => Number.isFinite(x)).sort((a, b) => a - b), out = [];
  for (let i = 1; i < t.length; i++) {
    if (t[i] === t[i - 1] || t[i] - t[i - 1] > IDLE_GAP * 60000) continue;
    const prev = out[out.length - 1];
    if (prev && prev[1] === t[i - 1]) prev[1] = t[i]; else out.push([t[i - 1], t[i]]);
  }
  return out;
}
/** Minutes of these stretches that fall between two moments (all of them when none are given). */
export const spanMinutes = (spans, from = null, to = null) => spans.reduce((n, [a, b]) => n + Math.max(0, Math.min(b, to || Infinity) - Math.max(a, from || -Infinity)), 0) / 60000;

/** A run's metrics rows that carry tokens. The agent's own total (finish_run) and the hooks' rows measure the same session, so only one of them is
 * used, never both added together: the hooks' rows, unless they come from a reporter that counted too high. */
function tokenRows(problems) {
  const rows = [];
  for (const p of problems) {
    if (p.stage !== 'metrics' || !p.cause) continue;
    try { const m = JSON.parse(p.cause); if (m && m.tokens) rows.push(m); } catch { /* ignore */ }
  }
  const agent = rows.filter((m) => m.source === 'agent'), hooks = rows.filter((m) => m.source !== 'agent');
  return agent.length && (!hooks.length || hooks.some(countedHigh)) ? agent : hooks;
}
/** True for a row from a reporter older than the once-per-message fix (hooks 1.2.1 per project, 1.4.1 per user): its tokens read about 2 to 3 times too high. */
function countedHigh(m) {
  if (!m.hooks) return false;
  const [a, b, c] = String(m.hooks).split('.').map(Number);
  return a === 1 && (b < 2 || b === 3 || ((b === 2 || b === 4) && !(c >= 1)));
}
/** The tokens a run reported, summed over the rows that count. */
export function tokensOf(problems) {
  const rows = tokenRows(problems);
  if (!rows.length) return null;
  const t = { input: 0, output: 0, cache_write: 0, cache_read: 0 };
  for (const m of rows) for (const k of Object.keys(t)) t[k] += Number(m.tokens[k]) || 0;
  return t;
}
/** The cost the run itself reported (Claude's own figure), or null. */
export function costOf(problems) {
  for (const p of problems) if (p.stage === 'metrics' && /"cost_usd"/.test(p.cause || '')) { try { const c = Number(JSON.parse(p.cause).cost_usd); if (c > 0) return c; } catch { /* not ours */ } }
  return null;
}
export const overcounted = (problems) => tokenRows(problems).some(countedHigh);

function metricsOf(problems) {
  const rows = problems.filter((p) => p.stage === 'metrics' && p.cause);
  const row = rows.find((p) => /activity_minutes/.test(p.cause)) || rows[0];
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
  return { source: parts.length ? 'stages' : 'none', parts, working: null, waiting: m && m.waiting_seconds != null ? Math.round((m.waiting_seconds || 0) / 6) / 10 : null };
}

/** The model a run counts as: the owner's override, else what the agent reported, else the game's default when the agent reported nothing usable. */
export function effectiveModel(b, g) {
  if (b.model_override) return { model: b.model_override, source: 'override' };
  if (isUnknownLabel(modelName(b.model)) && g && g.default_model) return { model: g.default_model, source: 'game default' };
  return { model: b.model, source: 'reported' };
}

/** Human involvement for one run. Reported by the agent (log_human_input) when there is any; else what the old hooks counted. */
export function humanOf(inputs, metrics, real) {
  if (inputs.length) {
    const n = inputs.length, firstWorking = inputs.findIndex((i) => i.kind === 'first_working');
    const marks = inputs.filter((i) => i.kind !== 'first_working').length;
    const idx = firstWorking < 0 ? null : inputs.slice(0, firstWorking + 1).filter((i) => i.kind !== 'first_working').length;
    return { prompts: marks, corrections: inputs.filter((i) => i.kind === 'correction').length, prompts_to_working: idx, human_basis: 'agent-reported' };
  }
  const fu = real.filter((p) => /follow-up/.test(p.cause || '')).length;
  if (metrics && Number.isFinite(Number(metrics.prompts)) && Number(metrics.prompts) > 0) return { prompts: Number(metrics.prompts), corrections: null, follow_ups_hooks: fu, prompts_to_working: null, human_basis: 'hooks-counted' };
  return { prompts: null, corrections: null, prompts_to_working: null, human_basis: 'none' };
}

export function createDashboard(store, { now = () => new Date(), ttlMs = 5000 } = {}) {
  let cache = null;

  async function load() {
    if (cache && Date.now() - cache.t < ttlMs) return cache.v;
    const big = { limit: 5000 };
    const [builds, games, stages, problems, reports, reviews, feedback, shots, inputs, settings] = await Promise.all([
      store.list('builds', {}, { orderBy: 'started_at', desc: true, limit: 5000 }), store.list('games', {}, big), store.list('stages', {}, big),
      store.list('problems', {}, { orderBy: 'created_at', desc: true, limit: 5000 }), store.list('reports', {}, { orderBy: 'at', desc: true, limit: 5000 }),
      store.list('reviews', {}, big), store.list('feedback', {}, big), store.list('screenshots', {}, big), store.list('human_inputs', {}, { orderBy: 'at', limit: 5000 }), store.list('dash_settings', {}, big)
    ]);
    const group = (rows, key) => { const m = new Map(); for (const r of rows) { const k = r[key]; if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };
    const st = new Map(settings.map((x) => [x.key, x.value]));
    const v = { defaultGroup: COMPARED.includes(st.get('default_group')) ? st.get('default_group') : 'control', builds, games: new Map(games.map((g) => [g.game_id, g])), stages: group(stages, 'build_code'), problems: group(problems, 'build_code'), reports: group(reports, 'build_code'), allReports: reports, reviews: group(reviews, 'build_code'), feedback: new Map(feedback.map((f) => [f.build_code, f])), inputs: group(inputs, 'build_code'), shotsByRun: shots.reduce((m, x) => (x.kind === 'run' ? m.set(x.target, (m.get(x.target) || 0) + 1) : m), new Map()), shotsByGame: shots.reduce((m, x) => m.set(x.game_id, (m.get(x.game_id) || 0) + 1), new Map()) };
    cache = { t: Date.now(), v };
    return v;
  }

  const filterOf = (q = {}) => ({
    from: q.from ? new Date(q.from).getTime() : null, to: q.to ? new Date(q.to).getTime() : null,
    person: q.person ? String(q.person).slice(0, 60) : null, game: q.game ? String(q.game).slice(0, 40) : null,
    status: ['running', 'finished'].includes(q.status) ? q.status : null, cohort: GROUPS.includes(q.cohort) ? q.cohort : null, model: q.model ? String(q.model).slice(0, 60) : null, active: q.active === '1', tests: q.tests === '1' || q.tests === 1 || q.tests === true
  });

  function rowOf(b, d) {
    const g = d.games.get(b.game_id) || null;
    const stages = (d.stages.get(b.build_code) || []).sort((x, y) => new Date(x.started_at) - new Date(y.started_at));
    const problems = d.problems.get(b.build_code) || [];
    const who = personOf(b, g);
    const eff = effectiveModel(b, g);
    const real = problems.filter((p) => p.stage !== 'metrics');
    const rep = d.reports.get(b.build_code) || [];
    const fb = d.feedback.get(b.build_code);
    const eg = effectiveGroup(b, g, d.defaultGroup);
    /* An open run has no end time, so its length so far is measured to the last thing it reported. */
    const ts = [new Date(b.started_at).getTime(), ...[...rep.map((x) => x.at), ...stages.flatMap((x) => [x.started_at, x.ended_at]), ...problems.filter((x) => x.stage !== 'metrics').map((x) => x.created_at), b.ended_at].filter(Boolean).map((x) => new Date(x).getTime())];
    let soFar = null;
    if (!b.ended_at && ts.length > 1) soFar = Math.max(0, Math.round((Math.max(...ts) - new Date(b.started_at).getTime()) / 6000) / 10);
    const elapsed = b.ended_at ? mins(b.started_at, b.ended_at) : soFar;
    /* With nothing logged between the start and the end there is no way to see idle time, so the whole length is used. */
    const [t0, t1] = [b.started_at, b.ended_at].map((x) => (x ? new Date(x).getTime() : null)); // the start_run and finish_run calls themselves land within a minute of these
    /* A ForgeBench run added afterwards has a real start and end but no reports in between, and nobody to wait for: its whole length was work. */
    const later = Boolean(b.versions && b.versions.added_later && t1 != null);
    /* The same goes for a run a ForgeBench key reported: a program built it, with nobody to wait for. */
    const alone = Boolean(b.versions && b.versions.unattended), whole = later || (alone && t1 != null);
    const rough = !whole && t1 != null && elapsed > IDLE_GAP && !ts.some((t) => t > t0 + 60000 && t < t1 - 60000);
    const spans = rough || whole ? [[t0, t1]] : activeSpans(ts);
    const active = rough || whole ? elapsed : activeMinutes(ts);
    const row = {
      code: b.build_code, game_id: b.game_id, game: (g && g.name) || b.game_id, person: who.name, person_from: who.from, cohort: eg.group, cohort_source: eg.source, cohort_reported: b.cohort || null, test: isTest(b, g, eg.group), added_later: later, unattended: alone,
      started_at: iso(b.started_at), ended_at: b.ended_at ? iso(b.ended_at) : null, minutes: mins(b.started_at, b.ended_at), minutes_so_far: soFar, status: b.status, outcome: b.outcome,
      rating: fb ? fb.rating : null, engine: b.engine, harness: b.harness, model: eff.model, model_label: modelName(eff.model, { custom: eff.source === 'override' }), model_id: (findModel(eff.model) || {}).id || eff.model || null, model_reported: b.model || null, what_building: b.what_building || null, model_source: eff.source, revision: b.revision_no,
      stages: stages.length, problems: real.length, follow_ups: real.filter((p) => /follow-up/.test(p.cause || '')).length,
      minutes_lost: Math.round(real.reduce((n, p) => n + (Number(p.minutes_lost) || 0), 0) * 10) / 10, reports: rep.length,
      ...humanOf(d.inputs.get(b.build_code) || [], metricsOf(problems), real), shots: d.shotsByRun.get(b.build_code) || 0, breakdown: breakdownOf(stages, problems, b), active_minutes: active, working: round3(spanMinutes(spans)), working_rough: rough && spans.length > 0, spend: spendOf({ model: eff.model, tokens: tokensOf(problems), overcounted: overcounted(problems), cost: costOf(problems), minutes: elapsed != null ? active : null, elapsed })
    };
    spansOf.set(row, spans);
    return row;
  }
  /* Each row's working stretches, kept beside the row so they are not sent to the page. */
  const spansOf = new WeakMap();
  const round3 = (n) => Math.round(n * 1000) / 1000;
  /** Working minutes of a run inside the chosen time (all of it when no time was chosen). */
  const workingIn = (row, f) => round3(spanMinutes(spansOf.get(row) || [], f.from, f.to));

  const sumSpend = (rs) => { const k = rs.filter((r) => r.spend.usd != null); return { usd: Math.round(k.reduce((n, r) => n + r.spend.usd, 0) * 100) / 100, priced: k.length, runs: rs.length, from_tokens: k.filter((r) => r.spend.basis === 'tokens').length }; };

  /** Was this run being worked on, or did it start or report anything, inside the chosen time? Then it counts, even if it started before: the list holds every run the bars count. */
  const activeIn = (d, code, start, f) => [start, ...(d.reports.get(code) || []).map((x) => x.at), ...(d.stages.get(code) || []).map((x) => x.started_at), ...(d.problems.get(code) || []).map((x) => x.created_at)]
    .some((x) => { const t = new Date(x).getTime(); return (!f.from || t >= f.from) && (!f.to || t < f.to); });
  const keep = (row, f, d = null) => {
    const t = new Date(row.started_at).getTime();
    if (!f.tests && row.test) return false;
    if (f.active && d) { if (!(workingIn(row, f) > 0) && !activeIn(d, row.code, row.started_at, f)) return false; }
    else if ((f.from && t < f.from) || (f.to && t >= f.to)) return false;
    if (f.person && (f.person === '(unknown)' ? row.person : row.person !== f.person)) return false;
    if (f.game && row.game_id !== f.game) return false;
    if (f.status && row.status !== f.status) return false;
    if (f.cohort && row.cohort !== f.cohort) return false;
    if (f.model && (f.model === 'unknown model' ? !isUnknownLabel(row.model_label) : row.model_label !== f.model)) return false;
    return true;
  };

  /** The activity bar: working time and report calls per bucket, split by model, person or game. Before the report log began, stages, problems and run starts stand in for it. */
  function activity(d, f, rows, { bucket, by, tz }) {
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
    const label = (code) => { const r = rowBy.get(code); return by === 'game' ? r.game : by === 'model' ? groupLabel(r.model_label) : r.person || '(unknown)'; };
    const inRange = events.filter((e) => (!f.from || e.t >= f.from) && (!f.to || e.t < f.to));
    const spans = rows.flatMap((r) => (spansOf.get(r) || []).map(([a, b]) => ({ a: Math.max(a, f.from || -Infinity), b: Math.min(b, f.to || Infinity), r })).filter((x) => x.b > x.a));
    if (!inRange.length && !spans.length) return { bucket, by, tz, buckets: [], edges: [], keys: [], series: {}, total: [], time: { series: {}, rough: {}, total: [], any_rough: [] }, tests: [], runs: {}, cutover: Number.isFinite(cut) ? iso(cut) : null };
    /* Bars cover the whole chosen period (days with no reports too), up to now. `edges` has one more entry than there are bars: bar i runs from
       edges[i] to edges[i + 1], which is also what clicking it filters to. A day is the viewer's own day, so it can be 23 or 25 hours long. */
    const starts = [...inRange.map((e) => e.t), ...spans.map((x) => x.a)];
    const last = Math.max(...inRange.map((e) => e.t), ...spans.map((x) => x.b - 1), f.to ? Math.min(f.to - 1, now().getTime()) : now().getTime());
    const wanted = f.from || Math.min(...starts);
    const first = Math.max(wanted, last - (MAX_BARS - 2) * (bucket === 'hour' ? 3600000 : 86400000)); // too many bars: keep the newest
    const trimmed = first > wanted;
    const edges = bucketEdges(first, last, bucket, tz);
    const buckets = edges.slice(0, -1);
    const slot = (t) => { let a = 0, b = buckets.length; while (a < b) { const m = (a + b) >> 1; if (edges[m + 1] <= t) a = m + 1; else b = m; } return t < edges[0] ? -1 : a; };
    /* One order for both views, so a colour keeps its meaning when switching: most working time first, then most reports. */
    const count = new Map(), rank = (k) => { if (!count.has(k)) count.set(k, { min: 0, n: 0 }); return count.get(k); };
    for (const e of inRange) rank(label(e.code)).n++;
    for (const x of spans) rank(label(x.r.code)).min += (x.b - x.a) / 60000;
    const top = [...count.entries()].sort((a, b) => b[1].min - a[1].min || b[1].n - a[1].n).slice(0, 8).map(([k]) => k);
    const keys = count.size > 8 ? [...top, 'Other'] : top;
    const series = Object.fromEntries(keys.map((k) => [k, buckets.map(() => 0)]));
    for (const e of inRange) { const k = top.includes(label(e.code)) ? label(e.code) : 'Other'; const i = slot(e.t); if (series[k] && i >= 0 && i < buckets.length) series[k][i]++; }
    const total = buckets.map((_, i) => keys.reduce((n, k) => n + series[k][i], 0));
    /* Working time: every stretch is cut where a bar ends, so a run that crosses midnight is shared between its days. */
    const zeros = () => Object.fromEntries(keys.map((k) => [k, buckets.map(() => 0)]));
    const time = { series: zeros(), rough: zeros() };
    const tests = buckets.map(() => new Map());
    const put = (i, r, min) => { if (i >= 0 && i < buckets.length) tests[i].set(r.code, (tests[i].get(r.code) || 0) + min); };
    for (const { a, b, r } of spans) {
      const k = top.includes(label(r.code)) ? label(r.code) : 'Other';
      for (let i = Math.max(0, slot(a)); i < buckets.length && edges[i] < b; i++) {
        const min = (Math.min(b, edges[i + 1]) - Math.max(a, edges[i])) / 60000;
        if (min <= 0) continue;
        time.series[k][i] += min; if (r.working_rough) time.rough[k][i] += min;
        put(i, r, min);
      }
    }
    for (const e of inRange) put(slot(e.t), rowBy.get(e.code), 0); // seen that day, though too rarely to time
    for (const k of keys) for (const s of [time.series[k], time.rough[k]]) s.forEach((v, i) => { s[i] = round3(v); });
    time.total = buckets.map((_, i) => round3(keys.reduce((n, k) => n + time.series[k][i], 0)));
    time.any_rough = buckets.map((_, i) => keys.some((k) => time.rough[k][i] > 0));
    const seen = new Set(tests.flatMap((m) => [...m.keys()]));
    const runs = Object.fromEntries(rows.filter((r) => seen.has(r.code)).map((r) => [r.code, { game: r.game, person: r.person, model: groupLabel(r.model_label), started_at: r.started_at, working: r.working, rough: r.working_rough, minutes: r.minutes != null ? r.minutes : r.minutes_so_far, open: r.status === 'running' }]));
    return { time, tests: tests.map((m) => [...m.entries()].map(([code, min]) => [code, round3(min)]).sort((x, y) => y[1] - x[1])), runs, bucket, by, tz, trimmed, buckets: buckets.map(iso), edges: edges.map(iso), keys, series, total, cutover: Number.isFinite(cut) ? iso(cut) : null };
  }

  /** The list the pickers use: the canonical models, and the ones already in the data (most recent first) as "Recently used". */
  const modelOptions = (d) => {
    const seen = new Map();
    for (const b of [...d.builds].sort((x, y) => new Date(y.started_at) - new Date(x.started_at))) for (const raw of [b.model_override, b.model]) { const m = findModel(raw); if (m && !seen.has(m.id)) seen.set(m.id, m.id); }
    const custom = [...new Set(d.builds.map((b) => b.model_override).filter((x) => x && !findModel(x)))];
    return { checked: MODELS_CHECKED, recent: [...seen.keys()].slice(0, 6), custom, models: modelList().map((m) => ({ id: m.id, name: m.name, vendor: m.vendor, via: m.via, deprecated: Boolean(m.deprecated), preferred: Boolean(m.preferred), priced: Boolean(m.price), created: m.created })) };
  };
  const cleanModel = (m) => { const v = String(m == null ? '' : m).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 60); if (!v) return null; const hit = findModel(v); return hit ? hit.id : v; };

  /** Set (or with null, reset) the owner's model for some runs. Returns how many changed. */
  async function setModel({ codes, model }) {
    const list = [...new Set((Array.isArray(codes) ? codes : []).map(String))].slice(0, 300);
    if (!list.length) throw new Error('Choose at least one run.');
    const m = model === null || model === undefined || model === '' ? null : cleanModel(model);
    if (model && !m) throw new Error('That model name is empty.');
    let changed = 0;
    for (const code of list) {
      const b = await store.get('builds', code); if (!b) continue;
      await store.update('builds', code, m ? { model_override: m, model_override_by: 'dashboard', model_override_at: now().toISOString() } : { model_override: null, model_override_by: null, model_override_at: null });
      changed++;
    }
    cache = null; return { changed, model: m };
  }
  /** The model for a game's runs that report nothing usable (null clears it). */
  async function setGameModel({ game_id, model }) {
    const g = await store.get('games', String(game_id || '')); if (!g) throw new Error('Unknown game.');
    const m = model ? cleanModel(model) : null;
    await store.update('games', g.game_id, { default_model: m }); cache = null; return { game_id: g.game_id, default_model: m };
  }

  /** Flag runs priced from minutes that ran at the same time as another run by the same person: if one agent session reported several runs, the same hours are counted more than once. */
  function flagOverlaps(rows) {
    const win = rows.map((r) => ({ r, a: new Date(r.started_at).getTime(), b: new Date(r.started_at).getTime() + ((r.minutes != null ? r.minutes : r.minutes_so_far) || 0) * 60000 }));
    for (const x of win) {
      if (!x.r.person || x.r.spend.basis !== 'minutes') continue;
      const n = win.filter((y) => y !== x && y.r.person === x.r.person && y.r.spend.basis === 'minutes' && y.a < x.b && x.a < y.b).length;
      if (n) { x.r.spend.overlaps = n; x.r.spend.note += ` Overlaps ${n} other run${n === 1 ? '' : 's'} by the same person: if one agent session reported them, the same hours are counted more than once.`; }
    }
  }
  const cleanGroup = (v) => { const g = v == null || v === '' ? null : String(v).toLowerCase(); if (g && !GROUPS.includes(g)) throw new Error('Group must be control, test or benchmark.'); return g; };
  /** Set (or with null, reset) the owner's group for some runs. */
  async function setGroup({ codes, group }) {
    const list = [...new Set((Array.isArray(codes) ? codes : []).map(String))].slice(0, 300);
    if (!list.length) throw new Error('Choose at least one run.');
    const g = cleanGroup(group); let changed = 0;
    for (const code of list) {
      const b = await store.get('builds', code); if (!b) continue;
      await store.update('builds', code, g ? { group_override: g, group_override_by: 'dashboard', group_override_at: now().toISOString() } : { group_override: null, group_override_by: null, group_override_at: null });
      changed++;
    }
    cache = null; return { changed, group: g };
  }
  /** The group for a game's runs that reported none (null clears it). */
  async function setGameGroup({ game_id, group }) {
    const g = await store.get('games', String(game_id || '')); if (!g) throw new Error('Unknown game.');
    const v = cleanGroup(group); await store.update('games', g.game_id, { default_group: v }); cache = null; return { game_id: g.game_id, default_group: v };
  }
  /** What a run that reported no group (and whose game has no default) counts as. */
  async function setDefaultGroup({ group }) {
    const v = cleanGroup(group); if (!COMPARED.includes(v)) throw new Error('Choose control or test.');
    const row = { key: 'default_group', value: v, updated_by: 'dashboard', updated_at: now().toISOString() };
    if (await store.get('dash_settings', 'default_group')) await store.update('dash_settings', 'default_group', row); else await store.insert('dash_settings', row);
    cache = null; return { default_group: v };
  }

  async function overview(q = {}) {
    const d = await load();
    const f = filterOf(q);
    const allRows = d.builds.map((b) => rowOf(b, d));
    flagOverlaps(allRows);
    /* The filter lists show everything that exists (minus tests unless asked), so choosing one does not empty the other. */
    const visible = allRows.filter((r) => f.tests || !r.test);
    const rows = visible.filter((r) => keep(r, f, d));
    for (const r of rows) r.working_in = workingIn(r, f);
    const span = f.from ? ((f.to || now().getTime()) - f.from) : rows.length ? now().getTime() - Math.min(...rows.map((r) => new Date(r.started_at).getTime())) : 0;
    const bucket = q.bucket === 'hour' || q.bucket === 'day' ? q.bucket : span <= 4 * 86400000 ? 'hour' : 'day';
    const by = q.by === 'game' ? 'game' : q.by === 'person' ? 'person' : 'model';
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
      kpis: { runs: rows.length, running: rows.filter((r) => r.status === 'running').length, people: new Set(rows.filter((r) => r.cohort !== 'benchmark' && !r.added_later && !r.unattended).map((r) => r.person).filter(Boolean)).size, games: new Set(rows.map((r) => r.game_id)).size,
        minutes: Math.round(sum('minutes')), working: round3(sum('working_in')), working_rough: rows.filter((r) => r.working_rough).length, problems: sum('problems'), minutes_lost: Math.round(sum('minutes_lost')), reports: sum('reports'), spend: sumSpend(rows) },
      activity: activity(d, f, rows, { bucket, by, tz: zoneOf(q.tz) }),
      models: [...visible.reduce((m, r) => m.set(groupLabel(r.model_label), (m.get(groupLabel(r.model_label)) || 0) + 1), new Map())].map(([name, runs]) => ({ name, runs, spend: sumSpend(visible.filter((r) => groupLabel(r.model_label) === name)) })).sort((a, b) => b.runs - a.runs),
      people: [...people.values()].sort((a, b) => b.runs - a.runs), games: [...games.values()].map((g) => ({ ...g, people: [...g.people] })).sort((a, b) => (a.last < b.last ? 1 : -1)),
      time_split: (() => { const m = mergeParts(rows); const tot = m.parts.reduce((n, x) => n + x.min, 0); return { parts: m.parts.map((x) => ({ ...x, pct: tot ? Math.round(x.min / tot * 1000) / 10 : 0 })), total_min: Math.round(tot), runs: rows.length, measured: rows.filter((r) => r.breakdown.source === 'measured').length }; })(),
      model_options: modelOptions(d),
      default_group: d.defaultGroup, default_group_runs: visible.filter((r) => r.cohort_source === 'default').length, spend_flags: { idle_capped: rows.filter((r) => r.spend.basis === 'minutes' && r.spend.elapsed_min != null && r.spend.elapsed_min - r.spend.active_min >= 5).length, overlapping: rows.filter((r) => r.spend.overlaps).length, from_minutes: rows.filter((r) => r.spend.basis === 'minutes').length },
      unknown_models: visible.filter((r) => isUnknownLabel(r.model_label)).length,
      prices: { table: PRICES, hourly_profile: HOURLY_PROFILE },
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
    for (const c of COMPARED) {
      const rs = rows.filter((r) => r.cohort === c); if (!rs.length) continue;
      const done = rs.filter((r) => r.minutes != null), logged = rs.filter((r) => !r.added_later); // a run added afterwards kept no problem log, so it must not count as "no problems"
      const avgOf = (a, k) => { const v = a.filter((r) => r[k] != null); return v.length ? Math.round(v.reduce((n, r) => n + r[k], 0) / v.length * 10) / 10 : null; };
      const avg = (a, k) => (a.length ? Math.round(a.reduce((n, r) => n + (r[k] || 0), 0) / a.length * 10) / 10 : null);
      out[c] = { runs: rs.length, games: new Set(rs.map((r) => r.game_id)).size, avg_minutes: avg(done, 'minutes'), avg_problems: avg(logged, 'problems'), avg_minutes_lost: avg(logged, 'minutes_lost'), shipped: rs.filter((r) => r.outcome === 'shipped').length,
        avg_prompts: avgOf(rs, 'prompts'), avg_corrections: avgOf(rs.filter((r) => r.corrections != null), 'corrections'), avg_prompts_to_working: avgOf(rs.filter((r) => r.prompts_to_working != null), 'prompts_to_working'), runs_with_prompt_counts: rs.filter((r) => r.prompts != null).length };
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
        people: [...new Set(rs.map((r) => r.person).filter(Boolean))], cohorts: [...new Set(rs.map((r) => r.cohort).filter(Boolean))], models: [...new Set(rs.map((r) => groupLabel(r.model_label)))], first: rs[rs.length - 1].started_at, last: rs[0].started_at, last_code: rs[0].code, outcome: rs[0].status === 'running' ? 'open' : rs[0].outcome,
        working: round3(rs.reduce((n, r) => n + r.working_in, 0)), working_rough: rs.some((r) => r.working_rough && r.working_in > 0), minutes: Math.round(rs.reduce((n, r) => n + (r.minutes || 0), 0) * 10) / 10, problems: rs.reduce((n, r) => n + r.problems, 0), minutes_lost: Math.round(rs.reduce((n, r) => n + r.minutes_lost, 0) * 10) / 10,
        reports: rs.reduce((n, r) => n + r.reports, 0), shots: d.shotsByGame.get(id) || 0, spend: sumSpend(rs), breakdown: { parts: m.parts, waiting: m.waiting, working: m.working }, top_problem: top ? { title: top.title, count: top.count, minutes_lost: top.minutes_lost } : null };
    });
  }


  /** The most common problems: by plain-English type and by where in the build they fell. Obeys person, game, model and period. */
  async function problemsReport(q = {}) {
    const d = await load();
    const f = filterOf(q);
    const rows = d.builds.map((b) => rowOf(b, d)).filter((r) => (f.tests || !r.test) && keep(r, f, d));
    const byCat = new Map(), byPhase = new Map();
    let total = 0, noMinutes = 0, noStage = 0, followUps = 0;
    const gameName = new Map(rows.map((r) => [r.code, r.game]));
    for (const r of rows) {
      const stages = d.stages.get(r.code) || [];
      for (const p of d.problems.get(r.code) || []) {
        if (p.stage === 'metrics') continue;
        const w = plainProblem({ error: p.error, cause: p.cause });
        const fu = /follow-up/i.test(p.cause || '');
        if (fu) { followUps++; continue; }
        total++;
        const st = p.stage ? stages.find((x) => x.name === p.stage) : null;
        const phase = st ? kindOfStage(st) : null;
        if (!st) noStage++;
        const lost = Number(p.minutes_lost) || 0; if (p.minutes_lost == null) noMinutes++;
        const ex = { run: r.code, game: r.game, stage: p.stage || null, error: clip(p.error, 300), minutes_lost: p.minutes_lost == null ? null : lost };
        for (const [map, id, title] of [[byCat, w.id, w.title], [byPhase, phase || 'not recorded', phase || 'Stage not recorded']]) {
          const g = map.get(id) || { id, title, count: 0, minutes_lost: 0, runs: new Set(), examples: [] };
          g.count++; g.minutes_lost += lost; g.runs.add(r.code); g.examples.push(ex); map.set(id, g);
        }
      }
    }
    const fin = (map) => [...map.values()].map((g) => ({ id: g.id, title: g.title, count: g.count, minutes_lost: Math.round(g.minutes_lost * 10) / 10, runs: g.runs.size,
      examples: g.examples.sort((a, b) => (b.minutes_lost || 0) - (a.minutes_lost || 0)).slice(0, 3) })).sort((a, b) => b.minutes_lost - a.minutes_lost || b.count - a.count);
    return { as_of: iso(now()), runs: rows.length, total_problems: total, follow_ups_left_out: followUps, by_type: fin(byCat), by_phase: fin(byPhase),
      data_notes: { no_stage_match: noStage, no_minutes_lost: noMinutes } };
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
      game: { id, name: (g && g.name) || id, default_model: (g && g.default_model) || null, default_group: (g && g.default_group) || null, description: (g && g.description) || null, engine: (g && g.engine) || (rows[0] && rows[0].engine) || null, has_design: Boolean(g && g.gdd) },
      people: [...new Set(rows.map((r) => r.person).filter(Boolean))], runs: rows.map((r) => ({ code: r.code, what: r.what_building, started_at: r.started_at, minutes: r.minutes, working: r.working, working_rough: r.working_rough, status: r.status, outcome: r.outcome, person: r.person, problems: r.problems, minutes_lost: r.minutes_lost, revision: r.revision })),
      totals: { runs: rows.length, working: round3(rows.reduce((n, r) => n + r.working, 0)), working_rough: rows.some((r) => r.working_rough), minutes: Math.round(rows.reduce((n, r) => n + (r.minutes || 0), 0) * 10) / 10, problems: probs.length - stepIns, minutes_lost: Math.round(rows.reduce((n, r) => n + r.minutes_lost, 0) * 10) / 10, step_ins: stepIns, reports: rows.reduce((n, r) => n + r.reports, 0) },
      breakdown: m, problem_groups: groups,
      merges: (await store.list('game_merges', { into_game_id: id }, { limit: 200 })).sort((a, b) => (a.at < b.at ? 1 : -1)).map((x) => ({ id: x.id, from_name: x.from_name, runs: JSON.parse(x.build_codes).length, how: x.how, at: iso(x.at), undone: Boolean(x.undone_at) }))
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
      run: row, human_inputs: (d.inputs.get(code) || []).map((i) => ({ at: iso(i.at), kind: i.kind, summary: i.summary })), stages, problems, problem_groups: groupProblems(rawProblems), step_ins: rawProblems.filter((p) => plainProblem(p).id === 'follow-up').length, report_log: log, report_log_note: log.length ? null : row.added_later ? 'This run was added afterwards from a ForgeBench results file, so there were no live reports.' : 'No report calls were logged for this run (it ran before the report log existed). The problems and stages above are what was kept.',
      reviews: (d.reviews.get(code) || []).map((r) => ({ kind: r.kind, reviewer: r.reviewer, gate: r.gate_total ? `${r.gate_passed}/${r.gate_total}` : null, overall: r.overall == null ? null : Number(r.overall), scores: r.scores, note: clip(r.note, 600) })),
      feedback: fb ? { rating: fb.rating, went_wrong: clip(fb.went_wrong, 600), would_change: clip(fb.would_change, 600), keep_going: fb.keep_going } : null,
      game: { id: b.game_id, name: (g && g.name) || b.game_id, default_model: (g && g.default_model) || null, default_group: (g && g.default_group) || null, description: (g && g.description) || null, engine: (g && g.engine) || b.engine, runs: all, has_design: Boolean(g && g.gdd) },
      versions: b.versions && Object.fromEntries(Object.entries(b.versions).filter(([k]) => k !== 'reported_with')), revision_of: b.revision_of, change_reason: b.change_reason
    };
  }

  return { overview, run, game, problems: problemsReport, setModel, setGameModel, setGroup, setGameGroup, setDefaultGroup, clear() { cache = null; } };
}
