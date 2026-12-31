/**
 * Drawing logos on the live site (2026-12-31): the switch, the day's money, the two services and the backdrop that is taken off. Nothing here reaches
 * a picture service: every answer is a stand-in.
 *
 * Run:  node tests/logo-money.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BACKDROPS, backdropFor, cutOut, readRgb, writePng } from '../server/logo-cut.mjs';
import { LOGOS, MOST, createLogoDraw, createMoneyCount, createStudio, logosOn } from '../server/logo-draw.mjs';

const FACTS = { kind: 'cosy farming game', line: 'a game where you grow huge vegetables', fans: 'put on mugs', mood: 'warm', colours: 'cream letters, orange', light: 'cream', accent: 'orange', voice: 'Warm', pictures: ['A pumpkin', 'A spade', 'A snail'], shapes: ['They are heavy and round.'], traditions: [{ name: 'Seed packets', how: 'seed packets of the 1950s were lettered, round and sunny.' }] };
const BLUE = [18, 110, 240], CREAM = [245, 235, 210];
const paint = (of, w = 60, h = 40) => { const px = new Uint8Array(w * h * 3); for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) px.set(of(x, y) || BLUE, (y * w + x) * 3); return writePng({ w, h, n: 3, px }); };
const inBlock = (x, y) => x > 12 && x < 48 && y > 8 && y < 32 && !(x > 26 && x < 34 && y > 16 && y < 24);
const LOGO = paint((x, y) => (inBlock(x, y) ? CREAM : null));
/** The site's storage, as every copy of the server sees it. */
const bucket = () => { let list = {}, n = 0, slow = 0; return { get spent() { return list.spent; }, get list() { return list; }, busy(k) { slow = k; }, async read() { return { list: structuredClone(list), generation: n }; }, async write(l, g) { if (slow > 0) { slow -= 1; throw new Error('429'); } if (g !== n) return false; list = structuredClone(l); n += 1; return true; } }; };
const KEY = 'sk-test-not-a-key', LIVE = { K_SERVICE: 'forge', FORGE_LOGOS: 'on', FORGE_AI_PROVIDER: 'openrouter-deepseek', OPENROUTER_API_KEY: KEY };

/** The live service as a stand-in: { fetchImpl, sent } */
function service({ image = () => ({ data: [{ b64_json: LOGO.toString('base64') }], usage: { cost: 0.009 } }), read = 'BIG VEG', facts = FACTS } = {}) {
  const sent = [], json = (x, status = 200) => ({ ok: status < 400, status, json: async () => x });
  return { sent, fetchImpl: async (url, o) => {
    const body = JSON.parse(o.body); sent.push({ url, body });
    if (url.endsWith('/images')) { const r = image(body, sent.filter((x) => x.url.endsWith('/images')).length); return typeof r === 'number' ? json({ error: { message: `secret words from ${url}` } }, r) : json(r); }
    const t = body.messages[0].content[0].text;
    return json({ choices: [{ message: { content: JSON.stringify(/Write exactly the letters/.test(t) ? { read } : /Plan six new versions/.test(t) ? { logos: Array.from({ length: 6 }, (_, i) => ({ idea: `v${i}`, brief: 'a round one' })) } : facts) } }], usage: { cost: 0.001 } });
  } };
}
const press = async (maker, body = {}, who = 'a') => { const said = []; return { said, last: await maker.make({ step: 'first', name: 'Big Veg', palette: ['#101014', '#E07A1F', '#F5EBD2'], ...body }, who, (x) => said.push(x)) }; };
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

test('the first six on the live site: the small model, and what it really cost is what counts', async () => {
  const s = service(), store = bucket();
  const { out: { said, last } } = await quiet(() => press(createLogoDraw({ env: LIVE, fetchImpl: s.fetchImpl, shared: store })));
  assert.deepEqual([last.done, said[0].ideas.length, said.filter((x) => x.image).length], [true, 6, 6]);
  const pics = s.sent.filter((x) => x.url.endsWith('/images')).map((x) => x.body);
  assert.equal(pics.length, 6);
  for (const b of pics) { assert.equal(b.model, 'black-forest-labs/flux-3-image-klein'); assert.deepEqual([b.resolution, b.aspect_ratio, b.output_format, b.background], ['1K', '4:3', 'png', undefined]); assert.match(b.prompt, /flat, even, solid/); }
  assert.ok(Math.abs(store.spent - (6 * 0.009 + 7 * 0.001)) < 1e-6, String(store.spent));
  assert.ok(!JSON.stringify(store.list).includes('"a"'), 'no address is kept');
  const im = readRgb(Buffer.from(said.find((x) => x.image).image.split(',')[1], 'base64'));
  assert.equal(im.n, 4);
});

test('misspelt ones are drawn again twice at most, so a press cannot creep up', async () => {
  const s = service({ read: 'BIG VGE' }), store = bucket();
  await quiet(() => press(createLogoDraw({ env: LIVE, fetchImpl: s.fetchImpl, shared: store })));
  assert.equal(s.sent.filter((x) => x.url.endsWith('/images')).length, LOGOS + 2);
  assert.ok(store.spent < MOST.first);
});

test('"more like this" and the finished one go to the better model with the picture that was picked', async () => {
  const s = service({ image: (b) => (b.size === '3840x2160' ? 400 : { data: [{ b64_json: LOGO.toString('base64') }], usage: { cost: 0.05 } }) }), store = bucket();
  const maker = createLogoDraw({ env: LIVE, fetchImpl: s.fetchImpl, shared: store }), image = `data:image/png;base64,${LOGO.toString('base64')}`;
  await quiet(async () => { assert.equal((await press(maker, { step: 'more', image })).last.done, true); assert.equal((await press(maker, { step: 'finish', image })).last.done, true); });
  const pics = s.sent.filter((x) => x.url.endsWith('/images')).map((x) => x.body);
  assert.equal(pics.length, 8);
  for (const b of pics) { assert.equal(b.model, 'openai/gpt-image-2.6-flare'); assert.equal(b.background, 'transparent'); assert.equal(b.input_references[0].image_url.url, image); }
  assert.deepEqual([pics[0].size, pics[6].size, pics[7].size, pics[7].aspect_ratio], ['1536x1024', '3840x2160', undefined, '16:9'], 'a size it does not take is asked for as a shape');
});

test('four dollars a day for everyone, counted over restarts and several servers, also when they press together', async () => {
  const store = bucket(), one = () => createMoneyCount({ dollars: 1, shared: store, waitMs: 1, visitor: { first: 99, more: 99, finish: 99 } });
  const all = await Promise.all(Array.from({ length: 6 }, (_, i) => one().take(`v${i}`, 'more')));
  assert.equal(all.filter((x) => x.ok).length, 2, '0.45 twice fits in a dollar');
  assert.ok(all.filter((x) => x.stop).every((x) => x.stop === 'daily'));
  await one().settle(all.find((x) => x.ok), 'more', 0.05);
  assert.ok(Math.abs(store.spent - 0.5) < 1e-9);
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

test('the backdrop comes off: holes are holes, soft edges keep the letter’s own colour, and a thin outline stays', () => {
  const mix = (a, t) => a.map((v, k) => Math.round(v * t + BLUE[k] * (1 - t)));
  const im = readRgb(cutOut(paint((x, y) => (inBlock(x, y) ? CREAM : x === 12 && y > 8 && y < 32 ? mix(CREAM, 0.5) : x === 48 && y > 8 && y < 32 ? [20, 16, 14] : null)), 'blue'));
  const at = (x, y) => [...im.px.subarray((y * im.w + x) * 4, (y * im.w + x) * 4 + 4)];
  assert.equal(at(2, 2)[3], 0);
  assert.equal(at(30, 20)[3], 0, 'the hole');
  assert.deepEqual(at(20, 20), [...CREAM, 255]);
  const [r, g, b, a] = at(12, 20);
  assert.ok(Math.abs(a - 128) < 14, String(a));
  assert.ok(r > 225 && g > 215 && b < 225, `no blue left in the edge: ${[r, g, b]}`);
  assert.ok(at(48, 20)[3] > 200 && at(48, 20)[0] < 60, 'the dark outline');
  assert.equal(cutOut(paint((x) => (x < 30 ? CREAM : [30, 30, 30])), 'blue'), null, 'a painted scene has no backdrop to take off');
  assert.equal(cutOut(Buffer.from('nothing'), 'blue'), null);
});

test('the backdrop is a colour the game does not use', () => {
  assert.equal(backdropFor(['#101014', '#C0281C', '#F5EBD2']), 'blue');
  assert.equal(backdropFor(['#0B1E4A', '#2F6FED', '#F5F7FA']), 'green');
  assert.equal(backdropFor(['#123A12', '#3FAE3A', '#F5F7FA']), 'blue');
  assert.equal(backdropFor(['#101014', '#D03020', '#F5EBD2'], 'a boat on the ocean'), 'green');
  assert.deepEqual(Object.keys(BACKDROPS), ['blue', 'green', 'magenta']);
});
