/**
 * "How does your idea work?" (2026-12-29, the owner: "Yes, add them"): one or two questions written for the game, and the answers as rules in the document.
 * In a test of 20 games a farm on a walking tortoise and ghosts who scare off buyers got a sentence and no rules.
 *
 * Run:  node tests/idea-how.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { createState, recordFromState } = await import('../public/js/guide/state.js');
const { buildProDocument } = await import('../public/js/gdd-pro.js');
const { RouteEngine, applyRouteToState, connectRoute } = await import('../public/js/route/apply.js');
const V = await import('../public/js/route/v2-route.js');
const W = await import('../public/js/guide/walk.js');
const I = await import('../public/js/idea-how.js');
const Q = await import('../server/idea-questions.mjs');
const { buildSheetPrompt, checkSheet, cleanSheetAsk, createGddCheck } = await import('../server/gdd-sheet.mjs');
const { sheetAsk, sheetFrom } = await import('../public/js/doc-front.js');
const { ownGame } = await import('../public/js/own-game.js');
const { changeDesign, checkDone, itemsOf, printedText } = await import('../public/js/doc-changes.js');
const { restoreSession, saveSession } = await import('../public/js/guide/session-keep.js');

const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
dataset.arch = arch;
connectRoute(dataset);
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));

const TORTOISE = ['Stardew Valley', 'You look after a run-down farm on the back of a giant walking tortoise: plant, water, harvest and keep animals'];
const ASKED = [
  { about: 'Steering the tortoise', question: 'How do you change where the tortoise walks?', options: [
    { title: 'Grow what it likes', text: 'Plant radishes on one side of the shell. The tortoise turns that way at dawn, but the bed is eaten bare.' },
    { title: 'Ring the bells', text: 'Ring the left or right bell and it slowly turns. Ring too often and it sulks and sits down for a day.' },
    { title: 'Follow the flock', text: 'Feed the birds and they fly ahead. The tortoise follows them, but nobody can tell the birds where to go.' }] },
  { about: 'New places', question: 'What happens to your crops in a new place?', options: [
    { title: 'Weather hits them', text: 'Each place has its own weather. Cover the beds in time or the frost takes one row.' },
    { title: 'New seeds blow in', text: 'Seeds from outside land in empty beds. Leave a bed empty and you may get something rare, or weeds.' }] }
];
const GOOD = { does: 'Plant radishes in the beds on one side of the shell before night.', happens: 'At dawn the tortoise turns 45 degrees towards the side with more radishes.', limit: 'It turns once a day, and it needs at least 6 radishes.', wrong: 'The eaten bed is bare and has to be planted again, which costs a day of growing.' };

function game([like, desc], { age = 'pegi7', reply = { ok: true, list: ASKED }, ...design } = {}) {
  const state = createState(dataset);
  const a = RouteEngine.newState(), text = [like, desc].filter(Boolean).join('. ');
  Object.assign(a, { desc: text, playsLike: like });
  V.v2Of(a);
  V.settleDescribed(arch, a, { text, read: null });
  a.age = age;
  Object.assign(state.design, { route: a, playsLike: like, desc, tone: 'full-of-wonder', worldSetting: 'medieval-fantasy', palette: 'dark-one-glow', confirmed: { palette: true }, ...design });
  Object.assign(W.walkOf(state), { age: true, feel: true, world: true });
  assert.ok(applyRouteToState(state, dataset, lib).ok);
  state.screen = 'design';
  const calls = [], on = { done: 0, reply };
  const actions = W.walkActions({ state, data: dataset, lib }, {
    navigate: (r) => { state.walkStep = r.step; }, render() {}, save() {}, touched() {}, finish() { on.done += 1; }, record: () => recordFromState(state), cutSheet: async () => [],
    getJson: async () => ({ on: false }), postJson: async (url, body) => { if (url !== '/api/idea-questions') return null; calls.push(body); return typeof on.reply === 'function' ? on.reply() : on.reply; }
  });
  return { state, d: state.design, w: W.walkOf(state), actions, calls, on, steps: () => W.walkSteps(dataset, state) };
}
const docOf = (g, sheet = null) => { const record = recordFromState(g.state); return buildProDocument({ dataset, lib, record, edits: {}, authored: {}, ai: null, front: sheet, mobs: [] }); };
const SHEET = { sheet: 2, overview: 'You farm on a tortoise.', coreLoop: 'Plant, water, harvest.', rules: [{ title: 'Water', line: 'Hold to water a bed.', from: 'said' }, { title: 'Sell', line: 'Sell at the hatch.', from: 'suggested' }, { title: 'Animals', line: 'Feed them once a day.', from: 'suggested' }] };
/** A game saved before 31 December: its questions had answers to pick, and what was picked stays theirs. */
const older = (g, list, v = 3) => { g.w.how = { v, key: v === 3 ? I.lastKey(g.d) : I.ideaKey(g.d), list, answers: list.map(() => ({ pick: null, own: '' })) }; return g; };
const pick = (g, i, n) => { const a = g.w.how.answers[i], o = g.w.how.list[i].options[n]; a.pick = a.pick && a.pick.text === o.text ? null : o; a.skip = false; };
const answered = async (over = {}) => { const g = older(game(TORTOISE, over), ASKED); pick(g, 0, 0); return g; };

/* The page itself, and which questions are asked, is in last-questions.test.mjs. */

test('every page of the design walk has a name in the line at the top', async () => {
  const { WALK_TITLES } = await import('../public/js/guide/state.js');
  assert.deepEqual(W.ORDER.filter((x) => !WALK_TITLES[x]), []);
});

test('romance about children gets no questions, and an answer that makes it one never reaches the document', async () => {
  assert.deepEqual(await Q.createIdeaQuestions({ env: {} })({ desc: 'A dating game where schoolgirls of 14 fall in love' }), { ok: true, list: [] });
  assert.deepEqual(await Q.createIdeaQuestions({ env: {} })({ desc: TORTOISE[1] }), { ok: false, reason: 'off' });
  const g = game(['', 'A dating game in a seaside town for grown ups']);
  older(g, ASKED);
  g.actions.walkHowOwn(0, 'You can romance the 14 year old girl');
  g.actions.walkHowOwn(1, 'Dates get longer when you bring flowers');
  assert.deepEqual(I.ideaAnswers(g.d).map((x) => x.answer), ['Dates get longer when you bring flowers.']);
});

/* ------------------------------- the document ------------------------------- */

test('the answer is a rule in four parts in the document, their own words first', async () => {
  const g = await answered();
  const doc = docOf(g, { ...SHEET, special: [GOOD] });
  const block = doc.sections.find((s) => s.id === 'mechanics').blocks.find((b) => b.idea === 0);
  assert.equal(block.title, 'How it works: steering the tortoise');
  assert.deepEqual(block.items.map((x) => x.title), ['You picked', 'What the player does', 'What happens', 'What limits it', 'How it goes wrong']);
  assert.equal(block.items[0].line, ASKED[0].options[0].text);
  assert.deepEqual(I.printedIdeas(doc.sections, 1), [GOOD]);
  assert.deepEqual(I.ideaGaps(I.ideaAnswers(g.d), I.printedIdeas(doc.sections, 1)), []);
});

test('without the AI their answer is still there, and what is missing is said', async () => {
  const text = printedText(docOf(await answered()));
  assert.ok(text.includes(ASKED[0].options[0].text));
  assert.match(text, /Still to work out/);
  assert.doesNotMatch(printedText(docOf(game(TORTOISE))), /You said|You picked|Still to work out/, 'nothing for a game without answers');
});

test('the writer is told, answers first, and only then', async () => {
  const g = await answered(), record = recordFromState(g.state);
  const p = buildSheetPrompt(cleanSheetAsk(sheetAsk(record, dataset)));
  assert.match(p, /HOW THE SPECIAL IDEA WORKS[^\n]*always wins/);
  assert.match(p, /"special": exactly 1 of/);
  assert.match(p, /NOT what "special" below explains/, 'one set of numbers for one idea');
  const none = game(TORTOISE), old = recordFromState(none.state);
  assert.doesNotMatch(buildSheetPrompt(cleanSheetAsk(sheetAsk(old, dataset))), /"special"/);
  assert.ok(!('idea' in sheetFrom(old, dataset)), 'a document from before this page is not written again');
  assert.deepEqual(checkSheet({ ...SHEET, special: [GOOD] }).special, [GOOD]);
});

test('the last check finds an answer that is missing, half there or about something else', () => {
  const a = [{ about: 'Steering', question: 'How?', answer: ASKED[0].options[0].text }];
  assert.deepEqual(I.ideaGaps(a, [GOOD]), []);
  assert.deepEqual(I.ideaGaps(a, []), [{ i: 0, why: 'missing' }]);
  assert.deepEqual(I.ideaGaps(a, [{ ...GOOD, limit: '' }]), [{ i: 0, why: 'part' }]);
  assert.deepEqual(I.ideaGaps(a, [{ does: 'Press jump to leap over a fence.', happens: 'The horse lands on the far side.', limit: 'One leap every 3 seconds.', wrong: 'You fall in the mud.' }]), [{ i: 0, why: 'other' }]);
});

test('and has it written: only the missing one, and never for a document without answers', async () => {
  const asked = [];
  const fetchImpl = async (url, init) => {
    const json = (v) => new Response(JSON.stringify(v), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (init && init.body) { asked.push(String(init.body)); return json({ id: asked.length }); }
    const n = Number(/(\d+)$/.exec(url)[1]);
    if (/\/jobs\//.test(url)) return json({ status: 'completed', media_item_ids: [n] });
    return json({ text: /WRITE THESE/.test(asked[n - 1]) ? JSON.stringify({ special: [GOOD] }) : '{"wrong":[]}' });
  };
  const g = await answered();
  const env = { GENMEDIA_API_KEY: 'test', GENMEDIA_BASE_URL: 'https://example.test/api' };
  const check = createGddCheck({ env, fetchImpl, pollMs: 1 });
  const body = { ...sheetAsk(recordFromState(g.state), dataset), lines: ['Hold to water a bed for two seconds.'] };
  assert.deepEqual((await check({ ...body, special: [{}] })).special, [GOOD]);
  assert.equal((await check({ ...body, special: [GOOD] })).special, undefined, 'nothing to write');
  assert.equal(asked.filter((x) => /WRITE THESE/.test(x)).length, 1, 'and nobody asked');
});

test('"Ask for changes" can change the answer and each part of the rule', async () => {
  const g = await answered();
  g.d.front = { data: { ...SHEET, special: [{ ...GOOD }] } };
  const record = recordFromState(g.state), own = ownGame(record, dataset), doc = docOf(g, g.d.front.data);
  const items = itemsOf({ name: 'X', design: g.d, doc, own, sheet: g.d.front.data });
  assert.ok(items.some((x) => x.id === 'i:0:limit'));
  const holder = { name: 'X', design: g.d };
  const changed = changeDesign(holder, items, { changes: [{ id: 'i:0:limit', text: 'It turns twice a day and needs 10 radishes.' }, { id: 'i:0:said', text: 'Plant radishes or turnips on one side and it turns that way.' }] });
  assert.equal(changed.length, 2);
  const now = checkDone(changed, printedText(docOf(g, g.d.front.data)));
  assert.equal(now.missed.length, 0);
});
