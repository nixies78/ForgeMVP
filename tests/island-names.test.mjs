/**
 * Tests for the island names (public/js/island-names.js and the files tools/island-names.mjs writes to
 * public/data/island-names/).
 *
 * Run:  node tests/island-names.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { reelNamesFor, islandFor } from '../public/js/island-names.js';
import { emptyRecord, recordToQuery, recordFromQuery } from '../public/js/design-record.js';
import { recordFromSpin } from '../public/js/randomise-page.js';
import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { slugify } from '../public/concepts/randomiser-1-slots/randomiser.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'public', 'data', 'island-names');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const reels = await readJson('public/data/randomiser.json');
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const fetchNames = (file) => readJson(`public/data/island-names/${file}`);

test('there is a names file for every flavour and brand, covering every game type and hook', async () => {
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json'));
  const flavours = [...reels.flavours.map((f) => f.name), ...reels.brands_on_flavour_reel];
  assert.equal(files.length, flavours.length);
  for (const flavour of flavours) {
    const data = await fetchNames(`${slugify(flavour)}.json`);
    assert.equal(data.flavour, flavour);
    assert.equal(Object.keys(data.entries).length, reels.game_types.length * reels.hooks.length, flavour);
    for (const [key, island] of Object.entries(data.entries)) {
      if (island.name) assert.ok(island.name.length <= 40, `${flavour}|${key} name is within Fortnite's 40 characters`);
      assert.ok(island.lines.length >= 1 && island.lines.length <= 3 && island.lines.every((l) => l.length <= 150), `${flavour}|${key} description fits 3 x 150`);
    }
  }
});

test('a design maps to the randomiser names it was written for', () => {
  const record = { ...emptyRecord(), gameTypeKey: 'party_prop_hunt', brandKey: 'original', setting: 'haunted-house', tone: 'tense-then-sudden' };
  assert.deepEqual(reelNamesFor(record, reels), { flavour: 'Haunted house', type: 'Prop Hunt', hook: 'Tense, then sudden' });
  assert.equal(reelNamesFor({ ...record, reelType: 'Hide and Seek' }, reels).type, 'Hide and Seek', 'a spin keeps its own reel type');
  assert.equal(reelNamesFor({ ...record, reelType: 'Tycoon' }, reels).type, 'Prop Hunt', 'a reel type that is not this game type is ignored');
  assert.equal(reelNamesFor({ ...record, brandKey: 'kpop_demon_hunters', setting: null }, reels).flavour, 'K-Pop Demon Hunters', 'a brand is named by the reel');
  assert.equal(reelNamesFor({ ...record, tone: null }, reels), null, 'no name before the design is complete enough');
});

test('the name is exactly the hand-off text for that combination', async () => {
  const record = { ...emptyRecord(), gameTypeKey: 'party_prop_hunt', brandKey: 'original', setting: 'haunted-house', tone: 'tense-then-sudden' };
  const island = await islandFor(record, reels, fetchNames);
  assert.equal(island.name, 'Jump Out of Your Chair');
  assert.equal(island.backup, 'Pin Drop Parlor');
  assert.equal(island.key, 'Haunted house|Prop Hunt|Tense, then sudden');
});

test('every island has a name: the hand-off blanks are filled from the additions, marked as added', async () => {
  const additions = (await readJson('tools/island-names-additions.json')).islands;
  const record = { ...emptyRecord(), gameTypeKey: 'puzzle_escape_room', brandKey: 'walking_dead', tone: 'grand-and-serious' };
  const island = await islandFor(record, reels, fetchNames);
  assert.equal(island.name, additions.find((a) => a.key === 'The Walking Dead|Escape Room|Grand and serious').name);
  assert.equal(island.added, true);
  for (const flavour of [...reels.flavours.map((f) => f.name), ...reels.brands_on_flavour_reel]) {
    const data = await fetchNames(`${slugify(flavour)}.json`);
    assert.deepEqual(Object.entries(data.entries).filter(([, e]) => !e.name).map(([k]) => k), [], `${flavour} has no unnamed islands`);
  }
});

test('an island with no name at all gets no suggestion, so the creator names it', async () => {
  const blank = async () => ({ entries: { 'Prop Hunt|Tense, then sudden': { name: null, backup: null, lines: ['x'] } } });
  const record = { ...emptyRecord(), gameTypeKey: 'party_prop_hunt', brandKey: 'original', setting: 'arctic', tone: 'tense-then-sudden' };
  assert.equal(await islandFor(record, reels, blank), null);
});

test('a spin carries its reel type through the hand-over link', () => {
  const type = { name: 'Hide and Seek', key: 'party_prop_hunt' };
  const record = recordFromSpin({ flavour: { kind: 'flavour', slug: 'jungle', name: 'Jungle' }, type, hook: { slug: 'cosy-and-unhurried' } }, lib);
  assert.equal(record.reelType, 'Hide and Seek');
  assert.equal(recordFromQuery(`?${recordToQuery(record)}`, { dataset, lib }).record.reelType, 'Hide and Seek');
});

test('every offered guided combination has a name to suggest', async () => {
  let missing = 0;
  let n = 0;
  for (const gameTypeKey of Object.keys(lib.gameType)) {
    /* The island names come from the randomiser's hand-off, so they cover its settings. The guide's drafted settings
     * (the "Where is it set?" list) have none yet: the guide suggests no name and the creator names the game. */
    for (const setting of Object.keys(lib.setting).filter((id) => lib.setting[id].source !== 'drafted')) {
      /* Island names are per randomiser hook, so per reviewed tone; the drafted tones (2026-12-06) are the guide's own. */
      for (const tone of Object.keys(lib.tone).filter((id) => lib.tone[id].source !== 'drafted')) {
        n++;
        if (!(await islandFor({ ...emptyRecord(), gameTypeKey, brandKey: 'original', setting, tone }, reels, fetchNames))) missing++;
      }
    }
  }
  assert.equal(missing, 0, `${missing} of ${n} offered combinations have no name`);
});
