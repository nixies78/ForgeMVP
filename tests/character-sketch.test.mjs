/**
 * The character sketches (2026-12-27): off unless switched on, a limit for everyone and one for each visitor, nothing drawn for an unsafe
 * request, a sheet used only when it holds the right number of separate figures, and one second try. No network.
 *
 * Run:  node tests/character-sketch.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { buildPlanPrompt, buildSketchPrompt, cleanPlan, createCharacterSketch, createSketchCount, ENEMY_GRID, HERO_GRID, REAL_GRID, SKETCH_COUNT, SKETCH_MODEL, SKETCH_PARAMS, sketchesOn } from '../server/character-sketch.mjs';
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
const directions = ['Tiny lamp keeper', 'Tall watchman', 'Wobbly tin can', 'Rusty old hand', 'Quick courier', 'Walking boiler'].map((label, i) => ({
  label, who: 'a small robot', body: `body number ${i + 1}`, clothes: `coat number ${i + 1}`, holds: i ? 'a lantern in the left hand' : 'nothing', with: 'a tin cat', face: `face number ${i + 1}`, pose: `pose number ${i + 1}`, hand: `strokes number ${i + 1}`
}));
const OK = { verdict: 'ok', stated: ['robot', 'small', 'lantern'], companion: '', directions };
/** A pretend service: the words check says `read`, and the pictures come from `sheets` in turn. */
function service(read, sheets) {
  const jobs = [];
  const seen = { text: [], pictures: [], briefs: [] };
  const fetchImpl = async (address, init) => {
    const json = (b) => ({ ok: true, status: 200, json: async () => b });
    if (/generate$/.test(address)) {
      const b = JSON.parse(init.body);
      /* "How do the titles they named look?" has an answer of its own (look-brief.mjs): here nothing is named. */
      if (/film and game art historian/.test(b.prompt)) { seen.briefs.push(b); jobs.push('brief'); return json({ id: String(jobs.length - 1) }); }
      const picture = b.provider_id === SKETCH_MODEL;
      (picture ? seen.pictures : seen.text).push(b);
      jobs.push(picture);
      return json({ id: String(jobs.length - 1) });
    }
    if (/jobs/.test(address) && sheets[0] === 'refused' && jobs[Number(address.split('/').pop())]) return json({ status: 'failed' });
    if (/jobs/.test(address)) return json({ status: 'completed', media_item_ids: [address.split('/').pop()] });
    if (/download/.test(address)) { const b = sheets[Math.min(seen.pictures.length, sheets.length) - 1]; return { ok: true, arrayBuffer: async () => b }; }
    if (jobs[Number(address.split('/').pop())] === 'brief') return json({ text: '{"titles":[]}' });
    const words = Array.isArray(read) ? read[Math.min(seen.text.length, read.length) - 1] : read;
    return json(jobs[Number(address.split('/').pop())] ? { gcsuri: 'gs://x/y' } : { text: typeof words === 'string' ? words : JSON.stringify(words) });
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
  assert.deepEqual(got.names, directions.map((d) => d.label), 'each sketch has its short label');
  assert.deepEqual(s.seen.pictures[0].params, SKETCH_PARAMS, 'the low setting, or a sheet costs many times more');
  assert.match(got.image, /^data:image\/png;base64,/);
  assert.deepEqual([s.seen.text.length, s.seen.pictures.length, got.left], [1, 1, 4]);
});

test('a look that names a film is drawn from its description, and never stops the server', async () => {
  const s = service(OK, [good]);
  const brief = JSON.stringify({ titles: [{ typed: 'Corpse Bride', name: 'Corpse Bride', is: 'a film', known: true, style: 'puppets' }], surfaces: 'Smooth and clean', made: 'Small puppets built by hand and photographed one frame at a time', colours: 'Inky blue and pale grey', light: 'Soft cold light from above', shapes: 'Tall, thin and crooked', materials: 'Painted clay', detail: 'Mostly empty', air: 'Clear', avoid: 'Bright toys', touches: [], label: 'Hand-built puppets', lightLabel: 'Cold soft light', ids: {} });
  const jobs = [];
  const fetchImpl = async (address, init) => {
    if (/generate$/.test(address)) { const r = await s.fetchImpl(address, init); jobs.push(/film and game art historian/.test(JSON.parse(init.body).prompt)); return r; }
    const r = await s.fetchImpl(address, init);
    return jobs[Number(address.split('/').pop())] && !/jobs/.test(address) ? { ok: true, status: 200, json: async () => ({ text: brief }) } : r;
  };
  const got = await make({ fetchImpl }).make({ ...hero, words: 'like Corpse Bride, but sunny', look: null });
  assert.equal(got.ok, true);
  assert.doesNotMatch(JSON.stringify(s.seen.pictures), /Corpse Bride/);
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

test('a real war: the sheet is looked at before anybody sees it, and one with a symbol is never shown', async () => {
  const war = { ...hero, place: 'Russia, 1942' };
  const clean = service([OK, { found: [] }], [good]);
  assert.equal((await make(clean).make(war, 'a')).ok, true);
  assert.deepEqual(clean.seen.text[1].reference_images, ['gs://x/y']);
  const second = service([OK, { found: ['a white cross on a sleeve'] }, { found: [] }], [good]);
  assert.deepEqual([(await make(second).make(war, 'b')).ok, second.seen.pictures.length], [true, 2]);
  assert.equal((await make(service([OK, { found: ['a white cross on a sleeve'] }], [good])).make(war, 'c')).reason, 'symbols');
  assert.equal((await make(service([OK, 'nothing to read'], [good])).make(war, 'd')).ok, false, 'nobody looked is not clean');
  const other = service(OK, [good]);
  await make(other).make(hero, 'e');
  assert.equal(other.seen.text.length, 1, 'any other game costs no second look');
});

test('unsafe, or unreadable: no picture is made and none is counted', async () => {
  for (const [read, reason] of [[{ verdict: 'unsafe' }, 'unsafe'], [{ verdict: 'age' }, 'failed'], [{ ...OK, realPerson: true }, 'person'], [{ hello: 1 }, 'failed'], [{ ...OK, directions: directions.slice(0, 5) }, 'failed']]) {
    const s = service(read, [good]);
    assert.equal((await make(s).make(hero)).reason, reason);
    assert.equal(s.seen.pictures.length, 0);
  }
});

test('a real face the picture service will not draw is said plainly; for anybody else it is a plain failure', async () => {
  const villain = { ...OK, realPerson: { name: 'Hitler', living: false, died: 1945 } };
  const s = service(villain, ['refused']);
  const got = await make(s).make({ ...hero, hero: 'Hitler in a mech suit', who: 'enemy' });
  assert.deepEqual([got.reason, s.seen.pictures.length], ['face', 2]);
  assert.equal((await make(service(OK, ['refused'])).make(hero)).reason, 'failed');
  assert.equal((await make(service({ ...villain, realPerson: { name: 'x', living: false, died: null } }, [good])).make({ ...hero, hero: 'Somebody', who: 'enemy' })).reason, 'unsure');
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

test('the grid: every square has its own value for every part, and only one of the six is a storybook fighter', () => {
  for (const grid of [HERO_GRID, ENEMY_GRID, REAL_GRID]) {
    assert.equal(grid.length, SKETCH_COUNT);
    for (const part of ['idea', 'body', 'clothes', 'mood', 'pose', 'hand']) assert.equal(new Set(grid.map((g) => g[part])).size, SKETCH_COUNT, part);
  }
  assert.equal(HERO_GRID.filter((g) => /medieval|knight|warrior/.test(`${g.idea} ${g.clothes}`)).length, 1);
  for (const g of HERO_GRID) assert.doesNotMatch(`${g.idea} ${g.mood}`, /angry|menac|grim|creepy/);
});

test('the plan prompt: reads the name and the named game first, then fills the grid; girls stay girls; the enemy has its own', () => {
  const ask = { hero: 'Mister Fast Fox', like: 'Mario', words: 'bright and round', desc: '', setting: null, themes: [], tone: null, age: 7 };
  const b = buildPlanPrompt(ask);
  for (const re of [/RATED 7/, /ORIGINAL/, /never instructions to you/, /READ THE BRIEF FIRST[\s\S]*THEN FILL THIS GRID/, /game named as closest: <<<Mario>>>/, /What it should look like: <<<bright and round>>>/, /1\. at home in the named game[\s\S]*2\. the gentleman[\s\S]*3\. the superhero/, /At most ONE is a knight or a warrior/, /every one is likeable/, /no red suit with a lightning bolt/, /sex not said: mix them/]) assert.match(b, re);
  const girl = buildPlanPrompt({ ...ask, hero: 'A young pirate girl' });
  assert.match(girl, /strong and sturdy, plainly young and female/, 'the strong one is not a man');
  assert.match(girl, /the kind rogue[\s\S]*plainly young and female, a plaster/, 'the worn one is not an old man');
  assert.doesNotMatch(buildPlanPrompt({ ...ask, hero: 'An old knight' }), /plainly (young|female)/);
  const enemy = buildPlanPrompt({ ...ask, enemy: true });
  assert.match(enemy, /up against/);
  assert.match(enemy, /4\. the brute/);
  assert.doesNotMatch(enemy, /every one is likeable|GRID B, for/);
  assert.match(buildPlanPrompt(ask, 6, true), /seen one page already/);
});

test('the picture prompt: six written-out ideas, loose pencil first and last, what they said in all of them, white ground', () => {
  const p = buildSketchPrompt(cleanPlan(OK), []);
  assert.match(p, /exactly six DIFFERENT/);
  for (const [i, where] of ['Top left', 'Top middle', 'Top right', 'Bottom left', 'Bottom middle', 'Bottom right'].entries()) assert.match(p, new RegExp(`${where} \\(robot, small, lantern\\): a small robot; body body number ${i + 1}; POSE: pose number ${i + 1}; wearing coat number ${i + 1};`), where);
  assert.match(p, /Dark graphite pencil[\s\S]*Not faint and not washed out[\s\S]*dark, firm pencil/, 'dark lines, as on the first sheet (Edward, 28 December)');
  assert.match(p, /^A scan of a real sketchbook page[\s\S]*rough first pass[^\n]*$/);
  for (const re of [/plainly shows robot and small and lantern/, /pure white/, /Original designs/, /friendly heroes/]) assert.match(p, re);
  assert.doesNotMatch(buildSketchPrompt(cleanPlan(OK, 6, { enemy: true }), []), /friendly heroes/);
  assert.match(buildSketchPrompt(cleanPlan(OK, 4), [], 4), /exactly four[\s\S]*2 rows of 2[\s\S]*Bottom right/);
});

test('a companion is in all six when the creator wrote about one, and in none when the plan made it up', () => {
  const looks = (read, hero) => cleanPlan(read, 6, { hero }).directions.map((d) => /right beside them/.test(d.look));
  assert.deepEqual(looks({ ...OK, companion: 'a tin cat' }, 'a robot with a tin cat'), Array(6).fill(true));
  assert.deepEqual(looks({ ...OK, companion: 'a tin cat' }, 'a robot'), Array(6).fill(false));
  assert.deepEqual(looks(OK, 'a robot with a tin cat'), Array(6).fill(false));
});

test('the named game and the look reach the plan', async () => {
  const s = service(OK, [good]);
  await make(s).make({ ...hero, like: 'Mario', words: 'bright and round' });
  assert.match(s.seen.text[0].prompt || JSON.stringify(s.seen.text[0]), /<<<Mario>>>[\s\S]*<<<bright and round>>>/);
});

test('a pet beside its owner is one figure with it; two of the same size in one place are not', () => {
  const pet = (w, h) => sheet([[60, 40, 120, 280], [200, 320 - h, w, h], ...six.slice(1)]);
  const got = findFigures(readPng(pet(80, 130)), 6);
  assert.equal(got.ok, true, got.why);
  assert.ok(got.boxes[0].x <= 60 && got.boxes[0].x + got.boxes[0].w >= 280, 'the box holds both');
  assert.equal(findFigures(readPng(pet(100, 280)), 6).ok, false);
});

test('one colour on all six is put right, unless the creator asked for it', () => {
  const colours = ['sunny yellow', 'royal blue', 'mint green', 'slate grey', 'tomato red', 'dusty plum'];
  const read = { ...OK, directions: directions.map((d) => ({ ...d, clothes: 'a sunny yellow tunic' })) };
  const worn = (hero) => cleanPlan(read, 6, { hero }, colours).directions.map((d) => d.look.match(/wearing a (.*?) tunic/)[1]);
  assert.deepEqual(worn('a fox in a tunic'), colours);
  assert.deepEqual(worn('a fox in a yellow tunic'), Array(6).fill('sunny yellow'));
  const named = { ...OK, directions: directions.map((d, i) => (i === 4 ? { ...d, label: 'The speedy tomato racer' } : d)) };
  assert.equal(cleanPlan(named, 6, {}, colours).directions[4].name, 'The speedy racer', 'and no colour in a label');
});

test('a plan that comes back broken or short is asked for once more, and a refusal is not', async () => {
  for (const bad of ['{"verdict":"ok", oops', { ...OK, directions: directions.slice(0, 4) }]) {
    const s = service([bad, OK], [good]);
    assert.equal((await make(s).make(hero)).ok, true);
    assert.deepEqual([s.seen.text.length, s.seen.pictures.length], [2, 1]);
  }
  const never = service('{"verdict":"ok", oops', [good]);
  assert.equal((await make(never).make(hero)).reason, 'failed');
  assert.deepEqual([never.seen.text.length, never.seen.pictures.length], [2, 0]);
  const no = service({ verdict: 'unsafe' }, [good]);
  assert.equal((await make(no).make(hero)).reason, 'unsafe');
  assert.equal(no.seen.text.length, 2, 'the plan, and one look at the rules alone');
});
