/**
 * Which cameras and controls suit each game type (2026-12-06, Edward: "go through all the games and have a logic of
 * ones that will suit ... an auto runner and a drive or a fly wouldn't really suit" a tycoon).
 *
 * play-defaults.json gives all 97 game types allowedCameras and allowedControls, drafted. Checks the lists are
 * complete and sound (every allowed camera leaves a control, the best guess is always allowed), that the Camera
 * page, the Controls page, How it plays, links and the AI chat all offer or accept only what suits the type, and
 * that the randomiser is untouched.
 *
 * Run:  node tests/play-rules.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { loadLibrary } from '../public/js/gdd-library.js';
import { emptyRecord, applyDefaults, VALUE_LABELS, CONTROLS_FOR_CAMERA, camerasFor, controlsFor, fitCamera, recordFromQuery, recordToQuery } from '../public/js/design-record.js';
import { parseData } from '../public/js/guide/data.js';
import { createState, nextDesignStep, predecessor, applyRecordToState } from '../public/js/guide/state.js';
import { loadChatContext, applyModelSet, buildSystemPrompt } from '../server/design-chat.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const read = (rel) => readFile(path.join(root, rel), 'utf8');

const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const raw = await readJson('public/data/library/play-defaults.json');
const CAMERAS = Object.keys(VALUE_LABELS.camera);
const CONTROLS = Object.keys(VALUE_LABELS.controls);

/** Every control a game type can end up with, across its cameras. */
const everyControl = (key) => new Set(camerasFor(lib, key).flatMap((c) => controlsFor(c, lib, key)));

function answered(key, design = {}) {
  const state = createState(dataset, {});
  const record = applyDefaults({ ...emptyRecord(), gameTypeKey: key, ...design }, lib);
  record.answers = (dataset.gameTypes[key].questions || []).map((q) => ({ qId: q.id, optionValue: q.options[0].value }));
  applyRecordToState(state, record, dataset);
  return state;
}

test('every game type has allowed cameras and controls, drafted, and they hold together', () => {
  assert.equal(raw.source, 'drafted');
  assert.equal(raw.reviewed, false);
  const keys = Object.keys(dataset.gameTypes);
  assert.equal(keys.length, 97);
  for (const key of keys) {
    const e = raw.entries[key];
    assert.ok(e, key);
    assert.ok(e.allowedCameras.length >= 1 && e.allowedControls.length >= 1, key);
    for (const c of e.allowedCameras) assert.ok(CAMERAS.includes(c), `${key}: camera ${c}`);
    for (const c of e.allowedControls) assert.ok(CONTROLS.includes(c), `${key}: control ${c}`);
    /* No fallback needed: every allowed camera leaves at least one allowed control that fits it. */
    for (const cam of e.allowedCameras) assert.ok(CONTROLS_FOR_CAMERA[cam].some((c) => e.allowedControls.includes(c)), `${key}: ${cam} leaves a control`);
    /* The best guess is always one of the choices. */
    assert.ok(camerasFor(lib, key).includes(e.camera), `${key}: best-guess camera ${e.camera} is allowed`);
    assert.ok(controlsFor(e.camera, lib, key).includes(e.controls), `${key}: best-guess controls ${e.controls} are allowed`);
  }
  for (const cat of new Set(keys.map((k) => dataset.gameTypes[k].category))) assert.ok(raw.categoryRules[cat], `category rule for ${cat}`);
});

test('the rules Edward named: a tycoon, a runner, racing, a precision platformer, trivia and idle games', () => {
  assert.deepEqual(controlsFor('over-the-shoulder', lib, 'sim_tycoon_tycoon'), ['move-and-look', 'click-to-move'], 'the tycoon in his screenshot: no auto-runner, no drive or fly');
  for (const key of Object.keys(dataset.gameTypes).filter((k) => dataset.gameTypes[k].category === 'sim_tycoon' && k !== 'sim_tycoon_vehicle_simulator')) {
    assert.ok(!everyControl(key).has('auto-run') && !everyControl(key).has('drive'), `${key}: no auto-runner, no driving`);
  }
  assert.deepEqual([...everyControl('platforming_runner')], ['auto-run']);
  for (const key of ['sports_circuit_racing', 'sports_time_trial', 'sports_racing_flight_boat_racing', 'sim_tycoon_vehicle_simulator']) assert.deepEqual([...everyControl(key)], ['drive'], key);
  assert.ok(camerasFor(lib, 'platforming_precision_platformer').includes('side-on'));
  assert.deepEqual(controlsFor('side-on', lib, 'platforming_precision_platformer'), ['left-right-jump']);
  assert.ok(everyControl('party_minigames_trivia_quiz').has('ui-only'));
  assert.ok(!camerasFor(lib, 'party_minigames_trivia_quiz').includes('first-person'));
  assert.ok(camerasFor(lib, 'sim_tycoon_idle_game').includes('no-character'));
  assert.ok(!camerasFor(lib, 'combat_box_fights').includes('no-character'), 'a shooter always has a player');
  assert.ok(!everyControl('combat_box_fights').has('ui-only'));
  /* Without a game type, only the camera decides, as before. */
  assert.deepEqual(camerasFor(), CAMERAS);
  assert.deepEqual(controlsFor('over-the-shoulder'), CONTROLS_FOR_CAMERA['over-the-shoulder']);
});

test('a camera or controls that do not suit the game type give way to the best guess', () => {
  assert.equal(fitCamera('side-on', 'over-the-shoulder', lib, 'combat_box_fights'), 'over-the-shoulder');
  const r = applyDefaults({ ...emptyRecord(), gameTypeKey: 'sim_tycoon_tycoon', camera: 'over-the-shoulder', controls: 'auto-run' }, lib);
  assert.equal(r.controls, 'move-and-look');
  const s = applyDefaults({ ...emptyRecord(), gameTypeKey: 'combat_box_fights', camera: 'no-character' }, lib);
  assert.equal(s.camera, 'over-the-shoulder');
});

test('the flow skips a page with only one choice, and Back skips it too', () => {
  /* Racing: two cameras, one control. Camera is asked, Controls is not. */
  const race = answered('sports_circuit_racing');
  assert.equal(nextDesignStep(dataset, race, lib).screen, 'camera');
  race.design.confirmed.camera = true;
  /* How you win (2026-12-06) is the page after Controls, so it is the next one here; Back from it skips Controls too. */
  assert.equal(nextDesignStep(dataset, race, lib).screen, 'win');
  race.design.confirmed.win = true;
  assert.equal(nextDesignStep(dataset, race, lib).screen, 'shape');
  race.screen = 'win';
  assert.deepEqual(predecessor(dataset, race, lib), { screen: 'camera' });

  /* A stunt course: one camera, one control. Neither page is asked; Back from How it plays goes to the questions. */
  const stunt = answered('platforming_stunt_trick_course');
  stunt.design.confirmed.win = true;
  assert.equal(nextDesignStep(dataset, stunt, lib).screen, 'shape');
  stunt.screen = 'win';
  const back = predecessor(dataset, stunt, lib);
  const questions = dataset.gameTypes.platforming_stunt_trick_course.questions || [];
  assert.deepEqual(back, questions.length ? { screen: 'question', qId: stunt.answers[stunt.answers.length - 1].qId } : { screen: 'gametype' });

  /* The tycoon: both asked. */
  const tycoon = answered('sim_tycoon_tycoon');
  assert.equal(nextDesignStep(dataset, tycoon, lib).screen, 'camera');
  tycoon.design.confirmed.camera = true;
  assert.equal(nextDesignStep(dataset, tycoon, lib).screen, 'controls');
});

test('links refuse a camera or controls the game type does not allow', () => {
  const camera = recordFromQuery('from=guided&gameTypeKey=combat_box_fights&camera=side-on', { dataset, lib });
  assert.deepEqual(camera.ignored, ['camera=side-on']);
  assert.equal(camera.record.camera, null);
  const controls = recordFromQuery('from=guided&gameTypeKey=sim_tycoon_tycoon&camera=over-the-shoulder&controls=auto-run', { dataset, lib });
  assert.deepEqual(controls.ignored, ['controls=auto-run']);
  const noCamera = recordFromQuery('from=guided&gameTypeKey=sim_tycoon_tycoon&controls=drive', { dataset, lib });
  assert.deepEqual(noCamera.ignored, ['controls=drive']);
  const good = applyDefaults({ ...emptyRecord(), gameTypeKey: 'sim_tycoon_tycoon', brandKey: 'original', camera: 'top-down', controls: 'click-to-move' }, lib);
  const back = recordFromQuery(`?${recordToQuery(good)}`, { dataset, lib });
  assert.deepEqual(back.ignored, []);
  assert.equal(back.record.controls, 'click-to-move');
});

test('the AI chat refuses a camera or controls the game type does not allow, and is told what suits', async () => {
  const context = await loadChatContext(path.join(root, 'public'));
  const record = { ...emptyRecord(), gameTypeKey: 'sim_tycoon_tycoon', brandKey: 'original' };
  const runner = applyModelSet(context, record, { camera: 'over-the-shoulder', controls: 'auto-run' });
  assert.equal(runner.record.controls, null);
  assert.equal(runner.refused.length, 1);
  const side = applyModelSet(context, record, { camera: 'side-on' });
  assert.equal(side.record.camera, null);
  assert.equal(side.refused.length, 1);
  const ok = applyModelSet(context, record, { camera: 'top-down', controls: 'click-to-move' });
  assert.deepEqual(ok.refused, []);
  const prompt = buildSystemPrompt(context, record);
  assert.match(prompt, /camera: over-the-shoulder, first-person, top-down, isometric, no-character|camera: first-person, over-the-shoulder, top-down, isometric, no-character/);
  assert.match(prompt, /controls: move-and-look, click-to-move, ui-only/);
});

test('the pages and How it plays read the game type, and the randomiser does not', async () => {
  const play = await read('public/js/guide/screens/play.js');
  assert.match(play, /camerasFor\(lib, state\.gameTypeKey\)/);
  assert.match(play, /controlsFor\(d\.camera, lib, state\.gameTypeKey\)/);
  const shape = await read('public/js/guide/screens/shape.js');
  assert.match(shape, /field === 'camera' \? camerasFor\(lib, state\.gameTypeKey\)/);
  for (const file of ['public/js/randomise-page.js', 'public/concepts/randomiser-1-slots/randomiser.js']) {
    const text = await read(file);
    assert.ok(!/allowedCameras|allowedControls|camerasFor/.test(text), `${file} untouched`);
  }
  const review = await read('support/camera-controls-review.md');
  for (const key of Object.keys(dataset.gameTypes)) assert.ok(review.includes(key), `review sheet lists ${key}`);
});
