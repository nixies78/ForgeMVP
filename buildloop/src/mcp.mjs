/**
 * mcp.mjs - the MCP reporting server's protocol side: JSON-RPC over "streamable HTTP" (POST /mcp, JSON replies).
 * `initialize` remembers the client's own name (clientInfo.name) under a session id, so the harness is read from the client,
 * never typed by the agent. Tools are listed here and run by service.mjs.
 */
import { ACTIVITIES, FACTS, RUN_OUTCOMES } from './run-facts.mjs';
import crypto from 'node:crypto';
import { ToolError, TOOLS_VERSION } from './service.mjs';
import { ZONE_WORDS, GENRE_WORDS, OUTCOMES, SOURCES } from './library.mjs';
import { AREAS, STATUSES, REVIEW_KINDS } from './upgrades.mjs';
import { LISTS, BROKE_IDS, DETAIL_IDS, SLOW_IDS, WHERE_IDS } from './problem-sort.mjs';

const str = (description) => ({ type: 'string', description });
const arr = (description) => ({ type: 'array', items: { type: 'string' }, description });
/** One of a short list, with what each name means. Not required, and an answer that isn't on the list never loses the report. */
const oneOf = (ids, list, first) => ({ type: 'string', enum: ids, description: `${first} ${list.map((x) => `${x.id}: ${x.help || x.title}`).join(' ')}` });
const LIB_DETAILS = {
  kind: str('playset, playset-prop, static-mesh, material, niagara, sound, ...'),
  title: str('One line on what it looks like (the editor search caption is ideal).'),
  theme: str('One theme, for example jungle-temple, pirate, medieval-village, industrial, sky, nature, props, effects.'),
  tags: arr('A few lowercase tags, for example ["stairs","stone","mossy"].'),
  zones: arr(`Where in a level it fits: ${ZONE_WORDS.join(', ')}.`),
  genres: arr(`Kinds of game it suits: ${GENRE_WORDS.join(', ')}.`),
  size: { type: 'string', enum: ['xs', 's', 'm', 'l', 'xl'], description: 'Rough size: xs hand-held, s crate, m doorway to small hut, l house or ship part, xl whole building, ship, cliff.' },
  size_m: { type: 'object', description: 'Measured bounds in metres, {"x":12,"y":8,"z":20}, if you measured them.' },
  memory_kb: { type: 'number', description: 'Memory cost once placed, from the editor memory tools, if you measured it.' },
  notes: str('How to use it well, for example "hide its purple underglow".')
};

const FACTS_IN = { type: 'object', description: 'Optional: what this run used, so runs can be told apart later. A short text for each, for example {"machine":"laptop 1","brief":"version 3a1f","design_document":"Forge, version 2b9c","assets":"none","tools":"editor MCP tools"}. Leave out what you do not know. Never a user name, a path or a key.', properties: Object.fromEntries(Object.keys(FACTS).map((k) => [k, { type: 'string' }])) };
const TIME_IN = { type: 'object', description: 'Optional: minutes by activity, only if they were measured. Never estimate them.', properties: { activity: { type: 'object', properties: Object.fromEntries(ACTIVITIES.map((k) => [k, { type: 'number' }])) }, ...Object.fromEntries(['total', 'ai_writing', 'tools_running', 'start_up', 'final_check'].map((k) => [k, { type: 'number' }])) } };

export const TOOL_DEFS = [
  {
    name: 'start_run',
    description: 'Call once when a build session begins. Returns the build code to use in every other call.',
    inputSchema: {
      type: 'object',
      required: ['engine', 'model'],
      properties: {
        game_id: str('The game ID from the design document (looks like G-XXXXXXXX). Leave out only if there is none: a new one is made.'),
        game_name: str('Name of the game, if there is no game ID yet.'),
        what_building: str('Optional: one or two lines on what the game is and what is being built. Shown on the dashboard.'),
        reporter: str('Optional: the name of the person running this build, for the dashboard.'),
        engine: { type: 'string', enum: ['uefn', 'unreal', 'unity', 'godot', 'other'] },
        engine_version: str('Engine version, for example 44.00. With engine other: what the game is built with, for example "Web: three.js".'),
        agent: str('The AI agent, for example Claude Code.'),
        model: str('The AI model in use.'),
        versions: { type: 'object', description: 'For a test game: test_game, spec_version, made_from (prompt or forge) and place (web, unreal or fortnite), as given to you. If it is made from a Forge document, also say which Forge wrote that document: forge_version (Forge\'s published commit, short: the first 7 characters, for example "1a2b3c4") and forge_date (the day that version was published, as YYYY-MM-DD). Leave them out if you were not given them; never guess. Also versions of the template, engine pack and architecture model given to you, e.g. {"template":"1.2","pack":"uefn-0.3","core":"1.1"}.' },
        revision_of: str('Build code of the earlier build this one carries on from. Optional: the last build of the same game is used.'),
        change_reason: str('For a revision: what is being changed and why.'),
        facts: FACTS_IN
      }
    }
  },
  {
    name: 'log_stage',
    description: 'Report that a stage of the build started, finished or failed (for example setup, blockout, gameplay, ui, polish, publish).',
    inputSchema: { type: 'object', required: ['build_code', 'stage'], properties: { build_code: str('From start_run.'), stage: str('Short stage name.'), status: { type: 'string', enum: ['start', 'done', 'failed'] }, kind: { type: 'string', enum: ['building', 'testing', 'waiting', 'fixing', 'planning', 'publishing', 'other'], description: 'Optional: what kind of work this stage is, so time can be totalled by kind.' }, note: str('Optional note.'),
      cost_usd: { type: 'number', description: 'Only with a ForgeBench key, while the run is going: what it has cost so far in all, in dollars, not since the last report. Only a real figure, never an estimate. finish_run\'s cost replaces it.' }, tokens_in: { type: 'number', description: 'The same: input tokens so far (not cached).' }, tokens_out: { type: 'number', description: 'The same: output tokens so far.' }, tokens_cache_read: { type: 'number', description: 'The same: cached tokens read so far.' }, tokens_cache_write: { type: 'number', description: 'The same: tokens written to the cache so far.' } } }
  },
  {
    name: 'log_human_input',
    description: 'Call every time the person gives you a new message, BEFORE you act on it, so the team can compare how many prompts and corrections a build took. kind: start (the first brief), new_instruction (a new thing to do), correction (they say something is wrong or ask you to redo or fix it), answer (they answer a question you asked), approval (they just say go ahead or it looks good), first_working (they confirm there is a first version that works; call it once). Summary: one short line in your own words about what kind of message it was, for example "asked for a jump pad on the second island". Never paste their message, file contents, names, keys or anything private.',
    inputSchema: { type: 'object', required: ['build_code', 'kind'], properties: { build_code: str('From start_run.'), kind: { type: 'string', enum: ['start', 'new_instruction', 'correction', 'answer', 'approval', 'first_working'] }, summary: str('One short line, no private content.') } }
  },
  {
    name: 'report_problem',
    description: 'Report every error or blocker you hit, with its cause and the fix that worked, even when you fixed it quickly. One problem in each report: three problems are three reports. Say what broke, why it took so long and where the fix belongs, from the short lists; leave one out when you are not sure. A measurement or a note is not a problem. If a change to the pipeline (the pack, templates, kit, tools or process) would have prevented it, add suggested_upgrade (or upgrade_id from list_upgrades): that links the problem to the upgrades log.',
    inputSchema: { type: 'object', required: ['build_code', 'error'], properties: { build_code: str('From start_run.'), stage: str('The stage it happened in.'), error: str('The error or what went wrong.'), cause: str('What caused it.'), fix: str('What fixed it.'), minutes: { type: 'number', description: 'About how many minutes it cost, finding and fixing together.' },
      minutes_finding: { type: 'number', description: 'Of those, about how many went on finding out what was wrong.' }, minutes_fixing: { type: 'number', description: 'Of those, about how many went on putting it right.' },
      what_broke: { type: 'string', enum: BROKE_IDS, description: `What broke, not how it was found. ${LISTS.what_broke.map((g) => `${g.id}: ${g.title}`).join('; ')}.` },
      what_detail: oneOf(DETAIL_IDS, LISTS.what_broke.flatMap((g) => g.details), 'What exactly, inside that group.'),
      why_slow: oneOf(SLOW_IDS, LISTS.why_slow, 'Why it took as long as it did.'),
      fix_where: oneOf(WHERE_IDS, LISTS.fix_where, 'Where a change would stop this in the next build.'),
      suggested_upgrade: str('Optional: one line naming the pipeline upgrade that would have prevented this, e.g. "Analytic jump-reach check before any play test".'), suggested_solution: str('Optional: how that upgrade would work.'),
      upgrade_area: { type: 'string', enum: AREAS, description: 'Area of the suggested upgrade.' }, upgrade_id: str('Optional: an existing upgrade (from list_upgrades) this problem is more evidence for.') } }
  },
  {
    name: 'request_asset',
    description: 'Ask for an asset the game needs (a model, texture, sound, icon). Similar requests are merged. Call find_asset first.',
    inputSchema: { type: 'object', required: ['build_code', 'kind', 'description'], properties: { build_code: str('From start_run.'), kind: str('model, texture, sound, music, icon, ui, animation, other.'), description: str('What is needed and where it is used.'), tags: arr('A few lowercase tags, for example ["door","wood","medieval"].'), title: str('Short title.') } }
  },
  {
    name: 'find_asset',
    description: 'Search the shared asset library (checked asset paths you can place, for example Fortnite library playsets) and approved requested assets. Call it before searching the editor or requesting an asset. Library results have a path to place, a status (verified, unverified, flagged) and checked_on, the engine version it was last seen working on; stale: true means it is not yet checked on your engine version, so after placing it call report_library_asset with works.',
    inputSchema: {
      type: 'object',
      properties: {
        build_code: str('From start_run: lets the library mark entries not yet checked on your engine version.'),
        tags: arr('Tags to match.'), query: str('Words to match in the caption, path and tags.'), kind: str('Optional kind.'),
        theme: str('Optional theme.'), zone: str(`Optional: ${ZONE_WORDS.join(', ')}.`), genre: str(`Optional: ${GENRE_WORDS.join(', ')}.`),
        size: { type: 'string', enum: ['xs', 's', 'm', 'l', 'xl'] }, source: { type: 'string', enum: SOURCES },
        include: { type: 'string', enum: ['working', 'verified', 'all'], description: 'working (default) hides broken and retired entries; verified shows only verified ones.' }
      }
    }
  },
  {
    name: 'add_library_asset',
    description: 'Add an asset you found in the editor (or made) to the shared asset library, so later builds can use it without searching. Call it for every library asset you place that find_asset did not return. Set placed: true once it has loaded and placed in your level. An asset already in the library is merged, not duplicated.',
    inputSchema: {
      type: 'object',
      required: ['build_code', 'path', 'kind'],
      properties: {
        build_code: str('From start_run.'),
        path: str('The full content path the editor places it from, for example /CR_Legacy/Playsets/PID_CP_Pirates_XL_Ship_a.'),
        ...LIB_DETAILS,
        source: { type: 'string', enum: SOURCES, description: 'Where it comes from (default fortnite-library). Never add paid assets.' },
        licence: str('For Fab or team assets: the licence or listing link.'),
        placed: { type: 'boolean', description: 'true when it loaded and placed in your level.' },
        engine_version: str('Optional: taken from start_run when left out.')
      }
    }
  },
  {
    name: 'report_library_asset',
    description: 'Tell the shared asset library how an asset went: used (placed it in the game), works (checked it still loads), missing (the path no longer exists), broken (loads wrong), wrong-info (the library\'s tags, size or caption are wrong; send the right ones in details), too-heavy (memory cost too high), looks (score 1-5 for how it looked in the finished game). This is what keeps the library right across engine versions.',
    inputSchema: {
      type: 'object',
      required: ['build_code', 'path', 'outcome'],
      properties: {
        build_code: str('From start_run.'), path: str('The asset path, as find_asset gave it.'), outcome: { type: 'string', enum: OUTCOMES },
        score: { type: 'number', description: 'For looks: 1 to 5.' }, note: str('What happened, in a sentence.'),
        details: { type: 'object', description: 'Corrections or measurements to merge in: tags, zones, genres, size, size_m, memory_kb, theme, title, notes.', properties: LIB_DETAILS },
        engine_version: str('Optional: taken from start_run when left out.')
      }
    }
  },
  {
    name: 'list_upgrades',
    description: 'Read the upgrades log: pipeline problems and their agreed fixes. Call it once at the start of a build: accepted and done upgrades are lessons to follow, and you can back an existing upgrade instead of proposing a duplicate.',
    inputSchema: { type: 'object', properties: { status: { type: 'string', enum: STATUSES }, area: { type: 'string', enum: AREAS } } }
  },
  {
    name: 'suggest_upgrade',
    description: 'Propose an upgrade to the build pipeline (pack, templates, kit, tools, process) when something cost time or quality and a change would stop it happening again; or back an existing one (upgrade_id) with this build as evidence. A same-title proposal is merged. Propose as you go, not only at the end.',
    inputSchema: {
      type: 'object',
      required: ['build_code'],
      properties: {
        build_code: str('From start_run.'), upgrade_id: str('An existing upgrade to back (from list_upgrades). Leave out to propose a new one.'),
        title: str('One line: the upgrade itself, e.g. "Pre-measured jump modules for sky-climb layouts".'),
        area: { type: 'string', enum: AREAS }, problem: str('What went wrong in this build, with numbers (minutes, attempts) where you have them.'),
        solution: str('What to build or change, concretely.'), expected_gain: str('What it would save or improve, e.g. "testing 90 min -> 10 min".'),
        effort: { type: 'string', enum: ['s', 'm', 'l'] }, note: str('Optional note for the log.')
      }
    }
  },
  {
    name: 'record_review',
    description: 'Record how the run rates, so runs can be compared side by side: the quality-gate lines ticked out of the total (and how many were skipped), benchmark scores from the judge-against review (0 to 10 each), and an overall mark. Call it after the self-review; a fresh-session or person review is recorded the same way with its kind.',
    inputSchema: {
      type: 'object',
      required: ['build_code'],
      properties: {
        build_code: str('From start_run.'), kind: { type: 'string', enum: REVIEW_KINDS, description: 'self (you, default), fresh (a new session or another model), person, gate (quality-gate count only).' },
        reviewer: str('Model or person who reviewed.'), gate_passed: { type: 'number', description: 'Quality-gate lines ticked with proof.' }, gate_total: { type: 'number', description: 'Quality-gate lines in all.' },
        gate_skipped: { type: 'number', description: 'Lines skipped or not reached.' }, scores: { type: 'object', description: 'Benchmark scores 0-10 by name, e.g. {"movement":7,"level":5,"look":6,"ui":7,"audio":4,"fun":5}.' },
        overall: { type: 'number', description: '0 to 10.' }, note: str('Two or three sentences: the biggest gaps.'),
        sheet: { type: 'object', description: 'Only for an automatic check of a test game: marks from its agreed list, {"test_game":"...","spec_version":"1","marks":{"<choice>":1}}. Right 1, close 0.5, wrong 0. Leave out what was not checked. Never used for your own view of your own build.' }
      }
    }
  },
  {
    name: 'finish_run',
    description: 'Call when the session ends, with the outcome. Returns the feedback link: give it to the person you built the game for.',
    inputSchema: { type: 'object', required: ['build_code', 'outcome'], properties: { build_code: str('From start_run.'), outcome: { type: 'string', enum: RUN_OUTCOMES, description: 'shipped: it does what was asked. partial: some of it. abandoned: it did not work out. stopped: somebody stopped it on purpose before it was done, so it is not counted as a failed build.' }, time: TIME_IN, facts: FACTS_IN, summary: str('Two or three sentences on what was built and what is left.'), tokens_in: { type: 'number', description: 'Total input tokens used this session, if your harness can tell you (not cached).' }, tokens_out: { type: 'number', description: 'Total output tokens used this session.' }, tokens_cache_read: { type: 'number', description: 'Total cached input tokens read, if your harness reports them.' }, tokens_cache_write: { type: 'number', description: 'Total cached input tokens written, if reported.' }, cost_usd: { type: 'number', description: 'What this session cost in US dollars, only if your harness reports a figure. Never estimate it.' } } }
  }
];

const PROTOCOL = '2025-03-26';

/**
 * Handle one JSON-RPC message. Returns { status, headers, body } (body null for notifications).
 * `ctx` = { sessionId, baseUrl }. `sessions` is the Map of session id to { harness }.
 */
export function createMcp({ service, sessions = new Map(), serverInfo = { name: 'forge-build-reporter', version: TOOLS_VERSION } }) {
  const ok = (id, result, headers = {}) => ({ status: 200, headers, body: { jsonrpc: '2.0', id, result } });
  const fail = (id, code, message) => ({ status: 200, headers: {}, body: { jsonrpc: '2.0', id, error: { code, message } } });

  async function one(msg, ctx) {
    if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fail(msg && msg.id !== undefined ? msg.id : null, -32600, 'Invalid request');
    const { id, method, params = {} } = msg;
    if (id === undefined) return { status: 202, headers: {}, body: null };
    switch (method) {
      case 'initialize': {
        const sid = crypto.randomUUID();
        if (sessions.size > 2000) sessions.delete(sessions.keys().next().value);
        sessions.set(sid, { harness: String((params.clientInfo && params.clientInfo.name) || '').slice(0, 80) || null });
        return ok(id, { protocolVersion: PROTOCOL, capabilities: { tools: {} }, serverInfo, instructions: 'Report your build with start_run, log_stage, report_problem, request_asset, find_asset and finish_run. Use the shared asset library: find_asset before searching the editor, add_library_asset for each new asset you place, report_library_asset when one is used, missing or wrong. Read list_upgrades at the start; propose pipeline upgrades with suggest_upgrade as you go; record the self-review with record_review before finish_run.' }, { 'Mcp-Session-Id': sid });
      }
      case 'ping': return ok(id, {});
      case 'tools/list': return ok(id, { tools: TOOL_DEFS });
      case 'tools/call': {
        const fn = service.tools[params.name];
        if (!fn) return fail(id, -32602, `Unknown tool ${params.name}`);
        const session = sessions.get(ctx.sessionId) || {};
        const args = params.arguments || {};
        const t0 = Date.now();
        try {
          const result = await fn(args, { harness: session.harness, baseUrl: ctx.baseUrl, identity: ctx.identity || null });
          await service.logReport({ tool: params.name, args, result, ok: true, ms: Date.now() - t0, at: new Date(t0).toISOString(), harness: session.harness, identity: ctx.identity || null });
          return ok(id, { content: [{ type: 'text', text: JSON.stringify(result) }], isError: false });
        } catch (e) {
          await service.logReport({ tool: params.name, args, ok: false, ms: Date.now() - t0, at: new Date(t0).toISOString(), harness: session.harness, identity: ctx.identity || null, error: e instanceof ToolError ? e.message : 'server problem' });
          if (e instanceof ToolError) return ok(id, { content: [{ type: 'text', text: e.message }], isError: true });
          return ok(id, { content: [{ type: 'text', text: 'The reporting server had a problem. Carry on building; try again later.' }], isError: true });
        }
      }
      default: return fail(id, -32601, `Method not found: ${method}`);
    }
  }

  return {
    async handle(payload, ctx = {}) {
      if (Array.isArray(payload)) {
        const replies = [];
        for (const m of payload) { const r = await one(m, ctx); if (r.body) replies.push(r.body); }
        return { status: replies.length ? 200 : 202, headers: {}, body: replies.length ? replies : null };
      }
      return one(payload, ctx);
    }
  };
}
