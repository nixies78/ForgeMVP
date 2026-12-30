/**
 * The design questions v2 inside the guide's route (2026-12-14, public/js/route/v2-route.js): the project's depth decides
 * how many questions are asked, the kind of game (pack) leads to the closest Fortnite setup, and the answers reach the game
 * type, the route's older fields, the design document and the design record.
 *
 * Run:  node tests/route-v2.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { createState, recordFromState, routeAnswers, routeSteps, routeNextStep } from '../public/js/guide/state.js';
import { applyRouteToState, looksLikeRoute, routeSummary, RouteEngine as E, RouteData as D, connectRoute } from '../public/js/route/apply.js';
import { recordToQuery, recordFromQuery } from '../public/js/design-record.js';
import * as V from '../public/js/route/v2-route.js';
import { setupsForKind } from '../public/js/route/kind-setups.js';
import { MOST_ASKED } from '../public/js/route/decide.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json') };
dataset.arch = arch;
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
connectRoute(dataset);

/** Go through the route the way a creator would: `text` (or nothing), then each question still asked, then the review. Returns the steps. */
function walk(state, { arch = dataset.arch, text = '', band = 'lobby', pack = null } = {}) {
  let a = routeAnswers(dataset, state);
  a.desc = text;
  a.descDone = true;
  V.settleDescribed(arch, a, { text });
  a.v2.review = { done: false, seen: false, pending: false };
  const walked = ['describe'];
  for (let guard = 0; guard < 30; guard++) {
    const step = routeNextStep(dataset, state);
    a = routeAnswers(dataset, state);
    if (step === 'review') break;
    assert.ok(!walked.includes(step), `${step} is not asked twice`);
    walked.push(step);
    const key = V.keyOfStep(step);
    if (key === 'pack') V.choosePack(a, pack || (V.packChoices(arch, a).top[0] || { id: 'none' }).id);
    else if (key === 'players') { a.band = band; a.bandGuess = false; }
    else if (key === 'world-setting') a.v2.world = { setting: 'modern-city', picked: true };
    else if (V.keyOf(step)) {
      const q = V.v2Question(arch, a, key);
      const pick = q.default || q.answers[0].id;
      a.v2.answers[key] = q.multi ? [pick] : pick;
    } else assert.fail(`no way to answer step ${step}`);
    V.unguess(a, key);
    V.markAsked(a, key);
    E.normalize(a);
    V.refill(arch, a, key);
  }
  a.v2.review.done = true;
  walked.push('review');
  return walked;
}

function fresh(purpose, depth) {
  const state = createState(dataset);
  state.design.purpose = purpose;
  state.design.depth = depth;
  state.design.confirmed = { depth: true };
  state.design.route = V.v2Of(E.newState()) && Object.assign(E.newState(), { v2: { answers: {}, pack: null } });
  return state;
}

test('every question has a depth tier, and every kind of game leads to real Fortnite setups', () => {
  for (const q of arch.qdata.questions) assert.ok([0, 1, 2, 3].includes(q.tier), `${q.id} has a tier`);
  for (const p of arch.qdata.packs) {
    const setups = V.PACK_SETUPS[p.id];
    assert.ok(setups && setups.length, `${p.id} has setups`);
    for (const id of setups) assert.ok(V.setupOf(id), `${p.id}: ${id} is a route setup`);
  }
  assert.deepEqual(Object.keys(V.PACK_SETUPS).sort(), arch.qdata.packs.map((p) => p.id).sort(), 'no setups for a pack that does not exist');
});

test('however deep the project, only a handful of questions is asked, and the route reaches a game type', () => {
  for (const [purpose, depth] of [['jam', 'sketch'], ['fun', 'standard'], ['release', 'full'], ['production', 'production']]) {
    const state = fresh(purpose, depth);
    const walked = walk(state);
    assert.equal(walked[0], 'describe', 'the description comes first, after the scope page');
    assert.equal(walked.at(-1), 'review', 'the review screen comes last');
    assert.ok(walked.includes('pack'), `${depth}: with nothing written the kind of game is asked`);
    assert.ok(walked.length - 2 <= MOST_ASKED, `${depth}: ${walked.join()}`);
    assert.ok(!walked.some((s) => ['q.players', 'q.platform', 'q.controls', 'q.orientation', 'q.playSpace'].includes(s)), 'nothing a Fortnite island has no choice about');
    const r = applyRouteToState(state, dataset, null);
    assert.equal(r.ok, true, `${depth}: the route reaches a game type`);
    assert.ok(dataset.gameTypes[state.gameTypeKey]);
  }
});

test('the age rating and the business model are never asked: they are answered, and can be changed from the review', () => {
  for (const [purpose, depth] of [['fun', 'full'], ['release', 'full']]) {
    const state = fresh(purpose, depth);
    const walked = walk(state);
    assert.ok(!walked.includes('age') && !walked.includes('q.business'));
    const a = routeAnswers(dataset, state);
    assert.ok(a.age, 'the age rating has an answer');
    assert.ok(V.canShow(arch, a, 'age', { depth }) && V.canShow(arch, a, 'q.business', { depth }));
  }
});

test('every kind of game reaches a game type, for one player and for a lobby', () => {
  for (const p of arch.qdata.packs) {
    for (const band of ['solo', 'lobby']) {
      const state = fresh('release', 'standard');
      walk(state, { band, pack: p.id });
      const r = applyRouteToState(state, dataset, null);
      assert.equal(r.ok, true, `${p.id} / ${band}`);
      const a = state.design.route;
      if ((V.PACK_SETUPS[p.id] || []).some((id) => E.typeBandOk(V.setupOf(id).t, band))) assert.ok(V.PACK_SETUPS[p.id].includes(a.type) || setupsForKind((V.kindOf(a) || {}).id).some((x) => x.id === a.type), `${p.id} / ${band}: a setup of the pack (${a.type})`);
    }
  }
});

test("the answers fill the route's older fields: session, structure, extras, progress and how players play together", () => {
  const state = fresh('release', 'standard');
  const a = state.design.route;
  a.descDone = true;
  a.band = 'lobby';
  Object.assign(a.v2.answers, { sides: 'teams', session: 'match', worldShape: 'arena', activity: ['shoot'], control: 'one', win: ['target'], carry: ['unlocks'], save: 'scores' });
  V.choosePack(a, 'team-shooter');
  V.chooseSetup(a, 'f_team');
  E.normalize(a);
  V.settleRoute(arch, a);
  assert.equal(a.verb, 'fight');
  assert.equal(a.visit, '30');
  assert.equal(a.structure, 'matches');
  assert.equal(a.mode, 'teams');
  assert.ok(Object.keys(a.also).every((k) => E.tickList(a).some((t) => t.id === k)), 'only extras the setup offers');
  assert.ok(a.progress.collect && !a.progress.keep, 'unlocks carry over; nothing else is saved');
  /* changing the kind of game to one that does not have this setup clears it, and the old pack's answers */
  a.v2.answers['team-shooter.x'] = 'y';
  V.choosePack(a, 'racing');
  assert.equal(a.type, null);
  assert.ok(!Object.keys(a.v2.answers).some((k) => k.includes('.')));
});

test('the answers reach the design document and the design record, and travel in a share link', () => {
  const state = fresh('production', 'production');
  walk(state);
  applyRouteToState(state, dataset, null);
  const sum = routeSummary(state.design.route, dataset);
  for (const title of ['Kind of game', 'The basics', 'The shape of the game', 'Systems', 'What it is built from']) assert.ok(sum.sections.some((s) => s.title === title), `the document has "${title}"`);
  assert.match(sum.md, /## Kind of game/);
  const arc = V.architectureOf(arch, state.design.route);
  assert.ok(arc.pack && arc.modules.length > 3 && arc.strategies.length, 'the design record gets the architecture');
  const record = recordFromState(state);
  assert.ok(looksLikeRoute(record.route) && record.route.v2, 'the route with its v2 answers is in the record');
  const back = recordFromQuery(`?${recordToQuery(record)}`, { dataset, lib });
  assert.deepEqual(back.record.route.v2.answers, record.route.v2.answers, 'and in a share link');
  /* a route that has only v2 answers so far is still a route */
  assert.ok(looksLikeRoute({ verb: null, v2: { answers: { session: 'match' }, pack: null } }));
  assert.ok(!looksLikeRoute({ v2: [] }));
});

test('without the architecture data the route asks its own questions, as before', () => {
  const plain = { ...dataset, arch: null };
  const state = createState(plain);
  assert.equal(routeSteps(plain, state)[0], 'verb');
  const withArch = createState(dataset);
  assert.equal(routeSteps(dataset, withArch)[0], 'describe');
});

test('a description that names a known game picks its answers, ticked as guesses the creator can change', async () => {
  const withSheets = { ...arch, sheets: await readJson('public/data/architecture/question-answers.json') };
  const known = V.knownGame(withSheets, 'A deckbuilder roguelike like Slay the Spire, but with pirates.');
  assert.equal(known.id, 'slay-the-spire');
  assert.equal(known.answers.failure, 'run-over');
  assert.ok(known.pack, 'with its kind of game');
  assert.equal(V.knownGame(withSheets, 'A cosy game about a portal to a bakery'), null, 'an everyday word is not a game');
  assert.equal(V.knownGame(withSheets, 'Catch them like Pokemon GO, on a map of your town').id, 'pokemon-go', 'the longest name wins');

  const state = fresh('fun', 'standard');
  const a = state.design.route;
  a.v2.answers.session = 'minutes';
  const taken = V.applyGuesses(withSheets, a, known);
  assert.equal(a.band, 'solo', 'the player count comes from the game');
  assert.equal(a.v2.answers.failure, 'run-over');
  assert.ok(V.isGuessed(a, 'failure') && V.isGuessed(a, 'pack'));
  assert.equal(a.v2.answers.session, 'minutes', "an answer the creator gave is never replaced");
  assert.ok(!taken.includes('session'));
  assert.equal(a.v2.pack, known.pack);
  /* walking on, nothing the game answers is asked */
  const walked = walk(fresh('fun', 'standard'), { arch: withSheets, text: 'like Slay the Spire, but with pirates' });
  assert.deepEqual(walked, ['describe', 'review'], 'nothing: the game says where it is set too (route/game-worlds.js)');
  V.unguess(a, 'failure');
  assert.ok(!V.isGuessed(a, 'failure'));
});
