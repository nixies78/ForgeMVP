/**
 * The set list of monsters on "What do you fight?" (2026-12-29, the owner: "I'd like to offer them some set bunch that they could possibly have").
 * No network.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { MONSTERS, monstersFor } = await import('../public/js/monster-kinds.js');
const { jobOf } = await import('../public/js/enemy-jobs.js');
const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const ids = (o) => monstersFor(o).map((m) => m.id);

test('the list is good data: every line whole, and every id it leans on is real', async () => {
  const lists = await readJson('public/data/library/world-lists.json');
  assert.equal(new Set(MONSTERS.map((m) => m.id)).size, MONSTERS.length);
  for (const m of MONSTERS) {
    assert.ok(m.label && m.text && m.does && jobOf(m.job) && [3, 7, 12, 16, 18].includes(m.from) && /^[a-z_]+$/.test(m.topic), m.id);
    for (const s of m.settings) assert.ok(Object.hasOwn(lists.settings, s), `${m.id}: ${s}`);
    for (const t of m.themes) assert.ok(Object.hasOwn(lists.themes, t), `${m.id}: ${t}`);
    assert.match(m.label, new RegExp(m.words.replace(/\(\?<!were \?\)/, ''), 'i'), 'found by its own name');
    assert.doesNotMatch(`${m.label} ${m.text} ${m.does}`, /\b(model|asset|library|catalogue|ready|download|free)\b/i, 'nothing says one is already made');
  }
});

test('the kinds that suit the game come first', () => {
  assert.deepEqual(ids({ setting: 'spaceship-and-station', themes: ['space-opera'], age: 12 }).slice(0, 2), ['aliens', 'robots']);
  assert.deepEqual(ids({ setting: 'medieval-fantasy', themes: ['magic-and-wizards'], age: 12 }).slice(0, 3), ['skeletons', 'orcs-goblins', 'dragons']);
  assert.equal(ids({ setting: 'arctic-frozen', age: 12 })[0], 'wolves');
  assert.equal(ids({ foes: 'werewolves', setting: 'spaceship-and-station', age: 12 })[0], 'werewolves', 'what they wrote wins');
  assert.ok(!ids({ foes: 'werewolves' }).slice(0, 1).includes('wolves'));
});

test('it fits the age rating, and leaves out what they said no to', () => {
  const small = ids({ age: 3 });
  for (const id of ['demons', 'zombies', 'vampires', 'werewolves']) assert.ok(!small.includes(id), id);
  assert.ok(small.length >= 6);
  assert.ok(ids({ text: 'zombies walk round a garden', age: 3 }).includes('zombies'), 'they wrote it, so it is offered');
  assert.ok(!ids({ text: 'survive in the city, no zombies please', setting: 'modern-city', age: 16 }).includes('zombies'));
});

test('where the ones you fight are only people, there is no list', () => {
  for (const o of [{ foes: 'police officers' }, { foes: 'pirates' }, { text: 'a ww2 shooter', history: true }, { text: 'rob a bank and escape', themes: ['heist-and-crime'] }, { text: 'a spy sneaks past guards', setting: 'modern-city' }]) assert.deepEqual(ids({ age: 16, ...o }), [], JSON.stringify(o));
  assert.equal(ids({ foes: 'nazi zombies', history: true, themes: ['war-military'], age: 16 })[0], 'zombies');
  assert.equal(ids({ foes: 'pirate skeletons', age: 12 })[0], 'skeletons');
});
