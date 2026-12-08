/**
 * Tests for the design record (public/js/design-record.js), the document model (public/js/gdd-document.js)
 * and the guide's use of them (public/js/guide/state.js).
 *
 * The promise under test: the questions, the randomiser and the chat all fill the same record, and the
 * same record always makes the same game design document, whichever tool filled it.
 *
 * Run:  node tests/design-record.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { parseData } from '../public/js/guide/data.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import {
  emptyRecord, applyDefaults, missingSteps, nextStep, readyToSign, recordToQuery, recordFromQuery, offeredIds, guideAnswers
} from '../public/js/design-record.js';
import { buildGddDocument, EDITABLE } from '../public/js/gdd-document.js';
import { createState, recordFromState, applyRecordToState, nextDesignStep, predecessor } from '../public/js/guide/state.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));

/** A complete Prop Hunt record, as any of the three tools could leave it. */
function propHunt(extra = {}) {
  return applyDefaults({
    ...emptyRecord(),
    gameTypeKey: 'party_prop_hunt', brandKey: 'original', setting: 'haunted-house', tone: 'tense-then-sudden',
    answers: [{ qId: 'hide_time', optionValue: 'yes' }, { qId: 'seeker_weapon', optionValue: 'melee' }, { qId: 'instructions', optionValue: 'no' }],
    experienceLevel: 'beginner', name: 'Dust Sheets', confirmed: { shape: true, tone: true, team: false, timeAvailable: false, logicBy: false, assetsBy: false }, ...extra
  }, lib);
}

test('an empty record starts at the gameplay question route, and steps follow the guided order', () => {
  assert.deepEqual(nextStep(emptyRecord(), dataset), { screen: 'route', qId: null });
  const r = applyDefaults({ ...emptyRecord(), gameTypeKey: 'party_prop_hunt' }, lib);
  assert.deepEqual(missingSteps(r, dataset).map((m) => m.screen), ['question', 'question', 'question', 'camera', 'controls', 'shape', 'brand', 'setting', 'tone', 'experience']);
});

test('defaults fill the shape and tone but never overwrite a choice', () => {
  const r = applyDefaults({ ...emptyRecord(), gameTypeKey: 'party_prop_hunt', world: 'one-arena' }, lib);
  assert.equal(r.players, 'a-few-against-many');
  assert.equal(r.world, 'one-arena', 'the creator\'s world is kept');
  assert.equal(r.tone, lib.gameType.party_prop_hunt.parts.defaults.tone);
  assert.ok(missingSteps(r, dataset).some((m) => m.field === 'shape'), 'defaults still need confirming');
});

test('a brand game skips the setting but needs its rules accepted', () => {
  const r = propHunt({ brandKey: 'lego', setting: null });
  assert.deepEqual(missingSteps(r, dataset).map((m) => m.field), ['brandRulesAccepted']);
  assert.equal(missingSteps({ ...r, brandRulesAccepted: true }, dataset).length, 0);
});

test('a complete record goes to the sign-off page, and needs a name to sign', () => {
  assert.deepEqual(nextStep(propHunt(), dataset), { screen: 'signoff' });
  assert.equal(readyToSign(propHunt(), dataset), true);
  assert.equal(readyToSign(propHunt({ name: '  ' }), dataset), false);
});

test('a record survives a hand-over link exactly, and junk in a link is refused', () => {
  const r = propHunt({ source: 'randomiser' });
  const back = recordFromQuery(`?${recordToQuery(r)}`, { dataset, lib });
  assert.deepEqual(back.ignored, []);
  for (const field of ['gameTypeKey', 'brandKey', 'setting', 'tone', 'players', 'playerCount', 'world', 'session', 'experienceLevel', 'name', 'source']) {
    assert.equal(back.record[field], r[field], field);
  }
  assert.deepEqual(back.record.answers, r.answers);
  assert.deepEqual(back.record.confirmed, { ...emptyRecord().confirmed, ...r.confirmed });
  const junk = recordFromQuery('?from=chat&gameTypeKey=nope&tone=tense-then-sudden&answers=x:y&world=the-moon', { dataset, lib });
  assert.equal(junk.record.gameTypeKey, null);
  assert.equal(junk.record.tone, 'tense-then-sudden');
  assert.equal(junk.ignored.length, 3);
  assert.equal(recordFromQuery('?play=x', { dataset, lib }).record, null, 'not a hand-over without from=');
});

test('only reviewed library entries are offered, and only catalogue game types', () => {
  const offered = offeredIds(lib, { dataset });
  for (const id of offered.gameTypes) assert.ok(dataset.gameTypes[id] && lib.gameType[id].status === 'reviewed', id);
  for (const id of offered.brands) assert.equal(lib.brand[id].status, 'reviewed', id);
  assert.ok(offeredIds(lib, { dataset, devMode: true }).brands.size >= offered.brands.size);
});

test('the same record makes the same document, whichever tool filled it', () => {
  const docs = ['guided', 'randomiser', 'chat'].map((source) => buildGddDocument({ dataset, lib, record: propHunt({ source }), date: '2026-12-01' }));
  const strip = (doc) => JSON.stringify({ ...doc, meta: { ...doc.meta, source: null } });
  assert.equal(strip(docs[0]), strip(docs[1]));
  assert.equal(strip(docs[1]), strip(docs[2]));
});

test('the document has every section, the device plan and the answers in its rules', () => {
  const doc = buildGddDocument({ dataset, lib, record: propHunt(), date: '2026-12-01' });
  assert.deepEqual(doc.sections.map((s) => s.id), ['summary', 'art', 'level', 'rules', 'architecture', 'systems', 'scope'] /* Art direction (2026-12-06) holds the colours and type the old Type and colour section did; Architecture (2026-12-08) comes before the device plan */);
  assert.equal(doc.cover.strapline, 'A Prop Hunt, set in a haunted house. Tense, then sudden.');
  const devices = doc.sections.find((s) => s.id === 'systems').blocks.find((b) => b.type === 'devices');
  assert.ok(devices.phases.flatMap((p) => p.devices).length > 3);
  const rules = doc.sections.find((s) => s.id === 'rules').blocks[0];
  assert.ok(rules.rows.some((r) => r[1] === 'Melee only'), 'answers appear in the rules of play');
  assert.deepEqual(doc.meta.missing, []);
  assert.equal(doc.meta.status, 'draft');
});

test('edits replace assembled text and are marked; authored answers are kept', () => {
  const doc = buildGddDocument({ dataset, lib, record: propHunt(), edits: { hook: 'My own hook.' }, authored: { audience: 'Friends on voice chat.' }, signoff: { signedBy: 'Ed', signedOn: '2026-12-01', version: 'v1' } });
  const hook = doc.sections[0].blocks.find((b) => b.editId === 'hook');
  assert.equal(hook.text, 'My own hook.');
  assert.equal(hook.edited, true);
  assert.equal(doc.sections[0].blocks.find((b) => b.type === 'question').text, 'Friends on voice chat.');
  assert.equal(doc.meta.status, 'signed');
  assert.equal(doc.meta.version, 'v1');
  assert.equal(doc.brief.hook, 'My own hook.', 'the brief carries the creator\'s hook too');
  assert.ok(Object.keys(EDITABLE).includes('hook'));
});

test('every offered combination of type, setting and tone builds a document', () => {
  const offered = offeredIds(lib, { dataset });
  let n = 0;
  for (const gameTypeKey of offered.gameTypes) {
    for (const setting of offered.settings) {
      for (const tone of offered.tones) {
        const record = applyDefaults({ ...emptyRecord(), gameTypeKey, brandKey: 'original', setting, tone, experienceLevel: 'some', name: 'x' }, lib);
        const doc = buildGddDocument({ dataset, lib, record });
        assert.deepEqual(doc.meta.missing, [], `${gameTypeKey}+${setting}+${tone}`);
        n++;
      }
    }
  }
  assert.ok(n > 100);
});

test('the guide session and the record convert both ways', () => {
  const state = createState(dataset);
  applyRecordToState(state, propHunt(), dataset);
  assert.equal(state.gameTypeKey, 'party_prop_hunt');
  assert.equal(state.answers.length, 3);
  assert.equal(state.answers[0].optionLabel, 'Yes, head-start', 'labels are rebuilt from the data');
  const back = recordFromState(state);
  assert.deepEqual(back.answers, propHunt().answers);
  assert.equal(back.setting, 'haunted-house');
  /* Named (it arrived with a name), so About you comes next: who is building it, then the logic and the assets, then the document. */
  assert.deepEqual(nextDesignStep(dataset, state), { screen: 'team', qId: null });
  state.design.confirmed.team = true;
  assert.deepEqual(nextDesignStep(dataset, state), { screen: 'logic', qId: null });
  state.design.confirmed.logicBy = true;
  assert.deepEqual(nextDesignStep(dataset, state), { screen: 'assets', qId: null });
  state.design.confirmed.assetsBy = true;
  /* Then the business case page, once (2026-12-07); passing it (accepting, skipping or generating the detailed document) goes on. */
  assert.deepEqual(nextDesignStep(dataset, state), { screen: 'business', qId: null });
  state.design.business = { done: true };
  assert.deepEqual(nextDesignStep(dataset, state), { screen: 'signoff' });
  assert.deepEqual(guideAnswers(dataset, back).map((a) => a.qId), ['hide_time', 'seeker_weapon', 'instructions']);
});

test('back from each record screen goes to the step before it', () => {
  const state = createState(dataset);
  applyRecordToState(state, propHunt(), dataset);
  const back = (screen) => {
    state.screen = screen;
    return predecessor(dataset, state).screen;
  };
  /* 2026-12-06: tone, name, About you (experience, team, logic, assets), then the document. */
  assert.equal(back('signoff'), 'assets', 'the design document comes after the assets');
  assert.equal(back('assets'), 'logic');
  assert.equal(back('logic'), 'team');
  assert.equal(back('team'), 'experience');
  assert.equal(back('experience'), 'name');
  assert.equal(back('name'), 'tone');
  assert.equal(back('tone'), 'setting');
  assert.equal(back('setting'), 'brand');
  assert.equal(back('brand'), 'shape');
  state.brandKey = 'lego';
  assert.equal(back('tone'), 'restriction', 'a brand game came to the tone from its usage rules');
});
