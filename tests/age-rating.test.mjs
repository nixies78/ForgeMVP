/**
 * The age rating (2026-12-10): the age question is a PEGI slider with ESRB beside it. These check the scale, that each rating
 * limits the later questions the way it says, that old age groups still load, and that the page draws the slider.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { RATINGS, CATEGORIES, AGE_ALIAS, RATING_GUESS, ratingId, ratingOf, ratingLabel, ageGroupOf } from '../public/js/age-rating.js';
import D from '../public/js/route/route-data.js';
import E from '../public/js/route/engine.js';
import { VALUE_LABELS } from '../public/js/design-record.js';

test('five ratings in order, each with an ESRB pair, a rule for every category and a guessed share of players', () => {
  assert.deepEqual(RATINGS.map((r) => r.age), [3, 7, 12, 16, 18]);
  for (const r of RATINGS) {
    assert.ok(r.esrb && r.line, `${r.id} has an ESRB pair and a line`);
    for (const [k] of CATEGORIES) assert.ok(r.rules[k] && r.rules[k].endsWith('.'), `${r.id} says what ${k} may include`);
    assert.ok(r.lost >= 0 && r.lost <= 100, `${r.id} share is a percentage`);
  }
  const lost = RATINGS.map((r) => r.lost);
  assert.deepEqual(lost, [...lost].sort((a, b) => a - b), 'a higher rating never leaves more players in');
  assert.equal(RATINGS[0].lost, 0, 'nobody is too young for PEGI 3');
});

test('each rating is at least as open as the one below it', () => {
  for (let i = 1; i < RATINGS.length; i += 1) {
    const [lo, hi] = [RATINGS[i - 1].caps, RATINGS[i].caps];
    assert.ok(hi.scare >= lo.scare && hi.violence >= lo.violence && (hi.flicker || !lo.flicker), `${RATINGS[i].id} is not stricter than ${RATINGS[i - 1].id}`);
  }
  assert.deepEqual(RATINGS[RATINGS.length - 1].caps, { scare: 5, violence: 4, flicker: true }, 'PEGI 18 opens everything');
});

test('the route offers only what the rating allows', () => {
  for (const r of RATINGS) {
    const a = E.newState();
    a.verb = 'survive';
    a.band = 'any';
    a.age = r.id;
    E.selectType(a, 'survive', 's_horror');
    a.also.threat = true;
    E.normalize(a);
    const scare = E.questions(a).find((q) => q.id === 'loop_scare');
    assert.deepEqual(scare.options.map((o) => o.value), D.SCARE.filter((s) => s.lvl <= r.caps.scare).map((s) => s.id), `${r.id} scare options`);
    a.q.loop_scare = 'intense';
    const flicker = E.questions(a).find((q) => q.id === 'loop_flicker');
    assert.equal(flicker.options.some((o) => o.value === 'warned'), r.caps.flicker, `${r.id} flashing lights`);
  }
});

test('old age groups still load, as their nearest rating', () => {
  for (const [old, id] of Object.entries(AGE_ALIAS)) {
    assert.equal(ratingId(old), id);
    const a = E.newState();
    a.age = old;
    E.normalize(a);
    assert.equal(a.age, id, `a saved route with ${old} reads as ${id}`);
  }
  assert.equal(ratingId('nonsense'), null);
  assert.equal(ratingOf('teen').pegi, 'PEGI 16');
  assert.equal(ageGroupOf('pegi12'), '10-12', 'the business rules still see an age group');
  assert.deepEqual(Object.keys(VALUE_LABELS.ageBand), RATINGS.map((r) => r.id), 'the chat and the panel offer the ratings');
  assert.match(ratingLabel('pegi12'), /^PEGI 12 \(about ESRB /);
  assert.equal(RATING_GUESS, 'pegi12');
});

test('the age page is a slider with the rating box, the market share and the rules table, and it waits for Next', async () => {
  /* One drawing for the design walk's first page and the route's own (2026-12-28). */
  const read = (p) => readFile(new URL(`../public/js/guide/${p}`, import.meta.url), 'utf8');
  const src = await read('render/age-slider.js');
  for (const p of ['screens/route.js', 'screens/design-walk.js']) assert.match(await read(p), /ageSlider\(\{/, p);
  const route = await read('screens/route.js');
  assert.match(src, /type: 'range', id: 'g-rating-slider'/);
  assert.match(src, /g-rating-box/);
  assert.match(src, /too young for it \(best guess\)/);
  assert.match(src, /g-rating-rules/);
  assert.doesNotMatch(route, /AUTO_ADVANCE|advance: true, options/, 'no route page moves on by itself: a click only selects, Next moves on');
});
