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
import { createDescribeTidy, acceptTidy, buildTidyPrompt } from '../server/describe-tidy.mjs';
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
  assert.equal(E.STEP_TITLE.describe, 'Describe your game');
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
  assert.equal(design.setting, 'haunted-house');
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

test('the tidy call: no AI keeps the words as typed (no error); a mocked DeepSeek reply tidies them', async () => {
  const words = 'a pizza shop game wher you run it with freinds and the oven breaks';
  const none = await createDescribeTidy({ env: {} })({ text: words });
  assert.deepEqual(none, { ok: true, text: words, tidied: false, reason: 'off' });
  assert.deepEqual(await createDescribeTidy({ env: {} })({ text: '   ' }), { ok: false, error: 'Write a few words first.' });

  let sent = null;
  const fetchImpl = async (url, init) => {
    sent = { url, body: JSON.parse(init.body) };
    return { ok: true, json: async () => ({ choices: [{ message: { content: '"A pizza shop game where you run the shop with friends, and the oven keeps breaking."' } }] }) };
  };
  const env = { FORGE_AI_PROVIDER: 'openrouter-deepseek', OPENROUTER_API_KEY: 'test-key-not-real' };
  const out = await createDescribeTidy({ env, fetchImpl })({ text: words });
  assert.equal(out.tidied, true);
  assert.equal(out.text, 'A pizza shop game where you run the shop with friends, and the oven keeps breaking.');
  assert.match(sent.body.messages[0].content, /do NOT add features/, 'the prompt forbids inventing');
  assert.ok(sent.body.messages[0].content.includes(words), 'the creator\'s words are what is sent');
  assert.ok(!JSON.stringify(sent.body).includes('test-key-not-real'), 'the key is only in the header');
});

test('an AI error, an empty reply or a reply that has grown a lot all fall back to the typed words', async () => {
  const words = 'a farming game with cows';
  const env = { FORGE_AI_PROVIDER: 'openrouter-deepseek', OPENROUTER_API_KEY: 'test-key-not-real' };
  const boom = async () => { throw new Error('network down'); };
  assert.deepEqual(await createDescribeTidy({ env, fetchImpl: boom })({ text: words }), { ok: true, text: words, tidied: false, reason: 'failed' });
  const empty = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: '' } }] }) });
  assert.equal((await createDescribeTidy({ env, fetchImpl: empty })({ text: words })).tidied, false);
  const long = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: 'x'.repeat(2000) } }] }) });
  assert.equal((await createDescribeTidy({ env, fetchImpl: long })({ text: words })).tidied, false, 'a reply far longer than the input is not used');
  assert.equal(acceptTidy('short', ''), null);
  assert.match(buildTidyPrompt('hi'), /Creator's words:\nhi$/);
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
  const { acceptAnswers, buildAnswersPrompt, createDescribeAnswers, loadQuestions } = await import('../server/describe-answers.mjs');
  const qdata = loadQuestions();
  const prompt = buildAnswersPrompt('Like Slay the Spire', qdata);
  assert.match(prompt, /failure: What happens when a player fails or dies\?/);
  assert.ok(!/\nplatform: /.test(prompt), 'no question a Fortnite island has no choice about');
  const got = acceptAnswers({ failure: 'run-over', activity: ['cards', 'fight', 'nonsense'], session: 'forever', platform: 'pc', pack: 'card-game', bogus: 'x' }, qdata);
  assert.deepEqual(got, { answers: { failure: 'run-over', activity: ['cards', 'fight'] }, pack: 'card-game', kind: 'card-game', why: {}, sure: [], game: null, packSure: false });
  /* 2026-12-21: the AI picks a kind of game (route/kinds.js), and its pack comes with it. */
  assert.match(prompt, /soulslike = Soulslike: /);
  const k = acceptAnswers({ kind: 'soulslike', pack: 'racing' }, qdata);
  assert.equal(k.kind, 'soulslike');
  assert.equal(k.pack, 'action-rpg');
  assert.equal(acceptAnswers({ kind: 'no-such-kind' }, qdata).kind, null);
  const off = await createDescribeAnswers({ env: {} })({ text: 'A card game' });
  assert.deepEqual(off, { ok: true, answers: {}, pack: null, kind: null, guessed: false, reason: 'off' });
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
  assert.match(screen, /describeUse\(words, \{ skip: !words \}\)/, 'Next saves the typed words, or skips when the box is empty');
  assert.doesNotMatch(app, /describeTidy/, 'the app no longer calls the tidy action');
});

test('a named game the first reading answered thinly is filled from what the AI knows of it', async () => {
  const D = await import('../server/describe-answers.mjs');
  const got = { answers: { view: 'first-person' }, pack: 'team-shooter', why: { view: 'Known from Doom' }, sure: ['view'], game: 'Doom', packSure: true };
  const merged = D.mergeGameFacts(got, { answers: { players: ['solo'], carry: ['nothing'], view: 'third-person', enemies: ['chase'] }, pack: 'solo-shooter' }, 'Doom');
  assert.equal(merged.answers.view, 'first-person', 'the first reading stands');
  assert.deepEqual(merged.answers.players, ['solo']);
  assert.ok(merged.sure.includes('players') && merged.sure.includes('enemies'));
  /* 2026-12-21 (Edward: "why can't we have these questions automatically answered as well?"): a named game's "nothing" is known
   * (Doom carries nothing between runs), so it is a tile, not a question. */
  assert.ok(merged.sure.includes('carry'), 'a named game\'s "nothing" is known');
  assert.equal(merged.pack, 'solo-shooter', 'a team shooter guess gives way to the game\'s own kind');
  assert.match(D.buildGamePrompt('Doom', D.loadQuestions()), /never a team shooter/);
  /* An answer the first reading only guessed (no quote) gives way to the game's own. */
  const guessed = D.mergeGameFacts({ answers: { timeControl: 'pause' }, why: {}, sure: [], game: 'Doom' }, { answers: { timeControl: 'none' } }, 'Doom');
  assert.equal(guessed.answers.timeControl, 'none');
  assert.ok(guessed.sure.includes('timeControl'));
});

test('a game name the page sends counts only when the description names it', async () => {
  const D = await import('../server/describe-answers.mjs');
  assert.equal(D.namedIn('Doom', 'Doom clone with updated graphics'), 'Doom');
  assert.equal(D.namedIn('Fall Guys', 'A Fall Guys-like party game'), 'Fall Guys');
  assert.equal(D.namedIn('Doom', 'a cosy farming game'), '');
  assert.equal(D.namedIn('', 'Doom clone'), '');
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
