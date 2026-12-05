/**
 * Tests for the icon in the corner of every choice card in the guide (public/js/guide/choice-icon.js and the
 * finished set in public/concepts/_media/choice-icons/, from choice-icons-handoff/HANDOFF.md).
 *
 * Run:  node tests/choice-icons.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { categoryIconPath, answerIconPath, gameTypeIconPath } from '../public/js/guide/choice-icon.js';
import { maskPaths } from '../public/concepts/randomiser-1-slots/reel-icon.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(root, 'public');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const data = await readJson('public/data/uefn_device_logic.json');
const manifest = await readJson('public/concepts/_media/choice-icons/icons.json');
const typeManifest = await readJson('public/concepts/_media/gametype-icons/icons.json');

const categories = data.meta.game_categories;
const screens = Object.entries(data.game_types).flatMap(([key, t]) => (t.questions || []).map((q) => ({ key, q })));
const answers = screens.flatMap(({ key, q }) => q.options.map((o) => ({ key, qId: q.id, value: o.value })));

async function onDisk(file, what) {
  for (const f of [file, ...maskPaths(file)]) {
    await stat(path.join(PUBLIC, f)).catch(() => assert.fail(`${what}: ${f} is missing`));
  }
}

test('every category card has its icon and its three masks on disk', async () => {
  assert.equal(categories.length, 10);
  for (const c of categories) await onDisk(categoryIconPath(c.id), c.id);
});

test('every game type card, drafts included, has its icon and its three masks on disk', async () => {
  const keys = Object.keys(data.game_types);
  assert.equal(keys.length, 97);
  for (const key of keys) await onDisk(gameTypeIconPath(key), key);
});

test('the game type manifest is one icon per game type, at the path the page builds', () => {
  assert.equal(typeManifest.items.length, Object.keys(data.game_types).length);
  for (const item of typeManifest.items) {
    assert.ok(data.game_types[item.key], `${item.key} is a game type in the data`);
    assert.equal(item.image, `/${gameTypeIconPath(item.key)}`);
  }
});

test('every answer on all 36 question screens has its icon and its three masks on disk', async () => {
  assert.equal(screens.length, 36);
  for (const a of answers) await onDisk(answerIconPath(a.qId, a.value), `${a.key} / ${a.qId} = ${a.value}`);
});

test('a question two game types share has the same options, so both find the same pictures', () => {
  const byId = new Map();
  for (const { q } of screens) {
    const values = q.options.map((o) => o.value).join(',');
    if (byId.has(q.id)) assert.equal(byId.get(q.id), values, `${q.id} has the same options everywhere`);
    byId.set(q.id, values);
  }
  const unique = new Set(answers.map((a) => `${a.qId}-${a.value}`));
  assert.equal(unique.size, 62);
});

test('the manifest is one icon per choice, at the path the page builds', () => {
  assert.equal(manifest.items.length, 72);
  for (const item of manifest.items) {
    const built = item.kind === 'category' ? categoryIconPath(item.categoryId) : answerIconPath(item.qId, item.value);
    assert.equal(item.image, `/${built}`, item.slug);
  }
});

test('the guide loads the kit, puts the icon on the cards, and recolours with the custom properties', async () => {
  const html = await readFile(path.join(PUBLIC, 'index.html'), 'utf8');
  assert.match(html, /href="concepts\/randomiser-1-slots\/reel-icon\.css"/);
  const css = await readFile(path.join(PUBLIC, 'css/guide.css'), 'utf8');
  for (const role of ['dark', 'main', 'light']) assert.match(css, new RegExp(`--icon-${role}:`));
  assert.doesNotMatch(css, /\.g-choice-icon[^{]*\{[^}]*filter\s*:/, 'never a CSS filter');
  const category = await readFile(path.join(PUBLIC, 'js/guide/screens/category.js'), 'utf8');
  assert.match(category, /icon: categoryIcon\(cat\.id\)/);
  const question = await readFile(path.join(PUBLIC, 'js/guide/screens/question.js'), 'utf8');
  assert.match(question, /answerIcon\(question\.id, option\.value\)/);
});
