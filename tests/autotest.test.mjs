import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { summarise, estimateCost, MAX_CALLS } from '../tools/autotest.mjs';
import { listRuns, readRun, isLocalRequest } from '../server/test-runs.mjs';

const bench = JSON.parse(fs.readFileSync(new URL('./bench/games.json', import.meta.url), 'utf8'));
const qdata = JSON.parse(fs.readFileSync(new URL('../public/data/architecture/questions.json', import.meta.url), 'utf8'));
const qs = Array.isArray(qdata.questions) ? qdata.questions : Object.values(qdata.questions || {});

test('the bench games have unique ids, descriptions and answer keys', () => {
  assert.ok(bench.games.length >= 25);
  const ids = new Set();
  for (const g of bench.games) {
    assert.ok(g.id && g.name && g.description, g.id);
    assert.ok(!ids.has(g.id), `duplicate ${g.id}`);
    ids.add(g.id);
    assert.ok(g.key && typeof g.key === 'object', `${g.id} has a key`);
    assert.ok(Object.keys(g.key.answers || g.key).length >= 5, `${g.id} key has answers`);
  }
});

test('the bench files hold no host name or key', () => {
  const text = fs.readFileSync(new URL('./bench/games.json', import.meta.url), 'utf8') + fs.readFileSync(new URL('../tools/autotest.mjs', import.meta.url), 'utf8') + fs.readFileSync(new URL('../tools/autotest-bot.mjs', import.meta.url), 'utf8') + fs.readFileSync(new URL('../tools/autotest-keys.mjs', import.meta.url), 'utf8');
  assert.ok(!/internal\.epicgames|api[_-]?key\s*[:=]\s*['"][A-Za-z0-9]{12,}/i.test(text));
});

test('summarise averages pages and scores confident answers', () => {
  const s = summarise([
    { pageCount: 20, reached: true, clicks: 40, totalMs: 30000, aiWaitMs: 8000, questionPagesAfterReview: 6, review: { tiles: 10, right: 8, wrong: 2, packMatch: true } },
    { pageCount: 10, reached: true, clicks: 20, totalMs: 10000, aiWaitMs: 4000, questionPagesAfterReview: 2, review: { tiles: 10, right: 10, wrong: 0, packMatch: false } },
    { pageCount: 5, reached: false, stuck: 'x' }
  ]);
  assert.equal(s.avgPages, 15);
  assert.equal(s.reachedDocument, 2);
  assert.equal(s.stuck, 1);
  assert.equal(s.precision, 90);
  assert.equal(s.confidentWrong, 2);
  assert.equal(s.packMatchRate, 50);
});

test('a full run stays inside the cost and call caps', () => {
  const cost = estimateCost('claude-sonnet-4-6', 'claude-opus-4-8', bench.games.length, true);
  assert.ok(cost > 0 && cost < 5, `estimated ${cost}`);
  assert.ok(bench.games.filter((g) => !g.extra).length * 5 <= MAX_CALLS);
});

test('the test-runs list reads saved runs newest first and refuses odd ids', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tr-'));
  fs.writeFileSync(path.join(dir, 'a.json'), JSON.stringify({ id: 'a', startedAt: '2026-01-01', games: [{}, {}], summary: {} }));
  fs.writeFileSync(path.join(dir, 'b.json'), JSON.stringify({ id: 'b', startedAt: '2026-02-01', games: [{}] }));
  fs.writeFileSync(path.join(dir, 'c.json'), '{broken');
  const runs = listRuns(dir);
  assert.deepEqual(runs.map((r) => r.id), ['b', 'a']);
  assert.equal(runs[1].gameCount, 2);
  assert.ok(!('games' in runs[0]));
  assert.equal(readRun('a', dir).id, 'a');
  assert.equal(readRun('../a', dir), null);
});

test('only this computer may see test runs', () => {
  assert.equal(isLocalRequest({ headers: {}, socket: { remoteAddress: '127.0.0.1' } }), true);
  assert.equal(isLocalRequest({ headers: { 'x-forwarded-for': '1.2.3.4' }, socket: { remoteAddress: '127.0.0.1' } }), false);
  assert.equal(isLocalRequest({ headers: {}, socket: { remoteAddress: '10.0.0.5' } }), false);
});

test('a list answer is compatible when one holds the other, and "nothing" never agrees with something', async () => {
  const { compatible } = await import('../tools/autotest-bot.mjs');
  assert.equal(compatible(['shoot', 'fight', 'explore'], ['shoot']), true);
  assert.equal(compatible(['shoot'], ['shoot', 'build']), true);
  assert.equal(compatible(['nothing', 'unlocks'], ['unlocks']), false);
  assert.equal(compatible(['nothing'], ['unlocks']), false);
  assert.equal(compatible(['race', 'collect'], ['score']), false);
  assert.equal(compatible('lives', 'checkpoint'), false);
});

test('the published results hold no document text, transcript or host', async () => {
  const { publishRuns } = await import('../server/test-runs.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tp-'));
  const file = path.join(dir, 'out.json');
  fs.writeFileSync(path.join(dir, 'r.json'), JSON.stringify({ id: 'r', status: 'done', startedAt: '2026-01-01', games: [1, 2, 3].map((i) => ({ id: `g${i}`, pageCount: 9, doc: { text: 'SECRET DOC' }, transcript: [{ note: 'x' }], review: { tiles: 2, right: 1, wrong: 1, wrongList: [] }, judge: { docFit: 'poor', summary: 's' } })) }));
  const out = publishRuns({ dir, file });
  const text = fs.readFileSync(file, 'utf8');
  assert.equal(out.runs.length, 1);
  assert.ok(!text.includes('SECRET DOC') && !text.includes('transcript') && !/internal\.epicgames/.test(text));
});
