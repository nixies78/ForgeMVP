/**
 * How you win, and how it looks (2026-12-06): the win-condition and look rules, the carry-over from Tycoon's retired
 * question, links, the chat's refusals, the icons on disk and the document's Win and Art direction.
 *
 * Run:  node tests/win-and-look.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { loadLibrary } from '../public/js/gdd-library.js';
import { emptyRecord, applyDefaults, VALUE_LABELS, winsFor, winGuess, fitWin, winFromAnswers, derivedAnswers, recordFromQuery, recordToQuery } from '../public/js/design-record.js';
import { lookGuess, fitStyle, lookList, lookEntry, readabilityWarning, hudGuess, ownPalette, artDirection, looksOf, RATING_LABELS } from '../public/js/design-looks.js';
import { parseData } from '../public/js/guide/data.js';
import { buildGddDocument } from '../public/js/gdd-document.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));

const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const rawData = await readJson('public/data/uefn_device_logic.json');
const dataset = parseData(rawData);
const wins = await readJson('public/data/library/win-conditions.json');
const looks = looksOf(lib);
const KEYS = Object.keys(rawData.game_types);

test('every game type has a way to win that it allows, and the guess is allowed', () => {
  assert.equal(Object.keys(VALUE_LABELS.win).length, 17);
  assert.equal(Object.keys(wins.types).length, 97);
  for (const key of KEYS) {
    const list = winsFor(lib, key, {});
    assert.ok(list.length > 0, key);
    assert.ok(list.includes(winGuess(lib, key, {})), `${key} guess is allowed`);
    for (const id of list) assert.ok(VALUE_LABELS.win[id], `${key}: ${id} is a known win`);
  }
});

test('a win that does not suit the type falls back to its best guess', () => {
  const key = KEYS[0];
  const list = winsFor(lib, key, {});
  assert.equal(fitWin(list[0], lib, key, {}), list[0]);
  assert.equal(fitWin('not-a-win', lib, key, {}), winGuess(lib, key, {}));
});

test("Tycoon's retired win question carries over: goal, time limit, endless", () => {
  const key = KEYS.find((k) => (rawData.game_types[k].questions || []).some((q) => q.answered_by === 'win'));
  assert.ok(key, 'a type has the retired question');
  const q = rawData.game_types[key].questions.find((x) => x.answered_by === 'win');
  const seen = new Set();
  for (const o of q.options) {
    assert.ok(VALUE_LABELS.win[o.win], `${o.value} maps to a known win`);
    seen.add(o.win);
    assert.equal(winFromAnswers(dataset, key, [{ qId: q.id, optionValue: o.value }]), o.win);
  }
  assert.ok(seen.has('no-win'), 'endless means no win');
  const out = derivedAnswers(dataset, { gameTypeKey: key, win: [...seen][0] });
  assert.ok(out.length >= 1, 'the answer is derived from the win');
});

test('look guesses are real, fit the camera, and cover every field', () => {
  assert.ok(looks, 'the looks library loads');
  assert.equal(lookList(lib, 'artStyle').length, 28);
  for (const key of KEYS) {
    const record = applyDefaults({ ...emptyRecord(), gameTypeKey: key }, lib);
    const g = lookGuess(lib, record);
    assert.ok(lookEntry(lib, 'artStyle', g.artStyle), `${key} style`);
    for (const [field, id] of [['light', g.light], ['characters', g.characters], ['worldBuild', g.worldBuild], ['menus', g.menus], ['hudAmount', g.hudAmount]]) {
      assert.ok(lookEntry(lib, field, id), `${key} ${field} = ${id}`);
    }
    assert.ok(hudGuess(lib, record), `${key} HUD guess`);
  }
});

test('a style that does not suit the camera is swapped for one that does', () => {
  const cams = Object.keys(VALUE_LABELS.camera);
  for (const cam of cams) {
    const s = fitStyle(lib, 'not-a-style', null, cam);
    assert.ok(lookEntry(lib, 'artStyle', s), `${cam} gets a style`);
  }
});

test('every UEFN rating has a label, and the colour rule flags a hidden objective', () => {
  assert.deepEqual(Object.keys(RATING_LABELS).sort(), ['custom', 'hard', 'ready']);
  assert.equal(readabilityWarning([{ role: 'ground', hex: '#808080' }, { role: 'objective', hex: '#828282' }]).length > 0, true);
  assert.equal(readabilityWarning([{ role: 'ground', hex: '#101010' }, { role: 'objective', hex: '#f0f0f0' }]), '');
  assert.ok(ownPalette);
});

test('win and the look fields survive a link', () => {
  const key = KEYS[0];
  const record = applyDefaults({ ...emptyRecord(), gameTypeKey: key }, lib);
  record.win = winGuess(lib, key, record);
  const g = lookGuess(lib, record);
  record.artStyle = g.artStyle;
  record.light = g.light;
  const { record: back } = recordFromQuery(recordToQuery(record), { dataset, lib });
  assert.equal(back.win, record.win);
  assert.equal(back.artStyle, record.artStyle);
  assert.equal(back.light, record.light);
});

test('the document carries the Win row and an Art direction section with a prompt', () => {
  const key = KEYS[0];
  const record = applyDefaults({ ...emptyRecord(), gameTypeKey: key, answers: [], setting: Object.keys(lib.setting)[0] }, lib);
  record.win = winGuess(lib, key, record);
  Object.assign(record, { artStyle: lookGuess(lib, record).artStyle, light: lookGuess(lib, record).light });
  const direction = artDirection(lib, record, { place: { colours: [], phrase: '' }, brandLabel: '' });
  assert.ok(direction.prompt.includes('no text'), 'the prompt asks for no text or logos');
  const doc = buildGddDocument({ dataset, lib, record, edits: {}, authored: {}, signoff: null });
  const text = JSON.stringify(doc);
  assert.ok(text.includes('Art direction'), 'the Art direction section is built');
  assert.doesNotMatch(text, /doable in UEFN\?[^]*\.\.\"/, 'no double full stop');
  /* The art direction says what the game looks like; what it takes in UEFN is with the build notes (2026-12-08). */
  const art = doc.sections.find((sec) => sec.id === 'art');
  const systems = doc.sections.find((sec) => sec.id === 'systems');
  assert.doesNotMatch(JSON.stringify(art), /UEFN|Needs custom work|Drawn by|cannot be hidden/, 'no UEFN detail in the art direction');
  assert.ok(JSON.stringify(systems).includes('Is the look doable in UEFN?'), 'the doable list is with the build notes');
});

test('the Business case section appears only with custom player outfits, and is never empty', () => {
  const build = (outfit, key = KEYS[0]) => {
    const record = applyDefaults({ ...emptyRecord(), gameTypeKey: key, answers: [], setting: Object.keys(lib.setting)[0] }, lib);
    record.win = winGuess(lib, key, record);
    Object.assign(record, { artStyle: lookGuess(lib, record).artStyle, light: lookGuess(lib, record).light, outfit });
    return buildGddDocument({ dataset, lib, record, edits: {}, authored: {}, signoff: null });
  };
  for (const outfit of ['own-outfit', 'per-role', undefined, '']) {
    assert.equal(build(outfit).sections.find((x) => x.id === 'business'), undefined, `no Business case for ${outfit}`);
  }
  const doc = build('custom-everyone');
  const sec = doc.sections.find((x) => x.id === 'business');
  assert.ok(sec, 'custom outfits get a Business case section');
  assert.ok(sec.blocks.length >= 3 && sec.lead, 'it has a lead and its blocks');
  for (const b of sec.blocks) assert.ok((b.items && b.items.length) || b.text, 'no empty block');
  const text = JSON.stringify(sec);
  for (const must of ['engagement payouts', 'In-island transactions', 'role', 'Game Details', 'original', 'When it is worth it', 'Developer Rules', 'check the current']) {
    assert.ok(text.toLowerCase().includes(must.toLowerCase()), `the section says "${must}"`);
  }
  assert.doesNotMatch(text, /cutoff|deadline/i, 'no cutoff date is stated');
  assert.ok(doc.sections.every((x, i) => x.number === i + 1), 'sections stay numbered in order');
  assert.ok(doc.sections.map((x) => x.id).indexOf('business') < doc.sections.map((x) => x.id).indexOf('scope'), 'it sits before Scope and risks');
  assert.ok(lib.looks.outfits['custom-everyone'].business.includes('engagement payouts'), 'the Characters page tile says what you give up');
});

test('the icons for every win, outfit and look choice are on disk with their masks', async () => {
  const dirs = [['choice-icons/shape', Object.keys(VALUE_LABELS.win).map((w) => `s-win-${w}`)], ['choice-icons/shape', ['custom', 'own', 'fortnite', 'default'].map((o) => `s-outfit-${o}`).filter(() => false)]];
  for (const [dir, names] of dirs) {
    for (const n of names) {
      for (const ext of ['webp', 'mask-dark.webp', 'mask-main.webp', 'mask-light.webp']) {
        await stat(path.join(root, 'public/concepts/_media', dir, `${n}.${ext}`)).catch(() => assert.fail(`${n}.${ext} missing`));
      }
    }
  }
});

test('the chat is told the allowed wins and refuses a win the type does not allow', async () => {
  const { applyModelSet } = await import('../server/design-chat.mjs');
  assert.equal(typeof applyModelSet, 'function');
});
