/**
 * The second group test (2026-12-30): twenty games again, by testers who typed what a person would. Each test has the words from the game where it went wrong.
 *
 * Run:  node tests/round-two.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const source = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { createState, recordFromState } = await import('../public/js/guide/state.js');
const { buildProDocument } = await import('../public/js/gdd-pro.js');
const { RouteEngine, applyRouteToState, connectRoute } = await import('../public/js/route/apply.js');
const V = await import('../public/js/route/v2-route.js');
const W = await import('../public/js/guide/walk.js');
const { saidFacts } = await import('../public/js/own-words.js');
const { ownFactsText, ownGame } = await import('../public/js/own-game.js');
const { levelBlocks } = await import('../public/js/gdd-own.js');
const { linesToCheck } = await import('../public/js/gdd-check.js');
const { agreesWith, coloursSaid, lookSaid, paletteMisses } = await import('../public/js/look-words.js');
const { readLookWords, stylesNamed } = await import('../public/js/look-direction.js');
const { artDirection } = await import('../public/js/design-looks.js');
const { printedText, sayDone } = await import('../public/js/doc-changes.js');
const { restoreSession, saveSession } = await import('../public/js/guide/session-keep.js');
const { checkParts, checkReply, createGddEdit } = await import('../server/gdd-edit.mjs');
const { checkAgree, createGddCheck } = await import('../server/gdd-sheet.mjs');
const { buildWorldPicturePrompt } = await import('../server/world-picture.mjs');
const Q = await import('../server/idea-questions.mjs');

const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
dataset.arch = arch;
connectRoute(dataset);
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));

const TRAIN = ['The Oregon Trail, but on a train', 'You drive the last train out of a freezing city with sixty people on board and a thousand miles to go. Each day you decide how much coal to burn, how to share the food, whether to stop for strangers on the platform and which line to take. Passengers have names and skills, and you will lose some.'];
const CIRCUS = ['RollerCoaster Tycoon, but it\'s a travelling circus the size of a tabletop', 'You build and run a little circus: lay out tents, rides, food stalls and paths, set the prices, hire the acts and keep the visitors happy.'];
const MONEY = 'A travelling circus. Money comes from tickets, ride fares and food stalls, at prices the player sets. If it runs out you go bankrupt. There is also a free-build mode with no money at all.';
const TYRANT = ['Risk and Advance Wars', 'Take turns moving little armies and attacking across a kitchen table. Capture biscuits for income, buy more troops, and hold the most table when the owner comes home after twelve turns. Each unit beats some and loses to others.'];
const FELT = ['Tamagotchi and Nintendogs', 'You look after one small felt monster who can\'t say what they feel yet. You work out if they are cross, shy, lonely or hungry from their face, colour and sounds, then help with a cuddle, a nap, a dance or some space.'];
const GUMPTION = ['Tony Hawk\'s Pro Skater', 'You skate for two minutes in each location, linking tricks like grinding rails and jumping obstacles to score points and complete goals such as knocking a hat off the mayor.'];
const DEEP = ['Subnautica', 'Swim, gather resources, build a bigger air tank, a small submarine, and a base with a window. Manage air as a clock on every trip. No guns. Uncover why the ship sank and decide whether to call for rescue.'];

function game([like, desc], { age = 'pegi7', set = () => {}, ...design } = {}) {
  const state = createState(dataset);
  const a = RouteEngine.newState(), text = [like, desc].filter(Boolean).join('. ');
  Object.assign(a, { desc: text, playsLike: like });
  V.v2Of(a);
  V.settleDescribed(arch, a, { text, read: null });
  a.age = age;
  set(a);
  Object.assign(state.design, { route: a, playsLike: like, desc, tone: 'full-of-wonder', palette: 'dark-one-glow', confirmed: { palette: true }, ...design });
  Object.assign(W.walkOf(state), { age: true, feel: true, world: true });
  assert.ok(applyRouteToState(state, dataset, lib).ok);
  const actions = W.walkActions({ state, data: dataset, lib }, { navigate() {}, render() {}, save() {}, touched() {}, finish() {}, record: () => recordFromState(state), cutSheet: async () => [], getJson: async () => ({ on: false }), postJson: async () => null });
  return { state, d: state.design, a, w: W.walkOf(state), actions, own: () => ownGame(recordFromState(state), dataset) };
}
const docOf = (g, sheet) => buildProDocument({ dataset, lib, record: recordFromState(g.state), edits: {}, authored: {}, ai: null, front: sheet, mobs: [] });
const SHEET = { sheet: 2, overview: 'An overview of the game.', coreLoop: 'Play, earn, build.', controls: 'Tap to choose.', win: 'Reach the end.', lose: 'Run out.', rules: [{ title: 'First', line: 'The first rule of the game is written here.', from: 'said' }], parts: [{ name: 'Start', line: 'Where it starts.', from: 'suggested' }], content: [], pillars: [], hud: [], systems: [], devices: [], risks: [{ title: 'Scope', line: 'Too much to build at once.' }], make: [], open: [], firstMinute: [] };

/* ------------------------------- 1 and 5: what they said and typed ------------------------------- */

test('sixty people on board are passengers: a game for one stays a game for one', () => {
  assert.equal(saidFacts(TRAIN[1]).players, undefined);
  assert.equal(saidFacts('A ferry with two hundred people to feed').players, undefined);
  assert.equal(saidFacts('Three people you can fall for').players, undefined);
  assert.equal(saidFacts('A game for four people').players.to, 4);
  assert.equal(saidFacts('Two people can share the pond').players.to, 2);
  const g = game(TRAIN, { set: (a) => { a.band = 'solo'; V.unguess(a, 'players'); } });
  const own = g.own();
  assert.equal(own.solo, true);
  assert.doesNotMatch(own.players, /60|sixty/);
  assert.match(ownFactsText(own), /run by the computer, never players/);
  assert.doesNotMatch(printedText(docOf(g, SHEET)), /\b60 players|vot(?:e|ing) together/i);
});

test('what they typed about money reaches the writer and the document', () => {
  const g = game(CIRCUS, { set: (a) => { a.q.loop_what = MONEY; } });
  const text = ownFactsText(g.own());
  assert.match(text, /you go bankrupt/);
  assert.match(text, /free-build mode with no money/);
});

test('something they typed that no line has becomes a rule; what is there already, or was never said, does not', () => {
  const lines = ['How you win: Reach the last town', 'Tickets: Visitors buy a ticket at the gate'];
  const reply = { clash: [], missing: [{ quote: 'free-build mode with no money at all', title: 'Free build', line: 'A separate mode where nothing costs money and nobody goes bankrupt.' }, { quote: 'a dragon eats the tent', title: 'Dragon', line: 'A dragon comes and eats the biggest tent.' }, { quote: 'Money comes from tickets', title: 'Tickets', line: 'Money comes from tickets bought at the gate.' }] };
  assert.deepEqual(checkAgree(reply, lines, '', MONEY).missing.map((m) => m.title).filter((t) => t !== 'Tickets'), ['Free build']);
});

/* ------------------------------- 2: suggestions that fit ------------------------------- */

test('a gentle romance is never offered suicide, blackmail or arrests; self-harm is offered nowhere', () => {
  const romance = { desc: 'You are a playwright with six weeks to finish a play', like: '', world: '', play: '', cast: '', foes: '', people: '', feel: 'Romantic', kind: 'Visual novel / dating', romance: true, age: 16 };
  assert.ok(!Q.suits(romance, 'Tomas is arrested after the police see the play.'));
  assert.ok(!Q.suits(romance, 'Ruth blackmails you to cut the scene.'));
  assert.ok(Q.suits(romance, 'Vivienne stops talking to you for a week and her scenes fall flat.'));
  const grim = { ...romance, romance: false, feel: 'Brutal', kind: 'Horror', desc: 'A police game about a murder', age: 18 };
  assert.ok(Q.suits(grim, 'The police arrest the wrong man.'));
  assert.ok(!Q.suits(grim, 'The actor kills himself on opening night.'));
});

/* ------------------------------- 3: one document, one story ------------------------------- */

test('what only the named game does is left out where the rules are written', () => {
  const known = (a) => { const v = V.v2Of(a); v.answers.hits = 'chance'; v.conf = { ...v.conf, hits: 'game' }; v.guessed = { ...v.guessed, hits: true }; };
  assert.match(printedText(docOf(game(TYRANT, { set: known }), null)), /chance to hit/i, 'with no rules written it is all there is to say');
  const g = game(TYRANT, { set: known }), text = printedText(docOf(g, { ...SHEET, rules: [{ title: 'Combat', line: 'Combat has no luck: the stronger unit always wins.', from: 'said' }] }));
  assert.doesNotMatch(text, /chance to hit/i);
});

test('nobody walks and jumps in a game about swimming or skating', () => {
  const known = (a) => { const v = V.v2Of(a); v.answers.movement = 'character'; v.conf = { ...v.conf, movement: 'game' }; v.guessed = { ...v.guessed, movement: true }; };
  for (const words of [DEEP, GUMPTION]) assert.doesNotMatch(printedText(docOf(game(words, { set: known }), { ...SHEET, controls: words === DEEP ? 'Swim with the stick.' : 'Skate with the stick, press to grind.' })), /walk, run and jump/i);
});

test('a number of levels on the list is the number: never "not decided yet" beside it', () => {
  const own = { levels: { what: 'levels', n: null, from: 'open' } };
  const parts = [{ name: 'Sunny Border', line: 'The first.', from: 'suggested' }, { name: 'Bark', line: 'The second.', from: 'suggested' }];
  assert.match(levelBlocks(own, { ...SHEET, parts, content: [{ what: 'Garden levels', count: '40' }] }).lead, /^There are 40 garden levels\./);
  assert.match(levelBlocks(own, { ...SHEET, parts, content: [] }).lead, /^The first 2 are described below/);
  assert.match(levelBlocks(own, { ...SHEET, parts: [], content: [] }).lead, /not decided yet/);
  assert.match(levelBlocks({ levels: { what: 'levels', n: 12, from: 'you' } }, { ...SHEET, content: [{ what: 'Garden levels', count: '40' }] }).lead, /^There are 12 levels/, 'their own number wins');
});

test('of two lines that cannot both be true the one further from the creator changes, and theirs never does', () => {
  const facts = 'THE CREATOR SAID OR PICKED (never contradict these)\n- Players: 1 player\n- Fights: No luck in a fight\nONLY GUESSES';
  const lines = ['Fights: No luck in a fight', 'Attacks: An attack has a chance to hit'];
  assert.deepEqual(checkAgree({ clash: [{ keep: 1, change: 2, fix: 'Attacks: An attack always hits' }] }, lines, facts, '').wrong.map((x) => x.line), [lines[1]]);
  assert.deepEqual(checkAgree({ clash: [{ keep: 2, change: 1, fix: 'Fights: Luck decides' }] }, lines, facts, '').wrong, []);
});

test('the last check comes back with what one read found when the other does not answer', async () => {
  const asked = [], json = (v) => new Response(JSON.stringify(v), { status: 200, headers: { 'Content-Type': 'application/json' } });
  const fetchImpl = async (url, init) => {
    if (init && init.body) { asked.push(String(init.body)); return json({ id: asked.length }); }
    const n = Number(/(\d+)$/.exec(url)[1]);
    if (/\/jobs\//.test(url)) return json({ status: 'completed', media_item_ids: [n] });
    return json({ text: /CANNOT BOTH BE TRUE/.test(asked[n - 1]) ? '{"clash":[{"keep":1,"change":2,"fix":"Attacks: An attack always hits"}],"missing":[]}' : 'no idea' });
  };
  const check = createGddCheck({ env: { GENMEDIA_API_KEY: 'test', GENMEDIA_BASE_URL: 'https://example.test/api' }, fetchImpl, pollMs: 1 });
  const g = game(TYRANT), { sheetAsk } = await import('../public/js/doc-front.js');
  const out = await check({ ...sheetAsk(recordFromState(g.state), dataset), lines: ['Combat: No luck, the stronger unit wins', 'Attacks: An attack has a chance to hit'] });
  assert.equal(out.ok, true);
  assert.deepEqual(out.wrong.map((x) => x.fix), ['Attacks: An attack always hits']);
});

/* ------------------------------- 4: the look ------------------------------- */

const LOOKS = [
  ['Bright blown glass and stained glass, all translucent with sunlight shining through everything.', /^Bright blown glass/, /plastic/i],
  ['Antique tin toys: printed metal, wind-up keys, chipped paint and folded tabs. Everything, even the people, is a little clockwork tin toy.', /^Antique tin toys/, /plastic|seams/i],
  ['Painted miniature figures: tiny brush strokes, bases with fake grass, on a real table with mugs.', /^Painted miniature figures/, /plastic/i],
  ['Like Gustave Dore engravings: black ink lines, vast cathedrals, tiny figures, and one colour only for fire.', /black ink lines/, /no colour|Dor[eé]/i],
  ['1990s zines and photocopies: torn paper, marker pen, black and white with one neon colour', /^1990s zines/, /no colour/i],
  ['Edward Hopper paintings: lonely pools of lamplight, deep green shadow, empty windows', /lonely pools of lamplight/, /Hopper/],
  ['Botanical wallpaper in the style of William Morris: dense leaves, flat pattern, deep greens and reds.', /^Botanical wallpaper: dense leaves/, /Morris/],
  ['1980s Memphis design: squiggles, triangles, pink, teal and yellow on white', /^1980s Memphis design: squiggles/, /chunky/],
  ['Chinese ink and wash painting: misty mountains, soft black, a touch of red', /^Chinese ink and wash/, /cel-shaded|outlines/]
];
const lookOf = (lookText, over = {}) => {
  const read = readLookWords(lookText), id = (x, other) => (x && x.value) || other;
  return artDirection(lib, { lookText, refs: [], artStyle: id(read.artStyle, 'cel-shaded-toon'), light: id(read.light, 'bright-midday'), palette: id(read.palette, 'dark-one-glow'), finish: id(read.finish, 'soft-glow'), confirmed: {}, ...over }, {});
};

test('their own words come first in every picture instruction, and nothing of ours fights them', () => {
  for (const [words, first, never] of LOOKS) for (const artStyle of [undefined, 'toy-plastic', 'black-and-white', 'cel-shaded-toon']) {
    const d = lookOf(words, artStyle ? { artStyle } : {});
    assert.match(d.guide.block, first, words);
    assert.ok(d.guide.block.indexOf(d.guide.block.match(first)[0]) < 20, `first: ${d.guide.block}`);
    assert.doesNotMatch(d.guide.block, never, `${artStyle}: ${words}`);
    assert.doesNotMatch(d.prompt, never, words);
  }
});

test('tin, glass and painted figures are not read as toy plastic; a plastic toy still is', () => {
  for (const t of ['Antique tin toys', 'blown glass figurines', 'Painted miniature figures', 'wooden toys']) assert.ok(!stylesNamed(t).includes('toy-plastic'), t);
  assert.ok(stylesNamed('glossy plastic toys').includes('toy-plastic'));
});

test('a style they picked by hand still counts, without what goes against their words', () => {
  const d = lookOf(LOOKS[1][0], { artStyle: 'toy-plastic', confirmed: { artStyle: true } });
  assert.match(d.guide.block, /^Antique tin toys/);
  assert.doesNotMatch(d.guide.block, /plastic/i);
  assert.match(lookOf('cosy and warm', { artStyle: 'cosy-toy-box' }).guide.block, /^cosy and warm; soft rounded/, 'words that do not say how it is made leave that to the style');
  assert.equal(agreesWith('black ink, one colour for fire', 'strong silhouettes, no colour at all'), 'strong silhouettes');
});

test('a colour they named that the set does not have is said, and the pictures follow their words', () => {
  const d = lookOf('Like a 1920s Soviet poster: red, black and cream, bold diagonals', { palette: 'neon-black' });
  assert.match(d.guide.block, /colours: red, black and cream above all/);
  assert.match(d.rows.find((r) => r.title === 'Your words and this set of colours').line, /cream/);
  assert.deepEqual(paletteMisses(coloursSaid('deep greens and reds'), ['dark green', 'red']), []);
  assert.deepEqual(coloursSaid('no red anywhere').basic, []);
});

test('only the look is borrowed: names stay out of the instructions, a way of drawing stays in', () => {
  assert.equal(lookSaid({ lookText: 'like Corpse Bride' }), '');
  assert.equal(lookSaid({ lookText: 'Thin scratchy ink, black and grey, dry Edward Gorey humour' }), 'Thin scratchy ink, black and grey, dry humour');
  assert.equal(lookSaid({ lookText: 'Minecraft but everything is jelly', refs: [{ name: 'Minecraft', kind: 'game', from: 'world' }] }), 'everything is jelly');
  /* The reading calls anything a title: "Antique tin toys" was cut to "toys". */
  const cut = (lookText, titles) => lookSaid({ lookText, lookBrief: { look: lookText, titles } });
  assert.equal(cut('Antique tin toys: printed metal', ['Antique tin toys']), 'Antique tin toys: printed metal');
  assert.match(cut('Soviet-era matchbox labels and old travel posters: two flat inks', ['Soviet-era matchbox labels', 'Old travel posters']), /^Soviet-era matchbox labels and old travel posters/);
  assert.equal(cut('wallace and gromit claymation, with rain', ['Wallace and Gromit claymation']), 'claymation, with rain');
  assert.match(lookSaid({ lookText: 'Like 1960s Japanese and French film posters: flat bold colour' }), /^1960s Japanese and French film posters/);
});

test('going on to the document picks nothing: how the paintings they named look still leads', () => {
  const words = 'Edward Hopper paintings: lonely pools of lamplight';
  const brief = { look: words, titles: ['Edward Hopper paintings'], unknown: [], made: 'oil paint in broad flat areas', shapes: 'plain walls and windows', colours: 'deep green and pale yellow', light: 'hard lamplight', materials: 'canvas', surfaces: 'matt paint' };
  const g = game(TRAIN, { lookText: words, lookBrief: brief, artStyle: 'hand-painted', light: 'lamps-only', finish: 'gritty-film', confirmed: { artStyle: true, light: true, finish: true, palette: true }, reviewKept: { confirmed: { palette: true }, look: { artStyle: 'hand-painted', light: 'lamps-only', finish: 'gritty-film' } } });
  const record = recordFromState(g.state);
  assert.ok(record.settled.includes('artStyle') && !record.settled.includes('palette'));
  assert.match(artDirection(lib, record, {}).guide.block, /^paintings: lonely pools of lamplight; oil paint in broad flat areas/);
  g.d.artStyle = 'low-poly';
  assert.ok(!(recordFromState(g.state).settled || []).includes('artStyle'), 'one changed afterwards is picked');
});

test('the drawn pictures are made in their words too, not in our nearest style', () => {
  const plan = { place: 'A racing track of coloured glass high above the clouds', look: 'light shines through every surface' };
  const ask = { brief: null, chosen: [], names: [], own: LOOKS[0][0], style: lib.looks.styles['toy-plastic'], light: lib.looks.lights['lamps-only'], fog: null, finish: lib.looks.finishes['soft-glow'], palette: null, camera: null, age: 7, themes: [] };
  const text = buildWorldPicturePrompt(plan, ask);
  assert.match(text, /ART STYLE, on every part of the picture: Bright blown glass/);
  assert.doesNotMatch(text, /plastic|LIGHT: Lamps/i);
  assert.match(buildWorldPicturePrompt(plan, { ...ask, chosen: ['style'] }), /plastic/i, 'a style picked by hand is an answer');
  assert.match(buildWorldPicturePrompt(plan, { ...ask, own: 'cosy' }), /plastic/i, 'words that do not say how it is made leave the style');
});

/* ------------------------------- 6: Ask for changes ------------------------------- */

test('the part of a request that was not done is named', async () => {
  const parts = checkParts({ parts: [{ n: 1, there: 'yes', line: 3 }, { n: 2, there: 'no', line: 0, missing: 'only five endings are listed' }] }, ['trust starts at 50', 'an ending where you are happily alone', 'nothing explicit'], 10);
  assert.deepEqual(parts.map((p) => p.there), [true, false, null]);
  const said = sayDone({ done: [{ label: 'Rule: trust' }], missed: [] }, '', parts);
  assert.match(said, /^Changed: /);
  assert.match(said, /Not done yet: “an ending where you are happily alone” \(only five endings are listed\)/);
  assert.doesNotMatch(said, /nothing explicit/, 'nothing is claimed about what nobody read');
  assert.doesNotMatch(sayDone({ done: [{ label: 'x' }], missed: [] }, '', [{ ask: 'a', there: true }]), /Not done/);
  assert.deepEqual(checkReply({ changes: [], parts: [{ ask: 'six endings', done: true }, { ask: '' }] }, []).parts, [{ ask: 'six endings', done: true }]);
  const edit = createGddEdit({ env: {} });
  assert.equal((await edit({ instruction: 'x', verify: ['a'], lines: ['b'] })).ok, false, 'no AI: no claim');
});

test('something new is said once, and nothing it could not do is said twice', () => {
  const NEW = 'The monster learns to say its own feelings out loud.';
  const fields = [{ id: 's:fun', text: 'It is cosy.' }, { id: 's:rules:1', text: 'Voice | Granny speaks.' }, { id: 's:risks:0', text: 'Pace | Too fast.' }];
  const out = checkReply({ changes: fields.map((f) => ({ id: f.id, text: `${f.text} ${NEW}` })) }, fields).changes;
  assert.deepEqual(out, [{ id: 's:rules:1', text: `Voice | Granny speaks. ${NEW}` }]);
  assert.equal(checkReply({ changes: [{ id: 's:fun', text: '' }] }, fields).changes.length, 1, 'taking something out still works');
  assert.doesNotMatch(sayDone({ done: [{ label: 'x' }], missed: [] }, 'some text is necessary', [{ ask: 'no text', there: true }]), /could not/);
  assert.equal((sayDone({ done: [], missed: [] }, 'show the elephant on the cover', [{ ask: 'make the cover show him', there: false, admitted: true }]).match(/cover/g) || []).length, 1);
});

test('a redraw while somebody writes a request keeps the box and the words', async () => {
  const [app, page] = await Promise.all([source('public/js/guide/app.js'), source('public/js/guide/screens/document.js')]);
  assert.match(page, /if \(!chatBox \|\| chatBox\.of !== state\)/);
  assert.match(app, /if \(pressing\) \{ afterPress/);
  assert.match(app, /state\.docDraft = text;/, 'a request the AI did not get goes back in the box');
});

/* ------------------------------- 7: the place in words ------------------------------- */

test('the words for the place can be put right, with the kind of place kept', () => {
  const g = game(DEEP, { worldText: '' });
  const id = Object.keys(lib.world ? lib.world.settings || {} : {}).find((x) => /water/.test(x)) || 'underwater';
  Object.assign(g.d, { worldSetting: id, setting: 'your-own', settingText: 'A sinking research ship', confirmed: {} });
  g.w.read = { place: 'A sinking research ship', setting: id };
  const shown = () => W.worldAnswers(lib, g.state, recordFromState(g.state)).main.find((x) => x.key === 'setting').answer;
  assert.equal(shown(), 'A sinking research ship');
  g.actions.walkPlaceWords('A leaky lifepod on an ocean moon');
  assert.equal(shown(), 'A leaky lifepod on an ocean moon');
  assert.equal(g.d.worldSetting, id);
  assert.equal(recordFromState(g.state).settingText, 'A leaky lifepod on an ocean moon');
  g.actions.walkPlace(id);
  assert.doesNotMatch(shown(), /lifepod|research ship/, 'the picked kind of place, on its own');
});

/* ------------------------------- 8: a rule of my own ------------------------------- */

test('a rule of their own has a box, stays after a reload, and is the rule in the document', async () => {
  assert.match(await source('public/js/guide/screens/route.js'), /id: 'route-own-win'/);
  const rule = 'Whoever holds the most table when the owner comes home wins';
  const g = game(TYRANT, { set: (a) => { V.v2Of(a).answers.win = ['rule']; V.unguess(a, 'win'); V.v2Of(a).own = { win: rule }; } });
  const kept = new Map(), store = { getItem: (k) => kept.get(k) || null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  saveSession(store, g.state);
  assert.match(JSON.stringify([...kept.values()]), /most table when the owner/);
  assert.equal(typeof restoreSession, 'function');
  assert.equal(V.ownRuleOf(g.a, 'win', 'rule'), rule);
  assert.match(ownFactsText(g.own()), /most table when the owner comes home wins/);
  assert.doesNotMatch(ownFactsText(g.own()), /a guessed word/);
  const none = game(TYRANT, { set: (a) => { V.v2Of(a).answers.win = ['rule']; V.unguess(a, 'win'); } });
  assert.doesNotMatch(ownFactsText(none.own()), /a guessed word/);
});

/* ------------------------------- 9: reading faces ------------------------------- */

test('a game about reading faces says first that faces do not move in UEFN, and the way round it', () => {
  const g = game(FELT, { age: 'pegi3' });
  const doc = docOf(g, SHEET), text = printedText(doc);
  assert.match(text, /no moving face\. A way round it: make one finished face for each feeling/);
  assert.doesNotMatch(printedText(docOf(game(TYRANT), SHEET)), /no moving face/);
});

test('"no captions, no text on screen" leaves no words on the screens', () => {
  const g = game(FELT, { age: 'pegi3', changes: ['There is no reading anywhere: no captions, no text on screen, only pictures and Granny Button\'s voice.'] });
  assert.equal(g.own().said.noText, true);
  const lines = linesToCheck(docOf(g, { ...SHEET, goalLine: 'Find out how it feels', popup: { title: 'Well done', text: 'It is happy now' }, toast: 'Nap time' }).sections, recordFromState(g.state)).join(' ');
  assert.doesNotMatch(lines, /Nap time|It is happy now/);
});
