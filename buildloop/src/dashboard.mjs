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
import { LISTS, answersFor, autoGroup, titleOf } from './problem-sort.mjs';
import { fixList } from './problem-report.mjs';
import { SYSTEMS, SYSTEM_NAME, systemOf } from './systems.mjs';
import { FACTS, factsOf } from './run-facts.mjs';
import { SHEET } from './test-games.mjs';
import { OWNER_REVIEW } from './owner-review.mjs';

const NOT_SORTED = 'Not sorted yet';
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

import { addCosts, averageCost, spendOf, PRICES, HOURLY_PROFILE } from './prices.mjs';

import { GROUPS, COMPARED } from './report-key.mjs';
export { GROUPS };
export const GROUP_NAME = { control: 'Control', 'control-assets': 'Control + assets', test: 'Test', benchmark: 'Benchmark', 'ai-choice': "AI's choice (no Unreal)" };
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

/** The record a running ForgeBench build keeps of its cost and tokens so far (log_stage). It is not one of the run's final figures. */
const isSoFar = (p) => p.stage === 'metrics' && /^\{"source":"so_far"/.test(p.cause || '');
export function soFarOf(problems) { const p = problems.find(isSoFar); try { const m = p && JSON.parse(p.cause); return m ? { cost: Number(m.cost_usd) || null, tokens: m.tokens || null } : null; } catch { return null; } }
/** A run a program built: ForgeBench's own, one added from its results file, or a test game. It is never priced by the clock. */
const noClock = (b) => { const v = b.versions || {}; return Boolean(v.unattended || v.added_later || v.test_game || /^forgebench/i.test(b.harness || '')); };

/** A run's metrics rows that carry tokens. The agent's own total (finish_run) and the hooks' rows measure the same session, so only one of them is
 * used, never both added together: the hooks' rows, unless they come from a reporter that counted too high. */
function tokenRows(problems) {
  const rows = [];
  for (const p of problems) {
    if (p.stage !== 'metrics' || !p.cause || isSoFar(p)) continue;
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
  for (const p of problems) if (p.stage === 'metrics' && !isSoFar(p) && /"cost_usd"/.test(p.cause || '')) { try { const c = Number(JSON.parse(p.cause).cost_usd); if (c > 0) return c; } catch { /* not ours */ } }
  return null;
}
export const overcounted = (problems) => tokenRows(problems).some(countedHigh);

function metricsOf(problems) {
  const rows = problems.filter((p) => p.stage === 'metrics' && p.cause && !isSoFar(p) && !/"source":\s*"run"/.test(p.cause));
  const row = rows.find((p) => /activity_minutes/.test(p.cause)) || rows[0];
  if (!row) return null;
  try { const m = JSON.parse(row.cause); return m && typeof m === 'object' ? m : null; } catch { return null; }
}

/** Where the time went: measured activity minutes from the session's metrics row when there is one, else stage minutes by kind. */
export function breakdownOf(stages, problems, b) {
  /* The run's own split by activity (run-facts.mjs) beats both. Its waiting is one of the parts: for the computer or the service, not for a person. */
  const own = problems.find((p) => p.stage === 'metrics' && /"source":\s*"run"/.test(p.cause || ''));
  if (own) {
    try {
      const a = JSON.parse(own.cause).time.activity, parts = Object.entries(a).map(([k, v]) => ({ k, min: Number(v) || 0 })).filter((x) => x.min > 0);
      if (parts.length) return { source: 'measured', parts, working: Math.round(parts.reduce((n, x) => n + (x.k === 'waiting' ? 0 : x.min), 0) * 10) / 10, waiting: null };
    } catch { /* not ours: the older ways below */ }
  }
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

/** The owner's word that a run was stopped on purpose is kept apart from the run, so what the run reported is never changed. */
const STOPPED_KEY = 'outcome:';

export function createDashboard(store, { now = () => new Date(), ttlMs = 5000 } = {}) {
  let cache = null;

  async function load() {
    if (cache && Date.now() - cache.t < ttlMs) return cache.v;
    const big = { limit: 5000 };
    const [builds, games, stages, problems, reports, reviews, feedback, shots, inputs, settings, requests, upgrades, links, causes, marks, byPerson, byBuilder, byAi] = await Promise.all([
      store.list('builds', {}, { orderBy: 'started_at', desc: true, limit: 5000 }), store.list('games', {}, big), store.list('stages', {}, big),
      store.list('problems', {}, { orderBy: 'created_at', desc: true, limit: 5000 }), store.list('reports', {}, { orderBy: 'at', desc: true, limit: 5000 }),
      store.list('reviews', {}, big), store.list('feedback', {}, big), store.list('screenshots', {}, big), store.list('human_inputs', {}, { orderBy: 'at', limit: 5000 }), store.list('dash_settings', {}, big),
      store.list('change_requests', {}, { orderBy: 'asked_at', limit: 5000 }).catch(() => []), // the page must still open if this table is not there yet
      ...['upgrades', 'problem_links', 'problem_causes', 'fix_marks'].map((x) => store.list(x, {}, big).catch(() => [])),
      ...['person', 'builder', 'ai'].map((who) => store.list('problem_sorts', { sorted_by: who }, { orderBy: 'at', desc: true, limit: 5000 }).catch(() => []))
    ]);
    const group = (rows, key) => { const m = new Map(); for (const r of rows) { const k = r[key]; if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };
    const st = new Map(settings.map((x) => [x.key, x.value]));
    const v = { defaultGroup: ['control', 'test'].includes(st.get('default_group')) ? st.get('default_group') : 'control', stopped: new Set(settings.filter((x) => x.key.startsWith(STOPPED_KEY) && x.value === 'stopped').map((x) => x.key.slice(STOPPED_KEY.length))), builds, games: new Map(games.map((g) => [g.game_id, g])), stages: group(stages, 'build_code'), problems: group(problems, 'build_code'), reports: group(reports, 'build_code'), allReports: reports, reviews: group(reviews.filter((r) => ![SHEET, OWNER_REVIEW].includes(r.kind)), 'build_code'), feedback: new Map(feedback.map((f) => [f.build_code, f])), inputs: group(inputs, 'build_code'), byCode: new Map(builds.map((b) => [b.build_code, b])), requests: group(requests, 'build_code'), upgrades, links, causes, marks, sorts: group([...byPerson, ...byBuilder, ...byAi], 'problem_id'), shotsByRun: shots.reduce((m, x) => (x.kind === 'run' ? m.set(x.target, (m.get(x.target) || 0) + 1) : m), new Map()), shotsByGame: shots.reduce((m, x) => m.set(x.game_id, (m.get(x.game_id) || 0) + 1), new Map()) };
    cache = { t: Date.now(), v };
    return v;
  }

  const filterOf = (q = {}) => ({
    from: q.from ? new Date(q.from).getTime() : null, to: q.to ? new Date(q.to).getTime() : null,
    person: q.person ? String(q.person).slice(0, 60) : null, game: q.game ? String(q.game).slice(0, 40) : null,
    status: ['running', 'finished', 'stopped'].includes(q.status) ? q.status : null, facts: Object.keys(FACTS).filter((k) => q[k]).map((k) => [k, String(q[k]).slice(0, 160)]), cohort: GROUPS.includes(q.cohort) ? q.cohort : null, system: SYSTEMS.includes(q.system) ? q.system : null, model: q.model ? String(q.model).slice(0, 60) : null, active: q.active === '1', tests: q.tests === '1' || q.tests === 1 || q.tests === true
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
    /* A change belongs to the build it changes, so it is in that build's group whatever that is set to later. */
    const v = b.versions || {}, first = v.change_of ? d.byCode.get(v.change_of) : null;
    const eg = effectiveGroup(first && !b.group_override ? first : b, g, d.defaultGroup);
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
    /* Time the computer was asleep is not work. */
    const slept = whole ? Math.min(elapsed || 0, Number(v.asleep_minutes) || 0) : 0;
    const spans = rough || whole ? [[t0, t1 - slept * 60000]] : activeSpans(ts);
    const active = rough || whole ? Math.round((elapsed - slept) * 10) / 10 : activeMinutes(ts);
    const row = {
      title: (first ? (first.versions || {}).title : v.title) || null, change_of: v.change_of || null, request: v.request || null, attempt: v.attempt || null, assets_usd: Number(v.asset_usd) || 0,
      code: b.build_code, game_id: b.game_id, game: (g && g.name) || b.game_id, person: who.name, person_from: who.from, cohort: eg.group, cohort_source: eg.source, cohort_reported: b.cohort || null, test: isTest(b, g, eg.group), added_later: later, unattended: alone,
      started_at: iso(b.started_at), ended_at: b.ended_at ? iso(b.ended_at) : null, minutes: mins(b.started_at, b.ended_at), minutes_so_far: soFar, status: b.status, outcome: d.stopped.has(b.build_code) && b.status === 'finished' ? 'stopped' : b.outcome, outcome_reported: b.outcome, facts: factsOf(b.versions),
      rating: fb ? fb.rating : null, engine: b.engine, engine_version: b.engine_version || null, system: systemOf(b).id, system_label: systemOf(b).label, harness: b.harness, model: eff.model, model_label: modelName(eff.model, { custom: eff.source === 'override' }), model_id: (findModel(eff.model) || {}).id || eff.model || null, model_reported: b.model || null, what_building: b.what_building || null, model_source: eff.source, revision: b.revision_no,
      stages: stages.length, problems: real.length, follow_ups: real.filter((p) => /follow-up/.test(p.cause || '')).length,
      minutes_lost: Math.round(real.reduce((n, p) => n + (Number(p.minutes_lost) || 0), 0) * 10) / 10, reports: rep.length,
      ...humanOf(d.inputs.get(b.build_code) || [], metricsOf(problems), real), shots: d.shotsByRun.get(b.build_code) || 0, breakdown: breakdownOf(stages, problems, b), active_minutes: active, working: round3(spanMinutes(spans)), working_rough: rough && spans.length > 0, spend: spendOf({ model: eff.model, tokens: tokensOf(problems), overcounted: overcounted(problems), cost: costOf(problems), so_far: soFarOf(problems), running: b.status === 'running', clock: !noClock(b), minutes: elapsed != null ? active : null, elapsed })
    };
    row.stopped = row.status === 'finished' && row.outcome === 'stopped';
    spansOf.set(row, spans);
    return row;
  }
  const NOT_SAID = 'not recorded';
  /** Runs that may count towards an average, a comparison or what went wrong: not one that was stopped on purpose. */
  const fair = (rs) => rs.filter((r) => !r.stopped);
  /* Each row's working stretches, kept beside the row so they are not sent to the page. */
  const spansOf = new WeakMap();
  const cents = (n) => Math.round(n * 100) / 100, tenth = (n) => Math.round(n * 10) / 10;
  const round3 = (n) => Math.round(n * 1000) / 1000;
  /** Working minutes of a run inside the chosen time (all of it when no time was chosen). */
  const workingIn = (row, f) => round3(spanMinutes(spansOf.get(row) || [], f.from, f.to));

  const sumSpend = (rs) => { const k = rs.filter((r) => r.spend.usd != null), assets = rs.reduce((n, r) => n + r.assets_usd, 0); return { usd: Math.round((k.reduce((n, r) => n + r.spend.usd, 0) + assets) * 100) / 100, assets: cents(assets), priced: k.length, runs: rs.length, from_tokens: k.filter((r) => r.spend.basis === 'tokens').length, cost: addCosts(rs) }; };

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
    if (f.status && (f.status === 'stopped' ? !row.stopped : row.status !== f.status)) return false;
    if (f.facts.some(([k, v]) => (row.facts[k] || NOT_SAID) !== v)) return false;
    if (f.cohort && row.cohort !== f.cohort) return false;
    if (f.system && row.system !== f.system) return false;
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
  const cleanGroup = (v) => { const g = v == null || v === '' ? null : String(v).toLowerCase(); if (g && !GROUPS.includes(g)) throw new Error('Group must be control, control-assets, test, benchmark or ai-choice.'); return g; };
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
  /** The owner says a finished run was stopped on purpose, or takes that back. The run's own report stays as it was. */
  async function setStopped({ code, stopped }) {
    const b = await store.get('builds', String(code || '')); if (!b) throw new Error('Unknown run.');
    if (b.status !== 'finished') throw new Error('This run is still open.');
    if (b.outcome === 'stopped') throw new Error('The run said itself that it was stopped on purpose.');
    const key = STOPPED_KEY + b.build_code, row = { key, value: stopped === false ? null : 'stopped', updated_by: 'dashboard', updated_at: now().toISOString() };
    if (await store.get('dash_settings', key)) await store.update('dash_settings', key, row); else await store.insert('dash_settings', row);
    cache = null; return { code: b.build_code, outcome: stopped === false ? b.outcome : 'stopped' };
  }
  /** What a run that reported no group (and whose game has no default) counts as. */
  async function setDefaultGroup({ group }) {
    const v = cleanGroup(group); if (!['control', 'test'].includes(v)) throw new Error('Choose control or test.');
    const row = { key: 'default_group', value: v, updated_by: 'dashboard', updated_at: now().toISOString() };
    if (await store.get('dash_settings', 'default_group')) await store.update('dash_settings', 'default_group', row); else await store.insert('dash_settings', row);
    cache = null; return { default_group: v };
  }

  /* ---------- builds: a first build with every change asked for after it, and what it has all come to ---------- */
  /** Where one request stands. "Fixed" is only ever the owner's word: the automatic checks can't tell. */
  function standing(q, tries) {
    const last = tries[tries.length - 1];
    if (last && last.status === 'running') return 'being changed';
    if (q.status === 'fixed' || q.status === 'dropped') return q.status;
    if (q.status === 'put_back') return 'put back';
    if (!last) return 'waiting';
    if (q.status === 'again' && last.started_at <= iso(q.status_at)) return 'needs another go';
    if (last.outcome === 'stopped') return 'stopped on purpose';
    return last.outcome === 'abandoned' ? "didn't work" : 'done, not judged yet';
  }
  /** Every ForgeBench first build among these rows, with its changes, whatever the filters say about the changes themselves. */
  function buildsOf(rows, all, d) {
    const changes = new Map(); for (const r of all) if (r.change_of) { if (!changes.has(r.change_of)) changes.set(r.change_of, []); changes.get(r.change_of).push(r); }
    return rows.filter((r) => !r.change_of && (r.unattended || r.added_later)).map((r) => {
      const b = d.byCode.get(r.code), v = b.versions || {}, tries = (changes.get(r.code) || []).sort((x, y) => (x.started_at < y.started_at ? -1 : 1)), end = v.finished_at ? new Date(v.finished_at).getTime() : null;
      const part = (x) => ({ code: x.code, started_at: x.started_at, status: x.status, outcome: x.outcome, usd: x.spend.usd, assets_usd: x.assets_usd, spend: x.spend, cost: addCosts([x]), minutes: x.status === 'running' ? x.minutes_so_far : tenth(x.working), shots: x.shots, checks: ((d.byCode.get(x.code) || {}).versions || {}).checks || null, summary: clip((d.byCode.get(x.code) || {}).summary, 300) });
      const total = (xs) => ({ usd: xs.length ? addCosts(xs).usd : 0, cost: addCosts(xs), assets_usd: cents(xs.reduce((n, x) => n + x.assets_usd, 0)), minutes: tenth(xs.reduce((n, x) => n + (x.minutes || 0), 0)) });
      const first = part(r), done = [first]; let k = 0;
      const steps = tries.map((x) => { const p = { ...part(x), request: x.request, attempt: x.attempt }; done.push(p); const t = total(done); return { ...p, step: ++k, total_usd: t.usd, total_cost: t.cost, total_minutes: t.minutes }; });
      const requests = (d.requests.get(r.code) || []).map((q) => { const mine = steps.filter((x) => x.request === q.request_no); return { no: q.request_no, words: q.words, type: q.type, round: q.round, asked_at: iso(q.asked_at), state: standing(q, mine), note: q.status_note, tries: mine, ...total(mine) }; }).sort((x, y) => (x.no < y.no ? -1 : 1));
      const counted = (xs) => ({ total: xs.length, bug: xs.filter((q) => q.type === 'bug').length, missing: xs.filter((q) => q.type === 'missing').length, change: xs.filter((q) => q.type === 'change').length });
      const built = systemOf(b), system = built.label + (b.engine_version || !['uefn', 'unreal'].includes(built.id) ? '' : ', version not recorded');
      const needed = requests.filter((q) => q.state !== 'dropped'), before = (t) => end == null || new Date(t).getTime() <= end;
      return { code: r.code, game_id: r.game_id, game: r.game, title: r.title, group: r.cohort, computer: r.person, model: r.model_label, started_at: r.started_at, system: built.id, settings: { system, ...Object.fromEntries(Object.entries(v.settings || {}).filter(([k]) => k !== 'engine_version')), model: r.model_label }, settings_known: Boolean(v.settings), labelled: Boolean(v.labelled), first, requests, steps, stopped: r.stopped, fair_total: total(done.filter((x) => x.outcome !== 'stopped')), needed: counted(needed), rounds: Math.max(0, ...requests.map((q) => q.round)), total: total(done),
        finished: end == null ? null : { at: iso(end), needed: counted(needed.filter((q) => before(q.asked_at))).total, ...total(done.filter((x) => before(x.started_at))), fair: total(done.filter((x) => before(x.started_at) && x.outcome !== 'stopped')) } };
    }).sort((x, y) => (x.started_at < y.started_at ? 1 : -1));
  }
  const SETTING = { model: 'Model', system: 'System', minutes: 'Time limit (min)', usd: 'Money limit ($)', asset_services: 'Asset services', asset_usd: 'Asset budget ($)', instructions: 'Extra instructions', brief: 'Brief', other: 'Other' };
  /** The settings that are not the same in all of these builds, as text for each build. */
  function differences(builds) {
    const show = (x) => (x == null ? 'not recorded' : Array.isArray(x) ? x.join(', ') || 'none' : String(x));
    const keys = [...new Set(builds.flatMap((b) => Object.keys(b.settings || {})))].filter((k) => new Set(builds.map((b) => show((b.settings || {})[k]))).size > 1);
    /* A build from before settings were kept says so once. "No asset services" is only said where another build of the group had some. */
    const said = keys.filter((k) => !/^asset_/.test(k) || builds.some((b) => { const x = (b.settings || {})[k]; return Array.isArray(x) ? x.length : x; })), always = ['Model', 'System'];
    return new Map(builds.map((b) => { const mine = said.map((k) => ({ what: SETTING[k] || k, value: show((b.settings || {})[k]) })); return [b.code, b.settings_known ? mine : [...mine.filter((x) => always.includes(x.what)), ...(mine.length ? [{ what: 'Other settings', value: 'not recorded' }] : [])]]; }));
  }
  /** The same game in every compared group. Averages are per build; a group with none says so. */
  function sideBySide(every) {
    const builds = every.filter((b) => !b.stopped);
    const games = new Map(); for (const b of builds) if (COMPARED.includes(b.group)) { if (!games.has(b.game_id)) games.set(b.game_id, []); games.get(b.game_id).push(b); }
    const avg = (xs, f, r) => (xs.length ? r(xs.reduce((n, x) => n + (f(x) || 0), 0) / xs.length) : null);
    return [...games.entries()].map(([id, bs]) => ({ game_id: id, game: bs[0].game, last: bs[0].started_at, groups: COMPARED.map((g) => {
      const mine = bs.filter((b) => b.group === g), diff = differences(mine), fin = mine.filter((b) => b.finished);
      return { group: g, name: GROUP_NAME[g], builds: mine.length, first_cost: averageCost(mine.map((b) => b.first.cost)), total_cost: averageCost(mine.map((b) => b.fair_total.cost)), finished_cost: averageCost(fin.map((b) => b.finished.fair.cost)), first_usd: averageCost(mine.map((b) => b.first.cost)).usd, first_minutes: avg(mine, (b) => b.first.minutes, tenth), needed: avg(mine, (b) => b.needed.total, tenth), faults: avg(mine, (b) => b.needed.bug + b.needed.missing, tenth), follow_ups: avg(mine, (b) => b.needed.change, tenth), assets_usd: avg(mine, (b) => b.fair_total.assets_usd, cents), total_usd: averageCost(mine.map((b) => b.fair_total.cost)).usd, total_minutes: avg(mine, (b) => b.fair_total.minutes, tenth), finished: fin.length, finished_usd: averageCost(fin.map((b) => b.finished.fair.cost)).usd, finished_minutes: avg(fin, (b) => b.finished.fair.minutes, tenth), finished_needed: avg(fin, (b) => b.finished.needed, tenth),
        list: mine.map((b) => ({ code: b.code, title: b.title, model: b.model, system: b.settings.system, started_at: b.started_at, first: b.first, needed: b.needed, total: b.fair_total, finished: b.finished && { ...b.finished, ...b.finished.fair }, different: diff.get(b.code) })) };
    }) })).sort((x, y) => (x.last < y.last ? 1 : -1));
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
    const sum = (k, rs = rows) => rs.reduce((n, r) => n + (r[k] || 0), 0);
    return {
      as_of: iso(now()), filters: { ...q }, tests_hidden: !f.tests, tests_count: allRows.filter((r) => r.test).length, total_runs: visible.length,
      kpis: { runs: rows.length, running: rows.filter((r) => r.status === 'running').length, people: new Set(rows.filter((r) => r.cohort !== 'benchmark' && !r.added_later && !r.unattended).map((r) => r.person).filter(Boolean)).size, games: new Set(rows.map((r) => r.game_id)).size,
        minutes: Math.round(sum('minutes')), working: round3(sum('working_in')), working_rough: rows.filter((r) => r.working_rough).length, stopped: rows.filter((r) => r.stopped).length, problems: sum('problems', fair(rows)), minutes_lost: Math.round(sum('minutes_lost', fair(rows))), reports: sum('reports'), spend: sumSpend(rows) },
      activity: activity(d, f, rows, { bucket, by, tz: zoneOf(q.tz) }),
      models: [...visible.reduce((m, r) => m.set(groupLabel(r.model_label), (m.get(groupLabel(r.model_label)) || 0) + 1), new Map())].map(([name, runs]) => ({ name, runs, spend: sumSpend(visible.filter((r) => groupLabel(r.model_label) === name)) })).sort((a, b) => b.runs - a.runs),
      systems: systemCounts(visible), people: [...people.values()].sort((a, b) => b.runs - a.runs), games: [...games.values()].map((g) => ({ ...g, people: [...g.people] })).sort((a, b) => (a.last < b.last ? 1 : -1)),
      time_split: (() => { const m = mergeParts(rows); const tot = m.parts.reduce((n, x) => n + x.min, 0); return { parts: m.parts.map((x) => ({ ...x, pct: tot ? Math.round(x.min / tot * 1000) / 10 : 0 })), total_min: Math.round(tot), runs: rows.length, measured: rows.filter((r) => r.breakdown.source === 'measured').length }; })(),
      model_options: modelOptions(d),
      default_group: d.defaultGroup, default_group_runs: visible.filter((r) => r.cohort_source === 'default').length, spend_flags: { idle_capped: rows.filter((r) => r.spend.basis === 'minutes' && r.spend.elapsed_min != null && r.spend.elapsed_min - r.spend.active_min >= 5).length, overlapping: rows.filter((r) => r.spend.overlaps).length, from_minutes: rows.filter((r) => r.spend.basis === 'minutes').length },
      unknown_models: visible.filter((r) => isUnknownLabel(r.model_label)).length,
      prices: { table: PRICES, hourly_profile: HOURLY_PROFILE },
      facts: factChoices(visible), compare_by: compareBy(rows, q.compare), compare: compareOf(rows), same_game: sideBySide(buildsOf(rows, visible, d)),
      game_rows: gameRows(rows, d).sort((a, b) => (a.last < b.last ? 1 : -1)),
      runs: rows.slice(0, 500), runs_total: rows.length
    };
  }

  /** Every system there is, with its runs: the filter's choices. */
  const systemCounts = (rows) => SYSTEMS.map((id) => ({ id, name: SYSTEM_NAME[id], runs: rows.filter((r) => r.system === id).length })).filter((x) => x.runs || x.id !== 'unknown');

  const mergeParts = (rows) => {
    const by = {}; let waiting = 0, working = 0, seenW = false;
    for (const r of rows) { for (const p of r.breakdown.parts) by[p.k] = (by[p.k] || 0) + p.min; if (r.breakdown.waiting != null) { waiting += r.breakdown.waiting; seenW = true; } if (r.breakdown.working != null) working += r.breakdown.working; }
    return { parts: Object.entries(by).map(([k, min]) => ({ k, min: Math.round(min * 10) / 10 })).filter((x) => x.min > 0).sort((a, b) => b.min - a.min), waiting: seenW ? Math.round(waiting * 10) / 10 : null, working: seenW ? Math.round(working * 10) / 10 : null };
  };
  const problemRows = (rows, d) => rows.flatMap((r) => (d.problems.get(r.code) || []).filter((p) => p.stage !== 'metrics').map((p) => ({ run: r.code, stage: p.stage, error: p.error, cause: p.cause, fix: p.fix, minutes_lost: p.minutes_lost, answers: answersFor(p, d.sorts.get(p.id)) })));

  /** What there is to choose from: each thing a run can have used, with its values and how many runs had each. Only where at least one run said. */
  const factChoices = (rows) => Object.entries(FACTS).map(([id, name]) => {
    const n = new Map(); for (const r of rows) { const v = r.facts[id] || NOT_SAID; n.set(v, (n.get(v) || 0) + 1); }
    return { id, name, values: [...n].map(([value, runs]) => ({ value, runs })).sort((a, b) => (a.value === NOT_SAID) - (b.value === NOT_SAID) || b.runs - a.runs).slice(0, 60) };
  }).filter((x) => x.values.some((v) => v.value !== NOT_SAID));
  /** The runs set side by side by one of those things. Averages are over finished first builds: not changes, and not runs stopped on purpose. */
  function compareBy(rows, id) {
    if (!Object.hasOwn(FACTS, String(id))) return null;
    const by = new Map(); for (const r of rows) { const v = r.facts[id] || NOT_SAID; if (!by.has(v)) by.set(v, []); by.get(v).push(r); }
    const avg = (rs, f, r) => { const v = rs.map(f).filter((x) => x != null); return v.length ? r(v.reduce((n, x) => n + x, 0) / v.length) : null; };
    return { id, name: FACTS[id], rows: [...by].map(([value, all]) => {
      const rs = fair(all).filter((r) => r.status === 'finished' && !r.change_of), logged = rs.filter((r) => !r.added_later), split = mergeParts(rs.filter((r) => r.breakdown.source === 'measured')), n = rs.filter((r) => r.breakdown.source === 'measured').length;
      return { value, runs: all.length, stopped: all.length - fair(all).length, counted: rs.length, shipped: rs.filter((r) => r.outcome === 'shipped').length, avg_minutes: avg(rs, (r) => r.working, tenth), avg_usd: averageCost(rs.map((r) => addCosts([r]))).usd, avg_cost: averageCost(rs.map((r) => addCosts([r]))), avg_problems: avg(logged, (r) => r.problems, tenth), avg_minutes_lost: avg(logged, (r) => r.minutes_lost, tenth), time: split.parts.map((p) => ({ k: p.k, min: tenth(p.min / n) })) };
    }).sort((a, b) => (a.value === NOT_SAID) - (b.value === NOT_SAID) || b.runs - a.runs).slice(0, 40) };
  }

  /** Control against test: per run averages, only when runs are marked. */
  function compareOf(rows) {
    const out = {};
    for (const c of COMPARED) {
      const rs = fair(rows).filter((r) => r.cohort === c && !r.change_of); if (!rs.length) continue;
      const done = rs.filter((r) => r.minutes != null), logged = rs.filter((r) => !r.added_later); // a run added afterwards kept no problem log, so it must not count as "no problems"
      const avgOf = (a, k) => { const v = a.filter((r) => r[k] != null); return v.length ? Math.round(v.reduce((n, r) => n + r[k], 0) / v.length * 10) / 10 : null; };
      const avg = (a, k) => (a.length ? Math.round(a.reduce((n, r) => n + (r[k] || 0), 0) / a.length * 10) / 10 : null);
      out[c] = { runs: rs.length, games: new Set(rs.map((r) => r.game_id)).size, avg_minutes: avg(done, 'minutes'), avg_problems: avg(logged, 'problems'), avg_minutes_lost: avg(logged, 'minutes_lost'), shipped: rs.filter((r) => r.outcome === 'shipped').length,
        avg_prompts: avgOf(rs, 'prompts'), avg_corrections: avgOf(rs.filter((r) => r.corrections != null), 'corrections'), avg_prompts_to_working: avgOf(rs.filter((r) => r.prompts_to_working != null), 'prompts_to_working'), runs_with_prompt_counts: rs.filter((r) => r.prompts != null).length };
    }
    return Object.keys(out).length ? out : null;
  }

  /** What was asked for after a build. A fault is something broken or missing; a follow-up is something new the person wanted, which is nobody's mistake. */
  const askedOf = (xs) => ({ needed: xs.length, faults: xs.filter((x) => x.type !== 'change').length, follow_ups: xs.filter((x) => x.type === 'change').length });

  /** One row per game, from the runs that pass the filters. */
  function gameRows(rows, d) {
    const by = new Map();
    for (const r of rows) { if (!by.has(r.game_id)) by.set(r.game_id, []); by.get(r.game_id).push(r); }
    return [...by.entries()].map(([id, rs]) => {
      rs.sort((a, b) => (a.started_at < b.started_at ? 1 : -1));
      const g = d.games.get(id) || {};
      const top = groupProblems(problemRows(fair(rs), d)).find((x) => !['auto', 'measurement'].includes(x.id)) || null;
      const m = mergeParts(rs);
      return { id, game: rs[0].game, description: g.description || null, test: rs.every((r) => r.test), runs: rs.length, open: rs.filter((r) => r.status === 'running').length,
        people: [...new Set(rs.map((r) => r.person).filter(Boolean))], cohorts: [...new Set(rs.map((r) => r.cohort).filter(Boolean))], systems: [...new Set(rs.map((r) => r.system_label))], models: [...new Set(rs.map((r) => groupLabel(r.model_label)))], first: rs[rs.length - 1].started_at, last: rs[0].started_at, last_code: rs[0].code, outcome: rs[0].status === 'running' ? 'open' : rs[0].outcome,
        working: round3(rs.reduce((n, r) => n + r.working_in, 0)), working_rough: rs.some((r) => r.working_rough && r.working_in > 0), minutes: Math.round(rs.reduce((n, r) => n + (r.minutes || 0), 0) * 10) / 10, stopped: rs.length - fair(rs).length, problems: fair(rs).reduce((n, r) => n + r.problems, 0), minutes_lost: Math.round(fair(rs).reduce((n, r) => n + r.minutes_lost, 0) * 10) / 10,
        titles: [...new Set(rs.map((r) => r.title).filter((t) => t && t !== rs[0].game))], changes: rs.filter((r) => r.change_of).length, ...askedOf([...new Set(rs.map((r) => r.change_of || r.code))].flatMap((c) => (d.requests.get(c) || []).filter((x) => x.status !== 'dropped'))),
        reports: rs.reduce((n, r) => n + r.reports, 0), shots: d.shotsByGame.get(id) || 0, spend: sumSpend(rs), breakdown: { parts: m.parts, waiting: m.waiting, working: m.working }, top_problem: top ? { title: top.title, count: top.count, minutes_lost: top.minutes_lost } : null };
    });
  }


  /**
   * The Problems page: every problem with its three answers, the fix list, and, kept apart, the errors tools logged by themselves, the times the person
   * stepped in, and measurements. Obeys person, game, model, group, system and period; the page groups the problems itself, so every one can be opened.
   */
  async function problemsReport(q = {}) {
    const d = await load(), f = filterOf(q);
    const builds = d.builds.map((b) => rowOf(b, d)).filter((r) => f.tests || !r.test), wide = builds.filter((r) => keep(r, { ...f, from: null, to: null, active: false, system: null }, d));
    /* Every system is counted whichever one is chosen, so they can be told apart at a glance. */
    const kept = wide.filter((r) => keep(r, { ...f, system: null }, d)), every = fair(kept), left = kept.filter((r) => r.stopped && (!f.system || r.system === f.system)), rows = every.filter((r) => !f.system || r.system === f.system);
    const example = (code) => Boolean(((d.byCode.get(code) || {}).versions || {}).example);
    const made = new Map(), entriesOf = (r) => {
      if (!made.has(r.code)) {
        const stages = d.stages.get(r.code) || [];
        made.set(r.code, (d.problems.get(r.code) || []).filter((p) => p.stage !== 'metrics').map((p) => {
          const st = p.stage ? stages.find((x) => x.name === p.stage) : null, a = answersFor(p, d.sorts.get(p.id));
          return { id: p.id, run: r.code, run_at: r.started_at, game: r.game, game_id: r.game_id, system: r.system_label, system_id: r.system, model: r.model_label, person: r.person, example: example(r.code), at: iso(p.created_at), stage: p.stage || null, phase: st ? kindOfStage(st) : null,
            error: p.error, cause: p.cause, fix: p.fix, minutes_lost: p.minutes_lost == null ? null : Number(p.minutes_lost), ...a };
        }));
      }
      return made.get(r.code);
    };
    const entries = rows.flatMap(entriesOf), of = (kind) => entries.filter((p) => p.kind === kind), problems = of('problem'), sum = (ps) => tenth(ps.reduce((n, p) => n + (p.minutes_lost || 0), 0));
    const inSystem = fair(wide).filter((r) => !f.system || r.system === f.system);
    const fixes = fixList({ problems, all: inSystem.flatMap(entriesOf).filter((p) => p.kind === 'problem'), builds: inSystem.map((r) => ({ code: r.code, started_at: r.started_at, system: r.system, test: r.test, example: example(r.code), added_later: r.added_later, unattended: r.unattended, working: r.working, versions: (d.byCode.get(r.code) || {}).versions })), upgrades: d.upgrades, links: d.links, causes: d.causes, marks: d.marks });
    const causeOf = new Map(); for (const x of fixes) if (x.upgrade_id) for (const id of x.problem_ids) causeOf.set(id, x.upgrade_id);
    const bySystem = SYSTEMS.map((id) => {
      const rs = every.filter((r) => r.system === id), ps = rs.flatMap(entriesOf).filter((p) => p.kind === 'problem'), types = new Map();
      for (const p of ps) { const k = p.detail || p.broke || 'unsorted', g = types.get(k) || { id: k, title: titleOf(k) || NOT_SORTED, count: 0, minutes_lost: 0 }; g.count++; g.minutes_lost += p.minutes_lost || 0; types.set(k, g); }
      return { id, name: SYSTEM_NAME[id], runs: rs.length, runs_with_problems: new Set(ps.map((p) => p.run)).size, built_with: [...new Set(rs.map((r) => r.system_label))].slice(0, 8), total_problems: ps.length, minutes_lost: sum(ps), top: [...types.values()].map((g) => ({ ...g, minutes_lost: tenth(g.minutes_lost) })).sort((a, b) => b.minutes_lost - a.minutes_lost || b.count - a.count).slice(0, 5) };
    }).filter((x) => x.runs || x.id !== 'unknown');
    const auto = new Map();
    for (const p of of('auto')) { const g = autoGroup(p), x = auto.get(g.id) || { ...g, count: 0, runs: new Set(), items: [] }; x.count++; x.runs.add(p.run); x.items.push(p); auto.set(g.id, x); }
    return { as_of: iso(now()), lists: { what_broke: LISTS.what_broke, why_slow: LISTS.why_slow, fix_where: LISTS.fix_where }, runs: rows.length, total_problems: problems.length, minutes_lost: sum(problems), problems: problems.map((p) => ({ ...p, upgrade_id: causeOf.get(p.id) || null })).sort((a, b) => (b.minutes_lost || 0) - (a.minutes_lost || 0) || (a.at < b.at ? 1 : -1)),
      fixes, by_system: bySystem, tool_errors: { count: of('auto').length, runs: new Set(of('auto').map((p) => p.run)).size, groups: [...auto.values()].map((g) => ({ ...g, runs: g.runs.size })).sort((a, b) => b.count - a.count) },
      follow_ups_left_out: of('follow-up').length, measurements: of('measurement'),
      data_notes: { stopped_runs: left.length, stopped_problems: left.flatMap(entriesOf).filter((p) => p.kind === 'problem').length, no_stage_match: problems.filter((p) => !p.phase).length, no_minutes_lost: problems.filter((p) => p.minutes_lost == null).length, unsorted: problems.filter((p) => !p.broke).length, no_place: problems.filter((p) => p.broke && !p.where).length, unread: problems.filter((p) => !p.read && !(p.broke && p.slow && p.where)).length, examples: problems.filter((p) => p.example).length } };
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
    const probs = problemRows(fair(rows), d);
    const groups = groupProblems(probs);
    const stepIns = probs.filter((p) => plainProblem(p).id === 'follow-up').length;
    return {
      game: { id, name: (g && g.name) || id, default_model: (g && g.default_model) || null, default_group: (g && g.default_group) || null, description: (g && g.description) || null, engine: (g && g.engine) || (rows[0] && rows[0].engine) || null, systems: [...new Set(rows.map((r) => r.system_label))], has_design: Boolean(g && g.gdd) },
      people: [...new Set(rows.map((r) => r.person).filter(Boolean))], builds: buildsOf(rows, rows, d), same_game: sideBySide(buildsOf(rows, rows, d))[0] || null, runs: rows.map((r) => ({ system_label: r.system_label, title: r.title, change_of: r.change_of, request: r.request, attempt: r.attempt, code: r.code, what: r.what_building, started_at: r.started_at, minutes: r.minutes, working: r.working, working_rough: r.working_rough, status: r.status, outcome: r.outcome, person: r.person, problems: r.problems, minutes_lost: r.minutes_lost, revision: r.revision })),
      totals: { runs: rows.length, working: round3(rows.reduce((n, r) => n + r.working, 0)), working_rough: rows.some((r) => r.working_rough), minutes: Math.round(rows.reduce((n, r) => n + (r.minutes || 0), 0) * 10) / 10, problems: probs.length - stepIns, minutes_lost: Math.round(fair(rows).reduce((n, r) => n + r.minutes_lost, 0) * 10) / 10, step_ins: stepIns, reports: rows.reduce((n, r) => n + r.reports, 0) },
      breakdown: m, problem_groups: groups,
      merges: (await store.list('game_merges', { into_game_id: id }, { limit: 200 })).sort((a, b) => (a.at < b.at ? 1 : -1)).map((x) => ({ id: x.id, from_name: x.from_name, runs: JSON.parse(x.build_codes).length, how: x.how, at: iso(x.at), undone: Boolean(x.undone_at) }))
    };
  }

  /** The first builds of every test game (test-games.mjs), newest first, each with how many changes were made to it afterwards. */
  async function testRuns() {
    const d = await load();
    return d.builds.filter((b) => b.versions && b.versions.test_game && !b.versions.change_of).map((b) => ({ row: rowOf(b, d), versions: b.versions, changes: d.builds.filter((x) => x.versions && x.versions.change_of === b.build_code).length })).filter((x) => !x.row.test);
  }

  /** First builds for the review pages, newest first: each with what it has taken in all, its later changes included. `pick` chooses them by row and versions. */
  async function firstBuilds(pick) {
    const d = await load(), later = new Map(), minutes = (r) => (r.status === 'running' ? r.minutes_so_far : r.working ?? r.minutes);
    for (const b of d.builds) if (b.versions && b.versions.change_of) later.set(b.versions.change_of, [...(later.get(b.versions.change_of) || []), b]);
    return d.builds.filter((b) => !(b.versions && b.versions.change_of)).map((b) => ({ b, row: rowOf(b, d), versions: b.versions || {} })).filter(pick).map(({ b, row, versions }) => {
      const line = [row, ...(later.get(b.build_code) || []).map((x) => rowOf(x, d)).sort((x, y) => (x.started_at < y.started_at ? -1 : 1))], took = (xs) => ({ cost: addCosts(xs), minutes: xs.some((x) => minutes(x) != null) ? tenth(xs.reduce((n, x) => n + (minutes(x) || 0), 0)) : null });
      return { row, versions, changes: line.length - 1, first: took([row]), total: took(line), running: line.some((x) => x.status === 'running'), runs: line.map((x) => ({ code: x.code, change: x.change_of ? x.request : null })), last_started: line[line.length - 1].started_at };
    }).sort((x, y) => (x.row.started_at < y.row.started_at ? 1 : -1));
  }
  const firstCode = async (code) => { const b = (await load()).builds.find((x) => x.build_code === code); return b ? (b.versions && b.versions.change_of) || code : null; };

  async function run(code) {
    const d = await load();
    const b = d.builds.find((x) => x.build_code === code);
    if (!b) return null;
    const g = d.games.get(b.game_id) || null;
    const row = rowOf(b, d);
    const stages = (d.stages.get(code) || []).sort((x, y) => new Date(x.started_at) - new Date(y.started_at)).map((s) => ({ name: s.name, kind: kindOfStage(s), status: s.status, started_at: iso(s.started_at), minutes: mins(s.started_at, s.ended_at), note: clip(s.note, 300) }));
    const rawProblems = problemRows([row], d);
    const problems = (d.problems.get(code) || []).filter((p) => !isSoFar(p)).sort((x, y) => new Date(x.created_at) - new Date(y.created_at)).map((p) => ({ at: iso(p.created_at), stage: p.stage, error: clip(p.error, 1500), cause: p.stage === 'metrics' ? null : clip(p.cause, 600), fix: clip(p.fix, 600), minutes_lost: p.minutes_lost == null ? null : Number(p.minutes_lost), metrics: p.stage === 'metrics' }));
    const log = (d.reports.get(code) || []).sort((x, y) => new Date(x.at) - new Date(y.at)).map((r) => ({ at: iso(r.at), tool: r.tool, ok: r.ok, ms: r.ms, detail: r.detail }));
    const all = d.builds.filter((x) => x.game_id === b.game_id).map((x) => ({ code: x.build_code, started_at: iso(x.started_at), status: x.status, outcome: d.stopped.has(x.build_code) ? 'stopped' : x.outcome })).sort((x, y) => (x.started_at < y.started_at ? 1 : -1));
    const fb = d.feedback.get(code);
    const rootCode = row.change_of || code, line = d.builds.filter((x) => x.build_code === rootCode || (x.versions && x.versions.change_of === rootCode)).map((x) => rowOf(x, d));
    return {
      build: buildsOf(line, line, d)[0] || null, run: row, human_inputs: (d.inputs.get(code) || []).map((i) => ({ at: iso(i.at), kind: i.kind, summary: i.summary })), stages, problems, problem_groups: groupProblems(rawProblems), step_ins: rawProblems.filter((p) => plainProblem(p).id === 'follow-up').length, report_log: log, report_log_note: log.length ? null : row.added_later ? 'This run was added afterwards from a ForgeBench results file, so there were no live reports.' : 'No report calls were logged for this run (it ran before the report log existed). The problems and stages above are what was kept.',
      reviews: (d.reviews.get(code) || []).map((r) => ({ kind: r.kind, reviewer: r.reviewer, gate: r.gate_total ? `${r.gate_passed}/${r.gate_total}` : null, overall: r.overall == null ? null : Number(r.overall), scores: r.scores, note: clip(r.note, 600) })),
      feedback: fb ? { rating: fb.rating, went_wrong: clip(fb.went_wrong, 600), would_change: clip(fb.would_change, 600), keep_going: fb.keep_going } : null,
      game: { id: b.game_id, name: (g && g.name) || b.game_id, default_model: (g && g.default_model) || null, default_group: (g && g.default_group) || null, description: (g && g.description) || null, engine: (g && g.engine) || b.engine, runs: all, has_design: Boolean(g && g.gdd) },
      versions: b.versions && Object.fromEntries(Object.entries(b.versions).filter(([k]) => !['reported_with', 'labelled', 'facts'].includes(k))), revision_of: b.revision_of, change_reason: b.change_reason
    };
  }

  return { overview, run, game, testRuns, firstBuilds, firstCode, problems: problemsReport, setModel, setGameModel, setGroup, setGameGroup, setDefaultGroup, setStopped, clear() { cache = null; } };
}
