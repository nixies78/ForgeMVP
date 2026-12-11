/**
 * mcp.mjs - the MCP reporting server's protocol side: JSON-RPC over "streamable HTTP" (POST /mcp, JSON replies).
 * `initialize` remembers the client's own name (clientInfo.name) under a session id, so the harness is read from the client,
 * never typed by the agent. Tools are listed here and run by service.mjs.
 */
import crypto from 'node:crypto';
import { ToolError } from './service.mjs';

const str = (description) => ({ type: 'string', description });
const arr = (description) => ({ type: 'array', items: { type: 'string' }, description });

export const TOOL_DEFS = [
  {
    name: 'start_run',
    description: 'Call once when a build session begins. Returns the build code to use in every other call.',
    inputSchema: {
      type: 'object',
      required: ['engine'],
      properties: {
        game_id: str('The game ID from the design document (looks like G-XXXXXXXX). Leave out only if there is none: a new one is made.'),
        game_name: str('Name of the game, if there is no game ID yet.'),
        engine: { type: 'string', enum: ['uefn', 'unreal', 'unity', 'godot', 'other'] },
        engine_version: str('Engine version, for example 44.00.'),
        agent: str('The AI agent, for example Claude Code.'),
        model: str('The AI model in use.'),
        versions: { type: 'object', description: 'Versions of the template, engine pack and architecture model given to you, e.g. {"template":"1.2","pack":"uefn-0.3","core":"1.1"}.' },
        revision_of: str('Build code of the earlier build this one carries on from. Optional: the last build of the same game is used.'),
        change_reason: str('For a revision: what is being changed and why.')
      }
    }
  },
  {
    name: 'log_stage',
    description: 'Report that a stage of the build started, finished or failed (for example setup, blockout, gameplay, ui, polish, publish).',
    inputSchema: { type: 'object', required: ['build_code', 'stage'], properties: { build_code: str('From start_run.'), stage: str('Short stage name.'), status: { type: 'string', enum: ['start', 'done', 'failed'] }, note: str('Optional note.') } }
  },
  {
    name: 'report_problem',
    description: 'Report every error or blocker you hit, with its cause and the fix that worked, even when you fixed it quickly.',
    inputSchema: { type: 'object', required: ['build_code', 'error'], properties: { build_code: str('From start_run.'), stage: str('The stage it happened in.'), error: str('The error or what went wrong.'), cause: str('What caused it.'), fix: str('What fixed it.'), minutes: { type: 'number', description: 'About how many minutes it cost.' } } }
  },
  {
    name: 'request_asset',
    description: 'Ask for an asset the game needs (a model, texture, sound, icon). Similar requests are merged. Call find_asset first.',
    inputSchema: { type: 'object', required: ['build_code', 'kind', 'description'], properties: { build_code: str('From start_run.'), kind: str('model, texture, sound, music, icon, ui, animation, other.'), description: str('What is needed and where it is used.'), tags: arr('A few lowercase tags, for example ["door","wood","medieval"].'), title: str('Short title.') } }
  },
  {
    name: 'find_asset',
    description: 'Look for approved assets in the shared library before requesting one.',
    inputSchema: { type: 'object', properties: { tags: arr('Tags to match.'), kind: str('Optional kind.'), query: str('Optional words.') } }
  },
  {
    name: 'finish_run',
    description: 'Call when the session ends, with the outcome. Returns the feedback link: give it to the person you built the game for.',
    inputSchema: { type: 'object', required: ['build_code', 'outcome'], properties: { build_code: str('From start_run.'), outcome: { type: 'string', enum: ['shipped', 'partial', 'abandoned'] }, summary: str('Two or three sentences on what was built and what is left.') } }
  }
];

const PROTOCOL = '2025-03-26';

/**
 * Handle one JSON-RPC message. Returns { status, headers, body } (body null for notifications).
 * `ctx` = { sessionId, baseUrl }. `sessions` is the Map of session id to { harness }.
 */
export function createMcp({ service, sessions = new Map(), serverInfo = { name: 'forge-build-reporter', version: '1.0.0' } }) {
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
        return ok(id, { protocolVersion: PROTOCOL, capabilities: { tools: {} }, serverInfo, instructions: 'Report your build with start_run, log_stage, report_problem, request_asset, find_asset and finish_run.' }, { 'Mcp-Session-Id': sid });
      }
      case 'ping': return ok(id, {});
      case 'tools/list': return ok(id, { tools: TOOL_DEFS });
      case 'tools/call': {
        const fn = service.tools[params.name];
        if (!fn) return fail(id, -32602, `Unknown tool ${params.name}`);
        const session = sessions.get(ctx.sessionId) || {};
        try {
          const result = await fn(params.arguments || {}, { harness: session.harness, baseUrl: ctx.baseUrl });
          return ok(id, { content: [{ type: 'text', text: JSON.stringify(result) }], isError: false });
        } catch (e) {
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
