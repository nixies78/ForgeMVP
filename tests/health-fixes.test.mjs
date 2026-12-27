/**
 * The bugs found in the 2026-12-27 review of the whole project, each with a test so it stays fixed: the public server's limits and gate, answers
 * carried from one description to the next, and words read as the opposite of what they say.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { createServer, PUBLIC_DIR } from '../server.js';
import { callGenMedia, clientAddress, createDailyBudget, createLimiter, readJsonBody } from '../server/genmedia.mjs';
import { createDescribeAnswers } from '../server/describe-answers.mjs';
import { readNewNote } from '../server/feedback.mjs';
import { createVersioner, versionScript } from '../server/versioning.mjs';
import { parseHash } from '../public/js/guide/router.js';
import { applyDescribedGuesses, forgetDescribedLook } from '../public/js/guide/described.js';
import { suggestAll } from '../public/js/route/suggest.js';
import { allQuestions } from '../public/js/architecture/questions.js';
const V = await import('../public/js/route/v2-route.js');
const { RouteEngine } = await import('../public/js/route/apply.js');

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const req = (forwarded, remote = '10.0.0.1') => ({ headers: forwarded ? { 'x-forwarded-for': forwarded } : {}, socket: { remoteAddress: remote } });

test('a made-up X-Forwarded-For does not make one visitor look like many', () => {
  assert.equal(clientAddress(req('1.1.1.1, 9.9.9.9')), '9.9.9.9');
  assert.equal(clientAddress(req('2.2.2.2, 9.9.9.9')), '9.9.9.9');
  assert.equal(clientAddress(req('')), '10.0.0.1');
  const limit = createLimiter({ perMinute: 2, daily: () => true });
  const tries = ['a', 'b', 'c'].map((fake) => limit(clientAddress(req(`${fake}, 9.9.9.9`))));
  assert.deepEqual(tries, [true, true, false]);
});

test('everyone together has a daily limit on AI requests, and it starts again the next day', () => {
  let t = 1e12;
  const daily = createDailyBudget({ max: 2, now: () => t });
  const limit = createLimiter({ perMinute: 50, daily });
  assert.deepEqual([limit('a'), limit('b'), limit('c')], [true, true, false]);
  t += 86400000;
  assert.equal(limit('c'), true);
});

test('the PIN: five wrong tries stop a caller who fakes the address, a disguised path is not a font, and a huge post is cut off', async () => {
  const server = createServer(PUBLIC_DIR, { sitePin: '4321' });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const guess = (n) => fetch(`${base}/__pin`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `1.2.3.${n}, 9.9.9.9` }, body: '{"pin":"0000"}' });
    const got = [];
    for (let n = 0; n < 6; n += 1) got.push((await guess(n)).status);
    assert.equal(got.at(-1), 429);
    assert.equal((await fetch(`${base}/assets/fonts/..%2f..%2findex.html`)).status, 401);
    assert.equal((await fetch(`${base}/assets/fonts/inter-latin-variable.woff2`)).status, 200, 'the PIN page still gets its font');
    const huge = await fetch(`${base}/__pin`, { method: 'POST', body: 'x'.repeat(4000) }).then((r) => r.status, () => 'closed');
    assert.ok(huge === 413 || huge === 'closed');
    assert.equal((await fetch(`${base}/healthz`)).status, 200);
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
});

test('a feedback note cannot carry an address that runs script', () => {
  const note = (path) => readNewNote({ text: 'A note', author: 'a', page: { path } }).item.page.path;
  assert.equal(note('/index.html#/route/players'), '/index.html#/route/players');
  for (const bad of ['javascript:alert(1)', 'javascript:javascript:alert(1)', 'data:text/html,x']) assert.equal(note(bad), '', bad);
});

test('an accent split between two pieces of a request arrives whole', async () => {
  const bytes = Buffer.from('{"text":"café"}');
  const cut = bytes.indexOf(0xc3) + 1;
  assert.deepEqual(await readJsonBody(Readable.from([bytes.subarray(0, cut), bytes.subarray(cut)])), { body: { text: 'café' } });
});

test('the AI service: one bad answer while waiting is asked again, and a service that never answers is given up on', async () => {
  const env = { GENMEDIA_API_KEY: 'not-real', GENMEDIA_BASE_URL: 'http://ai.test' };
  let polls = 0;
  const fetchImpl = async (url) => {
    if (url.endsWith('/generate')) return { ok: true, json: async () => ({ id: 1 }) };
    if (url.includes('/media/')) return { ok: true, json: async () => ({ text: 'hello' }) };
    polls += 1;
    if (polls === 1) return { ok: false, status: 502, json: async () => { throw new Error('not JSON'); } };
    return { ok: true, json: async () => ({ status: 'completed', media_item_ids: [1] }) };
  };
  assert.equal(await callGenMedia({ model: 'm', prompt: 'p', env, fetchImpl, pollMs: 1 }), 'hello');
  const hangs = (url, { signal }) => new Promise((resolve, reject) => {
    const hold = setTimeout(resolve, 20000);
    signal.addEventListener('abort', () => { clearTimeout(hold); reject(signal.reason); });
  });
  await assert.rejects(callGenMedia({ model: 'm', prompt: 'p', env, fetchImpl: hangs, pollMs: 1, timeoutMs: 1000 }));
});

test('when the reading comes back unusable it is asked for once more, then the page carries on without it', async () => {
  const env = { FORGE_AI_PROVIDER: 'openrouter-deepseek', OPENROUTER_API_KEY: 'not-real' };
  let calls = 0;
  const say = (content) => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }) });
  const log = console.error; console.error = () => {};
  try {
    const second = await createDescribeAnswers({ env, fetchImpl: async () => say((calls += 1) === 1 ? 'Sorry, I cannot.' : '{"kind":"action-roguelike","games":["Hades"],"answers":{"view":"isometric"}}'), qdata: arch.qdata })({ text: 'like Hades but with cats' });
    assert.equal(calls, 2);
    assert.equal(second.game, 'Hades');
    assert.equal(second.answers.view, 'isometric');
    const never = await createDescribeAnswers({ env, fetchImpl: async () => say('Sorry, I cannot.'), qdata: arch.qdata })({ text: 'like Hades but with cats' });
    assert.equal(never.ok, true);
    assert.equal(never.reason, 'failed');
    /* The hand-written sheet still knows the game. */
    const a = RouteEngine.newState(); a.desc = 'like Hades but with cats'; V.v2Of(a);
    V.settleDescribed(arch, a, { read: never });
    assert.equal(V.kindOf(a).id, 'action-roguelike');
  } finally { console.error = log; }
});

test('long caching: the architecture data is versioned too, and only this build\'s address is kept', () => {
  assert.match(versionScript('fetch(`data/architecture/${name}.json`, { cache: \'no-cache\' })', 'abc123'), /`data\/architecture\/\$\{name\}\.json\?v=abc123`\)/);
  const ver = createVersioner(PUBLIC_DIR);
  assert.match(ver.cacheControl(`/js/a.js?v=${ver.v}`), /immutable/);
  assert.equal(ver.cacheControl('/js/a.js?v=0123456789'), null);
});

test('a broken address opens the home screen instead of stopping the guide', () => {
  assert.equal(parseHash('#/%').screen, 'home');
  assert.equal(parseHash('#/q/%').qId, null);
});

test('words that say the opposite are not taken for the thing', () => {
  const qs = allQuestions(arch.qdata, null);
  const said = (text) => Object.fromEntries(Object.entries(suggestAll(qs, text)).filter(([, s]) => s.source === 'keyword').map(([k, s]) => [k, s.ids]));
  assert.equal(said('A farm that turns into a nightmare').time, undefined);
  assert.equal(said('You put together burgers against the clock').sides, undefined);
  assert.equal(said('Not solo, a big battle').players, undefined);
  assert.equal(said('A shooter with no bosses').arrivals, undefined);
  assert.deepEqual(said('Players take turns').time, ['turns']);
  assert.deepEqual(said('You run a cafe and work together').sides, ['coop']);
  assert.deepEqual(said('A solo game').players, ['solo']);
});

test('"four friends" is two to four players; a squad of four in a big match is not', () => {
  const read = (desc) => { const a = RouteEngine.newState(); a.desc = desc; V.v2Of(a); V.applySuggestions(arch, a, desc); return a; };
  const a = read('A co-op game for four friends running a haunted hotel');
  assert.equal(a.band, 'small');
  assert.notEqual(read('100 players in squads of four friends').band, 'small');
});

test('a question is not finished before it is answered', () => {
  const a = RouteEngine.newState();
  Object.assign(a, { desc: 'x', band: 'small', age: '12' });
  V.v2Of(a);
  for (const key of ['view', 'activity', 'win']) assert.equal(V.stepDone(arch, a, V.stepFor(key)), false, key);
  a.v2.answers.activity = [];
  assert.equal(V.stepDone(arch, a, V.stepFor('activity')), false, 'an empty list is no answer');
  a.v2.answers.view = 'side';
  assert.equal(V.stepDone(arch, a, V.stepFor('view')), true);
});

test('a game for one player is not asked how players play together', () => {
  const a = RouteEngine.newState();
  Object.assign(a, { desc: 'x', band: 'solo', age: '12' });
  V.v2Of(a);
  V.chooseKind(a, 'card-game');
  V.chooseSetup(a, 'l_auto');
  V.settleRoute(arch, a);
  assert.ok(!V.guideSteps(arch, a, { depth: 'standard' }).includes('who'));
});

test('new words take back the look the old words set, and leave what the creator chose', () => {
  const design = { confirmed: { setting: true, theme: true, camera: true }, worldSetting: 'hell', setting: 'x', themes: 'demons', camera: 'first-person', tone: null, fromDesc: { feelText: 'said' }, feelText: 'grim', worldGuess: { settings: ['hell'] }, refs: [{ name: 'Doom', from: 'description' }, { name: 'My sketch', from: 'you' }] };
  applyDescribedGuesses(design, { tone: 'slow-and-creeping' });
  const route = { v2: { world: { setting: 'hell', themes: ['other'] }, review: { skip: { 'world-setting': true } } } };
  forgetDescribedLook(design, route);
  assert.equal(design.worldSetting, null);
  assert.equal(design.confirmed.setting, undefined);
  assert.equal(design.themes, 'demons', 'a theme picked on its own page stays');
  assert.equal(design.camera, 'first-person', 'so does a camera');
  assert.equal(design.tone, null);
  assert.equal(design.feelText, '');
  assert.equal(design.worldGuess, null);
  assert.deepEqual(design.refs.map((r) => r.name), ['My sketch']);
});
