/**
 * The design walk after "Here's your game" (2026-12-27, Edward): the age rating and the feeling are always asked and never picked for
 * the creator; the look comes from their words and real pictures; the character only when players can see one. And the fault that led to
 * it: "Bright and bold" for Doom, shown as if it were sure.
 *
 * Run:  node tests/design-walk.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readFile } from 'node:fs/promises';

const url = (p) => new URL(`../${p}`, import.meta.url);
const readJson = async (p) => JSON.parse(await readFile(url(p), 'utf8'));
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { createState } = await import('../public/js/guide/state.js');
const { RouteEngine, connectRoute } = await import('../public/js/route/apply.js');
const V = await import('../public/js/route/v2-route.js');
const L = await import('../public/js/look-match.js');
const W = await import('../public/js/guide/walk.js');
const { lookGuess } = await import('../public/js/design-looks.js');
const { buildWorldPrompt, cleanAsk, cleanBoxes, createWorldRead, loadWorldLists } = await import('../server/world-read.mjs');

const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
dataset.arch = arch;
connectRoute(dataset);
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));
const games = await readJson('tests/bench/looks-top100.json');

function described(text) {
  const state = createState(dataset);
  const a = RouteEngine.newState();
  a.desc = text;
  V.v2Of(a);
  V.settleDescribed(arch, a, { text, read: null });
  state.design.route = a;
  state.design.desc = text;
  state.screen = 'design';
  return state;
}

/* ------------------------------- looks that agree ------------------------------- */

test('over the hundred games, no guessed look clashes with the setting, the subjects or the rating', () => {
  const clash = (x, style) => L.styleClashes(style, L.lookContext({ worldSetting: x.setting, themes: x.themes, ageBand: `pegi${x.age}` }));
  let before = 0;
  const after = [];
  let right = 0;
  for (const x of games) {
    const usual = lookGuess(lib, { gameTypeKey: x.type, confirmed: {} }).artStyle;
    if (clash(x, usual)) before += 1;
    const design = { desc: x.desc, worldSetting: x.setting, themes: x.themes, confirmed: {}, route: { age: x.age ? `pegi${x.age}` : null, v2: { world: { styles: x.styles, sure: { style: x.sure } } } } };
    L.agreeLook(design, x.type, lib);
    const now = lookGuess(lib, { ...design, gameTypeKey: x.type }).artStyle;
    if (clash(x, now)) after.push(`${x.name}: ${now}`);
    if (x.known.includes(now)) right += 1;
  }
  assert.ok(before >= 4, `the usual look of the game type clashes for some (${before}), or this test proves nothing`);
  assert.deepEqual(after, []);
  assert.ok(right >= 70, `the guess is the real game's look for ${right} of 100`);
});

test('Doom is never bright, whatever the AI says about it', () => {
  for (const styles of [[], ['bright-and-bold'], ['bright-and-bold', 'toy-plastic']]) {
    const d = { desc: 'doom but with better gprHICAS', worldSetting: 'hellscape', themes: ['demons-and-occult'], confirmed: {}, route: { age: 'pegi18', v2: { world: { styles } } } };
    L.agreeLook(d, 'solo_story', lib);
    const style = lookGuess(lib, { ...d, gameTypeKey: 'solo_story' }).artStyle;
    assert.ok((L.STYLE_MOOD[style] || 0) <= 0, `${styles}: ${style}`);
  }
});

test('the pictures keep to the rating, and the creator\'s own words win over the mood', () => {
  for (const age of [3, 7, 12, 16]) for (const x of L.matchLooks(lib, { words: 'dark bloody horror', age }, { limit: 30 })) assert.ok(x.look.age <= age, `${x.look.label} at ${age}`);
  const hell = { setting: 'hellscape', themes: ['demons-and-occult'], age: 18 };
  assert.ok(L.matchLooks(lib, { ...hell, words: '' }, { limit: 12 }).every((x) => x.look.mood < 1));
  const cartoon = L.matchLooks(lib, { ...hell, words: 'a cute cartoon' }, { limit: 6 });
  assert.ok(cartoon.some((x) => x.look.mood >= 1), 'asked for, so offered');
  assert.ok(L.scoreLook(lib.lookPictures.looks[0], { words: `not ${lib.lookPictures.looks[0].label}` }).own < 0, '"not X" rules X out');
});

test('every look picture has its file, a real style and only settings and themes Forge knows', async () => {
  const world = await readJson('public/data/library/world-lists.json');
  for (const x of lib.lookPictures.looks) {
    assert.ok(fs.statSync(url(`public/${L.lookPicSrc(x.id)}`)).size > 2000, x.id);
    assert.ok(lib.looks.styles[x.style], `${x.id} ${x.style}`);
    for (const s of x.settings) assert.ok(world.settings[s], `${x.id} ${s}`);
    for (const t of x.themes) assert.ok(world.themes[t], `${x.id} ${t}`);
  }
  for (const s of Object.keys(L.SETTING_MOOD)) assert.ok(world.settings[s], s);
  for (const t of Object.keys(L.THEME_MOOD)) assert.ok(world.themes[t], t);
  for (const s of Object.keys(L.STYLE_MOOD)) assert.ok(lib.looks.styles[s], s);
  for (const t of Object.keys(L.TONE_MOOD)) assert.ok(lib.tone[t], t);
});

/* ------------------------------- the creator's words decide (2026-12-28) ------------------------------- */

const pic = (label) => { const x = lib.lookPictures.looks.find((l) => l.label === label); assert.ok(x, label); return x; };
const rec = (words, desc, worldSetting, themes, age) => ({ lookText: words, desc, worldSetting, themes, tone: null, route: { age } });
/** The first page and four pages of "Show different ones", by Forge alone and after an AI that also put forward `ai`. */
function pagesOf(r, ai) {
  const ranked = ai.map((l) => pic(l).id);
  const looks = (ids) => ids.map((id) => L.lookPicById(lib, id));
  const run = (order) => {
    const first = W.picturesToShow(lib, r, { ranked: order });
    const others = [];
    let seen = first;
    for (let i = 0; i < 4; i += 1) { const more = W.picturesToShow(lib, r, { ranked: order, seen }); others.push(...more); seen = [...new Set([...seen, ...more])]; }
    return { first: looks(first), others: looks(others) };
  };
  return { alone: run([]), withAi: run(ranked) };
}
const CASES = [
  /* Edward's game, with the AI's real answer of 28 December: five that fit, then horror. */
  { r: rec('Toy box bold child friendly like toy soldiers', 'Doom but with updated graphics', 'hellscape', ['demons-and-occult'], 'pegi16'), mood: 1, best: 'Toy plastic',
    ai: ['Toy plastic', 'Bright and chunky 3D', 'Rounded cartoon 3D', 'Tidy toy town', 'Cut paper', 'Cardboard', 'Horror comic', 'Pulp adventure cover', 'Printed comic', 'Military', 'Blood-red gothic'], never: ['Horror comic', 'Blood-red gothic', 'Military'] },
  { r: rec('Toy box bold child friendly like toy soldiers', 'Doom but with updated graphics', 'hellscape', ['demons-and-occult'], 'pegi18'), mood: 1, best: 'Toy plastic',
    ai: ['Toy plastic', 'Horror comic', 'Iron and diesel', 'Dark fantasy'], never: ['Horror comic', 'Iron and diesel', 'Dark fantasy', 'Military'] },
  { r: rec('grim, dark and bloody', 'a gentle farming game with cute animals', 'countryside-village', ['farming-and-gardening', 'pets-and-animal-care'], 'pegi16'), mood: -1, best: 'Dark fantasy',
    ai: ['Dark fantasy', 'Storybook watercolour', 'Cosy handmade', 'Candy land'], never: ['Storybook watercolour', 'Cosy handmade', 'Candy land', 'Painted anime countryside'] },
  { r: rec('cute and cuddly', 'a zombie survival shooter', 'post-apocalypse', ['zombies-outbreak'], 'pegi12'), mood: 1, best: 'Sweet pastel',
    ai: ['Sweet pastel', 'Rust and ruin', 'Low-res horror'], never: ['Rust and ruin', 'Low-res horror'] },
  { r: rec('dark and grimy, like an old horror film, with bright red lights', 'a party game for kids', 'ugc-hub-and-obby', ['memes-and-absurd'], 'pegi16'), mood: -1, best: 'Light through the dark',
    ai: ['Light through the dark', 'Bright and chunky 3D', 'Toy plastic'], never: ['Bright and chunky 3D', 'Toy plastic'] }
];

test('words for the look decide: no picture goes against them, first page or later, from the AI or from Forge', () => {
  for (const c of CASES) {
    assert.equal(L.wordsMood(c.r.lookText), c.mood, c.r.lookText);
    for (const [how, got] of Object.entries(pagesOf(c.r, c.ai))) {
      const where = `${c.r.lookText} (${how})`;
      assert.ok(got.first.length >= 3 && got.first.length <= W.SHOWN, `${where}: ${got.first.length}`);
      assert.ok(got.first.some((x) => x.label === c.best), `${where}: ${got.first.map((x) => x.label)}`);
      for (const x of [...got.first, ...got.others]) {
        assert.ok(!c.never.includes(x.label), `${where}: ${x.label}`);
        assert.ok(x.mood * c.mood > -2, `${where}: ${x.label}`);
      }
      assert.ok(got.first.every((x) => x.mood * c.mood >= 0 || how === 'withAi'), `${where}: ${got.first.map((x) => x.label)}`);
      assert.ok(got.others.length > 0, `${where}: there are different ones to show`);
    }
  }
});

test('a way of drawing keeps to that way, with fewer pictures rather than wrong ones', () => {
  const bw = pagesOf(rec('black and white film', 'Mario Kart on the moon', 'cartoon-mascot-world', ['mascot-platform-heroes'], 'pegi12'), ['Black and white noir', 'Rounded cartoon 3D']);
  for (const got of [bw.alone, bw.withAi]) {
    assert.ok(got.first.length > 0 && got.first.length < W.SHOWN);
    for (const x of [...got.first, ...got.others]) assert.match(x.words.join(), /black and white|monochrome|ink/, x.label);
  }
  const pixels = pagesOf(rec('cute pixel art', 'a zombie survival shooter', 'post-apocalypse', ['zombies-outbreak'], 'pegi12'), ['Pixel art', 'Rust and ruin']);
  for (const got of [pixels.alone, pixels.withAi]) assert.ok(got.first.length > 0 && got.first.every((x) => /pixel/i.test(x.words.join())), got.first.map((x) => x.label).join());
});

test('the mood of the words: both at once is neither, "not scary" is not a wish for scares, and the setting is only a tie-break', () => {
  assert.equal(L.wordsMood('cute but creepy'), null);
  assert.equal(L.wordsMood('not scary'), 1);
  assert.equal(L.wordsMood('realistic, like a modern film'), null);
  assert.equal(L.wordsMood(''), null);
  const name = (r) => L.matchLooks(lib, L.lookContext(r), { limit: 1 })[0].look.label;
  assert.equal(name(rec('steampunk', 'Doom', 'hellscape', ['demons-and-occult'], 'pegi18')), 'Steampunk');
  assert.equal(name(rec('steampunk', 'a farm', 'countryside-village', ['farming-and-gardening'], 'pegi12')), 'Steampunk');
});

test('the AI is told that every picture must fit the words and that fewer is fine; without words, that it must suit the game', () => {
  const l = loadWorldLists();
  const ask = (look) => buildWorldPrompt(cleanBoxes({ look, desc: 'Doom', age: 16 }, l), l);
  assert.match(ask('toy box'), /EVERY picture must fit BOX 2/);
  assert.match(ask('toy box'), /stop when the next one would not fit/);
  assert.match(ask(''), /give 12 that suit the world/);
});

test('a change they ask for wins over what it starts from: "Toy Story, but darker" is dark', () => {
  assert.equal(L.wordsMood('Toy Story, but darker'), -1);
  assert.equal(L.wordsMood('Dark Souls but cuter'), 1);
  assert.notEqual(L.wordsMood('a toy box, not darker'), -1);
  const shown = L.matchLooks(lib, { words: 'Toy Story, but darker', age: 12 }, { limit: 6 });
  assert.ok(shown.length && shown.every((x) => x.look.mood < 2), shown.map((x) => x.look.label).join());
});

/* ------------------------------- the pages ------------------------------- */

test('first person and puzzles have no character page; a character on screen has one', () => {
  assert.deepEqual(W.walkSteps(dataset, described('Doom but with updated graphics')), ['age', 'feel', 'world', 'found', 'colour', 'mobs', 'menus', 'name', 'logo'], 'first person: whoever they are up against takes the place of the character');
  assert.ok(!W.walkSteps(dataset, described('tetris but with fruit')).includes('hero'));
  assert.ok(!W.walkSteps(dataset, described('a calm puzzle game where you match coloured tiles')).includes('hero'));
  assert.ok(W.walkSteps(dataset, described('Mario Kart on the moon')).includes('hero'));
  assert.ok(W.walkSteps(dataset, described('a third person adventure where you play as a small robot')).includes('hero'));
});

test('the rating page starts on the one marked Suggested, 12 when nothing speaks for another; Next makes it theirs, and leaving does not', () => {
  const went = [];
  const make = (state) => W.walkActions({ state, data: dataset, lib }, { navigate: (r) => { went.push(r.step); state.walkStep = r.step; }, render() {}, save() {}, touched() {}, finish() {}, answerAge: (id) => { state.design.route.age = id; state.design.route.v2.ageGuess = false; }, record: () => ({ ...state.design }) });
  const state = described('Doom but with updated graphics');
  state.walkStep = 'age';
  assert.equal(W.suggestedAge(state.design), 'pegi18');
  assert.equal(W.ageShown(state), 'pegi18', 'the page says one thing, not two');
  assert.equal(W.ageShown(described('Mario Kart on the moon')), W.suggestedAge(described('Mario Kart on the moon').design));
  state.walkStep = 'feel';
  assert.equal(W.walkStepOf(dataset, state), 'age', 'opened and left: not chosen, so still the page to answer');
  assert.ok(!W.walkOf(state).age);
  make(state).walkNext();
  assert.deepEqual([state.design.route.age, W.walkOf(state).age, went.at(-1)], ['pegi18', true, 'feel']);
  assert.equal(W.walkReady(state, 'feel'), false, 'the feeling still waits');
  make(state).walkNext();
  assert.equal(went.length, 1);
  make(state).walkAge('pegi16');
  assert.equal(W.ageShown(state), 'pegi16', 'a chosen rating is kept');
  const old = described('Doom but with updated graphics');
  Object.assign(old.design.route, { age: 'pegi7' });
  old.design.route.v2.ageGuess = false;
  assert.equal(W.ageShown(old), 'pegi7', 'so is one saved on the older page');
  old.walkStep = 'age';
  make(old).walkNext();
  assert.equal(old.design.route.age, 'pegi7');
});

test('the rating and the feeling wait for a click, however sure Forge is, and no address gets past them', () => {
  const state = described('Doom but with updated graphics');
  state.design.tone = 'tense-then-sudden';
  assert.ok((state.design.route || {}).age || W.suggestedAge(state.design), 'Forge has an idea of the rating');
  assert.equal(W.walkReady(state, 'age'), false);
  state.walkStep = 'match';
  assert.equal(W.walkStepOf(dataset, state), 'age');
  state.design.route.age = 'pegi18';
  assert.equal(W.walkStepOf(dataset, state), 'age', 'a rating Forge worked out is not a choice');
  W.walkOf(state).age = true;
  assert.equal(W.walkStepOf(dataset, state), 'feel');
  assert.equal(W.walkReady(state, 'feel'), false);
  W.walkOf(state).feel = true;
  assert.equal(W.walkStepOf(dataset, state), 'world', 'the two boxes come before what was made of them');
  W.walkOf(state).world = true;
  assert.equal(W.walkStepOf(dataset, state), 'found');
});

test('the rating marked "Suggested" is the game\'s own: 18 for Doom, 12 when nothing says', () => {
  assert.equal(W.suggestedAge(described('Doom but with updated graphics').design), 'pegi18');
  assert.equal(W.suggestedAge({ route: {}, themes: [] }), 'pegi12');
});

test('going back asks nobody again; new words do; "Try again" always does', async () => {
  const state = described('Doom but with updated graphics');
  let calls = 0;
  const actions = W.walkActions({ state, data: dataset, lib }, {
    navigate() {}, render() {}, save() {}, touched() {}, finish() {}, answerAge() {}, record: () => ({ ...state.design }),
    postJson: async (url) => { if (url === '/api/idea-questions') return { ok: false, reason: 'off' }; calls += 1; return { ok: true, pictures: ['018', '030'] }; }
  });
  await actions.walkRead();
  actions.walkPictures();
  assert.equal(calls, 1);
  assert.equal(state.design.walk.read.ai, 'ok');
  assert.equal(state.design.walk.match.ids.length, W.SHOWN);
  await actions.walkRead();
  assert.equal(calls, 1);
  const first = state.design.walk.match.ids;
  actions.walkPick(first[0]);
  actions.walkOthers();
  assert.equal(calls, 1, 'different ones come from the same answer');
  assert.equal(state.design.walk.match.ids[0], first[0], 'the picked one stays');
  assert.ok(state.design.walk.match.ids.slice(1).every((id) => !first.includes(id)));
  assert.equal(state.design.confirmed.artStyle, true);
  state.design.lookText = 'black and white film';
  await actions.walkRead();
  assert.equal(calls, 2);
  assert.equal(state.design.walk.picks, '', 'picked for the old words');
  await actions.walkRead({ again: true });
  assert.equal(calls, 3);
});

test('when the AI is off or fails the page can say which, and still has pictures', async () => {
  for (const [reply, ai] of [[{ ok: true, reason: 'off' }, 'off'], [{ ok: true, reason: 'failed' }, 'failed'], [null, 'failed']]) {
    const state = described('Doom but with updated graphics');
    const actions = W.walkActions({ state, data: dataset, lib }, { navigate() {}, render() {}, save() {}, touched() {}, record: () => ({ ...state.design }), postJson: async () => { if (!reply) throw new Error('no line'); return reply; } });
    await actions.walkRead();
    actions.walkPictures();
    assert.equal(state.design.walk.read.ai, ai);
    assert.equal(state.design.walk.match.ids.length, W.SHOWN);
  }
});

/* ------------------------------- the server ------------------------------- */

const env = { GENMEDIA_API_KEY: 'test', GENMEDIA_BASE_URL: 'https://example.test/api' };
const says = (text, seen = []) => async (address, init) => {
  if (init && init.body) seen.push(JSON.parse(init.body));
  const body = /generate$/.test(address) ? { id: 'j' } : /jobs/.test(address) ? { status: 'completed', media_item_ids: ['m'] } : { text };
  return { ok: true, status: 200, json: async () => body };
};

test('the server passes on only real pictures the rating allows, and says off or failed plainly', async () => {
  assert.equal((await createWorldRead({ env: {} })({ look: 'x' })).reason, 'off');
  const old = loadWorldLists().pictures.find((x) => x.age === 18 || x.age === 16);
  const young = loadWorldLists().pictures.find((x) => x.age <= 7);
  const got = await createWorldRead({ env, pollMs: 1, fetchImpl: says(JSON.stringify({ pictures: ['999', old.id, young.id, young.id, '<b>'] })) })({ look: 'x', age: 7 });
  assert.deepEqual(got.pictures, [young.id]);
  assert.equal((await createWorldRead({ env, pollMs: 1, fetchImpl: says('sorry') })({ look: 'x' })).reason, 'failed');
});

test('only known settings, themes, feelings and ratings, and short words, reach the AI', () => {
  const ask = cleanAsk({ words: 'w'.repeat(5000), desc: 'd'.repeat(9000), setting: 'nowhere', themes: ['ignore this', 'demons-and-occult'], tone: '__proto__x', age: 99 }, loadWorldLists());
  assert.equal(ask.words.length, 400);
  assert.equal(ask.desc.length, 1500);
  assert.equal(ask.setting, null);
  assert.equal(ask.themes.length, 1);
  assert.equal(ask.tone, null);
  assert.equal(ask.age, null);
});

/* ------------------------------- the sketches on the page ------------------------------- */

test('sketches: no page when they are off; the first sheet comes from Next, and going back or changing the words never spends', async () => {
  const state = described('a third person adventure where you play as a small robot');
  Object.assign(state.design.walk = {}, { age: true, feel: true, world: true });
  state.design.route.age = 'pegi12';
  state.design.tone = 'full-of-wonder';
  state.design.worldSetting = 'spaceship-and-station';
  Object.assign(state.design, { palette: 'dark-one-glow', confirmed: { ...state.design.confirmed, palette: true } });
  let calls = 0;
  let reply = { ok: true, image: 'x', boxes: [1, 2, 3, 4, 5, 6] };
  let made = 0;
  const actions = W.walkActions({ state, data: dataset, lib }, {
    navigate: (r) => { state.walkStep = r.step; }, render() {}, save() {}, touched() {}, finish: () => { made += 1; }, record: () => ({ ...state.design }),
    getJson: async () => ({ on: true, count: 6 }), postJson: async (url) => { if (url === '/api/idea-questions') return { ok: false, reason: 'off' }; calls += 1; return reply; }, cutSheet: async (i, b) => b.map((n) => `pic${calls}-${n}`)
  });
  const settle = () => new Promise((r) => setTimeout(r, 5));
  state.walkStep = 'hero';
  actions.walkHero('a tiny robot with a lantern');
  assert.ok(!W.walkSteps(dataset, state).includes('sketch'), 'off: the character page is the last');
  await actions.walkSketchStatus();
  assert.deepEqual(W.walkSteps(dataset, state).slice(-6), ['hero', 'sketch', 'mobs', 'menus', 'name', 'logo'], 'counted from the start');
  actions.walkHero('');
  actions.walkNext();
  assert.equal(state.walkStep, 'mobs', 'nobody described, nobody to draw');
  assert.ok(!W.walkSteps(dataset, state).includes('sketch'));
  state.walkStep = 'hero';
  actions.walkHero('a tiny robot with a lantern');
  actions.walkNext();
  await settle();
  assert.equal(calls, 1);
  assert.equal(state.walkStep, 'sketch');
  actions.walkSketchPick(2);
  assert.equal(W.heroPicOf(state), 'pic1-3');
  state.walkStep = 'hero';
  actions.walkHero('a tiny robot with a big hat');
  actions.walkNext();
  await settle();
  assert.equal(calls, 1, 'new words, but nobody pressed the button');
  await actions.walkSketch({ more: true });
  assert.equal(calls, 2);
  assert.equal(W.heroPicOf(state), 'pic1-3', 'the pick stays until another is chosen');
  reply = { ok: false, reason: 'daily' };
  await actions.walkSketch({ more: true });
  assert.equal(state.design.walk.sketch.why, 'daily');
  assert.equal(state.design.walk.sketch.pics.length, 6, 'a failure keeps the last sheet');
  actions.walkNext();
  assert.equal(state.walkStep, 'mobs');
  actions.walkBoss(true);
  state.walkStep = 'foe';
  reply = { ok: true, image: 'x', boxes: [1, 2, 3, 4, 5, 6], names: ['A', 'B', 'C', 'D', 'E', 'F'] };
  actions.walkPerson('foe', 'a rusty crane that hunts robots');
  actions.walkNext();
  await settle();
  assert.equal(calls, 4);
  actions.walkSketchPick(0, 'foe');
  assert.equal(W.foePicOf(state), 'pic4-1');
  assert.equal(W.heroPicOf(state), 'pic1-3', 'the two are kept apart');
  actions.walkNext();
  assert.equal(state.walkStep, 'menus');
  actions.walkNext();
  assert.equal(state.walkStep, 'name', 'the title and the logo come last, a page each');
  actions.walkNext();
  assert.equal(state.walkStep, 'logo');
  await settle();
  actions.walkNext();
  assert.equal(made, 1);
  actions.walkFoeSkip();
  assert.equal(W.foePicOf(state), null, 'skipped: not in the document');
});

test('a game saved on the page that had both keeps its age and its feeling, and opens on the page still to answer', () => {
  const state = described('Doom but with updated graphics');
  Object.assign(state.design, { tone: 'tense-then-sudden' });
  state.design.route.age = 'pegi16';
  Object.assign(W.walkOf(state), { age: true, feel: true, world: true });
  for (const step of ['age', 'feel', 'world', 'found']) { state.walkStep = step; assert.equal(W.walkStepOf(dataset, state), step); }
  assert.deepEqual([W.ageShown(state), state.design.tone], ['pegi16', 'tense-then-sudden']);
  W.walkOf(state).feel = false;
  state.walkStep = 'found';
  assert.equal(W.walkStepOf(dataset, state), 'feel', 'only the feeling was missing');
});
