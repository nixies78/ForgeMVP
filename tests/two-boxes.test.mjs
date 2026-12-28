/**
 * The guide opens with two boxes about how the game plays (2026-12-28, Edward: "we're really looking to get the mechanics of the game and
 * how it plays ... maybe we have 2 boxes going"). The first names games for how they PLAY; the second is the creator's own game and wins.
 * Where it is set and what it is about are asked on the design pages, and how it makes money in the business case.
 *
 * Run:  node tests/two-boxes.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const url = (p) => new URL(`../${p}`, import.meta.url);
const readJson = async (p) => JSON.parse(await readFile(url(p), 'utf8'));
const B = await import('../public/js/two-boxes.js');
const V = await import('../public/js/route/v2-route.js');
const { RouteEngine, connectRoute } = await import('../public/js/route/apply.js');
const { reviewAnswers, ASKED_LATER } = await import('../public/js/route/review.js');
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { createState } = await import('../public/js/guide/state.js');
const W = await import('../public/js/guide/walk.js');
const { applyWorldReview } = await import('../public/js/world-lists.js');
const { buildReadPrompt, acceptRead } = await import('../server/describe-read.mjs');
const { createDescribeAnswers, loadQuestions } = await import('../server/describe-answers.mjs');
const { acceptWorld, buildWorldPrompt, createDescribeWorld, loadWorldLists } = await import('../server/describe-world.mjs');
const { buildFrontPrompt } = await import('../server/gdd-front.mjs');

const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
dataset.arch = arch;
connectRoute(dataset);
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));
const lists = loadWorldLists();

function settled(like, desc = '', read = null) {
  const a = RouteEngine.newState();
  Object.assign(a, { playsLike: like, desc });
  V.v2Of(a);
  const got = V.settleDescribed(arch, a, { read });
  return { a, got, eff: V.v2Resolve(arch, a).effective };
}
const reading = (over = {}) => ({ ok: true, answers: {}, conf: {}, alt: {}, why: {}, facts: {}, games: [], kind: null, pack: null, kindConf: 'likely', otherKinds: [], changed: [], base: null, ...over });
const tiles = (a) => reviewAnswers(arch, a).main;

test('either box alone is enough, and an old single description still opens as the second box', () => {
  assert.deepEqual(B.boxesOf('Doom but with updated graphics'), { like: '', text: 'Doom but with updated graphics' });
  assert.deepEqual(B.boxesOf({ desc: 'old game' }), { like: '', text: 'old game' });
  assert.deepEqual(B.boxesOf({ playsLike: 'Doom', desc: '' }), { like: 'Doom', text: '' });
  assert.equal(B.boxesOf({ like: 'x'.repeat(5000) }).like.length, B.MAX_LIKE);
  for (const [like, desc] of [['Doom', ''], ['', 'Doom but with updated graphics']]) {
    const { a } = settled(like, desc);
    assert.equal(V.kindOf(a).id, 'solo-shooter');
    assert.deepEqual(V.askList(arch, a, { depth: 'full' }), []);
  }
});

test('the AI is given each box under its own heading, with what it is for', () => {
  const qdata = loadQuestions();
  const both = buildReadPrompt({ like: 'Tetris', text: 'You fight with swords' }, qdata);
  assert.match(both, /BOX 1, the games it plays most like \(for how they PLAY only\):\nTetris/);
  assert.match(both, /BOX 2, what you do in the creator's own game:\nYou fight with swords/);
  assert.match(both, /BOX 2 wins/);
  assert.match(both, /"changed"/);
  const one = buildReadPrompt({ like: 'Tetris', text: '' }, qdata);
  assert.doesNotMatch(one, /BOX 2|"changed"/, 'one box: nothing to disagree with, so nothing is listed as changed');
  assert.deepEqual(acceptRead({ kind: 'falling-block', changed: ['kind'] }, qdata, { like: 'Tetris', text: '' }).changed, []);
  assert.deepEqual(acceptRead({ kind: 'fighting', changed: ['kind'] }, qdata, { like: 'Tetris', text: 'You fight with swords' }).changed, ['kind']);
});

test('one thing borrowed from a second game leaves the first as the game it plays like; two games side by side are a mix', () => {
  assert.ok(B.borrows('Doom, but with the wall-running from Titanfall'));
  assert.ok(!B.borrows('Doom and Stardew Valley'));
  const { a, got } = settled('Doom, but with the wall-running from Titanfall');
  assert.equal(got.mix, false);
  assert.equal(V.kindOf(a).id, 'solo-shooter');
  const karts = settled('Minecraft, but with the karts from Mario Kart').got;
  assert.deepEqual([karts.base, karts.mix], ['Minecraft', false]);
  assert.equal(settled('Doom and Stardew Valley').got.mix, true);
});

test('the second box wins where the two disagree, with the AI and without it', () => {
  const words = ['Doom', 'Two to four friends play together'];
  for (const read of [null, reading({ kind: 'coop-shooter', pack: 'coop-shooter', games: ['Doom'], answers: { players: 'online-small' }, conf: { players: 'said' }, changed: ['players'] })]) {
    const { a } = settled(...words, read);
    assert.notEqual(a.band, 'solo', read ? 'AI' : 'no AI');
  }
  const swords = settled('Tetris', 'You fight other players with swords', reading({ kind: 'fighting', pack: V.packOfKind ? V.packOfKind('fighting') : 'fighting', games: ['Tetris'], answers: { activity: ['fight'], players: 'couch' }, conf: { activity: 'said' }, changed: ['kind'] }));
  assert.equal(V.kindOf(swords.a).id, 'fighting');
});

test('a list of changes as long as the form is not a list of changes: the named game keeps its answers', () => {
  const { a } = settled('Doom', 'Clear each room and find the way out', reading({ kind: 'solo-shooter', pack: 'solo-shooter', games: ['Doom'], changed: ['view', 'win', 'failure', 'save', 'enemies', 'growth', 'carry', 'control', 'time', 'worldShape', 'worldMaking', 'session'], answers: { view: 'top-down' } }));
  assert.equal([].concat(V.v2Resolve(arch, a).effective.view)[0], 'first-person');
});

test('where it is set counts as theirs only when their own box says so', () => {
  const reply = { setting: 'hellscape', themes: ['demons-and-occult'], styles: [], game: 'Doom', conf: { setting: 'sure', themes: 'sure' }, said: { setting: 'Doom', themes: 'Doom' } };
  assert.equal(acceptWorld(reply, lists, { like: 'Doom', text: 'Clear each room' }).said.setting, false);
  assert.equal(acceptWorld(reply, lists, { like: '', text: 'Doom but faster' }).said.setting, false, 'the name of a game is not a place');
  const own = acceptWorld({ ...reply, setting: 'spaceship-and-station', said: { setting: 'on a space station' } }, lists, { like: 'Doom', text: 'You clear rooms on a space station' });
  assert.equal(own.said.setting, true);
  assert.equal(acceptWorld({ ...reply, setting: 'spaceship-and-station', said: { setting: 'on a space station' } }, lists, { like: 'Doom on a space station', text: 'You clear rooms' }).said.setting, false, 'the first box is for how it plays');
  assert.match(buildWorldPrompt({ like: 'Doom', text: 'x' }, lists), /BOX 1/);
});

test('the setting and subject reach the design only when they said them or picked them; otherwise they are suggestions', () => {
  const world = { setting: 'spaceship-and-station', settings: ['spaceship-and-station'], themes: ['demons-and-occult'], styles: [], sure: { setting: true, themes: true, style: true } };
  for (const [said, want] of [[{ setting: false, themes: false }, null], [{ setting: true, themes: false }, 'spaceship-and-station']]) {
    const design = { confirmed: {} };
    applyWorldReview(design, { v2: { auto: true, world: { ...world, said } } }, lib);
    assert.equal(design.worldSetting || null, want);
    assert.deepEqual(design.worldGuess.settings, ['spaceship-and-station'], 'kept as a suggestion');
  }
});

test('the design walk asks the place after the feeling and before the look, and marks what is only a suggestion', () => {
  const state = createState(dataset);
  const { a } = settled('Doom', '');
  a.v2.world = { setting: 'hellscape', settings: ['hellscape'], themes: ['demons-and-occult'], styles: [], said: { setting: false, themes: false } };
  state.design.route = a;
  state.screen = 'design';
  const steps = W.walkSteps(dataset, state);
  assert.deepEqual(steps.slice(0, 4), ['age', 'feel', 'place', 'look']);
  assert.equal(W.walkReady(state, 'place'), false);
  const shown = W.placeChoices(lib, state, {});
  assert.equal(shown.places[0], 'hellscape');
  assert.ok(shown.hinted.has('hellscape') && !shown.said.has('hellscape'));
  const on = { navigate() {}, render() {}, save() {}, touched() {}, finish() {}, record: () => ({}) };
  const actions = W.walkActions({ state, data: dataset, lib }, on);
  actions.walkPlace('spaceship-and-station');
  assert.equal(state.design.worldSetting, 'spaceship-and-station');
  assert.equal(W.walkReady(state, 'place'), true);
  actions.walkPlaceOwn('inside a giant clock');
  assert.deepEqual([state.design.setting, state.design.settingText, state.design.worldSetting], ['your-own', 'inside a giant clock', null]);
  actions.walkPlaceOwn('');
  assert.equal(W.walkReady(state, 'place'), false, 'an empty place of their own is no answer');
  actions.walkPlaceOpen();
  assert.equal(W.walkReady(state, 'place'), true, '"Not sure yet" is an answer');
});

test('the review has the gameplay tiles, none that says "No", and nothing about the setting, the subject or the money it makes', () => {
  for (const k of ['world-setting', 'world-theme', 'business']) assert.ok(ASKED_LATER.has(k), k);
  const keys = (a) => tiles(a).map((t) => t.key);
  const doom = settled('Doom').a;
  for (const k of ['enemies', 'growth', 'worldMaking', 'solo-shooter.fights', 'solo-shooter.secrets']) assert.ok(keys(doom).includes(k), `Doom: ${k}`);
  const puzzle = settled('Tetris').a;
  for (const k of ['enemies', 'solo-shooter.fights', 'solo-shooter.secrets']) assert.ok(!keys(puzzle).includes(k), `Tetris: ${k}`);
  for (const like of ['Doom', 'Tetris', 'Stardew Valley', 'Mario Kart', 'Among Us', 'Minecraft', 'Fall Guys', 'Celeste']) {
    const { a } = settled(like);
    const rv = reviewAnswers(arch, a);
    for (const t of rv.main) {
      assert.ok(t.answer && t.answer.length <= 60, `${like} ${t.key}: ${t.answer}`);
      assert.doesNotMatch(t.answer, /^(no\b|none|nothing)/i, `${like} ${t.key}`);
    }
    for (const r of rv.groups.flatMap((g) => g.rows)) assert.ok(!ASKED_LATER.has(r.key), `${like}: ${r.key} under See all answers`);
  }
});

test('how long one sitting lasts is only in the full list, for every game, where it can be changed and a guess says so', async () => {
  const { isGuess } = await import('../public/js/route/review.js');
  const { routeSummary } = await import('../public/js/route/apply.js');
  for (const like of ['Doom', 'Tetris', 'Stardew Valley', 'Mario Kart', 'Among Us', 'Fall Guys', 'a game nobody has heard of']) {
    const { a } = settled(like);
    const rv = reviewAnswers(arch, a);
    assert.ok(!rv.main.some((t) => t.key === 'session'), like);
    const row = rv.groups.flatMap((g) => g.rows).find((r) => r.key === 'session');
    assert.ok(row && row.answer, `${like}: in the full list`);
    a.v2.review = { done: false, seen: true, pending: false };
    assert.ok(V.canShow(arch, a, row.step, { depth: 'full' }), `${like}: opens`);
  }
  const { a } = settled('', 'a farming game');
  const row = () => reviewAnswers(arch, a).groups.flatMap((g) => g.rows).find((r) => r.key === 'session');
  assert.ok(isGuess(row()), 'nobody said how long, so it is a guess');
  const other = arch.qdata.questions.find((q) => q.id === 'session').answers.find((x) => x.id !== row().id);
  V.v2Of(a).answers.session = other.id;
  V.unguess(a, 'session');
  assert.equal(row().answer, other.label);
  assert.ok(!isGuess(row()));
  assert.ok(JSON.stringify(routeSummary(a, dataset)).includes(other.label), 'and it reaches the document');
});

test('every tile\'s picture exists', async () => {
  const icons = await readFile(url('public/js/guide/choice-icon.js'), 'utf8');
  const borrowed = [...icons.slice(icons.indexOf('const BORROWED'), icons.indexOf('};', icons.indexOf('const BORROWED'))).matchAll(/'([\w.-]+)': \['(\w)', '([\w-]+)'\]/g)].map((m) => [m[1], `${m[2]}-${m[3]}`]);
  assert.ok(borrowed.length >= 3);
  const has = async (stem) => assert.ok((await readFile(url(`public/concepts/_media/choice-icons/route/${stem}.webp`))).length > 500, stem);
  for (const [, stem] of borrowed) await has(stem);
  for (const like of ['Doom', 'Tetris', 'Stardew Valley', 'Mario Kart', 'Among Us', 'Fall Guys']) {
    for (const t of tiles(settled(like).a)) if (t.icon === 'v2' && !borrowed.some(([k]) => k === `${t.key}-${t.id}`)) await has(`u-${t.key}-${t.id}`);
  }
});

test('how it makes money still has an answer for the business case and the document', () => {
  const { a } = settled('Doom');
  const guess = V.moneyModel(arch, a);
  assert.ok(guess && guess.label && guess.guess);
  V.v2Of(a).answers.business = arch.qdata.questions.find((q) => q.id === 'business').answers[0].id;
  V.unguess(a, 'business');
  assert.equal(V.moneyModel(arch, a).guess, false);
});

test('the document\'s writer is told what the first box is for', () => {
  const p = buildFrontPrompt({ name: 'X' }, { desc: 'Clear each room', playsLike: 'Doom' });
  assert.match(p, /how it plays only \(never take their world, story or look\)[^\n]*Doom/);
});

test('both routes, GenMedia and the hosted one, are sent the same two boxes', async () => {
  const sent = [];
  const answer = JSON.stringify({ games: [{ name: 'Doom', quote: 'Doom' }], kind: 'solo-shooter', answers: { players: 'solo' }, setting: 'hellscape' });
  const fetchImpl = async (address, init) => {
    if (init && init.body) sent.push(String(init.body));
    const body = /chat\/completions/.test(address) ? { choices: [{ message: { content: answer } }] } : /generate$/.test(address) ? { id: 'j' } : /jobs/.test(address) ? { status: 'completed', media_item_ids: ['m'] } : { text: answer };
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => body, text: async () => JSON.stringify(body) };
  };
  for (const env of [{ GENMEDIA_API_KEY: 'test', GENMEDIA_BASE_URL: 'https://example.test/api' }, { FORGE_AI_PROVIDER: 'openrouter-deepseek', OPENROUTER_API_KEY: 'test' }]) {
    sent.length = 0;
    const ask = { like: 'Doom', text: 'Clear each room' };
    const got = await createDescribeAnswers({ env, fetchImpl, pollMs: 1 })(ask);
    assert.equal(got.kind, 'solo-shooter', JSON.stringify(got).slice(0, 200));
    await createDescribeWorld({ env, fetchImpl, pollMs: 1 })(ask);
    const asked = sent.filter((x) => /BOX 1/.test(x) && /BOX 2/.test(x));
    assert.ok(asked.length >= 2, `${env.FORGE_AI_PROVIDER || 'genmedia'}: ${sent.length} sent`);
  }
});
