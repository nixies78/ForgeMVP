/**
 * Tests for the example thumbnail under a spin on the randomiser page (public/js/example-thumbnail.js and the
 * kit it drives, public/js/thumb-kit/). The kit is a mockup waiting on legal; these checks are the handoff's §6
 * (example-thumbnails-handoff/HANDOFF.md) that can run without a browser.
 *
 * Run:  node tests/example-thumbnail.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { pickThumb, DISCLAIMER } from '../public/js/thumb-kit/example-thumb.js';
import { toneText } from '../public/js/thumb-kit/tone-text.js';
import { THUMBS_URL, THUMB_TIERS, seededRandom, titleForPicture, MONEY_WORDS } from '../public/js/example-thumbnail.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const manifest = await readJson(`public/${THUMBS_URL}`);
const data = await readJson('public/data/randomiser.json');
const names = (list) => list.map((x) => (typeof x === 'string' ? x : x.name));
const FLAVOURS = [...names(data.flavours), ...names(data.brands_on_flavour_reel)];
const TYPES = names(data.game_types);
const HOOKS = names(data.hooks);

test('every picture in the manifest is on disk', async () => {
  const base = path.join(root, 'public', path.dirname(THUMBS_URL));
  for (const t of manifest.thumbs) await stat(path.join(base, t.file));
});

test('every flavour, game type and hook gets a picture, with all tiers and with current only', () => {
  for (const tiers of [THUMB_TIERS, ['current']]) {
    for (const flavour of FLAVOURS) for (const type of TYPES) for (const hook of HOOKS) {
      const pick = pickThumb(manifest, { flavour, type, hook }, { tiers, rng: seededRandom('t') });
      assert.ok(pick.thumb, `${tiers.join('+')}: ${flavour} / ${type} / ${hook}`);
    }
  }
});

test('the names on the reels are the names in the manifest', () => {
  const inManifest = new Set(manifest.thumbs.map((t) => t.flavour));
  for (const f of FLAVOURS) assert.ok(inManifest.has(f), f);
});

test('the same spin keeps the same picture', () => {
  const spin = { flavour: 'Pirates', type: 'Heist', hook: 'Cosy and unhurried' };
  const a = pickThumb(manifest, spin, { rng: seededRandom('Pirates|Heist|Cosy and unhurried#0') });
  const b = pickThumb(manifest, spin, { rng: seededRandom('Pirates|Heist|Cosy and unhurried#0') });
  assert.equal(a.thumb.id, b.thumb.id);
});

test('"Show another example" never repeats a picture', () => {
  const spin = { flavour: 'Pirates', type: 'Heist', hook: 'Loud and stupid' }, seen = [];
  for (let i = 0; i < 40; i++) {
    const pick = pickThumb(manifest, spin, { exclude: seen, rng: seededRandom(`x#${i}`) });
    assert.ok(!seen.includes(pick.thumb.id));
    seen.push(pick.thumb.id);
  }
});

test('"Slow and creeping" draws a picture with no text', () => {
  const pick = pickThumb(manifest, { flavour: 'Pirates', type: 'Heist', hook: 'Slow and creeping' });
  assert.ok(pick.thumb);
  assert.equal(toneText({ flavour: 'Pirates', type: 'Heist', mood: pick.thumb.mood }, 'Slow and creeping', 'Any Name').style, 'none');
});

test('no money words go onto a picture', () => {
  assert.equal(titleForPicture('Cash and Carry-On', { flavour: 'Pirates', type: 'Tycoon' }), 'Pirates Tycoon');
  assert.equal(titleForPicture('Sugar Coated Coins', { flavour: 'Kitchen', type: 'Tycoon' }), 'Kitchen Tycoon');
  assert.equal(titleForPicture('Expedition Rex', { flavour: 'Dinosaurs', type: 'Heist' }), 'Expedition Rex');
  assert.ok(!MONEY_WORDS.test('Cashew Crew'));
});

test('the page shows the example, its disclaimer, and no download', async () => {
  const html = await readFile(path.join(root, 'public/randomise.html'), 'utf8');
  assert.match(html, /id="example-thumb"/);
  assert.match(html, /Show another example/);
  assert.doesNotMatch(html, /<a[^>]*\bdownload\b|>\s*Download/i);
  assert.doesNotMatch(html, /suggested thumbnail|recommended thumbnail/i);
  const kit = await readFile(path.join(root, 'public/js/thumb-kit/example-thumb.js'), 'utf8');
  /* The caption's wording is the owner's own now: the string that stood here was generated filler, and it was
     replaced on 6 December 2026 (the original is kept for the record in support/example-thumbnail-disclaimer.txt).
     What is checked is the whole string, taken from the module itself - DISCLAIMER is the one place the caption's
     words live, and the kit draws the caption from it - so a change to any part of the wording fails here instead
     of passing on its opening words.
     The sentence carries one link now. It is written into the constant itself as [the words](the url) and turned
     into an <a> by the kit's disclaimerHTML, so the words the link shows are the sentence's own words and there is
     no second copy of them to drift. Two checks follow: the constant exactly as the kit holds it, and the sentence
     the caption actually READS - the link's markup taken off, which is the wording the owner asked for character
     for character. The sentence that closed the old caption was cut rather than reworded, so nothing may print it
     again - from the constant or from anywhere else in the file - and the generated filler must stay gone as well. */
  assert.equal(DISCLAIMER,
    "AI-generated example, inspiration only. [Check Epic's thumbnail and Island Creator rules](https://dev.epicgames.com/documentation/fortnite/thumbnail-image-policies) before use.");
  assert.equal(DISCLAIMER.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'),
    "AI-generated example, inspiration only. Check Epic's thumbnail and Island Creator rules before use.");
  /* The one link leaves the mockup for Epic's own documentation, so it opens in a new tab and is cut off from the
     page that opened it. */
  assert.match(kit, /target="_blank" rel="noopener"/);
  assert.doesNotMatch(DISCLAIMER, /at your own risk/i);
  assert.doesNotMatch(kit, /at your own risk/i);
  assert.doesNotMatch(kit, /Example thumbnail · AI-generated/);
});
