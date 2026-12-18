/**
 * One question per topic (route/topics.js): every live question has a topic, no two share one without a declared relation,
 * and an earlier answer fills the later question instead of asking again. 2026-12-16, Edward: "We need to make sure we
 * don't have duplicate questions."
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { allQuestions } from '../public/js/architecture/questions.js';
import { TOPICS, ASKED_SOURCES, UNASKED_SOURCES, topicOf, cameraForView, viewForCamera, worldForShape, carryEarlierAnswers, writeBackCamera, CAMERA_FOR_VIEW, WORLD_FOR_SHAPE } from '../public/js/route/topics.js';
import { GUIDE_SKIP } from '../public/js/route/v2-route.js';
import { VALUE_LABELS } from '../public/js/design-record.js';

const q = JSON.parse(fs.readFileSync(new URL('../public/data/architecture/questions.json', import.meta.url), 'utf8'));
const liveKeys = new Set();
for (const p of [null, ...q.packs.map((x) => x.id)]) for (const x of allQuestions(q, p)) liveKeys.add(x.key);
const RECORD_FIELDS = ['camera', 'controls', 'win', 'players', 'playerCount', 'world', 'session'];

test('every live v2 question belongs to exactly one topic', () => {
  const all = [...ASKED_SOURCES, ...UNASKED_SOURCES];
  const seen = new Map();
  for (const s of all) seen.set(s, (seen.get(s) || 0) + 1);
  for (const [s, n] of seen) assert.equal(n, 1, `${s} is listed under more than one topic`);
  for (const key of liveKeys) {
    if (key === 'pack') continue;
    assert.ok(seen.has(`v2:${key}`), `question ${key} has no topic: add it to TOPICS in public/js/route/topics.js`);
  }
  for (const s of seen.keys()) if (s.startsWith('v2:')) assert.ok(liveKeys.has(s.slice(3)), `${s} is not a question`);
});

test('the questions the guide skips are the ones listed as unasked', () => {
  for (const key of GUIDE_SKIP) assert.ok(UNASKED_SOURCES.includes(`v2:${key}`) || topicOf(`v2:${key}`), `${key} has no topic`);
  for (const s of UNASKED_SOURCES.filter((x) => x.startsWith('v2:'))) assert.ok(GUIDE_SKIP.has(s.slice(3)), `${s} is listed as unasked but the guide asks it`);
});

test('a topic asked from two places names which follows which, or what the later one adds', () => {
  for (const t of TOPICS) {
    const sources = t.asks.length;
    if (sources < 2 || t.verdict === 'one') continue;
    const follows = t.follows || {};
    const adds = t.adds || {};
    const records = t.asks.filter((s) => s.startsWith('record:'));
    for (const r of records) assert.ok(follows[r], `${t.topic}: ${r} repeats a v2 question without a declared "follows"`);
    const v2 = t.asks.filter((s) => s.startsWith('v2:'));
    if (v2.length > 1 && t.verdict !== 'borderline') for (const s of v2.slice(1)) assert.ok(adds[s] || follows[s] || t.verdict === 'detail', `${t.topic}: ${s} shares a topic and says nothing about what it adds`);
    for (const [later, earlier] of Object.entries(follows)) assert.ok(t.asks.includes(earlier) || RECORD_FIELDS.some((f) => `record:${f}` === earlier) || earlier.startsWith('route:'), `${t.topic}: ${later} follows ${earlier}, which is not asked`);
  }
});

test('record fields and the topics that own them do not collide', () => {
  const owners = new Map();
  for (const t of TOPICS) for (const s of t.asks.filter((x) => x.startsWith('record:'))) {
    assert.ok(!owners.has(s), `${s} is in two topics`);
    owners.set(s, t.topic);
    assert.ok(RECORD_FIELDS.includes(s.slice(7)), `${s} is not a design-record field`);
  }
});

test('the view to camera and world maps only name values that exist', () => {
  for (const [v, c] of Object.entries(CAMERA_FOR_VIEW)) {
    assert.ok(q.questions.find((x) => x.id === 'view').answers.some((a) => a.id === v), v);
    assert.ok(VALUE_LABELS.camera[c], c);
  }
  for (const [s, w] of Object.entries(WORLD_FOR_SHAPE)) {
    assert.ok(q.questions.find((x) => x.id === 'worldShape').answers.some((a) => a.id === s), s);
    assert.ok(VALUE_LABELS.world[w], w);
  }
  assert.equal(viewForCamera('over-the-shoulder'), 'third-person');
  assert.equal(cameraForView('side'), 'side-on');
  assert.equal(worldForShape('track'), 'a-course');
});

const design = () => ({ camera: null, world: null, confirmed: {}, picked: {} });

test('an answered view fills the Camera page and skips it', () => {
  const d = design();
  const got = carryEarlierAnswers(d, { v2: { answers: { view: 'third-person', worldShape: 'arena' }, guessed: {}, suggested: {} } });
  assert.deepEqual(got, ['camera', 'world']);
  assert.equal(d.camera, 'over-the-shoulder');
  assert.equal(d.confirmed.camera, true, 'a camera the creator chose is confirmed, so the page is skipped');
  assert.equal(d.world, 'one-arena');
  assert.equal(d.picked.world, true);
});

test('a guessed or suggested view only pre-fills: the Camera page still asks, with the guess marked', () => {
  for (const mark of ['guessed', 'suggested']) {
    const d = design();
    carryEarlierAnswers(d, { v2: { answers: { view: 'top-down', worldShape: 'open' }, guessed: {}, suggested: {}, [mark]: { view: true, worldShape: true } } });
    assert.equal(d.camera, 'top-down');
    assert.ok(!d.confirmed.camera, `${mark} view must not count as confirmed`);
    assert.ok(!d.picked.world);
  }
});

test('a camera the game type does not allow is not carried over', () => {
  const d = design();
  assert.deepEqual(carryEarlierAnswers(d, { v2: { answers: { view: 'side' }, guessed: {} } }, ['top-down', 'isometric']), []);
  assert.equal(d.camera, null);
});

test('no view answer, no route: nothing is carried', () => {
  assert.deepEqual(carryEarlierAnswers(design(), { v2: { answers: {} } }), []);
  assert.deepEqual(carryEarlierAnswers(design(), null), []);
});

test('picking a camera later updates the view answer on the plan, one source of truth', () => {
  const route = { v2: { answers: { view: 'side' }, guessed: { view: true }, suggested: { view: true }, why: { view: 'x' } } };
  assert.equal(writeBackCamera(route, 'isometric'), true);
  assert.equal(route.v2.answers.view, 'isometric');
  assert.ok(!route.v2.guessed.view && !route.v2.suggested.view && !route.v2.why.view);
  assert.equal(writeBackCamera(route, 'isometric'), false);
  const vr = { v2: { answers: { view: 'vr' } } };
  assert.equal(writeBackCamera(vr, 'first-person'), false, 'VR already means first person');
  assert.equal(writeBackCamera({ v2: { answers: { view: 'side' } } }, 'no-character'), false);
});
