/**
 * What somebody named leads how it looks (2026-12-29, the owner, of a game that should look like "Corpse Bride" and came out as a brown, candlelit
 * office: "the Dark Storybook has sort of taken over too much control, much more than the references provided"). One description of the title settles the
 * page, the picture, the drawings and the document; Forge's own lists only fill what is open; what they picked or said themselves wins. No network.
 *
 * Run:  node tests/look-brief.test.mjs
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
const { buildProDocument } = await import('../public/js/gdd-pro.js');
const { buildGddDocument } = await import('../public/js/gdd-document.js');
const { describeGame } = await import('../public/js/business/engine.js');
const L = await import('../public/js/look-brief.js');
const W = await import('../public/js/guide/walk.js');
const P = await import('../public/js/guide/world-pic.js');
const S = await import('../public/js/guide/scene.js');
const B = await import('../server/look-brief.mjs');
const { buildWorldPicturePrompt, buildWorldPlanPrompt, worldAsk } = await import('../server/world-picture.mjs');
const { looksLine } = await import('../server/their-words.mjs');
const { buildCrowdSheetPrompt } = await import('../server/crowd-kinds.mjs');
const { acceptWorld, cleanAsk, cleanBoxes, createWorldRead, loadWorldLists } = await import('../server/world-read.mjs');

const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));
const lists = loadWorldLists();

/* The game it went wrong in, and what the AI really said of the film. */
const PLACE = 'A corporate purgatory where the managers watch through glass walls';
const PLAY = 'A ghost who sweet-talked their way into heaven twice';
const LOOK = 'Corpse Bride (film)';
const REPLY = {
  titles: [{ name: 'Corpse Bride', is: 'a stop-motion film', known: true }],
  surfaces: 'Smooth and clean. The frames are mostly empty', made: 'Small models built by hand on a table, sculpted from silicone and wire, lit with tiny lamps, and photographed',
  colours: 'Deep indigo, slate grey and charcoal fill most frames, with pale glowing blue', light: 'Cold, pale blue moonlight comes from behind, casting long shadows of deep indigo',
  shapes: 'Extremely tall, spindly and crooked, with tapering points and sweeping curves', materials: 'Smooth silicone, painted resin and matte wood', detail: 'Mostly empty, with large areas left bare', air: 'Hazy with a soft, cool glow',
  avoid: 'Avoid warm sunshine, cluttered rooms and chunky shapes. Never like Corpse Bride toys', label: 'Stop-motion puppets', lightLabel: 'Cold blue moonlight',
  ids: { style: 'clay', palette: 'dark-one-glow', light: 'moonlit-night', fog: 'light', finish: 'soft-glow' }
};
/** What the reading by itself made of it that day. */
const WRONG = { setting: ['institutional-facility'], placeFrom: 'said', place: 'A corporate purgatory', themes: [], hero: null, style: 'dark-storybook', palette: 'muted-earth', light: 'lamps-only', fog: 'light', finish: 'gritty-film', refs: ['Corpse Bride'], pictures: [], said: {} };
const brief = () => B.cleanBrief(REPLY, { look: LOOK }, lists);
const OLD = /lamps?.only|dark storybook|gritty|muted earth|candle/i;

const env = { GENMEDIA_API_KEY: 'k', GENMEDIA_BASE_URL: 'https://example.test/api/v1', AI_PROVIDER: 'genmedia' };
/** `says(prompt, model)` gives the reply, 'never' for one that does not come, or null for one that fails. */
function service(says) {
  const asked = [];
  const jobs = [];
  const json = (b) => ({ ok: true, status: 200, json: async () => b });
  return { asked, fetchImpl: async (address, init) => {
    if (/generate$/.test(address)) { const b = JSON.parse(init.body); asked.push(b); jobs.push(says(b.prompt, b.provider_id)); return json({ id: String(jobs.length - 1) }); }
    const n = Number(address.split('/').pop());
    if (/jobs/.test(address)) return json(jobs[n] === 'never' ? { status: 'running' } : jobs[n] === null ? { status: 'failed' } : { status: 'completed', media_item_ids: [String(n)] });
    return json({ text: JSON.stringify(jobs[n]) });
  } };
}
const isBrief = (p) => /film and game art historian/.test(p);

test('the description names nobody, holds what a painter needs, and takes ids only from our lists', () => {
  const b = brief();
  assert.deepEqual([b.titles, b.unknown, b.ids.light], [['Corpse Bride'], [], 'moonlit-night']);
  for (const k of Object.keys(B.BRIEF_PARTS)) assert.doesNotMatch(b[k], /corpse bride/i, k);
  assert.equal(B.cleanBrief({ ...REPLY, ids: { style: 'own', light: 'nonsense', fog: 'light' } }, { look: LOOK }, lists).ids.style, undefined);
  assert.equal(B.cleanBrief({ ...REPLY, titles: [{ name: 'Coraline', known: true }] }, { look: LOOK }, lists), null, 'a title they never wrote');
  assert.equal(B.cleanBrief({ ...REPLY, shapes: '' }, { look: LOOK }, lists), null, 'half a description is none');
});

test('a title nobody knows is said to be unknown, and nothing is made up for it', () => {
  const b = B.cleanBrief({ ...REPLY, titles: [{ name: 'Blorvane Hollow', known: false }] }, { look: 'Blorvane Hollow' }, lists);
  assert.deepEqual(b, { titles: [], unknown: ['Blorvane Hollow'] });
  const out = acceptWorld({ ...WRONG, refs: [] }, lists, cleanBoxes({ where: PLACE, look: 'Blorvane Hollow', own: '' }, lists), b);
  assert.equal(out.style, 'dark-storybook', 'Forge falls back to its own list');
});

test('the reading follows the title, and their own words come before it', () => {
  const ask = (look, own) => cleanBoxes({ where: PLACE, play: PLAY, look, own }, lists);
  const out = acceptWorld(WRONG, lists, ask(LOOK, ''), brief());
  assert.deepEqual([out.style, out.palette, out.light, out.fog, out.finish], ['clay', 'dark-one-glow', 'moonlit-night', 'light', 'soft-glow']);
  assert.deepEqual(out.said.light, undefined, 'that is our reading of a film, not something they said');
  const own = acceptWorld({ ...WRONG, style: 'pixel-art', said: { style: 'pixel art' } }, lists, ask('pixel art. Like Corpse Bride (film)', 'pixel art'), brief());
  assert.equal(own.said.style, true);
  assert.notEqual(own.style, 'clay');
});

test('the picture is told what the film looks like and nothing of our own guesses', () => {
  const body = { who: 'world', place: PLACE, hero: PLAY, words: LOOK, own: '', names: ['Corpse Bride'], age: 12, style: 'dark-storybook', light: 'lamps-only', fog: 'light', finish: 'gritty-film', chosen: [] };
  const ask = (over = {}, b = brief()) => ({ ...worldAsk({ ...cleanAsk({ ...body, ...over }, lists), place: PLACE, like: '', foes: '' }, { ...body, ...over }, lists), brief: b });
  const plan = { place: 'A long gallery of tall crooked desks behind glass walls, empty offices lit beyond them.', look: '' };
  const prompt = buildWorldPicturePrompt(plan, ask());
  assert.doesNotMatch(prompt, OLD);
  assert.doesNotMatch(prompt, /corpse|bride/i);
  assert.match(prompt, /^[^\n]*Its look comes first[\s\S]*HOW IT IS MADE: Small models[\s\S]*indigo[\s\S]*blue moonlight[\s\S]*spindly[\s\S]*NEVER: Warm sunshine[\s\S]*THE PLACE/);
  assert.match(buildWorldPlanPrompt(ask()), /THE LOOK IS SETTLED/);
  /* What they picked by hand wins, and the rest still follows the film. */
  const picked = buildWorldPicturePrompt(plan, ask({ light: 'golden-hour', chosen: ['light'] }));
  assert.match(picked, /LIGHT, all over the picture, whatever is said above: Golden hour/);
  assert.doesNotMatch(picked, /blue moonlight|NEVER/);
  assert.match(picked, /spindly/);
  const styled = buildWorldPicturePrompt(plan, ask({ style: 'pixel-art', chosen: ['style'] }));
  assert.match(styled, /ART STYLE, before anything else/);
  assert.doesNotMatch(styled, /Small models built by hand/);
  /* With nothing named it is Forge's own answers, as before. */
  const none = buildWorldPicturePrompt({ ...plan, look: 'grim and wet' }, ask({ words: 'grim' }, null));
  for (const f of ['lights', 'finishes']) assert.ok(none.includes(lists[f][f === 'lights' ? 'lamps-only' : 'gritty-film'].label));
});

test('asked once for the page and the picture at the same moment; the second good model steps in; no answer is not remembered', async () => {
  const s = service(() => REPLY);
  const store = new Map();
  const opts = { env, fetchImpl: s.fetchImpl, pollMs: 1, store };
  const [a, b] = await Promise.all([B.lookBrief({ look: LOOK }, lists, opts), B.lookBrief({ look: LOOK }, lists, opts)]);
  assert.deepEqual([a, s.asked.length], [b, 1]);
  await B.lookBrief({ look: LOOK }, lists, opts);
  assert.equal(s.asked.length, 1);
  const slow = service((p, m) => (m === B.BRIEF_MODELS[0] ? 'never' : REPLY));
  const got = await B.lookBrief({ look: LOOK }, lists, { ...opts, fetchImpl: slow.fetchImpl, store: new Map(), secondMs: 5, timeoutMs: 3000 });
  assert.equal(got.label, 'Stop-motion puppets');
  const down = service(() => null);
  const empty = new Map();
  assert.equal(await B.lookBrief({ look: LOOK }, lists, { ...opts, fetchImpl: down.fetchImpl, store: empty, secondMs: 5, timeoutMs: 3000 }), null);
  assert.equal(empty.size, 0);
  assert.equal(await B.lookBrief({ look: LOOK }, lists, { ...opts, env: {}, store: new Map() }), null, 'the AI is off');
});

test('the reading sends the description along; the page before it can ask for that alone', async () => {
  const s = service((p) => (isBrief(p) ? REPLY : WRONG));
  const read = createWorldRead({ env, fetchImpl: s.fetchImpl, pollMs: 1 });
  const early = await read({ prepare: true, look: LOOK, own: '' });
  assert.deepEqual([early.lookBrief.label, s.asked.length], ['Stop-motion puppets', 1]);
  const got = await read({ where: PLACE, play: PLAY, look: LOOK, own: '', age: 12 });
  assert.deepEqual([got.light, got.lookBrief.lightLabel, s.asked.length], ['moonlit-night', 'Cold blue moonlight', 2]);
});

/* ------------------------------- the page and the document ------------------------------- */

function walk({ post = null, look = true } = {}) {
  const state = createState(dataset);
  Object.assign(state, { screen: 'design', walkStep: 'found', gameTypeKey: Object.keys(dataset.gameTypes)[0], sketches: { on: true, count: 6 } });
  const d = state.design;
  Object.assign(d, { worldText: PLACE, playText: PLAY, camera: 'over-the-shoulder', tone: 'slow-and-creeping', route: { v: 2, age: 'pegi12', v2: {} } });
  if (look) d.lookText = S.pickTitle(d, { t: 'Corpse Bride', k: 'film' });
  Object.assign(W.walkOf(state), { age: true, feel: true, world: true });
  const calls = [];
  const record = () => recordFromState(state);
  const settle = () => { agreeLook(d, state.gameTypeKey, lib); const r = applyLookDefaults(record(), lib); for (const f of LOOK_FIELDS) d[f] = r[f]; };
  const actions = W.walkActions({ state, data: dataset, lib }, {
    answerAge() {}, navigate: (r) => { state.walkStep = r.step; }, render() {}, save() {}, touched() {}, finish() {}, record, settle, cutPicture: async () => 'small',
    postJson: async (url, body) => { calls.push([url, body]); return post(url, body); }
  });
  const row = (key) => { const { main, more } = W.worldAnswers(lib, state, record()); return [...main, ...more].find((x) => x.key === key); };
  return { state, d, w: d.walk, actions, calls, record, row };
}
const reading = (b) => ({ ok: true, ...acceptWorld(WRONG, lists, cleanBoxes({ where: PLACE, play: PLAY, look: LOOK, own: '' }, lists), b), ...(b ? { lookBrief: b } : { lookLater: true }) });

test('Art style and Light say what the film looks like, never "Lamps only"; a pick of their own takes over', async () => {
  const g = walk({ post: () => reading(brief()) });
  await g.actions.walkRead();
  assert.deepEqual([g.row('artStyle').answer, g.row('light').answer], ['Stop-motion puppets', 'Cold blue moonlight']);
  assert.equal(g.row('artStyle').icon.kind, 'finish', 'no sample picture of a style of ours beside it');
  assert.deepEqual([g.row('light').source, g.row('light').note], ['guess', 'how Corpse Bride looks']);
  assert.ok(g.actions.walkNudges().some((x) => x.id === 'brighter'), 'still a guess they can put right');
  g.actions.walkNudge('brighter');
  assert.deepEqual([g.row('light').answer, g.row('light').source], [lists.lights[g.d.light].label, 'you']);
  assert.deepEqual(P.worldPicBody(g.d, g.record()).chosen, ['light']);
  assert.equal(g.row('artStyle').answer, 'Stop-motion puppets', 'and the rest still follows the film');
  g.d.lookText = 'Something else';
  assert.equal(L.briefOf(g.record()), null, 'other words: the old description says nothing');
});

test('a description that comes after the reading is taken in, and the picture drawn from it is not called old', async () => {
  const g = walk({ post: (url, b) => (b.prepare ? { ok: true, lookBrief: brief() } : b.who === 'world' ? { ok: true, image: 'x', lookBrief: brief() } : reading(null)) });
  await g.actions.walkRead();
  assert.equal(g.calls.at(-1)[1].prepare, true);
  assert.equal(g.row('light').answer, 'Cold blue moonlight');
  const h = walk({ post: (url, b) => (b.who === 'world' ? { ok: true, image: 'x', lookBrief: brief() } : { ...reading(null), lookLater: false }) });
  await h.actions.walkRead();
  await h.actions.walkWorldDraw({ auto: true });
  assert.equal(h.row('light').answer, 'Cold blue moonlight');
  assert.equal(h.w.worldPic.src, 'small');
  assert.equal(h.actions.walkPicOld(), false);
});

test('a clicked title is asked about while they are still on the page, once for a few quick clicks', async () => {
  const g = walk({ look: false, post: () => ({ ok: true, lookBrief: brief() }) });
  g.actions.walkTitle({ t: 'Coraline', k: 'film' });
  g.actions.walkTitle({ t: 'Coraline', k: 'film' });
  g.actions.walkTitle({ t: 'Corpse Bride', k: 'film' });
  await new Promise((resolve) => setTimeout(resolve, 1700));
  assert.equal(g.calls.length, 1);
  assert.deepEqual([g.calls[0][1].prepare, g.calls[0][1].own], [true, '']);
  assert.match(g.calls[0][1].look, /Corpse Bride/);
});

test('the document says the same as the picture, and no name is in a prompt for one', async () => {
  const g = walk({ post: () => reading(brief()) });
  await g.actions.walkRead();
  const doc = buildGddDocument({ dataset, lib, record: g.record() });
  const art = JSON.stringify(doc.sections.find((s) => s.id === 'art'));
  assert.doesNotMatch(art, OLD);
  for (const x of [/the way Corpse Bride looks/, /indigo/, /Cold blue moonlight/, /spindly/]) assert.match(art, x);
  const prompts = JSON.stringify(doc.sections.find((s) => s.id === 'art').blocks.filter((b) => /prompt/i.test(b.title || '')));
  assert.match(prompts, /blue moonlight/);
  assert.doesNotMatch(prompts, /corpse|bride/i);
  assert.equal(describeGame(g.record(), dataset, lib).art, 'Stop-motion puppets');
  assert.doesNotMatch(JSON.stringify(buildProDocument({ dataset, lib, record: g.record() })), /lamps only|dark storybook/i);
  /* Their own light is in the document as they chose it. */
  g.actions.walkNudge('brighter');
  const after = JSON.stringify(buildGddDocument({ dataset, lib, record: g.record() }).sections.find((s) => s.id === 'art'));
  assert.match(after, new RegExp(lists.lights[g.d.light].label));
  assert.doesNotMatch(after, /Cold blue moonlight/);
});

test('drawings of people get the same description, and a style they picked themselves keeps it out', () => {
  const looks = B.briefShort(brief());
  assert.match(looks, /Small models[\s\S]*indigo[\s\S]*spindly/);
  assert.doesNotMatch(looks, /corpse|bride/i);
  for (const line of [looksLine({ looks }), buildCrowdSheetPrompt({ outfit: 'long coats', directions: [{ look: 'a tall clerk' }], period: [] }, [], { style: { look: looks }, count: 6, where: () => 'Top left' })]) assert.match(line, /spindly/);
  assert.equal(looksLine({ looks: '' }), '');
});

test('it is kept with the game, and an older game without one opens as it was', () => {
  const kept = L.cleanLookBrief(JSON.parse(JSON.stringify({ ...brief(), look: LOOK })));
  assert.equal(L.briefOf({ lookText: LOOK, lookBrief: kept }).made, REPLY.made);
  assert.equal(L.cleanLookBrief({ look: LOOK, titles: ['X'], made: 'only half' }), null);
  assert.equal(L.briefOf({ lookText: LOOK }), null);
  assert.deepEqual(L.unknownLooks({ lookText: 'Zorb', lookBrief: L.cleanLookBrief({ titles: [], unknown: ['Zorb'] }, 'Zorb') }), ['Zorb']);
});

test('the art style is picked in two halves of one step; ours is one click, and keeps what the film looks like', async () => {
  const { predecessor } = await import('../public/js/guide/state.js');
  const g = walk({ post: () => reading(brief()) });
  await g.actions.walkRead();
  const asked = g.calls.length, ours = g.d.artStyle;
  assert.equal(ours, brief().ids.style);
  g.actions.walkStyle(ours);
  assert.equal(g.state.walkStep, 'colour');
  assert.deepEqual([g.d.confirmed.artStyle, g.d.confirmed.lookPick], [true, true]);
  assert.equal(g.row('artStyle').answer, 'Stop-motion puppets', 'agreeing with the suggestion goes with the description, not against it');
  /* A group, then a style in it: that is theirs, and colours nobody chose follow it. */
  Object.assign(g.w, { palNow: { range: 'limited', name: 'x', c: [] } });
  g.d.confirmed.palette = true;
  g.actions.walkGo('found');
  g.actions.walkStyleGroup('retro-3d');
  assert.equal(W.walkStepOf(dataset, g.state), 'edit-artStyle');
  assert.deepEqual(predecessor(dataset, g.state, lib), { screen: 'design', step: 'found' });
  assert.equal(g.d.artStyle, ours, 'a group alone changes nothing');
  g.actions.walkStyle('nineties-3d');
  assert.deepEqual([g.state.walkStep, g.d.artStyle, g.d.artFamily, g.d.confirmed.palette, g.record().artStyle], ['colour', 'nineties-3d', 'retro-3d', false, 'nineties-3d']);
  assert.equal(g.row('artStyle').answer, lib.looks.styles['nineties-3d'].label);
  /* Colours they chose themselves stay. */
  Object.assign(g.w, { palNow: { range: 'full' }, pal: { range: 'full', ids: { full: 'x' }, mine: [] } });
  g.d.confirmed.palette = true;
  g.actions.walkStyle('low-poly');
  assert.equal(g.d.confirmed.palette, true);
  assert.ok(!g.calls.slice(asked).some(([url, b]) => /sketch/.test(url) || b.who === 'world'), 'nothing is drawn');
});

test('one answer opened from "Here\'s your game" goes back there, from Done and from Back', async () => {
  const { predecessor } = await import('../public/js/guide/state.js');
  const g = walk({ post: () => reading(brief()) });
  await g.actions.walkRead();
  for (const step of ['edit-light', 'edit-fog', 'edit-finish', 'edit-characters', 'edit-setting', 'edit-subject', 'edit-cast', 'edit-art']) {
    g.actions.walkEdit(step);
    assert.equal(W.walkStepOf(dataset, g.state), step);
    assert.deepEqual(predecessor(dataset, g.state, lib), { screen: 'route', step: 'review' }, step);
    g.actions.walkNext();
    assert.equal(g.state.walkStep, 'review', step);
  }
});
