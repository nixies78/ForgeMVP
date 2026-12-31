/**
 * Cutting six logos out of one sheet (2026-12-31): every letter stays with its own logo, and a logo with a letter of its neighbour never reaches the
 * page. The sheets are made up here; the first is the fault as it was seen, a wide word whose last letter landed in the stamp beside it.
 *
 * Run:  node tests/logo-cut.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../server/logo-cut.mjs';
import * as words from '../server/logo-words.mjs';
import * as D from '../server/logo-draw.mjs';

const W = 768, H = 512, BLACK = [0, 0, 0], BLUE = [90, 40, 210];
/** A sheet of blocks [x, y, w, h, colour]: a block is a letter, a dot or a stamp. */
function sheet(blocks) {
  const px = new Uint8Array(W * H * 4);
  for (const [x, y, w, h, c = BLACK] of blocks) for (let Y = y; Y < y + h; Y += 1) for (let X = x; X < x + w; X += 1) px.set([...c, 255], (Y * W + X) * 4);
  return C.writePng({ w: W, h: H, n: 4, px });
}
const word = (x, y, n, { w = 24, h = 40, gap = 6, c = BLACK } = {}) => Array.from({ length: n }, (_, i) => [x + i * (w + gap), y, w, h, c]);
const area = (l) => l.reduce((s, [, , w, h]) => s + w * h, 0);
const got = (x) => { if (!x.png) return x.why; const im = C.readRgb(x.png); let a = 0; for (let i = 3; i < im.px.length; i += 4) if (im.px[i] > 40) a += 1; return a; };
/** Six logos as lists of blocks: each comes out with exactly its own. */
const whole = (logos) => assert.deepEqual(C.cutSheet(sheet(logos.flat())).map(got), logos.map(area));
/* Spaces are 256 by 256. */
const quiet = [word(50, 110, 5), word(306, 110, 5), word(562, 110, 5), word(50, 366, 5), word(306, 366, 5), word(562, 366, 5)];
const swap = (at) => quiet.map((l, i) => at[i] || l);

test('six quiet logos come out as they are', () => whole(quiet));

test('a wide word keeps its last letter, though that letter stands in the space beside it', () => {
  /* Eight letters from 285: the last has its middle at 519, seven past the line, and the stamp begins 40 after it. */
  const wide = [...word(285, 90, 8, { w: 24, gap: 6, c: BLUE }), ...word(285, 140, 8, { w: 24, gap: 6, c: BLUE })];
  assert.ok(285 + 7 * 30 + 12 > 500);
  whole(swap({ 1: wide.map((b) => [b[0] + 8, ...b.slice(1)]), 2: [[575, 70, 150, 120]] }));
});

test('the same in one ink, where the colour cannot tell them apart', () => {
  whole(swap({ 1: word(300, 110, 8), 2: [[575, 70, 150, 120]] }));
  whole(swap({ 0: word(30, 110, 8), 1: word(300, 110, 6) }));
});

test('thin letters far apart stay one logo, also when the last one is over the line', () => {
  whole(swap({ 4: [...word(282, 340, 7, { w: 6, h: 34, gap: 30 }), ...word(300, 400, 6, { w: 6, h: 34, gap: 30 })], 5: [[575, 330, 150, 120]] }));
});

test('dots, stars and the worn bits of a stamp stay with it', () => {
  whole(swap({ 2: [[572, 70, 150, 100], [600, 182, 6, 6], [640, 182, 6, 6], [556, 100, 8, 8], [728, 120, 8, 6]] }));
});

test('a drawing that leans over the line is one logo', () => {
  whole(swap({ 5: [[480, 330, 210, 120]], 4: word(290, 366, 5) }));
});

test('two logos that touch, or a letter as near to one as to the other, are drawn again and never guessed at', () => {
  assert.deepEqual(C.cutSheet(sheet(swap({ 0: [[40, 100, 190, 60]], 1: [[230, 100, 200, 60]] }).flat())).map((x) => x.why || 'ok').slice(0, 3), ['joined', 'joined', 'ok']);
  const between = swap({ 0: [[30, 100, 200, 60]], 1: [[284, 100, 200, 60]] });
  assert.deepEqual(C.cutSheet(sheet([...between.flat(), [245, 110, 24, 40]])).map((x) => x.why || 'ok').slice(0, 3), ['joined', 'joined', 'ok']);
});

test('one logo by itself keeps every piece it has', () => {
  const one = [...word(100, 200, 9, { gap: 40 }), [120, 300, 10, 10]];
  assert.equal(got(C.cutSheet(sheet(one), 1, 1)[0]), area(one));
});

test('a reader that finds letters left over at the edge turns the logo down, and one that finds none does not', async () => {
  assert.match(words.READ_PROMPT, /"loose"/);
  for (const [loose, bad] of [[['Y', 'S'], true], [[{ letter: 'Y' }], true], [[], false], [undefined, false], [['none'], false], [['*', '•'], false]]) assert.equal(words.strayLetter({ read: 'BIG VEG', loose }), bad, JSON.stringify(loose));
  const PLAN = { line: 'A game', logos: Array.from({ length: 6 }, (_, i) => ({ way: 'a', idea: `idea ${i}`, brief: 'Big Veg' })) }, png = sheet(quiet.flat());
  for (const body of [{ step: 'first' }, { step: 'more', image: `data:image/png;base64,${png.toString('base64')}`, style: 'full' }]) {
    let reads = 0; const said = [];
    const studio = { text: async (m, prompt) => (prompt === words.READ_PROMPT ? { read: 'BIG VEG', loose: reads++ === 0 ? ['S'] : [] } : prompt.startsWith('This logo is meant') ? { scores: [] } : PLAN), image: async () => png, upload: async () => 'x' };
    const last = await D.createLogoDraw({ env: { GENMEDIA_API_KEY: 'test', GENMEDIA_BASE_URL: 'https://example.test/api', FORGE_LOGOS: 'on' }, studio }).make({ name: 'Big Veg', palette: ['#14120C', '#D9431E', '#F4EFD2'], ...body }, 'me', (x) => said.push(x));
    assert.equal(last.done, true);
    assert.deepEqual(said.filter((x) => x.wrong).map((x) => x.wrong), ['letters'], body.step);
  }
});
