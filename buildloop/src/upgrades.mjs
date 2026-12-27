/**
 * upgrades.mjs - the upgrades log and run reviews (15 Dec 2026, tools 1.2.0).
 *
 * The upgrades log links problems seen in builds to proposed upgrades of the pipeline (pack, kit, templates, tools,
 * process), each with a status: proposed -> accepted -> in-progress -> done (or rejected). Agents propose upgrades and add
 * evidence (suggest_upgrade, or report_problem with suggested_upgrade); people change the status on upgrades.html or with
 * tools/upgrades.mjs. An upgrade proposed twice under the same title is merged: the second build is added as evidence.
 *
 * Reviews record how a run was rated: quality-gate lines ticked, benchmark scores and an overall mark (record_review).
 * The runs page (runs.html) shows them side by side with time, problems and assets.
 */
import crypto from 'node:crypto';

export const AREAS = ['testing', 'level-layout', 'parallel', 'verse', 'ui', 'audio', 'assets', 'reporting', 'editor', 'process', 'other'];
export const STATUSES = ['proposed', 'accepted', 'in-progress', 'done', 'rejected'];
export const REVIEW_KINDS = ['self', 'fresh', 'person', 'gate'];
const EFFORTS = ['s', 'm', 'l'];
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const code = () => `U-${[...crypto.randomBytes(8)].map((b) => ALPHABET[b % ALPHABET.length]).join('')}`;
const text = (v, n = 2000) => (v === undefined || v === null ? null : String(v).replace(/\u0000/g, '').trim().slice(0, n) || null);
const key = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const intIn = (v, lo, hi) => { const n = Number(v); return v === undefined || v === null || v === '' || !Number.isFinite(n) ? null : Math.max(lo, Math.min(hi, Math.round(n))); };
const numIn = (v, lo, hi) => { const n = Number(v); return v === undefined || v === null || v === '' || !Number.isFinite(n) ? null : Math.max(lo, Math.min(hi, Math.round(n * 10) / 10)); };
const addTo = (arr, v) => (v && !(arr || []).includes(v) ? [...(arr || []), v].slice(-200) : arr || []);

export function createUpgrades(store, { stamp }) {
  /** Find an upgrade with the same title (case and punctuation ignored). */
  async function byTitle(title) {
    const k = key(title);
    return (await store.list('upgrades', {}, { limit: 5000 })).find((u) => key(u.title) === k) || null;
  }

  /**
   * Propose an upgrade, or add evidence to one. `upgrade_id` names an existing one; otherwise a same-title upgrade is
   * merged. Returns { upgrade_id, status, merged } or { error }.
   */
  async function add(a, { by = 'agent', build = null, problemId = null } = {}) {
    let have = null;
    if (text(a.upgrade_id, 40)) {
      have = await store.get('upgrades', text(a.upgrade_id, 40));
      if (!have) return { error: `unknown upgrade_id ${a.upgrade_id}: leave it out to propose a new one` };
    } else {
      const title = text(a.title, 200);
      if (!title) return { error: 'title is required (one line: the upgrade itself)' };
      have = await byTitle(title);
    }
    const area = text(a.area, 40) ? String(a.area).toLowerCase() : null;
    if (area && !AREAS.includes(area)) return { error: `area must be one of ${AREAS.join(', ')}` };
    const effort = text(a.effort, 4) ? String(a.effort).toLowerCase() : null;
    if (effort && !EFFORTS.includes(effort)) return { error: 'effort must be s, m or l' };
    const t = stamp();
    const note = text(a.note, 1000) || (have && a.problem ? `Seen again: ${text(a.problem, 600)}` : null);
    if (have) {
      const patch = {
        build_codes: addTo(have.build_codes, build && build.build_code),
        problem_ids: addTo(have.problem_ids, problemId),
        history: [...(have.history || []), { at: t, by: build ? `${by} ${build.build_code}` : by, note: note || 'Backed again.' }].slice(-100),
        updated_at: t
      };
      /* A person may fill in what is missing; nobody overwrites a solution by proposing again. */
      if (!have.solution && text(a.solution, 4000)) patch.solution = text(a.solution, 4000);
      if (!have.expected_gain && text(a.expected_gain, 400)) patch.expected_gain = text(a.expected_gain, 400);
      if (!have.effort && effort) patch.effort = effort;
      const row = await store.update('upgrades', have.upgrade_id, patch);
      return { upgrade_id: row.upgrade_id, status: row.status, merged: true };
    }
    if (!area) return { error: `area is required: ${AREAS.join(', ')}` };
    const status = by === 'agent' ? 'proposed' : (STATUSES.includes(String(a.status || '').toLowerCase()) ? String(a.status).toLowerCase() : 'proposed');
    const row = await store.insert('upgrades', {
      upgrade_id: code(), area, title: text(a.title, 200), problem: text(a.problem, 4000), solution: text(a.solution, 4000), status,
      expected_gain: text(a.expected_gain, 400), effort, priority: intIn(a.priority, 1, 3),
      build_codes: build ? [build.build_code] : (Array.isArray(a.build_codes) ? a.build_codes.map((c) => String(c).slice(0, 40)).slice(0, 50) : []),
      problem_ids: problemId ? [problemId] : [],
      history: [{ at: t, by: build ? `${by} ${build.build_code}` : by, status, note: note || 'Proposed.' }],
      proposed_by: by, created_at: t, updated_at: t
    });
    return { upgrade_id: row.upgrade_id, status: row.status, merged: false };
  }

  /** A person changes an upgrade: status, priority, wording, or a note. */
  async function update(id, a, { by = 'person' } = {}) {
    const have = await store.get('upgrades', String(id || ''));
    if (!have) return { error: 'unknown upgrade' };
    const patch = {};
    if (a.status !== undefined) {
      const s = String(a.status).toLowerCase();
      if (!STATUSES.includes(s)) return { error: `status must be one of ${STATUSES.join(', ')}` };
      if (s !== have.status) patch.status = s;
    }
    if (a.area !== undefined) { const ar = String(a.area).toLowerCase(); if (!AREAS.includes(ar)) return { error: `area must be one of ${AREAS.join(', ')}` }; patch.area = ar; }
    if (a.effort !== undefined) { const e = String(a.effort).toLowerCase(); if (e && !EFFORTS.includes(e)) return { error: 'effort must be s, m or l' }; patch.effort = e || null; }
    if (a.priority !== undefined) patch.priority = intIn(a.priority, 1, 3);
    for (const [k, n] of [['title', 200], ['problem', 4000], ['solution', 4000], ['expected_gain', 400]]) if (a[k] !== undefined) { const v = text(a[k], n); if (k === 'title' && !v) return { error: 'title cannot be empty' }; patch[k] = v; }
    const note = text(a.note, 1000);
    if (!Object.keys(patch).length && !note) return { upgrade_id: have.upgrade_id, status: have.status, changed: false };
    const t = stamp();
    patch.history = [...(have.history || []), { at: t, by: text(by, 80) || 'person', ...(patch.status ? { status: patch.status } : {}), note: note || (patch.status ? `Now ${patch.status}.` : 'Edited.') }].slice(-100);
    patch.updated_at = t;
    const row = await store.update('upgrades', have.upgrade_id, patch);
    return { upgrade_id: row.upgrade_id, status: row.status, changed: true };
  }

  /** The log, most urgent first: open before done, then priority, then most evidence. Problems are resolved to their text. */
  async function list({ status = null, area = null, brief = false } = {}) {
    const order = { 'in-progress': 0, accepted: 1, proposed: 2, done: 3, rejected: 4 };
    let rows = await store.list('upgrades', {}, { limit: 5000 });
    if (status) rows = rows.filter((u) => u.status === status);
    if (area) rows = rows.filter((u) => u.area === area);
    rows.sort((x, y) => (order[x.status] - order[y.status]) || ((x.priority || 9) - (y.priority || 9)) || ((y.build_codes || []).length - (x.build_codes || []).length) || String(x.created_at).localeCompare(String(y.created_at)));
    if (brief) return rows.map((u) => ({ upgrade_id: u.upgrade_id, area: u.area, status: u.status, title: u.title, solution: u.solution, builds: (u.build_codes || []).length }));
    const out = [];
    for (const u of rows) {
      const problems = [];
      for (const pid of (u.problem_ids || []).slice(-20)) {
        const p = await store.get('problems', pid);
        if (p) problems.push({ id: p.id, build_code: p.build_code, stage: p.stage, error: String(p.error || '').slice(0, 400), minutes_lost: p.minutes_lost === null ? null : Number(p.minutes_lost) });
      }
      out.push({ ...u, priority: u.priority === null ? null : Number(u.priority), created_at: new Date(u.created_at).toISOString(), updated_at: new Date(u.updated_at).toISOString(), problems });
    }
    return out;
  }

  /** Load a list of upgrades (the seed): new titles are added with their status, known ones are left alone. */
  async function importAll(entries, { by = 'seed' } = {}) {
    if (!Array.isArray(entries)) return { error: 'entries must be a list' };
    let added = 0; let kept = 0; const errors = [];
    for (const e of entries.slice(0, 500)) {
      if (await byTitle(e.title)) { kept++; continue; }
      const r = await add({ ...e }, { by });
      if (r.error) { errors.push(`${String(e.title || '?').slice(0, 60)}: ${r.error}`); continue; }
      if (e.status && e.status !== 'proposed') await update(r.upgrade_id, { status: e.status, note: 'Status from the seed.' }, { by });
      added++;
    }
    return { added, kept, errors };
  }

  /** How a run was rated. Several reviews per build are fine (self, a fresh session, the person). */
  async function review(a, build, { id = null, at = null } = {}) {
    const kind = String(a.kind || 'self').toLowerCase();
    if (!REVIEW_KINDS.includes(kind)) return { error: `kind must be one of ${REVIEW_KINDS.join(', ')}` };
    const scores = {};
    if (a.scores && typeof a.scores === 'object' && !Array.isArray(a.scores)) {
      for (const [k, v] of Object.entries(a.scores).slice(0, 16)) { const n = numIn(v, 0, 10); if (n !== null) scores[String(k).toLowerCase().replace(/[^a-z0-9 _-]/g, '').trim().slice(0, 40) || 'score'] = n; }
    }
    const passed = intIn(a.gate_passed, 0, 1000);
    const total = intIn(a.gate_total, 0, 1000);
    if (passed !== null && total !== null && passed > total) return { error: 'gate_passed cannot be more than gate_total' };
    const overall = numIn(a.overall, 0, 10);
    if (passed === null && total === null && overall === null && !Object.keys(scores).length) return { error: 'give at least one of gate_passed and gate_total, scores or overall' };
    const row = {
      id: id || crypto.randomUUID(), build_code: build.build_code, kind, reviewer: text(a.reviewer, 120), gate_passed: passed, gate_total: total,
      gate_skipped: intIn(a.gate_skipped, 0, 1000), scores, overall, note: text(a.note, 4000), created_at: at || stamp()
    };
    await store.insert('reviews', row);
    return { recorded: true, gate_pct: passed !== null && total ? Math.round((100 * passed) / total) : null };
  }

  return { add, update, list, importAll, review };
}
