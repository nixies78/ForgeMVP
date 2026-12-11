/**
 * service.mjs - what the six reporting tools, the feedback page and the builds list do, on any store (memory-store.mjs or
 * pg-store.mjs). No HTTP and no MCP in here. The server stamps every time itself (`now`), so an agent never has to get one right.
 */
import crypto from 'node:crypto';

export const TOOLS_VERSION = '1.0.0';
export const KIT_VERSION = '1.0.0';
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
const ENGINES = ['uefn', 'unreal', 'unity', 'godot', 'other'];

export function createService(store, { now = () => new Date() } = {}) {
  const stamp = () => iso(now());

  async function ensureBuild(code) {
    const b = await store.get('builds', need(code, 'build_code', 40));
    if (!b) throw new ToolError(`unknown build_code ${code}`);
    return b;
  }

  /** Register or update a game (Forge sends its design document here). */
  async function saveGame({ game_id, name, engine, gdd, answers }) {
    const id = text(game_id, 40) || newCode('G');
    const row = { name: text(name, 200), engine: text(engine, 40), gdd: gdd && typeof gdd === 'object' ? gdd : null, answers: answers && typeof answers === 'object' ? answers : null };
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
      const game = await saveGame({ game_id: a.game_id, name: a.game_name, engine });
      let revisionNo = 0;
      let parent = null;
      if (a.revision_of) {
        parent = await ensureBuild(a.revision_of);
        revisionNo = Number(parent.revision_no || 0) + 1;
      } else {
        const earlier = await store.list('builds', { game_id: game.game_id });
        if (earlier.length) { parent = earlier.sort((x, y) => new Date(x.started_at) - new Date(y.started_at)).pop(); revisionNo = Number(parent.revision_no || 0) + 1; }
      }
      const versions = { ...(a.versions && typeof a.versions === 'object' ? Object.fromEntries(Object.entries(a.versions).slice(0, 12).map(([k, v]) => [String(k).slice(0, 40), String(v).slice(0, 80)])) : {}), tools: TOOLS_VERSION };
      const code = newCode('FB');
      await store.insert('builds', {
        build_code: code, game_id: game.game_id, revision_of: parent ? parent.build_code : null, revision_no: revisionNo,
        change_reason: text(a.change_reason, 1000), harness: text(ctx.harness || a.harness, 80), agent: text(a.agent, 80), model: text(a.model, 120),
        engine, engine_version: text(a.engine_version, 40), started_at: stamp(), status: 'running', versions
      });
      return { build_code: code, game_id: game.game_id, revision_no: revisionNo, harness: text(ctx.harness || a.harness, 80), message: 'Recorded. Report each stage with log_stage and each error with report_problem.' };
    },

    async log_stage(a) {
      const b = await ensureBuild(a.build_code);
      if (b.status === 'finished') throw new ToolError('this build is already finished');
      const name = need(a.stage, 'stage', 80);
      const status = String(a.status || 'start').toLowerCase();
      if (!['start', 'done', 'failed'].includes(status)) throw new ToolError('status must be start, done or failed');
      const open = (await store.list('stages', { build_code: b.build_code })).filter((s) => s.name === name && s.status === 'open').sort((x, y) => new Date(y.started_at) - new Date(x.started_at))[0];
      if (status === 'start') {
        if (open) return { stage: name, status: 'open', note: 'already open' };
        await store.insert('stages', { id: newId(), build_code: b.build_code, name, status: 'open', started_at: stamp(), note: text(a.note, 1000) });
        return { stage: name, status: 'open' };
      }
      const t = stamp();
      if (open) {
        await store.update('stages', open.id, { status, ended_at: t, note: text(a.note, 1000) || open.note });
        return { stage: name, status, minutes: minutes(open.started_at, t) };
      }
      await store.insert('stages', { id: newId(), build_code: b.build_code, name, status, started_at: t, ended_at: t, note: text(a.note, 1000) });
      return { stage: name, status, minutes: 0 };
    },

    async report_problem(a) {
      const b = await ensureBuild(a.build_code);
      await store.insert('problems', {
        id: newId(), build_code: b.build_code, stage: text(a.stage, 80), error: need(a.error, 'error', 4000),
        cause: text(a.cause, 2000), fix: text(a.fix, 2000), minutes_lost: num(a.minutes), created_at: stamp()
      });
      return { recorded: true };
    },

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

    async find_asset(a) {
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
      return out.map(({ x }) => ({ asset_id: x.asset_id, kind: x.kind, title: x.title, tags: x.tags, url: x.storage_uri }));
    },

    async finish_run(a, ctx = {}) {
      const b = await ensureBuild(a.build_code);
      const outcome = String(a.outcome || '').toLowerCase();
      if (!['shipped', 'partial', 'abandoned'].includes(outcome)) throw new ToolError('outcome must be shipped, partial or abandoned');
      if (b.status !== 'finished') {
        const t = stamp();
        for (const s of await store.list('stages', { build_code: b.build_code })) if (s.status === 'open') await store.update('stages', s.id, { status: 'unclosed', ended_at: t });
        await store.update('builds', b.build_code, { status: 'finished', outcome, summary: text(a.summary, 4000), ended_at: t });
      }
      const base = String(ctx.baseUrl || '').replace(/\/+$/, '');
      return { feedback_url: `${base}/feedback.html?code=${b.build_code}`, message: 'Give this link to the person you built it for. It takes one minute.' };
    }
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
    const out = [];
    for (const b of builds) {
      const g = await store.get('games', b.game_id);
      const stages = (await store.list('stages', { build_code: b.build_code })).sort((x, y) => new Date(x.started_at) - new Date(y.started_at));
      const problems = await store.list('problems', { build_code: b.build_code }, { orderBy: 'created_at' });
      const fb = await store.get('feedback', b.build_code);
      out.push({
        build_code: b.build_code, game_id: b.game_id, game: (g && g.name) || null, revision_no: b.revision_no, revision_of: b.revision_of, change_reason: b.change_reason,
        harness: b.harness, model: b.model, engine: b.engine, engine_version: b.engine_version, started_at: iso(b.started_at), ended_at: b.ended_at ? iso(b.ended_at) : null,
        minutes: minutes(b.started_at, b.ended_at), status: b.status, outcome: b.outcome, versions: b.versions,
        stages: stages.map((s) => ({ name: s.name, status: s.status, minutes: minutes(s.started_at, s.ended_at) })),
        problems: problems.map((p) => ({ stage: p.stage, error: p.error, cause: p.cause, fix: p.fix, minutes_lost: p.minutes_lost === null ? null : Number(p.minutes_lost) })),
        rating: fb ? fb.rating : null, keep_going: fb ? fb.keep_going : null
      });
    }
    return out;
  }

  async function logChange({ component, version, summary }) {
    await store.insert('change_log', { id: newId(), component: need(component, 'component', 80), version: need(version, 'version', 40), summary: text(summary, 2000), created_at: stamp() });
    return { recorded: true };
  }

  return { tools, saveGame, feedbackInfo, saveFeedback, listBuilds, logChange };
}
