/**
 * The look pages of the design walk (2026-12-30): colours, menus, and the title and logo last. No test here calls a
 * picture service: the logo studio is a stand-in.
 *
 * Run:  node tests/look-pages.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const { loadLibrary } = await import('../public/js/gdd-library.js');
const W = await import('../public/js/guide/walk.js');
const M = await import('../public/js/look/model.js');
const L = await import('../public/js/look/lists.js');
const { LOGO } = await import('../public/js/look/logo.js');
const { FOES, FOE_DIR } = await import('../public/js/look/foes.js');
const words = await import('../server/logo-words.mjs');
const D = await import('../server/logo-draw.mjs');
const C = await import('../server/logo-cut.mjs');
/* The lettering only asks the page for its fonts and a canvas to measure on. */
if (!globalThis.document) globalThis.document = { createElement: () => ({ getContext: () => ({ measureText: (t) => ({ width: String(t).length * 60, actualBoundingBoxAscent: 70, actualBoundingBoxDescent: 5, actualBoundingBoxLeft: 0, actualBoundingBoxRight: String(t).length * 60 }) }) }), fonts: { load: async () => [], check: () => true } };
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));

test('the pages stand in this order, and only the last questions come after the title and logo', () => {
  assert.deepEqual([...W.ORDER.slice(0, 3), ...W.ORDER.slice(-4)], ['age', 'feel', 'world', 'menus', 'name', 'logo', 'idea'], 'the age and the feeling are a page each');
});

test('every range of colours has palettes, and a pick stays while the suggestion moves', () => {
  for (const range of Object.keys(L.RANGES)) {
    const all = M.palettesOf(lib, range);
    assert.ok(all.length >= 6, range);
    assert.equal(new Set(all.map((p) => p.id)).size, all.length, range);
    for (const p of all) { assert.ok(p.name && p.c.length >= 3 && p.c.every((h) => /^#[0-9a-f]{6}$/i.test(h)), `${range} ${p.id}`); assert.equal(M.eightRoles(p.c, range) && Object.values(M.eightRoles(p.c, range)).every((h) => /^#[0-9a-f]{6}$/i.test(h)), true, p.id); }
  }
  assert.equal(M.rangeOf({ pal: { range: 'single' } }, 'photoreal'), 'single');
  assert.equal(M.rangeOf({ pal: { range: 'nonsense' } }, 'photoreal'), M.usualRange('photoreal'));
});

test('the menus: a layout for any kind of game, and every skin has its set of parts', async () => {
  for (const [kind, pack] of [['', ''], ['nope', 'nope'], ['', 'racing'], ['', 'solo-shooter']]) assert.ok(L.LAYOUTS[L.layoutFor(kind, pack)], `${kind} ${pack}`);
  for (const s of Object.values(L.SKINS)) assert.ok(s.kit);
});

test('the lettered logos: nine different ones that spell the name and carry no markup from it', () => {
  const roles = { main: '#C9A800', second: '#D9431E', dark: '#14120C', light: '#F4EFD2', accent: '#D9431E', background: '#14120C', panel: '#14120C', text: '#F4EFD2', success: '#22AA55', warning: '#FFB020' };
  const nine = LOGO.nine({ name: 'Ash <b> & Co', roles, fonts: ['Bangers', 'Oswald', 'Cinzel', 'Orbitron'], emblem: 'star', skin: 'clean', turn: 0 });
  assert.equal(nine.length, 9);
  assert.equal(new Set(nine.map((x) => x.svg)).size, 9);
  for (const x of nine) assert.ok(!/<b>/i.test(x.svg), 'the name is text, never markup');
});

test('the pictures the pages show are in the project', async () => {
  for (const f of FOES) await access(new URL(`../public/${/\//.test(f.pic) ? f.pic : `${FOE_DIR}/${f.pic}${/\./.test(f.pic) ? '' : '.webp'}`}`, import.meta.url));
});

/* ------------------------------- the six drawn ones ------------------------------- */

const PLAN = { line: 'A game where you grow huge vegetables', logos: Array.from({ length: 6 }, (_, i) => ({ way: 'a', idea: `idea ${i}`, brief: 'Big Veg in round letters' })) };
const ASK = { name: 'Big Veg', about: 'grow huge vegetables', palette: ['#14120C', '#D9431E', '#F4EFD2'], age: 7 };

test('six kinds of logo, no two of which can be lettered the same way, and four of them in one ink', () => {
  assert.deepEqual(words.KINDS.map(([k]) => k), ['plain', 'symbol', 'badge', 'hand', 'thin', 'full']);
  const all = Object.values(words.POOL).flat();
  assert.equal(new Set(all).size, all.length);
  for (const [k, l] of Object.entries(words.POOL)) assert.ok(l.length >= 11, k);
  assert.ok(words.POOL.plain.filter((x) => /slice/.test(x)).length === 1 && words.POOL.hand.filter((x) => /brush/.test(x)).length === 2, 'sliced capitals and brushes are a few among many');
  assert.deepEqual(words.inkOf(ASK), [0, 2, 3, 4]);
  const o = { ...ASK, mono: false }, ways = words.KINDS.map(([k]) => words.waysFor(k, o.name)), plan = words.planPrompt(o, ways), sheet = words.sheetPrompt(o, PLAN);
  assert.match(plan, /GAME NAME \(exact\): Big Veg/);
  assert.match(sheet, /exactly "Big Veg"/);
  assert.equal(sheet.match(/One flat solid black ink/g).length, 4);
  const grey = { ...ASK, single: true };
  assert.deepEqual(words.inkOf(grey), [0, 1, 2, 3, 4], 'a game with no colour gets none');
  assert.match(words.sheetPrompt(grey, PLAN), /no colour anywhere/);
  assert.deepEqual([['BIG VEG', 'Big Veg'], ['B-I-G VEG', 'Big Veg'], ['CO-OP', 'Co-op'], ['BIG VEGG', 'Big Veg']].map(([a, b]) => words.same(a, b)), [true, false, true, false]);
});

test('"six others": a way that was shown is not offered again until all have been, and the ideas are told', () => {
  let shown = [];
  for (let i = 0; i < 4; i += 1) { const now = words.waysFor('plain', 'Big Veg', shown).map((x) => x.id); assert.equal(now.length, 3); assert.ok(!now.some((x) => shown.includes(x)), `${now} after ${shown}`); shown = [...shown, ...now]; }
  const every = words.POOL.plain.map((_, i) => `plain-${i}`);
  assert.deepEqual(words.waysFor('plain', 'Big Veg', every).map((x) => x.id), every.slice(0, 3), 'the oldest come back first');
  assert.notDeepEqual(words.waysFor('hand', 'Big Veg'), words.waysFor('hand', 'Night Desk'), 'another game, other ways');
  const o = D.cleanLogoAsk({ ...ASK, shown: ['plain-3', '<b>', 7], seen: ['A trowel stamp', ''] });
  assert.deepEqual([o.shown, o.seen], [['plain-3'], ['A trowel stamp']]);
  assert.match(words.planPrompt(o, words.KINDS.map(([k]) => words.waysFor(k, o.name, o.shown)), o.seen), /ALREADY SHOWN[^\n]*A trowel stamp/);
});

test('the flat coloured letters are the colour of the game that can be read on dark and on white', () => {
  assert.equal(words.letterColour(['#101014', '#0B1E4A', '#F5F7FA', '#D9431E'], false), '#D9431E');
  assert.equal(words.letterColour(['#000000', '#888888', '#FFFFFF', '#E8E337'], true), '#E8E337');
  assert.equal(words.letterColour(['#000000', '#888888', '#FFFFFF'], true), null);
});

test('more of an illustrated one: only the first keeps the whole picture', () => {
  assert.deepEqual(words.stepsFor('full').map(([, , s]) => s), ['full', 'full', 'flat', 'ink', 'flat', 'full']);
  const o = { ...ASK, style: 'ink', mono: true };
  assert.match(words.moreSheetPrompt(o, { colour: false, logos: PLAN.logos }), /Black, white and grey only/);
  assert.doesNotMatch(words.moreSheetPrompt(o, { colour: true, logos: PLAN.logos }), /Black, white and grey only/, 'unless they asked for a colour');
});

/* Six blocks with a hole on a see-through sheet: what the artist sends. */
const PNG = (() => { const w = 300, h = 200, px = new Uint8Array(w * h * 4); for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const X = x % 100, Y = y % 100; if (X > 14 && X < 86 && Y > 30 && Y < 70 && !(X > 40 && X < 60 && Y > 44 && Y < 56)) px[(y * w + x) * 4 + 3] = 255; } return C.writePng({ w, h, n: 4, px }); })();
const env = { GENMEDIA_API_KEY: 'test', GENMEDIA_BASE_URL: 'https://example.test/api', FORGE_LOGOS: 'on' };
function studio({ facts = PLAN, reads = () => 'BIG VEG', fail = () => false } = {}) {
  const seen = { asks: [], reads: 0 };
  return { seen, async text(model, prompt) { if (prompt === words.READ_PROMPT) return { read: reads(seen.reads++) }; return facts; }, async image(ask) { seen.asks.push(ask); if (fail(seen.asks.length)) throw new Error('no'); return PNG; }, async upload() { return 'x'; } };
}
const make = async (s, body = {}, more = {}) => { const said = []; const last = await D.createLogoDraw({ env, studio: s, ...more }).make({ step: 'first', name: 'Big Veg', palette: ['#14120C', '#D9431E', '#F4EFD2'], ...body }, 'me', (x) => said.push(x)); return { said, last }; };

test('a press is one picture; a misspelt logo is not shown and is drawn again alone', async () => {
  const s = studio({ reads: (n) => (n === 0 ? 'BIG VEGG' : 'BIG VEG') });
  const { said, last } = await make(s);
  assert.equal(last.done, true);
  assert.equal(said[0].ideas.length, 6);
  assert.equal(said.filter((x) => x.wrong).length, 1);
  assert.equal(s.seen.asks.length, 2);
  assert.equal(said.filter((x) => x.image).length, 6);
  assert.ok(said.findIndex((x) => x.wrong) > said.findLastIndex((x) => x.image && x.i !== 0), 'the five good ones come first, together');
});

test('nothing is drawn without a name, for a hateful one, when it is off, or past the limit for a day', async () => {
  const s = studio();
  assert.equal((await make(s, { name: ' ' })).last.reason, 'empty');
  assert.equal((await make(s, { step: 'finish' })).last.reason, 'empty', 'finishing needs the picture they picked');
  assert.equal((await make(s, {}, { env: { ...env, FORGE_LOGOS: 'off' } })).last.reason, 'off');
  assert.equal((await make(studio({ facts: { no: true } }))).last.reason, 'unsafe');
  assert.equal(s.seen.asks.length, 0);
  const one = D.createLogoDraw({ env: { ...env, FORGE_LOGO_FIRST: '1' }, studio: s });
  assert.equal((await one.make({ step: 'first', name: 'Big Veg', palette: ['#14120C', '#D9431E', '#F4EFD2'] }, 'a', () => {})).done, true);
  assert.equal((await one.make({ step: 'first', name: 'Big Veg', palette: ['#14120C', '#D9431E', '#F4EFD2'] }, 'a', () => {})).reason, 'visitor');
});

test('the live site never offers to draw: on only when it says so, or on a local copy', () => {
  assert.equal(D.logosOn({}, false), false);
  assert.equal(D.logosOn({ K_SERVICE: 'forge' }, true), false);
  assert.equal(D.logosOn({}, true), true);
  assert.equal(D.logosOn({ FORGE_LOGOS: 'off' }, true), false);
});

test('a total failure says so in plain words, and never where the service is', async () => {
  const { said, last } = await make(studio({ fail: () => true }));
  assert.deepEqual(last, { ok: false, reason: 'failed' });
  assert.ok(!JSON.stringify(said).includes('example.test'));
});

test('no picture has lost bytes on the way here (18 did on 30 December, and would not open)', () => {
  const dir = fileURLToPath(new URL('../public/concepts/_media/', import.meta.url));
  const short = [];
  for (const name of fs.readdirSync(dir, { recursive: true })) {
    if (!name.endsWith('.webp')) continue;
    const at = `${dir}${name}`, f = fs.openSync(at), head = Buffer.alloc(8);
    fs.readSync(f, head, 0, 8, 0);
    fs.closeSync(f);
    if (head.toString('latin1', 0, 4) !== 'RIFF' || head.readUInt32LE(4) + 8 !== fs.statSync(at).size) short.push(name);
  }
  assert.deepEqual(short, []);
});

test('no page of the walk asks for a picture of the world any more', () => {
  const dir = fileURLToPath(new URL('../public/js/guide/', import.meta.url));
  for (const name of fs.readdirSync(dir, { recursive: true })) if (name.endsWith('.js') && !/(^|[\\/])walk\.js$/.test(name)) assert.doesNotMatch(fs.readFileSync(`${dir}${name}`, 'utf8'), /walkWorldDraw/, name);
});

test('every style, kind of screen and range has a ready-made picture, and no page of the look waits for a drawn one', async () => {
  const { LAYOUTS, RANGES } = await import('../public/js/look/lists.js');
  const X = await import('../public/js/look/screens.js');
  const { listFile, listText } = await import('../tools/look-screens.mjs');
  const { KINDS } = await import('../public/js/route/kinds.js');
  const looks = JSON.parse(await readFile(new URL('../public/data/library/looks.json', import.meta.url), 'utf8'));
  const lib = { looks }, at = (src) => fileURLToPath(new URL(`../public/${src}`, import.meta.url));
  /* full is one picture of 16:9, limited three under each other, single two. */
  const panels = (src) => { const b = fs.readFileSync(at(src)), n = b.toString('latin1', 12, 16) === 'VP8X' ? [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)] : b.toString('latin1', 12, 16) === 'VP8L' ? [1 + (b.readUInt32LE(21) & 0x3fff), 1 + ((b.readUInt32LE(21) >> 14) & 0x3fff)] : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; return Math.round((n[1] * 16) / (n[0] * 9)); };
  const seen = new Set();
  for (const age of ['pegi7', 'pegi12']) for (const style of ['pixel-art', 'cinematic', null]) for (const kind of Object.keys(LAYOUTS)) for (const range of Object.keys(RANGES)) for (const what of ['play', 'title']) for (const small of [false, true]) {
    const src = X.screenPicture({ lib, design: { route: { age } }, style, kind, range, what, small });
    if (seen.has(src)) continue;
    seen.add(src);
    assert.ok(fs.existsSync(at(src)), src);
    assert.equal(panels(src), { full: 1, limited: 3, single: 2 }[range], src);
  }
  assert.equal(new Set(KINDS.map((k) => X.screenKind({ route: { v: 2, v2: { kind: k.id, pack: k.pack } } }))).size, 11, 'the gameplay answers lead to every kind of screen');
  assert.equal(X.screenKind({ route: { v: 2, v2: { kind: 'deckbuilder', pack: KINDS.find((k) => k.id === 'deckbuilder').pack } } }), 'cards');
  assert.match(X.screenPicture({ lib, design: { route: { age: 'pegi7' } }, kind: 'shooter', range: 'full', what: 'play' }), /brawl/, 'no demons for the youngest');
  assert.equal(fs.readFileSync(listFile, 'utf8').replace(/\r\n/g, '\n'), listText(), 'run node tools/look-screens.mjs');
  for (const f of ['js/guide/look-walk.js', 'js/look/model.js', 'js/guide/screens/walk-look.js']) assert.doesNotMatch(fs.readFileSync(at(f), 'utf8'), /worldPic|character-sketch/, f);
});
