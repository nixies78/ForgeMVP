/** The document's front page in the game's own terms (server/gdd-front.mjs, 2026-12-21). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFrontPrompt, checkFront, createGddFront } from '../server/gdd-front.mjs';
import { loadChatContext } from '../server/design-chat.mjs';
import { buildProDocument } from '../public/js/gdd-pro.js';
import { emptyRecord } from '../public/js/design-record.js';

const context = await loadChatContext();

test('the prompt carries the creator\'s words and the named game, and asks for the five parts', () => {
  const p = buildFrontPrompt({ type: 'PvE Combat', playerCount: 'One player', players: 'On your own', camera: 'First person' }, { desc: 'doom but with updated grpahics', namedGame: 'Doom', answersText: 'WHAT YOU DO\n- Shoot' });
  for (const s of ['doom but with updated grpahics', 'The game they named: Doom', '"overview"', '"coreLoop"', '"loopSteps"', '"win"', '"lose"', 'only a starting point']) assert.ok(p.includes(s), s);
});

test('a reply is kept only in its limits; three or four loop steps', () => {
  const ok = checkFront({ overview: 'A fast solo shooter.', coreLoop: 'Enter, shoot, move on.', loopSteps: ['Enter the arena', 'Shoot demons', 'Grab the key', 'Exit'], win: 'Reach the exit.', lose: 'Health runs out.' });
  assert.equal(ok.loopSteps.length, 4);
  assert.equal(checkFront({ overview: 'x', loopSteps: ['a', 'b'] }).loopSteps, undefined);
  assert.deepEqual(checkFront(null), {});
});

test('no AI set up: the document keeps its rules-only text', async () => {
  const front = createGddFront({ env: {}, contextPromise: Promise.resolve(context) });
  const r = await front({ record: { gameTypeKey: Object.keys(context.dataset.gameTypes)[0] } });
  assert.equal(r.source, 'rules');
  assert.equal(r.data, null);
});

test('the front page replaces what the game is, the loop and how it is won and lost, marked as AI drafts', () => {
  const record = { ...emptyRecord(), gameTypeKey: Object.keys(context.dataset.gameTypes)[0] };
  const front = { overview: 'A fast solo shooter against demons.', coreLoop: 'Clear each arena, then push on.', loopSteps: ['Enter the arena', 'Shoot demons', 'Find the exit'], win: 'Reach the end of the last level.', lose: 'Health runs out.' };
  const doc = buildProDocument({ dataset: context.dataset, lib: context.lib, record, front });
  const text = JSON.stringify(doc);
  assert.ok(text.includes('A fast solo shooter against demons.'));
  assert.ok(text.includes('Clear each arena, then push on.'));
  assert.ok(text.includes('Win (AI draft)') && text.includes('Health runs out.'));
  assert.ok(text.includes('Enter the arena'));
});
