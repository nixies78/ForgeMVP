/**
 * problem-words.mjs - turns the raw problem rows (error text, cause, fix) into plain English the team can read and count together
 * (2026-12-18). Rules only, no AI: the first matching rule names the problem and says what it usually means; anything unmatched is
 * "Not sorted yet" with a clipped line of the original. The raw text stays available under "technical detail".
 * Since 2026-12-30 a row that carries its three answers (problem-sort.mjs) is grouped by what broke instead of by these rules, so the game and run
 * views say the same as the Problems page.
 */
import { titleOf } from './problem-sort.mjs';
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

/* [id, test on the combined text, title, what it means]. Order matters: the first match wins. */
export const RULES = [
  ['follow-up', (p) => /follow-up/i.test(p.cause || ''), 'The person had to step in', 'The person typed a correction or a follow-up because the first attempt was not what they wanted.'],
  ['bad-tool-input', (t) => /unable to import json|parameter error|invalid (json|argument|parameter)|json (parse|string)/i.test(t), 'The editor refused what the tool sent', 'Claude sent the UEFN editor a request it could not read (a malformed or wrongly shaped command), so nothing happened.'],
  ['verse-effects', (t) => /\b3512\b|no_rollback|\breads\b.*effect|effect specifier|<transacts>|<computes>|failure context/i.test(t), 'Verse code broke an "effects" rule', 'A Verse function was used somewhere its effects are not allowed (for example inside an if condition) or was missing the right effect tag.'],
  ['verse-unknown', (t) => /\b35(06|04|05)\b|unknown identifier|unknown member|undeclared|cannot find (module|identifier)/i.test(t), 'Verse code used a name it could not find', 'The code referred to a variable, function or module that does not exist or was not imported.'],
  ['verse-type', (t) => /\b3(5\d\d|6\d\d)\b.*(type|expected)|type mismatch|expected .* but (got|found)/i.test(t), 'Verse code had a type mismatch', 'A value of the wrong kind was used where something else was expected.'],
  ['compile', (t) => /failed to compile|compile error|build ?all|verse build|build failed|syntax error|\berror\s+3\d{3}\b|\b3\d{3}\b.*verse/i.test(t), 'The Verse code would not compile', 'UEFN could not build the Verse code, so the game could not be tested until it was fixed.'],
  ['timeout', (t) => /timed? ?out|took too long|deadline exceeded|no response/i.test(t), 'Something took too long', 'A step did not answer in time and was given up on.'],
  ['connection', (t) => /econn|connection (closed|refused|lost|reset)|not connected|mcp.*(unavailable|disconnected)|editor (is )?not (running|open)|socket hang up/i.test(t), 'The connection to the editor dropped', 'Claude lost contact with UEFN (or a service) and had to retry or stop.'],
  ['access', (t) => /\b40[13]\b|unauthori[sz]ed|forbidden|permission denied|access denied|invalid (code|token)/i.test(t), 'Access was refused', 'A code, sign-in or permission was missing or wrong, so the request was turned down.'],
  ['missing', (t) => /enoent|no such file|not found|does not exist|missing (asset|file)|could not (find|locate)|cannot find the/i.test(t), 'A file or asset could not be found', 'Something Claude looked for was not where it expected (a file, asset, device or folder).'],
  ['asset', (t) => /asset|import(ing)? (failed|error)|texture|mesh|fbx|library/i.test(t), 'An asset problem', 'An art asset would not import, or the wrong one was used.'],
  ['placement', (t) => /spawn|place(ment|d)?\b|device|overlap|out of bounds|collision|navmesh|volume/i.test(t), 'A level or device placement problem', 'Something was placed, wired or sized in the level in a way that did not work.'],
  ['tool-failure', (t) => /tool.*failed|tool-failure|failed:/i.test(t), 'A tool call failed', 'One of Claude\'s tools returned an error. The technical detail has the exact message.']
];

/** The name for a row with its answers: what broke, or what sort of entry it is. */
function sortedName(p) {
  const a = p.answers;
  if (a.kind === 'follow-up') return plainProblem({ cause: 'follow-up' });
  if (a.kind === 'auto') return { id: 'auto', title: 'Tool errors logged automatically', what: 'A tool returned an error and it was logged by itself. No minutes are known.' };
  if (a.kind === 'measurement') return { id: 'measurement', title: 'Measurements', what: 'Something was measured. Nothing went wrong.' };
  if (!a.broke) return { id: 'other', title: 'Not sorted yet', what: clip(p.error, 140) };
  return { id: a.detail || a.broke, title: a.detail ? `${titleOf(a.broke)}: ${titleOf(a.detail).toLowerCase()}` : titleOf(a.broke), what: clip(p.error, 140) };
}

/** Plain-English name for one problem row: { id, title, what }. */
export function plainProblem(p) {
  const text = `${p.error || ''} ${p.cause || ''}`;
  for (const [id, test, title, what] of RULES) if (test.length && (id === 'follow-up' ? test(p) : test(text))) return { id, title, what };
  return { id: 'other', title: 'Not sorted yet', what: clip(p.error, 140) || 'No description was sent.' };
}

/* Tool errors and measurements come after the problems, however many there are. */
const aside = (g) => (['auto', 'measurement'].includes(g.id) ? 1 : 0);

/**
 * Group problems (each tagged with run code and stage) into plain-English groups, worst first (minutes lost, then how often).
 * `rows`: [{ run, stage, error, cause, fix, minutes_lost }]. Follow-ups are counted but kept out of the "biggest problems" order
 * unless asked for, because they are the person talking, not something that broke.
 */
export function groupProblems(rows, { followUps = false } = {}) {
  const groups = new Map();
  for (const p of rows) {
    const w = p.answers ? sortedName(p) : plainProblem(p);
    if (w.id === 'follow-up' && !followUps) continue;
    const g = groups.get(w.id) || { id: w.id, title: w.title, what: w.what, count: 0, minutes_lost: 0, runs: new Set(), stages: new Set(), examples: [], fixes: new Map() };
    g.count++; g.minutes_lost += Number(p.minutes_lost) || 0; if (p.run) g.runs.add(p.run); if (p.stage) g.stages.add(p.stage);
    if (g.examples.length < 3) g.examples.push({ run: p.run || null, stage: p.stage || null, error: clip(p.error, 400), cause: clip(p.cause, 300), fix: clip(p.fix, 300), minutes_lost: p.minutes_lost == null ? null : Number(p.minutes_lost) });
    if (p.fix) g.fixes.set(clip(p.fix, 220), (g.fixes.get(clip(p.fix, 220)) || 0) + 1);
    if (w.id === 'other' && g.count > 1) g.what = 'Nobody has said yet what broke. See the technical detail for each.';
    groups.set(w.id, g);
  }
  return [...groups.values()].map((g) => ({ id: g.id, title: g.title, what: g.what, count: g.count, minutes_lost: Math.round(g.minutes_lost * 10) / 10, runs: [...g.runs], stages: [...g.stages], examples: g.examples, usual_fix: [...g.fixes.entries()].sort((a, b) => b[1] - a[1]).map(([f]) => f)[0] || null }))
    .sort((a, b) => aside(a) - aside(b) || b.minutes_lost - a.minutes_lost || b.count - a.count);
}
