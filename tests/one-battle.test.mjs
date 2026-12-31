/**
 * "You fight them one battle at a time" (2026-12-31, the owner: "a lot of these seem to be based around AI, which moves around a 3D world. In something
 * like Slay the Spire, we have sort of fight one battle after another"): an answer of its own to "Are there characters the computer controls?", what Forge
 * guesses for the kinds that work this way, and a document that asks for turns and moves instead of roaming and pathfinding.
 *
 * Run:  node tests/one-battle.test.mjs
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
const W = await import('../public/js/guide/walk.js');
const { KINDS } = await import('../public/js/route/kinds.js');
const { JOBS, TURN_JOBS, doesOf, jobFor } = await import('../public/js/enemy-jobs.js');
const { ownFactsText, ownGame } = await import('../public/js/own-game.js');
const { sheetAsk } = await import('../public/js/doc-front.js');
const { rulesFor } = await import('../public/js/gdd-check.js');
const { buildMobIdeasPrompt } = await import('../server/enemy-kinds.mjs');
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
const foes = (a) => [V.v2Resolve(arch, a).effective.enemies].flat();
function docOf(a) {
  const state = createState();
  state.design.route = a;
  Object.assign(state.design, { desc: a.desc, playsLike: a.playsLike });
  state.design.walk = { mobs: [{ title: 'Wolves', text: 'Lean wolves with thick coats and pale eyes, one a little bigger than the rest.', does: 'Circle you, then bite from the side', job: 'fast', kind: 'wolves' }, { title: 'Bone clerk', text: 'A thin clerk made of bones, with a stamp in each hand.', does: 'Stamps your cards so they cost more', job: 'grunt' }] };
  applyRouteToState(state, dataset);
  const record = recordFromState(state), own = ownGame(record, dataset);
  const doc = buildProDocument({ dataset, lib, record, mobs: W.mobsOf(state) });
  return { state, record, own, doc, text: JSON.stringify(doc.sections) };
}

test('the answer is there, says what it means, and asks for turns and not for finding a way', () => {
  const q = arch.qdata.questions.find((x) => x.id === 'enemies'), x = q.answers.find((o) => o.id === 'battles');
  assert.equal(x.label, 'You fight them one battle at a time');
  assert.equal(x.help, "They wait in each battle and take their turn, like Slay the Spire or Pokémon. They don't roam around.");
  assert.ok(q.multi, 'a game can have both');
  const r = V.v2Resolve(arch, described('Slay the Spire'));
  assert.ok(r.modules.includes('turns') && r.modules.includes('encounters'));
  assert.ok(!r.modules.includes('pathfinding'));
});

test('the kinds that go battle by battle start with it, and never with chasing; the others keep what they had', () => {
  const of = (id) => (/; enemies=([a-z+-]+)/.exec(KINDS.find((k) => k.id === id).sheet) || [])[1].split('+');
  for (const id of ['deckbuilder', 'jrpg', 'monster-collector', 'auto-battler', 'hero-collector', 'tactics-rpg']) assert.ok(of(id).includes('battles') && !of(id).includes('chase'), id);
  for (const k of KINDS) if (/enemies=[a-z+-]*battles/.test(k.sheet)) assert.match(k.sheet, /time=[a-z+-]*turns/, `${k.id} goes in turns`);
  for (const id of ['action-roguelike', 'soulslike', 'survivors-like', 'classic-roguelike', 'solo-shooter']) assert.ok(of(id).includes('chase') && !of(id).includes('battles'), id);
  assert.deepEqual(foes(described('Slay the Spire')), ['battles']);
  assert.deepEqual(foes(described('Balatro')), ['none'], 'points to beat, and nobody to fight');
  assert.deepEqual(foes(described('Hearthstone')), ['rivals']);
});

test('a reading of "chase" for a game of battles is put right, but not where they wrote that enemies walk about', () => {
  const read = (over) => reading({ kind: 'monster-collector', pack: 'story-rpg', games: ['Pokemon'], answers: { enemies: ['chase'], arrivals: ['placed'], time: ['realtime', 'turns'] }, conf: { enemies: 'said' }, ...over });
  assert.deepEqual(foes(described('Pokemon', 'You catch bugs in a garden and battle them', read())), ['battles']);
  assert.ok(foes(described('Pokemon', 'Wild bugs roam the garden and chase you, then a battle starts', read())).includes('chase'));
  assert.ok(foes(described('Hades', 'You fight monsters', reading({ kind: 'action-roguelike', pack: 'action-roguelike', games: ['Hades'], answers: { enemies: ['chase'] } }))).includes('chase'));
});

test('a game from before keeps its answers', () => {
  const a = described('Slay the Spire');
  delete a.v2.battles;
  a.v2.answers.enemies = ['none'];
  assert.deepEqual(foes(V.settleRoute(arch, a)), ['none']);
  a.v2.answers.enemies = ['chase'];
  assert.deepEqual(foes(V.settleRoute(arch, a)), ['chase']);
});

test('they are somebody to fight: the page of enemies comes, and one against one it is a rival', () => {
  assert.equal(W.foeOf(arch, { route: described('Slay the Spire') }).role, 'enemy');
  assert.equal(W.foeOf(arch, { route: described('Teamfight Tactics') }).role, 'rival');
  assert.equal(W.battlesIn(arch, { route: described('Slay the Spire') }), true);
  assert.equal(W.battlesIn(arch, { route: described('Hades') }), false);
});

test('the document says how a battle goes, and has nobody walking, chasing or finding a way', () => {
  const { own, doc, text } = docOf(described('Slay the Spire', 'You fight monsters with a deck of cards'));
  assert.ok(own.battles && !own.roams);
  const how = doc.sections.flatMap((s) => s.blocks).find((b) => b.title === 'How a battle goes');
  assert.deepEqual(how.items.map((x) => x.title), ['Who takes turns', 'How an opponent picks its move', 'Do players see it coming', 'What they do not need']);
  const table = doc.sections.find((s) => s.id === 'enemies').blocks.find((b) => b.type === 'table');
  assert.deepEqual(table.head, ['Enemy', 'Job', 'Takes', 'When it acts', 'How many', 'How it picks its move']);
  assert.doesNotMatch(text, /Circle you|Walking pace|Faster than the player|Walks at the player|dashes in a straight line/);
  assert.match(text, /[Hh]its twice in one turn/);
  assert.match(text, /stamps your cards so they cost more/, 'their own words stay');
  assert.match(ownFactsText(own), /one battle at a time\. The opponents stand in the battle and take their turn.*never write movement, pathfinding/);
});

test('an action game has the numbers for a world it moves in, as before', () => {
  const { own, doc, text } = docOf(described('Hades', 'You fight monsters with a sword'));
  assert.ok(!own.battles);
  assert.doesNotMatch(text, /How a battle goes/);
  assert.deepEqual(doc.sections.find((s) => s.id === 'enemies').blocks.find((b) => b.type === 'table').head[3], 'Speed');
  assert.match(text, /[Cc]ircle you, then bite/);
});

test('lines of the AI that send them roaming are taken out, unless the game has both', () => {
  const bad = (own, t) => rulesFor(own, { route: {} }).some((f) => f(t));
  const own = (roams) => ({ said: {}, battles: true, roams, noFoes: false });
  for (const t of ['Enemies roam the corridors between fights.', 'Monsters chase the player on sight.', 'Set patrol routes for the guards.']) { assert.ok(bad(own(false), t), t); assert.ok(!bad(own(true), t), t); }
  for (const t of ['Each enemy shows its next move.', 'Enemies never chase the player.', 'The player roams the map and picks the next battle.']) assert.ok(!bad(own(false), t), t);
});

test('every job has its version for a battle, and the AI is told how these fights go', () => {
  assert.deepEqual(Object.keys(TURN_JOBS), Object.keys(JOBS));
  for (const [id, j] of Object.entries(TURN_JOBS)) { for (const k of ['does', 'health', 'acts', 'many', 'build']) assert.ok(j[k], `${id}.${k}`); assert.doesNotMatch(Object.values(j).join(' '), /\b(?:walk|run|dash|chase|doorway|room)\w*\b/i, id); }
  assert.equal(jobFor('nope', true), null);
  assert.equal(doesOf({ does: 'Barks', job: 'fast' }, true), 'Barks');
  /* What the document's writers are told of each enemy is its turn, not how it walks. */
  const { record } = docOf(described('Slay the Spire', 'A deckbuilder. You fight monsters one after another'));
  const sent = sheetAsk({ ...record, enemies: [{ name: 'Skeletons', kind: 'skeletons', job: 'grunt', does: JOBS.grunt.does }] }, dataset).enemies.join(' ');
  assert.ok(sent.includes(TURN_JOBS.grunt.does) && !sent.includes(JOBS.grunt.does), sent);
  const ask = { hero: 'demons', more: [], themes: [], age: 16 };
  assert.match(buildMobIdeasPrompt({ ...ask, battles: true }), /ONE BATTLE AT A TIME, IN TURNS/);
  assert.doesNotMatch(buildMobIdeasPrompt(ask), /ONE BATTLE AT A TIME/);
  const facts = '- Fights: one battle at a time.';
  assert.match(buildIdeaPrompt({ ...cleanIdeaAsk({ desc: 'cards', facts }), facts }), /Never ask how they find, notice, follow or chase/);
});
