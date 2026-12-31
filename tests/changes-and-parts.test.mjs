/**
 * Asking for a change on the finished document changes the fact everywhere, and the document's example screen and the walk's suggestions fit the game
 * (2026-12-31, the third group test: "soft daylight" was added beside "Lamps only", one vicar beside four churchmen, a dating story had a screen
 * without anybody talking, a death had a green tick, a skater had gears and laps, and nobody could say that there is nothing to earn).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { changeDesign, itemsIn, itemsOf, lookLines, sayDone } from '../public/js/doc-changes.js';
import { hudPicked, toastTone } from '../public/js/gdd-own.js';
import { artDirection } from '../public/js/design-looks.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { buildPartsPrompt, oldLines } from '../server/gdd-edit.mjs';
import { ageWritten, suggestedAge } from '../public/js/guide/walk.js';
import { asksGender } from '../public/js/who-plays.js';
import { layoutFor, sortOf } from '../public/js/look/lists.js';
import { RouteEngine } from '../public/js/route/apply.js';
import * as V from '../public/js/route/v2-route.js';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';

const json = (f) => JSON.parse(readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8'));

const lib = await loadLibrary(async (f) => JSON.parse(await readFile(new URL(`../public/data/library/${f}`, import.meta.url), 'utf8')));
const LOOK = 'The look, one choice at a time';
const doc = { editable: [], meta: {}, cover: {}, sections: [{ id: 'art', blocks: [{ type: 'titled', title: LOOK, items: [{ title: 'Light', line: 'Lamps only. Indoors, lit only by lamps and candles.' }, { title: 'UI style', line: 'Historic. Metal-edged panels.' }] }] }] };
const own = { answers: [], asked: [], said: {}, at: () => [] };
const start = () => ({ light: 'lamps-only', menus: 'gothic', confirmed: { light: true }, walk: {}, route: {}, front: { data: { sheet: 2, rules: [{ title: 'Offering care', line: 'Four kinds of help.', from: 'said' }] } } });
const items = (design) => itemsOf({ name: 'X', design, doc, own, sheet: null });

test('the light and the menus can be asked for, and the document says them', () => {
  const design = start(), list = items(design);
  assert.equal(list.find((x) => x.id === 'l:light').text, 'Lamps only. Indoors, lit only by lamps and candles.');
  const did = changeDesign({ name: 'X', design }, list, { changes: [{ id: 'l:light', text: 'Soft daylight from the window' }, { id: 'l:menus', text: 'Playful | Cheerful old circus posters with little rivets.' }] });
  assert.deepEqual([design.light, design.menus, design.walk.menus.skin], ['bright-midday', 'sticker', 'playful']);
  assert.equal(did[1].label, 'Style of the menus and HUD', 'what the AI is told about the styles is not read to the creator');
  const rows = artDirection(lib, { ...design, worldText: '', lookText: '' }).rows, row = (t) => rows.find((r) => r.title === t).line;
  assert.match(row('Light'), /^Soft daylight from the window\. Those are your words/);
  assert.doesNotMatch(row('Light'), /lamps/i);
  assert.equal(row('UI style'), 'Playful, to your words: Cheerful old circus posters with little rivets.');
  assert.equal(lookLines(doc).length, 2);
});

test('a "new" rule with the name of one that is there is that rule, changed', () => {
  const design = start();
  const did = changeDesign({ name: 'X', design }, items(design), { changes: [], add: [{ list: 'rules', title: 'Offering Care', line: 'Offering Care | Five kinds of help, with a snack.' }] });
  assert.deepEqual(design.front.data.rules, [{ title: 'Offering care', line: 'Five kinds of help, with a snack.', from: 'said' }]);
  assert.match(did[0].before, /Four kinds/);
});

test('lines that still give the old fact are found, and named when they stay', () => {
  const list = [{ id: 'a', text: 'Patrols | The clergy patrol the lower steps all night.' }, { id: 'b', text: 'Ghosts walk on.' }];
  assert.deepEqual(itemsIn(list, ['Patrols: The clergy patrol the lower steps all night.']).map((x) => x.id), ['a']);
  assert.match(sayDone({ done: [], missed: [] }, '', [], ['Patrols: the clergy']), /still says it the old way: “Patrols: the clergy”/);
  const prompt = buildPartsPrompt({ parts: ['one vicar'], lines: ['One vicar.', 'The clergy patrol.'], was: [{ before: 'The clergy', after: 'One vicar' }] });
  assert.match(prompt, /WHAT WAS CHANGED FOR IT/);
  assert.match(prompt, /"old": the numbers/);
  assert.doesNotMatch(buildPartsPrompt({ parts: ['x'], lines: ['y'] }), /"old"/);
  assert.deepEqual(oldLines({ old: [2, 2, 9, 'x'] }, ['One vicar.', 'The clergy patrol.']), ['The clergy patrol.']);
});

test('the example screen has what they picked, and what makes the layout', () => {
  const hud = [{ kind: 'count', label: 'Weeks', value: '4' }, { kind: 'minimap', label: 'Map' }];
  const parts = [{ id: 'talk', on: true, picked: null }, { id: 'pick', on: true, picked: null }, { id: 'map', on: false, picked: false }];
  assert.deepEqual(hudPicked(hud, { layout: 'story', parts }).map((x) => x.kind), ['count', 'talk', 'choices']);
  assert.equal(hudPicked(hud, null), hud, 'a game from before that page is left alone');
  assert.deepEqual(['Passenger succumbed to the cold', 'Snack found', 'Night falls'].map(toastTone), ['warning', 'success', 'accent']);
});

test('no gears on a skateboard, no lives in tennis', () => {
  assert.deepEqual([layoutFor('skate-extreme', 'racing'), sortOf('skate-extreme', 'racing')], ['arcade', 'tricks']);
  assert.equal(sortOf('arcade-sports', 'sports'), 'sport');
  assert.deepEqual([layoutFor('racing', 'racing'), sortOf('racing', 'racing')], ['vehicle', null]);
});

test('an age they wrote is the age suggested; other numbers are not ages', () => {
  const at = (desc) => suggestedAge({ desc, route: {} });
  assert.deepEqual(['For ages 14 and up', 'A puzzle game, 10+', 'For one child aged 4 to 7', 'For 18+ only', 'For 8 to 12 year olds'].map(at), ['pegi12', 'pegi12', 'pegi3', 'pegi18', 'pegi7']);
  for (const t of ['First to 10. For 2 to 4 players', 'Rounds for 10-15 minutes, 100+ levels', 'For 8+ players', 'You are a 16 year old wizard']) assert.equal(ageWritten(t), 0, t);
});

test('male or female is not asked of somebody nobody sees', () => {
  const asks = (playText) => asksGender({ playText, route: {} });
  assert.deepEqual(['Yourself, the child looking after the monster. You are never seen.', 'Simple shapes with big faces that players put together', 'An invisible guide'].map(asks), [false, false, false]);
  assert.deepEqual(['A crystal ball reader', 'A tired night clerk', ''].map(asks), [true, true, true]);
});

test('"nothing" can be the answer to what players earn, and the document says so', () => {
  const arch = { qdata: json('data/architecture/questions.json'), core: json('data/architecture/core.json'), sheets: json('data/architecture/question-answers.json') };
  const a = RouteEngine.newState();
  Object.assign(a, { playsLike: 'Tamagotchi', desc: 'You care for one little felt monster. You feed it, cuddle it and put it to bed.' });
  V.v2Of(a);
  V.settleDescribed(arch, a, { read: null });
  const q = RouteEngine.questions(a).find((x) => x.id === 'loop_earn');
  assert.ok(q && q.multi, 'a game with money asks it');
  assert.ok(q.options.some((o) => o.value === 'none' && /^Earning: nothing/.test(o.line)));
});
