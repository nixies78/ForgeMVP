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
  V.applyGuesses(arch, a, { answers: { view: 'top-down', camera: 'follow', session: 'match', win: 'timer', money: ['none'] }, sure: ['view', 'camera'], pack: 'management' });
  V.applySuggestions(arch, a, words);
  return a;
}

test('only answers the words back become tiles, and never a must-ask', () => {
  const a = route('A tiny pizza shop, top-down, with a follow camera. Games last 20 minutes.');
  const tiles = V.reviewTiles(arch, a, { depth: 'full' }).map((q) => q.key);
  assert.ok(tiles.includes('view') && tiles.includes('camera'), 'sure answers are tiles');
  assert.ok(!tiles.includes('win'), 'how it ends is asked while nothing the creator said settles it');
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
  assert.ok(plan.steps.includes(V.stepFor('win')), 'a question that gets its own page keeps it');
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
  assert.match(route, /Looks right, continue/);
});

test('a named game settles how it ends too: it becomes a tile, not a page', () => {
  const a = route('Doom clone');
  V.applyGuesses(arch, a, { answers: { win: 'finish', failure: 'checkpoint' }, sure: ['win', 'failure'] });
  const tiles = V.reviewTiles(arch, a, { depth: 'full' }).map((q) => q.key);
  assert.ok(tiles.includes('win') && tiles.includes('failure'));
});

test('"Doom clone" names the game, and a solo game is never settled on a team shooter', () => {
  const known = V.knownGame(arch, 'Doom clone with updated graphics');
  assert.equal(known && known.id, 'doom-eternal');
  assert.equal(known.pack, 'solo-shooter');
  const a = RouteEngine.newState();
  a.band = 'solo';
  a.desc = 'Doom clone with updated graphics';
  V.v2Of(a);
  V.applyGuesses(arch, a, { pack: 'team-shooter' });
  V.settlePack(arch, a);
  assert.notEqual(a.v2.pack, 'team-shooter', 'a guess nothing backs follows the answers');
  V.applyGuesses(arch, a, { ...known, why: {}, sure: Object.keys(known.answers), keepSure: true, packSure: true });
  assert.equal(a.v2.pack, 'solo-shooter');
  V.autoSetup(a);
  assert.ok(a.type, 'a named game gets its closest setup, so the setup needs no page');
  assert.ok(V.reviewExtras(arch, a).some((x) => x.key === 'pack') && V.reviewExtras(arch, a).some((x) => x.key === 'type'));
  a.v2.review = { done: true, off: {}, skip: { pack: true, type: true, players: true } };
  const steps = V.guideSteps(arch, a, { depth: 'full' });
  assert.ok(!steps.includes('pack') && !steps.includes('type') && !steps.includes('players'));
});

test('the server counts what the AI knows of a named game as sure, only when the game is named in the description', async () => {
  const { acceptAnswers, loadQuestions } = await import('../server/describe-answers.mjs');
  const qd = loadQuestions();
  const reply = { view: 'first-person', activity: ['shoot'], pack: 'solo-shooter', game: { name: 'Doom', quote: 'Doom clone' }, fromGame: ['view', 'activity'] };
  const yes = acceptAnswers(reply, qd, 'A Doom clone with updated graphics');
  assert.deepEqual(yes.sure.sort(), ['activity', 'view']);
  assert.equal(yes.packSure, true);
  assert.match(yes.why.view, /Doom/);
  const no = acceptAnswers(reply, qd, 'A cooking game');
  assert.deepEqual(no.sure, []);
  assert.equal(no.packSure, false);
});

test('"nothing" is dropped from a list that has something else, and a named game becomes the first game to compare with', async () => {
  const a = RouteEngine.newState();
  a.band = 'small';
  V.v2Of(a);
  V.applyGuesses(arch, a, { answers: { carry: ['nothing', 'unlocks'] } });
  assert.deepEqual(a.v2.answers.carry, ['unlocks']);
  const { defaultSimilar } = await import('../public/js/business/engine.js');
  const lib = await readJson('public/data/library/business.json');
  const dataset = { gameTypes: { x: { category: 'c' } } };
  const names = defaultSimilar({ gameTypeKey: 'x', namedGame: 'Doom' }, dataset, { business: lib });
  assert.equal(names[0], 'Doom');
});

test('Doom as Edward typed it is the Doom sheet, the AI\'s "Doom" finds it too, and one player is never a team shooter', () => {
  assert.equal((V.knownGame(arch, 'doom but with updated grpahics') || {}).id, 'doom-eternal');
  assert.equal((V.knownGameByName(arch, 'Doom') || {}).id, 'doom-eternal');
  assert.equal(V.knownGameByName(arch, 'Some Unknown Game'), null);
  const a = RouteEngine.newState();
  V.v2Of(a);
  V.applyGuesses(arch, a, { answers: { players: ['solo'] }, pack: 'team-shooter', sure: ['players'], packSure: true });
  assert.notEqual(a.v2.pack, 'team-shooter');
  const known = V.knownGame(arch, 'doom but with updated grpahics');
  const b = RouteEngine.newState();
  V.v2Of(b);
  V.applyGuesses(arch, b, { ...known, sure: Object.keys(known.answers), keepSure: true, packSure: true });
  assert.equal(b.v2.pack, 'solo-shooter');
  assert.ok(b.v2.sure.players && b.v2.playersId === 'solo', 'the player count is a tile, not a question');
  assert.ok(V.reviewTiles(arch, b, { depth: 'full' }).length >= 8, 'a named game fills the review screen');
});

test('every review tile has a picture: setups, kinds of game and every core answer', async () => {
  const fs = await import('node:fs');
  const here = (p) => new URL(`../public/${p}`, import.meta.url);
  for (const ids of Object.values(V.PACK_SETUPS)) for (const id of ids) {
    const s = V.setupOf(id);
    assert.ok(fs.existsSync(here(`concepts/_media/gametype-icons/types/t-${s.t.maps[0]}.webp`)), `setup ${id}`);
  }
  for (const p of arch.qdata.packs) assert.ok(fs.existsSync(here(`concepts/_media/choice-icons/route/q-${p.id}.webp`)), `pack ${p.id}`);
  for (const q of arch.qdata.questions) for (const x of q.answers) assert.ok(fs.existsSync(here(`concepts/_media/choice-icons/route/u-${q.id}-${x.id}.webp`)), `${q.id}-${x.id}`);
  const a = RouteEngine.newState();
  a.band = 'solo';
  V.v2Of(a);
  V.applyGuesses(arch, a, { answers: { players: ['solo'] }, pack: 'action-rpg', sure: ['players'], packSure: true });
  V.autoSetup(a);
  const type = V.reviewExtras(arch, a).find((x) => x.key === 'type');
  assert.ok(type && type.iconKind === 'gametype' && type.id, 'the Fortnite setup tile has its game type picture');
});

test('Doom gets the solo fight-computer-enemies setup, not the quest RPG one', () => {
  const known = V.knownGame(arch, 'doom but with updated grpahics');
  assert.equal(known.setup, 'f_pve');
  const a = RouteEngine.newState();
  V.v2Of(a);
  V.applyGuesses(arch, a, { ...known, sure: Object.keys(known.answers), keepSure: true, packSure: true });
  RouteEngine.normalize(a);
  V.autoSetup(a, known.setup);
  assert.equal(a.type, 'f_pve');
});

/* 2026-12-21: every shooter word used to mean Team shooter, so Doom was called a team game. */
test('a single-player shooter has its own kind: Doom and solo FPS words pick it, team words still pick the team shooter', async () => {
  const { archetypeOf } = await import('../public/js/route/suggest.js');
  for (const t of ['doom but with updated grpahics', 'a single player fps with demons', 'wolfenstein in space', 'a solo fps campaign']) assert.equal(archetypeOf(t).pack, 'solo-shooter', t);
  for (const t of ['a shooter like counter strike', 'a 5v5 team fps']) assert.equal(archetypeOf(t).pack, 'team-shooter', t);
  assert.equal(V.knownGame(arch, 'doom but with updated grpahics').pack, 'solo-shooter');
  assert.equal(V.PACK_SETUPS['solo-shooter'][0], 'f_pve', 'its closest Fortnite setup is fighting computer enemies');
});

test('a named game played together takes the player count the words ask for, not the sheet\'s first (solo)', () => {
  for (const [text, want] of [['A chaotic co-op cooking game like Overcooked where friends run a kitchen together', 'couch'], ['A co-op ghost hunting horror game for up to four players like Phasmophobia', 'online-small'], ['a game like Phasmophobia', 'solo']]) {
    const known = V.knownGame(arch, text);
    const a = RouteEngine.newState();
    a.desc = text;
    V.v2Of(a);
    V.applyGuesses(arch, a, { ...known, sure: Object.keys(known.answers), keepSure: true, packSure: true });
    assert.equal(a.v2.playersId, want, text);
  }
});

test('"Update from my description" starts from the new words: a Doom run then "slay the spire" is a deckbuilder, not a shooter', () => {
  const a = RouteEngine.newState();
  a.desc = 'Doom clone with updated graphics';
  V.v2Of(a);
  const doom = V.knownGame(arch, a.desc);
  V.applyGuesses(arch, a, { ...doom, sure: Object.keys(doom.answers), packSure: true });
  V.autoSetup(a, doom.setup);
  const v = a.v2;
  assert.equal(v.pack, 'solo-shooter');
  /* "Looks right, continue": the ticked tiles become the creator's (as the review screen's keep does). */
  v.review = { done: true, off: {}, skip: { pack: true, type: true, view: true } };
  delete v.guessed.pack;
  delete v.guessed.view;
  v.answers.timeControl = 'none'; // answered on a question page of their own: stays
  V.forgetDescribed(a);
  assert.equal(v.pack, null, 'the kind the old words set is gone');
  assert.equal(a.type, null, 'and its Fortnite setup');
  assert.equal(v.answers.view, undefined, 'and a tile kept from them');
  assert.equal(v.answers.timeControl, 'none', 'an answer the creator picked stays');
  const sts = V.knownGame(arch, 'slay the spire but with updated grpahics');
  V.applyGuesses(arch, a, { ...sts, sure: Object.keys(sts.answers), packSure: true });
  assert.equal(V.kindOf(a).id, 'deckbuilder');
});

test('the kind of game is a normal tile on the review screen (no panel, no "Change the kind")', async () => {
  const src = await readFile(new URL('../public/js/guide/screens/route.js', import.meta.url), 'utf8');
  assert.ok(!/kindPanel|Change the kind/.test(src));
  const a = RouteEngine.newState();
  a.desc = 'slay the spire';
  V.v2Of(a);
  const sts = V.knownGame(arch, a.desc);
  V.applyGuesses(arch, a, { ...sts, sure: Object.keys(sts.answers), packSure: true });
  const pack = V.reviewExtras(arch, a).find((x) => x.key === 'pack');
  assert.equal(pack.label, 'Kind of game');
  assert.equal(pack.id, 'deckbuilder');
});

test('a kind the AI read from the words is never swapped behind the creator\'s back (PUBG Mobile stayed a battle royale)', () => {
  const a = RouteEngine.newState();
  a.desc = 'PUBG Mobile style battle royale with 100 players';
  V.v2Of(a);
  V.applyGuesses(arch, a, { answers: { view: 'third-person' }, kind: 'battle-royale', sure: [], packSure: false });
  V.applySuggestions(arch, a, a.desc);
  RouteEngine.normalize(a);
  V.settlePack(arch, a);
  assert.equal(V.kindOf(a).id, 'battle-royale');
  assert.ok(!V.reviewExtras(arch, a).some((x) => x.key === 'pack'), 'not sure: no tile, so the kind page asks, with it ready');
});
