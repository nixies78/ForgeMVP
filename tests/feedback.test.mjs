/**
 * Tests for the team's feedback list (server/feedback.mjs) and the server's pop-out injection.
 *
 * Run:  node tests/feedback.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { memoryStore, addNote, changeNote, listNotes, todoMarkdown, readNewNote, createFeedbackHandler, bucketStore } from '../server/feedback.mjs';
import { injectFeedback, createServer } from '../server.js';

/* The PIN gate (server/pin-gate.mjs) is on by default; these tests are about something else. */
process.env.SITE_PIN = 'off';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const note = (extra = {}) => ({
  author: 'Ed',
  text: 'Make the haunted house icon warmer',
  forReview: true,
  page: { path: '/index.html#/setting', title: 'Setting', screen: 'setting', heading: 'Where is it set?', viewport: '1440×900' },
  target: { selector: '#screen > div.g-choices > button:nth-of-type(3)', tag: 'button', text: 'Haunted house', image: { src: 'http://localhost:8651/concepts/_media/randomiser/flavours/haunted-house.webp', alt: '' } },
  images: [{ src: '/concepts/_media/randomiser/flavours/haunted-house.webp', alt: '', width: 512, height: 512 }],
  ...extra
});

test('a note for review lands in the review queue with its page, target and images', async () => {
  const store = memoryStore();
  const { item } = await addNote(store, note(), { now: () => new Date('2026-12-01T10:00:00Z') });
  assert.equal(item.id, 'FB-0001');
  assert.equal(item.status, 'review');
  assert.equal(item.createdAt, '2026-12-01T10:00:00.000Z');
  assert.equal(item.author, 'Ed');
  assert.equal(item.page.screen, 'setting');
  assert.equal(item.target.image.src, '/concepts/_media/randomiser/flavours/haunted-house.webp', 'images are kept as paths on the site, not full URLs');
  assert.equal(item.images.length, 1);
  assert.equal(item.history[0].action, 'added');
});

test('without "for review" a note goes straight onto the to-do list, and ids count up', async () => {
  const store = memoryStore();
  await addNote(store, note());
  const { item } = await addNote(store, note({ forReview: false }));
  assert.equal(item.id, 'FB-0002');
  assert.equal(item.status, 'todo');
});

test('a note needs a name and something to say', () => {
  assert.match(readNewNote(note({ author: '' })).error, /name/);
  assert.match(readNewNote(note({ text: 'x' })).error, /changed/);
  assert.equal(readNewNote(note({ images: [{ src: 'https://evil.example/x.png' }] })).item.images[0].src, '/x.png', 'a foreign URL is reduced to a path');
});

test('review: approve with a rewrite, or reject with a reason', async () => {
  const store = memoryStore();
  await addNote(store, note());
  await addNote(store, note({ text: 'make it all purple lol' }));
  const approved = await changeNote(store, 'FB-0001', { action: 'approve', by: 'Flavio', instruction: 'Repaint haunted-house.webp in warm candlelight tones; keep the silhouette.' });
  assert.equal(approved.item.status, 'todo');
  assert.equal(approved.item.reviewed.by, 'Flavio');
  assert.match(approved.item.instruction, /warm candlelight/);
  const rejected = await changeNote(store, 'FB-0002', { action: 'reject', by: 'Flavio', note: 'Not a change we want' });
  assert.equal(rejected.item.status, 'rejected');
  assert.equal((await changeNote(store, 'FB-0002', { action: 'approve', by: 'Ed' })).status, 409, 'a rejected item cannot be approved without reopening');
});

test('fixing ticks an item off with what was done; reopening puts it back', async () => {
  const store = memoryStore();
  await addNote(store, note({ forReview: false }));
  assert.equal((await changeNote(store, 'FB-0001', { action: 'fix', by: '' })).status, 400, 'a change says who made it');
  const fixed = await changeNote(store, 'FB-0001', { action: 'fix', by: 'Claude', note: 'Warmed the palette', commit: 'abc1234' });
  assert.equal(fixed.item.status, 'fixed');
  assert.deepEqual([fixed.item.fixed.by, fixed.item.fixed.note, fixed.item.fixed.commit], ['Claude', 'Warmed the palette', 'abc1234']);
  const reopened = await changeNote(store, 'FB-0001', { action: 'reopen', by: 'Ed' });
  assert.equal(reopened.item.status, 'todo');
  assert.equal(reopened.item.fixed, undefined);
  assert.equal(reopened.item.history.length, 3);
});

test('the to-do file has every open item with its page, images and the reviewed instruction', async () => {
  const store = memoryStore();
  /* Pinned to the same instant the to-do file is generated at below: the note's own date is printed on the
   * list, so leaving it on the real clock makes this test pass on the day it was written and fail after. */
  await addNote(store, note(), { now: () => new Date('2026-12-01T10:00:00Z') });
  await changeNote(store, 'FB-0001', { action: 'approve', by: 'Flavio', instruction: 'Repaint it warmer.' });
  await addNote(store, note({ forReview: false, text: 'Second item' }));
  await addNote(store, note({ text: 'Still in review' }));
  const { items, counts } = await listNotes(store);
  assert.deepEqual(counts, { review: 1, todo: 2, fixed: 0, rejected: 0 });
  const md = todoMarkdown(items, { generatedAt: '2026-12-01T10:00:00Z' });
  assert.match(md, /2 open items/);
  assert.match(md, /## FB-0001: Repaint it warmer\./);
  assert.match(md, /What to do \(reviewed\)/);
  assert.match(md, /`public\/concepts\/_media\/randomiser\/flavours\/haunted-house\.webp`/);
  assert.match(md, /\*\*Page\*\* `\/index\.html#\/setting` \(screen: setting\)/);
  assert.match(md, /Logged\*\* 2026-12-01 by Ed; approved by Flavio/);
  assert.doesNotMatch(md, /Still in review/, 'items still in review are not on the to-do list');
});

test('two writers at once both land: the store retries a lost race', async () => {
  const store = memoryStore();
  await Promise.all([addNote(store, note()), addNote(store, note()), addNote(store, note())]);
  const { items } = await listNotes(store);
  assert.deepEqual(items.map((x) => x.id).sort(), ['FB-0001', 'FB-0002', 'FB-0003']);
});

/* ---------- HTTP ---------- */

function fakeReq(method, url, body, headers = {}) {
  const chunks = body === undefined ? [] : [Buffer.from(JSON.stringify(body))];
  return { method, url, headers, socket: { remoteAddress: '1.2.3.4' }, async *[Symbol.asyncIterator]() { yield* chunks; } };
}
function fakeRes() {
  const res = { status: 0, body: '', headers: {} };
  res.writeHead = (s, h) => { res.status = s; res.headers = h; };
  res.end = (b) => { res.body = b || ''; };
  res.json = () => JSON.parse(res.body);
  return res;
}

test('anyone may add a note; reading and changing the list needs the team code', async () => {
  const handler = createFeedbackHandler({ env: {}, store: memoryStore(), codeFor: () => 'secret-code' });
  let res = fakeRes();
  await handler(fakeReq('POST', '/api/feedback', note()), res);
  assert.equal(res.status, 201);
  assert.equal(res.json().item.id, 'FB-0001');

  res = fakeRes();
  await handler(fakeReq('GET', '/api/feedback'), res);
  assert.equal(res.status, 401);
  res = fakeRes();
  await handler(fakeReq('POST', '/api/feedback/FB-0001', { action: 'approve', by: 'x' }, { 'x-forge-team-code': 'wrong' }), res);
  assert.equal(res.status, 401);

  const ok = { 'x-forge-team-code': 'secret-code' };
  res = fakeRes();
  await handler(fakeReq('POST', '/api/feedback/FB-0001', { action: 'approve', by: 'Flavio' }, ok), res);
  assert.equal(res.json().item.status, 'todo');
  res = fakeRes();
  await handler(fakeReq('GET', '/api/feedback/todo.md', undefined, ok), res);
  assert.match(res.headers['Content-Type'], /markdown/);
  assert.match(res.body, /FB-0001/);
});

test('without a team code on the server the list stays shut, but notes still arrive', async () => {
  const handler = createFeedbackHandler({ env: {}, store: memoryStore(), codeFor: () => '' });
  let res = fakeRes();
  await handler(fakeReq('POST', '/api/feedback', note()), res);
  assert.equal(res.status, 201);
  res = fakeRes();
  await handler(fakeReq('GET', '/api/feedback', undefined, { 'x-forge-team-code': '' }), res);
  assert.equal(res.status, 503);
});

test('a copy with no bucket forwards to the live list, team code and all', async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url, init });
    return { status: 201, text: async () => '{"item":{"id":"FB-0009"}}', headers: { get: () => 'application/json' } };
  };
  const handler = createFeedbackHandler({ env: { FEEDBACK_UPSTREAM: 'https://live.example/' }, fetchImpl });
  const res = fakeRes();
  await handler(fakeReq('POST', '/api/feedback', note(), { 'content-type': 'application/json', 'x-forge-team-code': 'abc' }), res);
  assert.equal(seen[0].url, 'https://live.example/api/feedback');
  assert.equal(seen[0].init.headers['X-Forge-Team-Code'], 'abc');
  assert.equal(res.status, 201);
  assert.match(res.body, /FB-0009/);
});

test('the bucket store writes with a generation precondition, and reads an empty list when there is none', async () => {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET' });
    if (url.includes('metadata')) return { ok: true, json: async () => ({ access_token: 't', expires_in: 3600 }) };
    if (url.includes('alt=media')) return { ok: false, status: 404 };
    return { ok: true, status: 200 };
  };
  const store = bucketStore('forge-feedback', { fetchImpl });
  const { list, generation } = await store.read();
  assert.deepEqual([list.items.length, generation], [0, 0]);
  assert.equal(await store.write(list, generation), true);
  assert.match(calls.at(-1).url, /ifGenerationMatch=0/);
});

test('the pop-out is added to every page the running app serves, and only once', async (t) => {
  assert.equal((injectFeedback('<html><body><p>x</p></body></html>').match(/feedback-widget\.js/g) || []).length, 1);
  assert.equal(injectFeedback(injectFeedback('<body></body>')), injectFeedback('<body></body>'));
  const server = createServer(undefined, { feedback: true });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const page of ['/', '/randomise.html', '/design-chat.html', '/feedback.html', '/concepts/randomiser-2c-portrait/index.html']) {
    assert.match(await (await fetch(`${base}${page}`)).text(), /src="\/js\/feedback-widget\.js"/, `${page} carries the pop-out`);
  }
  assert.ok((await readFile(path.join(root, 'public/js/feedback-widget.js'), 'utf8')).includes('attachShadow'), 'the pop-out draws inside a shadow root');

  /* A browser holding the plain page must not be told it is still current once the pop-out is added. */
  const plain = createServer();
  await new Promise((resolve) => plain.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => plain.close(resolve)));
  const oldTag = (await fetch(`http://127.0.0.1:${plain.address().port}/randomise.html`)).headers.get('etag');
  const res = await fetch(`${base}/randomise.html`, { headers: { 'If-None-Match': oldTag } });
  assert.equal(res.status, 200, 'the page with the pop-out has its own validator');
  assert.notEqual(res.headers.get('etag'), oldTag);
});

test('the name is remembered as it is typed, on the pop-out and the review page alike', async () => {
  const widget = await readFile(path.join(root, 'public/js/feedback-widget.js'), 'utf8');
  const review = await readFile(path.join(root, 'public/js/feedback-review.js'), 'utf8');
  /* saving only on a successful send lost a name typed before a failed send or a move to another page */
  assert.match(widget, /name\.addEventListener\('input', \(\) => storage\.set\(NAME_KEY/, 'the pop-out saves the name on every keystroke');
  assert.match(review, /\$\('who'\)\.addEventListener\('input', \(\) => store\.set\(NAME_KEY/, 'the review page saves the name on every keystroke');
  const key = (src) => (src.match(/const NAME_KEY = '([^']+)'/) || [])[1];
  assert.equal(key(widget), key(review), 'both use the same key, so a name given on one is there on the other');
});
