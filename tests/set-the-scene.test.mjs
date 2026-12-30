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
const P = await import('../public/js/who-plays.js');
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

const BASE = { like: 'zelda', desc: 'explore', kind: 'Adventure', age: 12 };
test('nothing on the page changes the suggestions: they are made once for an opening and a rating', () => {
  const d = { worldText: '', walk: {} };
  for (const x of C.SCENE_BOXES) d.walk.scene = { ...C.sceneOf(d), [x]: C.keepScene(d, x, BASE, x === 'look' ? { known: [], stylised: [] } : ['A a'], [], null) };
  assert.deepEqual(C.staleBoxes(d, BASE), []);
  d.worldText = C.pickScene(d, 'where', 'A lighthouse');
  d.playText = 'A dragon who bakes';
  d.lookText = C.pickTitle(d, { t: 'Coraline', k: 'film' });
  d.walk.gender = 'female';
  assert.deepEqual(C.staleBoxes(d, BASE), [], 'picking, typing, male or female');
  assert.deepEqual(C.staleBoxes(d, { ...BASE, tone: 'cosy-and-unhurried' }), C.SCENE_BOXES, 'they went back and chose another feeling');
  const twin = JSON.parse(JSON.stringify(d));
  C.dropOld(twin, C.SCENE_BOXES, BASE);
  assert.ok(C.SCENE_BOXES.every((x) => C.sceneOf(twin)[x].list), '"Four more" keeps what is there until the others come');
  C.dropOld(twin, C.SCENE_BOXES, { ...BASE, tone: 'slow-and-creeping' });
  assert.ok(C.SCENE_BOXES.every((x) => !C.sceneOf(twin)[x].list), 'the cosy ones are gone while the creeping ones are made');
  assert.deepEqual(C.staleBoxes(d, { ...BASE, desc: 'race boats' }), C.SCENE_BOXES, 'another opening');
  assert.deepEqual(C.staleBoxes(d, { ...BASE, age: 7 }), C.SCENE_BOXES, 'another rating: what is shown has to suit it');
  d.walk.scene.look.list = ['Like Ponyo, but calmer'];
  assert.deepEqual(C.staleBoxes(d, BASE), ['look'], 'a game saved before there were titles');
  /* Nothing came: other words in a box are worth another try. */
  d.walk.scene.where = C.keepScene(d, 'where', BASE, null, [], 'unsafe');
  assert.deepEqual(C.staleBoxes(d, BASE), ['look'], 'not asked again for the same words');
  d.worldText = 'A magical school';
  assert.deepEqual(C.staleBoxes(d, BASE), ['where', 'look']);
});

test('the feeling they chose shows in the places, the people and the looks, and no idea works against it', async () => {
  const F = await import('../server/feeling-shows.mjs');
  const tones = { ...JSON.parse(await readFile(new URL('../public/data/library/tones-drafted.json', import.meta.url), 'utf8')).entries, ...JSON.parse(await readFile(new URL('../public/data/library/tones.json', import.meta.url), 'utf8')).entries };
  assert.deepEqual(Object.keys(F.FEELING_SHOWS).sort(), Object.keys(tones).sort(), 'every feeling on the page');
  const cosy = tones['cosy-and-unhurried'];
  const game = { tone: cosy, where: 'A magic school', desc: 'romance the girls', like: '' };
  for (const [id, tone] of Object.entries(tones)) {
    const where = I.buildScenePrompt(ask({ ...game, tone }));
    assert.ok(where.includes(F.FEELING_SHOWS[id].place) && /never the choice itself/.test(where) && /Never name the feeling/.test(where) && /unless the creator wrote it/.test(where), id);
    for (const part of ['leads', 'rest']) for (const group of [false, true]) assert.ok(I.buildPlayPrompt(ask({ ...game, tone, part, group })).includes(F.FEELING_SHOWS[id].person), id);
    assert.ok(I.buildTitlesPrompt(ask({ ...game, tone })).includes(F.FEELING_SHOWS[id].look), id);
  }
  assert.doesNotMatch(I.buildScenePrompt(ask({ ...game, tone: null })), /THE FEELING THEY CHOSE/, 'none chosen, none made up');
  /* What the owner was offered with "Cosy and unhurried", and what should be there. */
  const got = (list, over = {}) => I.cleanKinds(list.map(([name, line], i) => ['place', name, line, `folk${i}`, `task${i}`, `risk${i}`, `mood${i}`]), ask({ ...game, ...over })).map((x) => x.t);
  assert.deepEqual(got([['Lost in the fog', 'nobody finds the way to breakfast'], ['Run by the cooks', 'the kitchen decides who passes the year'], ['Cosy college', 'everybody has time for everybody'], ['Ruled by cats', 'they nap where they like and you ask first']]), ['Run by the cooks: the kitchen decides who passes the year', 'Ruled by cats: they nap where they like and you ask first']);
  assert.equal(got([['Lost in the fog', 'nobody finds the way to breakfast']], { where: 'A magic school in the fog' }).length, 1, 'their own words win');
  assert.deepEqual(got([['Run by headless ghosts', 'they haunt a bakery and keep the ovens']], { tone: tones['grand-and-serious'] }), []);
});

test('titles are clicked beside their own words, and both make one answer', () => {
  const d = { lookText: '', walk: {} };
  const click = (t, k) => { d.lookText = C.pickTitle(d, { t, k }); return d.lookText; };
  assert.equal(click('Harry Potter', 'film'), 'Harry Potter (film)');
  assert.equal(click('Harry Potter', 'game'), 'Harry Potter (film), Harry Potter (game)', 'the same name as a film and as a game');
  assert.equal(C.ownLook(d), '');
  d.lookText = C.setLook(d, 'soft candle light');
  assert.equal(d.lookText, 'soft candle light. Like Harry Potter (film), Harry Potter (game)');
  assert.deepEqual([C.ownLook(d), C.ownWords(d, 'look')], ['soft candle light', 'soft candle light']);
  click('Harry Potter', 'film');
  assert.equal(click('Harry Potter', 'game'), 'soft candle light');
  for (const t of 'abcdefgh') click(`A long title number ${t}`, 'tv');
  assert.equal(C.titlesIn(d).length, C.MAX_TITLES);
  assert.ok(C.setLook(d, 'x'.repeat(500)).length <= 400);
  click('A long title number a', 'tv');
  d.lookText = 'changed on another page';
  assert.deepEqual([C.titlesIn(d), C.ownLook(d)], [[], 'changed on another page']);
  C.sceneOf(d).look = { list: { known: [{ t: 'B', k: 'film' }], stylised: [{ t: 'C', k: 'tv' }] } };
  click('Z', 'book');
  assert.deepEqual(C.titleRows(d).map((r) => r.map((x) => x.t)), [['B'], ['C']]);
  assert.deepEqual(C.titlesIn(d).map((x) => x.t), ['Z'], 'a picked one stays in the box when others come below');
});

test('male, female or the player chooses: read from their words, never forced, and kept', () => {
  for (const [t, g] of [['A tired queen', 'female'], ['a knight who saves the princess', null], ['A knight who saves the princess from her tower', null], ['a detective looking for his wife', 'male'], ['A teacher looking for her son', 'female'], ['a shy boy with a kite', 'male'], ["The king's daughter", 'female'], ['a man or woman of the sea', null], ['A pigeon', null], ['A human wizard', null], ['', null]]) assert.equal(P.genderIn(t), g, t);
  assert.equal(P.genderIn('', 'you are a girl who runs a farm'), 'female');
  assert.equal(P.genderIn('', 'romance girls'), null, 'who you romance is not who you are');
  const g = page([]);
  g.actions.walkGender('male');
  assert.equal(recordFromState(g.state).heroGender, 'male');
  g.actions.walkGender('male');
  assert.equal(recordFromState(g.state).heroGender, undefined, 'a second click takes it back');
  g.actions.walkGender('choice');
  assert.equal(recordFromState(g.state).heroGender, 'choice');
  assert.match(P.genderLine('choice'), /half of them are plainly male/);
  assert.match(P.genderLine('female', 'All four'), /All four of them are female/);
  assert.equal(P.genderLine(null), '');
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
const FOUR = { ok: true, where: ['A a', 'B b', 'C c', 'D d'], play: ['E e', 'F f', 'G g', 'H h'], look: { known: [{ t: 'I i', k: 'film' }, { t: 'J j', k: 'game' }], stylised: [{ t: 'K k', k: 'tv' }, { t: 'L l', k: 'book' }] } };

test('a call for each box, with the rating in it; nothing is asked twice, and a new rating asks again', async () => {
  const g = page([FOUR, FOUR, FOUR, FOUR, FOUR, FOUR]);
  g.actions.walkSceneCheck();
  await new Promise((r) => setTimeout(r, 5));
  g.actions.walkSceneCheck();
  assert.deepEqual(g.calls.map((c) => c.want), [['where'], ['play'], ['look']]);
  assert.deepEqual([g.calls[0].age, g.calls[0].desc], [7, 'race boats']);
  g.actions.walkScenePick('where', 'A a');
  g.actions.walkPlay('somebody else');
  g.actions.walkSceneCheck();
  assert.equal(g.calls.length, 3, 'clicking and typing ask for nothing');
  g.d.route.age = 'pegi16';
  g.actions.walkSceneCheck();
  assert.equal(g.calls.length, 6);
});

test('AI off or broken: the boxes work, nothing is lost, and a failed one is asked once more and no oftener', async () => {
  for (const [bad, times] of [[{ ok: false, reason: 'off' }, 1], [{ ok: false, reason: 'failed' }, 2]]) {
    const g = page([bad, bad, bad], { worldText: 'A harbour' });
    await g.actions.walkScene();
    assert.equal(g.d.worldText, 'A harbour');
    assert.ok(g.d.walk.scene.where.why && !g.d.walk.scene.where.list);
    g.actions.walkSceneCheck();
    assert.equal(g.calls.length, times);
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
  assert.ok(!I.cleanScene(['A guard with a rifle', 'A baker'], 'play', ask({ age: 7 })).join().match(/rifle/i));
  assert.deepEqual(I.cleanScene(['A cat who sings', 'A tired teacher who once won the cup'], 'play', ask({ play: 'a tired teacher' })), ['A tired teacher who once won the cup'], 'they said who');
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
  assert.deepEqual(I.cleanKinds([['people', 'Boarding school of rivals', 'two houses compete for everything all year', 'students', 'compete', 'shame', 'tense']], his).map((x) => x.t), ['College of rivals: two houses compete for everything all year']);
  assert.deepEqual(I.cleanScene(['An instructor drawn to college students', 'A teacher who duels'], 'play', his), ['A teacher who duels']);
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
const PLACES = [['place', 'Drowned college', 'the lake gets in and everybody bails water', 'students', 'keep it dry', 'the lake', 'damp'], ['people', 'Free harbour', 'smugglers vote on who may dock', 'smugglers', 'trade', 'betrayal', 'sly'], ['mind', 'Library of regrets', 'each book is a day you want back', 'readers', 'relive days', 'getting stuck', 'wistful'], ['place', 'Oven mountain', 'bread is baked in the heat of the rock', 'bakers', 'bake', 'an eruption', 'warm']];
const TWELVE = { verdict: 'ok', where: PLACES, play: [{ f: 'power', t: 'A baker whose bread heals' }, { f: 'underdog', t: 'A sailor with no ship' }, { f: 'maker', t: 'A gardener who grows clouds' }, { f: 'rebel', t: 'A librarian banned from the library' }], known: ['Ponyo', 'Kubo', 'Moana', 'Klaus', 'Frozen'].map((t) => ({ t, k: 'film', y: 2010 })), stylised: ['Okami', 'Gris', 'Sable', 'Journey', 'Tunic'].map((t) => ({ t, k: 'game', y: 2015 })) };
const isRating = (p) => /^For each of these, answer/.test(p);
const RATED = (p, age = 7) => ({ list: p.split('\n').filter((x) => /^\d+\. /.test(x)).map((_, i) => [i + 1, true, age, 3, 'Ann Illustrator']) });
const scenes = async (over, reply = (p) => (isCheck(p) ? { rule: 0 } : isRating(p) ? RATED(p) : TWELVE)) => { const s = service(reply); const got = await I.createSceneIdeas(s.opts)({ age: 12, ...over }); return { got, prompts: s.prompts, checks: s.prompts.filter(isCheck).length, told: s.prompts.some((p) => /This game was checked/.test(p)) }; };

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
    const s = await scenes({ desc: t }, () => ({ ...TWELVE, where: [['people', 'Boarding school of rivals', 'two houses compete for everything all year', 'students', 'compete', 'shame', 'tense'], ...PLACES.slice(1)], play: [{ f: 'underdog', t: 'A girl with a magic map' }, ...TWELVE.play.filter((x) => x.f !== 'underdog')] }));
    assert.ok(s.got.ok && s.checks === 0 && s.told, t);
    assert.deepEqual([s.got.where[0], s.got.play[0]], ['College of rivals: two houses compete for everything all year', 'A woman with a magic map']);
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

test('characters are people worth playing: an underdog and a power fantasy first, no quirks, nobody who would sooner not be there', () => {
  const four = I.cleanScene([{ f: 'charmer', t: 'A gambler every sheriff buys drinks for' }, { f: 'power', t: 'The fastest draw in three states' }, { f: 'secret', t: 'A librarian who avoids all social interaction' }, { f: 'mission', t: 'A wizard who keeps losing their schedule' }, { f: 'charmer', t: 'A singer with friends in every town' }, { f: 'underdog', t: 'A stable hand with no horse' }, { f: 'heir', t: 'An anxious scholar who finds dating very distracting' }, { f: 'legend', t: 'The champion who vanished ten years ago' }], 'play', ask());
  assert.deepEqual(four, ['A stable hand with no horse', 'The fastest draw in three states', 'A gambler every sheriff buys drinks for', 'The champion who vanished ten years ago']);
  assert.match(I.buildPlayPrompt({ ...ask(), part: 'leads' }), /Three quite different ones of underdog[\s\S]*three quite different ones of power/);
  assert.ok(!/- underdog|- power/.test(I.buildPlayPrompt({ ...ask(), part: 'rest' })), 'the other half is about the others');
});

test('an underdog and a power fantasy are always among the four: a place is held, and asked for again', async () => {
  const row = (f, ...t) => t.map((x) => ({ f, t: x }));
  const others = [...row('charmer', 'A singer with friends in every town'), ...row('rebel', 'A baker banned from the market'), ...row('heir', 'The last owner of a sinking ferry'), ...row('legend', 'A racer back after ten years')];
  const kept = { of: {}, spare: [] };
  assert.equal(I.cleanScene(others, 'play', ask(), [], false, kept).length, 2, 'two places are held');
  assert.equal(kept.spare.length, 2);
  /* The first reply for the leads has nothing that can be shown, the second only a power fantasy, the third an underdog. */
  const tries = [row('underdog', 'A sailor who is afraid of water'), row('power', 'The strongest rower on the lake'), row('underdog', 'A deckhand nobody lets steer')];
  const s = await scenes({ desc: 'boats on a lake', want: ['play'] }, (p) => ({ verdict: 'ok', play: /Three quite different/.test(p) ? tries[!/THIS TIME/.test(p) ? 0 : /half of them each/.test(p) ? 1 : 2] : others }));
  assert.deepEqual(s.got.play.slice(0, 2), ['A deckhand nobody lets steer', 'The strongest rower on the lake']);
  assert.equal(s.got.play.length, 4);
  assert.match(s.prompts.filter((p) => /Three quite/.test(p))[2], /THIS TIME all six are of "underdog"/);
  /* None after three tries: the row is still full. */
  const none = await scenes({ desc: 'boats on a lake', want: ['play'] }, () => ({ verdict: 'ok', play: others }));
  assert.equal(none.got.play.length, 4);
  assert.equal(I.cleanScene(row('secret', 'An outsider hiding a crown').concat(row('mission', 'An outsider who lost a brother')), 'play', ask()).length, 1, 'two outsiders are one too many');
});

test('male, female or the player chooses is guessed when there is something to go on, and never over what they said or clicked', () => {
  const from = (desc, { like = '', play = '', hero = 'set', firm = false, walk = {} } = {}) => { const g = P.genderFrom({ desc, playsLike: like, playText: play, walk, route: { v2: { answers: { hero }, guessed: firm ? {} : { hero: true } } } }); return g ? `${g.value} ${g.from}` : null; };
  assert.equal(from('manage social situations and romance girls', { like: 'A social dating game set in a magical school', hero: 'make' }), 'male guess', 'his own game');
  for (const [t, want, over] of [
    /* 1: what they say about the player */
    ['you are a witch who romances girls', 'female words'], ['a lesbian romance in Paris', 'female words'], ['a gay dating sim where you romance men', 'male words'], ['a woman romancing other women', 'female words'], ['you date other girls at college', 'female words'], ['a love story between two men', 'male words'],
    ['romance girls. She has to pass her exams too.', 'female words'], ['play as either, romance girls', 'choice words'], ['romance girls', 'female words', { play: 'A tired queen' }],
    /* 2: a named lead, and who makes the character */
    ['explore tombs', 'female guess', { like: 'Tomb Raider' }], ['jump on things', 'male guess', { like: 'Super Mario' }], ['race', null, { like: 'Mario Kart' }], ['you are a frog', null, { like: 'Super Mario' }], ['romance girls', 'choice guess', { hero: 'make', firm: true }], ['create your own wizard and romance girls', 'choice guess', { hero: 'make' }],
    /* 3: who is romanced */
    ['date handsome princes in a castle', 'female guess'], ['romance girls and boys in a village', 'choice guess'], ['a dating sim in space', 'choice guess'], ['a dating game for girls', 'choice guess'], ['queer dating game where you romance girls', 'choice guess'],
    /* 4: nothing to go on */
    ['shoot robots', null], ['save the princess from the dragon', null], ['romance girls', null, { hero: 'team' }], ['', null]]) assert.equal(from(t, over), want, `${t} ${JSON.stringify(over || {})}`);
  /* Clicked, or clicked away: nothing read later changes it. */
  assert.equal(from('romance girls', { walk: { gender: 'female' }, play: 'A king' }), 'female you');
  assert.equal(from('you are a witch', { walk: { gender: 'clear' }, play: 'A king' }), null);
  /* A game saved before the question is left as it was. */
  assert.equal(P.genderOf({ desc: 'romance girls', walk: {}, route: {} }), null);
});

test('a title typed out becomes a tag only when it is on show, whole and of one kind', () => {
  const d = { lookText: '', walk: {} };
  C.sceneOf(d).look = { list: { known: [{ t: 'Dune', k: 'film' }, { t: 'Dune', k: 'game' }, { t: 'Gris', k: 'game' }], stylised: [{ t: 'Hollow Knight', k: 'game' }] } };
  assert.deepEqual(C.titleTyped(d, 'gris', true), { title: { t: 'Gris', k: 'game' }, rest: '' });
  assert.equal(C.titleTyped(d, 'cold and gris'), null);
  assert.equal(C.titleTyped(d, 'gris'), null, 'before a comma a small letter is an ordinary word');
  assert.deepEqual(C.titleTyped(d, 'foggy, hollow knight'), { title: { t: 'Hollow Knight', k: 'game' }, rest: 'foggy' });
  assert.equal(C.titleTyped(d, 'Dune', true), null, 'the film or the game? Only they know');
  assert.equal(C.titleTyped(d, 'Bambi', true), null);
  d.lookText = C.pickTitle(d, { t: 'Gris', k: 'game' });
  assert.equal(C.titleTyped(d, 'Gris', true), null, 'it is there already');
});

test('titles: real kinds, once each, inside the rating by a second opinion, and never a year or a subtitle', async () => {
  const got = I.cleanTitles({ known: [{ t: "Harry Potter and the Sorcerer's Stone", k: 'film', y: 2001 }, { t: 'Harry Potter', k: 'game', y: 2001 }, { t: 'Harry Potter', k: 'film', y: 2001 }, { t: 'Moana (2016)', k: 'film', y: 2016 }, { t: 'Lego', k: 'toy', y: 1950 }, { t: 'Soon', k: 'game', y: 2999 }], stylised: [{ t: 'Sin City', k: 'film', y: 2005 }, { t: 'Coraline', k: 'film', y: 2009 }] }, ask());
  assert.deepEqual([got.known.map((x) => `${x.t} ${x.k}`), got.stylised.map((x) => x.t)], [['Harry Potter film', 'Harry Potter game', 'Moana film'], ['Coraline']]);
  const T2 = { ...TWELVE, known: ['One A', 'Two A', 'Three A', 'Four A', 'Five A', 'Six A'].map((t) => ({ t, k: 'film', y: 2000 })), stylised: ['One B', 'Two B', 'Three B', 'Four B', 'Five B'].map((t) => ({ t, k: 'game', y: 2000 })) };
  const s = await scenes({ desc: 'a quiet lake', want: ['look'] }, (p) => (isRating(p) ? { list: p.split('\n').filter((x) => /^\d+\. /.test(x)).map((x, i) => [i + 1, !/Two/.test(x), /Three/.test(x) ? 18 : 12, 3, '']) } : T2));
  assert.ok(![...s.got.look.known, ...s.got.look.stylised].some((x) => /Two|Three/.test(x.t)), 'not real, or too old for the rating');
  assert.ok(!s.prompts.filter(isRating).some((p) => /rated 12|rating of 12/.test(p)), 'the second opinion is not told what is hoped for');
});

test('the server: off, a short answer asked again for only what is missing, no character means no people', async () => {
  const off = await I.createSceneIdeas({ env: {} })({ desc: 'a farm' });
  assert.deepEqual(off, { ok: false, reason: 'off' });
  assert.equal(C.SCENE_TITLE, 'Set the scene');
  const base = { like: 'Tetris', desc: '', kind: '', age: 12, nobody: true };
  assert.deepEqual(C.staleBoxes({ walk: {} }, base), ['where', 'look'], 'nobody is asked for');
  assert.deepEqual(C.staleBoxes({ walk: {} }, { ...base, nobody: false }), ['where', 'play', 'look']);
});

test('beside a romance no title about schoolgirls is offered, whatever the AI answers', () => {
  const list = { known: [{ t: 'Magical Girl Lyrical Nanoha', k: 'tv', y: 2004 }, { t: 'Harry Potter', k: 'film', y: 2001 }], stylised: [{ t: 'Sailor Moon', k: 'tv', y: 1992 }, { t: 'Cuphead', k: 'game', y: 2017 }] };
  const ask = { desc: 'minigames, chat, resource manage', where: '', play: '', look: '', chosen: '', age: 12, seen: {} };
  const names = (like) => { const g = I.cleanTitles(structuredClone(list), { ...ask, like }); return [...g.known, ...g.stylised].map((x) => x.t); };
  assert.deepEqual(names('a social game, where you play a wizard goign to a magic school andyou need to romance the girls'), ['Harry Potter', 'Cuphead']);
  assert.equal(names('a wizard school with minigames').length, 4, 'without romance they are cartoons like any other');
});
