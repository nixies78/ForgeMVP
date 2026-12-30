/**
 * problem-desk.mjs - what may be changed from the Problems page (2026-12-30). Only the signed-in dashboard calls these (app.mjs checks).
 * Everything is added, never overwritten: an answer given by hand is a new row that beats the others, so no automatic sorting can undo it.
 */
import crypto from 'node:crypto';
import { cleanAnswers, hasAnswer, UNSORTED, WHERE_IDS } from './problem-sort.mjs';
import { fixesOf, membersOf } from './problem-report.mjs';

const text = (v, n) => (v === undefined || v === null ? null : String(v).replace(/\u0000/g, '').trim().slice(0, n) || null);
const AREA = { 'design-document': 'process', 'build-instructions': 'process', 'asset-pipeline': 'assets', 'asset-library': 'assets', 'starter-templates': 'verse', 'test-tools': 'testing' };
const ids = (v) => (Array.isArray(v) ? [...new Set(v.map((x) => String(x).slice(0, 80)))].slice(0, 500) : []);
const all = { limit: 5000 };

export function createProblemDesk(store, { now = () => new Date(), upgrades }) {
  const stamp = () => now().toISOString(), id = () => crypto.randomUUID();
  const problem = async (pid) => { const p = await store.get('problems', String(pid || '')); if (!p || p.stage === 'metrics') throw new Error('Unknown problem.'); return p; };
  const upgrade = async (uid) => { const u = await store.get('upgrades', String(uid || '')); if (!u) throw new Error('Unknown upgrade.'); return u; };
  const link = (problem_id, upgrade_id, state) => store.insert('problem_links', { id: id(), problem_id, upgrade_id, state, at: stamp() });
  const holders = async (pid) => { const m = membersOf(await store.list('upgrades', {}, all), await store.list('problem_links', { problem_id: pid }, all)); return [...m].filter(([, s]) => s.has(pid)).map(([u]) => u); };
  /** One problem has one cause: joining it to another takes it out of the first. */
  async function join(pid, uid) { const had = await holders(pid); for (const u of had) if (u !== uid) await link(pid, u, 'left'); if (!had.includes(uid)) await link(pid, uid, 'joined'); }

  /** A person changes one or more answers of a problem. What they said before and did not change stays. `null` hands an answer back to the builder and the AI. */
  async function sort(a) {
    const p = await problem(a.id), before = (await store.list('problem_sorts', { problem_id: p.id, sorted_by: 'person' }, all)).reduce((x, y) => (!x || new Date(y.at) >= new Date(x.at) ? y : x), null) || {};
    const { row, ignored } = cleanAnswers(a, { person: true }); if (ignored.length) throw new Error(`Not on the list: ${ignored.join(', ')}`);
    const next = { kind: before.kind || null, broke: before.broke || null, detail: before.detail || null, slow: before.slow || null, fix_where: before.fix_where || null, minutes_finding: before.minutes_finding ?? null, minutes_fixing: before.minutes_fixing ?? null };
    if ('what_broke' in a || 'what_detail' in a) { next.broke = row.broke; next.detail = row.broke === UNSORTED ? null : row.detail; }
    if ('why_slow' in a) next.slow = row.slow;
    for (const k of ['fix_where', 'kind', 'minutes_finding', 'minutes_fixing']) if (k in a) next[k] = row[k];
    await store.insert('problem_sorts', { id: id(), problem_id: p.id, sorted_by: 'person', ...next, note: null, at: stamp() });
    return { saved: true };
  }

  /** Put a problem with a cause, start a new cause from it (`cause`), or take it out of the one it is in (`upgrade_id: null`). */
  async function setCause(a) {
    const p = await problem(a.id);
    if (text(a.cause, 600)) return make({ ...a, problem_ids: [p.id] });
    if (a.upgrade_id) { await upgrade(a.upgrade_id); await join(p.id, a.upgrade_id); return { saved: true, upgrade_id: a.upgrade_id }; }
    for (const u of await holders(p.id)) await link(p.id, u, 'left');
    return { saved: true, upgrade_id: null };
  }
  async function make({ cause, fix, fix_where, problem_ids, suggestion = null }) {
    const c = text(cause, 600), f = text(fix, 2000), w = WHERE_IDS.includes(fix_where) ? fix_where : null; if (!c) throw new Error('Say what keeps happening.');
    const r = await upgrades.add({ title: (f || c).slice(0, 200), area: AREA[w] || 'other', problem: c, solution: f, note: 'Made on the Problems page.' }, { by: 'person' }); if (r.error) throw new Error(r.error);
    const done = { state: 'confirmed', upgrade_id: r.upgrade_id, cause: c, fix: f, fix_where: w, problem_ids, decided_at: stamp() };
    if (suggestion) await store.update('problem_causes', suggestion.id, done); else await store.insert('problem_causes', { id: id(), said_by: 'person', at: stamp(), ...done });
    for (const pid of problem_ids) await join(pid, r.upgrade_id);
    return { saved: true, upgrade_id: r.upgrade_id };
  }

  /** Yes: these problems share a cause (only the ones still ticked). No: the suggestion goes away and isn't made again. */
  async function decide(a) {
    const s = await store.get('problem_causes', String(a.id || '')); if (!s || s.state !== 'suggested') throw new Error('That suggestion is no longer waiting.');
    if (!a.yes) { await store.update('problem_causes', s.id, { state: 'dismissed', decided_at: stamp() }); return { saved: true }; }
    const picked = (a.problem_ids ? ids(a.problem_ids) : s.problem_ids).filter((x) => s.problem_ids.includes(x)); if (!picked.length) throw new Error('Tick at least one problem.');
    if (s.upgrade_id) { await upgrade(s.upgrade_id); for (const pid of picked) await join(pid, s.upgrade_id); await store.update('problem_causes', s.id, { state: 'joined', problem_ids: picked, decided_at: stamp() }); return { saved: true, upgrade_id: s.upgrade_id }; }
    return make({ cause: text(a.cause, 600) || s.cause, fix: a.fix === undefined ? s.fix : a.fix, fix_where: a.fix_where || s.fix_where, problem_ids: picked, suggestion: s });
  }

  /** Change the words of a row. The upgrades log gets them too, with the change in its history. */
  async function edit(a) {
    const u = await upgrade(a.upgrade_id), c = text(a.cause, 600), f = text(a.fix, 2000), w = WHERE_IDS.includes(a.fix_where) ? a.fix_where : null; if (!c) throw new Error('Say what keeps happening.');
    const r = await upgrades.update(u.upgrade_id, { problem: c, solution: f, note: 'Changed on the Problems page.' }, { by: 'person' }); if (r.error) throw new Error(r.error);
    await store.insert('problem_causes', { id: id(), state: 'confirmed', upgrade_id: u.upgrade_id, cause: c, fix: f, fix_where: w, problem_ids: [], said_by: 'person', at: stamp(), decided_at: stamp() });
    return { saved: true };
  }

  /** A person says a fix was made, and when, or takes the last one back. This is the only place a fix is marked as made. */
  async function mark(a) {
    const u = await upgrade(a.upgrade_id), marks = await store.list('fix_marks', { upgrade_id: u.upgrade_id }, all), standing = fixesOf(marks);
    if (a.made === false) {
      if (!standing.length) throw new Error('No fix is marked for this one.');
      await store.insert('fix_marks', { id: id(), upgrade_id: u.upgrade_id, action: 'undone', made_at: null, note: null, at: stamp() });
      if (standing.length === 1) await upgrades.update(u.upgrade_id, { status: 'accepted', note: 'The fix is no longer marked as made.' }, { by: 'person' });
      return { saved: true };
    }
    const t = a.made_at ? new Date(a.made_at) : now(); if (Number.isNaN(t.getTime())) throw new Error('That date is not right.');
    if (t.getTime() > now().getTime() + 60000) throw new Error('The date is in the future.');
    if (standing.length && t.getTime() <= new Date(standing[standing.length - 1].made_at).getTime()) throw new Error('There is already a later fix. Take that one back first.');
    await store.insert('fix_marks', { id: id(), upgrade_id: u.upgrade_id, action: 'made', made_at: t.toISOString(), note: text(a.note, 400), at: stamp() });
    await upgrades.update(u.upgrade_id, { status: 'done', note: `Fix made${text(a.note, 400) ? `: ${text(a.note, 400)}` : '.'}` }, { by: 'person' });
    return { saved: true };
  }

  /**
   * What an AI said after reading old problems (tools/sort-problems.mjs): { sorts: [{ problem_id, what_broke, what_detail, why_slow, fix_where, kind, note }],
   * causes: [{ cause, fix, fix_where, problem_ids, upgrade_id }] }. Each problem is read once; causes wait for a person.
   */
  async function addAi(a) {
    const out = { sorted: 0, kept: 0, unknown: 0, causes: 0 }, read = new Set((await store.list('problem_sorts', { sorted_by: 'ai' }, all)).map((x) => x.problem_id));
    for (const s of (Array.isArray(a.sorts) ? a.sorts : []).slice(0, 2000)) {
      const p = await store.get('problems', String(s.problem_id || '')); if (!p) { out.unknown++; continue; } if (read.has(p.id)) { out.kept++; continue; }
      const { row } = cleanAnswers(s); if (row.kind !== 'measurement') row.kind = null; row.minutes_finding = null; row.minutes_fixing = null;
      await store.insert('problem_sorts', { id: id(), problem_id: p.id, sorted_by: 'ai', ...row, note: text(s.note, 400), at: stamp() }); read.add(p.id); out.sorted++;
    }
    const key = (v) => [...v].sort().join('|'), have = new Set((await store.list('problem_causes', {}, all)).map((c) => key(c.problem_ids || [])));
    for (const c of (Array.isArray(a.causes) ? a.causes : []).slice(0, 200)) {
      const pids = []; for (const x of ids(c.problem_ids)) if (await store.get('problems', x)) pids.push(x);
      const known = c.upgrade_id && await store.get('upgrades', String(c.upgrade_id)); if (pids.length < (known ? 1 : 2) || !text(c.cause, 600) || have.has(key(pids))) continue;
      await store.insert('problem_causes', { id: id(), state: 'suggested', upgrade_id: known ? known.upgrade_id : null, cause: text(c.cause, 600), fix: text(c.fix, 2000), fix_where: WHERE_IDS.includes(c.fix_where) ? c.fix_where : null, problem_ids: pids, said_by: 'ai', at: stamp(), decided_at: null }); have.add(key(pids)); out.causes++;
    }
    return out;
  }
  return { sort, setCause, decide, edit, mark, addAi };
}
/** The builder's own answers, sent with a new report. Never breaks the report: without the table, or without an answer, nothing is kept. */
export async function keepBuilderAnswers(store, problemId, a, at) {
  const { row, ignored } = cleanAnswers(a); if (row.kind !== 'measurement') row.kind = null;
  if (hasAnswer(row)) try { await store.insert('problem_sorts', { id: `B-${problemId}`, problem_id: problemId, sorted_by: 'builder', ...row, note: null, at }); } catch { return { ignored, lost: true }; }
  return { ignored };
}
