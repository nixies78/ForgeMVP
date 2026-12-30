/**
 * The gameplay question route inside the guide (2026-12-07): how its answers become the game type, the type's answers and the
 * shape; that the design record, a share link and the document all carry it; that Back and the start of the flow lead into it;
 * and that a design with no route (the randomiser, the chat, an older link) is untouched.
 *
 * Run:  node tests/route-guide.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { emptyRecord, applyDefaults, missingSteps, nextStep, recordToQuery, recordFromQuery, VALUE_LABELS } from '../public/js/design-record.js';
import { buildGddDocument } from '../public/js/gdd-document.js';
import { createState, recordFromState, applyRecordToState, nextDesignStep, predecessor, routeSteps, routeStepOf, trailFor, progressFor } from '../public/js/guide/state.js';
import { parseHash, toHash } from '../public/js/guide/router.js';
import { applyRouteToState, newRoute, RouteEngine as E, RouteData as D, connectRoute } from '../public/js/route/apply.js';
import WALKS from './route-walks.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
connectRoute(dataset);

/** A route built from one of the lab's scripted walks. */
function walk(name) {
  const w = WALKS.find((x) => x.name.includes(name));
  const a = newRoute();
  a.band = w.band;
  a.age = w.age;
  E.selectType(a, w.verb, w.type);
  a.also = {};
  w.also.forEach((k) => (a.also[k] = true));
  a.structure = w.structure;
  E.normalize(a);
  a.progress = {};
  (w.progress || []).forEach((k) => (a.progress[k] = true));
  a.mode = w.mode;
  a.numTeams = w.numTeams || a.numTeams;
  a.teamSize = w.teamSize || a.teamSize;
  a.visit = w.visit;
  E.normalize(a);
  if (w.roundLen) a.roundLen = w.roundLen;
  if (w.phases) a.phases = w.phases;
  E.normalize(a);
  for (const [k, v] of Object.entries(w.q)) {
    a.q[k] = v;
    E.normalize(a);
  }
  return a;
}

function stateWith(route) {
  const state = createState(dataset);
  state.design.route = route;
  return state;
}

test('an empty design starts at the route, not at the category list', () => {
  assert.deepEqual(nextStep(emptyRecord(), dataset), { screen: 'route', qId: null });
  assert.deepEqual(missingSteps(emptyRecord(), dataset).map((m) => m.screen), ['route']);
  assert.ok(!createState(dataset).design.route, 'a fresh session has no route answers');
});

test('the route is one screen with a step in the address, and it counts in the progress bar', () => {
  assert.equal(toHash({ screen: 'route', step: 'players' }), '#/route/players');
  assert.deepEqual(parseHash('#/route/players'), { screen: 'route', step: 'players' });
  assert.deepEqual(parseHash('#/route'), { screen: 'route', step: null });
  const state = createState(dataset);
  state.screen = 'route';
  assert.deepEqual(routeSteps(dataset, state), ['verb', 'describe', 'players', 'age', 'type'], 'five steps until a setup is picked (the description is the second)');
  assert.equal(routeStepOf(dataset, state), 'verb');
  const p1 = progressFor(dataset, state);
  state.design.route = walk('Arena 4v4');
  state.routeStep = 'rules';
  const p2 = progressFor(dataset, state);
  assert.ok(p1 >= 3 && p2 > p1 && p2 < 38, `progress runs from ${p1} to ${p2}, under Camera's 38`);
});

test("finishing the route settles the game type, the type's own answers and the shape", () => {
  const state = stateWith(walk('Arena 4v4'));
  const done = applyRouteToState(state, dataset, lib);
  assert.equal(done.ok, true);
  assert.equal(state.gameTypeKey, 'combat_team_elimination');
  assert.equal(state.categoryKey, 'combat');
  const type = dataset.gameTypes[state.gameTypeKey];
  assert.ok(state.answers.length >= 3, "the type's own questions were answered by the route");
  for (const a of state.answers) {
    const q = type.questions.find((x) => x.id === a.qId);
    assert.ok(q && q.options.some((o) => o.value === a.optionValue), `${a.qId}=${a.optionValue} is a real option`);
  }
  assert.equal(state.answers.find((a) => a.qId === 'loadout').optionValue, 'buy', 'the buy-phase answer the route added is a real option of the type');
  const d = state.design;
  assert.equal(d.players, 'teams-against-each-other');
  assert.equal(d.playerCount, '5-10', '2 teams of 4');
  assert.equal(d.session, '15-45-minutes');
  assert.ok(d.picked.players && d.picked.playerCount && d.picked.session, "those cards read as the creator's own picks");
  assert.ok(Object.hasOwn(VALUE_LABELS.win, d.win) && d.confirmed.win, 'how it is won came from the route');
  /* the next page is Camera, as before, and Back from it goes into the route */
  state.screen = 'camera';
  assert.deepEqual(predecessor(dataset, state, lib), { screen: 'route', step: routeSteps(dataset, state).at(-1) });
});

test('every walkthrough lands on a game type of the guide with its questions answered', () => {
  for (const w of WALKS) {
    const state = stateWith(walk(w.name));
    assert.equal(applyRouteToState(state, dataset, lib).ok, true, w.name);
    assert.ok(dataset.gameTypes[state.gameTypeKey], `${w.name} -> ${state.gameTypeKey}`);
    const asked = dataset.gameTypes[state.gameTypeKey].questions.filter((q) => !q.answered_by);
    for (const q of asked) {
      /* a question the route did not carry (a mix of folded types) is asked later by the guide; the rest are answered */
      if (E.questions(state.design.route).some((x) => x.id === q.id)) {
        assert.ok(state.answers.find((x) => x.qId === q.id), `${w.name}: ${q.id} answered`);
      }
    }
  }
});

test('the route travels in the design record, the share link and a saved game', () => {
  const state = stateWith(walk('Doom'));
  applyRouteToState(state, dataset, lib);
  const record = recordFromState(state);
  assert.equal(record.route.verb, 'fight');
  const query = recordToQuery(record);
  const back = recordFromQuery(`?${query}`, { dataset, lib });
  assert.deepEqual(back.record.route, record.route, 'the route comes back from the link unchanged');
  assert.deepEqual(back.ignored, []);
  const other = createState(dataset);
  applyRecordToState(other, back.record, dataset);
  assert.deepEqual(other.design.route, record.route);
  /* a link with a broken or foreign route is ignored, not trusted */
  const bad = recordFromQuery(`?from=guided&route=${encodeURIComponent('{"verb":"nonsense"}')}`, { dataset, lib });
  assert.equal(bad.record.route, null);
  assert.ok(bad.ignored.includes('route'));
  assert.equal(recordFromQuery('?from=guided&route=%7Bnot-json', { dataset, lib }).record.route, null);
  /* no route, no parameter */
  assert.ok(!recordToQuery({ ...emptyRecord(), gameTypeKey: 'party_prop_hunt' }).includes('route='));
});

function documentFor(route) {
  const state = stateWith(route);
  if (route) applyRouteToState(state, dataset, lib);
  else state.gameTypeKey = 'party_prop_hunt';
  const record = applyDefaults({ ...recordFromState(state), brandKey: 'original', setting: 'haunted-house', tone: 'tense-then-sudden', experienceLevel: 'beginner', name: 'Test game' }, lib);
  return buildGddDocument({ dataset, lib, record });
}

test('the document has a "How it plays" section from the route, and none without one', () => {
  const doc = documentFor(walk('Scary-not-gory'));
  const sec = doc.sections.find((s) => s.id === 'gameplay');
  assert.ok(sec, 'the section is there');
  assert.equal(sec.title, 'How it plays');
  assert.ok(sec.blocks.length >= 6, 'one list per part of the route summary');
  const text = JSON.stringify(sec.blocks).toLowerCase();
  for (const want of ['age rating: pegi 12', 'spooky', 'no flashing', 'solving']) assert.ok(text.includes(want), `says "${want}"`);
  for (const block of sec.blocks) assert.ok(block.items.length && block.items.every((l) => l.trim()), 'no empty list, no empty line');
  const without = documentFor(null);
  assert.ok(!without.sections.some((s) => s.id === 'gameplay'), 'a design with no route has no such section');
  assert.deepEqual(doc.sections.map((s) => s.number), doc.sections.map((_, i) => i + 1), 'sections are still numbered in order');
});

test('a game that came through the route has no category or type list in its trail', () => {
  const state = stateWith(walk('Pizza'));
  applyRouteToState(state, dataset, lib);
  state.screen = 'camera';
  const trail = trailFor(dataset, state);
  assert.ok(!trail.some((t) => t.href === '#/category' || t.href === '#/gametype'), JSON.stringify(trail));
  assert.ok(trail.some((t) => t.href === '#/route/review' && t.label === 'Your game'), 'their answers, not the nearest setup by name');
});

test('picking a different setup after finishing switches the game type', () => {
  const state = stateWith(walk('Arena 4v4'));
  applyRouteToState(state, dataset, lib);
  const first = state.gameTypeKey;
  const a = state.design.route;
  E.selectType(a, 'fight', 'f_ffa');
  E.normalize(a);
  applyRouteToState(state, dataset, lib);
  assert.notEqual(state.gameTypeKey, first);
  assert.equal(state.gameTypeKey, 'combat_elimination_deathmatch');
  assert.notEqual(nextDesignStep(dataset, state, lib).screen, 'route', 'the route is finished, so the next page is the next part of the guide');
});

test('the questions the route asks use real wording: no "not sure", and the age gates the scare scale', () => {
  const a = newRoute();
  a.verb = 'survive';
  a.band = 'small';
  a.age = 'u10';
  E.selectType(a, 'survive', 's_horror');
  a.also.threat = true;
  E.normalize(a);
  const scare = E.questions(a).find((q) => q.id === 'loop_scare');
  assert.deepEqual(scare.options.map((o) => o.value), ['cosy', 'spooky'], 'under 10: the two gentlest');
  assert.ok(!D.BANDS.filter((b) => !b.hidden).some((b) => /not sure/i.test(b.label)));
});

test("how it is won is the nearest win condition the game type allows, so the guide's own page is not asked twice", () => {
  const state = stateWith(walk('Scary-not-gory'));
  applyRouteToState(state, dataset, lib);
  assert.equal(state.gameTypeKey, 'puzzle_escape_room');
  assert.equal(state.design.win, 'escape', '"finish before time runs out" is an Escape Room\'s escape');
  assert.ok(state.design.confirmed.win);
  const party = stateWith(walk('Party night'));
  applyRouteToState(party, dataset, lib);
  assert.equal(party.design.win, 'most-points', '"most points across all rounds"');
});

test('match or mission length is asked only for games built from matches or missions, and no stale answer stays', () => {
  const mission = walk('Doom');
  assert.ok(E.usesRoundLen(mission), 'a match or mission game asks how long one is');
  /* a setup that is not built from matches or missions: a tycoon */
  const t = newRoute();
  t.band = 'solo';
  t.age = 'u13';
  E.selectType(t, 'build', 'b_tycoon');
  E.normalize(t);
  t.roundLen = '10';
  t.structure = 'matches';
  E.normalize(t);
  assert.ok(!E.usesRoundLen(t), 'a tycoon has no matches or missions, even if "matches" was ticked');
  assert.equal(t.roundLen, null, 'and no stale length is kept');
  assert.ok(!JSON.stringify(E.summary(t)).toLowerCase().includes('each match lasts'));
  /* a match game switched to a no-match one drops its length */
  const m = newRoute();
  m.band = 'small';
  m.age = 'u13';
  E.selectType(m, 'fight', 'f_ffa');
  m.structure = 'matches';
  E.normalize(m);
  m.visit = '60';
  m.roundLen = '10';
  E.normalize(m);
  assert.equal(m.roundLen, '10');
  E.selectType(m, 'build', 'b_tycoon');
  E.normalize(m);
  assert.equal(m.roundLen, null);
});

test('a step with no choice to make is not a step: it is skipped, its answer is kept, and no stale answer is left', () => {
  /* a tycoon fixes the session length itself and has no matches: the session page is skipped entirely */
  const t = newRoute();
  t.band = 'solo';
  t.age = 'u13';
  E.selectType(t, 'build', 'b_tycoon');
  E.normalize(t);
  assert.ok(!E.sessionNeeded(t) && !E.usesRoundLen(t));
  assert.ok(!E.stepsFor(t).includes('session'), 'no session page for a game with nothing to choose there');
  assert.ok(t.visit, 'the session length is still recorded');
  assert.ok(E.summary(t).sections.some((s) => /session/i.test(s.title)), 'and it is in the document');
  /* the steps are all complete and the progress bar counts only the steps that show */
  const state = stateWith(t);
  state.screen = 'route';
  const steps = routeSteps(dataset, state);
  assert.deepEqual(steps, E.stepsFor(t).filter((s) => s !== 'summary'));
  assert.equal(new Set(steps).size, steps.length);
  /* a match game keeps the session page, and asks both blocks */
  const fight = walk('Doom');
  assert.ok(E.sessionNeeded(fight) && E.stepsFor(fight).includes('session'));
  /* going back and changing the setup from the match game to a tycoon drops the match length and the page */
  fight.roundLen = fight.roundLen || '10';
  E.selectType(fight, 'build', 'b_tycoon');
  E.normalize(fight);
  assert.equal(fight.roundLen, null);
  assert.ok(!E.stepsFor(fight).includes('session'));
  /* answers a question already fixes are not asked on the rules page, but still counted */
  const scary = walk('Scary-not-gory');
  const auto = E.questions(scary).filter((q) => q.auto !== undefined);
  for (const q of auto) assert.ok(E.qValue(scary, q) !== undefined, `${q.id} still has its value`);
});
