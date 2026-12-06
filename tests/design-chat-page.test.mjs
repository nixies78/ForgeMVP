/**
 * Tests for the AI design chat page's pure parts (public/js/design-chat.js): the "Your design" rail model,
 * the open-questions list, the hand-over to the guide, and how the server's answers and errors are read.
 *
 * The page itself (the DOM half of the same file) is checked in the browser; everything it shows is
 * computed by the functions tested here.
 *
 * Run:  node tests/design-chat-page.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import {
  RAIL_FIELDS,
  railModel,
  openQuestions,
  chatComplete,
  questionProgress,
  handoverRecord,
  handoverHref,
  greeting,
  apiMessages,
  readResponse,
  errorNotice,
  normaliseRecord,
  readSaved,
  writeSaved,
  MAX_MESSAGES
} from '../public/js/design-chat.js';
import { emptyRecord, recordFromQuery, offeredIds } from '../public/js/design-record.js';
import { loadLibrary } from '../public/js/gdd-library.js';
import { parseData } from '../public/js/guide/data.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const ctx = { lib, dataset };

/** A record the chat has filled completely for Prop Hunt. */
function fullRecord() {
  const r = emptyRecord();
  r.gameTypeKey = 'party_prop_hunt';
  r.brandKey = 'original';
  r.setting = 'haunted-house';
  r.tone = 'dry-and-deadpan';
  r.players = 'a-few-against-many';
  r.playerCount = '5-10';
  r.world = 'rooms-and-corridors';
  r.session = '5-15-minutes';
  r.experienceLevel = 'beginner';
  r.answers = dataset.gameTypes.party_prop_hunt.questions.map((q) => ({ qId: q.id, optionValue: q.options[0].value }));
  return r;
}

/* The flags that are on; how it is won and how it looks (2026-12-06) add flags that stay off until the creator picks. */
const trueKeys = (c) => Object.keys(c).filter((k) => c[k]);

test('an empty record: every slot reads Not set, the game type is the one open question', () => {
  const model = railModel(emptyRecord(), ctx);
  assert.deepEqual(model.slots.map((s) => s.field), RAIL_FIELDS);
  assert.deepEqual(model.slots.map((s) => s.label), [
    'Game type', 'Setting', 'Tone', 'Who plays against whom', 'How many players', 'The shape of the world',
    'How long a session lasts', 'Your UEFN experience'
  ]);
  assert.ok(model.slots.every((s) => s.empty && s.value === 'Not set'));
  assert.equal(model.questions, null);
  assert.deepEqual(model.open.map((o) => o.field), ['gameTypeKey']);
  assert.equal(model.ready, false);
  assert.equal(model.state, 'Draft');
});

test('slots show library and value labels, not slugs', () => {
  const model = railModel(fullRecord(), ctx);
  const value = Object.fromEntries(model.slots.map((s) => [s.field, s.value]));
  assert.equal(value.gameTypeKey, 'Prop Hunt');
  assert.equal(value.setting, lib.setting['haunted-house'].label);
  assert.equal(value.tone, 'Dry and deadpan');
  assert.equal(value.players, 'A few against many');
  assert.equal(value.playerCount, '5–10 players');
  assert.equal(value.world, 'Rooms and corridors');
  assert.equal(value.session, '5–15 minutes');
  assert.equal(value.experienceLevel, 'Complete beginner');
  assert.equal(model.state, 'Ready');
  assert.deepEqual(model.open, []);
});

test('the setting slot becomes the Brand when a real brand is chosen', () => {
  const r = fullRecord();
  r.brandKey = 'lego';
  r.setting = null;
  const slot = railModel(r, ctx).slots.find((s) => s.field === 'setting');
  assert.equal(slot.label, 'Brand');
  assert.equal(slot.value, 'LEGO');
  assert.equal(slot.empty, false);
  /* the brand rules are the guide's to show, so they are not an open question here */
  assert.deepEqual(openQuestions(r, dataset), []);
});

test('the game type questions count from the catalogue', () => {
  const r = fullRecord();
  const total = dataset.gameTypes.party_prop_hunt.questions.length;
  assert.deepEqual(questionProgress(r, dataset), { answered: total, total });
  r.answers = r.answers.slice(1);
  assert.deepEqual(questionProgress(r, dataset), { answered: total - 1, total });
  const open = openQuestions(r, dataset);
  assert.equal(open.length, 1);
  assert.equal(open[0].field, 'answers');
  assert.equal(open[0].text, dataset.gameTypes.party_prop_hunt.questions[0].prompt);
});

test('open questions ignore the shape and tone confirmations, but list missing shape values in words', () => {
  const r = fullRecord();
  assert.equal(r.confirmed.shape, false);
  assert.equal(r.confirmed.tone, false);
  assert.ok(chatComplete(r, dataset), 'unconfirmed shape and tone are not open in the chat');
  r.world = null;
  r.session = null;
  r.tone = null;
  r.brandKey = null;
  const open = openQuestions(r, dataset);
  assert.deepEqual(open.map((o) => o.field), ['world', 'session', 'brandKey', 'tone']);
  assert.deepEqual(open.map((o) => o.text).slice(0, 2), ['The shape of the world', 'How long a session lasts']);
  assert.ok(open.every((o) => typeof o.text === 'string' && o.text && !o.text.includes('_')));
  assert.equal(chatComplete(r, dataset), false);
});

test('the server can declare the design ready', () => {
  const r = emptyRecord();
  r.gameTypeKey = 'party_prop_hunt';
  assert.equal(railModel(r, ctx).ready, false);
  assert.equal(railModel(r, { ...ctx, serverReady: true }).ready, true);
  /* but not before the data is loaded */
  assert.equal(railModel(r, { lib: null, dataset: null, serverReady: true }).ready, false);
});

test('the hand-over marks the record as the chat\'s and confirms what the conversation set', () => {
  const r = fullRecord();
  const out = handoverRecord(r);
  assert.equal(out.source, 'chat');
  assert.deepEqual(trueKeys(out.confirmed), ['shape', 'tone']);
  assert.equal(r.source, 'guided', 'the page\'s own record is not changed');

  const partial = fullRecord();
  partial.session = null;
  partial.tone = null;
  assert.deepEqual(trueKeys(handoverRecord(partial).confirmed), []);
});

test('the hand-over link goes to the guide and reads back as the same record', () => {
  const href = handoverHref(fullRecord());
  assert.match(href, /^index\.html\?from=chat&.*#\/next$/);
  const query = href.slice('index.html'.length, href.indexOf('#'));
  const { record, ignored } = recordFromQuery(query, { dataset, lib });
  assert.deepEqual(ignored, []);
  assert.equal(record.source, 'chat');
  assert.equal(record.gameTypeKey, 'party_prop_hunt');
  assert.equal(record.setting, 'haunted-house');
  assert.equal(record.tone, 'dry-and-deadpan');
  assert.equal(record.experienceLevel, 'beginner');
  assert.deepEqual(trueKeys(record.confirmed), ['shape', 'tone']);
  assert.equal(record.answers.length, dataset.gameTypes.party_prop_hunt.questions.length);
});

test('the greeting offers only the game types the library can build', () => {
  const g = greeting({ lib, dataset });
  assert.equal(g.kind, 'assistant');
  assert.match(g.text, /Fortnite/);
  assert.match(g.text, /What kind of game/);
  const ids = offeredIds(lib, { dataset }).gameTypes;
  const expected = Object.values(lib.gameType).filter((e) => ids.has(e.id)).map((e) => e.label);
  assert.deepEqual(g.chips, expected);
  assert.ok(g.chips.includes('Prop Hunt'));
  /* without data there is still a greeting, just no chips */
  assert.deepEqual(greeting({}).chips, []);
});

test('messages for the server: user and assistant turns only, the last 40', () => {
  const log = [{ kind: 'assistant', text: 'hi', chips: ['A'] }, { kind: 'notice', text: 'oops' }];
  for (let i = 0; i < 50; i += 1) log.push({ kind: i % 2 ? 'assistant' : 'user', text: `m${i}` });
  const out = apiMessages(log);
  assert.equal(out.length, MAX_MESSAGES);
  assert.deepEqual(out[out.length - 1], { role: 'assistant', content: 'm49' });
  assert.ok(out.every((m) => (m.role === 'user' || m.role === 'assistant') && Object.keys(m).length === 2));
  assert.deepEqual(apiMessages([{ kind: 'notice', text: 'x' }]), []);
});

test('a good answer is read, with its record normalised and its chips capped', () => {
  const res = readResponse(200, {
    reply: '  Got it.\nNext question?  ',
    record: { gameTypeKey: 'party_prop_hunt', evil: '<script>', answers: [{ qId: 'hide_time', optionValue: 'yes' }, 'junk'] },
    quickReplies: ['One', 'Two', '', 3, 'Three', 'Four', 'Five', 'Six', 'Seven'],
    ready: 'yes',
    offTopic: true
  });
  assert.equal(res.ok, true);
  assert.equal(res.reply, 'Got it.\nNext question?');
  assert.equal(res.record.gameTypeKey, 'party_prop_hunt');
  assert.equal('evil' in res.record, false);
  assert.deepEqual(res.record.answers, [{ qId: 'hide_time', optionValue: 'yes' }]);
  assert.deepEqual(trueKeys(res.record.confirmed), []);
  assert.deepEqual(res.quickReplies, ['One', 'Two', 'Three', 'Four', 'Five', 'Six']);
  assert.equal(res.ready, false, 'only a real true counts');
  assert.equal(res.offTopic, true);
  assert.equal(readResponse(200, { reply: 'ok' }).record, null, 'no record: keep the current one');
});

test('errors become notices, and a 200 without a reply is an error', () => {
  for (const [status, body] of [[404, null], [503, { error: 'no key' }], [500, { error: 'model failed' }], [200, {}], [200, { reply: '   ' }], [200, null]]) {
    const res = readResponse(status, body);
    assert.equal(res.ok, false, `${status} ${JSON.stringify(body)}`);
    assert.ok(res.notice.length > 10);
  }
  assert.match(errorNotice(503, { error: 'x' }), /no AI key/);
  assert.match(errorNotice(404, null), /isn't available/);
  assert.match(errorNotice(500, { error: 'model failed' }), /model failed/);
  assert.match(errorNotice(502, null), /HTTP 502/);
  assert.match(errorNotice(0, null), /couldn't reach/);
  assert.match(errorNotice(0, null, { timedOut: true }), /too long/);
});

test('normaliseRecord keeps the record\'s own shape whatever it is given', () => {
  assert.deepEqual(normaliseRecord(null), emptyRecord());
  assert.deepEqual(normaliseRecord('nope'), emptyRecord());
  const r = normaliseRecord({ playerCount: 1, source: 'hacker', brandRulesAccepted: 'true', name: 7, tone: { a: 1 } });
  assert.equal(r.playerCount, '1');
  assert.equal(r.source, 'guided');
  assert.equal(r.brandRulesAccepted, false);
  assert.equal(r.name, '');
  assert.equal(r.tone, null);
});

test('the saved conversation round-trips, and a damaged one is refused', () => {
  const chat = { log: [greeting({ lib, dataset }), { kind: 'user', text: 'Prop Hunt', chips: [] }, { kind: 'notice', text: 'x', chips: [], retry: true }], record: fullRecord(), ready: true };
  const back = readSaved(writeSaved(chat));
  assert.deepEqual(back.log, chat.log);
  assert.deepEqual(back.record, chat.record);
  assert.equal(back.ready, true);
  assert.equal(readSaved('not json'), null);
  assert.equal(readSaved(JSON.stringify({ v: 2, log: [] })), null);
  assert.equal(readSaved(JSON.stringify({ v: 1, log: [] })), null);
  assert.equal(readSaved(null), null);
});
