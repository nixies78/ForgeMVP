/**
 * Drawing logos on the live site (2026-12-31): the switch, the day's money, the two services, and six logos cut out of one
 * picture. Nothing here reaches
 * a picture service: every answer is a stand-in.
 *
 * Run:  node tests/logo-money.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { cutSheet, oneInk, onPaper, readRgb, solid, writePng } from '../server/logo-cut.mjs';
import { LOGOS, MOST, createLogoDraw, createMoneyCount, createStudio, logosOn } from '../server/logo-draw.mjs';

const PLAN = { line: 'A game where you grow huge vegetables', logos: Array.from({ length: 6 }, (_, i) => ({ way: 'b', idea: `idea ${i}`, brief: 'Big Veg in round letters' })) };
/** A see-through sheet: at(x, y) gives a colour [r, g, b, a?] or nothing. */
const paint = (at, w = 300, h = 200) => { const px = new Uint8Array(w * h * 4); for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const c = at(x, y); if (c) px.set([c[0], c[1], c[2], c[3] ?? 255], (y * w + x) * 4); } return writePng({ w, h, n: 4, px }); };
const INK = [0, 0, 0], RED = [217, 67, 30];
/** A block with a hole in each space of 100 by 100. */
const block = (x, y) => { const X = x % 100, Y = y % 100; return X > 14 && X < 86 && Y > 30 && Y < 70 && !(X > 40 && X < 60 && Y > 44 && Y < 56); };
const SHEET = paint((x, y) => (block(x, y) ? ([1, 5].includes(Math.floor(y / 100) * 3 + Math.floor(x / 100)) ? RED : INK) : null));
const ONE = paint((x, y) => (block(x, y) ? INK : null), 100, 100);
/** The site's storage, as every copy of the server sees it. */
const bucket = () => { let list = {}, n = 0, slow = 0; return { get spent() { return list.spent; }, get list() { return list; }, busy(k) { slow = k; }, async read() { return { list: structuredClone(list), generation: n }; }, async write(l, g) { if (slow > 0) { slow -= 1; throw new Error('429'); } if (g !== n) return false; list = structuredClone(l); n += 1; return true; } }; };
const KEY = 'sk-test-not-a-key', LIVE = { K_SERVICE: 'forge', FORGE_LOGOS: 'on', FORGE_AI_PROVIDER: 'openrouter-deepseek', OPENROUTER_API_KEY: KEY };

const b64 = (b) => b.toString('base64');
/** The live service as a stand-in: { fetchImpl, sent }. A picture of one is asked for as a square. */
function service({ image = (b) => ({ data: [{ b64_json: b64(b.size === '1024x1024' ? ONE : SHEET) }], usage: { cost: 0.04 } }), read = () => 'BIG VEG', scores = () => [['B', 10]], plan = PLAN } = {}) {
  const sent = [], json = (x, status = 200) => ({ ok: status < 400, status, json: async () => x });
  return { sent, fetchImpl: async (url, o) => {
    const body = JSON.parse(o.body); sent.push({ url, body });
    if (url.endsWith('/images')) { const r = image(body, sent.filter((x) => x.url.endsWith('/images')).length); return typeof r === 'number' ? json({ error: { message: `secret words from ${url}` } }, r) : json(r); }
    const t = body.messages[0].content[0].text;
    if (/For every letter in order/.test(t)) return json({ choices: [{ message: { content: JSON.stringify({ scores: scores() }) } }], usage: { cost: 0.001 } });
    return json({ choices: [{ message: { content: JSON.stringify(/Write exactly the letters/.test(t) ? { read: read(sent.filter((x) => /Write exactly the letters/.test(JSON.stringify(x.body.messages || ''))).length - 1) } : plan) } }], usage: { cost: 0.001 } });
  } };
}
const press = async (maker, body = {}, who = 'a') => { const said = []; return { said, last: await maker.make({ step: 'first', name: 'Big Veg', palette: ['#101014', '#D9431E', '#F5EBD2'], ...body }, who, (x) => said.push(x)) }; };
const quiet = async (fn) => { const said = [], old = [console.log, console.error]; console.log = console.error = (...a) => said.push(a.join(' ')); try { return { out: await fn(), said: said.join('\n') }; } finally { [console.log, console.error] = old; } };

test('nothing is drawn unless it is switched on, and the live service is never used from anywhere but the live site', () => {
  assert.equal(logosOn({ ...LIVE, FORGE_LOGOS: undefined }, false), false);
  assert.equal(logosOn({ ...LIVE, FORGE_LOGOS: 'off' }, false), false);
  const env = { ...LIVE, K_SERVICE: '' };
  assert.equal(createStudio({ env }), null);
  assert.equal(createLogoDraw({ env, local: true }).status().on, false);
  assert.equal(createLogoDraw({ env: LIVE, shared: bucket() }).status().on, true);
  assert.equal(createLogoDraw({ env: LIVE }).status().on, false, 'without a place to keep the count it does not draw');
  assert.equal(createLogoDraw({ env: { ...LIVE, OPENROUTER_API_KEY: '' }, shared: bucket() }).status().on, false);
});

const pictures = (s) => s.sent.filter((x) => x.url.endsWith('/images')).map((x) => x.body);
test('the first six on the live site: one picture cut into six, and what it really cost is what counts', async () => {
  const s = service(), store = bucket();
  const { out: { said, last } } = await quiet(() => press(createLogoDraw({ env: LIVE, fetchImpl: s.fetchImpl, shared: store })));
  const got = said.filter((x) => x.image), pics = pictures(s);
  assert.deepEqual([last.done, said[0].ideas.length, got.length, pics.length], [true, 6, 6, 1]);
  const { prompt, ...sent } = pics[0];
  assert.deepEqual(sent, { model: 'openai/gpt-image-2.6-flare', size: '1536x1024', quality: 'high', background: 'transparent', output_format: 'png' });
  assert.match(prompt, /3 across and 2 down/);
  assert.deepEqual(got.map((x) => x.style), ['ink', 'flat', 'ink', 'ink', 'ink', 'full'], 'four in one ink and two in colour');
  assert.ok(got.every((x) => /^[a-z]+-\d+$/.test(x.way)), 'each says which way it was done, so it can be left out the next time');
  assert.ok(Math.abs(store.spent - (0.04 + 14 * 0.001)) < 1e-6, String(store.spent));
  assert.ok(!JSON.stringify(store.list).includes('"a"'), 'no address is kept');
  const ink = readRgb(Buffer.from(got[0].image.split(',')[1], 'base64')), mid = (ink.h >> 1) * ink.w;
  assert.deepEqual([...ink.px.subarray((mid + 20) * 4, (mid + 20) * 4 + 4)], [255, 255, 255, 255], 'one ink is kept white');
  assert.equal(ink.px[(mid + (ink.w >> 1)) * 4 + 3], 0, 'a hole is a hole');
});

test('a misspelt one is never shown: drawn again alone, once, for two of a set at most, and the set shows without it if that is wrong too', async () => {
  /* Two readings a logo: the first set of twelve says 0, 1 and 2 are wrong on one ground; the first one drawn again is right, the second is not. */
  const bad = new Set([0, 2, 5, 14]), s = service({ read: (n) => (bad.has(n) ? 'BIG VGE' : 'BIG VEG') }), store = bucket();
  const { out: { said, last } } = await quiet(() => press(createLogoDraw({ env: LIVE, fetchImpl: s.fetchImpl, shared: store })));
  assert.equal(last.done, true);
  assert.deepEqual(pictures(s).map((b) => [b.size, b.quality]), [['1536x1024', 'high'], ['1024x1024', 'medium'], ['1024x1024', 'medium']]);
  assert.equal(said.filter((x) => x.wrong === 'letters').length, 2);
  assert.equal(said.filter((x) => x.image).length, 4, 'three right the first time and one the second time');
  assert.equal(said.filter((x) => x.image === null).length, 2);
  for (const x of said.filter((q) => q.wrong)) assert.ok(!said.slice(0, said.indexOf(x)).some((q) => q.i === x.i && q.image), 'the wrong one was not sent');
  assert.ok(store.spent < MOST.first);
});

test('a symbol that stands where a letter was is caught, though the word can still be guessed', async () => {
  const s = service({ scores: () => [['B', 10], ['I', 3], ['G', 9]] }), { out: { said } } = await quiet(() => press(createLogoDraw({ env: LIVE, fetchImpl: s.fetchImpl, shared: bucket() })));
  assert.deepEqual([said.filter((x) => x.wrong).map((x) => x.i), said.filter((x) => x.image).length, pictures(s).length], [[1], 5, 2], 'only the flat one is asked, and it is drawn again once');
});

test('two that touch are drawn again too, and a sheet with too few good ones is drawn again whole, once', async () => {
  const bridge = (x, y) => (block(x, y) || (y > 45 && y < 55 && x > 50 && x < 150) ? INK : null);
  const cut = cutSheet(paint(bridge)).map((x) => x.why || 'good');
  assert.deepEqual(cut, ['joined', 'joined', 'good', 'good', 'good', 'good']);
  const solid = paint(() => INK), wide = paint((x, y) => (y > 40 && y < 60 ? INK : null));
  assert.equal(cutSheet(solid), null, 'a painted scene is not a sheet');
  assert.ok(cutSheet(wide).every((x) => !x.png));
  let n = 0;
  const s = service({ image: (b) => ({ data: [{ b64_json: b64(b.size === '1024x1024' ? ONE : n++ ? paint(bridge) : solid) }], usage: { cost: 0.05 } }) });
  const { out: { said, last } } = await quiet(() => press(createLogoDraw({ env: LIVE, fetchImpl: s.fetchImpl, shared: bucket() })));
  assert.equal(last.done, true);
  assert.deepEqual(pictures(s).map((b) => b.size), ['1536x1024', '1536x1024', '1024x1024', '1024x1024']);
  assert.deepEqual([said.filter((x) => x.wrong === 'cut').length, said.filter((x) => x.image).length], [2, 6]);
  const none = service({ image: () => ({ data: [{ b64_json: b64(solid) }], usage: { cost: 0.05 } }) }), store = bucket();
  assert.equal((await quiet(() => press(createLogoDraw({ env: LIVE, fetchImpl: none.fetchImpl, shared: store })))).out.last.reason, 'failed');
  assert.ok(pictures(none).length === 2 && store.spent < MOST.first);
});

test('"more like this" is one picture of six from the picked one, "finish" is that one again, and a field that is refused is asked for another way', async () => {
  const s = service({ image: (b) => (b.size === '3840x2160' ? 400 : { data: [{ b64_json: b64(b.aspect_ratio ? ONE : SHEET) }], usage: { cost: 0.05 } }) }), store = bucket();
  const maker = createLogoDraw({ env: LIVE, fetchImpl: s.fetchImpl, shared: store }), white = oneInk(ONE), image = `data:image/png;base64,${b64(white)}`;
  const { out } = await quiet(async () => ({ more: await press(maker, { step: 'more', image, style: 'ink' }), finish: await press(maker, { step: 'finish', image, style: 'ink' }) }));
  assert.deepEqual([out.more.last.done, out.finish.last.done], [true, true]);
  const pics = pictures(s);
  assert.deepEqual(pics.map((b) => [b.size, b.aspect_ratio]), [['1536x1024', undefined], ['3840x2160', undefined], [undefined, '16:9']]);
  for (const b of pics) assert.equal(b.input_references[0].image_url.url, `data:image/png;base64,${b64(onPaper(white))}`, 'a white logo goes as black on paper');
  const more = out.more.said.filter((x) => x.image), done = out.finish.said.find((x) => x.image);
  assert.deepEqual([more.length, more.every((x) => x.mono), more.filter((x) => x.style === 'ink').length], [6, true, 4], 'black and white stays black and white');
  assert.deepEqual([done.style, readRgb(Buffer.from(done.image.split(',')[1], 'base64')).px[(50 * 100 + 20) * 4]], ['ink', 255]);
  const no = service({ image: (b) => (b.size || b.aspect_ratio ? 400 : { data: [{ b64_json: b64(SHEET) }], usage: { cost: 0.05 } }) });
  assert.equal((await quiet(() => press(createLogoDraw({ env: LIVE, fetchImpl: no.fetchImpl, shared: bucket() })))).out.last.done, true);
});

test('the most a press can cost covers everything that may be done twice', async () => {
  const s = service({ image: (b) => ({ data: [{ b64_json: b64(b.size === '1024x1024' ? ONE : SHEET) }] }), read: () => 'NO' }), store = bucket();
  await quiet(() => press(createLogoDraw({ env: LIVE, fetchImpl: s.fetchImpl, shared: store })));
  assert.ok(store.spent > 0.05 && store.spent < MOST.first, String(store.spent));
  assert.deepEqual(MOST, { first: 0.18, more: 0.2, finish: 0.4 });
});

test('four dollars a day for everyone, counted over restarts and several servers, also when they press together', async () => {
  const store = bucket(), one = () => createMoneyCount({ dollars: 1, shared: store, waitMs: 1, visitor: { first: 99, more: 99, finish: 99 } });
  const all = await Promise.all(Array.from({ length: 6 }, (_, i) => one().take(`v${i}`, 'more')));
  assert.equal(all.filter((x) => x.ok).length, 5, '0.20 five times is a dollar');
  assert.ok(all.filter((x) => x.stop).every((x) => x.stop === 'daily'));
  await one().settle(all.find((x) => x.ok), 'more', 0.05);
  assert.ok(Math.abs(store.spent - 0.85) < 1e-9);
  assert.equal((await one().take('w', 'more')).stop, 'daily');
  await one().settle(all.filter((x) => x.ok)[1], 'more', 0.1);
  assert.equal((await one().take('w', 'more')).ok, true, 'what was not spent can be used');
  store.busy(2);
  assert.equal((await one().settle({ day: store.list.day }, 'more', 0)).ok, true, 'a store that asks for a moment is asked again');
});

test('a visitor gets three first sets, and changes do not use those up; a new day starts at nothing', async () => {
  let t = Date.parse('2026-12-31T10:00:00Z');
  const c = createMoneyCount({ now: () => t });
  assert.equal((await c.take('a', 'more')).ok, true);
  for (let i = 0; i < 3; i += 1) assert.equal((await c.take('a', 'first')).ok, true);
  assert.equal((await c.take('a', 'first')).stop, 'visitor');
  assert.equal((await c.take('b', 'first')).ok, true);
  await c.take('a', 'more');
  assert.equal((await c.take('a', 'more')).stop, 'more');
  const old = await c.take('b', 'finish');
  t += 86400000;
  assert.equal((await c.take('a', 'first')).ok, true);
  await c.settle(old, 'finish', 0.13);
  assert.equal((await c.spent()).spent, MOST.first, 'yesterday’s press does not touch today');
});

test('when the count cannot be read nothing is drawn; an account with nothing left says "today is full"; no log gives anything away', async () => {
  const s = service({ image: () => 402 }), broken = { read: async () => { throw new Error('down'); }, write: async () => false };
  const limits = createMoneyCount({ shared: broken, waitMs: 1 });
  const a = await quiet(() => press(createLogoDraw({ env: LIVE, fetchImpl: s.fetchImpl, limits })));
  assert.deepEqual([a.out.last.reason, s.sent.length], ['off', 0]);
  const b = await quiet(() => press(createLogoDraw({ env: LIVE, fetchImpl: s.fetchImpl, shared: bucket() })));
  assert.equal(b.out.last.reason, 'daily');
  assert.ok(!new RegExp(`${KEY}|secret words|openrouter|https?:`, 'i').test(`${a.said}\n${b.said}\n${JSON.stringify(b.out)}`), b.said);
});

test('paper that was filled in white is see-through again, and one that came out pale stays readable', () => {
  const im = readRgb(oneInk(paint((x, y) => (block(x, y) ? INK : x > 40 && x < 60 && y > 44 && y < 56 ? [255, 255, 255] : null), 100, 100)));
  assert.equal(im.px[(50 * 100 + 50) * 4 + 3], 0);
  assert.equal(im.px[(50 * 100 + 20) * 4 + 3], 255);
  assert.equal(readRgb(oneInk(paint((x, y) => (block(x, y) ? [250, 250, 250] : null), 100, 100))).px[(50 * 100 + 20) * 4 + 3], 255);
  assert.equal(oneInk(Buffer.from('nothing')), null);
  const flat = readRgb(solid(paint((x, y) => (block(x, y) ? [240, 120, 60, 230] : x > 40 && x < 60 ? [240, 120, 60, 70] : null), 100, 100)));
  assert.deepEqual([flat.px[(50 * 100 + 20) * 4 + 3], flat.px[(50 * 100 + 50) * 4 + 3]], [255, 0], 'solid letters, and no smudge beside them');
});
