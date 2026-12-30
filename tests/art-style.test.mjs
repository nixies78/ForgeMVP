/**
 * "Your art style" (2026-12-30, the owner typed "trench cursade" and was told "We don't know how that looks"): a misspelt name is read as the real one, one model that
 * does not know a name settles nothing, titles are combined and not averaged, the text is shown and can be changed, and what is shown is what the pictures
 * and the document are made from. No network.
 *
 * Run:  node tests/art-style.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { createState, recordFromState } = await import('../public/js/guide/state.js');
const { applyLookDefaults, LOOK_FIELDS } = await import('../public/js/design-looks.js');
const { agreeLook } = await import('../public/js/look-match.js');
const { buildGddDocument } = await import('../public/js/gdd-document.js');
const { sheetAsk, sheetFrom } = await import('../public/js/doc-front.js');
const { describeGame } = await import('../public/js/business/engine.js');
const A = await import('../public/js/art-style.js');
const L = await import('../public/js/look-brief.js');
const LW = await import('../public/js/look-words.js');
const W = await import('../public/js/guide/walk.js');
const P = await import('../public/js/guide/world-pic.js');
const B = await import('../server/look-brief.mjs');
const { createWorldRead, loadWorldLists } = await import('../server/world-read.mjs');
const { buildWorldPicturePrompt, buildWorldPlanPrompt, worldAsk } = await import('../server/world-picture.mjs');
const { cleanAsk } = await import('../server/world-read.mjs');

const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));
const lists = loadWorldLists();

const PARTS = { surfaces: 'Rough and worn', made: 'Hand-drawn ink with scratchy cross-hatching', colours: 'Inky black, charcoal grey and bone white', light: 'One hard light from above', shapes: 'Tall, jagged and spiked', materials: 'Pitted metal', detail: 'Packed with fine scratches', air: 'Thick with dust', avoid: 'Avoid clean lines and bright colours', label: 'Ink and wash', lightLabel: 'Hard overhead light', ids: { style: 'dark-storybook', palette: 'mono-one', light: 'pitch-dark', fog: 'heavy', finish: 'gritty-film' } };
const title = (name, typed = name, known = true) => ({ typed, name, is: 'a game', known, style: `How ${name} is drawn` });
const reply = (titles, over = {}) => ({ titles, ...PARTS, touches: [], clash: false, lead: '', ...over });
const clean = (look, titles, over = {}, literal = []) => B.cleanBrief(reply(titles, over), { look, literal }, lists);
const TYPO = 'trench cursade';

const env = { GENMEDIA_API_KEY: 'k', GENMEDIA_BASE_URL: 'https://example.test/api/v1', AI_PROVIDER: 'genmedia' };
/** `says(prompt, model)` gives the reply, or null for a call that fails. */
function service(says) {
  const asked = [], jobs = [], json = (b) => ({ ok: true, status: 200, json: async () => b });
  return { asked, fetchImpl: async (address, init) => {
    if (/generate$/.test(address)) { const b = JSON.parse(init.body); asked.push(b); jobs.push(says(b.prompt, b.provider_id)); return json({ id: String(jobs.length - 1) }); }
    const n = Number(address.split('/').pop());
    if (/jobs/.test(address)) return json(jobs[n] === null ? { status: 'failed' } : { status: 'completed', media_item_ids: [String(n)] });
    return json({ text: JSON.stringify(jobs[n]) });
  } };
}

test('a misspelt name is read as the real one and the page is told; another title altogether is not', () => {
  const b = clean(TYPO, [title('Trench Crusade', TYPO)]);
  assert.deepEqual([b.titles, b.unknown, b.about[0].typed, b.about[0].fixed], [['Trench Crusade'], [], TYPO, true]);
  const isOf = (is) => clean(TYPO, [{ ...title('Trench Crusade', TYPO), is }]).about[0].is;
  assert.deepEqual(['Tabletop skirmish game by A. Person, 2023', 'A 2023 tabletop game', 'Tabletop war game, released in 2024', 'a stop-motion film'].map(isOf), ['Tabletop skirmish game', 'A tabletop game', 'Tabletop war game', 'a stop-motion film'], 'the kind of thing only');
  assert.equal(clean('Corpse Bride', [title('Corpse Bride')]).about[0].fixed, undefined, 'spelled right: nothing to say');
  for (const [typed, name, how] of [['Mork Brog', 'Mörk Borg', 'spelling'], ['zelda wind wakr', 'The Legend of Zelda: The Wind Waker', 'spelling'], ['BOTW', 'Breath of the Wild', 'short'], ['Zelda', 'The Legend of Zelda', 'short'], ['Hopper\'s paintings', 'Edward Hopper', 'short'], ['Gris', 'GRIS', 'same'], ['Hollow Lantern Brigade', 'Hollow Knight', null], ['Limbo', 'Inside', null]]) assert.equal(B.sameName(typed, name), how, typed);
  assert.deepEqual(clean('Hollow Lantern Brigade', [title('Hollow Knight', 'Hollow Lantern Brigade')]), { titles: [], unknown: ['Hollow Lantern Brigade'] });
  assert.deepEqual(clean('Moonlit Cartographers Guild', [title('Cartographers')]).unknown, ['Moonlit Cartographers Guild'], 'a real title inside another name');
  assert.deepEqual(clean(TYPO, [title('Trench Crusade', TYPO)], {}, [TYPO]), { titles: [], unknown: [TYPO] }, 'they said it is spelled as they mean it');
});

test('one "unknown" settles nothing: the others are asked, and it is remembered for ten minutes only', async () => {
  const none = { titles: [title(TYPO, TYPO, false)] };
  const s = service((p, m) => (m === B.BRIEF_MODELS[0] ? none : m === B.BRIEF_MODELS[1] ? null : reply([title('Trench Crusade', TYPO)])));
  const got = await B.lookBrief({ look: TYPO }, lists, { env, fetchImpl: s.fetchImpl, pollMs: 1, store: new Map() });
  assert.deepEqual([got.titles, s.asked.map((x) => x.provider_id)], [['Trench Crusade'], [...B.BRIEF_MODELS, B.CHECK_MODEL]]);
  const all = service(() => none), store = new Map();
  let clock = 0;
  const ask = () => B.lookBrief({ look: TYPO }, lists, { env, fetchImpl: all.fetchImpl, pollMs: 1, store, now: () => clock });
  assert.deepEqual(await ask(), { titles: [], unknown: [TYPO] });
  assert.equal(all.asked.length, 3);
  await ask();
  assert.equal(all.asked.length, 3, 'not asked again for the picture a moment later');
  clock = 11 * 60000;
  await ask();
  assert.equal(all.asked.length, 6, 'but not remembered for as long as the server runs');
});

test('the other provider asks its own one model once more, and no other', async () => {
  const seen = [];
  const fetchImpl = async (u, init) => { const b = JSON.parse(init.body); seen.push([new URL(u).host, b.model]); return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify({ titles: [title(TYPO, TYPO, false)] }) } }] }) }; };
  const got = await B.lookBrief({ look: TYPO }, lists, { env: { FORGE_AI_PROVIDER: 'openrouter-deepseek', OPENROUTER_API_KEY: 'k' }, fetchImpl, pollMs: 1, store: new Map() });
  assert.deepEqual(got.unknown, [TYPO]);
  assert.equal(seen.length, 2);
  assert.equal(new Set(seen.map(String)).size, 1);
});

test('several titles: touches say where they come from, and when they clash one of them leads', () => {
  const look = 'Cuphead and Trench Crusade', both = [title('Cuphead'), title('Trench Crusade')];
  const b = clean(look, both, { clash: true, lead: 'Cuphead', touches: [{ from: 'Trench Crusade', what: 'deep ink shadows, as in Trench Crusade' }, { from: 'Hades', what: 'from a title nobody named' }] });
  assert.deepEqual([b.clash, b.lead, b.touches], [true, 'Cuphead', [{ from: 'Trench Crusade', what: 'deep ink shadows, as in this look' }]]);
  assert.match(L.briefSource(b), /the way Cuphead looks, with touches of Trench Crusade/);
  assert.match(B.briefLines(b).join('\n'), /TOUCHES[^\n]*deep ink shadows/);
  assert.match(B.briefShort(b), /deep ink shadows/);
  assert.deepEqual(clean('Cuphead', [title('Cuphead')], { clash: true, touches: [{ from: 'Cuphead', what: 'thick outlines' }] }).touches, [], 'one title: described, nothing to combine');
  const p = B.buildBriefPrompt({ look }, lists);
  for (const x of [/BY ITSELF/, /NEVER its subject/, /in common/, /never average/, /misspell/i]) assert.match(p, x);
});

/* ------------------------------- the page ------------------------------- */

function walk({ look = TYPO, brief = clean(TYPO, [title('Trench Crusade', TYPO)]), post = () => ({ ok: true, names: [], ids: {} }) } = {}) {
  const state = createState(dataset);
  Object.assign(state, { screen: 'design', walkStep: 'found', gameTypeKey: Object.keys(dataset.gameTypes)[0], sketches: { on: true, count: 6 } });
  const d = state.design;
  Object.assign(d, { setting: 'haunted-house', worldText: 'A walled vegetable garden', playText: 'A gardener', lookText: look, camera: 'over-the-shoulder', tone: 'slow-and-creeping', route: { v: 2, age: 'pegi12', v2: {} } });
  Object.assign(W.walkOf(state), { age: true, feel: true, world: true });
  const calls = [];
  const record = () => recordFromState(state);
  const settle = () => { agreeLook(d, state.gameTypeKey, lib); const r = applyLookDefaults(record(), lib); for (const f of LOOK_FIELDS) d[f] = r[f]; };
  const actions = W.walkActions({ state, data: dataset, lib }, { answerAge() {}, navigate() {}, render() {}, save() {}, touched() {}, finish() {}, record, settle, cutPicture: async () => 'small', postJson: async (url, body) => { calls.push([url, body]); return post(url, body); } });
  if (brief) L.putLookBrief(d, brief);
  settle();
  return { state, d, actions, calls, record, lines: () => A.artLines(A.artRows(record(), lib)), draw: () => { d.walk.worldPic = { src: 'x', from: P.drawnFrom(d, record()) }; } };
}

test('what is shown is what the picture hears: every word of it, and a pick of their own in its line', () => {
  const g = walk();
  const heard = B.briefLines(L.briefOf(g.record())).join(' ').toLowerCase() + B.briefNever(L.briefOf(g.record())).toLowerCase();
  for (const line of g.lines().split('\n')) for (const bit of line.replace(/^[^:]+: /, '').split('. ')) assert.ok(heard.includes(bit.toLowerCase()), bit);
  assert.match(g.lines(), /^How it's made: Hand-drawn ink[^\n]*\nColours: [^\n]*\nLight: One hard light from above\. Thick with dust\nShapes: [^\n]*\nSurfaces: [^\n]*\nNever: Clean lines/);
  g.d.light = 'golden-hour';
  g.d.confirmed = { ...g.d.confirmed, light: true };
  assert.match(g.lines(), /\nLight: Golden hour/);
  assert.doesNotMatch(g.lines(), /One hard light/);
});

test('a changed text comes back in its parts; free words count too', () => {
  assert.deepEqual(A.readArt('Light: soft sun\nlong shadows\nCOLOURS: mint.\nHow it’s made: felt'), { light: 'soft sun. long shadows', colours: 'mint', made: 'felt' });
  assert.deepEqual(A.readArt('thick ink lines and two flat colours'), { made: 'thick ink lines and two flat colours' });
  assert.deepEqual(A.readArt('  \n '), {});
});

test('their own version leads, is kept through a later look-up, and draws nothing again by itself', async () => {
  const g = walk({ post: (u, b) => (b.styleNames ? { ok: true, names: ['Hollow Knight'], ids: { palette: 'candy-pop', light: 'bright-midday', fog: 'none', bad: 'x' } } : { ok: true, lookBrief: clean(TYPO, [title('Trench Crusade', TYPO)], { colours: 'Another reading of it altogether' }) }) });
  g.draw();
  assert.equal(g.actions.walkPicOld(), false);
  const saved = g.actions.walkArtSave(g.lines().replace(/Colours: .*/, 'Colours: mint green and coral, like Hollow Knight').replace(/Light: .*/, 'Light: soft midday sun'));
  assert.equal(await saved, true);
  assert.ok(g.calls.every(([u]) => u === '/api/read-world'), 'no picture was asked for');
  assert.equal(g.actions.walkPicOld(), true, 'the picture says it is from before');
  assert.match(g.lines(), /Colours: Mint green and coral, like Hollow Knight/);
  assert.match(g.lines(), /How it's made: Hand-drawn ink/, 'the lines they left stay');
  assert.deepEqual([g.d.light, g.d.fog], ['bright-midday', 'none'], 'the swatches and building notes follow it');
  assert.deepEqual(g.actions.walkNudges(), []);
  const mine = g.lines();
  await g.actions.walkArtName(TYPO, false);
  assert.equal(g.lines(), mine, 'a later look-up leaves it alone');
  g.d.lookText = 'Something else entirely';
  assert.equal(g.lines(), mine, 'and so do new words above it');
  assert.equal(A.artIsOlder(g.record()), true);
  g.d.lookText = TYPO;
  /* A pick of their own afterwards is newer than the text. */
  g.d.light = 'dusk';
  g.d.confirmed = { ...g.d.confirmed, light: true };
  assert.match(g.lines(), /Light: Dusk/i);
  g.actions.walkArtBack();
  assert.match(g.lines(), /Another reading of it/);
  assert.equal(await g.actions.walkArtSave(g.lines()), false, 'nothing changed: still Forge\'s');
  assert.equal(await g.actions.walkArtSave('  '), false, 'an empty box is not a style');
});

test('taking the suggested colours agrees with the description; other colours are a choice of their own', async () => {
  const g = walk({ post: () => ({ ok: true, names: [], ids: { palette: 'pastel' } }) });
  const doc = () => JSON.stringify(buildGddDocument({ dataset, lib, record: g.record() }).sections.find((s) => s.id === 'art'));
  g.actions.walkColour('mono-one');
  assert.match(g.lines(), /Inky black/);
  assert.match(doc(), /colours: Inky black/i);
  await g.actions.walkArtSave(g.lines().replace(/Colours: .*/, 'Colours: mint green and coral'));
  g.actions.walkColour('pastel');
  assert.match(g.lines(), /Mint green and coral/);
  assert.match(doc(), /colours: mint green and coral/i);
  assert.match(doc(), /"Never"/);
  assert.equal(g.d.confirmed.palette, true);
  assert.equal(W.colourChoices(lib, g.state, g.record()).first, 'pastel');
  assert.ok(lib.looks.palettes.volcano);
  g.actions.walkColour('volcano');
  assert.doesNotMatch(g.lines(), /mint green/i);
  assert.doesNotMatch(doc(), /mint green/i);
});

test('"That\'s not it" keeps the name as typed, for the picture as well, and can be taken back', async () => {
  const g = walk({ post: (u, b) => ({ ok: true, lookBrief: (b.literal || []).length ? { titles: [], unknown: [TYPO] } : clean(TYPO, [title('Trench Crusade', TYPO)]) }) });
  g.d.refs = [{ id: 'a', name: 'Trench cursade', kind: 'other', from: 'world', keepTraits: [], borrow: ['mood'] }];
  L.readRefs(g.d);
  assert.equal(g.d.refs[0].name, 'Trench Crusade', 'the document names the real one');
  await g.actions.walkArtName(TYPO);
  assert.deepEqual(g.calls.at(-1)[1].literal, [TYPO]);
  assert.deepEqual([L.unknownLooks(g.record()), L.briefOf(g.record())], [[TYPO], null]);
  assert.equal(g.d.refs[0].name, TYPO);
  assert.deepEqual(P.worldPicBody(g.d, g.record()).literal, [TYPO]);
  await g.actions.walkArtName(TYPO, false);
  assert.deepEqual(L.briefOf(g.record()).titles, ['Trench Crusade']);
});

test('nobody knows the name: a few words of theirs are the style, and nothing is made up', async () => {
  const g = walk({ look: 'Hollow Lantern Brigade', brief: { titles: [], unknown: ['Hollow Lantern Brigade'] } });
  assert.deepEqual(A.artRows(g.record(), lib), []);
  await g.actions.walkArtSave('thick black ink lines, two flat colours');
  const b = L.briefOf(g.record());
  assert.deepEqual([b.made, b.colours, b.edited], ['thick black ink lines, two flat colours', '', true]);
  assert.equal(B.briefLines(b).join('\n'), 'HOW IT IS MADE: thick black ink lines, two flat colours.');
  const art = JSON.stringify(buildGddDocument({ dataset, lib, record: g.record() }).sections.find((s) => s.id === 'art'));
  assert.match(art, /thick black ink lines/i);
});

test('the server draws from the text the page sent, and takes every name out of it', async () => {
  const s = service((p) => (/List every name/.test(p) ? { names: ['Hollow Knight'] } : null));
  const g = walk();
  await g.actions.walkArtSave(g.lines().replace(/Colours: .*/, 'Colours: mint green, as Hollow Knight at noon'));
  const sent = JSON.parse(JSON.stringify(P.worldPicBody(g.d, g.record()).look));
  const b = await B.sentBrief(sent, { env, fetchImpl: s.fetchImpl, pollMs: 1, store: new Map() });
  assert.deepEqual([b.edited, b.colours], [true, 'Mint green, as this look at noon'.replace('Mint', b.colours[0] === 'M' ? 'Mint' : 'mint')]);
  assert.equal(await B.sentBrief({ made: 'x' }), null, 'not one the page made');
  assert.equal(await B.sentBrief(null), null);
  const body = P.worldPicBody(g.d, g.record());
  const ask = { ...worldAsk({ ...cleanAsk(body, lists), place: body.place, like: '', foes: '' }, body, lists), brief: b, saidWords: LW.wordsLeft(body.words, b) };
  const plan = buildWorldPlanPrompt(ask), pic = buildWorldPicturePrompt({ place: 'Rows of beans behind a wall.', look: '' }, ask);
  for (const t of [plan, pic]) { assert.match(t, /mint green/i); assert.doesNotMatch(t, /crusade|cursade|hollow knight/i); }
  /* With the AI off a name after "like" is still caught. */
  assert.deepEqual(await B.namesIn('flat shapes like Kentucky Route Zero, soft light', { env: {} }), ['Kentucky Route Zero']);
});

test('names and nearest answers for their own version come in one request', async () => {
  const s = service((p) => (/List every name/.test(p) ? { names: ['Moebius', 'never written'] } : { style: 'hand-drawn', palette: 'nonsense', light: 'bright-midday', fog: 'none', finish: 'own' }));
  const read = createWorldRead({ env, fetchImpl: s.fetchImpl, pollMs: 1 });
  assert.deepEqual(await read({ styleNames: 'Fine hatching by Moebius in bright sun, a text only this test uses' }), { ok: true, names: ['Moebius'], ids: { style: 'hand-drawn', light: 'bright-midday', fog: 'none' } });
});

test('the document says the same, names come from nowhere, and a title never brings its world along', async () => {
  const g = walk({ post: () => ({ ok: true, names: ['Hollow Knight'], ids: { fog: 'none' } }) });
  await g.actions.walkArtSave(g.lines().replace(/Colours: .*/, 'Colours: mint green, like Hollow Knight').replace(/Light: .*/, 'Light: soft midday sun'));
  const record = g.record(), doc = buildGddDocument({ dataset, lib, record }).sections.find((s) => s.id === 'art'), art = JSON.stringify(doc);
  for (const x of [/mint green/i, /soft midday sun/i, /cross-hatching/, /jagged/, /Pitted metal/, /the way you described it/]) assert.match(art, x);
  const prompts = JSON.stringify(doc.blocks.filter((b) => /prompt/i.test(b.title || '')));
  assert.match(prompts, /mint green/i);
  assert.doesNotMatch(prompts, /hollow knight|crusade|cursade/i);
  assert.doesNotMatch(prompts, /heavy fog|dust/i, 'a guess of ours does not fill in what they left out');
  /* What the writers are told about the look: how it is drawn, and no title. */
  for (const t of [describeGame(record, dataset, lib).lookWords, LW.lookForWriters(walk().record())]) { assert.match(t, /cross-hatching/); assert.doesNotMatch(t, /crusade|cursade/i); }
  const plain = { ...record, lookBrief: null, artText: null };
  assert.equal(LW.lookForWriters(plain), TYPO, 'nothing known: their words as typed');
  const ask = sheetAsk(record, dataset);
  if (ask) { assert.doesNotMatch(ask.look, /crusade|cursade/i); assert.equal(sheetFrom(record, dataset).look, TYPO); }
  const back = L.cleanArtText(JSON.parse(JSON.stringify(record.artText)));
  assert.deepEqual(back, record.artText, 'kept with the game');
  assert.equal(L.cleanArtText({ parts: { made: '' } }), null);
});
