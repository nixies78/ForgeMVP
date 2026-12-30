/**
 * A picture of the creator's own place, on "Here's your world" (2026-12-29, the owner: being asked "Which of these looks right?" after saying how it
 * looks "feels silly"). A look they gave is never changed by a stock picture; the picture is drawn once, never waited for, and follows the
 * small buttons only when asked. No network.
 *
 * Run:  node tests/world-picture.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import zlib from 'node:zlib';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { createState, recordFromState } = await import('../public/js/guide/state.js');
const { applyLookDefaults, LOOK_FIELDS } = await import('../public/js/design-looks.js');
const { agreeLook, lookPicById } = await import('../public/js/look-match.js');
const { buildProDocument } = await import('../public/js/gdd-pro.js');
const W = await import('../public/js/guide/walk.js');
const P = await import('../public/js/guide/world-pic.js');
const { createCharacterSketch, SKETCH_MODEL } = await import('../server/character-sketch.mjs');
const { buildWorldPicturePrompt, buildWorldPlanPrompt, cleanWorldPlan, pictureThere, worldAsk } = await import('../server/world-picture.mjs');
const { cleanAsk, loadWorldLists } = await import('../server/world-read.mjs');

const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));
const lists = loadWorldLists();

/** A walk standing on "Here's your world", with what the reading made of it. */
function walk({ look = 'Muted browns, wet and grim', on = true, reply = { ok: true, image: 'data:image/png;base64,AA' }, said = {} } = {}) {
  const state = createState(dataset);
  Object.assign(state, { screen: 'design', walkStep: 'found', gameTypeKey: Object.keys(dataset.gameTypes)[0], sketches: { on, count: 6 } });
  const d = state.design;
  Object.assign(d, { worldText: 'A drowned village where the bell still rings', lookText: look, desc: 'find out who rings it', camera: 'over-the-shoulder', tone: 'dark-and-brooding', worldSetting: 'hellscape', route: { v: 2, age: 'pegi12', v2: {} } });
  d.lookHints = { by: 'reading', artStyle: 'grounded', light: 'dusk', fog: 'light', finish: 'gritty-film' };
  d.fromDesc = { artStyle: 'said', light: 'guess', fog: 'guess', finish: 'guess', ...said };
  Object.assign(W.walkOf(state), { age: true, feel: true, world: true, read: { key: W.readKey(d), ai: 'ok', said: {}, ranked: [] } });
  const calls = [];
  const saves = [];
  const record = () => recordFromState(state);
  const settle = () => { agreeLook(d, state.gameTypeKey, lib); const r = applyLookDefaults(record(), lib); for (const f of LOOK_FIELDS) d[f] = r[f]; };
  settle();
  const actions = W.walkActions({ state, data: dataset, lib }, {
    answerAge: (id) => { d.route.age = id; }, navigate: (r) => { state.walkStep = r.step; }, render() {}, save() { saves.push(1); }, touched() {}, finish() {}, record, settle,
    cutPicture: async () => `small-${calls.length}`,
    postJson: async (url, body) => { if (url === '/api/idea-questions') return { ok: false, reason: 'off' }; calls.push([url, body]); return typeof reply === 'function' ? reply(calls.length) : reply; }
  });
  return { state, d, w: d.walk, actions, calls, record };
}

test('it is drawn once by itself, from their words and the answers on the page, and never again on Back or a reload', async () => {
  const g = walk();
  const drawing = g.actions.walkWorldDraw({ auto: true });
  assert.equal(g.actions.walkWorldDrawing(), true);
  g.actions.walkNext();
  assert.notEqual(g.state.walkStep, 'found', 'Next does not wait');
  await drawing;
  const [url, body] = g.calls[0];
  assert.equal(url, '/api/character-sketch');
  assert.deepEqual([body.who, body.style, body.light, body.fog, body.finish], ['world', 'grounded', 'dusk', 'light', 'gritty-film']);
  assert.match(body.place, /drowned village/);
  assert.equal(body.words, 'Muted browns, wet and grim');
  assert.equal(g.w.worldPic.src, 'small-1');
  g.state.walkStep = 'found';
  await g.actions.walkWorldDraw({ auto: true });
  const again = walk();
  Object.assign(again.w, JSON.parse(JSON.stringify({ worldPic: g.w.worldPic, worldAsked: g.w.worldAsked })));
  await again.actions.walkWorldDraw({ auto: true });
  assert.deepEqual([g.calls.length, again.calls.length], [1, 0]);
  g.d.worldText = 'A bright beach';
  assert.equal(P.worldPicNow(g.d), null, 'other words: not a picture of this place');
  await g.actions.walkWorldDraw({ auto: true });
  assert.equal(g.calls.length, 2);
});

test('nothing is asked for when Forge cannot draw, or when they said nothing about the look', async () => {
  for (const g of [walk({ on: false }), walk({ look: '' })]) { await g.actions.walkWorldDraw({ auto: true }); await g.actions.walkWorldDraw(); assert.equal(g.calls.length, 0); }
});

test('a failure is said, is not tried again by itself, and Try again works', async () => {
  const g = walk({ reply: (n) => (n === 1 ? { ok: false, reason: 'busy' } : { ok: true, image: 'x' }) });
  await g.actions.walkWorldDraw({ auto: true });
  assert.equal(g.w.worldWhy, 'busy');
  await g.actions.walkWorldDraw({ auto: true });
  assert.equal(g.calls.length, 1);
  await g.actions.walkWorldDraw();
  assert.deepEqual([g.calls.length, g.w.worldWhy, g.w.worldPic.src], [2, null, 'small-2']);
});

test('the small buttons change a guess and make it theirs; the picture waits for its own button', async () => {
  const g = walk();
  await g.actions.walkWorldDraw({ auto: true });
  assert.deepEqual(g.actions.walkNudges().map((x) => x.label), ['Brighter', 'Darker', 'More fog', 'Less fog', 'Less gritty']);
  g.actions.walkNudge('darker');
  g.actions.walkNudge('more-fog');
  g.actions.walkNudge('less-gritty');
  assert.deepEqual([g.d.light, g.d.fog, g.d.finish], ['moonlit-night', 'heavy', 'clean']);
  const { main, more } = W.worldAnswers(lib, g.state, g.record());
  for (const f of ['light', 'fog', 'finish']) assert.equal([...main, ...more].find((x) => x.key === f).source, 'you', f);
  assert.equal(g.calls.length, 1);
  assert.equal(g.actions.walkPicOld(), true);
  g.actions.walkNudge('brighter');
  assert.equal(g.d.light, 'dusk', 'and back again');
  await g.actions.walkWorldDraw();
  assert.deepEqual([g.calls.length, g.calls[1][1].fog, g.actions.walkPicOld()], [2, 'heavy', false]);
  const said = walk({ said: { light: 'said' } });
  assert.ok(!said.actions.walkNudges().some((x) => x.field === 'light'), 'what they said is not a guess to put right');
  said.d.finish = 'clean';
  assert.ok(said.actions.walkNudges().some((x) => x.id === 'grittier'));
  said.d.route.age = 'pegi7';
  assert.ok(!said.actions.walkNudges().some((x) => x.id === 'grittier'));
});

test('a stock picture never changes a look they gave, and an older game keeps its style', () => {
  const g = walk();
  Object.assign(g.w, { picks: '018', pickedLook: true });
  g.d.artStyle = 'clay';
  g.d.confirmed.artStyle = true;
  g.actions.walkAge('pegi3', { draw: false });
  assert.deepEqual([g.d.artStyle, g.d.confirmed.artStyle], ['clay', true]);
  g.actions.walkPick('030');
  assert.equal(g.d.artStyle, 'clay');
  assert.equal(g.record().lookPicks || null, null, 'and the stock pictures are not in the document');
  const none = walk({ look: '' });
  none.actions.walkPick('018');
  assert.equal(none.d.artStyle, lookPicById(lib, '018').style, 'said nothing: the pick says it');
  assert.equal(none.record().lookPicks, '018');
});

test('with nothing said about the look, the stock pictures all go with the answers', () => {
  for (const [setting, themes, tone] of [['hellscape', 'demons-and-occult', 'dark-and-brooding'], ['home-and-interiors', '', 'full-of-wonder']]) {
    const record = { lookText: '', worldSetting: setting, themes, tone, artStyle: 'clay', route: { age: 'pegi16' } };
    const ids = W.picturesToShow(lib, record, {});
    assert.ok(ids.length > 0, setting);
    for (const seen of [[], ids]) for (const id of W.picturesToShow(lib, record, { seen })) {
      const x = lookPicById(lib, id);
      assert.ok(x.settings.includes(setting) || x.themes.includes(themes) || x.style === 'clay', `${setting}: ${x.label}`);
    }
  }
});

test('the picture goes in the document in place of the stock ones; with none, neither is there', async () => {
  const g = walk();
  const doc = () => JSON.stringify(buildProDocument({ dataset, lib, record: g.record(), worldPic: W.worldPicOf(g.state, g.record()) }));
  assert.doesNotMatch(doc(), /How the creator imagines it|The look the creator picked/);
  await g.actions.walkWorldDraw({ auto: true });
  assert.match(doc(), /How the creator imagines it[\s\S]*small-1/);
  g.actions.walkNudge('darker');
  assert.match(doc(), /small-1/, 'a changed light does not take it out');
  g.d.route.age = 'pegi3';
  assert.doesNotMatch(doc(), /small-1/, 'drawn for older players');
});

/* ------------------------------- the server ------------------------------- */

const PLAN = { verdict: 'ok', rule: 0, place: 'A flooded village square with a leaning bell tower, roofs just above still water, a rope trailing from the bell, drowned garden walls and a line of poles leading away to dark hills.', look: 'Realistic wet stone and rotten wood, worn textures, muted browns and grey greens' };
function picture(fill = null) {
  const width = 320, height = 180;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width * 3; x += 1) raw[y * (width * 3 + 1) + 1 + x] = fill === null ? (x + y * 3) % 230 : fill;
  const chunk = (type, body) => { const b = Buffer.alloc(12 + body.length); b.writeUInt32BE(body.length, 0); b.write(type, 4, 'latin1'); body.copy(b, 8); return b; };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
/** `brief`: what the AI says when it is asked how the titles look (look-brief.mjs); nothing is named unless given. */
function service(replies, pictures = [picture()], brief = { titles: [] }) {
  const jobs = [];
  const seen = { text: [], pictures: [], briefs: [] };
  const fetchImpl = async (address, init) => {
    const json = (b) => ({ ok: true, status: 200, json: async () => b });
    if (/generate$/.test(address)) { const b = JSON.parse(init.body); const p = b.provider_id === SKETCH_MODEL; if (/film and game art historian/.test(b.prompt)) { seen.briefs.push(b); jobs.push(brief); return json({ id: String(jobs.length - 1) }); } (p ? seen.pictures : seen.text).push(b); jobs.push(p ? null : replies[Math.min(seen.text.length, replies.length) - 1]); return json({ id: String(jobs.length - 1) }); }
    if (/jobs/.test(address)) return json({ status: 'completed', media_item_ids: [address.split('/').pop()] });
    if (/download/.test(address)) { const b = pictures[Math.min(seen.pictures.length, pictures.length) - 1]; return { ok: true, arrayBuffer: async () => b }; }
    const words = jobs[Number(address.split('/').pop())];
    return json(words === null ? { gcsuri: 'gs://x/y' } : { text: JSON.stringify(words) });
  };
  return { seen, maker: createCharacterSketch({ env: { FORGE_SKETCHES: 'on', GENMEDIA_API_KEY: 'k', GENMEDIA_BASE_URL: 'https://example.test/api/v1', AI_PROVIDER: 'genmedia' }, fetchImpl, pollMs: 1 }) };
}
const BODY = { who: 'world', place: 'A drowned village where the bell still rings', words: 'Grim, like Resident Evil Village', names: ['Resident Evil Village'], age: 12, style: 'grounded', light: 'dusk', fog: 'light', finish: 'gritty-film' };

test('one words check and one picture; a redraw in another light keeps the place', async () => {
  const s = service([PLAN]);
  const got = await s.maker.make(BODY, 'a');
  assert.deepEqual([got.ok, got.width, got.height], [true, 320, 180]);
  assert.match(got.image, /^data:image\/png;base64,/);
  await s.maker.make({ ...BODY, light: 'moonlit-night' }, 'a');
  assert.deepEqual([s.seen.text.length, s.seen.pictures.length], [1, 2]);
  assert.match(s.seen.pictures[1].prompt, /leaning bell tower[\s\S]*LIGHT: Moonlit night/);
  await s.maker.make({ ...BODY, more: true }, 'a');
  assert.equal(s.seen.text.length, 2, 'a different one is planned again');
  for (const x of s.seen.pictures) assert.doesNotMatch(x.prompt, /Resident/);
});

test('the place only: nobody in it, no writing, no landmark, and a title is never drawn', () => {
  const ask = worldAsk({ ...cleanAsk(BODY, lists), place: BODY.place, like: '', foes: '' }, BODY, lists);
  const plan = buildWorldPlanPrompt(ask);
  for (const x of [/no people, animals/, /Never a place from an existing game or film, a famous building/, /those steer ONLY this/, /Say NOTHING about the light/]) assert.match(plan, x);
  assert.match(buildWorldPicturePrompt(PLAN, ask), /no people[\s\S]*No text, letters, numbers, signs, logos/);
  assert.equal(cleanWorldPlan({ ...PLAN, look: 'Drawn in the way of Resident Evil Village, wet and grim' }, ask), null);
  assert.ok(cleanWorldPlan(PLAN, ask));
  assert.equal(cleanWorldPlan({ place: 'A village', look: 'grim' }, ask), null);
});

test('the same refusals and limits as the sketches, and an empty picture is never shown', async () => {
  const bad = service([{ verdict: 'unsafe', rule: 1 }, { rule: 1 }]);
  assert.equal((await bad.maker.make(BODY, 'a')).reason, 'unsafe');
  assert.equal(bad.seen.pictures.length, 0);
  const black = service([PLAN], [picture(0)]);
  assert.equal((await black.maker.make(BODY, 'a')).reason, 'grid');
  assert.equal(black.seen.pictures.length, 2);
  assert.equal(pictureThere(picture(0)), null);
  const nothing = service([PLAN]);
  assert.equal((await nothing.maker.make({ who: 'world', words: 'grim' }, 'a')).reason, 'empty');
  const capped = service([PLAN]);
  let last;
  for (let i = 0; i < 6; i += 1) last = await capped.maker.make(BODY, 'b');
  assert.deepEqual([last.reason, capped.seen.pictures.length], ['visitor', 5]);
  const war = service([PLAN, { found: ['a hooked cross on a wall'] }, { found: [] }]);
  assert.equal((await war.maker.make({ ...BODY, place: 'A French village in 1942, held by the Nazis' }, 'c')).ok, true);
  assert.equal(war.seen.pictures.length, 2, 'looked at first, and drawn again');
});
