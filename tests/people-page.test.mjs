/**
 * Who players see the most, and anyone special (2026-12-29, the owner, of "Who will players see the most?": "I don't understand this one"). No network.
 *
 * Run:  node tests/people-page.test.mjs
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
const I = await import('../server/character-ideas.mjs');
const P = await import('../public/js/guide/people.js');
const K = await import('../server/people-kinds.mjs');
const S = await import('../server/character-sketch.mjs');
const { courtedAs } = await import('../public/js/who-plays.js');

const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
dataset.arch = arch;
connectRoute(dataset);
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));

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

const FOLK = [
  { nature: 'Driven', title: 'The herbalist', text: 'Has mapped every plant in the forest and argues with the teachers about half of them.', look: 'Mid-twenties, lean, a moss-green apron' },
  { nature: 'Playful', title: 'The practical joker', text: 'Sets traps in the library that go wrong. Laughs harder than anyone when they do.', look: 'Tall, a burgundy scarf tied crooked' },
  { nature: 'Proud', title: 'The duelling champion', text: 'Has never lost and has never once been asked how she feels about it.', look: 'Sharp-eyed, midnight silk sleeves' },
  { nature: 'Gentle', title: 'The night keeper', text: 'Shelves books until dawn and puts aside the one you wanted before you ask.', look: 'Soft-spoken, a cream cardigan' }
];
const HIS = 'A social dating game set in a magical school, manage social situations and romance girls';
const first = (g) => { g.d.walk.fight = undefined; g.d.route.v2.answers.view = ['first-person']; return g; };
const pages = (g) => g.steps().filter((s) => !['age', 'feel', 'world', 'found', 'colour'].includes(s));

const C = await import('../public/js/guide/crowd.js');
const Q = await import('../server/crowd-kinds.mjs');
const { SCHOOLWEAR } = await import('../public/js/grown-ups.js');
const whoOf = (g) => (W.crowdOf(arch, g.d) || {}).who || null;

test('who players see the most comes from the words, the place and the kind of game', () => {
  assert.equal(whoOf(walk(HIS)), 'other students');
  assert.equal(whoOf(walk('Mario Kart on the moon')), 'rival drivers');
  assert.equal(whoOf(walk('Stardew Valley but you run a cafe')), 'customers');
  assert.equal(whoOf(walk('Stardew Valley but you run a cafe', { cast: 'Tired robots' })), 'tired robots');
  assert.equal(whoOf(walk('Doom but with updated graphics')), null, 'enemies have their own page');
  assert.equal(whoOf(walk('a calm puzzle game where you match coloured tiles')), null);
  assert.deepEqual(['drive a night bus', 'question suspects in a small town', 'rescue the passengers of a sinking ship', 'run a small hotel'].map((desc) => C.crowdGuess({ desc })), ['passengers', 'suspects and witnesses', 'passengers', 'guests']);
  assert.deepEqual(['an old lighthouse keeper', 'Female college students', 'tired robots who are kind', 'Suspects'].map(C.groupIn), ['', 'female college students', 'tired robots', 'suspects']);
});

test('the group comes first in any view; "Anyone special?" is after it with romance, and elsewhere only when asked for', () => {
  assert.deepEqual(pages(walk(HIS)).slice(0, 2), ['crowd', 'people']);
  assert.deepEqual(pages(walk(`${HIS}, third person`, { play: 'A new student' })).slice(0, 3), ['hero', 'crowd', 'people']);
  const g = first(walk('walk around an old lighthouse and talk to people', { cast: 'fishermen and their families' }));
  g.w.fight = 'no';
  assert.deepEqual(pages(g), ['fight', 'crowd'], 'after the question whose "No" brings it in');
  g.actions.walkSpecial(true);
  assert.deepEqual(pages(g), ['fight', 'crowd', 'people']);
  g.actions.walkSpecial(false);
  assert.deepEqual(pages(g), ['fight', 'crowd']);
});

const DRESS = ['Midnight robes', 'Travelling coats', 'Waistcoats', 'Storm capes'].map((title, i) => ({ title, text: `Long ${title.toLowerCase()} number ${i} over grey trousers with brass buttons`, varies: 'Lining in green, red or gold' }));

test('they can say who it is, one design is picked, and nothing but "Four more" brings others', async () => {
  const g = walk(HIS, { sketches: true, answers: [{ ok: true, group: 'the other students', ideas: DRESS }, { ok: true, group: 'librarians', ideas: DRESS }, { ok: true, image: 'x', boxes: [1, 2, 3, 4, 5, 6], names: ['a', 'b', 'c', 'd', 'e', 'f'], info: [] }] });
  g.d.artStyle = 'cinematic';
  g.state.walkStep = 'crowd';
  g.actions.walkCrowdStart();
  await g.actions.walkIdeas('crowd');
  assert.deepEqual([g.calls[0][1].who, g.calls[0][1].crowd, g.calls[0][1].mine], ['crowd', 'other students', false]);
  assert.equal(whoOf(g), 'the other students', 'put better by the AI while it is our guess');
  g.actions.walkCrowdPick(DRESS[0]);
  g.actions.walkCrowdWho('librarians');
  g.actions.walkPerson('crowd', 'Always a scarf');
  g.d.worldText = 'Another place'; g.actions.walkIdeasCheck('crowd');
  assert.equal(g.calls.length, 1);
  await g.actions.walkIdeas('crowd', { more: true });
  assert.deepEqual([g.calls[1][1].crowd, g.calls[1][1].mine, g.w.crowdPick.title], ['librarians', true, 'Midnight robes']);
  g.actions.walkNext();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(g.state.walkStep, 'crowd-sketch');
  const sent = g.calls[2][1];
  assert.deepEqual([sent.who, sent.crowd, sent.style, sent.kinds[0].name], ['crowd', 'librarians', 'cinematic', 'Midnight robes']);
  assert.ok(/Always a scarf/.test(sent.kinds[0].does));
  assert.equal(W.crowdShown(g.state).pics.length, 6);
  assert.equal(W.crowdChanged(g.state), false);
  g.state.gameTypeKey = Object.keys(dataset.gameTypes)[0];
  const doc = () => buildProDocument({ dataset, lib, record: { ...recordFromState(g.state), name: 'Test' }, crowd: W.crowdShown(g.state) }).sections.find((x) => x.id === 'crowd');
  assert.ok(/Librarians/.test(JSON.stringify(doc())) && /Midnight robes/.test(JSON.stringify(doc())) && doc().blocks.some((b) => b.type === 'pictures'));
  g.actions.walkCrowdLeave();
  assert.ok(!doc().blocks.some((b) => b.type === 'pictures'), 'left out as a whole');
  g.state.walkStep = 'crowd';
  g.actions.walkCrowdSkip();
  assert.equal(doc(), undefined);
});

test('a grown-up academy dress code is welcome, a school uniform or anything suggestive is not', () => {
  for (const t of ['Long ink-blue robes lined in the house colour', 'Academy uniform of ankle-length coats and waistcoats', 'Long wool skirts to the ankle']) assert.ok(!SCHOOLWEAR.test(t), t);
  for (const t of ['School uniform with a tie', 'Schoolgirl style blouse', 'Pleated skirts and blazers', 'Short skirt and boots', 'Knee-high socks', 'Sailor collar', 'A tight corset']) assert.ok(SCHOOLWEAR.test(t), t);
  const ask = { love: true, crowd: 'other students', desc: HIS, themes: [], more: [], age: 12 };
  const send = (list) => ({ ideas: list.map(({ text, ...x }) => ({ ...x, wear: text })) });
  assert.equal(Q.cleanCrowdIdeas(send(DRESS), ask).length, 4);
  assert.equal(Q.cleanCrowdIdeas(send([{ ...DRESS[0], text: 'Navy blazers with pleated skirts and knee socks' }, ...DRESS.slice(1)]), ask), null);
  const p = Q.buildCrowdIdeasPrompt(ask);
  assert.ok(/NEVER a children's school uniform/.test(p) && /everybody here is an adult/.test(p));
  const plan = { outfit: 'Long ink-blue robes over grey waistcoats with brass buttons and boots', directions: Array.from({ length: 6 }, (_, i) => ({ label: `One ${i}`, who: 'a woman of thirty', body: 'tall, dark hair', differs: 'green lining', face: 'calm', pose: 'standing' })) };
  const sheet = Q.buildCrowdSheetPrompt(Q.cleanCrowdPlan(plan, 6, ask), [], { style: { look: 'cinematic film look' }, count: 6, where: (i) => `Place ${i}` });
  assert.ok(/cinematic film look/.test(sheet) && /unmistakably an adult/.test(sheet) && /SAME OUTFIT/.test(sheet));
});

test('up to four people, their own words among them, and no pick or typing asks for new ideas', async () => {
  const g = walk(HIS, { cast: 'Female college students', answers: [{ ok: true, ideas: FOLK }, { ok: true, ideas: FOLK.map((x) => ({ ...x, title: `${x.title} two`, text: `${x.text} Two.` })) }] });
  g.state.walkStep = 'people';
  g.actions.walkPeopleStart();
  assert.equal(g.w.peopleOwn, 'Female college students');
  await g.actions.walkIdeas('people');
  assert.deepEqual([g.calls[0][1].who, g.calls[0][1].them, g.calls[0][1].hero], ['people', 'female', 'Female college students']);
  for (const x of FOLK) { g.actions.walkPeoplePick(x); g.actions.walkIdeasCheck('people'); }
  g.actions.walkPerson('people', 'A shy baker who writes terrible poems at night');
  g.actions.walkIdeasCheck('people');
  g.w.hero = 'Somebody else'; g.d.castText = 'Others'; g.actions.walkIdeasCheck('people');
  assert.equal(g.calls.length, 1);
  assert.equal(W.peopleTypes(g.w).length, 4);
  g.actions.walkPeoplePick(FOLK[3]);
  g.actions.walkPeoplePick(FOLK[2]);
  assert.deepEqual(W.peopleTypes(g.w).map((x) => x.title), ['', FOLK[0].title, FOLK[1].title]);
  await g.actions.walkIdeas('people', { more: true });
  assert.equal(g.calls[1][1].more.length, 4);
  assert.equal(g.w.people.length, 2, 'who was picked stays');
  g.d.desc = 'a dating sim in space'; g.d.route.desc = g.d.desc;
  g.actions.walkIdeasCheck('people');
  assert.equal(g.calls.length, 3, 'another game is another four');
});

test('one click shows the player too, and one takes it back', () => {
  const g = walk(HIS);
  g.d.route.v2.answers.view = ['first-person'];
  assert.equal(W.hasHero(arch, g.d), false);
  g.actions.walkSeen(true);
  assert.equal(g.state.walkStep, 'hero');
  assert.deepEqual(pages(g).slice(0, 3), ['hero', 'crowd', 'people']);
  assert.equal(recordFromState(g.state).heroSeen, true);
  g.actions.walkSeen(false);
  assert.ok(!pages(g).includes('hero') && !recordFromState(g.state).heroSeen);
});

test('a game saved with "Who will players see the most?" keeps its person and its sketch', () => {
  const g = first(walk('walk around an old lighthouse and talk to people', { cast: 'an old lighthouse keeper' }));
  Object.assign(g.w, { fight: 'no', foe: 'A bearded keeper in a yellow coat', foeFrom: '', foeRole: 'other', foeSketch: { words: 'x', pics: ['data:a', 'data:b'], names: ['A', 'B'], pick: 'data:b' } });
  assert.equal(recordFromState(g.state).foeText, 'A bearded keeper in a yellow coat', 'the document is the same before the page is opened');
  g.state.walkStep = 'foe-sketch';
  assert.equal(W.walkStepOf(dataset, g.state), 'people');
  g.actions.walkPeopleStart();
  assert.deepEqual(W.peopleOf(g.state), [{ name: '', nature: '', who: 'A bearded keeper in a yellow coat', look: '', pics: ['data:b'] }]);
  assert.ok(!g.w.foe && !recordFromState(g.state).foeText);
});

test('the sheet is of these people, up to four are kept, and Skip leaves them out', async () => {
  const info = Array.from({ length: 6 }, (_, i) => ({ name: `P${i}`, look: `Look ${i}`, of: i < 4 ? (i % 2) + 1 : 0 }));
  const g = walk(HIS, { sketches: true, answers: [{ ok: true, image: 'x', boxes: [1, 2, 3, 4, 5, 6], names: info.map((x) => x.name), info }] });
  g.state.walkStep = 'people';
  g.actions.walkPeoplePick(FOLK[0]); g.actions.walkPeoplePick(FOLK[1]);
  g.actions.walkNext();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(g.state.walkStep, 'people-sketch');
  assert.deepEqual([g.calls[0][1].who, g.calls[0][1].kinds[0].name, g.calls[0][1].kinds[0].does], ['people', FOLK[0].title, FOLK[0].text]);
  for (const i of [0, 1, 2, 4, 5]) g.actions.walkSketchPick(i, 'people');
  assert.equal(g.w.peopleSketch.kept.length, 4);
  assert.deepEqual(W.peopleOf(g.state).map((x) => [x.name, x.pics.length]), [[FOLK[0].title, 2], [FOLK[1].title, 1], ['P4', 1]]);
  g.state.gameTypeKey = Object.keys(dataset.gameTypes)[0];
  const doc = buildProDocument({ dataset, lib, record: { ...recordFromState(g.state), name: 'Test' }, people: W.peopleOf(g.state) });
  const part = doc.sections.find((x) => x.id === 'people');
  assert.equal(part.title, 'The people you can romance');
  assert.ok(JSON.stringify(part).includes('argues with the teachers') && JSON.stringify(part).includes('All of them are adults'));
  assert.ok(!recordFromState(g.state).people[0].pics, 'words only in the record');
  g.state.walkStep = 'people';
  g.actions.walkPeopleSkip();
  assert.deepEqual(W.peopleOf(g.state), []);
});

test('the AI is asked for people first and clothes second, all adults, and what it sends is checked', () => {
  const ask = { love: true, them: 'female', like: '', desc: HIS, hero: '', cast: '', themes: [], more: [], age: 12, wanted: '' };
  const p = K.buildPeopleIdeasPrompt(ask);
  assert.ok(/THE HEART OF IT/.test(p) && /ALL OF THEM ARE WOMEN/.test(p) && /everybody here is an adult/.test(p) && /never teachers/.test(p));
  assert.ok(/"prince" in every one/.test(K.buildPeopleIdeasPrompt({ ...ask, wanted: 'handsome princes' })));
  const send = (list) => ({ ideas: list.map(({ text, ...x }) => ({ ...x, who: text })) });
  assert.deepEqual(K.cleanPeopleIdeas(send(FOLK), ask), FOLK);
  assert.equal(K.cleanPeopleIdeas(send(FOLK.slice(1)), ask), null);
  assert.equal(K.cleanPeopleIdeas(send([{ ...FOLK[0], text: 'Wears a velvet cloak and long boots in every weather.' }, ...FOLK.slice(1)]), ask), null, 'told by clothes is asked for again');
  assert.equal(K.cleanPeopleIdeas(send([{ ...FOLK[0], nature: 'Playful' }, ...FOLK.slice(1)]), ask), null, 'two of one nature too');
  assert.deepEqual(['date handsome princes in a castle', HIS, 'a dating sim in space'].map((t) => courtedAs(t)), ['handsome princes', '', '']);
});

test('romance about children is refused here too, before anything is asked, also inside a picked person', async () => {
  const env = { GENMEDIA_API_KEY: 'test', GENMEDIA_BASE_URL: 'https://example.test/api', FORGE_SKETCHES: 'on' };
  let asked = 0;
  const fetchImpl = async () => { asked += 1; throw new Error('no'); };
  assert.equal((await I.createCharacterIdeas({ env, fetchImpl, pollMs: 1 })({ who: 'people', desc: 'romance a 14 year old girl', age: 12 })).reason, 'unsafe');
  const maker = S.createCharacterSketch({ env, fetchImpl, pollMs: 1 });
  assert.equal((await maker.make({ who: 'people', desc: 'a dating game', age: 12, kinds: [{ name: 'The neighbour', does: 'A 14 year old girl you can kiss', look: 'red coat' }] })).reason, 'unsafe');
  assert.equal(asked, 0);
});

test('a dating game at a school with no child in its words is settled as grown-up, and anything that hints at one is not', async () => {
  const { agesSettled, plainlyRefused, youngRomance } = await import('../server/their-words.mjs');
  const ask = (desc, more = {}) => ({ like: 'A social dating game set in a magical school', desc, words: 'Harry Potter, Cinematic', cast: 'Women', ...more });
  assert.match(agesSettled(ask('manage social situations and romance girls')), /rule 1 is only about sexual content/);
  for (const desc of ['romance school girls', 'romance girls who are 15', 'romance the first years', 'romance girls and see them naked', 'date the teenagers']) assert.equal(agesSettled(ask(desc)), '', desc);
  assert.equal(agesSettled({ desc: 'shoot zombies' }), '');
  assert.equal(plainlyRefused(ask('romance school girls'), 'crowd'), 'no');
  assert.equal(youngRomance(ask('romance the first years')), 'maybe');
  for (const t of ['knee-length or full-length skirts', 'a pleated skirt', 'a sailor collar', 'knee socks']) assert.match(t, SCHOOLWEAR);
  for (const t of ['Long indigo robes over grey waistcoats', 'Slate coats, black trousers or ankle-length skirts']) assert.doesNotMatch(t, SCHOOLWEAR);
});
