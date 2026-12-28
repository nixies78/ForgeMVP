/**
 * The character sketches (2026-12-27): off unless switched on, a limit for everyone and one for each visitor, nothing drawn for an unsafe
 * request, a sheet used only when it holds the right number of separate figures, and one second try. No network.
 *
 * Run:  node tests/character-sketch.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { buildPlanPrompt, buildSketchPrompt, cleanPlan, createCharacterSketch, createSketchCount, SKETCH_COUNT, sketchesOn } from '../server/character-sketch.mjs';
import { findFigures, gridFor, readPng } from '../server/sketch-grid.mjs';

/** A white PNG with dark blocks on it: [x, y, w, h]. */
function sheet(blocks, { width = 960, height = 720 } = {}) {
  const raw = Buffer.alloc((width * 3 + 1) * height, 255);
  for (let y = 0; y < height; y += 1) raw[y * (width * 3 + 1)] = 0;
  for (const [bx, by, bw, bh] of blocks) for (let y = by; y < by + bh; y += 1) raw.fill(60, y * (width * 3 + 1) + 1 + bx * 3, y * (width * 3 + 1) + 1 + (bx + bw) * 3);
  const chunk = (type, body) => { const b = Buffer.alloc(12 + body.length); b.writeUInt32BE(body.length, 0); b.write(type, 4, 'latin1'); body.copy(b, 8); return b; };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const six = [];
for (const y of [40, 400]) for (const x of [90, 410, 730]) six.push([x, y, 140, 280]);
const good = sheet(six);
const five = sheet(six.slice(0, 5));
const dark = sheet([[0, 0, 960, 720]]);

test('a good sheet gives one box to a figure, in reading order, with the whole figure inside', () => {
  const got = findFigures(readPng(good), 6);
  assert.equal(got.ok, true, got.why);
  got.boxes.forEach((b, i) => {
    const [x, y, w, h] = six[i];
    assert.ok(b.x <= x && b.y <= y && b.x + b.w >= x + w && b.y + b.h >= y + h, `figure ${i + 1}`);
    assert.ok(b.w < w + 60);
  });
  const four = [[150, 40, 140, 280], [630, 40, 140, 280], [150, 400, 140, 280], [630, 400, 140, 280]];
  assert.equal(findFigures(readPng(sheet(four)), 4).ok, true, 'four is only a setting');
  assert.deepEqual(gridFor(4), { rows: 2, cols: 2 });
});

test('a low figure is a figure, and the tip of the next one\'s sword is painted out, not a reason to pay again', () => {
  const low = six.map((b, i) => (i === 1 ? [b[0], b[1] + b[3] - 110, b[2], 110] : b));
  assert.equal(findFigures(readPng(sheet(low)), 6).ok, true, 'a beetle on six legs');
  /* An arm from the first, level with nothing of the second but inside its box: the second is a T, wide at the foot. */
  const [a, b] = six;
  const reach = b[0] + 24 - (a[0] + a[2]);
  const t = [[...a], [a[0] + a[2] - 2, a[1] + 30, reach, 14], [b[0] + 60, b[1], b[2] - 60, b[3]], [b[0], b[1] + b[3] - 40, b[2], 40], ...six.slice(2)];
  const got = findFigures(readPng(sheet(t)), 6);
  assert.equal(got.ok, true, got.why);
  assert.ok(got.boxes[1].hide.length > 0, 'the arm is painted out of the second');
  for (const [x, y, w, h] of got.boxes[1].hide) assert.ok(x + w <= 70 + 24 && y > 0 && y + h < b[3] - 40, 'and nothing of the second is');
});

test('a sheet with one missing, two touching, one off the edge or a dark ground is not used', () => {
  assert.match(findFigures(readPng(five), 6).why, /5 separate/);
  assert.equal(findFigures(readPng(sheet([...six, [220, 150, 200, 20]])), 6).ok, false);
  assert.equal(findFigures(readPng(sheet([[0, 40, 140, 280], ...six.slice(1)])), 6).ok, false);
  assert.equal(findFigures(readPng(sheet([[0, 0, 960, 720]])), 6).ok, false);
  assert.equal(findFigures(readPng(Buffer.from('not a picture at all, only words, and quite a few of them here')), 6).ok, false);
});

test('off on the live site unless switched on; on in the local copy unless switched off', () => {
  assert.equal(sketchesOn({}), false);
  assert.equal(sketchesOn({ K_SERVICE: 'forge' }, true), false);
  assert.equal(sketchesOn({ FORGE_SKETCHES: 'on' }), true);
  assert.equal(sketchesOn({}, true), true);
  assert.equal(sketchesOn({ FORGE_SKETCHES: 'off' }, true), false);
});

const env = { GENMEDIA_API_KEY: 'test', GENMEDIA_BASE_URL: 'https://example.test/api', FORGE_SKETCHES: 'on' };
const directions = ['Tiny lamp keeper', 'Tall watchman', 'Wobbly tin can', 'Rusty old hand', 'Quick courier', 'Walking boiler'].map((name, i) => ({ name, look: `A robot with a lantern, version ${i + 1}, standing on nothing in its own colours.` }));
const OK = { verdict: 'ok', stated: ['robot', 'small', 'lantern'], must: 'a small robot carrying a lantern', directions };
/** A pretend service: the words check says `read`, and the pictures come from `sheets` in turn. */
function service(read, sheets) {
  const jobs = [];
  const seen = { text: [], pictures: [] };
  const fetchImpl = async (address, init) => {
    const json = (b) => ({ ok: true, status: 200, json: async () => b });
    if (/generate$/.test(address)) {
      const b = JSON.parse(init.body);
      const picture = /flux/.test(b.provider_id);
      (picture ? seen.pictures : seen.text).push(b);
      jobs.push(picture);
      return json({ id: String(jobs.length - 1) });
    }
    if (/jobs/.test(address)) return json({ status: 'completed', media_item_ids: [address.split('/').pop()] });
    if (/download/.test(address)) { const b = sheets[Math.min(seen.pictures.length, sheets.length) - 1]; return { ok: true, arrayBuffer: async () => b }; }
    return json(jobs[Number(address.split('/').pop())] ? { gcsuri: 'gs://x/y' } : { text: JSON.stringify(read) });
  };
  return { fetchImpl, seen };
}
const make = (s, over = {}) => createCharacterSketch({ env: { ...env, ...over }, fetchImpl: s.fetchImpl, pollMs: 1 });
const hero = { hero: 'a small robot with a lantern', age: 12 };

test('a sheet: one words check, one picture, its boxes and how many are left', async () => {
  const s = service(OK, [good]);
  const got = await make(s).make(hero, '1.2.3.4');
  assert.equal(got.ok, true);
  assert.equal(got.boxes.length, SKETCH_COUNT);
  assert.deepEqual(got.names, directions.map((d) => d.name), 'each sketch has its short label');
  assert.equal(s.seen.pictures[0].params.enable_prompt_expansion, false, 'nothing may rewrite the plan');
  assert.match(got.image, /^data:image\/png;base64,/);
  assert.deepEqual([s.seen.text.length, s.seen.pictures.length, got.left], [1, 1, 4]);
});

test('a bad sheet is tried once more, then said plainly', async () => {
  const s = service(OK, [five, good]);
  assert.equal((await make(s).make(hero)).ok, true);
  assert.equal(s.seen.pictures.length, 2);
  const bad = service(OK, [five]);
  assert.equal((await make(bad).make(hero)).reason, 'grid');
  assert.equal(bad.seen.pictures.length, 2, 'never a third');
});

test('a black picture (the service\'s own check misfiring) earns one more go than a bad sheet', async () => {
  const got = await make(service(OK, [dark, dark, good])).make(hero, 'a');
  assert.deepEqual([got.ok, got.pictures], [true, 3]);
  assert.equal((await make(service(OK, [five, five, good])).make(hero, 'a')).reason, 'grid');
});

test('unsafe, too old for the rating, or unreadable: no picture is made and none is counted', async () => {
  for (const [read, reason] of [[{ verdict: 'unsafe' }, 'unsafe'], [{ verdict: 'age' }, 'age'], [{ ...OK, realPerson: true }, 'person'], [{ hello: 1 }, 'failed'], [{ ...OK, directions: directions.slice(0, 5) }, 'failed']]) {
    const s = service(read, [good]);
    assert.equal((await make(s).make(hero)).reason, reason);
    assert.equal(s.seen.pictures.length, 0);
  }
});

test('off, empty words, and the two limits', async () => {
  const s = service(OK, [good]);
  assert.equal((await make(s, { FORGE_SKETCHES: '' }).make(hero)).reason, 'off');
  assert.equal((await make(s).make({ hero: ' ' })).reason, 'empty');
  assert.equal(s.seen.text.length, 0);
  const m = make(s, { FORGE_SKETCH_DAILY: '3', FORGE_SKETCH_VISITOR: '2' });
  const out = [];
  for (const who of ['a', 'a', 'a', 'b', 'c']) { const r = await m.make(hero, who); out.push(r.ok ? 'ok' : r.reason); }
  assert.deepEqual(out, ['ok', 'ok', 'visitor', 'ok', 'daily']);
});

test('the shared count: two servers share one limit, it starts again the next day, holds no address, and nothing is drawn when it cannot be read', async () => {
  let kept = { list: {}, generation: 0 };
  const shared = { read: async () => structuredClone(kept), write: async (list, generation) => { if (generation !== kept.generation) return false; kept = { list, generation: generation + 1 }; return true; } };
  let t = Date.parse('2026-12-27T10:00:00Z');
  const one = createSketchCount({ daily: 2, visitor: 5, shared, now: () => t });
  const two = createSketchCount({ daily: 2, visitor: 5, shared, now: () => t });
  assert.equal((await one.take('9.9.9.9')).ok, true);
  assert.equal((await two.take('9.9.9.9')).ok, true);
  assert.equal((await one.take('8.8.8.8')).stop, 'daily');
  assert.doesNotMatch(JSON.stringify(kept), /9\.9\.9\.9/);
  t += 86400000;
  assert.equal((await one.take('9.9.9.9')).left, 4);
  const s = service(OK, [good]);
  const broken = createCharacterSketch({ env, fetchImpl: s.fetchImpl, pollMs: 1, shared: { read: async () => { throw new Error('no'); } } });
  assert.equal((await broken.make(hero)).reason, 'failed');
  assert.equal(s.seen.pictures.length, 0);
});

test('the prompts: six written-out directions, what they said in all of them, white ground, original designs, the rating passed on', () => {
  const p = buildSketchPrompt(cleanPlan(OK), []);
  assert.match(p, /exactly six DIFFERENT/);
  for (const [i, where] of ['Top left', 'Top middle', 'Top right', 'Bottom left', 'Bottom middle', 'Bottom right'].entries()) assert.ok(p.includes(`${where} (${OK.must}): ${directions[i].look}`), where);
  assert.match(p, /Every one of the six plainly shows: a small robot carrying a lantern/);
  assert.match(p, /pure white/);
  assert.match(p, /Original designs/);
  assert.match(buildSketchPrompt(cleanPlan(OK, 4), [], 4), /exactly four[\s\S]*2 rows of 2[\s\S]*Bottom right/);
  const ask = { hero: 'x', desc: '', setting: null, themes: [], tone: null, age: 7 };
  const b = buildPlanPrompt(ask);
  assert.match(b, /rated 7/);
  assert.match(b, /ORIGINAL/);
  assert.match(b, /Everything NOT stated must change every time/);
  assert.doesNotMatch(b, /up against/);
  assert.match(b, /1\. small, round and cute: two heads tall[\s\S]*6\. huge and heavy: four heads tall/, 'a build for each, or one body comes out six times');
  const girl = buildPlanPrompt({ ...ask, hero: 'A young pirate girl' });
  assert.match(girl, /4\. scruffy and patched up[\s\S]*young smooth face[\s\S]*plainly female, plainly a child/, 'the worn one is not an old woman, the big one is not a man');
  assert.doesNotMatch(buildPlanPrompt({ ...ask, hero: 'An old knight' }), /plainly female/);
  assert.match(buildPlanPrompt({ ...ask, enemy: true }), /up against/);
  assert.match(buildPlanPrompt(ask, 6, true), /seen one page already/);
});
