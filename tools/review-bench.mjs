/**
 * The review-screen benchmark (2026-12-21, Edward: "we need some automated tests that go through and check all of these ... a great
 * big load of games to see how accurately it can nail it ... some kind of reporting on this").
 *
 * For each game it types the creator's words, makes the same AI calls the "Describe your game" page makes (server/describe-answers.mjs
 * and server/describe-world.mjs), builds the same "Here's your game" tiles the page builds (route/v2-route.js, world-lists.js), and
 * scores every tile against the game's answer key: the kind of game, how many play, every pre-answered question, where it is set,
 * what it is about and how it looks. No browser and no walk-through, so it is cheap. The Fortnite setup has no key and is not scored.
 *
 *   node tools/review-bench.mjs [--set top100|kinds629] [--model <id>|deepseek] [--limit N] [--estimate]
 *
 *   --set top100     tests/bench/top100.json, 100 well-known games with full keys (tools/review-bench-keys.mjs). The default.
 *   --set kinds629   tests/bench/kinds-benchmark.json, 629 games keyed by kind only ("a game like <title>"): the kind tile only.
 *   --model          a GenMedia model (default gemini-2.5-flash-lite, the app's own default), or "deepseek": OpenRouter DeepSeek,
 *                    the hosted site's model. DeepSeek runs only when FORGE_BENCH_OPENROUTER_KEY is set in the environment (a key
 *                    for this benchmark only); without it, nothing is sent to OpenRouter.
 *   --limit N        a stratified sample of N games (every kind family and platform keeps its share).
 *   --estimate       print the cost estimate and stop.
 *
 * Each run is saved beside the auto-test's (.local/test-runs/, git-ignored) as kind "review-bench", so the admin Test runs page lists
 * it and opens its report. No key is stored or printed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDescribeAnswers, loadQuestions } from '../server/describe-answers.mjs';
import { createDescribeWorld, loadWorldLists } from '../server/describe-world.mjs';
import { OPENROUTER_MODEL } from '../server/genmedia.mjs';
import { publishRuns } from '../server/test-runs.mjs';
import * as V from '../public/js/route/v2-route.js';
import { RouteEngine } from '../public/js/route/apply.js';
import { KIND_BY_ID, FAMILIES } from '../public/js/route/kinds.js';
import { worldTiles } from '../public/js/world-lists.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNS_DIR = path.join(root, '.local', 'test-runs');
export const DEFAULT_MODEL = 'gemini-2.5-flash-lite';
/** Dollars per million tokens (in, out): an estimate; GenMedia does not report a price per call. OpenRouter reports its own cost. */
export const PRICES = { 'gemini-2.5-flash-lite': [0.1, 0.4], 'gemini-2.5-flash': [0.3, 2.5], 'claude-haiku-4-5': [1, 5], 'claude-sonnet-4-6': [3, 15], 'claude-opus-4-8': [5, 25], deepseek: [0.3, 1.2], default: [3, 15] };
/** Rough tokens a game (in, out): the reading, the named game's facts, the world. */
const TOKENS = { answers: [8700, 500], facts: [8300, 900], world: [5100, 250] };

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true) : null;
};
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const FAMILY_OF = new Map(FAMILIES.flatMap((f) => f.kinds.map((k) => [k, f.id])));

const norm = (v) => [...(Array.isArray(v) ? v : v === undefined || v === null ? [] : [v])].map(String).sort();
const same = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));
/** As the auto-test scores a list answer: right when one holds the other, but "none" never sits beside something. */
export const compatible = (a, b) => {
  if (same(a, b)) return true;
  const x = norm(a); const y = norm(b);
  if (x.length < 2 && y.length < 2) return false;
  const none = (l) => l.some((v) => /^(none|nothing)$/.test(v));
  if (none(x) || none(y)) return false;
  const ys = new Set(y);
  const overlap = x.filter((v) => ys.has(v)).length;
  return overlap > 0 && (overlap === x.length || overlap === y.length);
};

/** The environment for one model: GenMedia (key and host from this process), or OpenRouter DeepSeek with the benchmark's own key. */
export function modelEnv(model, env = process.env) {
  const out = { ...env };
  delete out.FORGE_AI_PROVIDER;
  delete out.OPENROUTER_API_KEY;
  if (model === 'deepseek') {
    const key = String(env.FORGE_BENCH_OPENROUTER_KEY || '').trim();
    if (!key) return null;
    out.FORGE_AI_PROVIDER = 'openrouter-deepseek';
    out.OPENROUTER_API_KEY = key;
    return out;
  }
  out.FORGE_AI_MODEL = model;
  return out;
}

/** A sample of n that keeps every group's share (by platform and kind family), spread through each group. */
export function stratified(games, n, groupOf) {
  if (!n || n >= games.length) return games;
  const groups = new Map();
  for (const g of games) { const k = groupOf(g); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(g); }
  const out = [];
  const share = [...groups.values()].map((list) => ({ list, want: (list.length * n) / games.length }));
  for (const s of share) s.take = Math.floor(s.want);
  let left = n - share.reduce((t, s) => t + s.take, 0);
  for (const s of [...share].sort((a, b) => (b.want - b.take) - (a.want - a.take))) { if (left <= 0) break; s.take += 1; left -= 1; }
  for (const s of share) for (let i = 0; i < s.take; i += 1) out.push(s.list[Math.floor((i * s.list.length) / s.take)]);
  return out;
}

/**
 * The review screen for these words, as the page builds it (guide/app.js describeUse, settle): the hand-written sheet of a game
 * the words name, the AI's reading (and, for a named game, how that game plays), the keyword layer, the kind and the setup.
 */
export async function reviewFor(text, { arch, answer, world, lib }) {
  const a = RouteEngine.newState();
  a.desc = text;
  V.v2Of(a);
  let namedGame = '';
  const settle = () => {
    const known = V.knownGame(arch, text) || (namedGame ? V.knownGameByName(arch, namedGame) : null);
    if (known) {
      const name = known.name || String(known.id || '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      if (!namedGame) namedGame = name;
      const why = Object.fromEntries(Object.keys(known.answers || {}).map((k) => [k, `You named ${name}`]));
      V.applyGuesses(arch, a, { ...known, why: { ...why, pack: `You named ${name}` }, sure: Object.keys(known.answers || {}), keepSure: true, packSure: Boolean(known.pack) });
    }
    V.applySuggestions(arch, a, text);
    RouteEngine.normalize(a);
    V.settlePack(arch, a);
    V.autoSetup(a, known && known.setup);
    RouteEngine.normalize(a);
    V.settleRoute(arch, a);
  };
  settle();
  const sheetGame = V.knownGame(arch, text);
  const hint = sheetGame ? sheetGame.name || String(sheetGame.id || '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '';
  const t0 = Date.now();
  const [fromAi, got] = await Promise.all([answer(hint ? { text, game: hint } : { text }), world ? world({ text }) : null]);
  const ms = Date.now() - t0;
  if (fromAi && fromAi.ok) {
    if (fromAi.game) namedGame = String(fromAi.game).slice(0, 60);
    V.applyGuesses(arch, a, { answers: fromAi.answers || {}, pack: fromAi.pack || null, kind: fromAi.kind || null, why: fromAi.why || {}, sure: fromAi.sure || [], packSure: Boolean(fromAi.packSure) });
    settle();
  }
  const v = a.v2;
  const extras = V.reviewExtras(arch, a);
  const qTiles = V.reviewTiles(arch, a, { depth: 'full' });
  const wTiles = got && got.ok ? worldTiles(lib, got) : [];
  const tileKeys = new Set(qTiles.map((q) => q.key));
  const asked = V.askedQuestions(arch, a, { depth: 'full' }).filter((q) => !String(q.key).includes('.') && !tileKeys.has(q.key)).length;
  return { a, v, extras, qTiles, wTiles, world: got, ai: fromAi, ms, asked, kind: (V.kindOf(a) || {}).id || null, aiFailed: !(fromAi && fromAi.ok && !fromAi.reason) };
}

/** Score one game's tiles against its key: [{ tile, got, want, ok }] (ok null when the key has no answer). */
export function scoreTiles(review, key) {
  const rows = [];
  const { v, extras, qTiles, wTiles, world } = review;
  for (const x of extras) {
    if (x.key === 'pack') rows.push({ tile: 'kind', got: x.id, want: key.kind || null, ok: key.kind ? x.id === key.kind : null, family: key.kind ? FAMILY_OF.get(x.id) === FAMILY_OF.get(key.kind) : null });
    else if (x.key === 'players') rows.push({ tile: 'players', got: v.playersId, want: key.players || null, ok: key.players ? [].concat(key.players).includes(v.playersId) : null }); // a key may list every way it is played
    else rows.push({ tile: x.key === 'type' ? 'setup' : x.key, got: x.answer, want: null, ok: null });
  }
  for (const q of qTiles) {
    const got = v.answers[q.key];
    const want = key[q.key];
    rows.push({ tile: q.key, got, want: want === undefined ? null : want, ok: want === undefined ? null : compatible(got, want) });
  }
  for (const t of wTiles) {
    if (t.key === 'world-setting') rows.push({ tile: 'setting', got: world.setting, want: key.setting || null, ok: key.setting ? world.setting === key.setting : null });
    else if (t.key === 'world-theme') { const got = world.themes || []; rows.push({ tile: 'theme', got, want: key.themes || null, ok: key.themes ? got.some((x) => key.themes.includes(x)) : null }); }
    else if (t.key === 'world-style') { const got = (world.styles || [])[0]; rows.push({ tile: 'style', got, want: key.styles || null, ok: key.styles ? key.styles.includes(got) : null }); }
  }
  return rows;
}

const pct = (n, d) => (d ? Math.round((1000 * n) / d) / 10 : null);

/** The run's report: per tile, per kind family, per platform, the worst misses, and the totals. */
export function summarise(games) {
  const tiles = {};
  const families = {};
  const platforms = {};
  const misses = {};
  let right = 0, wrong = 0, shown = 0, asked = 0, kindRight = 0, kindKeyed = 0, kindFamily = 0, ms = 0, failed = 0;
  for (const g of games) {
    ms += g.ms || 0;
    if (g.aiFailed) failed += 1;
    asked += g.asked || 0;
    if (g.kindWant) { kindKeyed += 1; if (g.kindGot === g.kindWant) kindRight += 1; if (FAMILY_OF.get(g.kindGot) === FAMILY_OF.get(g.kindWant)) kindFamily += 1; }
    const fam = g.kindWant ? FAMILY_OF.get(g.kindWant) || 'other' : 'other';
    const F = (families[fam] = families[fam] || { games: 0, right: 0, wrong: 0, kindRight: 0 });
    const P = (platforms[g.platform || 'any'] = platforms[g.platform || 'any'] || { games: 0, right: 0, wrong: 0, kindRight: 0 });
    F.games += 1; P.games += 1;
    if (g.kindGot && g.kindGot === g.kindWant) { F.kindRight += 1; P.kindRight += 1; }
    for (const r of g.rows) {
      const T = (tiles[r.tile] = tiles[r.tile] || { shown: 0, right: 0, wrong: 0, unkeyed: 0 });
      T.shown += 1; shown += 1;
      if (r.ok === true) { T.right += 1; right += 1; F.right += 1; P.right += 1; }
      else if (r.ok === false) {
        T.wrong += 1; wrong += 1; F.wrong += 1; P.wrong += 1;
        const m = `${r.tile}: ${norm(r.got).join('+')} for ${norm(r.want).join('+')}`;
        (misses[m] = misses[m] || { tile: r.tile, got: r.got, want: r.want, games: [] }).games.push(g.name);
      } else T.unkeyed += 1;
    }
  }
  for (const T of Object.values(tiles)) T.precision = pct(T.right, T.right + T.wrong);
  for (const X of [...Object.values(families), ...Object.values(platforms)]) { X.precision = pct(X.right, X.right + X.wrong); X.kindRate = pct(X.kindRight, X.games); }
  const n = games.length;
  return {
    summary: {
      games: n, precision: pct(right, right + wrong), confidentWrong: wrong, confidentRight: right, tilesPerGame: n ? Math.round((10 * shown) / n) / 10 : null,
      askedPerGame: n ? Math.round((10 * asked) / n) / 10 : null, kindMatchRate: pct(kindRight, kindKeyed), kindFamilyRate: pct(kindFamily, kindKeyed),
      avgAiSeconds: n ? Math.round(ms / n / 100) / 10 : null, aiFailures: failed
    },
    tiles, families, platforms,
    worst: Object.values(misses).sort((x, y) => y.games.length - x.games.length).slice(0, 40)
  };
}

export function estimate(model, games, set) {
  const [pi, po] = PRICES[model] || PRICES.default;
  const per = set === 'kinds629'
    ? (TOKENS.answers[0] + TOKENS.facts[0]) * pi + (TOKENS.answers[1] + TOKENS.facts[1]) * po
    : (TOKENS.answers[0] + TOKENS.facts[0] + TOKENS.world[0]) * pi + (TOKENS.answers[1] + TOKENS.facts[1] + TOKENS.world[1]) * po;
  return Math.round((games * per) / 1e4) / 100;
}

async function main() {
  const set = String(arg('set') || 'top100');
  const model = String(arg('model') || DEFAULT_MODEL);
  const limit = Number(arg('limit')) || 0;
  let games;
  if (set === 'kinds629') {
    const bench = readJson('tests/bench/kinds-benchmark.json');
    games = bench.games.map((g, i) => ({ id: `k${i}`, name: g.title, platform: g.set, description: `a game like ${g.title}`, key: { kind: g.v2 }, fit: g.v2Fit }));
    games = stratified(games, limit, (g) => FAMILY_OF.get(g.key.kind) || 'other');
  } else {
    const bench = readJson('tests/bench/top100.json');
    games = stratified(bench.games, limit, (g) => `${g.platform}/${FAMILY_OF.get(g.key.kind) || 'other'}`);
  }
  const est = estimate(model, games.length, set);
  console.log(`${games.length} games from ${set} on ${model}: about $${est.toFixed(2)}${model === 'deepseek' ? ' (OpenRouter reports the real cost)' : ''}`);
  if (arg('estimate')) return;
  const env = modelEnv(model);
  if (!env) {
    console.error('DeepSeek runs need FORGE_BENCH_OPENROUTER_KEY in the environment (a key for this benchmark only). Nothing was sent.');
    process.exit(3);
  }
  const arch = { qdata: loadQuestions(), core: readJson('public/data/architecture/core.json'), sheets: readJson('public/data/architecture/question-answers.json') };
  const lib = { worldLists: readJson('public/data/library/world-lists.json'), looks: readJson('public/data/library/looks.json') };
  const answer = createDescribeAnswers({ env });
  const world = set === 'kinds629' ? null : createDescribeWorld({ env, lists: loadWorldLists() });
  const runId = `bench-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`;
  const file = path.join(RUNS_DIR, `${runId}.json`);
  const run = { id: runId, kind: 'review-bench', status: 'running', startedAt: new Date().toISOString(), set, model: model === 'deepseek' ? `deepseek (${env.FORGE_AI_OPENROUTER_MODEL || OPENROUTER_MODEL})` : model, provider: model === 'deepseek' ? 'openrouter' : 'genmedia', source: 'local', gameCount: games.length, estimatedCostUsd: est, costNote: 'Estimate from assumed token counts and prices.', games: [] };
  fs.mkdirSync(RUNS_DIR, { recursive: true });
  const save = () => fs.writeFileSync(file, `${JSON.stringify(run)}\n`);
  save();
  let next = 0;
  const work = async () => {
    while (next < games.length) {
      const g = games[next++];
      let review;
      try { review = await reviewFor(g.description, { arch, answer, world, lib }); } catch (e) { console.log(`${g.name}: failed (${e.message})`); continue; }
      const rows = scoreTiles(review, g.key || {});
      const right = rows.filter((r) => r.ok === true).length;
      const wrongList = rows.filter((r) => r.ok === false).map((r) => ({ key: r.tile, got: r.got, want: r.want }));
      run.games.push({ id: g.id, name: g.name, platform: g.platform, description: g.description, kindGot: review.kind, kindWant: (g.key || {}).kind || null, kindShown: rows.some((r) => r.tile === 'kind'), asked: review.asked, ms: review.ms, aiFailed: review.aiFailed, rows, review: { tiles: rows.length, right, wrong: wrongList.length, wrongList, packMatch: (g.key || {}).kind ? review.kind === g.key.kind : null, packGot: review.kind, packWant: (g.key || {}).kind || null } });
      console.log(`${g.name}: ${rows.length} tiles, ${right} right, ${wrongList.length} wrong, kind ${review.kind}${(g.key || {}).kind && review.kind !== g.key.kind ? ` (want ${g.key.kind})` : ''}`);
      if (run.games.length % 10 === 0) save();
    }
  };
  await Promise.all(Array.from({ length: Number(arg('concurrency')) || 6 }, work));
  Object.assign(run, summarise(run.games), { status: 'done', finishedAt: new Date().toISOString() });
  save();
  try { publishRuns(); } catch (e) { console.error('could not publish the results file:', e.message); }
  console.log(JSON.stringify(run.summary, null, 1));
  console.log(`run saved: ${path.relative(root, file)}  (estimated cost about $${est.toFixed(2)})`);
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/review-bench.mjs')) await main();
