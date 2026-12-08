/**
 * The Randomiser's go (2026-12-08): every answer is filled for the rolled game, the skipped pages count as guesses,
 * and the guide lands on the Game logic question, with and without the AI. See public/js/guide/quick-fill.js.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { loadLibrary } from '../public/js/gdd-library.js';
import { applyDefaults, emptyRecord, offeredIds } from '../public/js/design-record.js';
import { parseData } from '../public/js/guide/data.js';
import { applyRecordToState, createState, nextDesignStep, recordFromState } from '../public/js/guide/state.js';
import { bestGuessAnswers, mergeAiRecord, settleAsGuesses } from '../public/js/guide/quick-fill.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const offered = offeredIds(lib, { dataset });

function spun(gameTypeKey) {
  const r = emptyRecord();
  r.source = 'randomiser';
  r.gameTypeKey = gameTypeKey;
  r.brandKey = 'original';
  r.setting = [...offered.settings][0] || null;
  r.tone = [...offered.tones][0] || null;
  r.confirmed.tone = true;
  applyDefaults(r, lib);
  r.confirmed.shape = false;
  return r;
}

const keysWithQuestions = Object.keys(dataset.gameTypes).filter((k) => (dataset.gameTypes[k].questions || []).length);

test('the rules fill answers every question of the game type, and only those not answered', () => {
  assert.ok(keysWithQuestions.length >= 10);
  for (const key of keysWithQuestions) {
    const r = spun(key);
    const picked = bestGuessAnswers(dataset, r);
    const asked = (dataset.gameTypes[key].questions || []).filter((q) => !q.answered_by);
    assert.equal(picked.length, asked.length, key);
    for (const a of picked) assert.ok(asked.find((q) => q.id === a.qId).options.some((o) => o.value === a.optionValue));
    r.answers = picked;
    assert.deepEqual(bestGuessAnswers(dataset, r), [], 'nothing left to fill');
  }
});

test('the AI record fills only what the spin did not set, and drops answers that are not options', () => {
  const key = keysWithQuestions[0];
  const r = spun(key);
  const q = dataset.gameTypes[key].questions.find((x) => !x.answered_by);
  const taken = mergeAiRecord(r, { gameTypeKey: 'other', tone: 'other', answers: [{ qId: q.id, optionValue: q.options[q.options.length - 1].value }, { qId: q.id + 'x', optionValue: 'nope' }], desc: 'A test idea.' }, dataset);
  assert.ok(taken >= 2);
  assert.equal(r.gameTypeKey, key);
  assert.notEqual(r.tone, 'other');
  assert.equal(r.answers.length, 1);
  assert.equal(r.answers[0].optionValue, q.options[q.options.length - 1].value);
  assert.equal(r.desc, 'A test idea.');
  assert.equal(mergeAiRecord(r, null, dataset), 0);
});

test('with and without the AI, the hand-over lands on the Game logic question with everything else filled', () => {
  for (const withAi of [false, true]) {
    for (const key of Object.keys(dataset.gameTypes).slice(0, 40)) {
      let r = spun(key);
      if (withAi) mergeAiRecord(r, { desc: 'AI idea.' }, dataset);
      r.answers = [...r.answers, ...bestGuessAnswers(dataset, r)];
      r = applyDefaults(r, lib);
      r.experienceLevel = 'beginner';
      r.name = 'A Name';
      settleAsGuesses(r);
      const state = createState();
      applyRecordToState(state, r, dataset);
      state.design.nameAsked = true;
      assert.equal(nextDesignStep(dataset, state, lib).screen, 'logic', `${key} ${withAi ? 'with' : 'without'} AI`);
      state.design.confirmed.logicBy = true;
      assert.equal(nextDesignStep(dataset, state, lib).screen, 'assets');
      state.design.confirmed.assetsBy = true;
      assert.equal(nextDesignStep(dataset, state, lib).screen, 'business');
      assert.ok(!(recordFromState(state).sure || {}).answers, 'answers stay guesses');
    }
  }
});
