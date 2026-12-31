/**
 * Who plays with whom, and where (2026-12-31, the owner: "couch co-op gets considerably less players, whereas solo play can get a lot more. So it needs to
 * be a new setting"): Forge fills it in, it shares one panel with how many play, and the mode, the number and the sides never disagree.
 *
 * Run:  node tests/play-modes.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { createState, recordFromState } = await import('../public/js/guide/state.js');
const { buildProDocument } = await import('../public/js/gdd-pro.js');
const { RouteEngine, applyRouteToState, connectRoute } = await import('../public/js/route/apply.js');
const V = await import('../public/js/route/v2-route.js');
const { reviewAnswers, isGuess } = await import('../public/js/route/review.js');
const { modesSaid, modesText, sidesFit } = await import('../public/js/play-modes.js');
const { ownFactsText, ownGame } = await import('../public/js/own-game.js');
const { rulesFor } = await import('../public/js/gdd-check.js');
const { factsToAsk } = await import('../public/js/guide/walk.js');
const { buildIdeaPrompt, cleanIdeaAsk } = await import('../server/idea-questions.mjs');

const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
dataset.arch = arch;
connectRoute(dataset);
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));

const reading = (over) => ({ ok: true, answers: {}, conf: {}, alt: {}, why: {}, facts: {}, games: [], kind: null, pack: null, kindConf: 'likely', otherKinds: [], changed: [], base: null, ...over });
function described(like, desc = '', read = null) {
  const a = RouteEngine.newState();
  Object.assign(a, { playsLike: like, desc });
  V.v2Of(a);
  V.settleDescribed(arch, a, { read });
  return a;
}
const said = (a) => modesText(V.playModes(a).modes);
const side = (a) => [a.v2.answers.sides].flat()[0];
const agrees = (a) => { const { modes } = V.playModes(a); assert.ok(modes.length); assert.equal(modes.join() === 'solo', a.band === 'solo', 'solo only is one player'); assert.ok(sidesFit(side(a), modes), `${side(a)} with ${modes}`); };
/** The page: what is ticked, then Done. */
const choose = (a, modes) => { V.chooseModes(a, modes); V.unguess(a, 'players'); a.bandGuess = false; V.refill(arch, a, 'players'); };
function docOf(a) {
  const state = createState();
  state.design.route = a;
  Object.assign(state.design, { desc: a.desc, playsLike: a.playsLike });
  applyRouteToState(state, dataset);
  const record = recordFromState(state), own = ownGame(record, dataset);
  return { state, record, own, text: JSON.stringify(buildProDocument({ dataset, lib, record }).sections) };
}
const COUCH_RACER = 'A silly racing game for the whole family on the sofa, where you knock each other off the kitchen table';

test('in plain words', () => {
  for (const [modes, text] of [
    [['solo'], 'Solo only'], [['couch-coop'], 'Couch co-op only'], [['solo', 'couch-coop'], 'Solo or couch co-op'], [['online-pvp', 'online-coop'], 'Online only: co-op and PvP'],
    [['couch-coop', 'online-coop'], 'Couch and online co-op'], [['solo', 'couch-versus', 'online-coop'], 'Solo, couch versus or online co-op'], [['nonsense'], '']
  ]) assert.equal(modesText(modes), text);
});

test('Forge fills it in: their words, then the game they named, then the kind of game', () => {
  const spire = described('Slay the Spire', 'climb a tower of card fights');
  assert.equal(said(spire), 'Solo only');
  const racer = described('Mario Kart', COUCH_RACER);
  assert.equal(said(racer), 'Solo or couch versus');
  assert.equal(racer.band, 'small', 'a named game that can be played alone does not make it a game for one');
  assert.equal(V.sourceOf(racer, 'modes'), 'said');
  const two = described('It Takes Two', 'two friends swap powers to get through each room');
  assert.equal(said(two), 'Couch and online co-op');
  assert.equal(V.sourceOf(two, 'modes'), 'game');
  const royale = described('', 'a battle royale on a sinking island', reading({ kind: 'battle-royale', pack: 'battle-royale', answers: { players: ['online-large'], sides: 'ffa' } }));
  assert.equal(said(royale), 'Online PvP only');
  const garden = described('', 'you restore an old walled garden, plant flowers and mend the greenhouse', reading({ kind: 'farm-life', pack: 'cozy-sim', answers: { players: ['solo'] } }));
  assert.ok(V.playModes(garden).guess, 'nothing said: a guess, and marked as one');
  assert.ok(isGuess(reviewAnswers(arch, garden).main.find((x) => x.key === 'players')));
  for (const a of [spire, racer, two, royale, garden]) agrees(a);
});

test('words that only sound like it are not taken for it', () => {
  for (const t of ['run an online shop', 'a cat asleep on the sofa', 'solo with online leaderboards', 'you are a couch potato who must escape']) { const s = modesSaid(t); assert.ok(!s.couch && !s.online, t); }
  assert.equal(modesSaid('no split screen please').couch, false);
  assert.equal(modesSaid('couch co-op only, not online').online, false);
  assert.equal(said(described('Overcooked', 'couch co-op only, not online')), 'Couch co-op only');
});

test('one panel with how many play, and no new step', () => {
  const racer = described('Mario Kart', COUCH_RACER), { main, groups } = reviewAnswers(arch, racer);
  const tiles = main.filter((x) => x.step === 'players');
  assert.deepEqual(tiles.map((x) => [x.label, x.answer]), [['Who plays', 'Solo or couch versus, 2 to 4 players']]);
  assert.ok(!groups.flatMap((g) => g.rows).some((x) => x.key === 'modes'));
  assert.equal(reviewAnswers(arch, described('Slay the Spire')).main.find((x) => x.key === 'players').answer, 'Solo only');
});

test('changing one keeps the others true, and says what changed with it', () => {
  const a = described('', 'a battle royale on a sinking island', reading({ kind: 'battle-royale', pack: 'battle-royale', answers: { players: ['online-large'], sides: 'ffa' } }));
  choose(a, ['couch-versus']);
  assert.equal(a.band, 'small'); assert.match(a.v2.modesNote, /do not fit on one screen/); agrees(a);
  choose(a, ['couch-coop']);
  assert.equal(side(a), 'coop'); agrees(a);
  choose(a, ['solo']);
  assert.equal(a.band, 'solo'); assert.match(a.v2.modesNote, /one player/); agrees(a);
  choose(a, ['solo', 'online-coop']);
  assert.equal(a.band, 'small'); agrees(a);
  assert.equal(V.isFirm(a, 'modes'), true, 'theirs now');
  /* The sides page turns it round. */
  a.v2.answers.sides = 'ffa'; V.unguess(a, 'sides'); V.refill(arch, a, 'sides');
  assert.equal(said(a), 'Solo or online PvP'); agrees(a);
  /* Nothing ticked is no answer. */
  V.chooseModes(a, []); assert.equal(said(a), 'Solo or online PvP');
  /* A crowd stays a crowd online. */
  a.band = 'big'; choose(a, ['online-pvp', 'couch-versus']); assert.equal(a.band, 'big');
});

test('the hidden question about players follows it', () => {
  const a = described('Mario Kart', COUCH_RACER);
  assert.deepEqual(V.v2Answers(a).players, ['solo', 'couch']);
  choose(a, ['online-pvp']);
  assert.deepEqual(V.v2Answers(a).players, ['online-small']);
});

test('a game saved before this opens as it was, with a worked-out answer marked as a guess', () => {
  const a = described('It Takes Two', 'two friends swap powers');
  for (const k of ['modes', 'modesGuess', 'playersAll', 'modesNote']) delete a.v2[k];
  delete a.v2.conf.modes;
  const before = JSON.stringify([a.band, a.v2.answers]);
  V.settleRoute(arch, a);
  assert.equal(JSON.stringify([a.band, a.v2.answers]), before);
  assert.equal(a.v2.modes, undefined, 'nothing is written until they change something');
  const now = V.playModes(a);
  assert.ok(now.guess && now.modes.length); agrees(a);
  /* Its document says so, as a guess; what the AI wrote it from is the same as before, so it is not written again. */
  const { own, text } = docOf(a);
  assert.ok(text.includes(`${own.ways} (a guess)`));
  assert.doesNotMatch(ownFactsText(own), /Ways to play|on one screen/i);
});

test('the document says how it is played on one screen, and has no trouble with connections there', () => {
  const { own, text } = docOf(described('Mario Kart', COUCH_RACER));
  assert.equal(own.ways, 'Solo or couch versus');
  assert.deepEqual([own.couch, own.online], [true, false]);
  assert.match(text, /Playing on one screen/); assert.match(text, /button on theirs/); assert.match(text, /not every island works with it/);
  assert.match(ownFactsText(own), /On one screen: .*second player joins/); assert.match(ownFactsText(own), /never write about lag/);
  const rules = rulesFor(own, { desc: '' }), bad = (t) => rules.some((r) => r(t));
  assert.ok(bad('Lag can ruin a close race.')); assert.ok(bad('Matchmaking puts you with others.')); assert.ok(!bad('Split screen keeps everyone in view.'));
});

test('and nothing about a sofa where nobody shares one', () => {
  const { own, text } = docOf(described('', 'a battle royale on a sinking island', reading({ kind: 'battle-royale', pack: 'battle-royale', answers: { players: ['online-large'], sides: 'ffa' } })));
  assert.equal(own.ways, 'Online PvP only');
  assert.doesNotMatch(text, /Playing on one screen|split screen|second controller/i);
  const rules = rulesFor(own, { desc: '' });
  assert.ok(rules.some((r) => r('A second controller joins with a button.'))); assert.ok(!rules.some((r) => r('Lag can ruin a close fight.')));
  assert.equal(docOf(described('Slay the Spire', 'climb a tower of card fights')).own.ways, 'Solo only');
});

test('a change asked for on the finished document counts too', () => {
  const { record } = docOf(described('It Takes Two', 'two friends swap powers'));
  assert.equal(ownGame({ ...record, changes: ['Make it couch co-op only'] }, dataset).ways, 'Couch co-op only');
  assert.equal(ownGame({ ...record, over: { players: 'One player' } }, dataset).ways, 'Solo only');
});

test('the last questions know it, and are not told a guess as a fact', () => {
  const { own, state } = docOf(described('Mario Kart', COUCH_RACER));
  const prompt = (facts) => buildIdeaPrompt(cleanIdeaAsk({ desc: COUCH_RACER, facts }));
  assert.match(prompt(ownFactsText(own)), /EVERYONE PLAYS ON ONE SCREEN/);
  const facts = factsToAsk(state.design, { ...own, modesGuess: true, said: { ...own.said, players: null } });
  assert.doesNotMatch(facts.replace(/ONLY GUESSES[\s\S]*/, ''), /Ways to play|On one screen/);
});
