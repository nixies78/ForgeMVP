/**
 * What the guide works out from a description, what it still asks, and the review screen (2026-12-27, Edward: "only pick out the ones that
 * we don't know the answers to in order for them to go through manually and select"). The rule is in route/decide.js, the facts that
 * follow from one another in route/facts.js, the screen's rows in route/review.js.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const V = await import('../public/js/route/v2-route.js');
const { RouteEngine, connectRoute } = await import('../public/js/route/apply.js');
const { parseData } = await import('../public/js/guide/data.js');
const { IMPACT, ASK_FROM, MOST_ASKED } = await import('../public/js/route/decide.js');
const { contradictionsIn } = await import('../public/js/route/facts.js');
const { answerRows, reviewAnswers, isGuess } = await import('../public/js/route/review.js');
const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
dataset.arch = arch;
connectRoute(dataset);

/** These words worked out, with the AI's reading (none: the AI is off). */
function settled(text, read = null) {
  const a = RouteEngine.newState();
  a.desc = text;
  V.v2Of(a);
  V.settleDescribed(arch, a, { text, read });
  return a;
}
const asks = (a) => V.askList(arch, a, { depth: 'full' });
const reading = (over = {}) => ({ ok: true, answers: {}, conf: {}, alt: {}, why: {}, facts: {}, games: [], kind: null, pack: null, kindConf: 'likely', otherKinds: [], ...over });
/** The creator's own pick on a page or a tile, as the guide saves it. */
function picks(a, key, set) {
  set(a);
  V.unguess(a, key);
  if (key === 'players') a.bandGuess = false;
  V.markAsked(a, key);
  RouteEngine.normalize(a);
  V.refill(arch, a, key);
}

test('Doom, as Edward typed it: no question at all, and nothing in it is wrong', () => {
  for (const text of ['Doom but with updated graphics', 'doom but with updated grpahics']) {
    const a = settled(text);
    assert.deepEqual(asks(a), [], text);
    const eff = V.v2Resolve(arch, a).effective;
    assert.equal(V.kindOf(a).id, 'solo-shooter');
    assert.equal(a.band, 'solo');
    assert.equal(a.type, 'f_pve');
    assert.deepEqual([].concat(eff.activity), ['shoot'], 'no stealth in Doom');
    assert.notEqual([].concat(eff.world)[0], 'save', 'its world does not last as long as the save file');
    assert.deepEqual(contradictionsIn(eff, { solo: true }), []);
    assert.equal(a.v2.facts.violence, 'graphic');
  }
});

test('where the fights are laid out is one fact: arenas in the levels, whichever page shows it', () => {
  const a = settled('Doom but with updated graphics');
  assert.equal(a.v2.answers['solo-shooter.fights'], 'arenas');
  assert.equal(a.q.arrange, 'f_coopshoot', 'the setup rule follows it');
  assert.ok(!answerRows(arch, a).some((r) => r.key === 'rule.arrange'), 'and it is listed once');
});

test('being a guess is no reason to ask: only a big choice with no answer, or two as likely, is asked', () => {
  const read = reading({ kind: 'platformer', pack: 'platformer', answers: { players: 'solo', view: 'side', win: 'finish', save: 'checkpoint' }, conf: { players: 'likely', view: 'likely', win: 'likely', save: 'unsure' }, alt: { save: 'anytime' } });
  const text = 'A side-scrolling platform game about a lost robot climbing a frozen lighthouse to relight it';
  assert.deepEqual(asks(settled(text, read)), [], 'likely answers and a small doubt (saving) are not asked');
  const torn = settled(text, reading({ ...read, conf: { ...read.conf, view: 'unsure' }, alt: { view: 'third-person' } }));
  assert.deepEqual(asks(torn), ['view'], 'two views as likely, and it changes the design: asked');
  for (const k of ['difficulty', 'business', 'session', 'save', 'age']) assert.ok((IMPACT[k] || 0) < ASK_FROM, `${k} is never asked`);
});

test('a vague line asks a handful at most, the kind of game first, and each answer makes the list shorter', () => {
  for (const text of ['a shooting game', 'something fun to play with my friends', 'a scary game', '']) {
    const a = settled(text);
    const first = V.askList(arch, a, { depth: 'full' });
    assert.ok(first.length >= 1 && first.length <= MOST_ASKED, `"${text}": ${first}`);
    assert.equal(first[0], 'pack', text);
  }
  const a = settled('a shooting game');
  picks(a, 'pack', (r) => V.chooseKind(r, 'solo-shooter'));
  assert.deepEqual(asks(a), ['pack'], 'a single-player shooter does not need asking how many play');
  assert.equal(a.band, 'solo');
});

test('two games that do not fit together, and hardly a word on how: the kind is asked; with more words it is not', () => {
  const read = reading({ kind: 'life-sim', pack: 'life-sim', games: ['Doom', 'Stardew Valley'] });
  assert.deepEqual(asks(settled('a game like Doom and Stardew Valley', read)).slice(0, 1), ['pack']);
  const cards = settled('like Hades but the fights are played with cards like Slay the Spire', reading({ kind: 'action-roguelike', pack: 'action-rpg', games: ['Hades', 'Slay the Spire'], answers: { players: 'solo' }, conf: { players: 'game' }, kindConf: 'game' }));
  assert.ok(!asks(cards).includes('pack'));
});

test('an answer the creator gave is never replaced, not by a later reading and not by another answer', () => {
  const a = settled('Doom but with updated graphics');
  picks(a, 'view', (r) => { r.v2.answers.view = 'third-person'; });
  V.settleDescribed(arch, a, { read: reading({ kind: 'solo-shooter', pack: 'solo-shooter', games: ['Doom'], answers: { view: 'first-person' }, conf: { view: 'game' }, kindConf: 'game' }) });
  assert.equal(a.v2.answers.view, 'third-person');
  assert.equal(V.sourceOf(a, 'view'), 'you');
  picks(a, 'players', (r) => { r.band = 'small'; });
  assert.equal(a.v2.answers.view, 'third-person');
  assert.equal(a.band, 'small');
});

test('changing one answer moves what hangs on it: Doom for a lobby is a co-op shooter, marked as a guess', () => {
  const a = settled('Doom but with updated graphics');
  picks(a, 'players', (r) => { r.band = 'lobby'; });
  assert.equal(V.kindOf(a).id, 'coop-shooter');
  assert.equal(V.sourceOf(a, 'pack'), 'fits');
  assert.equal([].concat(V.v2Resolve(arch, a).effective.view)[0], 'first-person', 'what Doom says still stands');
  assert.deepEqual(contradictionsIn(V.v2Resolve(arch, a).effective, { solo: false }), []);
  assert.deepEqual(asks(a), ['players'], 'and nothing new is asked');
});

test('answers that cannot both be true are put right', () => {
  const read = reading({ kind: 'match3', pack: 'board-puzzle', answers: { players: 'solo', sides: 'teams', voting: 'yes', turnOrder: 'alternate' }, conf: { players: 'said', sides: 'likely', voting: 'likely', turnOrder: 'likely' } });
  const a = settled('A single player match three puzzle game with cats and a garden to restore between levels', read);
  assert.deepEqual(contradictionsIn(V.v2Resolve(arch, a).effective, { solo: true }), []);
});

test('the review shows every answer once, says where each came from, and marks the guesses', () => {
  const a = settled('A cosy farming game where you fix up an old island, for two to four friends');
  const { main, groups } = reviewAnswers(arch, a);
  const rows = groups.flatMap((g) => g.rows);
  assert.equal(new Set(rows.map((r) => r.key)).size, rows.length, 'one fact, one row');
  for (const m of main) assert.ok(rows.some((r) => r.key === m.key), `${m.key} is under See all answers too`);
  for (const r of rows) assert.ok(r.answer && r.source, `${r.key} has an answer and a source`);
  /* They said how many, not where: that half of the panel is our guess (tests/play-modes.test.mjs). */
  assert.equal(V.sourceOf(a, 'players'), 'said', 'their own words are not a guess');
  assert.ok(isGuess(rows.find((r) => r.key === 'players')));
  const sofa = settled('A cosy farming game where you fix up an old island, couch co-op for two to four friends');
  assert.ok(!isGuess(reviewAnswers(arch, sofa).main.find((r) => r.key === 'players')), 'both said: no guess');
  assert.ok(rows.filter(isGuess).length > 10, 'what was filled in says so');
  picks(a, 'view', (r) => { r.v2.answers.view = 'isometric'; });
  assert.ok(!isGuess(answerRows(arch, a).find((r) => r.key === 'view')), 'an answer they picked is not a guess');
});

test('every answer on the review can be opened and changed', () => {
  for (const text of ['Doom but with updated graphics', 'a game like Fall Guys', 'a farming game']) {
    const a = settled(text);
    a.v2.review = { done: false, seen: true, pending: false };
    for (const r of answerRows(arch, a)) assert.ok(V.canShow(arch, a, r.step, { depth: 'full' }), `${text}: ${r.key}`);
  }
});

test('the guide waits for the reading on its own screen and leaves the review by one button', async () => {
  const app = await readFile(new URL('../public/js/guide/app.js', import.meta.url), 'utf8');
  assert.match(app, /await Promise\.race\(\[Promise\.all\(waits\)/, 'it never waits for ever');
  const route = await readFile(new URL('../public/js/guide/screens/route.js', import.meta.url), 'utf8');
  assert.match(route, /walkStart/); // into the design walk (2026-12-27), whose last page makes the document
  assert.doesNotMatch(route, /Looks right, continue/);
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
  assert.ok(b.v2.sure.players && b.v2.playersId === 'solo', 'the player count is known, not a question');
  assert.ok(answerRows(arch, b).filter((r) => !isGuess(r)).length >= 8, 'a named game fills the review screen');
});

test('every review tile has a picture: setups, kinds of game and every core answer', async () => {
  const { v2AnswerIconPath } = await import('../public/js/guide/choice-icon.js');
  const fs = await import('node:fs');
  const here = (p) => new URL(`../public/${p}`, import.meta.url);
  for (const ids of Object.values(V.PACK_SETUPS)) for (const id of ids) {
    const s = V.setupOf(id);
    assert.ok(fs.existsSync(here(`concepts/_media/gametype-icons/types/t-${s.t.maps[0]}.webp`)), `setup ${id}`);
  }
  for (const p of arch.qdata.packs) assert.ok(fs.existsSync(here(`concepts/_media/choice-icons/route/q-${p.id}.webp`)), `pack ${p.id}`);
  for (const q of arch.qdata.questions) for (const x of q.answers) assert.ok(fs.existsSync(here(v2AnswerIconPath(q.id, x.id))), `${q.id}-${x.id}`);
  const a = RouteEngine.newState();
  a.band = 'solo';
  V.v2Of(a);
  V.applyGuesses(arch, a, { answers: { players: ['solo'] }, pack: 'action-rpg', sure: ['players'], packSure: true });
  V.autoSetup(a);
  const type = answerRows(arch, a).find((x) => x.key === 'type');
  assert.ok(type && type.icon === 'gametype' && type.id, 'the Fortnite setup tile has its game type picture');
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

test('a kind the AI read from the words is never swapped behind the creator\'s back (PUBG Mobile stayed a battle royale)', () => {
  const a = RouteEngine.newState();
  a.desc = 'PUBG Mobile style battle royale with 100 players';
  V.v2Of(a);
  V.applyGuesses(arch, a, { answers: { view: 'third-person' }, kind: 'battle-royale', sure: [], packSure: false });
  V.applySuggestions(arch, a, a.desc);
  RouteEngine.normalize(a);
  V.settlePack(arch, a);
  assert.equal(V.kindOf(a).id, 'battle-royale');
});
