/**
 * The kinds matching test (2026-12-21): each of the 629 benchmark games (tests/bench/kinds-benchmark.json) is typed as "a game
 * like <title>", and the kind the guide picks is checked against the kind reviewers judged closest (`v2`). Two matchers:
 *   words: the keyword layer (route/suggest.js archetypeOf), free and instant;
 *   ai:    the describe-your-game AI call (server/describe-answers.mjs, first reading only), about $0.0005 a game on the fast model.
 * "Good fit" counts a game only when the kind picked is the reviewers' closest and they judged that kind a good fit.
 * The keyword layer lists famous names, many of them benchmark titles, so its score flatters it; the AI score is the fairer one.
 *
 *   node tools/kinds-match.mjs [--ai] [--limit 200]       (--ai needs GENMEDIA_API_KEY and GENMEDIA_BASE_URL)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { archetypeOf } from '../public/js/route/suggest.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const bench = JSON.parse(fs.readFileSync(path.join(root, 'tests', 'bench', 'kinds-benchmark.json'), 'utf8'));
const text = (g) => `a game like ${g.title}`;

export function score(games, picks) {
  let right = 0, good = 0, none = 0;
  games.forEach((g, i) => { if (!picks[i]) none += 1; if (picks[i] === g.v2) { right += 1; if (g.v2Fit === 'good') good += 1; } });
  const pct = (n) => Math.round((1000 * n) / games.length) / 10;
  return { games: games.length, right, rightPct: pct(right), good, goodPct: pct(good), none };
}

/** The keyword matcher over every benchmark game. */
export function wordsMatch(games = bench.games) {
  return score(games, games.map((g) => (archetypeOf(text(g)) || {}).id || null));
}

/** The AI matcher (first reading of the description only), 8 at a time. */
export async function aiMatch(games = bench.games) {
  const D = await import('../server/describe-answers.mjs');
  const R = await import('../server/describe-read.mjs');
  const G = await import('../server/genmedia.mjs');
  const qdata = D.loadQuestions();
  const cfg = G.genmediaConfig(process.env, 'fast');
  if (!cfg.ready) throw new Error('no AI provider is set up in this environment');
  const picks = new Array(games.length).fill(null);
  let next = 0, fails = 0;
  const worker = async () => {
    while (next < games.length) {
      const i = next++;
      try {
        const reply = await G.callGenMedia({ model: cfg.model, prompt: R.buildReadPrompt(text(games[i]), qdata), maxTokens: 3000, temperature: 0.1, timeoutMs: 30000, reasoning: 'off', application: 'ForgeMVP kinds benchmark' });
        picks[i] = R.acceptRead(G.parseJsonReply(reply), qdata, text(games[i])).kind;
      } catch { fails += 1; }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return { model: cfg.model, fails, ...score(games, picks), picks };
}

if (process.argv[1] && process.argv[1].endsWith('kinds-match.mjs')) {
  const limit = Number((process.argv.find((a, i) => process.argv[i - 1] === '--limit')) || 0);
  const games = limit ? bench.games.slice(0, limit) : bench.games;
  console.log('words', JSON.stringify(wordsMatch(games)));
  if (process.argv.includes('--ai')) {
    const { picks, ...r } = await aiMatch(games);
    console.log('ai', JSON.stringify(r));
    fs.mkdirSync(path.join(root, '.local'), { recursive: true });
    fs.writeFileSync(path.join(root, '.local', 'kinds-match-ai.json'), JSON.stringify(games.map((g, i) => ({ title: g.title, want: g.v2, got: picks[i] }))));
  }
}
