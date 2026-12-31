/**
 * "Who do you play as?" and the everyday enemies (2026-12-28, Edward: "we need to specifically ask them who they play as", "the bog standard
 * enemies ... not the big boss"). No network.
 *
 * Run:  node tests/walk-enemies.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { createState, recordFromState, predecessor } = await import('../public/js/guide/state.js');
const { recordToQuery, recordFromQuery } = await import('../public/js/design-record.js');
const { buildProDocument } = await import('../public/js/gdd-pro.js');
const { RouteEngine, connectRoute } = await import('../public/js/route/apply.js');
const { forgetDescribedLook } = await import('../public/js/guide/described.js');
const V = await import('../public/js/route/v2-route.js');
const W = await import('../public/js/guide/walk.js');
const X = await import('../public/js/world-words.js');
const R = await import('../server/world-read.mjs');
const E = await import('../server/enemy-kinds.mjs');
const I = await import('../server/character-ideas.mjs');
const { JOBS } = await import('../public/js/enemy-jobs.js');

const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
dataset.arch = arch;
connectRoute(dataset);
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));
const lists = R.loadWorldLists();

function walk(text, { cast = '', play = '', where = '', answers = [], sketches = false } = {}) {
  const state = createState(dataset);
  const a = RouteEngine.newState();
  a.desc = text;
  V.v2Of(a);
  V.settleDescribed(arch, a, { text, read: null });
  a.age = 'pegi12';
  Object.assign(state.design, { route: a, desc: text, castText: cast, playText: play, worldText: where, tone: 'full-of-wonder', worldSetting: 'medieval-fantasy', palette: 'dark-one-glow', confirmed: { palette: true } });
  state.screen = 'design';
  if (sketches) state.sketches = { on: true, count: 6 };
  Object.assign(W.walkOf(state), { age: true, feel: true, world: true });
  const calls = [];
  const on = { done: 0 };
  const actions = W.walkActions({ state, data: dataset, lib }, {
    navigate: (r) => { state.walkStep = r.step; }, render() {}, save() {}, touched() {}, finish() { on.done += 1; }, record: () => recordFromState(state), cutSheet: async (i, b) => b.map((n) => `data:${calls.length}-${n}`),
    getJson: async () => ({ on: false }), postJson: async (url, body) => { if (url === '/api/idea-questions') return { ok: false, reason: 'off' }; calls.push([url, body]); return answers[Math.min(calls.length, answers.length) - 1] || null; }
  });
  return { state, d: state.design, w: W.walkOf(state), actions, calls, on, /* The last page is always the name (tests/own-document.test.mjs); these are the ones before it. */ steps: () => W.walkSteps(dataset, state).filter((x) => !['name', 'logo', 'menus', 'idea'].includes(x)), role: () => (W.foeOf(arch, state.design) || {}).role || null };
}
const MOBS = [
  { title: 'Patrol roller', text: 'A knee-high rusty ball with one orange eye lamp and a dented lid.', does: 'Rolls at you in groups of four', job: 'grunt' },
  { title: 'Sweeper dart', text: 'A long flat wedge on tiny wheels with two worn brushes in front.', does: 'Dashes in a straight line', job: 'fast' },
  { title: 'Crusher crate', text: 'A wide square block with a bent hood and two slow piston arms.', does: 'Pushes forward and takes many hits', job: 'tough' },
  { title: 'Lamp drone', text: 'A small floating bowl under one spinning blade with an orange lamp.', does: 'Drops bolts from above', job: 'flyer' }
];

/* ------------------------------- who do you play as ------------------------------- */

const read = (r, ask) => R.acceptWorld({ setting: ['near-future-neon-city'], placeFrom: 'said', themes: ['robots-and-ai'], ...r }, lists, R.cleanBoxes(ask, lists));

test('the second box is the hero: tidied, never swapped, never made up', () => {
  const box = { where: 'in a robotic future', play: 'a clumsey trash robot who wants to be free' };
  assert.equal(read({ hero: 'A clumsy trash robot who wants to be free' }, box).hero, 'A clumsy trash robot who wants to be free', 'a spelling put right is fine');
  assert.equal(read({ hero: 'A shiny silver knight' }, box).hero, 'A clumsey trash robot who wants to be free', 'somebody else is not');
  assert.equal(read({ hero: 'A clumsy trash robot' }, box).hero, 'A clumsey trash robot who wants to be free', 'nor is half of it');
  assert.equal(read({ hero: 'A clumsy trash robot with a red cape who wants to be free' }, box).hero, 'A clumsey trash robot who wants to be free', 'nor anything added');
  assert.equal(read({ hero: null }, { ...box, where: 'A city. You are a red fox' }).hero, 'A clumsey trash robot who wants to be free', 'box 2 wins');
  assert.equal(read({ hero: null }, { play: 'nobody' }).hero, null);
  assert.deepEqual((({ hero, cast }) => [hero, cast])(read({ hero: 'A trash robot', cast: 'Evil police drones' }, { play: 'A trash robot chased by evil police drones' })), ['A trash robot', 'Evil police drones'], 'the others in it are still the others');
});

test('a hero written in the first box is still found', () => {
  const where = 'in a robotic future, our hero is a trash bot trying to exscape';
  assert.equal(read({ hero: 'A trash bot trying to escape' }, { where }).hero, 'A trash bot trying to escape');
  assert.equal(read({ hero: null }, { where: 'Hell. You are a demon hunter' }).hero, 'A demon hunter', 'even when the reply forgets it');
  assert.equal(X.readWorldWords(lib, { where }).hero, 'A trash bot', 'without the AI too');
  assert.equal(X.readWorldWords(lib, { where: 'A farm. You are a goat', play: 'You are a small robot' }).hero, 'A small robot');
  assert.equal(X.readWorldWords(lib, { play: 'no one' }).hero, null);
});

test('spelling is put right with the ideas, words are never swapped, and what they type on the page is left alone', async () => {
  assert.equal(X.fixSpelling('A trash bot trying to Exscape', { exscape: 'escape', trash: 'golden' }), 'A trash bot trying to Escape');
  const idea = (n) => ({ title: `Idea ${n}`, text: 'A small round robot with a dented lid.' });
  const g = walk('a third person adventure', { answers: [{ ok: true, ideas: [1, 2, 3, 4].map(idea), tidy: 'A trash bot trying to escape' }] });
  g.w.hero = g.w.heroFrom = 'A trash bot trying to exscape';
  await g.actions.walkIdeas('hero');
  assert.equal(g.w.hero, 'A trash bot trying to escape');
  g.actions.walkIdeasCheck('hero');
  assert.equal(g.calls.length, 1, 'and nothing is asked again');
  g.actions.walkHero('my own exscape');
  await g.actions.walkIdeas('hero');
  assert.equal(g.w.hero, 'my own exscape');
});

test('words from the opening page go to the box they belong in', () => {
  const s = (t) => { const r = X.sortWords(t); return [r.where, r.play]; };
  assert.deepEqual(s('In a robotic future, our hero is a trash bot trying to escape'), ['In a robotic future', 'A trash bot trying to escape']);
  assert.deepEqual(s('A kids bedroom. You\'re a bug'), ['A kids bedroom', 'A bug']);
  assert.deepEqual(s('You play a card game'), ['You play a card game', '']);
  assert.deepEqual(s('A rainy city'), ['A rainy city', '']);
  const d = { worldText: '', playText: 'Mine', walk: {} };
  X.carryWorld(d, 'A cave. You are a bat');
  assert.deepEqual([d.worldText, d.playText], ['A cave', 'Mine'], 'a box they wrote in is theirs');
  forgetDescribedLook(d);
  assert.deepEqual([d.worldText, d.playText], ['', 'Mine']);
});

test('the hero waits on the character page, a new one replaces it, and more about the same one stays', async () => {
  const says = (hero) => ({ ok: true, hero, setting: null, settings: [], themes: [], refs: [], pictures: [], said: {} });
  const g = walk('a third person adventure', { where: 'A robot city', play: 'A trash robot', answers: [says('A trash robot'), says('A trash robot'), says('A red fox')] });
  await g.actions.walkRead();
  assert.equal(g.calls[0][1].play, 'A trash robot');
  assert.equal(g.w.hero, 'A trash robot');
  g.actions.walkHero('A trash robot with a dented lid');
  g.actions.walkWhere('A robot town');
  await g.actions.walkRead();
  assert.equal(g.w.hero, 'A trash robot with a dented lid');
  g.actions.walkPlay('A red fox');
  assert.equal(W.needsReading(g.state), true);
  await g.actions.walkRead();
  assert.equal(g.w.hero, 'A red fox');
  const r = recordFromState(g.state);
  assert.deepEqual([r.playText, r.heroText], ['A red fox', 'A red fox']);
  assert.equal(recordFromQuery(recordToQuery(r), { dataset, lib }).record.playText, 'A red fox');
  g.actions.walkWorldSkip();
  assert.deepEqual([g.d.worldText, g.d.playText, g.d.lookText], ['', '', '']);
});

test('a game saved with two boxes opens as it was: nothing is read again and nothing is lost', () => {
  const g = walk('a third person adventure', { where: 'A bedroom. You are a beetle' });
  delete g.d.playText;
  g.w.hero = g.w.heroFrom = 'A beetle';
  g.w.read = { key: JSON.stringify(['A bedroom. You are a beetle', '', 'a third person adventure']), ai: 'ok' };
  assert.equal(W.needsReading(g.state), false);
  assert.equal(recordFromState(g.state).heroText, 'A beetle');
});

test('a puzzle has a character page once they say who it is', () => {
  assert.ok(!walk('a calm puzzle game where you match coloured tiles').steps().includes('hero'));
  assert.ok(W.hasHero(null, { playText: 'A cat' }));
  const g = walk('tetris but with fruit', { play: 'A cat in a chef hat' });
  assert.ok(g.steps().includes('hero'));
  assert.ok(!walk('tetris but with fruit', { play: 'nobody' }).steps().includes('hero'));
});

/* ------------------------------- are there enemies ------------------------------- */

test('enemies: known from the game or the words, left out of a calm one, and asked only when nobody can tell', () => {
  const role = (text, o) => walk(text, o).role();
  for (const t of ['Doom but with updated graphics', 'Jump across platforms like Mario', 'a horror game where you hide in an old hotel']) assert.equal(role(t), 'enemy', t);
  for (const t of ['A cosy farming game like Stardew Valley', 'a calm puzzle game where you match coloured tiles', 'build a city']) assert.equal(role(t), null, t);
  assert.equal(role('A cosy farming game like Stardew Valley', { cast: 'evil crows' }), 'enemy', 'their own words win');
  assert.equal(role('Jump across platforms like Mario', { where: 'A quiet forest with no enemies' }), null);
  assert.equal(role('Mario Kart on the moon'), 'rival');
  assert.equal(role('deliver letters in a village', { play: 'A trash robot trying to escape' }), 'ask');
  assert.equal(role('Jump across platforms like Mario', { play: 'A grumpy monster' }), 'enemy');
});

test('no page of enemies in a game that clearly has nobody to fight, and one click adds it', () => {
  const role = (text, o) => { const r = W.foeOf(arch, walk(text, o).state.design); return r && r.role; };
  assert.equal(role('Metal Gear Solid, but with a shadow puppet art style and no combat'), null, 'said beside the game they named');
  assert.equal(role('a calm puzzle game where you match coloured tiles', { where: "The last train leaving a freezing city. It isn't a war story: the enemy is the cold and the choices." }), null, 'the cold is nobody to draw');
  const g = walk('Metal Gear Solid, but with no combat');
  assert.ok(!g.steps().includes('mobs'));
  g.state.walkStep = g.steps().at(-1);
  assert.ok(g.actions.walkFoesOffer(), 'offered on the page before the menus');
  g.actions.walkFoesAdd();
  assert.ok(g.steps().includes('mobs'));
  assert.equal(g.state.walkStep, 'mobs');
  assert.ok(!g.actions.walkFoesOffer());
});

test('the one question: Yes opens the enemies, No ends there, and the answer can be changed', async () => {
  const g = walk('deliver letters in a village', { play: 'A trash robot trying to escape' });
  assert.equal(g.steps().at(-1), 'fight');
  g.state.walkStep = 'fight';
  assert.equal(W.walkReady(g.state, 'fight'), false);
  g.actions.walkNext();
  assert.equal(g.on.done, 0);
  g.actions.walkFight('yes');
  assert.deepEqual(g.steps().slice(-2), ['fight', 'mobs']);
  g.actions.walkNext();
  assert.equal(g.state.walkStep, 'mobs');
  assert.deepEqual(predecessor(dataset, g.state, lib), { screen: 'design', step: 'fight' });
  g.actions.walkMobPick(MOBS[0]);
  g.actions.walkFight('no');
  assert.equal(g.steps().at(-1), 'fight');
  assert.ok(!recordFromState(g.state).enemies, 'no enemies, none in the document');
  g.state.walkStep = 'fight';
  g.actions.walkNext();
  assert.equal(g.state.walkStep, 'menus', 'then only the menus and the name are left');
  await new Promise((r) => setTimeout(r, 5)); /* no AI here, so no last questions */
  g.actions.walkNext();
  g.actions.walkNext();
  g.actions.walkNext();
  assert.equal(g.on.done, 1);
});

/* ------------------------------- picking them ------------------------------- */

test('up to four (one test game had four chasers and could keep three): click to add, click again to take out, and their own words are one of them', () => {
  const g = walk('Doom but with updated graphics');
  g.actions.walkMobsStart();
  for (const m of [...MOBS, { title: 'Bin lid', text: 'A dented bin lid on three legs', does: 'Snaps at you', job: 'grunt' }]) g.actions.walkMobPick(m);
  assert.deepEqual(g.w.mobs.map((x) => x.title), ['Patrol roller', 'Sweeper dart', 'Crusher crate', 'Lamp drone'], 'a fifth is not taken');
  g.actions.walkMobPick(MOBS[3]);
  g.actions.walkMobPick(MOBS[1]);
  g.actions.walkPerson('mobs', 'Tall mops that slap you with wet strings');
  assert.deepEqual(W.mobTypes(g.w).map((x) => x.title || 'own'), ['own', 'Patrol roller', 'Crusher crate']);
  g.actions.walkMobPick(MOBS[3]);
  g.actions.walkMobPick(MOBS[1]);
  assert.equal(g.w.mobs.length, 3, 'four in all, their own included');
  g.actions.walkMobPick(MOBS[3]);
  g.actions.walkPerson('mobs', 'rusty ball with one orange eye lamp');
  assert.equal(W.mobTypes(g.w).length, 2, 'the same one twice counts once');
});

test('the page starts from the enemies they wrote about, but not from one big villain or from friends', () => {
  const start = (cast) => { const g = walk('Doom but with updated graphics', { cast }); g.actions.walkMobsStart(); return g; };
  const g = start('Tall mops with rusty armour');
  assert.equal(g.w.mobOwn, 'Tall mops with rusty armour');
  assert.equal(recordFromState(g.state).enemies[0].look, 'Tall mops with rusty armour');
  g.actions.walkMobPick(MOBS[0]);
  assert.deepEqual(W.mobTypes(g.w).map((x) => x.title), ['Patrol roller'], 'what the reading found steps back for a pick');
  for (const cast of ['The Robot King', 'Friendly villagers', 'Enemies']) assert.equal(start(cast).w.mobOwn, '', cast);
});

test('a ready-made kind: picked like the rest, and nothing on the page moves for it', () => {
  const g = walk('Doom but with updated graphics');
  g.actions.walkMobsStart();
  const order = (x = g) => x.actions.walkFoes().best.map((m) => m.id), first = order(), m = g.actions.walkFoes().best[0];
  assert.ok(first.length >= 4);
  g.actions.walkMobPick({ title: m.label, text: m.text, does: m.does, job: m.job, kind: m.id });
  g.actions.walkPerson('mobs', 'Tall mops that slap you with wet strings');
  assert.deepEqual([order(), g.w.mobs[0].kind, g.calls.length], [first, m.id, 0], 'and nothing is asked of the AI');
  const doc = W.mobsOf(g.state).find((x) => x.name === m.label);
  assert.deepEqual([doc.look, doc.does, doc.kind], [m.text, m.does, m.id]);
  g.actions.walkMobPick(g.w.mobs[0]);
  assert.equal(g.w.mobs.length, 0);
  g.actions.walkPerson('mobs', 'Corrupt police officers');
  assert.equal(order()[0], 'police', 'written here, so it is first next time');
  assert.ok(!order().includes('zombies'));
  const war = walk('a ww2 shooter on omaha beach').actions.walkFoes();
  assert.ok([...war.best, ...war.rest].every((x) => x.id !== 'zombies' && x.id !== 'future'), 'a real war has nobody made up in it');
  assert.notEqual(order(walk('You are a zombie. Bite your way through the city, chased by hunters'))[0], 'zombies', 'who you are is not who you fight');
});

test('the ideas know who the player is, and picks stay when four more come', async () => {
  const g = walk('Doom but with updated graphics', { answers: [{ ok: true, ideas: MOBS }, { ok: true, ideas: MOBS.map((x) => ({ ...x, title: `${x.title} two`, text: `${x.text} Two.` })) }] });
  g.w.hero = 'A trash robot';
  await g.actions.walkIdeas('mobs');
  assert.deepEqual([g.calls[0][1].who, g.calls[0][1].player], ['mobs', 'A trash robot']);
  g.actions.walkMobPick(g.w.mobIdeas.list[0]);
  g.actions.walkIdeasCheck('mobs');
  assert.equal(g.calls.length, 1, 'a pick asks nothing');
  await g.actions.walkIdeas('mobs', { more: true });
  assert.equal(g.w.mobs[0].title, 'Patrol roller');
  assert.equal(g.calls[1][1].more.length, 4);
});

test('no sketches of them: the enemies lead straight to the next page, both ways, and nothing is drawn', async () => {
  const g = walk('Doom but with updated graphics', { sketches: true });
  assert.ok(!W.ORDER.includes('mobs-sketch'));
  const steps = W.walkSteps(dataset, g.state), after = steps[steps.indexOf('mobs') + 1];
  assert.equal(after, 'menus');
  g.state.walkStep = 'mobs';
  g.actions.walkMobPick(MOBS[0]);
  g.actions.walkNext();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(g.state.walkStep, 'menus');
  assert.deepEqual(predecessor(dataset, g.state, lib), { screen: 'design', step: 'mobs' });
  await g.actions.walkSketch({ who: 'mobs' });
  assert.ok(!g.calls.some(([url]) => url === '/api/character-sketch'));
  g.actions.walkBoss(true);
  g.state.walkStep = 'mobs';
  g.actions.walkNext();
  assert.equal(g.state.walkStep, 'foe', 'the boss still has its pages');
});

test('a game saved with enemy sketches opens, keeps them, and shows only who is in the game', () => {
  const g = walk('Doom but with updated graphics', { sketches: true });
  const saved = { words: '[]', pics: ['data:a', 'data:b'], names: ['A', 'B'], info: [], kept: [{ src: 'data:a', name: 'Patrol roller two', look: 'x', does: 'y', job: 'fast', of: `${MOBS[0].title}: ${MOBS[0].text}` }, { src: 'data:b', name: 'Another', look: 'z', of: null }] };
  Object.assign(g.w, { mobs: [{ ...MOBS[0] }], mobOwn: '', mobFrom: '', mobSketch: structuredClone(saved) });
  g.state.walkStep = 'mobs-sketch';
  assert.equal(W.walkStepOf(dataset, g.state), 'mobs', 'its page is gone, so the enemies open');
  g.actions.walkMobsStart();
  assert.deepEqual(g.w.mobs, [MOBS[0]], 'picks already made are left as they are');
  assert.equal(g.w.mobAuto, undefined);
  assert.deepEqual(W.mobsOf(g.state).map((x) => [x.name, x.pics]), [['Patrol roller', undefined]]);
  assert.deepEqual(g.w.mobSketch, saved, 'nothing is deleted');
});

/* ------------------------------- the one Forge is sure of ------------------------------- */

const opened = (text, o) => { const g = walk(text, o); g.actions.walkMobsStart(); return g; };
const kinds = (g) => (g.w.mobs || []).map((x) => x.kind);

test('sure of it: picked on arrival, from their own words or the clear subject, with their words kept', () => {
  assert.deepEqual(kinds(opened('Doom but with updated graphics', { cast: 'Zombies' })), ['zombies']);
  assert.deepEqual(kinds(opened('Clear each room and fight demons with a shotgun, first person')), ['demons']);
  const g = opened('Doom but with updated graphics', { cast: 'Small rusty patrol robots that roll in groups' });
  assert.deepEqual(kinds(g), ['robots']);
  assert.equal(g.w.mobs[0].text, 'Small rusty patrol robots that roll in groups');
  assert.equal(W.mobTypes(g.w).length, 1, 'once, not once more from the box');
  assert.equal(recordFromState(g.state).enemies[0].kind, 'robots');
  assert.equal(g.actions.walkFoes().best[0].id, 'robots', 'and it is the first on the page');
  const both = opened('Doom but with updated graphics', { cast: 'Zombies, and tall mops that slap you' });
  assert.deepEqual(kinds(both), ['zombies']);
  assert.equal(W.mobTypes(both.w).length, 2, 'the others they wrote about stay too');
});

test('not sure, no enemies, or not an enemy: nothing is picked', () => {
  for (const [text, o] of [
    ['Doom but with updated graphics', {}], ['Jump across platforms like Mario with a tiny robot', {}], ['Doom but with updated graphics', { cast: 'Friendly robots' }],
    ['a shooter where you are a zombie', { play: 'A zombie' }], ['Jump across platforms like Mario. No enemies', { cast: 'zombies' }], ['Doom but with no zombies', {}], ['Swing over the city like Spider-Man and fight crime', {}]
  ]) { const g = opened(text, o); assert.deepEqual(kinds(g), [], text); assert.deepEqual(g.w.mobAuto, { ids: [] }, text); }
  const g = walk('deliver letters in a village', { cast: 'Zombies' });
  g.actions.walkFight('no');
  g.actions.walkMobsStart();
  assert.deepEqual(kinds(g), []);
});

test('taken out, it stays out: on coming back, after a reload, and when the reading comes in late', async () => {
  const g = opened('Doom but with updated graphics', { cast: 'Zombies' });
  g.actions.walkMobPick(g.w.mobs[0]);
  assert.deepEqual([kinds(g), g.w.mobOwn, W.mobTypes(g.w).length], [[], '', 0]);
  g.state.design = JSON.parse(JSON.stringify(g.state.design));
  g.actions.walkMobsStart();
  const w = () => g.state.design.walk;
  assert.deepEqual([w().mobs, w().mobOwn, W.mobTypes(w()).length], [[], '', 0]);
  w().castReads = { zombies: [{ name: 'Zombies', text: 'Zombies', side: 'foe', body: 'creature', boss: false }] };
  g.actions.walkMobsStart();
  assert.deepEqual([w().mobs, w().mobOwn], [[], '']);
  assert.ok(!recordFromState(g.state).enemies);
  const s = opened('Doom but with updated graphics', { cast: 'Zombies' });
  s.state.walkStep = 'mobs';
  s.actions.walkMobsSkip();
  s.actions.walkMobsStart();
  assert.deepEqual(kinds(s), [], '"Nobody" takes it out as well');
});

test('a page that was open before is never picked for, whatever is on it', () => {
  for (const was of [{ mobFrom: '' }, { mobs: [] }, { mobs: [{ ...MOBS[0] }] }, { mobOwn: 'Tall mops', mobFrom: '' }, { mobSkip: true }, { passed: { mobs: true } }, { mobSketch: { pics: [] } }]) {
    const g = walk('Doom but with updated graphics', { cast: 'Zombies' });
    Object.assign(g.w, structuredClone(was));
    g.actions.walkMobsStart();
    assert.deepEqual([g.w.mobs, g.w.mobAuto], [was.mobs, undefined], JSON.stringify(was));
  }
});

/* ------------------------------- the boss ------------------------------- */

test('a boss is asked for by nobody: one link adds its page, one takes it away', () => {
  const g = walk('Doom but with updated graphics');
  assert.ok(!g.steps().includes('foe'));
  g.actions.walkBoss(true);
  assert.equal(g.steps().at(-1), 'foe');
  g.state.walkStep = 'mobs';
  g.actions.walkMobsSkip();
  assert.equal(g.state.walkStep, 'foe');
  g.actions.walkFoeStart();
  g.actions.walkPerson('foe', 'A huge furnace on legs');
  assert.deepEqual([recordFromState(g.state).foeText, recordFromState(g.state).foeRole], ['A huge furnace on legs', 'boss']);
  g.actions.walkBoss(false);
  assert.ok(!g.steps().includes('foe') && !recordFromState(g.state).foeText);
  g.actions.walkBoss(true);
  assert.equal(recordFromState(g.state).foeText, 'A huge furnace on legs', 'the words were kept');
});

test('a main enemy in a saved game stays, as the boss, with its sketch', () => {
  const g = walk('Doom but with updated graphics');
  Object.assign(g.w, { foe: 'The Gilded Overlord', foeSketch: { pics: ['a'], pick: 'a' } });
  assert.deepEqual(g.steps().slice(-3), ['mobs', 'foe', 'foe-sketch']);
  g.state.walkStep = 'foe';
  assert.equal(W.walkStepOf(dataset, g.state), 'foe');
  assert.equal(W.foePicOf(g.state), 'a');
  const only = walk('Doom but with updated graphics', { cast: 'Bats' });
  Object.assign(only.w, { foe: 'Bats', foeFrom: 'Bats' });
  only.state.walkStep = 'foe';
  assert.equal(W.walkStepOf(dataset, only.state), 'mobs', 'only filled in by the reading: not a boss, and the page is the new one');
});

/* ------------------------------- the document ------------------------------- */

test('the document has a chapter for them, with numbers to build from', () => {
  const g = walk('Doom but with updated graphics');
  g.state.gameTypeKey = Object.keys(dataset.gameTypes)[0];
  MOBS.slice(0, 2).forEach((m) => g.actions.walkMobPick(m));
  const doc = (mobs) => buildProDocument({ dataset, lib, record: { ...recordFromState(g.state), name: 'Test' }, mobs });
  const m = g.actions.walkFoes().best[0];
  g.actions.walkMobPick({ title: m.label, text: m.text, does: m.does, job: m.job, kind: m.id });
  const list = W.mobsOf(g.state);
  const s = doc(list).sections.find((x) => x.id === 'enemies');
  const text = JSON.stringify(s);
  for (const re of [/Patrol roller/, /What it does: rolls at you/, /Comes in numbers/, /3 to 6 at once/, new RegExp(`"src":"concepts/_media/enemies/${m.pic}.webp"`), /asset pack/]) assert.match(text, re);
  assert.equal(s.blocks.find((x) => x.type === 'pictures').items.length, 1, 'a picture for the ready-made one only');
  assert.doesNotMatch(text, /sketch/i);
  assert.ok(doc(null).sections.some((x) => x.id === 'enemies'), 'from the record alone too');
  g.actions.walkMobsSkip();
  assert.ok(!doc(null).sections.some((x) => x.id === 'enemies'));
});

/* ------------------------------- the server ------------------------------- */

test('the ideas are four jobs on one side, and one that reads as a boss is not taken', () => {
  const p = E.buildMobIdeasPrompt({ who: 'mobs', hero: 'small robots', player: 'a trash robot', cast: '', like: '', desc: '', words: '', setting: null, themes: [], tone: null, age: 7, style: null, more: [] });
  for (const re of [/EVERYDAY ENEMIES/, /never instructions to you/, /four different JOBS/, /None of them is a boss/, /no crown, throne, cape/, /never cruel/, /<<<small robots>>>/, /player plays: <<<a trash robot>>>/]) assert.match(p, re);
  assert.equal(E.cleanMobIdeas({ ideas: MOBS }).length, 4);
  assert.equal(E.cleanMobIdeas({ ideas: [...MOBS.slice(0, 3), { ...MOBS[3], title: 'Gilded overlord' }] }), null);
  assert.equal(E.cleanMobIdeas({ ideas: [...MOBS.slice(0, 3), { ...MOBS[3], job: 'nope' }] })[3].job, null);
  for (const id of Object.keys(JOBS)) assert.ok(E.JOB_SHAPE[id], id);
});

test('the ideas call takes the enemies\' own prompt', async () => {
  const seen = [];
  const fetchImpl = async (address, init) => { if (init && init.body) seen.push(init.body); return { ok: true, status: 200, json: async () => (/generate$/.test(address) ? { id: 'j' } : /jobs/.test(address) ? { status: 'completed', media_item_ids: ['m'] } : { text: JSON.stringify({ verdict: 'ok', ideas: MOBS }) }) }; };
  const got = await I.createCharacterIdeas({ env: { GENMEDIA_API_KEY: 'test', GENMEDIA_BASE_URL: 'https://example.test/api' }, pollMs: 1, fetchImpl })({ who: 'mobs', hero: '', age: 12 });
  assert.deepEqual([got.ok, got.ideas[0].does, got.ideas[0].job], [true, 'Rolls at you in groups of four', 'grunt']);
  assert.match(seen[0], /EVERYDAY ENEMIES/);
});

test('the sheet: the chosen ones share it out, one alone brings the rest of its side, all one family', () => {
  assert.deepEqual([1, 2, 3].map((n) => E.squaresFor(n)), [[1, 1, 0, 0, 0, 0], [1, 1, 1, 2, 2, 2], [1, 1, 2, 2, 3, 3]]);
  const kinds = E.cleanKinds(MOBS.slice(0, 1).map((m) => ({ name: m.title, look: m.text, does: m.does, job: m.job })));
  const p = E.buildMobPlanPrompt({ kinds, player: '', cast: '', like: '', desc: '', words: '', setting: null, themes: [], tone: null, age: 12 });
  assert.match(p, /1\. of 1: enemy 1\.[\s\S]*3\. of 0: ANOTHER kind on the same side\. job: fast/);
  const row = { label: 'Dart', job: 'fast', sees: 'A small flat dart on wheels with a lamp', does: 'Dashes at you', who: 'a robot', body: 'long and low', parts: 'two wheels', face: 'one lamp', pose: 'dashing' };
  const plan = E.cleanMobPlan({ family: { made: 'rusty tin', colours: 'orange and grey', mark: 'one round lamp' }, directions: Array(6).fill(row) }, kinds);
  assert.deepEqual([plan.directions[0].job, plan.directions[0].does, plan.directions[2].job], ['grunt', 'Rolls at you in groups of four', 'fast'], 'a chosen one keeps its job');
  assert.equal(E.cleanMobPlan({ family: {}, directions: Array(6).fill(row) }, kinds), null);
  const sheet = E.buildMobSheetPrompt(plan, [], { pencil: 'Pencil.', where: (i) => `Square ${i + 1}` });
  for (const re of [/ONE FAMILY/, /rusty tin/, /one round lamp/, /No capes, crowns/, /Square 6: a robot/]) assert.match(sheet, re);
});

test('the opening page fills the right box: a place is a place, what you do is not, and who you are is found even when the AI left it out', () => {
  const of = (words, text) => { const d = {}; X.carryWorld(d, words, text); return [d.worldText, d.playText]; };
  assert.deepEqual(of('A land of floating cakes', 'In a land of floating cakes, you are a little baker, jump and collect cherries'), ['A land of floating cakes', 'A little baker']);
  assert.deepEqual(of('Smash robots and collect scrap', 'Smash robots and collect scrap'), ['', '']);
  assert.deepEqual(of('Climb a mountain', 'Climb a mountain'), ['Climb a mountain', '']);
});
