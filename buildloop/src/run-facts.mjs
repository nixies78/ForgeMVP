/**
 * run-facts.mjs - three things any reporter may say about a run (2026-12-30), under the names ForgeBench already uses for them:
 *   outcome "stopped"  somebody stopped it on purpose. It is not a failed build: it stays in the lists with its cost, and is left out of averages,
 *                      comparisons and counts of what went wrong.
 *   time               { activity: { setup, code, art, level, testing, waiting }, total, ai_writing, tools_running, start_up, final_check }, all in minutes.
 *   facts              what the run used, so two runs can be told apart: { machine, brief, design_document, working_rules, assets, tools, forgebench }.
 * All three may be left out: a run that says nothing about them is shown as before.
 */
import { scrub } from './scrub.mjs';

export const RUN_OUTCOMES = ['shipped', 'partial', 'abandoned', 'stopped'];
export const ACTIVITIES = ['setup', 'code', 'art', 'level', 'testing', 'waiting'];
/** What a run used: the name it is reported and kept under, and what the page calls it. */
export const FACTS = { machine: 'Computer', brief: 'Brief', design_document: 'Design document', working_rules: 'Working rules', assets: 'Assets', tools: 'Tools', forgebench: 'ForgeBench version' };
const ALSO = { computer: 'machine', brief_version: 'brief', design: 'design_document', design_version: 'design_document', design_document_version: 'design_document', asset_services: 'assets', forgebench_version: 'forgebench' };
const TIMES = ['total', 'ai_writing', 'tools_running', 'start_up', 'final_check'];

const plainObject = (v) => Boolean(v && typeof v === 'object' && !Array.isArray(v));
const line = (v) => { const t = Array.isArray(v) ? v.slice(0, 20).map(String).join(', ') : ['string', 'number'].includes(typeof v) ? String(v) : ''; return scrub(t.replace(/\s+/g, ' ').trim()).slice(0, 160) || null; };
/** Minutes, or null for anything that is not a sensible number of them. */
const min = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100000 ? Math.round(v * 10) / 10 : null);

/** The facts worth keeping, or null. */
export function cleanFacts(v) {
  if (!plainObject(v)) return null;
  const out = {};
  for (const k of Object.keys(FACTS)) { const t = line(v[k]); if (t) out[k] = t; }
  for (const [from, k] of Object.entries(ALSO)) if (!out[k]) { const t = line(v[from]); if (t) out[k] = t; }
  return Object.keys(out).length ? out : null;
}
/** The time split worth keeping, or null. The six activities; any other name counts as time without a name, so no minute is lost. */
export function cleanTime(v) {
  if (!plainObject(v) || !plainObject(v.activity)) return null;
  const activity = {};
  for (const [k, x] of Object.entries(v.activity).slice(0, 40)) { const m = min(x), to = ACTIVITIES.includes(k) ? k : 'other'; if (m) activity[to] = Math.round(((activity[to] || 0) + m) * 10) / 10; }
  if (!Object.keys(activity).length) return null;
  return { activity, ...Object.fromEntries(TIMES.map((k) => [k, min(v[k])]).filter(([, x]) => x !== null)) };
}
/** What a run used, as it said itself. A run from before this could only say its computer and its design version, so those are read from where they were. */
export function factsOf(versions) {
  const v = versions || {};
  return { ...(cleanFacts({ machine: v.computer, design_document: v.design }) || {}), ...(plainObject(v.facts) ? v.facts : {}) };
}
