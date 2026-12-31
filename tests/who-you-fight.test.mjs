/**
 * The ready-made enemies that fit a game (public/js/look/foes.js foesFor; 2026-12-30, the owner: "only give us ones that would fit", "everyday humans").
 * No network.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { FOES, GROUPS, foesFor } = await import('../public/js/look/foes.js');
const { jobOf } = await import('../public/js/enemy-jobs.js');
const best = (o) => foesFor(o).best.map((f) => f.id);
const CATS = { text: 'A Zelda game, but with cats. A garden', setting: 'countryside-village', themes: ['pets-and-animal-care', 'farming-and-gardening'], tone: 'cosy-and-unhurried', age: 7 };

test('every kind is whole, in a group, and leans only on worlds and subjects that exist', async () => {
  const lists = JSON.parse(await readFile(new URL('../public/data/library/world-lists.json', import.meta.url), 'utf8'));
  assert.equal(new Set(FOES.map((f) => f.id)).size, FOES.length);
  for (const f of FOES) {
    assert.ok(f.label && f.text && f.does && f.words && f.pic && jobOf(f.job) && GROUPS.some(([id]) => id === f.group), f.id);
    for (const s of f.settings) assert.ok(Object.hasOwn(lists.settings, s), `${f.id}: ${s}`);
    for (const t of f.themes) assert.ok(Object.hasOwn(lists.themes, t), `${f.id}: ${t}`);
    assert.doesNotMatch(f.text, /\b(badges?|flags?|nation|religio\w*)\b/i, f.id);
  }
  assert.ok(FOES.filter((f) => f.group === 'people').length >= 12);
});

test('only those that fit: cats in a garden, a war, a haunted house, a cult in a school', () => {
  const cats = best(CATS);
  for (const id of ['wolves', 'rats', 'spiders', 'slimes', 'bandits']) assert.ok(cats.includes(id), id);
  for (const id of ['zombies', 'werewolves', 'vampires', 'demons', 'soldiers']) assert.ok(!cats.includes(id), id);
  const war = best({ text: 'Two armies fight over a city', setting: 'military-warzone', themes: ['war-military'], age: 16 });
  assert.equal(war[0], 'soldiers');
  assert.ok(!war.some((id) => FOES.find((f) => f.id === id).group === 'monsters'));
  assert.equal(best({ text: 'A haunted house', setting: 'gothic-mansion', themes: ['ghosts-and-paranormal'], age: 12 })[0], 'ghosts');
  assert.equal(best({ foes: 'pirates', setting: 'age-of-sail', themes: ['pirates'], age: 7 })[0], 'pirates');
  for (const o of [CATS, {}, { age: 3 }, { setting: 'hellscape', age: 18 }, { setting: 'spaceship-and-station', themes: ['space-opera'], age: 12 }]) { const r = foesFor(o); assert.ok(r.best.length >= 4 && r.best.length <= 10, JSON.stringify(o)); assert.equal(r.fits, Boolean(o.setting), 'nothing known, nothing said to fit'); assert.equal(new Set([...r.best, ...r.rest]).size, r.best.length + r.rest.length); }
});

test('the rating, a no, and a real war are kept to; what they wrote is offered whatever the mood', () => {
  const small = foesFor({ age: 3 });
  for (const f of [...small.best, ...small.rest]) assert.ok(f.from <= 3, f.id);
  assert.ok(best({ ...CATS, foes: 'zombies' }).includes('zombies'));
  const none = foesFor({ text: 'survive in the city, no zombies please', setting: 'modern-city', age: 16 });
  assert.ok(![...none.best, ...none.rest].some((f) => f.id === 'zombies'));
  const real = foesFor({ text: 'a ww2 shooter', setting: 'military-warzone', themes: ['war-military'], history: true, age: 16 });
  assert.equal(real.best[0].id, 'soldiers');
  for (const f of [...real.best, ...real.rest]) assert.ok(['people', 'machines', 'animals'].includes(f.group), f.id);
});

test('only ones that fit are said to fit, and what has no picture is said', async () => {
  const { notPictured } = await import('../public/js/look/foes.js');
  assert.equal(foesFor({}).fits, false, 'nothing known: some to start from');
  const hotel = best({ foes: 'Suspects', text: 'A snowed-in ski hotel in the French Alps', setting: 'gothic-mansion', themes: ['detective-mystery'], age: 12 });
  assert.ok(!hotel.includes('ice') && !hotel.includes('workers'), 'snow is not a snow monster');
  assert.ok(!best({ text: 'Guide forty ghosts to the crypt', setting: 'dark-gothic-fantasy', themes: ['ghosts-and-paranormal'], age: 12 }).includes('ghosts'), 'the ones you guide are not the ones you fight');
  assert.deepEqual(notPictured('Garden pests: slow slugs, armoured beetles, and very organised snails'), ['garden pests', 'slugs', 'beetles', 'snails']);
  assert.deepEqual(notPictured('Skeletons and knights'), []);
});
