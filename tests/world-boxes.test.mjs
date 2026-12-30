/**
 * The two boxes about the world (2026-12-28, Edward: "have AI fill this out ... without asking them a whole bunch of questions"): what the AI
 * may take from which box, what lands on the design, what is asked, and that nothing is asked twice.
 *
 * Run:  node tests/world-boxes.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { createState, recordFromState, predecessor } = await import('../public/js/guide/state.js');
const { applyLookDefaults, fitStyle, LOOK_FIELDS } = await import('../public/js/design-looks.js');
const { recordToQuery, recordFromQuery } = await import('../public/js/design-record.js');
const { agreeLook } = await import('../public/js/look-match.js');
const { forgetDescribedLook } = await import('../public/js/guide/described.js');
const { acceptRead } = await import('../server/describe-read.mjs');
const X = await import('../public/js/world-words.js');
const W = await import('../public/js/guide/walk.js');
const S = await import('../server/world-read.mjs');

const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));
const lists = S.loadWorldLists();
const BEETLE = { where: 'A child\'s bedroom at night. You\'re a beetle, and the toys have come alive', look: 'Toy Story, but darker, like a stop-motion film', desc: '' };
const reply = { setting: ['home-and-interiors'], placeFrom: 'said', place: 'A child\'s bedroom at night', themes: ['wildlife-and-nature'], hero: 'A beetle', cast: 'Toys that have come alive', castKind: 'creatures', style: 'clay', palette: 'dark-one-glow', light: 'moonlit-night', fog: 'none', finish: 'soft-glow', refs: ['Toy Story'], pictures: ['018'], said: { setting: 'bedroom', style: 'stop-motion film', light: 'at night' } };
const accept = (r, ask) => S.acceptWorld(r, lists, S.cleanBoxes(ask, lists));

/** A walk with the AI's answers given: { state, d, actions, calls }. */
function walk(boxes, answers = [reply]) {
  const state = createState(dataset);
  state.screen = 'design';
  state.gameTypeKey = Object.keys(dataset.gameTypes)[0];
  const d = state.design;
  Object.assign(d, { worldText: boxes.where || '', lookText: boxes.look || '', desc: boxes.desc || '', camera: 'over-the-shoulder', tone: 'full-of-wonder', route: { age: 'pegi12' } });
  Object.assign(W.walkOf(state), { age: true, feel: true });
  const calls = [];
  const record = () => recordFromState(state);
  const settle = () => { agreeLook(d, state.gameTypeKey, lib); const r = applyLookDefaults(record(), lib); for (const f of LOOK_FIELDS) d[f] = r[f]; };
  const actions = W.walkActions({ state, data: dataset, lib }, {
    navigate: (r) => { state.walkStep = r.step; }, render() {}, save() {}, touched() {}, finish() {}, record, settle,
    postJson: async (url, body) => { calls.push([url, body]); const a = answers[Math.min(calls.length, answers.length) - 1]; return a && a.reason ? { ok: true, ...a } : { ok: true, ...accept(a, body) }; }
  });
  return { state, d, actions, calls, answers: () => W.worldAnswers(lib, state, record()) };
}
const tile = (g, key) => [...g.answers().main, ...g.answers().more].find((x) => x.key === key);

test('the AI is told what each box is for, and gets them labelled', () => {
  const p = S.buildWorldPrompt(S.cleanBoxes(BEETLE, lists), lists);
  assert.match(p, /BOX 1, where it is set and who is in it: "A child's bedroom/);
  assert.match(S.buildWorldPrompt(S.cleanBoxes({ where: 'A farm.', play: 'You are a small robot' }, lists), lists), /BOX 1, where it is set and who is in it: "A farm\. You play as a small robot"/);
  assert.match(p, /BOX 2, what it should look like: "Toy Story/);
  assert.match(p, /never take its place, its story or its characters/);
  assert.match(S.buildWorldPrompt(S.cleanBoxes({ where: 'a farm' }, lists), lists), /BOX 2, what it should look like: \(left empty\)/);
});

test('only real ids and the creator\'s own words come back', () => {
  const got = accept({ ...reply, setting: ['atlantis', 'home-and-interiors'], themes: ['nope'], style: 'x', palette: 'own', pictures: ['999', '018', '018'] }, BEETLE);
  assert.deepEqual([got.setting, got.themes, got.style, got.palette, got.pictures], ['home-and-interiors', [], 'clay', null, ['018']]);
  assert.deepEqual([got.hero, got.cast, got.place], ['A beetle', 'Toys that have come alive', 'A child\'s bedroom at night']);
  assert.equal(accept('nonsense', BEETLE).setting, null);
});

test('nobody walks out of the film it should look like', () => {
  const got = accept({ ...reply, hero: 'Woody the cowboy', cast: 'Buzz Lightyear', place: 'Andy\'s room' }, BEETLE);
  assert.deepEqual([got.hero, got.cast, got.place], ['A beetle', null, null]);
  assert.deepEqual(got.refs, ['Toy Story'], 'the film is a reference for the look');
});

test('people who are only there are not the player', () => {
  const got = accept({ ...reply, hero: 'An old couple', cast: null }, { where: 'A sunny farm run by an old couple' });
  assert.deepEqual([got.hero, got.cast], [null, 'An old couple']);
  assert.equal(accept({ ...reply, hero: null, cast: 'My friends' }, { where: 'Something fun with my friends' }).cast, null);
});

test('a place nobody could tell is asked, not made up', () => {
  const vague = { ...reply, placeFrom: 'nothing', place: null, hero: null, cast: null, said: {} };
  assert.equal(accept({ ...vague, setting: ['countryside-village'] }, { where: 'Something fun' }).setting, null);
  assert.equal(accept(vague, { look: 'clean and simple', desc: 'Match coloured tiles' }).setting, null);
  assert.equal(accept({ ...vague, setting: ['near-future-neon-city'] }, { look: 'like Tron' }).setting, null, 'the look box says nothing about the place');
  assert.equal(accept({ ...vague, placeFrom: 'suggested', setting: ['gothic-mansion'] }, { where: 'Somewhere spooky' }).setting, 'gothic-mansion');
});

test('one call fills the page: their own words are "You said", the rest are guesses', async () => {
  const g = walk(BEETLE);
  await g.actions.walkRead();
  await g.actions.walkRead();
  g.actions.walkPictures();
  assert.equal(g.calls.length, 1);
  assert.equal(g.calls[0][0], '/api/read-world');
  assert.deepEqual([tile(g, 'setting').answer, tile(g, 'setting').source], ['A child\'s bedroom at night', 'said']);
  assert.equal(tile(g, 'subject').source, 'guess');
  assert.match(tile(g, 'cast').answer, /You: A beetle\. Toys that have come alive/);
  assert.deepEqual([tile(g, 'artStyle').answer, tile(g, 'artStyle').source], ['Clay', 'said']);
  assert.equal(g.d.light, 'moonlit-night');
  assert.equal(tile(g, 'palette'), undefined, 'the colours have a page of their own');
  assert.equal(g.d.palette, 'dark-one-glow', 'the suggestion there');
  assert.equal(tile(g, 'refs').answer, 'Toy Story');
  assert.equal(g.answers().askPlace, false);
  assert.equal(g.d.walk.hero, 'A beetle', 'waiting on the character page');
  const r = recordFromState(g.state);
  assert.deepEqual([r.worldText, r.castText, r.heroText], [BEETLE.where, 'Toys that have come alive', 'A beetle']);
});

test('a tile opens its own page; a pick is theirs, goes back, and outlives going on', async () => {
  const g = walk(BEETLE);
  await g.actions.walkRead();
  g.d.walk.world = true;
  g.state.walkStep = 'edit-light';
  assert.equal(W.walkStepOf(dataset, g.state), 'edit-light');
  assert.deepEqual(predecessor(dataset, g.state, lib), { screen: 'design', step: 'found' });
  g.actions.walkLookPick('light', 'dusk');
  assert.equal(g.state.walkStep, 'found');
  assert.deepEqual([g.d.light, tile(g, 'light').source], ['dusk', 'you']);
  g.state.walkStep = 'edit-setting';
  g.actions.walkPlace('gothic-mansion');
  assert.deepEqual([g.state.walkStep, tile(g, 'setting').answer, tile(g, 'setting').source], ['found', 'Old mansion and hotel', 'you']);
  g.actions.walkNext();
  assert.equal(tile(g, 'subject').source, 'guess', 'accepted by going on, not picked');
  assert.equal(g.d.confirmed.theme, true);
  assert.equal(g.calls.filter((c) => !/cast-read/.test(JSON.stringify(c))).length, 1);
});

test('new words in one box are read again and let go only of what was picked for that box', async () => {
  const g = walk(BEETLE, [reply, { ...reply, setting: ['hellscape'], place: null, hero: 'A demon', cast: null }]);
  await g.actions.walkRead();
  g.actions.walkPlace('gothic-mansion');
  g.actions.walkLookPick('light', 'dusk');
  g.actions.walkWhere('Deep in hell. You are a demon');
  await g.actions.walkRead();
  assert.deepEqual([g.d.worldSetting, g.d.light, g.d.walk.hero, g.d.castText], ['hellscape', 'dusk', 'A demon', '']);
  g.actions.walkHero('A demon in a bowler hat');
  g.actions.walkLook('watercolour');
  await g.actions.walkRead();
  assert.equal(g.d.walk.hero, 'A demon in a bowler hat', 'what they typed stays');
  assert.equal(g.d.light, 'moonlit-night');
});

test('nothing written: no call, the place is asked, and leaving it open is fine', async () => {
  const g = walk({});
  await g.actions.walkRead();
  g.actions.walkPictures();
  assert.equal(g.calls.length, 0);
  assert.equal(g.d.walk.read.ai, 'none');
  assert.equal(g.answers().askPlace, true);
  assert.equal(g.d.walk.match.ids.length, W.SHOWN);
  Object.assign(g.d.walk, { world: true });
  g.state.walkStep = 'found';
  g.actions.walkNext();
  assert.ok(g.d.setting && !g.d.worldSetting);
});

test('without the AI the plain words still count, and the page can say so', async () => {
  for (const reason of ['off', 'failed']) {
    const g = walk({ where: 'An underwater base. You are a tired robot, and it is night', look: 'pixel art' }, [{ reason }]);
    await g.actions.walkRead();
    assert.equal(g.d.walk.read.ai, reason);
    assert.deepEqual([g.d.worldSetting, g.d.walk.hero], ['underwater', 'A tired robot']);
    assert.match(g.d.artStyle, /pixel/);
  }
});

test('what the opening page already said waits in the first box, in their own words', () => {
  const text = 'Fight your way out of a kids bedroom, you\'re a bug';
  assert.equal(X.carriedWords(['a kids bedroom', 'you\'re a bug', 'a haunted castle'], text), 'A kids bedroom. You\'re a bug');
  assert.equal(X.carriedWords(['each room', 'the bad guys'], 'Clear each room of the bad guys'), '');
  assert.equal(acceptRead({ kind: 'solo-shooter', world: ['a kids bedroom'] }, lists.q || { questions: [], packs: [] }, { like: '', text }).world, 'A kids bedroom');
  assert.match(X.worldPartOf(text), /kids bedroom/i);
  const d = { worldText: '', walk: {} };
  X.carryWorld(d, 'A kids bedroom. You\'re a bug');
  assert.deepEqual([d.worldText, d.playText], ['A kids bedroom', 'A bug'], 'the place in the first box, who you are in the second');
  X.carryWorld(d, 'A kids bedroom');
  X.carryWorld(d, 'A farm');
  assert.equal(d.worldText, 'A farm', 'new words on the opening page');
  d.worldText = 'My own place';
  X.carryWorld(d, 'A castle');
  assert.equal(d.worldText, 'My own place');
});

test('a changed description lets go of what was only accepted, and keeps the boxes they wrote', async () => {
  const g = walk(BEETLE);
  await g.actions.walkRead();
  g.d.walk.world = true;
  g.state.walkStep = 'found';
  g.actions.walkNext();
  forgetDescribedLook(g.d, { v2: { auto: true } });
  assert.equal(g.d.worldText, BEETLE.where);
  assert.ok(!g.d.confirmed.setting && !g.d.walk.read);
  assert.equal(W.needsReading(g.state), true);
});

test('games saved on the older pages open on the new ones, and their place and picks stay', async () => {
  const g = walk({ look: 'pixel art' });
  Object.assign(g.d, { worldSetting: 'hellscape', setting: 'your-own', settingText: 'Hellscape', confirmed: { setting: true, theme: true }, themes: 'demons-and-occult' });
  g.d.walk.picks = '018';
  for (const [old, now] of [['place', 'world'], ['look', 'world'], ['match', 'found']]) { g.state.walkStep = old; assert.equal(W.walkStepOf(dataset, g.state), now, old); }
  await g.actions.walkRead();
  assert.deepEqual([g.d.worldSetting, g.d.themes, g.d.walk.picks], ['hellscape', 'demons-and-occult', '018']);
});

test('a flat style in a 3D view becomes its closest, and the new words travel in a link', () => {
  assert.equal(fitStyle(lib, 'pixel-art', 'bright-and-bold', 'over-the-shoulder'), 'pixel-sprites-3d');
  const { record } = recordFromQuery(recordToQuery({ source: 'guided', worldText: 'A farm', castText: 'Two goats', confirmed: {} }), { dataset, lib });
  assert.deepEqual([record.worldText, record.castText], ['A farm', 'Two goats']);
});
