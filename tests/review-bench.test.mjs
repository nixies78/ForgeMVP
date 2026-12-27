/**
 * The review-screen benchmark (tools/review-bench.mjs) and its top-100 games (tests/bench/top100.json, 2026-12-21, Edward).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const B = await import('../tools/review-bench.mjs');
const K = await import('../tools/review-bench-keys.mjs');
const { KIND_BY_ID } = await import('../public/js/route/kinds.js');
const top = JSON.parse(await readFile(new URL('./bench/top100.json', import.meta.url), 'utf8'));

test('the top 100: a hundred different games, about a third each console, PC and mobile, every one keyed', () => {
  assert.equal(top.games.length, 100);
  assert.equal(new Set(top.games.map((g) => g.id)).size, 100);
  const by = {};
  for (const g of top.games) by[g.platform] = (by[g.platform] || 0) + 1;
  for (const p of ['console', 'pc', 'mobile']) assert.ok(by[p] >= 30 && by[p] <= 36, `${p}: ${by[p]}`);
  for (const g of top.games) {
    assert.ok(KIND_BY_ID.get(g.key.kind), `${g.id}: a real kind`);
    assert.ok(g.description && g.description.length > 5, `${g.id}: words to type`);
  }
  const shooters = top.games.filter((g) => KIND_BY_ID.get(g.key.kind).family === 'shooters').length;
  assert.ok(shooters <= 15, `a mix of kinds, not ${shooters} shooters`);
  assert.equal(K.TOP100.length, 100);
});

test('the sample keeps every group\'s share', () => {
  const games = [...Array(60)].map((_, i) => ({ id: i, g: i < 30 ? 'a' : i < 50 ? 'b' : 'c' }));
  const s = B.stratified(games, 12, (x) => x.g);
  assert.equal(s.length, 12);
  assert.deepEqual([s.filter((x) => x.g === 'a').length, s.filter((x) => x.g === 'b').length, s.filter((x) => x.g === 'c').length], [6, 4, 2]);
  assert.equal(B.stratified(games, 0, (x) => x.g).length, 60);
});

test('the benchmark works Doom out the way the page does: nothing to ask, and the AI being off is counted', async () => {
  const read = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
  const arch = { qdata: await read('public/data/architecture/questions.json'), core: await read('public/data/architecture/core.json'), sheets: await read('public/data/architecture/question-answers.json') };
  const off = await B.reviewFor('Doom but with updated graphics', { arch, answer: async () => ({ ok: true, reason: 'off' }) });
  assert.equal(off.kind, 'solo-shooter');
  assert.equal(off.asked, 0);
  assert.equal(off.aiFailed, true);
  const rows = B.scoreTiles(off, { kind: 'solo-shooter', players: 'solo', view: 'first-person' });
  for (const t of ['kind', 'players', 'view']) assert.equal(rows.find((r) => r.tile === t).ok, true, t);
});

test('DeepSeek runs only with the benchmark\'s own OpenRouter key; GenMedia runs never carry an OpenRouter key', () => {
  assert.equal(B.modelEnv('deepseek', {}), null);
  const ds = B.modelEnv('deepseek', { FORGE_BENCH_OPENROUTER_KEY: 'test-value', OPENROUTER_API_KEY: 'other' });
  assert.equal(ds.FORGE_AI_PROVIDER, 'openrouter-deepseek');
  assert.equal(ds.OPENROUTER_API_KEY, 'test-value');
  const gm = B.modelEnv('gemini-2.5-flash-lite', { OPENROUTER_API_KEY: 'x', FORGE_AI_PROVIDER: 'openrouter-deepseek' });
  assert.equal(gm.OPENROUTER_API_KEY, undefined);
  assert.equal(gm.FORGE_AI_PROVIDER, undefined);
  assert.equal(gm.FORGE_AI_MODEL, 'gemini-2.5-flash-lite');
});

test('tiles are scored against the key: kind, players (any listed), questions, setting, theme and style', () => {
  const review = {
    v: { playersId: 'solo', answers: { view: 'first-person', activity: ['shoot', 'explore'] } },
    rows: [{ key: 'pack', id: 'solo-shooter', icon: 'pack' }, { key: 'players', icon: 'band' }, { key: 'type', answer: 'Fight computer-controlled enemies', icon: 'gametype' }, { key: 'view', icon: 'v2' }, { key: 'activity', icon: 'v2' }],
    wTiles: [{ key: 'world-setting' }, { key: 'world-theme' }, { key: 'world-style' }],
    world: { setting: 'hellscape', themes: ['demons-and-occult'], styles: ['grounded'] }
  };
  const key = { kind: 'solo-shooter', players: ['solo', 'online-small'], view: 'third-person', activity: ['shoot'], setting: 'hellscape', themes: ['war', 'demons-and-occult'], styles: ['cinematic'] };
  const rows = Object.fromEntries(B.scoreTiles(review, key).map((r) => [r.tile, r.ok]));
  assert.deepEqual(rows, { kind: true, players: true, setup: null, view: false, activity: true, setting: true, theme: true, style: false });
  const s = B.summarise([{ name: 'Doom', platform: 'pc', kindGot: 'solo-shooter', kindWant: 'solo-shooter', asked: 4, rows: B.scoreTiles(review, key) }]);
  assert.equal(s.summary.confidentWrong, 2);
  assert.equal(s.summary.kindMatchRate, 100);
  assert.equal(s.worst.length, 2);
});
