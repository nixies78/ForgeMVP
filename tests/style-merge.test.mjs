/**
 * Tests for the Style merge (2026-12-07): the 49 palettes with eight roles, the harmony maker, the ten UI kits, the minimap
 * follow-up and the picture model (public/js/style/, public/js/guide/screens/style.js).
 *
 * Run:  node tests/style-merge.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { emptyRecord, applyDefaults, recordToQuery, recordFromQuery } from '../public/js/design-record.js';
import { lookList, lookEntry } from '../public/js/design-looks.js';
import { ROLES8, rankPalettes, harmonyRoles, HARMONY_RULES, rolesFor, parseMade, roleWarnings, rolesToOwn, ownToRoles, parseOwn } from '../public/js/style/palette-logic.js';
import { uiKitList, sceneModel, minimapGuess } from '../public/js/style/style.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const manifest = await readJson('public/scenes/manifest.json');
const HEX = /^#[0-9A-F]{6}$/i;
const base = () => applyDefaults({ ...emptyRecord(), gameTypeKey: 'party_prop_hunt', brandKey: 'original', setting: 'haunted-house', tone: 'tense-then-sudden' }, lib);

test('there are 40+ palettes, each with the eight roles and a health colour', () => {
  const list = lookList(lib, 'palette').filter((p) => p.colors);
  assert.ok(list.length >= 40, `${list.length} palettes`);
  for (const p of list) {
    for (const r of ROLES8) assert.match(p.colors[r], HEX, `${p.id}.${r}`);
    assert.match(p.life || '#E0323C', HEX);
  }
});

test('the generic palettes are always offered, and the best pick is one of the suggested ones', () => {
  const rank = rankPalettes(lib, base());
  for (const id of ['simple', 'monochrome', 'high-contrast', 'pastel', 'dark-mode', 'colour-blind']) assert.ok(rank.generic.includes(id), id);
  assert.ok(rank.suggested.includes(rank.best), 'best pick is suggested');
  assert.ok(rank.suggested.length >= 6);
});

test('every harmony rule makes eight valid roles, in both wheels', () => {
  for (const model of ['ryb', 'rgb']) {
    for (const rule of HARMONY_RULES) {
      const roles = harmonyRoles('#D63C57', rule.id, model);
      for (const r of ROLES8) assert.match(roles[r], HEX, `${rule.id}/${model}/${r}`);
    }
  }
});

test('"Make my own" is kept in the record: eight colours and the rule, and they survive a share link', () => {
  const roles = harmonyRoles('#3A7BD5', 'triad', 'ryb');
  const r = { ...base(), palette: 'own', paletteOwn: rolesToOwn(roles), paletteMade: 'triad|#3A7BD5|ryb' };
  assert.equal(parseOwn(r.paletteOwn).length, 8);
  assert.deepEqual(parseMade(r.paletteMade) && parseMade(r.paletteMade).rule, 'triad');
  assert.equal(rolesFor(lib, r, null).main, ownToRoles(parseOwn(r.paletteOwn)).main);
  const back = recordFromQuery(recordToQuery(r), { dataset, lib }).record;
  assert.equal(back.palette, 'own');
  assert.equal(back.paletteOwn, r.paletteOwn);
  assert.equal(back.paletteMade, r.paletteMade);
});

test('the ten UI kits are offered, older menu ids stay valid, and there is a minimap follow-up', () => {
  assert.equal(uiKitList(lib).length, 10);
  for (const id of ['fortnite-own', 'themed', 'retro-pixel']) assert.ok(lookEntry(lib, 'menus', id), `older menus id ${id} still valid`);
  assert.ok(lookList(lib, 'minimap').length >= 4);
  assert.ok(lookEntry(lib, 'minimap', minimapGuess(lib, base())));
});

test('hard-to-read colours get a plain warning, good ones do not', () => {
  const rank = rankPalettes(lib, base());
  assert.equal(roleWarnings(lib.looks.palettes[rank.best].colors), '');
  assert.match(roleWarnings({ ...lib.looks.palettes[rank.best].colors, text: lib.looks.palettes[rank.best].colors.panel }), /hard to read/);
});

test('the picture model always finds a backdrop and never shows a blank', () => {
  const m = sceneModel(lib, base(), manifest);
  assert.ok(m.backdrop && /\.webp$/.test(m.backdrop));
  assert.ok(manifest.scenes.some((s) => m.backdrop.endsWith(`${s}.webp`)));
  assert.equal(Object.keys(m.roles).length, 9);
  const empty = sceneModel(lib, base(), { scenes: [], figures: [] });
  assert.equal(empty.backdrop, null, 'no pictures yet: the layers still draw over the grade');
});
