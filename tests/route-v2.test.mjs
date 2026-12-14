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
import { createState, recordFromState, routeSteps, routeStepOf, routeStepDone } from '../public/js/guide/state.js';
import { applyRouteToState, looksLikeRoute, routeSummary, RouteEngine as E, RouteData as D, connectRoute } from '../public/js/route/apply.js';
import { recordToQuery, recordFromQuery } from '../public/js/design-record.js';
import * as V from '../public/js/route/v2-route.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json') };
dataset.arch = arch;
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
connectRoute(dataset);

/** Walk the route the way a creator would, taking the usual answer (or the first) at every step. Returns the steps walked. */
function walk(state, { band = 'lobby', pack = null } = {}) {
  const walked = [];
  for (let guard = 0; guard < 100; guard++) {
    const step = routeStepOf(dataset, state);
    if (routeStepDone(dataset, state, step)) break;
    const a = state.design.route;
    walked.push(step);
    const key = V.keyOf(step);
    if (step === 'describe') a.descDone = true;
    else if (step === 'players') a.band = band;
    else if (step === 'age') a.age = 'pegi12';
    else if (key) {
      const q = V.v2Question(arch, a, key);
      const pick = q.default || q.answers[0].id;
      a.v2.answers[key] = q.multi ? [pick] : pick;
    } else if (step === 'pack') V.choosePack(a, pack || (V.packChoices(arch, a).top[0] || { id: 'none' }).id);
    else if (step === 'type') V.chooseSetup(a, V.setupChoices(a).list[0].t.id);
    else if (step === 'who') a.mode = a.mode || E.allowedModes(a)[0];
    else if (step === 'phases') a.phases = D.PHASES[0][0];
    else if (step === 'rules') {
      for (const q of E.questions(a)) if (q.auto === undefined && !q.optional && !q.text && a.q[q.id] === undefined) a.q[q.id] = q.multi ? [q.options[0].value] : q.options[0].value;
    } else assert.fail(`no way to answer step ${step}`);
    E.normalize(a);
    V.settleRoute(arch, a);
  }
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

test('the project scope decides how deep the questions go: a jam asks the fewest, a production the most', () => {
  const counts = {};
  for (const [purpose, depth] of [['jam', 'sketch'], ['fun', 'standard'], ['release', 'full'], ['production', 'production']]) {
    const state = fresh(purpose, depth);
    const walked = walk(state);
    counts[depth] = walked.length;
    assert.equal(walked[0], 'describe', 'the description comes first, after the scope page');
    assert.ok(walked.includes('pack') && walked.includes('type'), `${depth}: the kind of game and the setup are always asked`);
    assert.ok(!walked.some((s) => ['q.players', 'q.platform', 'q.controls', 'q.orientation', 'q.playSpace'].includes(s)), 'nothing a Fortnite island has no choice about');
    const r = applyRouteToState(state, dataset, null);
    assert.equal(r.ok, true, `${depth}: the route reaches a game type`);
    assert.ok(dataset.gameTypes[state.gameTypeKey]);
  }
  assert.ok(counts.sketch <= 14, `a game jam answers a handful of questions (${counts.sketch})`);
  assert.ok(counts.sketch < counts.standard && counts.standard < counts.full && counts.full <= counts.production, JSON.stringify(counts));
});

test('a light purpose is not asked the age rating or the business model', () => {
  const state = fresh('fun', 'full');
  const walked = walk(state);
  assert.ok(!walked.includes('age') && !walked.includes('q.business'));
  const release = fresh('release', 'full');
  const walked2 = walk(release);
  assert.ok(walked2.includes('age') && walked2.includes('q.business'));
});

test('every kind of game reaches a game type, for one player and for a lobby', () => {
  for (const p of arch.qdata.packs) {
    for (const band of ['solo', 'lobby']) {
      const state = fresh('release', 'standard');
      walk(state, { band, pack: p.id });
      const r = applyRouteToState(state, dataset, null);
      assert.equal(r.ok, true, `${p.id} / ${band}`);
      const a = state.design.route;
      if ((V.PACK_SETUPS[p.id] || []).some((id) => E.typeBandOk(V.setupOf(id).t, band))) assert.ok(V.PACK_SETUPS[p.id].includes(a.type), `${p.id} / ${band}: a setup of the pack (${a.type})`);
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
  /* walking on, the guessed pages are already answered */
  const walked = walk(state);
  assert.ok(!walked.includes('q.failure') && !walked.includes('pack'), 'the guessed answers count as answered');
  V.unguess(a, 'failure');
  assert.ok(!V.isGuessed(a, 'failure'));
});
