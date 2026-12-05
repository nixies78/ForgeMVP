/**
 * Tests for keeping the game in progress across a reload (public/js/guide/session-keep.js). A reload used to drop
 * the creator on the home screen with every answer gone.
 *
 * Run:  node tests/guide-session.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { saveSession, restoreSession, SESSION_KEY } from '../public/js/guide/session-keep.js';
import { createState } from '../public/js/guide/state.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = JSON.parse(await readFile(path.join(root, 'public/data/uefn_device_logic.json'), 'utf8'));
const dataset = { gameTypes: raw.game_types, gameCategories: raw.meta.game_categories };

function memory() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
}

const answer = { qId: 'size', qPrompt: 'What team size?', optionValue: '1v1', optionLabel: '1v1' };

test('a game partway through the questions comes back after a reload', () => {
  const storage = memory();
  const before = createState(dataset);
  Object.assign(before, { screen: 'question', categoryKey: 'combat', gameTypeKey: 'combat_box_fights', qId: 'materials', answers: [answer] });
  before.design.team = 'teams';
  assert.ok(saveSession(storage, before));

  const after = createState(dataset);
  assert.ok(restoreSession(storage, after, dataset));
  assert.equal(after.gameTypeKey, 'combat_box_fights');
  assert.equal(after.categoryKey, 'combat');
  assert.equal(after.qId, 'materials');
  assert.deepEqual(after.answers, [answer]);
  assert.equal(after.design.team, 'teams');
  assert.equal(after.screen, 'home', 'the screen itself comes from the address, not from storage');
});

test('a category picked before any game type comes back too', () => {
  const storage = memory();
  const before = createState(dataset);
  before.categoryKey = 'sim_tycoon';
  saveSession(storage, before);
  const after = createState(dataset);
  assert.ok(restoreSession(storage, after, dataset));
  assert.equal(after.categoryKey, 'sim_tycoon');
  assert.equal(after.gameTypeKey, null);
});

test('a kept game type the data no longer has is dropped, not trusted', () => {
  const storage = memory();
  storage.setItem(SESSION_KEY, JSON.stringify({ gameTypeKey: 'gone_away', answers: [answer] }));
  const after = createState(dataset);
  assert.equal(restoreSession(storage, after, dataset), false);
  assert.equal(after.gameTypeKey, null);
  assert.deepEqual(after.answers, []);
});

test('no storage, or broken storage, changes nothing and throws nothing', () => {
  const after = createState(dataset);
  assert.equal(restoreSession(null, after, dataset), false);
  const broken = memory();
  broken.setItem(SESSION_KEY, '{not json');
  assert.equal(restoreSession(broken, after, dataset), false);
  const full = { setItem() { throw new Error('quota'); }, getItem: () => null };
  assert.equal(saveSession(full, after), false);
});

test('the guide restores before routing, and keeps the session after every screen', async () => {
  const app = await readFile(path.join(root, 'public/js/guide/app.js'), 'utf8');
  assert.match(app, /if \(!shared\.gameTypeKey && !handover\.record\) restoreSession\(sessionStore\(\), state, data\);/);
  assert.match(app, /saveSession\(sessionStore\(\), state\);/);
  assert.ok(app.indexOf('restoreSession(') < app.indexOf('startRouter('), 'restored before the first route is applied');
});
