/**
 * "Describe your game" (2026-12-11): the new route step between "what players do" and "how many players", the tidy call
 * (mocked, and with no AI), and that the creator's words only ever add guesses and never replace a choice.
 *
 * Run:  node tests/describe-step.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { createState, routeSteps, routeStepOf, recordFromState } from '../public/js/guide/state.js';
import { RouteEngine as E, connectRoute, newRoute } from '../public/js/route/apply.js';
import { applyDescribedGuesses, bandFromCount, cleanWords, DESCRIBED_FIELDS, MAX_WORDS } from '../public/js/guide/described.js';
import { buildProDocument } from '../public/js/gdd-pro.js';
import { proMarkdown } from '../public/js/gdd-markdown.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
connectRoute(dataset);

test('the description is the second question of the route, between what players do and how many', () => {
  const a = newRoute();
  assert.deepEqual(E.stepsFor(a).slice(0, 3), ['verb', 'describe', 'players']);
  assert.equal(E.STEP_TITLE.describe, 'How it plays');
  const state = createState(dataset);
  state.screen = 'route';
  state.design.route = Object.assign(newRoute(), { verb: 'fight' });
  assert.equal(routeStepOf(dataset, state), 'describe', 'after the verb, the next unanswered question is the description');
  assert.deepEqual(E.missing(state.design.route, 'describe'), ['a description (or skip it)']);
});

test('skipping, or using the words, completes the step; a game already past the player count is not sent back to it', () => {
  const a = newRoute();
  a.verb = 'fight';
  assert.equal(E.stepComplete(a, 'describe'), false);
  a.descDone = true;
  assert.equal(E.stepComplete(a, 'describe'), true, 'skipped or used');
  const old = newRoute();
  old.verb = 'fight';
  old.band = 'small';
  assert.equal(E.stepComplete(old, 'describe'), true, 'a route saved before this step');
});

test('the words are cleaned and kept within the limit', () => {
  assert.equal(cleanWords('  hello   world \r\n\n\n\nnext '), 'hello world \n\nnext');
  assert.equal(cleanWords(null), '');
  assert.equal(cleanWords('x'.repeat(5000)).length, MAX_WORDS);
});

test('what the words suggest is only ever a guess: nothing chosen, confirmed, picked or already set is replaced', () => {
  const design = {
    camera: 'over-the-shoulder', sure: { tone: true }, confirmed: { world: true }, picked: { session: true },
    controls: null, win: null, setting: null, tone: null, world: null, session: null, players: null, playerCount: null
  };
  const ai = { camera: 'top-down', tone: 'spooky', world: 'arena', session: '5-15-minutes', controls: 'move-and-look', win: 'last-standing', setting: 'haunted-house', players: 'everyone-for-themselves', playerCount: '5-10', gameTypeKey: 'combat_box_fights', name: 'Invented' };
  const route = newRoute();
  const taken = applyDescribedGuesses(design, ai, route);
  assert.equal(design.camera, 'over-the-shoulder', 'a value already set stays');
  assert.equal(design.tone, null, 'a value marked sure stays empty rather than guessed');
  assert.equal(design.world, null, 'a confirmed page is left alone');
  assert.equal(design.session, null, 'a picked card is left alone');
  assert.equal(design.controls, 'move-and-look');
  assert.equal(design.win, 'last-standing');
  assert.equal(design.setting, null, 'where it is set is asked on the design pages');
  assert.equal(design.playerCount, '5-10');
  assert.equal(design.gameTypeKey, undefined, 'the game type is the route\'s to decide');
  assert.equal(design.name, undefined, 'the name is asked later');
  assert.ok(!design.sure.controls && !design.confirmed.controls, 'nothing is marked as the creator\'s own');
  assert.ok(taken.includes('controls') && taken.includes('band') && !taken.includes('camera'));
  assert.equal(route.band, 'lobby', '5 to 10 players is the lobby band');
  assert.equal(route.bandGuess, true, 'and the page says it is a guess');
});

test('a player count the creator already chose in the route is not replaced by a guess', () => {
  const route = newRoute();
  route.band = 'solo';
  applyDescribedGuesses({ sure: {}, confirmed: {} }, { playerCount: '20-50' }, route);
  assert.equal(route.band, 'solo');
  assert.equal(route.bandGuess, false);
  const r2 = newRoute();
  applyDescribedGuesses({ sure: {}, confirmed: { players: true } }, { playerCount: '20-50' }, r2);
  assert.equal(r2.band, null, 'a confirmed players page is final');
});

test('with no AI answer there are no guesses and nothing breaks', () => {
  const design = { sure: {}, confirmed: {} };
  assert.deepEqual(applyDescribedGuesses(design, null, newRoute()), []);
  assert.deepEqual(applyDescribedGuesses(design, 'not an object', newRoute()), []);
  assert.deepEqual(applyDescribedGuesses(design, {}, newRoute()), []);
  assert.ok(DESCRIBED_FIELDS.every((f) => design[f] === undefined));
  assert.equal(bandFromCount('2-4'), 'small');
  assert.equal(bandFromCount('weird'), null);
});

test('the words go into the design record and the document (and its Markdown), under the creator\'s own words', () => {
  const state = createState(dataset);
  state.design.desc = 'You run a tiny pizza shop with friends and the oven keeps breaking.';
  const record = recordFromState(state);
  assert.equal(record.desc, state.design.desc);
  state.gameTypeKey = Object.keys(dataset.gameTypes)[0];
  const doc = buildProDocument({ dataset, lib, record: recordFromState(state), edits: {}, authored: {}, signoff: null, ai: null });
  const exec = doc.sections.find((s) => s.id === 'exec');
  const block = exec.blocks.find((b) => b.title === 'In the creator\'s own words');
  assert.ok(block && block.text.includes('pizza shop'), 'the executive summary carries the words');
  assert.match(proMarkdown(doc), /pizza shop/);
  state.design.desc = '';
  const none = buildProDocument({ dataset, lib, record: recordFromState(state), edits: {}, authored: {}, signoff: null, ai: null });
  assert.ok(!none.sections.find((s) => s.id === 'exec').blocks.some((b) => b.title === 'In the creator\'s own words'), 'no words, no block');
});

test('routeSteps carries the new step for a fresh game', () => {
  const state = createState(dataset);
  state.screen = 'route';
  assert.ok(routeSteps(dataset, state).includes('describe'));
});

test('the description answers the design questions v2: only real answers to real questions survive', async () => {
  const { createDescribeAnswers, loadQuestions } = await import('../server/describe-answers.mjs');
  const { acceptRead, buildReadPrompt } = await import('../server/describe-read.mjs');
  const qdata = loadQuestions();
  const prompt = buildReadPrompt('Like Slay the Spire', qdata);
  assert.match(prompt, /\bfailure\b/);
  assert.match(prompt, /\bsoulslike\b/, 'it is given every kind of game');
  assert.ok(!/\nplatform\b/.test(prompt), 'no question a Fortnite island has no choice about');
  const got = acceptRead({ kind: 'card-game', answers: { failure: 'run-over', activity: ['cards', 'fight', 'nonsense'], session: 'forever', platform: 'pc', bogus: 'x' } }, qdata);
  assert.deepEqual(got.answers, { failure: 'run-over', activity: ['cards', 'fight'] });
  assert.equal(got.kind, 'card-game');
  assert.equal(got.pack, 'card-game');
  assert.equal(got.conf.failure, 'likely', 'no game named: an answer is only likely');
  const k = acceptRead({ kind: 'soulslike' }, qdata);
  assert.equal(k.pack, 'action-rpg', 'its group comes with the kind');
  assert.equal(acceptRead({ kind: 'no-such-kind' }, qdata).kind, null);
  const off = await createDescribeAnswers({ env: {} })({ text: 'A card game' });
  assert.equal(off.ok, true);
  assert.equal(off.reason, 'off');
  assert.deepEqual(off.answers, {});
  assert.equal((await createDescribeAnswers({ env: {} })({ text: '' })).ok, false);
});

test('the describe screen has no "Tidy it up" step: Next uses the words as typed, an empty box skips', async () => {
  const { readFile } = await import('node:fs/promises');
  const route = await readFile(new URL('../public/js/guide/screens/route.js', import.meta.url), 'utf8');
  const app = await readFile(new URL('../public/js/guide/app.js', import.meta.url), 'utf8');
  const screen = route.slice(route.indexOf('  describe({ a, actions })'), route.indexOf('  players({ a, actions })'));
  assert.doesNotMatch(screen, /tidy/i, 'the screen offers no tidy step');
  assert.match(screen, /label: 'Next'/);
  assert.match(screen, /footer: \[skipBtn, nextBtn\]/, 'Next and Skip sit in the step footer, not under the box');
  assert.match(screen, /const none = !words\.like && !words\.text;[\s\S]*describeUse\(words, \{ skip: none, clear: none \}\)/, 'Next saves the typed words, or skips when both boxes are empty');
  assert.doesNotMatch(app, /describeTidy/, 'the app no longer calls the tidy action');
});

test('what the AI remembers of a named game says so, and never counts as the creator\'s words', async () => {
  const { acceptRead } = await import('../server/describe-read.mjs');
  const { loadQuestions } = await import('../server/describe-answers.mjs');
  const qdata = loadQuestions();
  const reply = { games: ['Celeste'], kind: 'platformer', answers: { view: 'side', carry: ['nothing'], players: 'solo' }, said: { view: 'side on' }, unsure: { players: { or: 'couch', why: 'could be either' }, view: { or: 'side' } } };
  const got = acceptRead(reply, qdata, 'a game like Celeste, side on');
  assert.equal(got.game, 'Celeste');
  assert.equal(got.conf.carry, 'game');
  assert.match(got.why.carry, /^From what the AI knows of Celeste/);
  assert.equal(got.conf.view, 'said', 'their words settle it');
  assert.equal(got.conf.players, 'unsure', 'two answers as likely are put to the creator');
  const lost = acceptRead({ ...reply, said: { view: 'top down' } }, qdata, 'a game like Celeste, side on');
  assert.notEqual(lost.conf.view, 'said', 'a quote that is not in the description settles nothing');
});

test('a game counts as named only when the description names it', async () => {
  const { isNamed } = await import('../server/describe-read.mjs');
  assert.ok(isNamed('Doom', 'Doom clone with updated graphics'));
  assert.ok(isNamed('Fall Guys', 'A Fall Guys-like party game'));
  assert.ok(isNamed('Counter-Strike 2', 'a 5v5 counter strike game'));
  assert.ok(isNamed('Overwatch', 'like overwach but cosy'), 'one slip of the finger');
  assert.ok(!isNamed('Doom', 'a cosy farming game'));
  assert.ok(!isNamed('The Legend of Zelda', 'an adventure game with a dragon'), 'a game the words only bring to mind');
  assert.ok(!isNamed('Mario Party', 'something fun, a party with my friends'));
});

test('no kind of game says "pause to think and give orders" unless it is a real-time-with-pause game', async () => {
  const { KINDS } = await import('../public/js/route/kinds.js');
  const pausing = KINDS.filter((k) => /(^|; )timeControl=pause(;|$)/.test(k.sheet)).map((k) => k.id);
  assert.deepEqual(pausing, ['party-crpg']);
  const S = await import('../public/js/route/suggest.js');
  const q = { id: 'timeControl', answers: [{ id: 'none', label: 'No' }, { id: 'pause', label: 'Pause to give orders' }] };
  assert.equal(S.suggestFor(q, 'Doom clone with updated graphics').ids[0], 'none');
  assert.equal((S.suggestFor(q, 'a shooter with a pause menu') || { ids: ['none'] }).ids[0], 'none');
});

test('with the AI off, every game laid out by hand is still settled from its name alone: nothing is asked, and Doom is an 18 set in hell', async () => {
  const V = await import('../public/js/route/v2-route.js');
  const W = await import('../public/js/route/game-worlds.js');
  const arch = { core: await readJson('public/data/architecture/core.json'), qdata: await readJson('public/data/architecture/questions.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
  const { settings, themes } = await readJson('public/data/library/world-lists.json');
  const { styles } = await readJson('public/data/library/looks.json');
  for (const id of Object.keys(arch.sheets).filter((x) => !x.startsWith('_') && !x.endsWith('-claude'))) {
    const w = W.gameWorld(id);
    assert.ok(w && settings[w.setting] && w.themes.every((t) => themes[t]) && w.styles.every((s) => styles[s]), id);
    const a = newRoute();
    a.desc = `${id.replace(/-/g, ' ')} but with better graphics`;
    V.settleDescribed(arch, a, {});
    assert.deepEqual(V.askList(arch, a, {}), [], id);
  }
  const doom = newRoute();
  doom.desc = 'Doom but with updated graphics';
  V.settleDescribed(arch, doom, {});
  assert.deepEqual([doom.age, doom.v2.world.setting, doom.v2.world.sure.setting], ['pegi18', 'hellscape', true]);
  assert.equal(W.gameWorld('zelda-botw', 'Breath of the Wild but in a desert').sure.setting, false, 'somewhere else: only a guess');
});

test('when the AI is off or fails the waiting page stays as a stop, and says so', async () => {
  const V = await import('../public/js/route/v2-route.js');
  const a = newRoute();
  V.v2Of(a).review = { pending: false, stopped: true, ai: 'off' };
  assert.ok(V.guideSteps(null, a).includes('matching'));
  a.v2.review.stopped = false;
  assert.ok(!V.guideSteps(null, a).includes('matching'));
});
