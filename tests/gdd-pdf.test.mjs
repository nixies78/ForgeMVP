/**
 * gdd-pdf.test.mjs - the GDD PDF export (public/js/gdd-pdf.js) and the browser-safe writer under it.
 *
 * Three sample designs whose device plans and text lengths differ, each in both structures, each
 * read back by the repo's independent readers: tools/gdds/validate.mjs (structure and text) and
 * tools/gdds/audit.mjs (where every run landed). The audit is used exactly as tests/gdd.test.mjs uses
 * it: metrics handed in through `useMetrics`, default margins.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { buildGddDocument } from '../public/js/gdd-document.js';
import { emptyRecord, applyDefaults } from '../public/js/design-record.js';
import { renderGddPdf, buildGddPdf, pdfFileName, pdfText } from '../public/js/gdd-pdf.js';
import { buildPdf as buildPdfCore, storedDeflate } from '../public/js/pdf-writer.js';
import { measure } from '../tools/gdds/pdf.mjs';
import { validatePdf, pdfPlainText } from '../tools/gdds/validate.mjs';
import { auditPdf, extractRuns, useMetrics } from '../tools/gdds/audit.mjs';

useMetrics(measure);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataset = parseData(JSON.parse(readFileSync(path.join(ROOT, 'public/data/uefn_device_logic.json'), 'utf8')));
const lib = await loadLibrary((f) => JSON.parse(readFileSync(path.join(ROOT, 'public/data/library', f), 'utf8')));

const SIGNOFF = { signedBy: 'Edward Bennett', signedOn: '2026-12-01', version: 'v1' };
const SAMPLES = {
  'Dust Sheets': {
    gameTypeKey: 'party_prop_hunt', brandKey: 'original', setting: 'haunted-house', tone: 'tense-then-sudden', experienceLevel: 'beginner',
    answers: [{ qId: 'hide_time', optionValue: 'yes' }, { qId: 'seeker_weapon', optionValue: 'melee' }, { qId: 'instructions', optionValue: 'yes' }]
  },
  'Plunder Plc': { gameTypeKey: 'sim_tycoon_tycoon', brandKey: 'original', setting: 'pirates', tone: 'loud-and-stupid', experienceLevel: 'beginner', answers: [] },
  'Neon Boxes': { gameTypeKey: 'combat_box_fights', brandKey: 'original', setting: 'neon-city', experienceLevel: 'beginner', answers: [] }
};

function makeDoc(name, { signoff = SIGNOFF, authored = {} } = {}) {
  const record = Object.assign(emptyRecord(), SAMPLES[name], { name, confirmed: { shape: true, tone: true } });
  applyDefaults(record, lib);
  return buildGddDocument({ dataset, lib, record, date: '2026-12-01', signoff, authored });
}

const asBuffer = (u8) => Buffer.from(u8.buffer, u8.byteOffset, u8.length);
/* Extracted text is WinAnsi; compare against the same encoding of what the document says. */
/* Wrapped lines come back as separate runs; joined with a space they read as written. */
const has = (text, s) => text.replace(/\n/g, ' ').includes(pdfText(s).trim());

function auditProblems(bytes) {
  return auditPdf(asBuffer(bytes)).problems.map((p) => `${p.page}: ${p.kind} - ${p.detail}`);
}

for (const name of Object.keys(SAMPLES)) {
  const doc = makeDoc(name);

  test(`${name}: the full GDD is a valid PDF with a cover, every chapter and clean pages`, () => {
    const result = buildGddPdf(doc, { structure: 'full' });
    const bytes = result.bytes;
    assert.ok(bytes instanceof Uint8Array);
    assert.equal(asBuffer(bytes).subarray(0, 5).toString('latin1'), '%PDF-');
    const v = validatePdf(asBuffer(bytes));
    assert.equal(v.ok, true, v.problems.join('; '));
    assert.deepEqual(result.overflow, []);
    assert.ok(v.pageCount >= 1 + doc.sections.length + 1, `${v.pageCount} pages for ${doc.sections.length} sections`);
    assert.deepEqual(auditProblems(bytes), []);

    const text = pdfPlainText(asBuffer(bytes));
    assert.ok(has(text, doc.meta.name));
    assert.ok(has(text, doc.cover.strapline));
    for (const s of doc.sections) assert.ok(has(text, s.title), `missing section title "${s.title}"`);

    /* every chapter starts on its own page, numbered */
    const pages = v.texts;
    for (const s of doc.sections) {
      const at = pages.findIndex((runs) => runs.includes(String(s.number).padStart(2, '0')) && runs.includes(pdfText(s.title)));
      assert.ok(at > 0, `chapter ${s.number} has no opening page`);
    }

    /* the footer on every page */
    const runs = extractRuns(asBuffer(bytes));
    runs.forEach((page, i) => {
      assert.ok(page.some((r) => r.text === `${i + 1} / ${runs.length}`), `page ${i + 1} has no "${i + 1} / ${runs.length}"`);
      assert.ok(page.some((r) => r.text === pdfText(`${doc.meta.name} · Game Design Document · ${doc.meta.version}`)), `page ${i + 1} footer`);
    });
  });

  test(`${name}: the brief is exactly one clean page`, () => {
    const result = buildGddPdf(doc, { structure: 'brief' });
    const v = validatePdf(asBuffer(result.bytes));
    assert.equal(v.ok, true, v.problems.join('; '));
    assert.equal(v.pageCount, 1);
    assert.equal(result.pageCount, 1);
    assert.deepEqual(result.overflow, []);
    assert.deepEqual(auditProblems(result.bytes), []);
    const text = pdfPlainText(asBuffer(result.bytes));
    assert.ok(has(text, doc.meta.name));
    assert.ok(has(text, doc.cover.strapline));
    assert.ok(has(text, `${doc.brief.deviceCount} devices`));
    for (const p of doc.brief.pillars) assert.ok(has(text, p.title.split(' ')[0]));
  });
}

test('a draft carries the draft label on every page and blank lines to sign; a signed one names the signer', () => {
  const draft = makeDoc('Dust Sheets', { signoff: null });
  assert.equal(draft.meta.status, 'draft');
  for (const structure of ['full', 'brief']) {
    const bytes = renderGddPdf(draft, { structure });
    assert.deepEqual(auditProblems(bytes), []);
    const pages = validatePdf(asBuffer(bytes)).texts;
    pages.forEach((runs, i) => assert.ok(runs.includes(pdfText('DRAFT · NOT SIGNED OFF')), `${structure} page ${i + 1} has no draft label`));
    assert.ok(!pdfPlainText(asBuffer(bytes)).includes('Edward Bennett'));
  }
  const signed = makeDoc('Dust Sheets');
  const text = pdfPlainText(asBuffer(renderGddPdf(signed)));
  assert.ok(text.includes('Edward Bennett'));
  assert.ok(text.includes('1 December 2026'));
  assert.ok(!text.includes(pdfText('DRAFT · NOT SIGNED OFF')));
});

test('an unanswered question prints its prompt; an answered one prints the answer', () => {
  const blank = pdfPlainText(asBuffer(renderGddPdf(makeDoc('Neon Boxes'))));
  assert.ok(blank.includes('Who is it for, and why will they come back?'));
  assert.ok(blank.includes('FOR THE CREATOR TO ANSWER'));
  const answered = makeDoc('Neon Boxes', { authored: { audience: 'Players who queue for ranked box fights after school.' } });
  const text = pdfPlainText(asBuffer(renderGddPdf(answered)));
  assert.ok(text.includes('Players who queue for ranked box fights after school.'));
});

test('changed device settings are marked, and swatches are painted in their own colours', () => {
  const doc = makeDoc('Dust Sheets');
  const bytes = asBuffer(renderGddPdf(doc, { deflate: (d) => zlib.deflateSync(d) }));
  assert.ok(pdfPlainText(bytes).includes('CHANGED BY YOUR ANSWERS'));
  const streams = [];
  const s = bytes.toString('latin1');
  for (const m of s.matchAll(/stream\r?\n/g)) {
    const start = m.index + m[0].length;
    try {
      streams.push(zlib.inflateSync(Buffer.from(s.slice(start, s.indexOf('endstream', start) - 1), 'latin1')).toString('latin1'));
    } catch {
      /* not a content stream */
    }
  }
  const all = streams.join('\n');
  const swatches = doc.sections.flatMap((x) => x.blocks).find((b) => b.type === 'swatches');
  for (const it of swatches.items) {
    const n = Number.parseInt(it.hex.slice(1), 16);
    const f = (v) => String(Math.round((v / 255) * 1000) / 1000);
    assert.ok(all.includes(`${f((n >> 16) & 255)} ${f((n >> 8) & 255)} ${f(n & 255)} rg`), `no fill for ${it.hex}`);
  }
});

test('long tables and paragraphs flow across pages, repeating the table head, never overflowing', () => {
  const doc = makeDoc('Plunder Plc');
  const level = doc.sections.find((x) => x.id === 'level');
  level.blocks.push({ type: 'table', title: 'A long table', head: ['Beat', 'What happens'], rows: Array.from({ length: 70 }, (_, i) => [`Beat ${i + 1}`, `Row ${i + 1} — ${'something happens and then something else happens '.repeat((i % 4) + 1)}`]) });
  level.blocks.push({ type: 'para', title: 'A long paragraph', text: 'Word after word after word. '.repeat(900) });
  const result = buildGddPdf(doc);
  assert.deepEqual(result.overflow, []);
  assert.deepEqual(auditProblems(result.bytes), []);
  const pages = validatePdf(asBuffer(result.bytes)).texts;
  const withHead = pages.filter((runs) => runs.includes('WHAT HAPPENS'));
  assert.ok(withHead.length >= 3, `the head appears on ${withHead.length} pages`);
  assert.ok(pages.some((runs) => runs.includes('A LONG TABLE (CONTINUED)')));
  assert.ok(pdfPlainText(asBuffer(result.bytes)).includes('Beat 70'));
});

test('a brief with very long copy still fits one page', () => {
  const doc = makeDoc('Neon Boxes');
  doc.brief.hook = `${doc.brief.hook} `.repeat(4).trim();
  doc.brief.whatItIs = `${doc.brief.whatItIs} `.repeat(3).trim();
  doc.brief.firstDevices = [...doc.brief.firstDevices, 'Extra Device One', 'Extra Device Two'];
  const result = buildGddPdf(doc, { structure: 'brief' });
  assert.equal(result.pageCount, 1);
  assert.deepEqual(result.overflow, []);
  assert.deepEqual(auditProblems(result.bytes), []);
});

test('text encodes to WinAnsi bytes, never to a control character', () => {
  assert.equal(pdfText('a – b — c'), 'a \u0096 b \u0097 c');
  assert.equal(pdfText('‘one’ “two”'), '\u0091one\u0092 \u0093two\u0094');
  assert.equal(pdfText('A › B'), 'A \u009b B');
  assert.equal(pdfText('go → there'), 'go -> there');
  assert.equal(pdfText('a · b × c'), 'a · b × c');
  assert.equal(pdfText('Łódź'), '?ódz'); /* Ł has no decomposition; ź decomposes to z */
  assert.equal(pdfText('café'), 'café');
  assert.equal(pdfText('emoji 🎮 here'), 'emoji ? here');
  assert.equal(pdfText('tab\there\u0007bell'), 'tab herebell');
  assert.equal(pdfText(pdfText('a – b ‘c’ › d')), pdfText('a – b ‘c’ › d'), 'encoding is idempotent');
  const nasty = 'Dash – em — quotes ‘a’ “b” › → · × … • ł 🎮 \u0001';
  for (const ch of pdfText(nasty)) {
    const code = ch.charCodeAt(0);
    assert.ok(code <= 0xff, `U+${code.toString(16)} cannot be written`);
    assert.ok(code >= 0x20 || code === 0x0a, `control character U+${code.toString(16)}`);
    assert.ok(![0x81, 0x8d, 0x8f, 0x90, 0x9d].includes(code), `undefined WinAnsi byte ${code.toString(16)}`);
  }
  /* and the same characters survive the whole PDF */
  const doc = makeDoc('Dust Sheets');
  doc.cover.strapline = nasty;
  const bytes = asBuffer(renderGddPdf(doc, { structure: 'brief' }));
  assert.ok(has(pdfPlainText(bytes), nasty));
});

test('file names', () => {
  assert.equal(pdfFileName(makeDoc('Dust Sheets'), 'full'), 'Dust-Sheets-GDD-v1.pdf');
  assert.equal(pdfFileName(makeDoc('Dust Sheets'), 'brief'), 'Dust-Sheets-brief-v1.pdf');
  assert.equal(pdfFileName(makeDoc('Dust Sheets', { signoff: null })), 'Dust-Sheets-GDD-Draft.pdf');
  assert.equal(pdfFileName({ meta: { name: 'Café: Night / Day!', version: 'v2' } }), 'Cafe-Night-Day-GDD-v2.pdf');
  assert.equal(pdfFileName({ meta: { name: '', version: '' } }, 'brief'), 'Untitled-game-brief-Draft.pdf');
});

test('the browser writer: stored deflate inflates, and is what renderGddPdf uses by default', () => {
  const data = new Uint8Array(200000).map((_, i) => (i * 31) % 251);
  assert.deepEqual(new Uint8Array(zlib.inflateSync(storedDeflate(data))), data);
  assert.equal(zlib.inflateSync(storedDeflate(new Uint8Array(0))).length, 0);
  const plain = renderGddPdf(makeDoc('Neon Boxes'), { structure: 'brief' });
  const packed = renderGddPdf(makeDoc('Neon Boxes'), { structure: 'brief', deflate: (d) => zlib.deflateSync(d) });
  assert.ok(packed.length < plain.length);
  assert.equal(pdfPlainText(asBuffer(plain)), pdfPlainText(asBuffer(packed)));
  /* the core writer imports nothing from Node */
  const src = readFileSync(path.join(ROOT, 'public/js/pdf-writer.js'), 'utf8');
  assert.ok(!/from\s+['"]node:/.test(src) && !/\bBuffer\b/.test(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')));
  assert.ok(buildPdfCore({ pages: [{ draw: (ctx) => ctx.text(56, 56, 'x') }] }).bytes instanceof Uint8Array);
});

test('rendering is deterministic', () => {
  const a = renderGddPdf(makeDoc('Dust Sheets'));
  const b = renderGddPdf(makeDoc('Dust Sheets'));
  assert.deepEqual(a, b);
});
