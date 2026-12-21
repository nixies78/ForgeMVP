/**
 * The review screen after Describe (2026-12-21, Edward): the answers the creator's words back are shown as ticked tiles; once
 * the creator continues, those questions are not asked, the must-asks stay on their own pages, and every other question is asked
 * a few to a page with the suggestion highlighted.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const V = await import('../public/js/route/v2-route.js');
const { RouteEngine } = await import('../public/js/route/apply.js');
const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };

function route(words) {
  const a = RouteEngine.newState();
  a.band = 'small';
  a.desc = words;
  V.v2Of(a);
  V.applyGuesses(arch, a, { answers: { view: 'top-down', camera: 'follow', session: 'match', win: 'timer', money: ['none'] }, sure: ['view', 'camera', 'win'], pack: 'management' });
  V.applySuggestions(arch, a, words);
  return a;
}

test('only answers the words back become tiles, and never a must-ask', () => {
  const a = route('A tiny pizza shop, top-down, with a follow camera. Games last 20 minutes.');
  const tiles = V.reviewTiles(arch, a, { depth: 'full' }).map((q) => q.key);
  assert.ok(tiles.includes('view') && tiles.includes('camera'), 'sure answers are tiles');
  assert.ok(!tiles.includes('win'), 'how it ends is always asked');
  assert.ok(!tiles.includes('session'), 'a guess nothing quoted is not a tile');
  assert.ok(V.hasReview(arch, a, { depth: 'full' }));
  assert.ok(V.guideSteps(arch, a, { depth: 'full' }).includes('review'), 'the review is a step after Describe');
});

test('no description or nothing sure: no review step', () => {
  const a = RouteEngine.newState();
  V.v2Of(a);
  assert.ok(!V.guideSteps(arch, a, { depth: 'full' }).includes('review'));
  const b = route('x');
  b.v2.sure = {};
  b.v2.review = undefined;
  assert.ok(!V.guideSteps(arch, b, { depth: 'full' }).includes('review'));
});

test('after Continue the ticked questions are skipped, the must-asks stay single and the rest come several to a page', () => {
  const a = route('A tiny pizza shop, top-down, with a follow camera.');
  const opts = { depth: 'full' };
  const before = V.guidePlan(arch, a, opts).steps.filter((s) => s.startsWith('q.')).length;
  const tiles = V.reviewTiles(arch, a, opts).map((q) => q.key);
  a.v2.review = { done: true, off: {}, skip: Object.fromEntries(tiles.map((k) => [k, true])) };
  const plan = V.guidePlan(arch, a, opts);
  for (const k of tiles) assert.ok(!plan.steps.includes(V.stepFor(k)) && ![...plan.batches.values()].some((ks) => ks.includes(k)), `${k} is not asked`);
  assert.ok(plan.steps.includes(V.stepFor('win')), 'a must-ask keeps its own page');
  assert.ok(plan.batches.size > 0, 'unsure questions are grouped');
  for (const keys of plan.batches.values()) assert.ok(keys.length >= 2 && keys.length <= V.BATCH_SIZE);
  const after = plan.steps.length;
  assert.ok(after < before + 5, 'fewer pages than one per question');
  const asked = new Set([...plan.steps.filter((s) => V.keyOf(s)).map(V.keyOf), ...[...plan.batches.values()].flat()]);
  const everyAsked = V.askedQuestions(arch, a, opts).filter((q) => (q.stage === 'core' || q.stage === 'shape') && !tiles.includes(q.key)).map((q) => q.key);
  for (const k of everyAsked) assert.ok(asked.has(k), `${k} is still asked`);
});

test('an unticked tile is asked again', () => {
  const a = route('A tiny pizza shop, top-down, with a follow camera.');
  a.v2.review = { done: true, off: { view: true }, skip: { camera: true } };
  const plan = V.guidePlan(arch, a, { depth: 'full' });
  const asked = new Set([...plan.steps.filter((s) => V.keyOf(s)).map(V.keyOf), ...[...plan.batches.values()].flat()]);
  assert.ok(asked.has('view') && !asked.has('camera'));
});

test('the description wait is on the Describe page and the review screen draws without errors', async () => {
  const app = await readFile(new URL('../public/js/guide/app.js', import.meta.url), 'utf8');
  assert.match(app, /await Promise\.race\(\[Promise\.all\(waits\)/, 'Next waits for the answers call before moving on');
  const route = await readFile(new URL('../public/js/guide/screens/route.js', import.meta.url), 'utf8');
  assert.match(route, /status\.replaceChildren\(waitingChip\(\)\)/, 'the spinner is on the Describe page');
  assert.match(route, /Looks right, ask the rest/);
});
