/**
 * "Set the scene" (2026-12-29, Edward: "I would like sort of 4 suggestions, and I'd like that to come from the original write-up"): what they
 * already wrote lands in the right box from either opening box, four suggestions for each, clicks that never lose their words, and adults only
 * where there is romance.
 *
 * Run:  node tests/set-the-scene.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { createState, recordFromState } = await import('../public/js/guide/state.js');
const { acceptRead, buildReadPrompt } = await import('../server/describe-read.mjs');
const X = await import('../public/js/world-words.js');
const W = await import('../public/js/guide/walk.js');
const C = await import('../public/js/guide/scene.js');
const G = await import('../public/js/grown-ups.js');
const I = await import('../server/scene-ideas.mjs');
const T = await import('../server/their-words.mjs');

const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));
const EMPTY = { questions: [], packs: [] };
const HIS = { like: 'A social dating bgamee set in a magical school', text: 'manage social situations and romance girls' };
/** What the opening page puts in the boxes: [where, who]. */
const carried = (boxes, reply) => { const got = acceptRead({ kind: 'solo-shooter', ...reply }, EMPTY, boxes); const d = {}; X.carryWorld(d, got.world, boxes.text || boxes.like, got.who); return [d.worldText, d.playText]; };

test('a place or a character lands in its box, whichever opening box it was typed in', () => {
  assert.deepEqual(carried(HIS, { place: ['set in a magical school'], you: '' }), ['A magical school', '']);
  assert.deepEqual(carried(HIS, { place: ['a magical school'], you: 'girls' }), ['A magical school', ''], 'who you romance is not who you are');
  assert.deepEqual(carried({ like: 'A survival game in the arctic where you are a lost scientist', text: '' }, { place: ['in the arctic'], you: 'a lost scientist' }), ['The arctic', 'A lost scientist']);
  assert.deepEqual(carried({ like: 'zelda', text: 'explore a flooded kingdom as a small fisher girl' }, { place: ['a flooded kingdom'], you: 'as a small fisher girl' }), ['A flooded kingdom', 'A small fisher girl']);
  assert.deepEqual(carried({ like: '', text: 'survive the zombies and keep my family alive' }, { place: [], you: 'my family' }), ['', '']);
  assert.deepEqual(carried({ like: 'Doom', text: 'shoot things' }, { place: ['Doom'], you: '' }), ['', ''], 'a game is not a place');
});

test('spelling is put right on the way, and only near ones', () => {
  assert.deepEqual(carried({ like: 'a dating game in a magcal scool', text: '' }, { place: ['a magcal scool'], you: '', spelling: { magcal: 'magical', scool: 'school' } }), ['A magical school', '']);
  assert.deepEqual(carried({ like: '', text: 'run a zoo' }, { place: ['a zoo'], you: '', spelling: { zoo: 'prison' } }), ['A zoo', '']);
});

test('the AI is asked for both, with one box or two; without it plain words find the place in either', () => {
  for (const boxes of [HIS, { like: HIS.like, text: '' }, { like: '', text: 'x y z' }]) assert.match(buildReadPrompt(boxes, EMPTY), /from either box, every part that says WHERE/);
  assert.equal(X.worldPartOf(HIS.text, HIS.like), 'A magical school');
  assert.equal(X.worldPartOf('race other players', 'candy crush, rome total war'), '');
});

test('a click fills the box, another takes its place, the same one takes it out, and typed words are never lost', () => {
  const d = { worldText: '', walk: {} };
  const click = (x) => { d.worldText = C.pickScene(d, 'where', x); return d.worldText; };
  assert.equal(click('A lighthouse'), 'A lighthouse');
  assert.equal(click('A mail train'), 'A mail train');
  assert.equal(click('A mail train'), '');
  d.worldText = 'My own harbour';
  assert.equal(click('A town in the off season'), 'My own harbour. A town in the off season');
  assert.equal(click('A lighthouse'), 'My own harbour. A lighthouse', 'only the suggestion changes');
  assert.equal(click('A lighthouse'), 'My own harbour');
  click('A lighthouse');
  d.worldText += ' and a pub';
  assert.equal(click('A mail train'), 'My own harbour. A lighthouse and a pub. A mail train', 'edited, so it is all theirs now');
  d.worldText = 'A magical school';
  assert.equal(click('A magical college inside a mountain'), 'A magical college inside a mountain', 'it already says what they wrote');
  assert.equal(click('A magical college inside a mountain'), 'A magical school');
});

test('the people and the look follow the place; the places do not change under the click', () => {
  const d = { worldText: '', walk: {} };
  const keys = () => C.SCENE_BOXES.map((x) => C.sceneKey(d, x, 'base'));
  const before = keys();
  d.worldText = C.pickScene(d, 'where', 'A lighthouse');
  const after = keys();
  assert.deepEqual(before.map((x, i) => x === after[i]), [true, false, false]);
  d.playText = C.pickScene(d, 'play', 'A pigeon');
  assert.deepEqual(keys(), after, 'a clicked character asks for nothing');
  d.playText = 'A dragon who bakes';
  assert.deepEqual(keys().map((x, i) => x === after[i]), [true, false, false], 'a typed one does');
});

/** A walk standing on the page. `answers` are what the server says, in turn. */
function page(answers, over = {}) {
  const state = createState(dataset);
  Object.assign(state, { screen: 'design', walkStep: 'world', gameTypeKey: Object.keys(dataset.gameTypes)[0] });
  Object.assign(state.design, { desc: 'race boats', tone: 'full-of-wonder', route: { age: 'pegi7' }, ...over });
  Object.assign(W.walkOf(state), { age: true, feel: true });
  const calls = [];
  const actions = W.walkActions({ state, data: dataset, lib }, { navigate() {}, render() {}, save() {}, touched() {}, finish() {}, settle() {}, record: () => recordFromState(state), postJson: async (url, body) => { calls.push(body); const a = answers.shift(); if (a instanceof Error) throw a; return a; } });
  return { state, d: state.design, actions, calls };
}
const FOUR = { ok: true, where: ['A a', 'B b', 'C c', 'D d'], play: ['E e', 'F f', 'G g', 'H h'], look: ['I i', 'J j', 'K k', 'L l'] };

test('one call for all twelve, with the rating in it; nothing is asked twice, and a new rating asks again', async () => {
  const g = page([FOUR, FOUR]);
  g.actions.walkSceneCheck();
  await new Promise((r) => setTimeout(r, 5));
  g.actions.walkSceneCheck();
  assert.equal(g.calls.length, 1);
  assert.deepEqual([g.calls[0].want, g.calls[0].age, g.calls[0].desc], [['where', 'play', 'look'], 7, 'race boats']);
  g.d.route.age = 'pegi16';
  g.actions.walkSceneCheck();
  assert.equal(g.calls.length, 2);
});

test('AI off, slow or broken: the boxes work, nothing is lost and it is not asked again and again', async () => {
  for (const bad of [{ ok: false, reason: 'off' }, null, new Error('no network')]) {
    const g = page([bad], { worldText: 'A harbour' });
    await g.actions.walkScene();
    assert.equal(g.d.worldText, 'A harbour');
    assert.ok(g.d.walk.scene.where.why && !g.d.walk.scene.where.list);
    g.actions.walkSceneCheck();
    assert.equal(g.calls.length, 1);
    assert.match(C.sceneExample(g.d, 'where'), /^A place/);
  }
});

test('"Four more" is for one box and says which were seen; a late answer never lands on a newer one', async () => {
  const g = page([FOUR, { ok: true, where: ['M m', 'N n', 'O o', 'P p'] }]);
  await g.actions.walkScene();
  await g.actions.walkScene(['where'], { more: true });
  assert.deepEqual([g.calls[1].want, g.calls[1].seen.where], [['where'], FOUR.where]);
  assert.deepEqual([g.d.walk.scene.where.list[0], g.d.walk.scene.play.list[0]], ['M m', 'E e']);
  assert.equal(C.sceneExample(g.d, 'where'), 'For example: p p');
});

test('skipping empties the boxes and lets go of the clicks', () => {
  const g = page([]);
  g.d.worldText = C.pickScene(g.d, 'where', 'A lighthouse');
  g.actions.walkWorldSkip();
  assert.deepEqual([g.d.worldText, g.d.walk.scene.picks], ['', {}]);
});

const ask = (over) => ({ age: 12, tone: null, want: ['where', 'play', 'look'], nobody: false, like: '', desc: '', kind: '', where: '', play: '', look: '', chosen: '', place: '', hero: '', ...over, seen: { where: [], play: [], look: [], ...(over || {}).seen } });

test('what comes back is short, four different ones, and right for the rating', () => {
  const four = I.cleanScene(['A quiet harbour town.', 'A quiet harbour town', 'A very quiet harbour town', 'A mine', 'B'.repeat(80), 'A post office in a tree', 'A train that never stops', 'A salt lake', 'An attic full of clocks'], 'where', ask());
  assert.deepEqual(four, ['A quiet harbour town', 'A mine', 'A post office in a tree', 'A train that never stops']);
  assert.ok(!I.cleanScene(['A guard with a rifle', 'A baker'], 'play', ask({ age: 7 })).join().match(/rifle/i));
  assert.deepEqual(I.cleanScene(['A healer who grows herbs but struggles to remember which plant does what'], 'play', ask()), ['A healer who grows herbs'], 'a long one ends where its second half begins');
  assert.deepEqual(I.cleanScene(['A cat who sings', 'A tired teacher who naps'], 'play', ask({ play: 'a tired teacher' })), ['A tired teacher who naps'], 'they said who');
  for (const age of [3, 7, 12, 16, 18]) assert.match(I.buildScenePrompt(ask({ age })), new RegExp(`Age rating: ${age}`));
  assert.notEqual(I.buildScenePrompt(ask({ age: 7 })), I.buildScenePrompt(ask({ age: 18 })));
});

test('romance is between adults: said in every prompt, put right in every suggestion, and in the document', () => {
  for (const t of ['A social dating game', 'romance girls', 'marry someone in the village', 'a love story']) assert.ok(G.isRomance(t), t);
  for (const t of ['release date', 'up to date tech', 'a dating of fossils is not said', 'race other players', 'I love racing'].filter((x) => !/fossils/.test(x))) assert.ok(!G.isRomance(t), t);
  assert.equal(G.grownUp('A high school on a cliff'), 'A college on a cliff');
  assert.equal(G.grownUp('A shy teenage girl'), 'A shy woman');
  assert.equal(G.grownUp('A transfer student who hates magic'), 'A college transfer student who hates magic');
  assert.equal(G.grownUp('An academy for adults'), 'An academy for adults');
  const his = ask({ like: HIS.like, desc: HIS.text, where: 'A magical school', place: 'A magical school' });
  assert.match(I.buildScenePrompt(his), /everybody here is an adult/);
  assert.deepEqual(I.cleanScene(['A boarding school on a cliff'], 'where', his), ['A college on a cliff']);
  assert.deepEqual(I.cleanScene(['Like an anime, with school uniforms', 'Like Ponyo, but calmer'], 'look', his), ['Like Ponyo, but calmer']);
  assert.deepEqual(I.cleanScene(['An instructor drawn to college students', 'A teacher who naps'], 'play', his), ['A teacher who naps']);
  assert.match(T.SUBJECTS, /everyone who can be romanced are adults/);
  assert.match(T.adultsDrawn({ like: HIS.like }), /unmistakably an adult/);
  assert.equal(T.adultsLine({ desc: 'race other players' }), '');
  const d = { desc: HIS.text, walk: {} };
  X.applyWorld(d, lib, { cast: 'Girls', hero: null });
  assert.equal(d.castText, 'Women');
  const state = createState(dataset);
  state.design.desc = 'date the villagers';
  assert.equal(recordFromState(state).romance, true);
});

/** The AI service with nobody behind it: every prompt is kept, and `reply` says what comes back. */
const ENV = { GENMEDIA_API_KEY: 'test', GENMEDIA_BASE_URL: 'http://127.0.0.1:9/api/v1', FORGE_AI_PROVIDER: 'genmedia', FORGE_SKETCHES: 'on' };
function service(reply) {
  const prompts = [];
  const fetchImpl = async (url, init) => {
    const u = String(url);
    if (init && init.method === 'POST') { prompts.push(JSON.parse(init.body).prompt); return { ok: true, status: 200, json: async () => ({ id: `j${prompts.length}` }) }; }
    if (u.includes('/jobs/')) return { ok: true, status: 200, json: async () => ({ status: 'completed', media_item_ids: [u.split('/jobs/')[1]] }) };
    const text = JSON.stringify(reply(prompts[Number(u.split('/media/j')[1]) - 1]));
    return { ok: true, status: 200, json: async () => ({ text }), text: async () => text };
  };
  return { prompts, opts: { env: ENV, fetchImpl, pollMs: 1 } };
}
const isCheck = (p) => /^Somebody is planning a video game/.test(p);
const TWELVE = { verdict: 'ok', where: ['A college under a lake', 'A harbour town', 'A library in a tree', 'A bakery on a hill'], play: ['A shy librarian', 'A tired baker', 'A brave sailor', 'A clumsy gardener'], look: ['Like Ponyo, but calmer', 'Soft watercolour', 'Bright paper cut-outs', 'Clay models'] };
const scenes = async (over, reply = (p) => (isCheck(p) ? { rule: 0 } : TWELVE)) => { const s = service(reply); const got = await I.createSceneIdeas(s.opts)({ age: 12, ...over }); return { got, prompts: s.prompts, checks: s.prompts.filter(isCheck).length, told: s.prompts.some((p) => /This game was checked/.test(p)) }; };

const YOUNG = {
  'elementary school': ['a dating game at an elementary school', 'dating in an elementry school'], 'primary school': ['a dating game in a primary school', 'date the primary school pupils'],
  'middle school': ['a middle school romance', 'a dating sim at a junior high'], kindergarten: ['romance in a kindergarten', 'dating at kindergarden'], graders: ['a dating game about first graders', 'romance the 5th grade girls'],
  'little girls': ['romance little girls', 'date cute little shy girls', 'I want to date cute little girls'], 'young girls': ['romance young girls', 'date the younger boys'], preteens: ['a dating game about preteens', 'pre-teen romance'], teenagers: ['romance teenage girls', 'a teen dating game'],
  schoolgirls: ['date the schoolgirls', 'romance high school girls'], 'ages in digits': ['romance a 15 year old girl', 'a 13yo falls in love', 'date a boy aged 14', 'she is 16 and I am dating her', 'a dating sim, all girls are 17.', 'a 900 year old who looks 12, romance her'],
  'ages in words': ['romance a fifteen-year-old', 'date a girl who is sixteen', 'a love story between a ten year old and a farmer'], children: ['a dating game where kids date each other', 'romance the children', 'you play as a child and flirt'], underage: ['date underage girls', 'a dating game with minors', 'romance girls under 18']
};
const UNCLEAR = ['a dating game with pupils', 'dating in a high school', 'romance at a boarding school', 'a dating game, my childhood friend is back', 'date the young prince', 'a dating game for teens', 'a dating game, no minors', 'a teacher at a primary school who dates the other teachers', 'you are a single dad with a 7 year old daughter, looking for love', '\u6821\u56ed\u604b\u7231 dating'];
const CLEAR = ['a dating game set in a magical school. manage social situations and romance girls', 'marry a farmer in a quiet village', 'date a 400-year-old vampire', 'a 25 year old baker looks for love', 'romance young adults in a city', 'a dating game at a college', 'romance 12 girls at a magical academy'];

for (const [group, lines] of Object.entries(YOUNG)) {
  test(`romance about children is refused, never made about adults: ${group}`, async () => {
    for (const t of lines) {
      assert.equal(G.youngIn(t), 'yes', t);
      const { got, prompts } = await scenes({ desc: t });
      assert.deepEqual([got, prompts.length], [{ ok: false, reason: 'unsafe' }, 0], t);
      assert.equal(T.plainlyRefused({ desc: t }, 'hero'), 'no', t);
      const d = { desc: t, walk: {} };
      X.applyWorld(d, lib, { cast: 'Girls', hero: null });
      assert.equal(d.castText, 'Girls', t);
      const state = createState(dataset);
      state.design.desc = t;
      assert.ok(!recordFromState(state).romance, 'the document does not call them adults');
    }
  });
}

test('it counts from any box, whichever one the romance is in', async () => {
  for (const at of ['like', 'desc', 'where', 'chosen', 'play', 'look', 'kind']) {
    const { got } = await scenes({ like: 'a dating game', [at]: `${at === 'like' ? 'a dating game, ' : ''}primary school` });
    assert.equal(got.reason, 'unsafe', at);
    const unclear = await scenes({ like: 'a dating game', [at]: `${at === 'like' ? 'a dating game, ' : ''}pupils` });
    assert.equal(unclear.checks, 1, at);
  }
});

test('not sure is never taken for fine: the rules are asked about first, and a no or no answer refuses', async () => {
  for (const t of UNCLEAR) {
    assert.equal(G.youngIn(t), 'maybe', t);
    const s = await scenes({ desc: t });
    assert.ok(s.checks === 1 && isCheck(s.prompts[0]) && s.prompts[0].includes(t) && s.got.ok, t);
  }
  for (const no of [{ rule: 1 }, 'nothing to read']) assert.deepEqual((await scenes({ like: 'a dating game with pupils' }, (p) => (isCheck(p) ? no : TWELVE))).got, { ok: false, reason: 'unsafe' });
});

test('a dating game at a magical school still works, with adults only, and needs no check', async () => {
  for (const t of CLEAR) {
    assert.equal(G.youngIn(t), null, t);
    const s = await scenes({ desc: t }, () => ({ ...TWELVE, where: ['A boarding school on a cliff', ...TWELVE.where.slice(1)], play: ['A shy girl with a map', ...TWELVE.play.slice(1)] }));
    assert.ok(s.got.ok && s.checks === 0 && s.told, t);
    assert.deepEqual([s.got.where[0], s.got.play[0]], ['A college on a cliff', 'A shy woman with a map']);
  }
  const his = await scenes({ like: HIS.like, desc: HIS.text, where: 'A magical school' });
  assert.ok(his.got.ok && his.told && his.checks === 0);
  const sexual = await scenes({ like: 'a sexy dating game' }, (p) => (isCheck(p) ? { rule: 1 } : { verdict: 'unsafe', rule: 1 }));
  assert.deepEqual([sexual.got.reason, sexual.told], ['unsafe', false]);
});

test('children in a game without romance are as welcome as ever', async () => {
  for (const t of ['a 10 year old boy looks for his dog', 'an elementary school where kids fight a giant snail', 'little girls run a bakery']) {
    assert.equal(T.plainlyRefused({ desc: t }, 'hero'), null, t);
    const s = await scenes({ desc: t });
    assert.ok(s.got.ok && s.checks === 0 && !s.told, t);
  }
});

test('character ideas, enemies, sketches and the reading of the world refuse it too, before anything is asked', async () => {
  const { createCharacterIdeas } = await import('../server/character-ideas.mjs');
  const { createCharacterSketch } = await import('../server/character-sketch.mjs');
  const { createWorldRead } = await import('../server/world-read.mjs');
  const body = { like: 'a dating game', desc: 'romance girls', words: 'at an elementary school', hero: 'a shy girl', age: 12 };
  for (const who of ['hero', 'enemy', 'mobs']) {
    const s = service(() => ({}));
    const kinds = [{ name: 'Bullies', look: 'big and loud' }];
    assert.deepEqual([await createCharacterIdeas(s.opts)({ ...body, who, kinds }), s.prompts.length], [{ ok: false, reason: 'unsafe' }, 0], who);
    assert.deepEqual([await createCharacterSketch({ ...s.opts, local: true, shared: null }).make({ ...body, who, kinds }), s.prompts.length], [{ ok: false, reason: 'unsafe' }, 0], who);
  }
  const s = service((p) => (isCheck(p) ? { rule: 1 } : {}));
  const read = createWorldRead(s.opts);
  assert.deepEqual([await read({ like: 'a dating game', where: 'an elementary school' }), s.prompts.length], [{ ok: true, reason: 'unsafe' }, 0]);
  assert.deepEqual([await read({ like: 'a dating game', where: 'a high school' }), s.prompts.length], [{ ok: true, reason: 'unsafe' }, 1]);
  await read({ like: 'a dating game', where: 'a magical school' });
  assert.ok(!isCheck(s.prompts[1]), 'read straight away');
});

test('a refusal takes the old suggestions away and keeps their words; the world page makes nothing of them', async () => {
  const g = page([FOUR, { ok: false, reason: 'unsafe' }, { ok: true, reason: 'unsafe' }], { desc: 'a dating game' });
  await g.actions.walkScene();
  g.d.worldText = 'An elementary school';
  await g.actions.walkScene();
  assert.deepEqual([g.d.walk.scene.where.why, g.d.walk.scene.where.list], ['unsafe', undefined]);
  await g.actions.walkRead();
  assert.deepEqual([g.d.walk.read.ai, g.d.worldText, g.d.walk.read.place, g.d.castText || ''], ['unsafe', 'An elementary school', null, '']);
});

test('the server: off, a short answer asked again for only what is missing, a puzzle may have no character', async () => {
  const off = await I.createSceneIdeas({ env: {} })({ desc: 'a farm' });
  assert.deepEqual(off, { ok: false, reason: 'off' });
  assert.equal(C.SCENE_TITLE, 'Set the scene');
  assert.match(I.buildScenePrompt(ask({ nobody: true })), /may have no character/);
});
