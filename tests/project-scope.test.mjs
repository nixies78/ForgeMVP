/**
 * The project scope (2026-12-10, public/js/project-scope.js): why the game is being made, how long there is and who is
 * making it, asked first in the guide, the AI chat and the randomiser, so a game jam gets a short brief and few questions
 * and a studio production the full document with a production plan.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { emptyRecord, applyDefaults, missingSteps, recordToQuery, recordFromQuery } from '../public/js/design-record.js';
import { buildProDocument } from '../public/js/gdd-pro.js';
import { PURPOSES, DEPTHS, TIMELINES, TEAM_CHOICES, suggestDepth, applyScope, depthFor, skipsScreen, dropsSection, purposeFromText, isLight, timelineOf } from '../public/js/project-scope.js';
import { createState, nextDesignStep, routeSteps } from '../public/js/guide/state.js';
import { recordFromSpin } from '../public/js/randomise-page.js';
import * as D from '../public/js/design-chat-director.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const key = Object.keys(dataset.gameTypes)[0];

const game = (over = {}) => {
  const answers = (dataset.gameTypes[key].questions || []).filter((q) => !q.answered_by).map((q) => ({ qId: q.id, optionValue: q.options[0].value }));
  return applyDefaults({ ...emptyRecord(), gameTypeKey: key, brandKey: 'original', name: 'Hide Out', logicBy: 'mix', assetsBy: 'fortnite', answers, ...over }, lib);
};

test('the purpose suggests the depth: a jam is a sketch, a production a production, and time and team pull it', () => {
  assert.equal(suggestDepth({ purpose: 'jam' }), 'sketch');
  assert.equal(suggestDepth({ purpose: 'fun' }), 'standard');
  assert.equal(suggestDepth({ purpose: 'release' }), 'full');
  assert.equal(suggestDepth({ purpose: 'production' }), 'production');
  assert.equal(suggestDepth({ purpose: 'fun', timeline: 'years', team: '2-3' }), 'full', 'a long time and a studio pull a hobby deeper');
  assert.equal(suggestDepth({ purpose: 'release', timeline: 'week', team: 'solo' }), 'standard', 'a weekend alone pulls a release shallower');
  assert.equal(suggestDepth({}), null);
  assert.equal(PURPOSES.length, 8);
  assert.deepEqual(DEPTHS.map((d) => d.id), ['sketch', 'standard', 'full', 'production']);
});

test('applyScope fills best guesses, and never guesses over what the creator picked', () => {
  const r = applyScope({ ...emptyRecord(), purpose: 'production' });
  assert.equal(r.timeline, 'years');
  assert.equal(r.team, '2-3', 'a production is made by a team');
  assert.equal(r.timeAvailable, 'longer', 'the older three-way time follows');
  assert.equal(r.experienceLevel, 'experienced');
  assert.equal(r.depth, 'production');
  assert.ok(r.confirmed.team && r.confirmed.teamFromPurpose, "the team counts as answered, as the purpose's guess");

  const picked = applyScope({ ...emptyRecord(), purpose: 'jam', team: '2-3', timeline: 'months', depth: 'full', confirmed: { ...emptyRecord().confirmed, team: true, timeline: true, depth: true } });
  assert.equal(picked.team, '2-3');
  assert.equal(picked.timeline, 'months');
  assert.equal(picked.depth, 'full');

  const moved = applyScope({ ...r, confirmed: { ...r.confirmed }, purpose: 'jam' });
  assert.equal(moved.team, 'solo', 'a guessed team follows a new purpose');
  assert.equal(moved.depth, 'sketch');
});

test('a sketch skips the look and build pages and the business, screens and tech chapters; nothing is skipped without a scope', () => {
  const sketch = applyScope({ ...emptyRecord(), purpose: 'jam' });
  for (const s of ['camera', 'controls', 'artfamily', 'artstyle', 'colours', 'look', 'logic', 'assets']) assert.ok(skipsScreen(sketch, s), s);
  assert.ok(!skipsScreen(sketch, 'tone'));
  for (const id of ['screens', 'business', 'tech']) assert.ok(dropsSection(sketch, id), id);
  assert.ok(!dropsSection(sketch, 'mechanics'));
  assert.ok(!skipsScreen(emptyRecord(), 'camera') && !dropsSection(emptyRecord(), 'business'));
  assert.equal(depthFor(emptyRecord()), null);

  const short = missingSteps(applyScope(game({ purpose: 'jam' })), dataset, lib);
  assert.ok(!short.some((s) => ['camera', 'controls', 'artfamily', 'artstyle', 'colours', 'look'].includes(s)), 'the sketch asks none of the look pages');
});

test('the document follows the depth: chapters drop at a sketch, a production plan is added at production', () => {
  const doc = (purpose) => buildProDocument({ dataset, lib, record: applyScope(game({ purpose })), date: '2026-12-10' });
  const sketch = doc('jam');
  const ids = sketch.sections.map((s) => s.id);
  for (const id of ['screens', 'business', 'tech']) assert.ok(!ids.includes(id), id);
  assert.deepEqual(sketch.sections.map((s) => s.number), sketch.sections.map((_, i) => i + 1), 'the numbers close up');
  const exec = sketch.sections[0].blocks.find((b) => b.type === 'facts');
  assert.ok(exec.items.some((i) => i.label === 'Why it is made' && i.value === 'Game jam or challenge'));
  assert.ok(exec.items.some((i) => i.label === 'Document depth' && /^Sketch/.test(i.value)));
  assert.equal(sketch.meta.depth, 'sketch');

  const prod = doc('production');
  assert.ok(prod.sections.some((s) => s.id === 'plan'), 'a production plan chapter');
  assert.ok(prod.sections.some((s) => s.id === 'business'));
  const tl = prod.sections.find((s) => s.id === 'production').blocks.find((b) => b.type === 'timeline');
  assert.equal(tl.unit, 'months');
  assert.equal(tl.total, 36);
  assert.match(tl.items[0].when, /^Month/);

  const none = buildProDocument({ dataset, lib, record: game(), date: '2026-12-10' });
  assert.ok(!none.sections.some((s) => s.id === 'plan') && none.sections.some((s) => s.id === 'business'), 'no scope: the document is as it was');
});

test('the guide asks the scope first for a new design, and links carry it', () => {
  assert.equal(nextDesignStep(dataset, createState(), lib).screen, 'scope');
  const r = applyScope(game({ purpose: 'pitch' }));
  const back = recordFromQuery(`?${recordToQuery(r)}`, { dataset, lib }).record;
  assert.equal(back.purpose, 'pitch');
  assert.equal(back.timeline, r.timeline);
  assert.equal(back.depth, r.depth);
});

test('the AI chat asks why first, and the depth skips the questions it does not need', () => {
  assert.equal(D.STAGES[0], 'why');
  assert.equal(D.next(emptyRecord(), { lib, dataset, stage: 'why' }).field, 'purpose');
  const jam = applyScope({ ...game(), purpose: 'jam' });
  assert.equal(D.stageAfter('confirm', jam), 'name', 'a sketch writes no business case, so who it is for is not asked');
  assert.equal(D.stageAfter('desc', jam), 'exp', 'no look pictures and the team guessed');
  const learn = applyScope({ ...game(), purpose: 'learn', experienceLevel: null });
  assert.equal(learn.experienceLevel, 'beginner');
  assert.ok(D.skipsStage('exp', learn), 'learning says the experience');
  const release = applyScope({ ...game(), purpose: 'release' });
  assert.equal(D.stageAfter('desc', release), 'artKind', 'a release still picks its look');
  assert.equal(purposeFromText('A zombie survival for my game jam this weekend'), 'jam');
  assert.equal(purposeFromText('We are a studio planning a AAA game'), 'production');
  assert.equal(purposeFromText('A racing game'), null);
});

test('the randomiser hands the purpose over, with its guesses; without one the guide asks', () => {
  const spin = { flavour: { kind: 'setting', slug: 'haunted-house' }, type: { key, name: 'X' }, hook: { slug: 'dry-and-deadpan' } };
  const r = recordFromSpin(spin, lib, 'portfolio');
  assert.equal(r.purpose, 'portfolio');
  assert.equal(r.depth, 'standard');
  assert.equal(r.team, 'solo');
  const none = recordFromSpin(spin, lib);
  assert.equal(none.purpose, null);
  assert.equal(none.depth, null);
});

test('the shortest time is a week or less, older ids still read, and the team is just me or a team (2026-12-10)', () => {
  assert.equal(TIMELINES[0].id, 'week');
  assert.equal(TIMELINES[0].label, 'A week or less');
  assert.ok(!TIMELINES.some((t) => ['hours', 'weekend'].includes(t.id)));
  assert.equal(timelineOf('hours').id, 'week');
  assert.equal(timelineOf('weekend').id, 'week');
  assert.equal(applyScope({ ...emptyRecord(), purpose: 'jam' }).timeline, 'week');
  assert.deepEqual(TEAM_CHOICES, ['solo', '2-3']);
  const doc = buildProDocument({ dataset, lib, record: applyScope(game({ purpose: 'jam' })), date: '2026-12-10' });
  const tl = doc.sections.find((s) => s.id === 'production').blocks.find((b) => b.type === 'timeline');
  assert.equal(tl.unit, 'days');
  assert.match(tl.items[0].when, /^Day/);
});

test('a jam, learning, for fun, a portfolio or a pitch: no business case and no age-rating question (2026-12-10)', () => {
  for (const id of ['jam', 'learn', 'fun', 'portfolio', 'pitch']) {
    const r = applyScope(game({ purpose: id }));
    assert.ok(isLight(r), id);
    assert.ok(dropsSection(r, 'business'), id);
    const doc = buildProDocument({ dataset, lib, record: r, date: '2026-12-10' });
    assert.ok(!doc.sections.some((s) => s.id === 'business'), id);
    const state = { ...createState(), design: { ...createState().design, purpose: id } };
    assert.ok(!routeSteps(dataset, state).includes('age'), `${id}: the age rating is not asked`);
  }
  for (const id of ['release', 'client', 'production']) {
    const r = applyScope(game({ purpose: id }));
    assert.ok(!isLight(r) && !dropsSection(r, 'business'), id);
    const state = { ...createState(), design: { ...createState().design, purpose: id } };
    assert.ok(routeSteps(dataset, state).includes('age'), `${id}: the age rating is asked`);
  }
  assert.ok(D.skipsStage('audience', applyScope({ ...game(), purpose: 'pitch' })), 'the chat does not ask who it is for');
});
