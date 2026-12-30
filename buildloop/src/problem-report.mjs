/**
 * problem-report.mjs - the fix list of the Problems page (2026-12-30): one row per cause that keeps coming back, across games. Pure functions.
 *
 * A row is an upgrade from the upgrades log with the problems that belong to it, or problems an AI thinks belong together and nobody has confirmed.
 * When a person marks a fix as made, builds that started before it are compared with builds that started after it. "Came back" means a problem with the
 * same cause in a build that started after the fix.
 */
import { titleOf } from './problem-sort.mjs';

/** The fewest builds on each side before a difference is shown. */
export const MIN_BUILDS = 3;
/** A build this short that reported nothing says nothing either way, so it isn't counted. */
export const MIN_MINUTES = 10;
/** Builds a program ran by itself could not send problems before this day. */
const ALONE_SINCE = Date.parse('2026-12-29T00:00:00Z');
const ms = (t) => new Date(t).getTime(), tenth = (n) => Math.round(n * 10) / 10;

/** Which problems each upgrade has: its own list, then what a person joined or took out, oldest first. Map(upgrade_id -> Set(problem_id)). */
export function membersOf(upgrades, links) {
  const out = new Map(upgrades.map((u) => [u.upgrade_id, new Set(u.problem_ids || [])]));
  for (const l of [...links].sort((a, b) => ms(a.at) - ms(b.at))) { const s = out.get(l.upgrade_id); if (s) { if (l.state === 'joined') s.add(l.problem_id); else s.delete(l.problem_id); } }
  return out;
}
/** The fixes that stand, oldest first: a mark that was taken back is gone. [{ made_at, note }] */
export function fixesOf(marks) {
  const out = [];
  for (const m of [...marks].sort((a, b) => ms(a.at) - ms(b.at))) { if (m.action === 'made') out.push({ made_at: new Date(m.made_at).toISOString(), note: m.note || null }); else out.pop(); }
  return out;
}

/** May this build be compared? `reported`: how many real problems it reported. */
export const comparable = (b, reported) => !b.test && !b.example && !b.added_later && !(b.unattended && !reported && ms(b.started_at) < ALONE_SINCE) && (reported > 0 || (b.working || 0) >= MIN_MINUTES);

/** Before and after a fix: minutes lost and times seen for each build. Only systems the problem has been seen in, because it can't happen in the others. */
export function beforeAfter(mine, builds, reported, madeAt) {
  const at = ms(madeAt), systems = new Set(mine.map((p) => p.system_id));
  const used = builds.filter((b) => systems.has(b.system) && comparable(b, reported.get(b.code) || 0));
  const side = (bs) => {
    const codes = new Set(bs.map((b) => b.code)), ps = mine.filter((p) => codes.has(p.run)), n = bs.length, lost = ps.reduce((k, p) => k + (p.minutes_lost || 0), 0), versions = {};
    for (const b of bs) for (const [k, v] of Object.entries(b.versions || {})) if (['design', 'template', 'questions', 'core', 'pack', 'kit'].includes(k)) (versions[k] = versions[k] || new Set()).add(String(v));
    return { builds: n, builds_with_it: new Set(ps.map((p) => p.run)).size, times: ps.length, untimed: ps.filter((p) => p.minutes_lost == null).length, minutes: tenth(lost), minutes_per_build: n ? tenth(lost / n) : null, times_per_build: n ? Math.round((ps.length / n) * 100) / 100 : null, versions: Object.fromEntries(Object.entries(versions).map(([k, v]) => [k, [...v]])) };
  };
  const before = side(used.filter((b) => ms(b.started_at) <= at)), after = side(used.filter((b) => ms(b.started_at) > at)), enough = before.builds >= MIN_BUILDS && after.builds >= MIN_BUILDS;
  return { before, after, enough, min_builds: MIN_BUILDS };
}

const most = (list) => { const n = new Map(); for (const x of list) if (x) n.set(x, (n.get(x) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).map(([k]) => k)[0] || null; };

/**
 * The rows, most minutes first. `problems`: the real problems that pass every filter. `all`: those that pass every filter but the period, for before and after.
 * `builds`: the builds that pass every filter but the period.
 */
export function fixList({ problems, all, builds, upgrades, links, causes, marks }) {
  const members = membersOf(upgrades, links), started = new Map(builds.map((b) => [b.code, b])), reported = new Map();
  for (const p of all) reported.set(p.run, (reported.get(p.run) || 0) + 1);
  const marksOf = new Map(); for (const m of marks) { if (!marksOf.has(m.upgrade_id)) marksOf.set(m.upgrade_id, []); marksOf.get(m.upgrade_id).push(m); }
  const sum = (ps) => ({ minutes: tenth(ps.reduce((n, p) => n + (p.minutes_lost || 0), 0)), times: ps.length, untimed: ps.filter((p) => p.minutes_lost == null).length, games: [...new Set(ps.map((p) => p.game))], runs: new Set(ps.map((p) => p.run)).size, problem_ids: [...ps].sort((a, b) => (b.minutes_lost || 0) - (a.minutes_lost || 0)).map((p) => p.id) });
  const suggested = causes.filter((c) => c.state === 'suggested'), joined = new Set([...members.values()].flatMap((s) => [...s]));
  const after = (p, fix) => { const b = started.get(p.run); return Boolean(b && !b.example && ms(b.started_at) > ms(fix.made_at)); };
  const rows = [];
  for (const u of upgrades) {
    if (u.status === 'rejected') continue;
    const has = members.get(u.upgrade_id), mine = problems.filter((p) => has.has(p.id)); if (!mine.length) continue;
    const every = all.filter((p) => has.has(p.id)), words = causes.filter((c) => c.state === 'confirmed' && c.upgrade_id === u.upgrade_id).sort((a, b) => ms(b.decided_at || b.at) - ms(a.decided_at || a.at))[0] || {};
    const fixes = fixesOf(marksOf.get(u.upgrade_id) || []), fix = fixes[fixes.length - 1] || null, back = fix ? every.filter((p) => after(p, fix)) : [];
    const waiting = suggested.filter((c) => c.upgrade_id === u.upgrade_id).map((c) => ({ id: c.id, ps: all.filter((p) => (c.problem_ids || []).includes(p.id) && !joined.has(p.id)) })).filter((c) => c.ps.length);
    rows.push({ id: u.upgrade_id, upgrade_id: u.upgrade_id, status: back.length ? 'back' : fix ? 'made' : 'todo', cause: words.cause || u.problem || u.title, fix: words.fix || u.solution || u.title, title: u.title,
      where: words.fix_where || most(mine.map((p) => p.where)), ...sum(mine), fix_made: fix, earlier_fixes: fixes.slice(0, -1), marked_done: !fix && u.status === 'done',
      back: back.length ? { times: back.length, minutes: tenth(back.reduce((n, p) => n + (p.minutes_lost || 0), 0)), problem_ids: back.map((p) => p.id) } : null,
      waiting: waiting.map((c) => ({ id: c.id, problem_ids: c.ps.map((p) => p.id), after_fix: fix ? c.ps.filter((p) => after(p, fix)).length : 0 })), measure: fix ? beforeAfter(every, builds, reported, fix.made_at) : null });
  }
  for (const c of suggested) {
    if (c.upgrade_id && members.has(c.upgrade_id)) continue;
    const mine = problems.filter((p) => (c.problem_ids || []).includes(p.id) && !joined.has(p.id)); if (mine.length < 2) continue;
    rows.push({ id: c.id, upgrade_id: null, status: 'suggested', cause: c.cause, fix: c.fix, where: c.fix_where || most(mine.map((p) => p.where)), ...sum(mine), fix_made: null, earlier_fixes: [], back: null, waiting: [], measure: null });
  }
  return rows.map((r) => ({ ...r, where_title: titleOf(r.where) })).sort((a, b) => b.minutes - a.minutes || b.times - a.times);
}
