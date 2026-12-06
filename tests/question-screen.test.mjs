/**
 * The question screens (2026-12-06, Edward: "Can you shorten the question and increase the size of the logos on
 * this page?"): every question fits on one line at a laptop width, and the answer pictures are twice their first
 * size, on every question screen with pictures.
 *
 * Run:  node tests/question-screen.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseData } from '../public/js/guide/data.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFile(path.join(root, rel), 'utf8');
const dataset = parseData(JSON.parse(await read('public/data/uefn_device_logic.json')));

test('every question is short and plain: one line at 1457x718, no slashes or brackets', () => {
  const long = [];
  for (const [key, type] of Object.entries(dataset.gameTypes)) {
    for (const q of type.questions || []) {
      const words = q.prompt.split(/\s+/).length;
      if (q.prompt.length > 48 || words > 9 || /[/()]/.test(q.prompt)) long.push(`${key} ${q.id}: "${q.prompt}"`);
    }
  }
  assert.deepEqual(long, [], long.join('\n'));
});

/* Measured 2026-12-06 in the browser: a 51-character question is still one line at 1457x718 and at 1024x768
 * (the one-line title size), so 48 leaves a margin for wide letters. */
test('every answer label is short: 26 characters at most, no slashes joining two ideas', () => {
  const long = [];
  for (const [key, type] of Object.entries(dataset.gameTypes)) {
    for (const q of type.questions || []) {
      for (const o of q.options || []) if (o.label.length > 26 || /\w\/\w/.test(o.label)) long.push(`${key} ${q.id}.${o.value}: "${o.label}"`);
    }
  }
  assert.deepEqual(long, [], long.join('\n'));
});

test('the shortened questions keep their ids and answers', () => {
  const q = (type, id) => dataset.gameTypes[type].questions.find((x) => x.id === id);
  assert.equal(q('puzzle_escape_room', 'narrative').prompt, 'Does it need story clues for the player?');
  assert.deepEqual(q('puzzle_escape_room', 'narrative').options.map((o) => o.value), ['yes', 'no']);
  assert.equal(q('sim_tycoon_tycoon', 'base_expansion').prompt, "Do upgrades expand the player's base?");
});

test('the question is one line, and the answer pictures are 120px beside the answer', async () => {
  assert.match(await read('public/js/guide/screens/question.js'), /pageTitle\(question\.prompt, \{ className: 'is-oneline' \}\)/);
  const css = await read('public/css/guide.css');
  assert.match(css, /\.g-option > \.g-choice-icon \{ --size: 120px; position: static;/);
  assert.match(css, /\.g-option:has\(> \.g-choice-icon\) \{\s*\n\s*display: grid;\s*\n\s*grid-template-columns: var\(--option-icon, 120px\) minmax\(0, 1fr\);/);
});
