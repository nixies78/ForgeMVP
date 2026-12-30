/**
 * "The AI didn't answer, so Forge went by your words alone" is only said when it is true (2026-12-30): a slow answer is waited for, a failed one asked
 * again, a server that is starting again found again, and what is given up on is logged. And one handler that breaks no longer stops the server.
 *
 * Run:  node tests/late-answers.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { askAgain } from '../public/js/guide/ask-again.js';
import { gaveUpLine } from '../server/world-read.mjs';
import { answered } from '../server.js';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const FAST = { slow: 60, cap: 400, waits: [10, 20, 30, 40] };

test('a slow answer still counts while the question is asked a second time', async () => {
  const notes = []; let n = 0;
  const got = await askAgain(async () => { n += 1; if (n === 1) { await wait(110); return { ok: true, from: 1 }; } await wait(300); return { ok: true, from: 2 }; }, { ...FAST, note: (x) => notes.push(x.why) });
  assert.deepEqual([got.from, n, notes], [1, 2, ['slow']]);
});

test('a failed one is asked once more, and only once', async () => {
  let n = 0;
  assert.equal((await askAgain(async () => { n += 1; return n === 1 ? { ok: false, reason: 'failed' } : { ok: true }; }, { ...FAST, cap: 2000 })).ok, true);
  n = 0;
  const bad = await askAgain(async () => { n += 1; return { ok: false, reason: 'failed' }; }, { ...FAST, cap: 2000 });
  assert.deepEqual([bad.ok, n], [false, 2]);
});

test('a server that is starting again is found again', async () => {
  let n = 0; const notes = [];
  const got = await askAgain(async () => { n += 1; if (n < 4) throw new TypeError('Failed to fetch'); return { ok: true }; }, { ...FAST, note: (x) => notes.push(x.why) });
  assert.equal(got.ok, true);
  assert.deepEqual(notes, ['lost', 'lost', 'lost']);
});

test('after the last wait it gives up and says so, and an answer that comes later is still handed over', async () => {
  const notes = []; let late = null;
  const got = await askAgain(async () => { await wait(260); return { ok: true, late: true }; }, { slow: 40, cap: 120, waits: [], note: (x) => notes.push(x), late: (x) => { late = late || x; } });
  assert.equal(got, null);
  assert.equal(notes.at(-1).last, true);
  await wait(250);
  assert.equal(late.late, true);
});

test('the log says why and when, and nothing of the game', () => {
  assert.equal(gaveUpLine({ why: 'slow', after: 26, last: true }), 'the page gave up and went by the words alone: no answer yet after 26.0 s');
  assert.equal(gaveUpLine({ why: 'my secret game idea', after: 1 }), '');
  assert.doesNotMatch(gaveUpLine({ why: 'lost', after: 'my game' }), /my game/);
});

test('one handler that breaks answers "failed" and the server goes on', async () => {
  const said = []; const was = console.error; console.error = (...x) => said.push(x.join(' '));
  try {
    const res = { headersSent: false, writeHead(s) { this.status = s; }, end(t) { this.body = t; } };
    await answered(() => { throw new ReferenceError('wordsLeft is not defined'); }, { url: '/api/character-sketch?x=1' }, res);
    assert.equal(res.status, 500);
    assert.deepEqual(JSON.parse(res.body), { ok: false, reason: 'failed' });
    assert.match(said[0], /\/api\/character-sketch failed/);
  } finally { console.error = was; }
});
