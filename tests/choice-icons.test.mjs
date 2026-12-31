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

import { categoryIconPath, answerIconPath, gameTypeIconPath, experienceIconPath, shapeIconPath } from '../public/js/guide/choice-icon.js';
import { SHAPE_FIELDS, VALUE_LABELS } from '../public/js/design-record.js';
import { EXPERIENCE_LEVELS } from '../public/js/guide/content.js';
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
  assert.equal(unique.size, 73, "63 original answers plus the 10 the route added");
});

test('the manifest is one icon per choice, at the path the page builds', () => {
  assert.equal(manifest.items.length, 73);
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
  assert.match(category, /categoryIcon\(cat\.id, 'g-cat-icon'\)/);
  const question = await readFile(path.join(PUBLIC, 'js/guide/screens/question.js'), 'utf8');
  assert.match(question, /answerIcon\(question\.id, option\.value\)/);
});

test('every experience level has its picture and its three masks on disk', async () => {
  assert.equal(EXPERIENCE_LEVELS.length, 4);
  for (const level of EXPERIENCE_LEVELS) await onDisk(experienceIconPath(level.id), level.id);
});

test('the experience screen is a row of picture tiles that moves on when one is picked', async () => {
  const screen = await readFile(path.join(PUBLIC, 'js/guide/screens/experience.js'), 'utf8');
  assert.match(screen, /experienceIcon\(level\.id\)/, 'each tile shows its picture');
  assert.doesNotMatch(screen, /choice\(\{/, 'no large text cards any more');
  assert.match(screen, /actions\.chooseExperience\(level\.id\)/, 'picking a tile moves on');
  assert.match(screen, /if \(leaving\) return;/, 'a double-click picks once');
  assert.match(screen, /actions\.back\(\)/, 'Back stays');
  const css = await readFile(path.join(PUBLIC, 'css/guide.css'), 'utf8');
  assert.match(css, /\.g-xp-row \{[^}]*repeat\(4,/, 'one row of four');
  assert.match(css, /max-width: 560px\)[^@]*\.g-xp-row \{ grid-template-columns: repeat\(2,/, 'two by two on a narrow screen');
});

/* "How it plays" is one row of four picture cards (screens/shape.js), so every option of the four has a picture. */
test('every "How it plays" option has its picture and its three masks on disk', async () => {
  let count = 0;
  for (const field of [...SHAPE_FIELDS, 'camera', 'controls', 'win']) {
    for (const value of Object.keys(VALUE_LABELS[field])) {
      await onDisk(shapeIconPath(field, value), `${field} = ${value}`);
      count += 1;
    }
  }
  assert.equal(count, 34 + 17, '5 + 5 + 6 + 5, camera 7, controls 6 and 17 ways to win (2026-12-06)');
});

test('"How it plays" is one row of seven cards (four, then camera, controls and how you win, 2026-12-06), each opening a list of the options with their pictures', async () => {
  const shape = await readFile(path.join(PUBLIC, 'js/guide/screens/shape.js'), 'utf8');
  assert.match(shape, /h\(\s*'div',\s*\{ class: 'g-shape-row g-shape-row-7' \},\s*\.\.\.\[\.\.\.SHAPE_FIELDS, \.\.\.PLAY_FIELDS\]\.map/, 'one row, one card per field');
  assert.doesNotMatch(shape, /panel\(/, 'no longer four panels of every option');
  assert.match(shape, /shapeIcon\(field, current\.value, 'g-shape-icon'\)/, 'the card shows the chosen option\'s picture');
  assert.match(shape, /shapeIcon\(field, item\.value, 'g-shape-option-icon'\)/, 'each option in the list has its picture');
  assert.match(shape, /role: 'combobox'[\s\S]*'aria-haspopup': 'listbox'/, 'the card owns a listbox');
  assert.match(shape, /role: 'option'/);
  for (const key of ['ArrowDown', 'ArrowUp', 'Enter', 'Escape', 'Home', 'End']) assert.ok(shape.includes(`'${key}'`), `${key} works`);
  assert.match(shape, /article\(label\)\.toLowerCase\(\)/, '"an Elimination", not "a Elimination"');
  const css = await readFile(path.join(PUBLIC, 'css/guide.css'), 'utf8');
  assert.match(css, /\.g-shape-row \{[^}]*grid-template-columns: repeat\(4,/, 'four across');
  assert.match(css, /max-width: 760px\) \{ \.g-shape-row \{ grid-template-columns: repeat\(2,/, 'two by two on a narrow screen');
  assert.match(css, /\.g-shape-row\.g-shape-row-7 \{ grid-template-columns: repeat\(7,/, 'seven across on a wide screen');
});

test('every purpose on the scope page has its picture and its three masks on disk (2026-12-10)', async () => {
  const { PURPOSES } = await import('../public/js/project-scope.js');
  const { scopeIconPath } = await import('../public/js/guide/choice-icon.js');
  for (const p of PURPOSES) await onDisk(scopeIconPath(p.id), p.id);
});

test('every picture the route pages ask for exists on disk with its three masks', async () => {
  const { spawnSync } = await import('node:child_process');
  const root = path.resolve(PUBLIC, '..');
  const out = spawnSync(process.execPath, ['tools/route-icons-manifest.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(out.status, 0, out.stderr);
  const items = JSON.parse(await readFile(path.join(root, '.local/route-icons/manifest.json'), 'utf8'));
  assert.equal(items.length, 111, 'the route needs 101 pictures of its own and 10 answers (the age rating slider has none)');
  for (const it of items) await onDisk(`concepts/_media/choice-icons/${it.file}.webp`, it.file);
});

/* The Assets step and the kind-of-game step got their pictures on 2026-12-16. A missing one only takes the box away
 * (cornerIcon), but every option that exists today has one. */
test('every placeholder and source on the Assets step has its picture and its three masks on disk', async () => {
  const { BASES, SOURCES } = await import('../public/js/assets-plan.js');
  const { assetIconPath } = await import('../public/js/guide/choice-icon.js');
  assert.equal(BASES.length + SOURCES.length, 7, '2 placeholders and 5 sources');
  for (const item of [...BASES, ...SOURCES]) await onDisk(assetIconPath(item.id), item.id);
  const screen = await readFile(path.join(PUBLIC, 'js/guide/screens/assets.js'), 'utf8');
  assert.match(screen, /assetIcon\(item\.id\)/, 'each row shows its picture');
});

test('every kind of game on the pack step, and "a mix", has its picture and its three masks on disk', async () => {
  const { packIconPath } = await import('../public/js/guide/choice-icon.js');
  const q = await readJson('public/data/architecture/questions.json');
  assert.equal(q.packs.length, 24);
  for (const p of [...q.packs, { id: 'none' }]) await onDisk(packIconPath(p.id), p.id);
  const route = await readFile(path.join(PUBLIC, 'js/guide/screens/route.js'), 'utf8');
  assert.match(route, /icon: packIcon\(k\.id\)/, 'the kind cards show their picture');
  assert.match(route, /case 'pack': return packIcon\(/, 'so does its tile on the review screen, "a mix" too');
});

test('a missing picture takes the box away instead of breaking the card', async () => {
  const kit = await readFile(path.join(PUBLIC, 'js/guide/choice-icon.js'), 'utf8');
  assert.match(kit, /function cornerIcon[\s\S]*box\.remove\(\)/);
  assert.match(kit, /export function assetIcon[\s\S]*cornerIcon\(assetIconPath\(id\), className\)/);
});

/* Every answer of the 60 core design questions v2 has its picture (2026-12-16); a missing one fails here. */
test('every answer of every core design question v2 has its picture and its three masks on disk', async () => {
  const { v2AnswerIconPath } = await import('../public/js/guide/choice-icon.js');
  const q = await readJson('public/data/architecture/questions.json');
  assert.equal(q.questions.length, 62);
  let count = 0;
  for (const question of q.questions) {
    for (const a of question.answers) {
      await onDisk(v2AnswerIconPath(question.id, a.id), `${question.id} / ${a.id}`);
      count += 1;
    }
  }
  assert.equal(count, 320);
  const route = await readFile(path.join(PUBLIC, 'js/guide/screens/route.js'), 'utf8');
  assert.match(route, /icon: v2AnswerIcon\(key, o\.id\)/, 'the v2 answer cards show their picture');
});

test('a pack question key (with a dot) builds no picture path, so no empty box shows', async () => {
  const { v2AnswerIcon } = await import('../public/js/guide/choice-icon.js');
  assert.equal(v2AnswerIcon('platformer.jump', 'x'), null);
  assert.equal(v2AnswerIcon('', 'x'), null);
});

/* 2026-12-16 live bug: a long marker ("From your description") and the tick squeezed the title of an icon card to zero
 * width, so it printed as a column of single letters. The row must wrap and the label keep a minimum basis. */
test('an answer card row wraps and its label keeps a width, so a badge can never squeeze the title to nothing', async () => {
  const css = await readFile(path.join(PUBLIC, 'css/guide.css'), 'utf8');
  assert.match(css, /\.g-option-row \{[^}]*flex-wrap: wrap;/, 'the row wraps');
  assert.match(css, /\.g-option-label \{[^}]*flex: 1 1 12ch;/, 'the label keeps a basis');
  assert.doesNotMatch(css, /\.g-option-label \{[^}]*writing-mode/, 'no vertical text');
});
