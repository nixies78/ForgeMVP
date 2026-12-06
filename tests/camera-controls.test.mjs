/**
 * Camera and controls (2026-12-06, Edward): "we're going to need to decide the camera view ... then we're going to
 * need controls ... two new pages for this ... some logic which would take it, remove it ... And on the How it plays
 * page ... two more boxes in there for this, with the ability to change it at the end."
 *
 * Checks the two value lists and which controls fit each camera, a drafted best guess for every game type, the flow
 * (questions -> Camera -> Controls -> How it plays, Controls skipped with no player character) forwards and with Back,
 * links, the document and the PDF, the AI chat, and the screens (six cards on How it plays, icons on disk).
 *
 * Run:  node tests/camera-controls.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { loadLibrary } from '../public/js/gdd-library.js';
import { emptyRecord, applyDefaults, VALUE_LABELS, CONTROLS_FOR_CAMERA, PLAY_FIELDS, controlsFor, fitControls, typeDefaults, missingSteps, recordToQuery, recordFromQuery } from '../public/js/design-record.js';
import { parseData } from '../public/js/guide/data.js';
import { createState, nextDesignStep, predecessor, PROGRESS, applyRecordToState, recordFromState, SCREENS } from '../public/js/guide/state.js';
import { buildGddDocument } from '../public/js/gdd-document.js';
import { renderGddPdf } from '../public/js/gdd-pdf.js';
import { shapeIconPath } from '../public/js/guide/choice-icon.js';
import { PLAY_SCREENS } from '../public/js/guide/screens/play.js';
import { loadChatContext, applyModelSet, buildSystemPrompt } from '../server/design-chat.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const read = (rel) => readFile(path.join(root, rel), 'utf8');

const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));

/** A session for a game type with every question answered, ready for the Camera page. */
function answered(key) {
  const state = createState(dataset, {});
  const record = applyDefaults({ ...emptyRecord(), gameTypeKey: key }, lib);
  record.answers = (dataset.gameTypes[key].questions || []).map((q) => ({ qId: q.id, optionValue: q.options[0].value }));
  applyRecordToState(state, record, dataset);
  return state;
}

test('the cameras and controls, with No player character as a camera', () => {
  assert.deepEqual(Object.keys(VALUE_LABELS.camera), ['first-person', 'over-the-shoulder', 'top-down', 'isometric', 'side-on', 'fixed', 'no-character']);
  assert.deepEqual(Object.keys(VALUE_LABELS.controls), ['move-and-look', 'click-to-move', 'left-right-jump', 'auto-run', 'drive', 'ui-only']);
  assert.deepEqual(PLAY_FIELDS, ['camera', 'controls', 'win']);
  for (const labels of [VALUE_LABELS.camera, VALUE_LABELS.controls]) for (const label of Object.values(labels)) assert.ok(label.length <= 20, `short label: ${label}`);
  assert.deepEqual(Object.keys(CONTROLS_FOR_CAMERA), Object.keys(VALUE_LABELS.camera), 'every camera says which controls fit');
  for (const [camera, fits] of Object.entries(CONTROLS_FOR_CAMERA)) {
    assert.ok(fits.length >= 1, camera);
    for (const c of fits) assert.ok(VALUE_LABELS.controls[c], `${camera}: ${c}`);
  }
  assert.deepEqual(controlsFor('side-on'), ['left-right-jump', 'auto-run'], 'a side-scroller: left, right and jump, or an auto-runner');
  assert.deepEqual(controlsFor('no-character'), ['ui-only'], 'no player character: the UI');
  assert.ok(!controlsFor('first-person').includes('left-right-jump'));
  for (const c of Object.keys(VALUE_LABELS.controls)) assert.ok(Object.values(CONTROLS_FOR_CAMERA).some((f) => f.includes(c)), `${c} fits some camera`);
  assert.equal(fitControls('side-on', 'move-and-look', 'auto-run'), 'auto-run', 'a control that no longer fits gives way to the best guess');
  assert.equal(fitControls('side-on', 'move-and-look', 'drive'), 'left-right-jump', 'or the first that fits');
  assert.equal(fitControls('top-down', 'click-to-move'), 'click-to-move', 'one that fits is kept');
});

test('every game type has a drafted best guess, and it fits', async () => {
  const file = await readJson('public/data/library/play-defaults.json');
  assert.equal(file.source, 'drafted');
  assert.equal(file.reviewed, false);
  assert.notEqual(file.status, 'reviewed');
  for (const key of Object.keys(dataset.gameTypes)) {
    const d = typeDefaults(lib, key);
    assert.ok(d, key);
    assert.ok(VALUE_LABELS.camera[d.camera], `${key} camera ${d.camera}`);
    assert.ok(controlsFor(d.camera).includes(d.controls), `${key}: ${d.controls} fits ${d.camera}`);
    assert.equal(d.playGuess, true, `${key}: marked a best guess`);
  }
  const want = {
    combat_box_fights: ['over-the-shoulder', 'move-and-look'], combat_elimination_deathmatch: ['first-person', 'move-and-look'],
    sim_tycoon_idle_game: ['no-character', 'ui-only'], sim_tycoon_incremental_clicker: ['no-character', 'ui-only'],
    platforming_precision_platformer: ['side-on', 'left-right-jump'], platforming_runner: ['over-the-shoulder', 'auto-run'],
    sports_circuit_racing: ['over-the-shoulder', 'drive'], adventure_rpg_dungeon_crawler: ['isometric', 'click-to-move'],
    strategy_defense_real_time_strategy: ['top-down', 'click-to-move'], party_minigames_trivia_quiz: ['fixed', 'ui-only'],
    sim_tycoon_farming_life_sim: ['over-the-shoulder', 'move-and-look']
  };
  for (const [key, [camera, controls]] of Object.entries(want)) {
    const d = typeDefaults(lib, key);
    assert.deepEqual([d.camera, d.controls], [camera, controls], key);
  }
  /* The four reviewed shape answers are still "Usual" for a reviewed type: only camera and controls are guesses. */
  assert.equal(typeDefaults(lib, 'combat_box_fights').inferred, undefined);
});

test('the flow: the questions, Camera, Controls, then How it plays; Back walks it the other way', () => {
  const state = answered('combat_box_fights');
  assert.equal(nextDesignStep(dataset, state).screen, 'camera');
  state.design.camera = 'first-person';
  state.design.confirmed.camera = true;
  assert.equal(nextDesignStep(dataset, state).screen, 'controls');
  state.design.confirmed.controls = true;
  assert.equal(nextDesignStep(dataset, state, lib).screen, 'win', 'How you win comes after Controls (2026-12-06)');
  state.design.confirmed.win = true;
  assert.equal(nextDesignStep(dataset, state, lib).screen, 'shape');
  state.design.confirmed.shape = true;
  assert.equal(nextDesignStep(dataset, state).screen, 'brand');

  const last = dataset.gameTypes.combat_box_fights.questions.at(-1).id;
  state.screen = 'shape';
  assert.deepEqual(predecessor(dataset, state, lib), { screen: 'win' });
  state.screen = 'win';
  assert.deepEqual(predecessor(dataset, state), { screen: 'controls' }, 'without the library every control fits the camera');
  assert.deepEqual(predecessor(dataset, state, lib), { screen: 'camera' }, 'with it, a first-person box fight has one control, so Back skips that page');
  state.screen = 'controls';
  assert.deepEqual(predecessor(dataset, state), { screen: 'camera' });
  state.screen = 'camera';
  assert.deepEqual(predecessor(dataset, state), { screen: 'question', qId: last });
  assert.ok(PROGRESS.questionBase + PROGRESS.questionBand <= PROGRESS.camera + 2 && PROGRESS.camera < PROGRESS.controls && PROGRESS.controls < PROGRESS.shape);
  assert.ok(SCREENS.includes('camera') && SCREENS.includes('controls'));
});

test('no player character skips the Controls page; a side-scroller narrows it to two', () => {
  const idle = answered('sim_tycoon_idle_game');
  assert.equal(idle.design.camera, 'no-character', 'the best guess');
  assert.equal(nextDesignStep(dataset, idle).screen, 'camera', 'the camera is still asked');
  idle.design.confirmed.camera = true;
  idle.design.confirmed.win = true;
  assert.equal(nextDesignStep(dataset, idle).screen, 'shape', 'nothing to ask on Controls');
  assert.equal(recordFromState(idle).controls, 'ui-only');
  idle.screen = 'win';
  assert.deepEqual(predecessor(dataset, idle, lib), { screen: 'camera' }, 'and Back skips it too');

  const r = applyDefaults({ ...emptyRecord(), gameTypeKey: 'platforming_deathrun_obby', camera: 'side-on', controls: 'move-and-look' }, lib);
  assert.equal(r.controls, 'left-right-jump', 'a control that does not fit the camera gives way');
  assert.deepEqual(missingSteps({ ...r, confirmed: { ...r.confirmed, camera: true } }, dataset, lib).filter((m) => m.field === 'controls').length, 1, 'two fit, so Controls asks');
});

test('a design whose How it plays is already confirmed is not asked again, and gets the best guesses', () => {
  const r = applyDefaults({ ...emptyRecord(), gameTypeKey: 'sports_circuit_racing', confirmed: { ...emptyRecord().confirmed, shape: true } }, lib);
  assert.ok(!missingSteps(r, dataset).some((m) => m.screen === 'camera' || m.screen === 'controls'));
  assert.equal(r.camera, 'over-the-shoulder');
  assert.equal(r.controls, 'drive');
});

test('links carry camera and controls, and refuse a camera that does not exist or controls that do not fit', () => {
  const record = applyDefaults({ ...emptyRecord(), gameTypeKey: 'social_roleplay_social_hangout', brandKey: 'original', camera: 'top-down', controls: 'click-to-move' }, lib);
  record.confirmed.camera = true;
  const back = recordFromQuery(`?${recordToQuery(record)}`, { dataset, lib });
  assert.deepEqual(back.ignored, []);
  assert.equal(back.record.camera, 'top-down');
  assert.equal(back.record.controls, 'click-to-move');
  assert.equal(back.record.confirmed.camera, true);
  assert.equal(back.record.confirmed.controls, false);
  const bad = recordFromQuery('from=guided&gameTypeKey=combat_box_fights&camera=drone&controls=telepathy', { dataset, lib });
  assert.deepEqual(bad.ignored, ['camera=drone', 'controls=telepathy']);
  const misfit = recordFromQuery('from=guided&gameTypeKey=platforming_deathrun_obby&camera=side-on&controls=click-to-move', { dataset, lib });
  assert.equal(misfit.record.camera, 'side-on');
  assert.equal(misfit.record.controls, null);
  assert.deepEqual(misfit.ignored, ['controls=click-to-move']);
});

test('the design document and the PDF carry both answers', () => {
  const record = applyDefaults({ ...emptyRecord(), gameTypeKey: 'platforming_precision_platformer', brandKey: 'original', setting: 'suburbs', experienceLevel: 'some', confirmed: { ...emptyRecord().confirmed, shape: true, tone: true } }, lib);
  const doc = buildGddDocument({ dataset, lib, record, edits: {}, authored: {}, signoff: null });
  const text = JSON.stringify(doc);
  assert.match(text, /\["Camera","Side-scroller"\]/);
  assert.match(text, /\["Controls","Left, right, jump"\]/);
  const pdf = Buffer.from(renderGddPdf(doc, {})).toString('latin1');
  assert.ok(pdf.includes('Side-scroller') && pdf.includes('Left, right, jump'), 'the PDF has both');
});

test('the AI chat may set camera and controls, and refuses controls that do not fit', async () => {
  const context = await loadChatContext(path.join(root, 'public'));
  const record = { ...emptyRecord(), gameTypeKey: 'combat_box_fights', brandKey: 'original' };
  const ok = applyModelSet(context, record, { camera: 'first-person', controls: 'move-and-look' });
  assert.deepEqual(ok.refused, []);
  assert.equal(ok.record.camera, 'first-person');
  const misfit = applyModelSet(context, { ...record, gameTypeKey: 'platforming_deathrun_obby' }, { camera: 'side-on', controls: 'drive' });
  assert.equal(misfit.record.controls, null);
  assert.equal(misfit.refused.length, 1);
  const prompt = buildSystemPrompt(context, record);
  for (const id of [...Object.keys(VALUE_LABELS.camera), ...Object.keys(VALUE_LABELS.controls)]) assert.ok(prompt.includes(`${id}: `), `the prompt lists ${id}`);
});

test('the screens: one-line questions, picture tiles with the best guess, six cards on How it plays, every icon on disk', async () => {
  for (const screen of Object.values(PLAY_SCREENS)) {
    assert.ok(screen.title.length <= 40, `${screen.title} fits on one line`);
    for (const id of Object.keys(VALUE_LABELS[screen.field])) assert.ok(screen.lines[id], `${screen.field} ${id} has its line`);
  }
  const play = await read('public/js/guide/screens/play.js');
  assert.match(play, /pageTitle\(screen\.title, \{ className: 'is-oneline' \}\)/);
  assert.match(play, /'Best guess'/);
  assert.match(play, /controlsFor\(d\.camera, lib, state\.gameTypeKey\)/, 'Controls shows only what fits the camera and the type');
  assert.match(play, /camerasFor\(lib, state\.gameTypeKey\)/, 'Camera shows only what suits the type');
  assert.match(play, /actions\.choosePlay\(field, o\.id\)/);
  const shape = await read('public/js/guide/screens/shape.js');
  assert.match(shape, /\[\.\.\.SHAPE_FIELDS, \.\.\.PLAY_FIELDS\]/);
  assert.match(shape, /only: field === 'controls' \? controlsFor\(d\.camera, lib, state\.gameTypeKey\) : field === 'camera' \? camerasFor\(lib, state\.gameTypeKey\) : field === 'win' \? winsFor\(lib, state\.gameTypeKey, d\) : null/);
  assert.match(shape, /these seven/);
  const css = await read('public/css/guide.css');
  assert.match(css, /\.g-shape-row\.g-shape-row-7 \{ grid-template-columns: repeat\(7, minmax\(0, 1fr\)\);/);
  assert.match(css, /max-width: 900px\) \{ \.g-shape-row\.g-shape-row-7 \{ grid-template-columns: repeat\(4,/);
  for (const field of PLAY_FIELDS) {
    for (const value of Object.keys(VALUE_LABELS[field])) {
      for (const suffix of ['', '.mask-dark', '.mask-main', '.mask-light']) {
        await access(path.join(root, 'public', shapeIconPath(field, value).replace(/\.webp$/, `${suffix}.webp`).replace(/^\//, '')));
      }
    }
  }
  const signoff = await read('public/js/guide/screens/signoff.js');
  assert.match(signoff, /'session', 'camera', 'controls', 'win']/, 'the document page lists them under How it plays, with Change');
});
