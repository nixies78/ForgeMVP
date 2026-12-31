/**
 * The finished design document is the creator's own game (2026-12-29). In a test of 20 games the template of the nearest kind won over what people
 * wrote: a falling-block game became an escape room, one button and endless became eight levels and a finish line, 3 against 3 became 5-10 players.
 * None of those 20 is named here on purpose: the rules have to hold for games nobody has tried.
 *
 * Run:  node tests/own-document.test.mjs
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
const { saidFacts } = await import('../public/js/own-words.js');
const { ownGame, ownFactsText } = await import('../public/js/own-game.js');
const { castPrompts, colourUses } = await import('../public/js/gdd-own.js');
const { checkSections, fitText, rulesFor, tidyProse } = await import('../public/js/gdd-check.js');
const { checkWrong } = await import('../server/gdd-sheet.mjs');
const { askedName, changeDesign, checkDone, itemsOf, onlyAsked, printedText, sayDone } = await import('../public/js/doc-changes.js');
const { worldPicFor, worldPicStale } = await import('../public/js/guide/world-pic.js');
const { applyWorld } = await import('../public/js/world-words.js');
const { viewIn } = await import('../public/js/route/said-about.js');
const { feelingsFor } = await import('../public/js/guide/feelings.js');
const { plainColour } = await import('../public/js/look-direction.js');

const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
dataset.arch = arch;
connectRoute(dataset);
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));

function game(like, desc, { age = 'pegi7', walk = {}, name = '', ...design } = {}) {
  const state = createState(dataset);
  const a = RouteEngine.newState();
  const text = [like, desc].filter(Boolean).join('. ');
  a.desc = text;
  a.playsLike = like;
  V.v2Of(a);
  V.settleDescribed(arch, a, { text, read: null });
  a.age = age;
  state.gameName = name;
  Object.assign(state.design, { route: a, playsLike: like, desc, tone: 'full-of-wonder', worldSetting: 'medieval-fantasy', palette: 'dark-one-glow', confirmed: { palette: true }, ...design });
  Object.assign(W.walkOf(state), { age: true, feel: true, world: true, ...walk });
  assert.ok(applyRouteToState(state, dataset, lib).ok);
  return state;
}
const docOf = (state, more = {}) => { const record = recordFromState(state); return buildProDocument({ dataset, lib, record, edits: state.design.edits, authored: {}, ai: null, front: (state.design.front || {}).data || null, mobs: W.mobsOf(state), people: W.peopleOf(state), ...more }); };
const all = (doc) => printedText(doc);

/* ------------------------------- what they typed ------------------------------- */

test('numbers, sides and endings are read out of plain sentences', () => {
  assert.deepEqual(saidFacts('Two teams of three, five minute matches').players, { from: 6, to: 6 });
  assert.equal(saidFacts('A quiet game for one player').players.to, 1);
  assert.ok(saidFacts('It never ends, you just go for a high score').endless);
  assert.ok(saidFacts('There are no enemies and you cannot lose').noFight);
  assert.ok(saidFacts('There are no enemies and you cannot lose').noLose);
});

test('what they typed wins over the template, for games nobody has tried', () => {
  const rows = [
    ['Tetris', 'Falling shop signs that you turn to fill a wall. It never ends, you play for a high score. One player.', [/One player/], [/escape room/i, /finish line/i, /teammates?/i, /\bthe last level\b/i]],
    ['Rocket League', 'Snow ploughs push a giant snowball. Two teams of two, four minute matches.', [/\b2 (?:against|v|vs) 2|two teams of two|2 on each/i, /4 minutes/], [/5[-\u2013]10 players/, /10[-\u2013]20 players/, /5[-\u2013]15 min/]],
    ['Unpacking', 'Put your late grandfather\'s tools back where they belong in his shed. No enemies, no score and you cannot lose. One player.', [/One player/], [/\bgame over\b/i, /leaderboard/i, /enemy pool/i, /escape room/i]]
  ];
  for (const [like, desc, yes, no] of rows) {
    const text = all(docOf(game(like, desc)));
    for (const re of yes) assert.match(text, re, desc);
    for (const re of no) assert.doesNotMatch(text, re, desc);
  }
});

test('no stock quest, no other game on the cover, and a hell for nobody of seven', () => {
  const doc = docOf(game('Overcooked', 'Penguins run a soup kitchen on an iceberg that keeps tipping over'), { worldPic: 'data:image/png;base64,AA' });
  const text = all(doc);
  assert.doesNotMatch(text, /Old Mara|iron key|wolves|hellscape|demon/i);
  assert.equal(doc.cover.photo, 'data:image/png;base64,AA', 'their own place is the cover');
});

/* ------------------------------- the last check ------------------------------- */

test('sentences against the facts go, the rest of the paragraph stays, and their own words are never touched', () => {
  const state = game('Flappy Bird', 'A paper plane over a city. One button. It never ends. One player.');
  const record = recordFromState(state), own = ownGame(record, dataset), rules = rulesFor(own, record);
  assert.equal(fitText('Tap to rise. Reach the finish line with your teammates. Let go to fall.', rules).replace(/\s+/g, ' '), 'Tap to rise. Let go to fall.');
  assert.equal(fitText('There is no finish line.', rules), 'There is no finish line.');
  const { sections, taken } = checkSections([{ id: 'mechanics', blocks: [{ type: 'para', title: 'Win', text: 'Beat level 8. Fly far.' }, { type: 'para', text: record.desc }] }], own, record);
  assert.equal(sections[0].blocks[0].text, 'Fly far.');
  assert.equal(sections[0].blocks[1].text, record.desc);
  assert.equal(taken, 1);
  assert.match(ownFactsText(own), /It never ends/);
});

test('doubled words and full stops', () => {
  assert.equal(tidyProse('The the bird falls.. It was was slow .'), 'The bird falls. It was slow.');
  assert.equal(tidyProse('Wait... it had had enough'), 'Wait... it had had enough');
});

test('the AI reader only changes a line that goes against words that are really theirs', () => {
  const facts = 'THE CREATOR\'S OWN WORDS (these always win)\n- What you do in it: Two players carry a piano up a hill\n- It plays most like (how it plays only, never its world, characters or look): Human Fall Flat\n\nFACTS\n- Players: 2 players\nTHE CREATOR SAID OR PICKED (never contradict these)\n- Moving: Walk, run and jump\nKNOWN FROM THE GAME THEY NAMED (true unless their own words say otherwise)\n- Falling: You fall back to the last ledge';
  const lines = ['Players: up to eight friends carry it together', 'Moving: Walk, run and jump', 'The piano has a 30 second timer', 'Falling: you start again'];
  const wrong = (w) => checkWrong({ wrong: [w] }, lines, facts);
  assert.deepEqual(wrong({ line: 1, quote: 'Two players carry a piano', fix: '1. Players: two friends carry it together' }).map((x) => x.fix), ['Players: two friends carry it together'], 'and the number in front of it is not text');
  assert.equal(wrong({ line: 2, quote: 'Walk, run and jump', fix: 'Walk and run' }).length, 0, 'the line says what they said');
  assert.equal(wrong({ line: 3, quote: 'there is no timer', fix: '' }).length, 0, 'they never said that');
  assert.equal(wrong({ line: 3, quote: 'how it plays only, never its world', fix: '' }).length, 0, 'our own label');
  assert.equal(wrong({ line: 4, quote: 'You fall back to the last ledge', fix: '' }).length, 0, 'the game they named is not them');
});

/* ------------------------------- the name ------------------------------- */

test('the name is asked for once, last, and may be left empty', () => {
  const state = game('Tetris', 'Falling shop signs');
  state.screen = 'design';
  const steps = W.walkSteps(dataset, state);
  assert.deepEqual(steps.slice(-2), ['name', 'logo']);
  assert.equal(steps.filter((x) => x === 'name').length, 1);
  assert.ok(W.walkReady(state, 'name'), 'nothing has to be written');
  assert.match(all(docOf(game('Tetris', 'Falling shop signs', { name: 'Signs of Life' }))), /Signs of Life/);
});

test('the bar at the top only goes on, whatever pages come and go', () => {
  const order = ['age', 'feel', 'world', 'found', 'colour', 'hero', 'sketch', 'crowd', 'people', 'fight', 'mobs', 'foe', 'name'].map(W.walkShare);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

/* ------------------------------- asking for changes ------------------------------- */

const SHEET = () => ({ sheet: 2, typeLabel: 'Falling block puzzle', tagline: 'Fill the wall', pitch: 'Turn falling signs to fill the wall.', win: 'Fill the wall.', lose: 'The wall overflows.', rules: [{ title: 'Turning', line: 'Tap to turn a sign.', from: 'said' }], parts: [], content: [], pillars: [], hud: [], systems: [], risks: [], devices: [], make: [], open: [], firstMinute: [], similar: [] });

test('a change is made to the real thing, looked for in the document, and only then called done', () => {
  const state = game('Tetris', 'Falling shop signs for one player', { name: 'Untitled' });
  state.design.front = { data: SHEET() };
  const record = recordFromState(state), own = ownGame(record, dataset);
  const holder = { name: 'Untitled', design: state.design };
  const items = itemsOf({ name: holder.name, design: state.design, doc: docOf(state), own, sheet: state.design.front.data });
  const changed = changeDesign(holder, items, { changes: [{ id: 'name', text: 'Sign Drop' }, { id: 's:rules:0', text: 'Turning | Swipe to turn a sign.' }, { id: 'f:players', text: '2 players' }] });
  state.gameName = holder.name;
  const now = all(docOf(state));
  assert.match(now, /Sign Drop/);
  assert.match(now, /Swipe to turn a sign/);
  assert.match(now, /2 players/);
  const said = checkDone(changed, now);
  assert.deepEqual([said.done.length, said.missed.length], [3, 0]);
  const lie = checkDone([{ id: 's:win', label: 'Rule: win', before: 'a', after: 'Reach the moon' }], now);
  assert.equal(lie.done.length, 0);
  assert.match(sayDone(lie), /not done/);
  assert.match(sayDone({ done: [], missed: [] }, "I couldn't add music"), /could not do this: add music/);
});

/* ------------------------------- the picture of the place ------------------------------- */

test('the picture of their world stays after a small edit, with a note that it is older', () => {
  const state = game('Tetris', 'Falling shop signs', { worldText: 'A rainy shopping street' });
  const record = recordFromState(state);
  state.design.walk.worldPic = { src: 'data:street', from: { words: 'other words', answers: 'x', age: 7 } };
  assert.equal(worldPicFor(state.design, record), 'data:street');
  assert.ok(worldPicStale(state.design, record));
});

/* ------------------------------- colours and prompts ------------------------------- */

test('no health bar, hearts or ammo among the colours of a game without them, and no "common enemy"', () => {
  const state = game('Unpacking', 'Put tools back in a shed. No enemies and you cannot lose. One player.', { playText: 'A grandchild in muddy boots' });
  const record = recordFromState(state), own = ownGame(record, dataset);
  const uses = colourUses(own, null, [{ role: 'main', name: 'Main', use: 'Health bar, dialog headers, selected tab' }, { role: 'accent', name: 'Accent', use: 'Objective marker, main button, crosshair' }, { role: 'life', name: 'Health', use: 'The red health bar and hearts' }]);
  assert.equal(uses.length, 2);
  assert.doesNotMatch(JSON.stringify(uses), /health|heart|crosshair/i);
  const prompts = castPrompts(record, own, { enemy: 'A common enemy from this game, three-quarter view', character: "A character the creator adds to this game (not the player's own Fortnite outfit), three-quarter view" });
  assert.deepEqual(prompts, [{ title: "The player's character", line: 'A grandchild in muddy boots, three-quarter view' }]);
  assert.doesNotMatch(all(docOf(state)), /colours: ground|structure, light for/);
});

test('a colour is said in words', () => {
  assert.deepEqual(['#1B2748', '#FFFFFF', '#E8483F', '#FFD84A', '#8C5A3C', '#000000', '#808080'].map(plainColour), ['very dark blue', 'white', 'red', 'yellow', 'brown', 'black', 'grey']);
});

/* ------------------------------- found by using it from start to finish ------------------------------- */

test('a new name is a new name and nothing else, and what nobody asked about stays', () => {
  assert.equal(askedName('Call it Buoy Brawl'), 'Buoy Brawl');
  assert.equal(askedName('please change the title to "Night Ferry".'), 'Night Ferry');
  assert.equal(askedName('Rename the game to Moss and Bone'), 'Moss and Bone');
  for (const no of ['make it for two players', 'call it something funnier', 'Call it Night Ferry and make it shorter', 'change the title screen']) assert.equal(askedName(no), '', no);
  const items = [{ id: 'f:players', label: 'Rule: players', text: '6 players' }, { id: 's:pitch', label: 'The pitch', text: 'Three on three football' }, { id: 's:win', label: 'Rule: win', text: 'Most goals' }];
  const answer = { changes: [{ id: 'f:players', text: '2 players' }, { id: 's:pitch', text: 'One on one football' }, { id: 's:win', text: 'First to the drain' }] };
  assert.deepEqual(onlyAsked('make the drain the way to win', items, answer).changes.map((c) => c.id), ['s:win']);
  assert.equal(onlyAsked('make it 1 against 1', items, answer).changes.length, 3);
});

test('"two on two" is four players, whatever sum the AI did', () => {
  const state = game('Rocket League', 'Snow ploughs push a giant snowball. Three against three.');
  const own = ownGame(recordFromState(state), dataset);
  const items = itemsOf({ name: '', design: state.design, doc: docOf(state), own, sheet: null });
  changeDesign({ name: '', design: state.design }, items, { changes: [{ id: 'f:players', text: '2 players: two on two' }] });
  assert.match(all(docOf(state)), /4 players: two teams of two/);
});

test('"two people can share it" is one or two; a song of two minutes ends', () => {
  assert.deepEqual(saidFacts('Two people can share the pond').players, { from: 1, to: 2 });
  assert.deepEqual(saidFacts('Two people carry a piano').players, { from: 2, to: 2 });
  const own = ownGame(recordFromState(game('Guitar Hero, but gentle', 'You conduct a choir of frogs. Songs last two minutes. Nobody loses.')), dataset);
  assert.equal(own.endless, false);
});

test('the place and the hour are the ones they wrote, not a set from the list', () => {
  const design = { worldText: 'A street in a little town at dusk', lookText: 'pastel, impossible shapes', confirmed: {}, walk: {} };
  applyWorld(design, lib, { setting: 'surreal-dreamscape', place: 'A street in a little town', themes: [], light: 'overcast', said: {} });
  assert.equal(design.settingText, 'A street in a little town');
  assert.equal(design.setting, 'your-own');
  assert.equal(design.lookHints.light, 'dusk');
});

test('fixed camera angles show the character from outside', () => {
  assert.deepEqual(viewIn('wobbly textures, fixed camera angles and thick fog'), { view: 'third-person', camera: 'room' });
  assert.equal(viewIn('soft watercolour'), null);
});

test('a gentle music game is not "so fast you barely think"', () => {
  const ids = Object.keys(lib.tone || lib.tones || {});
  const got = feelingsFor({ kind: 'rhythm', answers: {}, desc: 'Guitar Hero, but gentle. Nobody loses.' }, new Set(ids));
  assert.ok(got.length && !got.includes('so-fast-you-barely-think'), got.join());
});
