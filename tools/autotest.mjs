/**
 * The auto-test: plays well-known games through the real guide with a robot creator and reports how the guide did.
 *
 *   node tools/autotest.mjs                       every game in tests/bench/games.json
 *   node tools/autotest.mjs --games doom-eternal,minecraft --no-judge
 *
 * Needs GENMEDIA_API_KEY and GENMEDIA_BASE_URL in the environment (never stored or printed), Chrome, and the company network.
 * The site runs on a throwaway local port with GenMedia text only (FORGE_AI_MODEL, default claude-sonnet-4-6); OpenRouter is never used
 * here. Each run is saved to .local/test-runs/<id>.json (git-ignored) with the model used, so a later run on another model can be compared.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Browser, playGame } from './autotest-bot.mjs';
import { callGenMedia, parseJsonReply } from '../server/genmedia.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RUNS_DIR = path.join(root, '.local', 'test-runs');
export const JUDGE_MODEL = process.env.AUTOTEST_JUDGE_MODEL || 'claude-opus-4-8';
export const MAX_CALLS = Number(process.env.AUTOTEST_MAX_CALLS || 150);
/** Assumed price in dollars per million tokens (in, out). GenMedia does not report a price per call, so the cost shown is an estimate. */
export const PRICES = { 'claude-sonnet-4-6': [3, 15], 'claude-opus-4-8': [5, 25], 'claude-haiku-4-5': [1, 5], default: [3, 15] };
const price = (m) => PRICES[m] || PRICES.default;
/** Rough tokens per call (in, out): the match call, the look call, the judge call. */
const TOKENS = { match: [3800, 700], look: [6000, 1200], judge: [4500, 900] };
export function estimateCost(model, judgeModel, games, judged = true) {
  const [mi, mo] = price(model);
  const [ji, jo] = price(judgeModel);
  const per = ((TOKENS.match[0] + TOKENS.look[0]) * mi) / 1e6 + ((TOKENS.match[1] + TOKENS.look[1]) * mo) / 1e6 + (judged ? (TOKENS.judge[0] * ji) / 1e6 + (TOKENS.judge[1] * jo) / 1e6 : 0);
  return Math.round(per * games * 100) / 100;
}

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true) : null;
};

function startServer(port, model) {
  const env = { ...process.env, PORT: String(port), SITE_PIN: 'off', FORGE_AI_MODEL: model, FORGE_AI_CHAT_MODEL: model };
  delete env.FORGE_AI_PROVIDER;
  delete env.OPENROUTER_API_KEY;
  delete env.CLAUDE_PROJECT_DIR;
  return spawn(process.execPath, ['server.js'], { cwd: root, env, stdio: 'ignore' });
}

async function judge(game, res, model) {
  const lines = res.transcript.map((t) => `- ${t.page}: ${t.note}`).join('\n').slice(0, 3500);
  const prompt = `You review one run of a game-design guide. A "creator" described a game; the guide matched answers to its questions, showed them on a review screen, asked the rest, and produced a design document. Judge the run for a product team. Be specific and brief.

The game: ${game.name}. The creator typed: "${game.description}".
What the game really is (answer key): kind of game ${game.key.pack}, players ${game.key.players}.
The guide picked kind of game ${res.review ? res.review.packGot : 'unknown'}; ${res.review ? `${res.review.tiles} answers shown as confident, ${res.review.right} right, ${res.review.wrong} wrong: ${JSON.stringify(res.review.wrongList).slice(0, 700)}` : 'no review screen was shown'}.
Pages to reach the document: ${res.pageCount}; clicks: ${res.clicks}.

The creator is a robot. It follows the answer key on the choice pages, but on the look, name, experience, team, logic and assets pages it just presses Next or takes the first option. The robot takes the guide's own suggestion where the guide offers one, and the first card where it does not, as a hurried creator would, so an unsuitable suggestion is the guide's fault. On the setting page it picks a place that fits the game. Do not blame the guide for the robot's own retries (a page listed twice, 'picked the first card'); judge the guide's questions, the matching, its suggestions and whether the document reads as this game.

Pages walked (what the robot did on each):
${lines}

Start of the finished design document:
${((res.doc && res.doc.text) || '(no document reached)').slice(0, 2500)}

Reply with one JSON object only: {"matchOk": true|false, "matchNote": "...", "confusing": ["question or page that looks confusing or repeated, and why"], "wrongMatches": ["a guide answer that does not fit this game"], "docFit": "good"|"partial"|"poor", "docNote": "does the document read as this game?", "questionIdeas": ["a better or missing question"], "summary": "one sentence"}`;
  const raw = await callGenMedia({ model, prompt, maxTokens: 1800, temperature: 0.2, timeoutMs: 120000, application: 'ForgeMVP auto-test judge' });
  return parseJsonReply(raw);
}

export function summarise(games) {
  const done = games.filter((g) => g && g.pageCount);
  const reached = done.filter((g) => g.reached);
  const avg = (f, list = reached) => (list.length ? Math.round((list.reduce((n, g) => n + f(g), 0) / list.length) * 10) / 10 : null);
  const rv = done.filter((g) => g.review);
  const tiles = rv.reduce((n, g) => n + g.review.tiles, 0);
  const right = rv.reduce((n, g) => n + g.review.right, 0);
  const wrong = rv.reduce((n, g) => n + g.review.wrong, 0);
  const exactRight = rv.reduce((n, g) => n + (g.review.exactRight === undefined ? g.review.right : g.review.exactRight), 0);
  const packKnown = rv.filter((g) => g.review.packMatch !== null);
  return {
    games: games.length,
    reachedDocument: reached.length,
    stuck: done.filter((g) => g.stuck).length,
    avgPages: avg((g) => g.pageCount),
    avgClicks: avg((g) => g.clicks),
    avgQuestionPages: avg((g) => g.questionPagesAfterReview),
    avgSeconds: avg((g) => g.totalMs / 1000),
    avgAiWaitSeconds: avg((g) => (g.aiWaitMs || 0) / 1000, done),
    confidentTiles: tiles,
    confidentRight: right,
    confidentWrong: wrong,
    exactPrecision: right + wrong ? Math.round((exactRight / (right + wrong)) * 1000) / 10 : null,
    precision: right + wrong ? Math.round((right / (right + wrong)) * 1000) / 10 : null,
    avgTilesPerGame: rv.length ? Math.round((tiles / rv.length) * 10) / 10 : null,
    packMatchRate: packKnown.length ? Math.round((packKnown.filter((g) => g.review.packMatch).length / packKnown.length) * 1000) / 10 : null,
    docGood: done.filter((g) => g.judge && g.judge.docFit === 'good').length,
    docPoor: done.filter((g) => g.judge && g.judge.docFit === 'poor').length
  };
}

export async function main() {
  const bench = JSON.parse(fs.readFileSync(path.join(root, 'tests', 'bench', 'games.json'), 'utf8'));
  const qdata = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'architecture', 'questions.json'), 'utf8'));
  if (!process.env.GENMEDIA_API_KEY || !process.env.GENMEDIA_BASE_URL) {
    console.error('GENMEDIA_API_KEY and GENMEDIA_BASE_URL must be set in the environment.');
    process.exit(2);
  }
  const model = String(arg('model') || process.env.FORGE_AI_MODEL || 'claude-sonnet-4-6');
  const wanted = arg('games');
  let games = bench.games;
  if (typeof wanted === 'string' && wanted !== 'all') {
    const set = new Set(wanted.split(','));
    games = games.filter((g) => set.has(g.id));
  }
  const doJudge = !arg('no-judge');
  const est = estimateCost(model, JUDGE_MODEL, games.length, doJudge);
  const calls = games.length * (doJudge ? 3 : 2);
  if (calls > MAX_CALLS) {
    console.error(`This run would make about ${calls} AI calls, over the cap of ${MAX_CALLS} (AUTOTEST_MAX_CALLS).`);
    process.exit(3);
  }
  fs.mkdirSync(RUNS_DIR, { recursive: true });
  const runId = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const file = path.join(RUNS_DIR, `${runId}.json`);
  const run = { id: runId, status: 'running', startedAt: new Date().toISOString(), model, judgeModel: doJudge ? JUDGE_MODEL : null, keyModel: bench.keyModel, provider: 'genmedia', gameCount: games.length, estimatedCostUsd: est, costNote: 'Estimate from assumed token counts and prices; GenMedia does not report a price per call.', aiCalls: 0, games: [], summary: null };
  const save = () => fs.writeFileSync(file, `${JSON.stringify(run)}\n`);
  save();
  const port = 8990 + Math.floor(Math.random() * 20);
  const server = startServer(port, model);
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i += 1) {
    try {
      if ((await fetch(`${base}/healthz`)).ok) break;
    } catch {
      /* starting */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  const browser = await Browser.launch(9390 + Math.floor(Math.random() * 20));
  const judges = [];
  try {
    for (const game of games) {
      let res;
      try {
        res = await playGame(browser, base, game, qdata, { log: (m) => console.log(m) });
      } catch (e) {
        res = { id: game.id, name: game.name, description: game.description, stuck: `the robot failed: ${e.message}`, pages: [], clicks: 0, transcript: [] };
      }
      run.aiCalls += 2;
      run.games.push(res);
      run.summary = summarise(run.games);
      save();
      if (doJudge && res.pageCount) {
        judges.push(judge(game, res, JUDGE_MODEL).then((j) => { res.judge = j; run.aiCalls += 1; }, (e) => { res.judge = { error: e.message }; }));
      }
    }
    await Promise.all(judges);
    run.summary = summarise(run.games);
    run.status = 'done';
  } catch (e) {
    run.status = 'failed';
    run.error = e.message;
  } finally {
    run.finishedAt = new Date().toISOString();
    run.actualCostUsd = estimateCost(model, JUDGE_MODEL, run.games.filter((g) => g.pageCount).length, doJudge);
    save();
    browser.close();
    server.kill();
  }
  console.log(JSON.stringify(run.summary, null, 1));
  console.log(`run saved: .local/test-runs/${runId}.json  (estimated cost about $${run.actualCostUsd})`);
  return run;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/autotest.mjs')) await main();
