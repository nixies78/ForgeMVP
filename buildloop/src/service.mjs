/**
 * service.mjs - what the reporting tools (six, plus the two asset library tools since 1.1.0 and the upgrades and review tools
 * since 1.2.0, see upgrades.mjs), the feedback page and the builds list do, on any store (memory-store.mjs or pg-store.mjs). No HTTP and no MCP in here. The server stamps every time itself
 * (`now`), so an agent never has to get one right. The asset library's own rules are in library.mjs.
 */
import { keepBuilderAnswers } from './problem-desk.mjs';
import crypto from 'node:crypto';
import { GROUPS, cleanName } from './report-key.mjs';
import { takenAt } from './screenshots.mjs';
import { createGameMerger } from './game-merge.mjs';
import { createLibrary } from './library.mjs';
import { createUpgrades } from './upgrades.mjs';
import { systemOf } from './systems.mjs';
import { SHEET, createTestGames } from './test-games.mjs';
import { createRecordings } from './recordings.mjs';
import { OWNER_REVIEW, createOwnerReviews } from './owner-review.mjs';
import { scrub, scrubAll } from './scrub.mjs';
import { RUN_OUTCOMES, cleanFacts, cleanTime } from './run-facts.mjs';

export const TOOLS_VERSION = '1.3.0';
export const KIT_VERSION = '1.4.0';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** An id with a readable prefix and 8 random characters (about 40 bits: not guessable, easy to read out). */
export function newCode(prefix) {
  const bytes = crypto.randomBytes(8);
  return `${prefix}-${[...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('')}`;
}
const newId = () => crypto.randomUUID();

export class ToolError extends Error {}

const text = (v, n = 2000) => (v === undefined || v === null ? null : String(v).replace(/\u0000/g, '').trim().slice(0, n) || null);
const need = (v, name, n) => { const t = text(v, n); if (!t) throw new ToolError(`${name} is required`); return t; };
const list = (v, n = 12) => (Array.isArray(v) ? [...new Set(v.map((x) => String(x).toLowerCase().trim().slice(0, 40)).filter(Boolean))].slice(0, n).sort() : []);
const num = (v) => (Number.isFinite(Number(v)) && v !== '' && v !== null && v !== undefined ? Math.max(0, Math.min(Number(v), 100000)) : null);
const iso = (d) => new Date(d).toISOString();
const minutes = (a, b) => (a && b ? Math.round(((new Date(b) - new Date(a)) / 60000) * 10) / 10 : null);
export const ENGINES = ['uefn', 'unreal', 'unity', 'godot', 'other'];
export const STAGE_KINDS = ['building', 'testing', 'waiting', 'fixing', 'planning', 'publishing', 'other'];
const stageKind = (v) => { const k = text(v, 20) ? String(v).toLowerCase() : null; return k && STAGE_KINDS.includes(k) ? k : null; };

export function createService(store, { now = () => new Date() } = {}) {
  const merger = createGameMerger(store, { now });
  const stamp = () => iso(now());
  /* Runs reported with a ForgeBench key: sent by a program for computers nobody sits at, sometimes hours later. For those runs only, a report
     may say when it happened (`at`), and the same report sent again changes nothing. Everybody else's times are still the server's own. */
  const LATE_DAYS = 90;
  function timeOf(v) {
    if (v == null || v === '') return stamp();
    const t0 = now().getTime();
    let t; try { t = takenAt(v, new Date(t0 + 9 * 60000)); } catch (e) { throw new ToolError(e.message.replace('taken_at', 'at')); }
    if (t < t0 - LATE_DAYS * 86400000) throw new ToolError(`at is more than ${LATE_DAYS} days ago`);
    return iso(Math.min(t, t0)); // a computer's clock can be a little fast
  }
  const isBench = (ctx, b) => Boolean(ctx.identity && ctx.identity.bench && (!b || (b.versions && b.versions.unattended)));
  /* Two copies of one report can arrive at the same moment: the id is worked out from the report, so the database keeps only the first. */
  const insertOnce = async (table, id, row) => { try { await store.insert(table, row); } catch (e) { if (!await store.get(table, id)) throw e; } };
  const BENCH_TOOLS = ['start_run', 'log_stage', 'record_review', 'finish_run', 'log_change', 'label_run', 'mark_finished', 'report_problem', 'add_library_asset', 'add_recording', 'remove_recording'], SAME_START = 10 * 60000;
  /** The most problems, and the most library entries, one run may add with a ForgeBench key. */
  const MOST_ADDED = 200;
  /** The settings a run was built with, so two Controls can be told apart by what was different. Plain values only. */
  const cleanSettings = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).slice(0, 16).map(([k, x]) => [String(k).slice(0, 40), typeof x === 'number' && Number.isFinite(x) ? x : Array.isArray(x) ? x.slice(0, 12).map((y) => String(y).slice(0, 60)) : text(x, 300)])) : null);
  const CHANGE_TYPES = ['bug', 'missing', 'change'], CHANGE_STATES = ['open', 'again', 'fixed', 'put_back', 'dropped'];
  /** The first build of a game, from the code of that build. A change always belongs to it, never to another change. */
  const firstBuild = async (code) => { const b = await ensureBuild(code); if (b.versions && b.versions.change_of) throw new ToolError('That is a change, not the first build of a game.'); return b; };
  const shortHash = (...parts) => crypto.createHash('sha256').update(parts.join('|')).digest('hex');
  const library = createLibrary(store, { stamp });
  const upgrades = createUpgrades(store, { stamp });
  const testGames = createTestGames(store, { now });
  const recordings = createRecordings(store, { now });
  const ownerReviews = createOwnerReviews(store, { now });
  /** The library answers bad input with { error }: turn it into an error the agent can read. */
  const libOut = (r) => { if (r && r.error) throw new ToolError(r.error); return r; };

  async function ensureBuild(code) {
    const b = await store.get('builds', need(code, 'build_code', 40));
    if (!b) throw new ToolError(`unknown build_code ${code}`);
    return b;
  }

  /** Register or update a game (Forge sends its design document here). */
  async function saveGame({ game_id, name, engine, gdd, answers, description }) {
    const id = text(game_id, 40) || newCode('G');
    const row = { name: text(name, 200), engine: text(engine, 40), gdd: gdd && typeof gdd === 'object' ? gdd : null, answers: answers && typeof answers === 'object' ? answers : null, description: text(description, 600) };
    const have = await store.get('games', id);
    if (have) { await store.update('games', id, Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null))); return { game_id: id, created: false }; }
    await store.insert('games', { game_id: id, ...row, created_at: stamp() });
    return { game_id: id, created: true };
  }

  const tools = {
    async start_run(a, ctx = {}) {
      const engine = text(a.engine, 40) ? String(a.engine).toLowerCase() : null;
      if (!engine) throw new ToolError('engine is required (uefn, unreal, unity, godot or other)');
      if (!ENGINES.includes(engine)) throw new ToolError(`engine must be one of ${ENGINES.join(', ')}`);
      const bench = isBench(ctx), at = bench ? timeOf(a.at) : stamp(), runId = bench ? need(a.run_id, 'run_id', 200) : null;
      if (bench && !GROUPS.includes(a.cohort)) throw new ToolError(`cohort is required with this key: ${GROUPS.join(', ')}`);
      let root = null;
      const benchCode = bench ? 'FB-' + shortHash('bench-run', runId).slice(0, 10).toUpperCase() : null, sent = bench ? await store.get('builds', benchCode) : null;
      if (sent) return { build_code: sent.build_code, game_id: sent.game_id, revision_no: sent.revision_no, harness: sent.harness, message: 'Already recorded.' };
      if (bench) {
        /* Somebody may have added this run from a results file first (earlier-runs.mjs). Say so, and leave that one as it is. */
        a = { ...a, game_id: undefined, revision_of: undefined };
        if (a.change_of) { root = await firstBuild(a.change_of); if (!isBench(ctx, root)) throw new ToolError('That run was not started with a ForgeBench key, so this key can\'t change it.'); need(a.request_no, 'request_no', 12); a.game_id = root.game_id; }
        const v = a.versions && typeof a.versions === 'object' ? a.versions : {}, pc = cleanName(v.computer || a.reporter);
        const filed = v.run && (await store.list('builds', {}, { orderBy: 'started_at', desc: true, limit: 5000 })).find((x) => x.versions && x.versions.added_later && x.versions.run === String(v.run) && x.versions.computer === pc && Math.abs(new Date(x.started_at) - new Date(at)) < SAME_START);
        if (filed) return { build_code: filed.build_code, game_id: filed.game_id, revision_no: filed.revision_no, harness: filed.harness, already_added: true, message: 'This run was already added from a results file. Nothing more can be added to it with this key.' };
      }
      const reporter = text((bench && cleanName(a.reporter)) || (ctx.identity && ctx.identity.name) || a.reporter, 60);
      /* One game is one row: an explicit id wins (a merged game resolves to the one it joined); else the same person's game with the same normalised name. */
      let gid = text(a.game_id, 40), joined = false;
      if (gid) { const g0 = await store.get('games', gid); if (g0 && g0.merged_into) gid = g0.merged_into; }
      else if (a.game_name) { const m = await merger.findMatch(a.game_name, reporter, { bench }); if (m) { gid = m.game_id; joined = true; } }
      if (bench && !gid) gid = 'G-' + shortHash('bench-game', runId).slice(0, 10).toUpperCase();
      const game = await saveGame({ game_id: gid, name: joined || (gid && await store.get('games', gid)) ? null : a.game_name, engine, description: a.what_building });
      let revisionNo = 0;
      let parent = null;
      if (a.revision_of) {
        parent = await ensureBuild(a.revision_of);
        revisionNo = Number(parent.revision_no || 0) + 1;
      } else {
        const earlier = (await store.list('builds', { game_id: game.game_id })).filter((x) => !bench || new Date(x.started_at) < new Date(at)).filter((x) => !root || x.build_code === root.build_code || (x.versions && x.versions.change_of === root.build_code));
        if (earlier.length) { parent = earlier.sort((x, y) => new Date(x.started_at) - new Date(y.started_at)).pop(); revisionNo = Number(parent.revision_no || 0) + 1; }
      }
      const versions = { ...(a.versions && typeof a.versions === 'object' ? Object.fromEntries(Object.entries(a.versions).slice(0, 12).map(([k, v]) => [String(k).slice(0, 40), String(v).slice(0, 80)])) : {}), tools: TOOLS_VERSION };
      /* Which Forge wrote the document is kept however many other versions were sent. */
      for (const k of ['forge_version', 'forge_date']) if (a.versions && text(a.versions[k], 80)) versions[k] = text(a.versions[k], 80);
      /* Which reporting key started this run (a fingerprint, not the key), so only that key can add pictures to it. Never taken from the caller. */
      delete versions.reported_with; if (ctx.identity && ctx.identity.print) versions.reported_with = ctx.identity.print;
      for (const k of ['facts', 'unattended', 'title', 'settings', 'change_of', 'request', 'attempt', 'asset_usd', 'asleep_minutes', 'finished_at']) delete versions[k];
      if (bench) Object.assign(versions, { unattended: true, ...(text(a.title, 80) ? { title: text(a.title, 80) } : {}), ...(cleanSettings(a.settings) ? { settings: cleanSettings(a.settings) } : {}), ...(root ? { change_of: root.build_code, request: text(a.request_no, 12), attempt: Math.max(1, Math.min(99, Math.round(Number(a.attempt) || 1))) } : {}) });
      if (cleanFacts(a.facts)) versions.facts = cleanFacts(a.facts);
      const code = benchCode || newCode('FB');
      await insertOnce('builds', code, {
        build_code: code, game_id: game.game_id, revision_of: parent ? parent.build_code : null, revision_no: revisionNo,
        change_reason: text(a.change_reason, 1000), harness: text(ctx.harness || a.harness, 80), agent: text(a.agent, 80), model: text(a.model, 120),
        engine, engine_version: text(a.engine_version, 80), reporter, what_building: text(a.what_building, 600), cohort: root ? root.cohort : bench ? a.cohort : ctx.identity ? (ctx.identity.group || null) : (GROUPS.includes(a.cohort) ? a.cohort : null), started_at: at, status: 'running', versions
      });
      return { build_code: code, game_id: game.game_id, revision_no: revisionNo, harness: text(ctx.harness || a.harness, 80), message: 'Recorded. Report each stage with log_stage and each error with report_problem.' };
    },

    async log_stage(a, ctx = {}) {
      const b = await ensureBuild(a.build_code);
      const name = need(a.stage, 'stage', 80);
      const status = String(a.status || 'start').toLowerCase();
      if (!['start', 'done', 'failed'].includes(status)) throw new ToolError('status must be start, done or failed');
      const bench = isBench(ctx, b), same = (await store.list('stages', { build_code: b.build_code })).filter((s) => s.name === name);
      const sid = bench ? 'ST-' + shortHash(b.build_code, name).slice(0, 24) : newId();
      if (bench && same.some((s) => s.status !== 'open')) return { stage: name, status: same.find((s) => s.status !== 'open').status, note: 'already recorded' };
      if (b.status === 'finished') throw new ToolError('this build is already finished');
      const t = bench ? timeOf(a.at) : stamp();
      const open = same.filter((s) => s.status === 'open').sort((x, y) => new Date(y.started_at) - new Date(x.started_at))[0];
      if (status === 'start') {
        if (open && bench && text(a.note, 1000)) await store.update('stages', open.id, { note: text(a.note, 1000) }); // how far it is
        if (open) return { stage: name, status: 'open', note: 'already open' };
        await insertOnce('stages', sid, { id: sid, build_code: b.build_code, name, status: 'open', started_at: t, note: text(a.note, 1000), kind: stageKind(a.kind) });
        return { stage: name, status: 'open' };
      }
      if (open) {
        await store.update('stages', open.id, { status, ended_at: t, note: text(a.note, 1000) || open.note });
        return { stage: name, status, minutes: minutes(open.started_at, t) };
      }
      /* Ended without a start: it ran from the end of the stage before it (or the start of the build), so its time still
         counts. Bellreach logged "audio done" and "polish done" with no start, which showed as 0 minutes each. */
      const ends = (await store.list('stages', { build_code: b.build_code })).map((s) => s.ended_at || s.started_at).filter(Boolean).map((x) => new Date(x).getTime());
      const from = iso(Math.max(new Date(b.started_at).getTime(), ...ends));
      await insertOnce('stages', sid, { id: sid, build_code: b.build_code, name, status, started_at: from, ended_at: t, note: text(a.note, 1000) || 'No start was logged: timed from the end of the stage before.', kind: stageKind(a.kind) });
      return { stage: name, status, minutes: minutes(from, t), note: 'No start was logged for this stage: call log_stage with start when a stage begins.' };
    },

    async log_human_input(a) {
      const b = await ensureBuild(a.build_code);
      const kind = String(a.kind || '').toLowerCase();
      if (!['start', 'new_instruction', 'correction', 'answer', 'approval', 'first_working'].includes(kind)) throw new ToolError('kind must be start, new_instruction, correction, answer, approval or first_working');
      await store.insert('human_inputs', { id: newId(), build_code: b.build_code, kind, summary: text(a.summary, 200), at: stamp() });
      return { recorded: true };
    },

    async report_problem(a, ctx = {}) {
      const b = await ensureBuild(a.build_code);
      /* Time finding it and time fixing it make up the whole when no whole was given. */
      const half = [num(a.minutes_finding), num(a.minutes_fixing)], cost = num(a.minutes) ?? (half.some((x) => x !== null) ? num((half[0] || 0) + (half[1] || 0)) : null);
      const answered = (r) => (r.ignored.length ? { ignored: r.ignored, note: 'Recorded, without the answers that are not on the list.' } : {});
      if (isBench(ctx, b)) {
        /* Add only: the same problem sent again changes nothing. 'metrics' is where a run's tokens are kept, so nothing else may go there. */
        const x = scrubAll({ stage: text(a.stage, 80), error: need(a.error, 'error', 4000), cause: text(a.cause, 2000), fix: text(a.fix, 2000) });
        if (/^metrics$/i.test(x.stage || '')) throw new ToolError('stage can\'t be metrics');
        const pid = 'P-' + shortHash(b.build_code, 'problem', text(a.event_id, 200) || JSON.stringify([x.stage, x.error])).slice(0, 24);
        if (await store.get('problems', pid)) return { recorded: true, note: 'already recorded' };
        if ((await store.list('problems', { build_code: b.build_code }, { limit: 5000 })).length >= MOST_ADDED) throw new ToolError(`This run already has ${MOST_ADDED} problems. No more can be added.`);
        await insertOnce('problems', pid, { id: pid, build_code: b.build_code, ...x, minutes_lost: cost, created_at: timeOf(a.at) });
        return { recorded: true, ...answered(await keepBuilderAnswers(store, pid, a, stamp())) };
      }
      const id = newId(), t0 = stamp();
      await store.insert('problems', {
        id, build_code: b.build_code, stage: text(a.stage, 80), error: need(a.error, 'error', 4000),
        cause: text(a.cause, 2000), fix: text(a.fix, 2000), minutes_lost: cost, created_at: t0
      });
      const kept = answered(await keepBuilderAnswers(store, id, a, t0));
      /* A problem can point at the upgrade that would have prevented it: an existing one, or a new suggestion. */
      if (text(a.upgrade_id, 40) || text(a.suggested_upgrade, 200)) {
        const r = await upgrades.add({ upgrade_id: a.upgrade_id, title: a.suggested_upgrade, area: a.upgrade_area || 'other', problem: a.error, solution: a.suggested_solution, note: `Problem in ${text(a.stage, 80) || 'the build'}: ${text(a.error, 300)}` }, { by: 'agent', build: b, problemId: id });
        if (r.error) return { recorded: true, ...kept, upgrade_error: r.error };
        return { recorded: true, ...kept, upgrade_id: r.upgrade_id, upgrade_merged: r.merged };
      }
      return { recorded: true, ...kept };
    },

    /** Propose an upgrade to the pipeline (or back an existing one with this build as evidence). */
    async suggest_upgrade(a) {
      const b = await ensureBuild(a.build_code);
      return libOut(await upgrades.add(a, { by: 'agent', build: b }));
    },

    /** The upgrades log, short form: read it at the start of a build for what is accepted or done. */
    async list_upgrades(a) {
      const status = text(a.status, 20) ? String(a.status).toLowerCase() : null;
      const area = text(a.area, 40) ? String(a.area).toLowerCase() : null;
      return upgrades.list({ status, area, brief: true });
    },

    /** How the finished run rates: quality-gate lines ticked, benchmark scores, an overall mark. */
    async record_review(a, ctx = {}) {
      const b = await ensureBuild(a.build_code);
      if (a.sheet) {
        /* Marks for a test game, from its one list. Anybody can make an open reporting key, so those can't score. Always a machine's: only the signed-in page marks as the owner. */
        if (ctx.identity && !isBench(ctx, b)) throw new ToolError('This key can\'t score a test game.');
        const bench = isBench(ctx, b), id = bench ? 'RV-' + shortHash(b.build_code, 'sheet', need(a.event_id, 'event_id', 200)).slice(0, 24) : null;
        if (id && await store.get('reviews', id)) return { recorded: true, note: 'already recorded' };
        try { return await testGames.addMarks(b, a.sheet, { by: 'machine', reviewer: scrub(text(a.reviewer, 80) || '') || 'Machine', id, at: bench ? timeOf(a.at) : stamp() }); } catch (e) { throw new ToolError(e.message); }
      }
      if (!isBench(ctx, b)) return libOut(await upgrades.review(a, b));
      const id = 'RV-' + shortHash(b.build_code, need(a.event_id, 'event_id', 200)).slice(0, 24);
      if (await store.get('reviews', id)) return { recorded: true, note: 'already recorded' };
      const out = libOut(await upgrades.review(a, b, { id, at: timeOf(a.at) }));
      /* Kept as earlier-runs.mjs keeps them: a check that does not apply is never in the total and never against the run. */
      const n = (v) => Math.max(0, Math.min(1000, Math.round(Number(v) || 0))), passed = n(a.gate_passed), total = n(a.gate_total), unclear = n(a.gate_skipped);
      await store.update('builds', b.build_code, { versions: { ...b.versions, checks: { passed, failed: Math.max(0, total - passed - unclear), unclear, not_applicable: n(a.gate_not_applicable), total } } });
      return out;
    },

    /* ----- only for a ForgeBench key, and only on runs it started ----- */
    /** One change the owner asked for after the game was built. The words never change once logged; the type and how it went may. */
    async log_change(a) {
      const b = await firstBuild(a.build_code), no = need(a.request_no, 'request_no', 12), id = 'CR-' + shortHash(b.build_code, no).slice(0, 24), have = await store.get('change_requests', id);
      const type = String(a.type || (have && have.type) || '').toLowerCase(), status = String(a.status || (have && have.status) || 'open').toLowerCase();
      if (!CHANGE_TYPES.includes(type)) throw new ToolError(`type must be ${CHANGE_TYPES.join(', ')}`);
      if (!CHANGE_STATES.includes(status)) throw new ToolError(`status must be ${CHANGE_STATES.join(', ')}`);
      const words = have ? null : need(a.words, 'words', 6000), asked = have ? null : timeOf(a.asked_at), at = a.status_at ? timeOf(a.status_at) : asked || stamp();
      if (!have) await insertOnce('change_requests', id, { id, build_code: b.build_code, request_no: no, words, type, round: Math.max(1, Math.min(999, Math.round(Number(a.round) || 1))), asked_at: asked, status, status_at: at, status_note: text(a.note, 4000), created_at: stamp() });
      /* An answer that arrives late must not undo a newer one. */
      else if (new Date(at) >= new Date(have.status_at)) await store.update('change_requests', id, { type, status, status_at: at, status_note: a.note === undefined ? have.status_note : text(a.note, 4000) });
      return { recorded: true, request_no: no };
    },

    /** File a finished build under the game it copies ("Doom clone") and keep its own title. `undo` puts it back where it was. */
    async label_run(a) {
      const b = await firstBuild(a.build_code), was = b.versions.labelled || null;
      const line = (await store.list('builds', { game_id: b.game_id }, { limit: 5000 })).filter((x) => x.build_code === b.build_code || (x.versions && x.versions.change_of === b.build_code)).map((x) => x.build_code);
      if (a.undo === true) {
        if (!was) return { labelled: false, message: 'There was no label to undo.' };
        if (was.from !== b.game_id) await merger.move(b.game_id, was.from, line);
        /* Neither name now stands for the other: the label can be given again later. */
        for (const g of [was.from, b.game_id]) await store.update('games', g, { merged_into: null });
        const { labelled, title, ...rest } = b.versions; await store.update('builds', b.build_code, { versions: { ...rest, ...(was.title ? { title: was.title } : {}) } });
        return { labelled: false, game_id: was.from };
      }
      const copies = need(a.copies, 'copies', 200), from = await store.get('games', b.game_id), hit = await merger.findMatch(copies, null, { bench: true });
      const into = hit ? hit.game_id : (await saveGame({ game_id: 'G-' + shortHash('bench-copy', copies.toLowerCase()).slice(0, 10).toUpperCase(), name: copies, engine: b.engine, description: `Our own builds of a ${copies}. The names, art, levels and music are original.` })).game_id;
      if (into !== b.game_id) await merger.move(b.game_id, into, line);
      await store.update('builds', b.build_code, { versions: { ...b.versions, title: text(a.title, 80) || b.versions.title || (from && from.name), labelled: was || { from: b.game_id, title: b.versions.title || null, at: stamp() } } });
      return { labelled: true, game_id: into };
    },

    /** The owner says the game is finished (or, with finished false, that it isn't after all). */
    async mark_finished(a) {
      const b = await firstBuild(a.build_code), { finished_at, ...rest } = b.versions;
      await store.update('builds', b.build_code, { versions: a.finished === false ? rest : { ...rest, finished_at: finished_at || timeOf(a.at) } });
      return { finished: a.finished !== false };
    },

    /** A link to a video of this build, in Google Drive: { build_code, url, title, recorded_at }. The same link again changes nothing. */
    async add_recording(a) { const b = await ensureBuild(a.build_code); try { return await recordings.add(b, a, 'ForgeBench'); } catch (e) { throw new ToolError(e.message); } },
    /** Take a wrong link off: { build_code, url }. The video stays where it is. */
    async remove_recording(a) { const b = await ensureBuild(a.build_code); try { return await recordings.remove(b, a); } catch (e) { throw new ToolError(e.message); } },

    async request_asset(a) {
      const b = await ensureBuild(a.build_code);
      const kind = need(a.kind, 'kind', 40).toLowerCase();
      const tags = list(a.tags);
      const description = need(a.description, 'description', 1000);
      const key = `${kind}|${tags.join(',')}`;
      let asset = (await store.list('assets', { key })).find((x) => !x.merged_into);
      let merged = false;
      if (asset) {
        merged = true;
        asset = await store.update('assets', asset.asset_id, { request_count: Number(asset.request_count || 1) + 1 });
      } else {
        asset = await store.insert('assets', { asset_id: newCode('A'), kind, key, title: text(a.title, 120) || description.slice(0, 80), description, tags, status: 'requested', storage_uri: null, merged_into: null, request_count: 1, created_by_build: b.build_code, created_at: stamp() });
      }
      await store.insert('asset_requests', { id: newId(), build_code: b.build_code, asset_id: asset.asset_id, raw_text: description, tags, created_at: stamp() });
      return { asset_id: asset.asset_id, status: asset.status, merged, url: asset.storage_uri || null };
    },

    /**
     * The shared asset library first (paths a build can place, ranked; entries not yet checked on the build's engine version
     * are marked stale), then approved assets from earlier requests. One list, best first, at most 20.
     */
    async find_asset(a) {
      const build = text(a.build_code, 40) ? await store.get('builds', text(a.build_code, 40)) : null;
      const engine = (build && build.engine) || (text(a.engine, 20) ? String(a.engine).toLowerCase() : 'uefn');
      const lib = (await library.find(a, { engine, engineVersion: (build && build.engine_version) || text(a.engine_version, 40) })).map((x) => ({ from: 'library', ...x }));
      const want = list(a.tags);
      const kind = text(a.kind, 40) ? String(a.kind).toLowerCase() : null;
      const q = text(a.query, 200) ? String(a.query).toLowerCase() : null;
      const all = (await store.list('assets', {}, { limit: 5000 })).filter((x) => x.status === 'approved' && !x.merged_into);
      const out = all
        .filter((x) => (!kind || x.kind === kind))
        .map((x) => ({ x, hits: want.filter((t) => (x.tags || []).includes(t)).length + (q && `${x.title} ${x.description}`.toLowerCase().includes(q) ? 1 : 0) }))
        .filter((r) => (want.length || q ? r.hits > 0 : true))
        .sort((p, r) => r.hits - p.hits)
        .slice(0, 20);
      /* Requested assets carry no zone, genre, theme, size or source: a search on those is a library search only. */
      const requested = a.zone || a.genre || a.theme || a.size || a.source ? [] : out.map(({ x }) => ({ from: 'requests', asset_id: x.asset_id, kind: x.kind, title: x.title, tags: x.tags, url: x.storage_uri }));
      return [...lib, ...requested].slice(0, 20);
    },

    /** A build adds an asset it found in the editor (or made) to the shared library. Known paths are merged. */
    async add_library_asset(a, ctx = {}) {
      const b = await ensureBuild(a.build_code);
      if (isBench(ctx, b)) {
        if ((await store.list('library_events', { build_code: b.build_code }, { limit: 5000 })).length >= MOST_ADDED) throw new ToolError(`This run already has ${MOST_ADDED} library entries. No more can be added.`);
        return libOut(await library.addOnly(scrubAll({ ...a, thumbnail_uri: undefined }), b));
      }
      return libOut(await library.add(a, b));
    },

    /** A build reports on a library asset: used, works, missing, broken, wrong-info, too-heavy or looks. */
    async report_library_asset(a) {
      const b = await ensureBuild(a.build_code);
      return libOut(await library.report(a, b));
    },

    async finish_run(a, ctx = {}) {
      const b = await ensureBuild(a.build_code);
      const outcome = String(a.outcome || '').toLowerCase();
      if (!RUN_OUTCOMES.includes(outcome)) throw new ToolError('outcome must be shipped, partial, abandoned or stopped');
      const bench = isBench(ctx, b), t = b.status === 'finished' ? iso(b.ended_at || now()) : bench ? timeOf(a.at) : stamp();
      if (b.status !== 'finished') {
        /* The first report of a run can be a little out: the finished run's own start is right. */
        const was = new Date(b.started_at).getTime(), start = bench && a.started_at ? new Date(timeOf(a.started_at)).getTime() : was;
        if (Math.abs(start - was) > 6 * 3600000) throw new ToolError('started_at is more than 6 hours from the start already recorded');
        if (new Date(t).getTime() < start) throw new ToolError('the run ends before it starts');
        for (const s of await store.list('stages', { build_code: b.build_code })) if (s.status === 'open') await store.update('stages', s.id, { status: 'unclosed', ended_at: t });
        if (start !== was) for (const s of await store.list('stages', { build_code: b.build_code })) if (new Date(s.started_at).getTime() === was) await store.update('stages', s.id, { started_at: iso(start) });
        await store.update('builds', b.build_code, { ...(start !== was ? { started_at: iso(start) } : {}), status: 'finished', outcome, summary: text(a.summary, 4000), ended_at: t,
          ...(bench && (num(a.asset_usd) || num(a.asleep_minutes)) ? { versions: { ...b.versions, ...(num(a.asset_usd) ? { asset_usd: num(a.asset_usd) } : {}), ...(num(a.asleep_minutes) ? { asleep_minutes: num(a.asleep_minutes) } : {}) } } : {}) });
      }
      /* What it used, and where its time went. Said once: a later report can fill in what was missing, never change what is there. */
      const facts = cleanFacts(a.facts), time = cleanTime(a.time);
      if (facts) { const b1 = await store.get('builds', b.build_code), v1 = b1.versions || {}, all = { ...facts, ...(v1.facts || {}) }; if (JSON.stringify(all) !== JSON.stringify(v1.facts)) await store.update('builds', b.build_code, { versions: { ...v1, facts: all } }); }
      if (time) {
        const tid = 'T-' + shortHash(b.build_code, 'time').slice(0, 24);
        if (!await store.get('problems', tid)) await insertOnce('problems', tid, { id: tid, build_code: b.build_code, stage: 'metrics', error: 'Time by activity, as the run reported it', cause: JSON.stringify({ source: 'run', time }), fix: null, minutes_lost: null, created_at: t });
      }
      const tk = { input: Number(a.tokens_in) || 0, output: Number(a.tokens_out) || 0, cache_read: Number(a.tokens_cache_read) || 0, cache_write: Number(a.tokens_cache_write) || 0 };
      /* The harness's own cost figure (Claude's final report has one) beats an estimate from tokens. */
      const cost = Number(a.cost_usd) > 0 && Number(a.cost_usd) <= 10000 ? Math.round(Number(a.cost_usd) * 10000) / 10000 : null;
      const already = (await store.list('problems', { build_code: b.build_code })).some((p) => p.stage === 'metrics' && /"source":"agent"/.test(p.cause || ''));
      if (!already && (cost || tk.input || tk.output || tk.cache_read || tk.cache_write)) {
        for (const k of Object.keys(tk)) tk[k] = Math.max(0, Math.min(Math.round(tk[k]), 1e12));
        const mid = bench ? 'M-' + shortHash(b.build_code, 'metrics').slice(0, 24) : newId();
        await insertOnce('problems', mid, { id: mid, build_code: b.build_code, stage: 'metrics', error: 'Token totals reported by the agent', cause: JSON.stringify({ source: 'agent', tokens: tk, ...(cost ? { cost_usd: cost } : {}) }), fix: null, minutes_lost: null, created_at: bench ? t : stamp() });
      }
      const base = String(ctx.baseUrl || '').replace(/\/+$/, '');
      return { feedback_url: `${base}/feedback.html?code=${b.build_code}`, message: 'Give this link to the person you built it for. It takes one minute.' };
    }
  };

  /**
   * What a running ForgeBench build has used so far, in all: the same names finish_run uses. One record for each run, in the metrics records where a
   * run's final figures go. Each number only ever goes up, so a repeated or late report changes nothing; the final cost replaces it.
   */
  const turns = new Map();
  async function costSoFar(b, a) {
    const whole = (v) => (Number(v) > 0 && Number(v) <= 1e12 ? Math.round(Number(v)) : 0), cost = Number(a.cost_usd) > 0 && Number(a.cost_usd) <= 10000 ? Math.round(Number(a.cost_usd) * 10000) / 10000 : 0;
    const tokens = { input: whole(a.tokens_in), output: whole(a.tokens_out), cache_read: whole(a.tokens_cache_read), cache_write: whole(a.tokens_cache_write) };
    if (!cost && !Object.values(tokens).some(Boolean)) return null;
    const id = 'S-' + shortHash(b.build_code, 'so-far').slice(0, 24), at = timeOf(a.at);
    /* One at a time for each run, so two reports at once can't undo each other. */
    const turn = (turns.get(id) || Promise.resolve()).catch(() => {}).then(async () => {
      const keep = (was) => { const m = was ? JSON.parse(was.cause) : { tokens: {} }; return JSON.stringify({ source: 'so_far', cost_usd: Math.max(cost, m.cost_usd || 0), tokens: Object.fromEntries(Object.entries(tokens).map(([k, v]) => [k, Math.max(v, m.tokens[k] || 0)])), at: m.at && m.at > at ? m.at : at }); };
      if (!await store.get('problems', id)) await insertOnce('problems', id, { id, build_code: b.build_code, stage: 'metrics', error: 'Cost so far, as the run reported it', cause: keep(null), fix: null, minutes_lost: null, created_at: at });
      const row = await store.get('problems', id), next = keep(row); if (next !== row.cause) await store.update('problems', id, { cause: next });
      const m = JSON.parse(next); return { cost_usd: m.cost_usd || null, tokens: m.tokens };
    });
    turns.set(id, turn); try { return await turn; } finally { if (turns.get(id) === turn) turns.delete(id); }
  }
  const logStage = tools.log_stage;
  tools.log_stage = async (a, ctx = {}) => {
    const said = await logStage(a, ctx), b = isBench(ctx) ? await ensureBuild(a.build_code) : null, so_far = b && b.status !== 'finished' ? await costSoFar(b, a) : null;
    return so_far ? { ...said, so_far } : said;
  };

  /* A ForgeBench key only reports the runs ForgeBench started: nobody else's run, and none of the tools that read or do more. */
  for (const [name, fn] of Object.entries(tools)) tools[name] = async (a, ctx = {}) => {
    if (isBench(ctx)) {
      if (!BENCH_TOOLS.includes(name)) throw new ToolError(`A ForgeBench key can't use ${name}.`);
      if (name !== 'start_run' && !isBench(ctx, await ensureBuild(a.build_code))) throw new ToolError('That run was not started with a ForgeBench key, so this key can\'t change it.');
    }
    else if (['log_change', 'label_run', 'mark_finished', 'add_recording', 'remove_recording'].includes(name)) throw new ToolError(`Only a ForgeBench key can use ${name}.`);
    return fn(a, ctx);
  };

  /* ---------------------------------- pages ---------------------------------- */

  /** What the feedback page may show: only what the person needs to recognise the build. */
  async function feedbackInfo(code) {
    const b = await store.get('builds', String(code || ''));
    if (!b) return null;
    const g = await store.get('games', b.game_id);
    const fb = await store.get('feedback', b.build_code);
    return { build_code: b.build_code, game: (g && g.name) || b.game_id, engine: b.engine, model: b.model, outcome: b.outcome, done: Boolean(fb) };
  }

  async function saveFeedback(code, body) {
    const b = await store.get('builds', String(code || ''));
    if (!b) throw new ToolError('unknown build code');
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new ToolError('rating must be 1 to 5');
    const row = { rating, went_wrong: text(body.went_wrong, 4000), would_change: text(body.would_change, 4000), keep_going: body.keep_going === true || body.keep_going === 'yes' ? true : body.keep_going === false || body.keep_going === 'no' ? false : null };
    if (await store.get('feedback', b.build_code)) await store.update('feedback', b.build_code, row);
    else await store.insert('feedback', { build_code: b.build_code, ...row, created_at: stamp() });
    return { saved: true };
  }

  /** The plain builds list: one row per build with stage times, problem count and rating. */
  async function listBuilds({ limit = 200 } = {}) {
    const builds = await store.list('builds', {}, { orderBy: 'started_at', desc: true, limit });
    const stopped = new Set((await store.list('dash_settings', { value: 'stopped' }, { limit: 5000 })).map((x) => x.key)); // the owner's word, kept apart from the run (dashboard.mjs)
    const upgradeOf = new Map();
    for (const u of await store.list('upgrades', {}, { limit: 5000 })) for (const pid of u.problem_ids || []) upgradeOf.set(pid, [...(upgradeOf.get(pid) || []), u.upgrade_id]);
    const out = [];
    for (const b of builds) {
      const g = await store.get('games', b.game_id);
      const stages = (await store.list('stages', { build_code: b.build_code })).sort((x, y) => new Date(x.started_at) - new Date(y.started_at));
      const problems = await store.list('problems', { build_code: b.build_code }, { orderBy: 'created_at' });
      const fb = await store.get('feedback', b.build_code);
      const reviews = (await store.list('reviews', { build_code: b.build_code }, { orderBy: 'created_at' })).filter((r) => ![SHEET, OWNER_REVIEW].includes(r.kind)).map((r) => ({ kind: r.kind, reviewer: r.reviewer, gate_passed: r.gate_passed, gate_total: r.gate_total, gate_skipped: r.gate_skipped, scores: r.scores || {}, overall: r.overall === null ? null : Number(r.overall), note: r.note, created_at: iso(r.created_at) }));
      const libEvents = await store.list('library_events', { build_code: b.build_code }, { limit: 5000 });
      out.push({
        build_code: b.build_code, game_id: b.game_id, game: (g && g.name) || null, revision_no: b.revision_no, revision_of: b.revision_of, change_reason: b.change_reason,
        harness: b.harness, model: b.model, engine: b.engine, engine_version: b.engine_version, system: systemOf(b).label, started_at: iso(b.started_at), ended_at: b.ended_at ? iso(b.ended_at) : null,
        minutes: minutes(b.started_at, b.ended_at), status: b.status, outcome: stopped.has('outcome:' + b.build_code) ? 'stopped' : b.outcome, versions: b.versions,
        stages: stages.map((s) => ({ name: s.name, status: s.status, minutes: minutes(s.started_at, s.ended_at) })),
        problems: problems.map((p) => ({ id: p.id, stage: p.stage, error: p.error, cause: p.cause, fix: p.fix, minutes_lost: p.minutes_lost === null ? null : Number(p.minutes_lost), upgrades: upgradeOf.get(p.id) || [] })),
        rating: fb ? fb.rating : null, keep_going: fb ? fb.keep_going : null, went_wrong: fb ? fb.went_wrong : null,
        reviews, library_assets: new Set(libEvents.filter((e) => ['added', 'imported', 'used', 'works'].includes(e.event)).map((e) => e.lib_id)).size
      });
    }
    return out;
  }

  /**
   * One row in the append-only report log for every tool call (dashboard's activity bar and a run's report list). Never throws: a
   * logging problem must not break a report. `detail` is a few words, never file contents.
   */
  async function logReport({ tool, args = {}, result = null, ok = true, ms = null, harness = null, error = null, at = null, identity = null }) {
    try {
      const code = text(args.build_code, 40) || (result && result.build_code) || null;
      const b = code ? await store.get('builds', code) : null;
      if (args.at && isBench({ identity }, b)) { try { at = timeOf(args.at); } catch { /* the time it arrived will do */ } }
      const bits = [];
      if (tool === 'log_stage') bits.push(`${text(args.stage, 60) || ''} ${text(args.status, 10) || 'start'}`.trim());
      else if (tool === 'report_problem') bits.push(String(text(args.error, 100) || '').replace(/\s+/g, ' '));
      else if (tool === 'start_run') bits.push(text(args.game_name, 80) || '');
      else if (tool === 'finish_run') bits.push(text(args.outcome, 20) || '');
      else if (tool === 'request_asset' || tool === 'add_library_asset') bits.push(text(args.title || args.path, 100) || '');
      if (error) bits.push(`(${String(error).slice(0, 80)})`);
      await store.insert('reports', { id: newId(), at: at || stamp(), build_code: b ? b.build_code : null, game_id: b ? b.game_id : (result && result.game_id) || null, reporter: (b && b.reporter) || text(identity && identity.name, 60) || text(args.reporter, 60), tool: String(tool).slice(0, 60), harness: text(harness, 80), ok: Boolean(ok), ms: Number.isFinite(ms) ? Math.round(ms) : null, detail: text(scrub(bits.filter(Boolean).join(' ')), 200) });
    } catch { /* logging must never break a report */ }
  }

  async function logChange({ component, version, summary }) {
    await store.insert('change_log', { id: newId(), component: need(component, 'component', 80), version: need(version, 'version', 40), summary: text(summary, 2000), created_at: stamp() });
    return { recorded: true };
  }

  return { merger, tools, library, upgrades, testGames, recordings, ownerReviews, saveGame, feedbackInfo, saveFeedback, listBuilds, logChange, logReport };
}
