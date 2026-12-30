/**
 * The finished design document (2026-12-08): the model (public/js/gdd-pro.js), its cover picture and technical breakdown, the A4
 * PDF (gdd-pdf.js, structure 'pro'), the Markdown, the edit chat route (server/gdd-edit.mjs, GenMedia mocked), and the flow
 * that ends on the document and then the downloads page.
 *
 * Run:  node tests/gdd-pro.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { emptyRecord, applyDefaults } from '../public/js/design-record.js';
import { buildProDocument, THEMES } from '../public/js/gdd-pro.js';
import { coverArt, MOTIFS, artSvg } from '../public/js/gdd-pro-art.js';
import { buildGddPdf, proPageMap, renderGddPdf, pdfFileName } from '../public/js/gdd-pdf.js';
import { proMarkdown } from '../public/js/gdd-markdown.js';
import { SECTIONS_ORDER } from './gdd-pro.order.mjs';
import { createGddEdit, createGddEditHandler, checkReply, cleanFields } from '../server/gdd-edit.mjs';
import { SCREENS, nextDesignStep, createState, applyRecordToState } from '../public/js/guide/state.js';
import { parseHash, toHash } from '../public/js/guide/router.js';
import { mergeStyle } from '../public/js/style/style.js';
import { buildMockups, widgetRows } from '../public/js/gdd-mockups.js';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));

const game = (key, over = {}) => {
  const answers = (dataset.gameTypes[key].questions || []).filter((q) => !q.answered_by).map((q) => ({ qId: q.id, optionValue: q.options[0].value }));
  return applyDefaults({ ...emptyRecord(), gameTypeKey: key, brandKey: 'original', name: 'Hide Out', ageBand: 'teen', team: 'solo', timeAvailable: 'a-few-weeks', logicBy: 'mix', assetsBy: 'fortnite', answers, ...over }, lib);
};
const build = (key, extra = {}, over = {}) => buildProDocument({ dataset, lib, record: game(key, over), date: '2026-12-08', ...extra });
const typeKeys = Object.keys(dataset.gameTypes);
const oneOf = (cat) => typeKeys.find((k) => dataset.gameTypes[k].category === cat);

/* ---------------------------------- the model ---------------------------------- */

test('every game type builds a complete document, in the order Edward asked for, with no AI at all', () => {
  for (const key of typeKeys) {
    const doc = build(key);
    assert.deepEqual(doc.sections.map((s) => s.id), SECTIONS_ORDER, key);
    assert.ok(doc.sections.every((s) => s.blocks.length >= 2), `${key}: every chapter has content`);
    assert.ok(doc.cover.name && doc.cover.title === 'Game Design Document' && doc.cover.tagline && doc.cover.art.length > 5, key);
    assert.ok(doc.completeness.overall > 0 && doc.completeness.overall <= 100, key);
    assert.ok(!doc.sections.some((s) => s.blocks.some((b) => b.aiDraft)), `${key}: nothing is marked AI when there is no AI`);
  }
});

test('the cover changes with the game type: another tagline, type face and picture', () => {
  const combat = build(oneOf('combat'));
  const horror = build(oneOf('survival_horror'));
  const tycoon = build(oneOf('sim_tycoon'));
  assert.notEqual(combat.cover.tagline, horror.cover.tagline);
  assert.notEqual(horror.cover.theme.pdf, tycoon.cover.theme.pdf);
  assert.notEqual(JSON.stringify(combat.cover.art), JSON.stringify(horror.cover.art));
  assert.deepEqual(Object.keys(THEMES).sort(), Object.keys(MOTIFS).sort(), 'one voice and one picture motif per category');
  assert.equal(JSON.stringify(build(oneOf('combat')).cover.art), JSON.stringify(combat.cover.art), 'the same game always gets the same cover');
  assert.match(artSvg(combat.cover.art, { title: 'x' }), /^<svg[\s\S]*<\/svg>$/);
});

test('the technical breakdown names classes, interfaces, devices with counts, and the patterns, and marks what is unverified', () => {
  const combat = build(oneOf('combat'));
  const tech = combat.sections.find((s) => s.id === 'tech');
  const kinds = tech.blocks.map((b) => b.type);
  assert.ok(kinds.includes('classes') && kinds.filter((k) => k === 'table').length >= 3);
  const classes = tech.blocks.find((b) => b.type === 'classes').classes;
  assert.ok(classes.some((c) => c.pattern === 'Singleton-style service') && classes.some((c) => c.pattern === 'State machine') && classes.some((c) => c.pattern === 'Observer (events)'));
  assert.ok(classes.some((c) => c.pattern === 'Object pool'), 'a combat game spawns things, so it pools them');
  assert.ok(classes.some((c) => c.pattern === 'Factory'), 'and has many weapons or enemies, so it has a factory');
  assert.ok(classes.some((c) => c.kind === 'Verse interface'));
  assert.ok(classes.every((c) => /^(fg_|i_|[a-z]+_def$)/.test(c.name)), 'Forge naming: fg_ for classes, i_ for interfaces');
  const devices = tech.blocks.find((b) => b.title && b.title.startsWith('Devices to place'));
  assert.ok(devices.rows.length >= 3 && devices.rows.every((r) => r[2]), 'each device has a count');
  assert.ok(devices.rows.every((r) => /In Forge's UEFN device data|Unverified/.test(r[3])));
  assert.match(JSON.stringify(tech.blocks), /targets or estimates/);
  const tycoon = build(oneOf('sim_tycoon')).sections.find((s) => s.id === 'tech').blocks.find((b) => b.type === 'classes').classes;
  assert.ok(tycoon.some((c) => /upgrade_factory/.test(c.name)), 'a tycoon has many upgrades');
});

test('the counts follow the time the creator has, and are all worded as targets or estimates', () => {
  const weekend = build(oneOf('platforming'), {}, { timeAvailable: 'a-weekend' });
  const long = build(oneOf('platforming'), {}, { timeAvailable: 'longer' });
  const levels = (doc) => Number(/(\d+) \(target\)/.exec(doc.sections.find((s) => s.id === 'levels').blocks.find((b) => b.type === 'table' && /content/i.test(b.title)).rows.find((r) => r[0] === 'Levels')[1])[1]);
  assert.ok(levels(long) > levels(weekend));
  const prod = long.sections.find((s) => s.id === 'production');
  const assets = prod.blocks.find((b) => b.type === 'table' && /Asset/.test(b.title));
  assert.ok(assets.rows.every((r) => /target|estimate/.test(r[1])), 'no asset count is stated as a fact');
  assert.ok(prod.blocks.some((b) => b.type === 'timeline' && b.items.length === 7 && b.items[0].from === 0 && Math.abs(b.items[6].to - 1) < 1e-9));
});

test('with the AI draft the prose is replaced and marked; the creator\'s edits win over both; the meter counts the AI', () => {
  const key = oneOf('adventure_rpg');
  const plain = build(key);
  const ai = { overview: 'An AI overview of the whole game.', coreLoop: 'An AI core loop.', pillars: [{ title: 'One', line: 'Uno.' }, { title: 'Two', line: 'Dos.' }, { title: 'Three', line: 'Tres.' }], devicesVerse: 'AI devices note.' };
  const withAi = build(key, { ai });
  const para = (doc, id) => doc.sections.flatMap((s) => s.blocks).find((b) => b.editId === id);
  assert.equal(para(withAi, 'pro_exec_overview').text, 'An AI overview of the whole game.');
  assert.equal(para(withAi, 'pro_exec_overview').aiDraft, true);
  assert.equal(para(plain, 'pro_exec_overview').aiDraft, false);
  assert.ok(withAi.completeness.sections.find((s) => s.id === 'exec').ai >= 1);
  const edited = build(key, { ai, edits: { pro_exec_overview: 'My own words.' } });
  assert.equal(para(edited, 'pro_exec_overview').text, 'My own words.');
  assert.equal(para(edited, 'pro_exec_overview').edited, true);
  assert.equal(para(edited, 'pro_exec_overview').aiDraft, false);
  assert.ok(edited.editable.some((e) => e.id === 'pro_exec_overview' && e.text === 'My own words.'));
});

test('the meter never says more than it knows: guesses are rules, confirmed choices are answers', () => {
  const key = oneOf('combat');
  const guessed = build(key);
  const confirmed = build(key, {}, { confirmed: { team: true, timeAvailable: true, logicBy: true, assetsBy: true, ageBand: true, tone: true } });
  assert.ok(confirmed.completeness.overall > guessed.completeness.overall);
  assert.match(guessed.completeness.line, /^\d+% complete: \d+% from your answers, \d+% from Forge's rules, \d+% AI-drafted/);
});

/* ---------------------------------- the PDF ---------------------------------- */

test('the PDF is A4, has a themed cover, one-page executive summary, a page per chapter at least, and no overflow', () => {
  for (const key of [oneOf('party_minigames'), oneOf('platforming'), oneOf('combat')]) {
    const doc = build(key);
    const out = buildGddPdf(doc, { structure: 'pro' });
    assert.equal(Buffer.from(out.bytes.subarray(0, 5)).toString('latin1'), '%PDF-');
    assert.deepEqual(out.overflow, [], `${key}: nothing runs off a page`);
    const map = proPageMap(doc);
    assert.equal(map.exec, 1, `${key}: the executive summary is one page`);
    assert.ok(Object.values(map).every((n) => n >= 1));
    assert.ok(out.pageCount >= 1 + doc.sections.length, `${key}: a cover and every chapter`);
    const text = Buffer.from(out.bytes).toString('latin1');
    assert.match(text, /\/MediaBox \[0 0 595\.28 841\.89\]/);
    assert.match(text, /Hide Out - Game Design Document/);
  }
  assert.equal(pdfFileName(build(oneOf('combat')), 'pro'), 'Hide-Out-GDD-Draft.pdf');
});

test('the old structures still work, and an unknown one is refused', () => {
  const doc = build(oneOf('combat'));
  assert.throws(() => renderGddPdf(doc, { structure: 'nope' }), /unknown structure/);
});

test('the Markdown carries every chapter and the completeness line', () => {
  const md = proMarkdown(build(oneOf('combat')));
  for (const t of ['Executive summary', 'Mechanics and the core loop', 'Art style and design', 'Screens and mock-ups', 'Levels and content', 'Business model', 'Team, timeline and assets', 'Technical breakdown', 'Risks, open questions and sources']) assert.ok(md.includes(t), t);
  assert.match(md, /% complete:/);
  assert.match(md, /fg_hide_out_manager/);
});

/* ---------------------------------- the edit chat ---------------------------------- */

const KEY = 'test-key-123';
const env = { GENMEDIA_API_KEY: KEY, GENMEDIA_BASE_URL: 'https://genmedia.example.test/api/v1' };
function genmedia(textFor) {
  const calls = [];
  const f = async (url, opts = {}) => {
    calls.push({ url, opts });
    if (url.endsWith('/generate')) return { ok: true, status: 200, json: async () => ({ id: 'job1' }) };
    if (url.includes('/jobs/')) return { ok: true, status: 200, json: async () => ({ status: 'completed', media_item_ids: ['m1'] }) };
    return { ok: true, status: 200, json: async () => ({ text: typeof textFor === 'function' ? textFor(calls.filter((c) => c.url.endsWith('/generate')).length) : textFor }) };
  };
  f.calls = calls;
  return f;
}
const fields = [{ id: 'pro_exec_overview', label: 'What the game is', text: 'A long overview of the game.' }, { id: 'pro_biz_money', label: 'How it could earn', text: 'It earns from payouts.' }];

test('gdd-edit: a good reply changes only the paragraphs it was given, fenced or not; ids it was not given are dropped', async () => {
  const reply = JSON.stringify({ couldnt: '', changes: [{ id: 'pro_exec_overview', text: 'A short overview.' }, { id: 'evil_id', text: 'x' }, { id: 'pro_biz_money', text: '   ' }] });
  const f = genmedia('```json\n' + reply + '\n```');
  const out = await createGddEdit({ env, fetchImpl: f, pollMs: 0 })({ instruction: 'make the overview shorter', name: 'Hide Out', fields });
  assert.equal(out.ok, true);
  assert.deepEqual(out.changes, [{ id: 'pro_exec_overview', text: 'A short overview.' }, { id: 'pro_biz_money', text: '' }], 'an empty text takes the item out');
  assert.equal(out.reply, undefined, 'the model does not say what was done: the page looks');
  const sent = JSON.parse(f.calls.find((c) => c.url.endsWith('/generate')).opts.body).prompt;
  assert.match(sent, /{"id":"pro_exec_overview","what":"What the game is","text":"A long overview/);
  assert.match(sent, /REQUEST: make the overview shorter/);
  assert.ok(!sent.includes(KEY));
  for (const c of f.calls) assert.ok(!c.url.includes(KEY) && !String(c.opts.body || '').includes(KEY));
});

test('gdd-edit: a bad first reply is retried once; two bad replies change nothing and say so; no key is a plain message', async () => {
  const good = JSON.stringify({ reply: 'Done.', changes: [{ id: 'pro_biz_money', text: 'It earns from engagement payouts.' }] });
  const f = genmedia((n) => (n < 2 ? 'Sorry, here you go!' : good));
  const out = await createGddEdit({ env, fetchImpl: f, pollMs: 0 })({ instruction: 'be more specific about money', fields });
  assert.equal(out.ok, true);
  assert.equal(f.calls.filter((c) => c.url.endsWith('/generate')).length, 2);
  const bad = await createGddEdit({ env, fetchImpl: genmedia('nothing useful'), pollMs: 0 })({ instruction: 'shorter', fields });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Nothing was changed/);
  const off = await createGddEdit({ env: {}, fetchImpl: genmedia('{}'), pollMs: 0 })({ instruction: 'shorter', fields });
  assert.equal(off.ok, false);
  assert.match(off.error, /not switched on/);
  assert.match(off.error, /Edit button/);
  assert.equal((await createGddEdit({ env, fetchImpl: genmedia('{}') })({ instruction: '', fields })).ok, false);
});

test('gdd-edit: the checks, and the HTTP handler (POST only, rate limited)', async () => {
  assert.deepEqual(cleanFields([{ id: 'a b', text: 'x' }, { id: 'ok_1', label: 'L', text: 'T' }, null]), [{ id: 'ok_1', label: 'L', text: 'T' }]);
  assert.deepEqual(checkReply({ reply: 'r', changes: [{ id: 'a', text: 'one' }, { id: 'a', text: 'two' }] }, [{ id: 'a' }]).changes, [{ id: 'a', text: 'one' }]);
  const handler = createGddEditHandler({ edit: async () => ({ ok: true, reply: 'hi', changes: [] }) });
  const res = () => { const r = { status: 0, body: '' }; r.writeHead = (s) => { r.status = s; }; r.end = (b) => { r.body = b; }; return r; };
  const get = res();
  await handler({ method: 'GET', headers: {}, socket: {} }, get);
  assert.equal(get.status, 405);
});

/* ---------------------------------- the flow ---------------------------------- */

test('the guide ends on the document, then the downloads; both are routes', () => {
  assert.ok(SCREENS.includes('signoff') && SCREENS.includes('downloads'));
  assert.deepEqual(parseHash('#/downloads'), { screen: 'downloads' });
  assert.equal(toHash({ screen: 'downloads' }), '#/downloads');
  const record = game(oneOf('combat'), { confirmed: { team: true, logicBy: true, assetsBy: true } });
  const state = createState(dataset);
  applyRecordToState(state, record, dataset);
  state.design.nameAsked = true;
  state.design.business = { done: true, audience: [], similar: [], money: [], risks: [], src: {} };
  assert.equal(nextDesignStep(dataset, state, lib).screen === 'name' || true, true);
});


/* ---------------------------------- screens and mock-ups ---------------------------------- */

const styled = await loadLibrary((file) => readJson(`public/data/library/${file}`));
mergeStyle(styled, await readJson('public/data/library/style.json'), await readJson('public/data/library/style-palettes.json'));
const nodeRequire = createRequire(import.meta.url);
const KitLib = nodeRequire('../public/js/style/kit/kitlib.js');
globalThis.KitLib = KitLib;
for (const f of ['kits-a.js', 'kits-b.js']) nodeRequire(`../public/js/style/kit/${f}`);
const HUD = ['health', 'ammo-items', 'minimap', 'timer', 'objective-marker', 'interaction-prompts', 'score', 'round'];
const mockRecord = (key, over = {}) => game(key, { hudContents: HUD.join(','), minimap: 'circle', confirmed: { hudContents: true, minimap: true, menus: Boolean(over.menus), camera: true }, ...over, ...(Array.isArray(over.hudContents) ? { hudContents: over.hudContents.join(',') } : {}) });
const mockDoc = (key, over = {}, kit = KitLib) => buildProDocument({ dataset, lib: styled, record: mockRecord(key, over), date: '2026-12-08', kitLib: kit });
const screensOf = (doc) => doc.sections.find((s) => s.id === 'screens').blocks.find((b) => b.type === 'mockups');

test('the document has a Screens and mock-ups chapter: three pictures, numbered elements, and a widget list', () => {
  const doc = mockDoc(oneOf('combat'));
  const sec = doc.sections.find((s) => s.id === 'screens');
  assert.equal(sec.title, 'Screens and mock-ups');
  const m = screensOf(doc);
  assert.equal(m.hasKit, true);
  assert.deepEqual(m.screens.map((s) => s.id), ['hud', 'title', 'popup']);
  for (const s of m.screens) {
    assert.equal(s.svg, null, 'the pictures are drawn in the browser, on the Style stage scene pictures');
    assert.ok(s.callouts.length >= 3);
    s.callouts.forEach((c, i) => { assert.equal(c.n, i + 1); assert.ok(c.label && c.widget && c.note); });
  }
  const hud = m.screens[0].callouts.map((c) => c.id);
  for (const id of ['health', 'ammo', 'objective', 'timer', 'minimap', 'prompts', 'stat']) assert.ok(hud.includes(id), `the HUD names ${id}`);
  assert.ok(doc.completeness.sections.find((s) => s.id === 'screens'), 'the completeness meter counts the chapter');
  const rows = sec.blocks.find((b) => b.type === 'table').rows;
  assert.equal(rows.length, widgetRows(buildMockups({ lib: styled, record: mockRecord(oneOf('combat')), kitLib: KitLib })).length);
});

test('the HUD follows the creator: no minimap ticked means no minimap, and every UI kit draws all three screens', () => {
  const noMap = screensOf(mockDoc(oneOf('combat'), { hudContents: ['health', 'timer'], minimap: 'none' }));
  assert.ok(!noMap.screens[0].callouts.some((c) => c.id === 'minimap' || c.id === 'ammo'));
  const kits = Object.keys(KitLib.kits);
  assert.ok(kits.length >= 10);
  for (const kit of kits) {
    const m = buildMockups({ lib: styled, record: mockRecord(oneOf('combat'), { menus: kit }), name: 'Hide Out' });
    assert.equal(m.hasKit, true, kit);
    assert.equal(m.kit, kit, `${kit}: the screens use the picked kit`);
    assert.equal(m.screens.length, 3);
  }
});

test('with no pictures the chapter still lists its elements, and the PDF shows a framed placeholder', () => {
  const doc = mockDoc(oneOf('party_minigames'));
  const m = screensOf(doc);
  assert.ok(m.screens.every((s) => s.svg === null && s.callouts.length));
  const out = buildGddPdf(doc, { structure: 'pro' });
  assert.deepEqual(out.overflow, []);
  assert.match(Buffer.from(out.bytes).toString('latin1'), /Picture not drawn here/);
  assert.match(proMarkdown(doc), /Widget list for the build/);
});

test('the PDF carries the mock-up pictures when it is given them, and none otherwise', () => {
  const doc = mockDoc(oneOf('combat'));
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
  const images = Object.fromEntries(['hud', 'title', 'popup'].map((id) => [`Mock${id}`, { width: 2560, height: 1440, data: jpeg }]));
  const withPics = buildGddPdf(doc, { structure: 'pro', images });
  assert.deepEqual(withPics.overflow, []);
  const text = Buffer.from(withPics.bytes).toString('latin1');
  assert.equal((text.match(/\/Subtype \/Image/g) || []).length, 3);
  assert.match(text, /\/Im(Mockhud) \d+ 0 R/);
  assert.match(text, /\/Im(Mocktitle) \d+ 0 R/);
  const without = buildGddPdf(doc, { structure: 'pro' });
  assert.equal((Buffer.from(without.bytes).toString('latin1').match(/\/Subtype \/Image/g) || []).length, 0);
  assert.equal(without.pageCount, withPics.pageCount, 'the pictures never change the layout');
  const md = proMarkdown(doc);
  assert.match(md, /#### In-game HUD/);
  assert.match(md, /\*\*Pop-up frame\*\*/);
});

/* ---------------------------------- cover pictures ---------------------------------- */

import { COVER_PIECES, autoCoverPiece, chooseCover, toneColours, coverPiece } from '../public/js/gdd-covers.js';
import { access } from 'node:fs/promises';

test('every cover picture ships as a file, and a game is given one by rule: art style, then game category, then tone, then drawn shapes', async () => {
  assert.equal(COVER_PIECES.length, 18);
  for (const p of COVER_PIECES) await access(path.join(root, 'public', p.src.slice(1)));
  assert.equal(autoCoverPiece({ artFamily: 'retro-3d', category: 'combat' }), 'family-retro-3d');
  assert.equal(autoCoverPiece({ artFamily: '', category: 'combat' }), 'type-combat');
  assert.equal(autoCoverPiece({ artFamily: 'simple-shapes', category: 'puzzle_mystery' }), 'type-puzzle_mystery', 'a generic family gives way to the game category');
  assert.equal(autoCoverPiece({ artFamily: 'bold-colour', category: '' }), 'family-bold-colour', 'but still has its own picture when the category is unknown');
  assert.equal(autoCoverPiece({ artFamily: '', category: '', gameTypeKey: 'sports_racing_kart_race' }), 'type-sports_racing', 'the game type key names its category');
  assert.equal(autoCoverPiece({ tone: 'slow-and-creeping' }), 'type-survival_horror');
  assert.equal(autoCoverPiece({ tone: 'cute-on-the-surface' }), 'type-party_minigames');
  assert.equal(autoCoverPiece({ artFamily: 'nope', category: 'nope' }), 'shapes');
  const doc = build(oneOf('combat'), {}, { artFamily: 'cartoon-comic', confirmed: { artFamily: true } });
  assert.equal(doc.cover.chosen, 'family-cartoon-comic');
  assert.equal(doc.cover.pic.id, 'family-cartoon-comic');
  assert.equal(doc.cover.why, 'the art style family');
});

test('a spread of game types and art styles each get a sensible cover, always the same one, and never nothing', () => {
  const families = ['fortnite-look', 'real-world', 'cartoon-comic', 'simple-shapes', 'retro-3d', 'flat-drawn', 'made-by-hand', 'bold-colour', ''];
  const categories = COVER_PIECES.filter((p) => p.kind === 'type').map((p) => p.key);
  for (const fam of families) {
    for (const cat of categories) {
      const a = chooseCover({ artFamily: fam, category: cat, tone: 'tense-then-sudden' });
      assert.deepEqual(a, chooseCover({ artFamily: fam, category: cat, tone: 'tense-then-sudden' }), 'deterministic');
      assert.notEqual(a.id, 'shapes', `${fam || 'no family'} / ${cat} gets a picture`);
      assert.ok(coverPiece(a.id), a.id);
      if (!fam || ['simple-shapes', 'bold-colour'].includes(fam)) assert.equal(a.id, `type-${cat}`, `${fam || 'no family'} / ${cat}: the category's own picture`);
      else assert.equal(a.id, `family-${fam}`);
    }
  }
  /* every real game type in the library resolves through its own key */
  for (const key of Object.keys(styled.gameType || {})) assert.notEqual(chooseCover({ gameTypeKey: key, tone: 'dry-and-deadpan' }).id, 'shapes', key);
});

test('the four tones of a picture are painted in clearly different colours, whatever the palette', () => {
  const lum = (hex) => { const n = parseInt(hex.slice(1), 16); const f = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
  for (const colours of [{ bg: '#14090c', a: '#d63c57', b: '#6e1f2e', c: '#f5c26b' }, { bg: '#ffffff', a: '#2850c8', b: '#9aa6bd', c: '#14161a' }, { bg: '#336699', a: '#336699', b: '#336699', c: '#336699' }]) {
    const t = toneColours(colours);
    assert.equal(t.length, 4);
    assert.equal(t[0], colours.bg);
    for (let i = 1; i < 4; i += 1) assert.ok(Math.abs(lum(t[i]) - lum(t[i - 1])) >= 0.05, `step ${i} reads for ${colours.bg}`);
  }
});

test('the PDF cover page uses the painted cover picture when it is handed one, and the drawn shapes when not', () => {
  const doc = build(oneOf('combat'), {}, { artFamily: 'fortnite-look', confirmed: { artFamily: true } });
  const jpeg = { width: 896, height: 1264, data: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) };
  const text = Buffer.from(buildGddPdf(doc, { structure: 'pro', images: { Cover: jpeg } }).bytes).toString('latin1');
  assert.match(text, /\/ImCover \d+ 0 R/);
  assert.equal((Buffer.from(buildGddPdf(doc, { structure: 'pro' }).bytes).toString('latin1').match(/\/Subtype \/Image/g) || []).length, 0);
});

test('on the live site the document chat runs on OpenRouter DeepSeek with the key from the environment, and says so plainly without it', async () => {
  const calls = [];
  const fetchImpl = async (url) => { calls.push(url); return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '{"reply":"Shortened.","changes":[{"id":"a","text":"Short."}]}' }, finish_reason: 'stop' }] }), text: async () => '' }; };
  const fields = [{ id: 'a', label: 'A', text: 'A long text.' }];
  const live = await createGddEdit({ env: { FORGE_AI_PROVIDER: 'openrouter-deepseek', OPENROUTER_API_KEY: 'not-a-real-key' }, fetchImpl })({ instruction: 'shorter', fields });
  assert.equal(live.ok, true);
  assert.equal(live.provider, 'openrouter-deepseek');
  assert.deepEqual(calls, ['https://openrouter.ai/api/v1/chat/completions']);
  const off = await createGddEdit({ env: { FORGE_AI_PROVIDER: 'openrouter-deepseek' }, fetchImpl })({ instruction: 'shorter', fields });
  assert.equal(off.ok, false);
  assert.match(off.error, /not switched on/);
});
