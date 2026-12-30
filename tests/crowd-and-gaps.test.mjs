/**
 * A swarm game kept whole (2026-12-30). A test game about hundreds of monsters and twenty minutes of survival came out with a handful of monsters, half its
 * screen and none of its risks: the reply had stopped half way, and nobody had told the writer how big the crowd was. No game here is that one.
 *
 * Run:  node tests/crowd-and-gaps.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { minutesLine, saidFacts } from '../public/js/own-words.js';
import { ownFactsText, ownGame } from '../public/js/own-game.js';
import { rulesFor } from '../public/js/gdd-check.js';
import { lookSaid } from '../public/js/look-words.js';
import { cleanCast } from '../server/cast-read.mjs';
import { createGddFront } from '../server/gdd-front.mjs';
import { buildGapPrompt, buildSheetPrompt, checkSheet, cleanSheetAsk, sheetGaps } from '../server/gdd-sheet.mjs';
import * as V from '../public/js/route/v2-route.js';
import { RouteEngine } from '../public/js/route/apply.js';

const json = async (p) => JSON.parse(await readFile(new URL(`../public/data/architecture/${p}`, import.meta.url), 'utf8'));
const arch = { qdata: await json('questions.json'), core: await json('core.json'), sheets: await json('question-answers.json') };
const settled = (like, desc) => { const a = RouteEngine.newState(); a.desc = desc; a.playsLike = like; V.v2Of(a); V.settleDescribed(arch, a, { text: `${like}. ${desc}`, read: null }); return a; };
const BEES = 'You keep a lighthouse while thousands of angry clockwork bees fly at the lamp. Survive for fifteen minutes until sunrise. One player.';

test('how many move at once is read from what walks, flies or fights, and from nothing else', () => {
  assert.equal(saidFacts(BEES).crowd.n, 'thousands');
  assert.equal(saidFacts('A horde of rotten zombies comes up the hill').crowd.n, '');
  for (const t of ['hundreds of levels to finish', 'collect thousands of coins', 'hundreds of years ago', 'never hundreds of zombies']) assert.equal(saidFacts(t).crowd, undefined, t);
});

test('"survive for fifteen minutes" is how it is won and how long it takes, whatever the named game does', () => {
  const a = settled('Overcooked', BEES), v = a.v2;
  assert.ok([].concat(v.answers.win).includes('waves'), String(v.answers.win));
  assert.equal(v.conf.win, 'said');
  assert.equal(v.answers.session, 'match');
  assert.equal(v.answers.crowd, 'thousands');
  assert.ok(![].concat(settled('Vampire Survivors', 'One small knight in a field at night').v2.answers.win).includes('timer'));
  assert.ok(![].concat(settled('Rocket League', 'Two teams of two, five minute matches').v2.answers.win).includes('waves'));
});

test('hours are read as well as minutes, and only when it is the game that takes them', () => {
  const t = 'You tidy a lighthouse. Each room is a memory that plays for a few minutes. About three hours, played over a weekend. You cannot lose.';
  assert.equal(minutesLine(saidFacts(t)), 'About 3 hours from start to finish');
  assert.equal(minutesLine(saidFacts('A two to three hour story about a ferry')), 'About 2 to 3 hours from start to finish');
  assert.equal([].concat(settled('What Remains of Edith Finch', t).v2.answers.session)[0], 'run');
  for (const no of ['A ship that sank about two hours ago', 'The shop is open twelve hours a day', 'It rains for hours']) assert.equal(saidFacts(no).minutes, undefined, no);
  assert.equal(minutesLine(saidFacts('Five minute matches')), 'About 5 minutes a match');
});

test('the writer is told the size of the crowd, and that the numbers have to reach it', () => {
  const own = ownGame({ desc: BEES, playsLike: 'Brotato', route: settled('Brotato', BEES) }, { arch });
  const facts = ownFactsText(own);
  assert.match(facts, /- Moving at once: Thousands \("thousands of angry clockwork bees"\)/);
  assert.match(buildSheetPrompt(cleanSheetAsk({ ownText: facts, desc: BEES })), /really reach it \(at least 1000/);
  const calm = 'Put your late aunt\'s teacups back on the shelf. No enemies.';
  const quiet = ownFactsText(ownGame({ desc: calm, playsLike: 'Unpacking', route: settled('Unpacking', calm) }, { arch }));
  assert.doesNotMatch(quiet, /Moving at once/);
  assert.doesNotMatch(buildSheetPrompt(cleanSheetAsk({ ownText: quiet, desc: calm })), /really reach it/);
});

const HALF = { overview: 'You keep a lamp lit.', coreLoop: 'Dodge, gather, choose.', rules: [1, 2, 3].map((n) => ({ title: `Rule ${n}`, line: 'It works like this.', from: 'said' })), firstMinute: 'You stand by the lamp. A bee comes. You step aside.' };
const REST = { typeLabel: 'Swarm game', tagline: 'Keep the lamp lit', pitch: 'Bees.', audience: 'Players of ten and up.', fun: 'Dodging.', similar: ['Brotato'], pillars: [1, 2, 3].map((n) => ({ title: `Pillar ${n}`, line: 'Keep it.' })), loopSteps: ['Dodge', 'Gather', 'Choose'], win: 'The sun comes up.', controls: 'Move.', progression: 'It gets harder.', place: 'A rock.', layout: 'A round room.', parts: [{ name: 'Dusk', line: 'Few bees.', from: 'said' }], content: [{ what: 'Bees', count: '3 kinds' }], make: ['Lamp'], hud: [{ kind: 'timer', label: 'Sunrise', value: '15:00', note: 'Time left.' }, { kind: 'money', label: 'Oil', value: '12', note: 'To spend.' }], goalLine: 'Keep the lamp lit', popup: { title: 'Sunrise', text: 'You made it.', button: 'OK' }, toast: 'Level up', systems: [{ name: 'Bees', does: 'Move the bees.' }], devices: [], code: { needed: true, why: 'So many bees.' }, risks: [{ title: 'So many bees', line: 'Keep it smooth.' }], screens: [{ name: 'Choose an upgrade', shows: 'Three cards to pick from.' }], sound: 'A hum.', open: ['How many lamps?'] };

test('what a reply left out is known, and asked for on its own', () => {
  const ask = cleanSheetAsk({ ownText: 'FACTS', desc: BEES });
  const half = checkSheet(HALF, ask), full = { ...REST, ...HALF };
  assert.deepEqual(half.firstMinute, ['You stand by the lamp.', 'A bee comes.', 'You step aside.']);
  assert.ok(['hud', 'risks', 'code', 'popup', 'screens'].every((k) => sheetGaps(half, ask, HALF).includes(k)));
  assert.deepEqual(sheetGaps(checkSheet(full, ask), ask, full), []);
  assert.deepEqual(sheetGaps(checkSheet({ ...full, toast: '' }, ask), ask, { ...full, toast: '' }), [], 'an empty line is an answer');
  const p = buildGapPrompt(ask, half, ['hud', 'risks']), asked = p.split('with exactly these keys:').pop();
  assert.match(asked, /"hud":/); assert.match(asked, /"risks":/); assert.doesNotMatch(asked, /"overview":|"rules":/);
  assert.match(p, /You keep a lamp lit/);
});

test('a reply that stopped half way is filled in with one more call, and keeps what it had', async () => {
  const replies = [HALF, { ...REST, overview: 'Another game.' }], prompts = [];
  const answer = (o) => ({ ok: true, json: async () => o });
  const fetchImpl = async (url, o) => {
    if (o && o.method === 'POST') { prompts.push(JSON.parse(o.body).prompt); return answer({ id: prompts.length }); }
    const n = Number(url.split('/').pop());
    return url.includes('/jobs/') ? answer({ status: 'completed', media_item_ids: [n] }) : answer({ text: JSON.stringify(replies[n - 1]) });
  };
  const folder = await mkdtemp(join(tmpdir(), 'forge-')), cacheFile = join(folder, 'front.json');
  const front = createGddFront({ env: { FORGE_AI_PROVIDER: 'genmedia', GENMEDIA_API_KEY: 'test', GENMEDIA_BASE_URL: 'http://127.0.0.1:1' }, fetchImpl, contextPromise: Promise.resolve(null), pollMs: 1, cacheFile });
  const body = { ownText: 'FACTS', desc: BEES };
  const got = await front(body);
  assert.equal(prompts.length, 2);
  assert.equal(got.data.overview, 'You keep a lamp lit.');
  assert.deepEqual(got.data.hud.map((h) => h.kind), ['timer', 'money']);
  assert.equal(got.data.code.needed, true);
  assert.equal(got.data.screens.length, 1);
  assert.equal((await front(body)).cached, true);
  assert.equal(prompts.length, 2);
});

test('a word the creator wrote is never cut for being romantic; one they did not write still is', () => {
  const own = { said: {}, solo: true, span: [1, 1], keeps: false, noFoes: false, endless: false };
  const bad = (record, t) => rulesFor(own, record).some((r) => r(t));
  const record = { desc: 'Romance novels throw roses at you', ageBand: 'pegi7' };
  assert.ok(!bad(record, 'Romance novels stay back and throw roses.'));
  assert.ok(bad(record, 'You can flirt with the shopkeeper.'));
  assert.ok(bad({ desc: 'You run a shop', ageBand: 'pegi7' }, 'A romance grows with the baker.'));
});

test('the word that gathers up the kinds is not a kind, and a line about none of them describes none', () => {
  const foe = (name, text) => ({ name, text, side: 'foe', body: 'creature', boss: false, many: true });
  const text = 'Rusty garden robots. They come from old sheds: hedge cutters, mowers that spit gravel, angry sprinklers';
  const got = cleanCast({ cast: [foe('Rusty garden robots', 'They come from old sheds'), foe('Hedge cutters', 'They come from old sheds'), foe('Mowers', 'Mowers that spit gravel'), foe('Angry sprinklers', 'They come from old sheds')] }, { text });
  assert.deepEqual(got.map((x) => x.name), ['Hedge cutters', 'Mowers', 'Angry sprinklers']);
  assert.deepEqual(got.map((x) => x.text), ['Hedge cutters', 'Mowers that spit gravel', 'Angry sprinklers']);
  const two = cleanCast({ cast: [foe('Wolves', 'Wolves that hunt in packs'), foe('Bandits', 'Bandits with nets')] }, { text: 'Wolves that hunt in packs, and bandits with nets' });
  assert.equal(two.length, 2);
});

test('no stray "and" where the names of games were taken out', () => {
  assert.equal(lookSaid({ lookText: 'Clay models: Armikrog and The Neverhood, thumb prints, soft light', refs: [{ name: 'Armikrog', kind: 'game' }, { name: 'The Neverhood', kind: 'game' }] }), 'Clay models: thumb prints, soft light');
});
