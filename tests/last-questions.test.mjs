/**
 * The last questions (2026-12-31, the owner: "right at the very end ... are there some core questions that we still need to ask in order to get this
 * working?"): asked last, only when a builder would have to guess, never about a thing they never wrote, and answered in their own words or left to decide.
 * The older questions, with three answers each, are kept with the games that have them.
 *
 * Run:  node tests/last-questions.test.mjs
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
const { buildCheckPrompt, buildSheetPrompt, checkSheet, cleanSheetAsk, createGddCheck } = await import('../server/gdd-sheet.mjs');
const { decidedLines } = await import('../server/gdd-sheet.mjs');
const { cleanKinds } = await import('../server/scene-ideas.mjs');
const { sheetAsk, sheetFrom } = await import('../public/js/doc-front.js');
const { ownFactsText, ownGame } = await import('../public/js/own-game.js');
const { changeDesign, checkDone, itemsOf, printedText } = await import('../public/js/doc-changes.js');
const { linesToCheck } = await import('../public/js/gdd-check.js');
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


/* A real one from the test: fourteen words in the box, and then forty ghosts with no way to lose, no levels and no jobs. */
const GHOSTS = ['Lemmings', 'Guide forty ghosts across a graveyard to their crypt before dawn, giving each of them a job'];
const opt = (...l) => l.map(([title, text]) => ({ title, text }));
const GAPS = [
  { kind: 'idea', about: 'Jobs for ghosts', question: 'How do you give a ghost a job?', options: opt(['Point and pick', 'Point at a ghost and pick a job. It keeps that job until it reaches the crypt.'], ['Ring a bell', 'Ring a bell and the nearest ghost takes the next job. You cannot choose which ghost.']) },
  { kind: 'gap', topic: 'win', about: 'Winning a graveyard', question: 'How many ghosts have to reach the crypt?', options: opt(['Most of them', 'You win when thirty of the forty ghosts are in the crypt before the sun is up.'], ['Every single one', 'All forty have to be in the crypt. One left behind means you play it again.']) },
  { kind: 'gap', topic: 'lose', about: 'When dawn comes', question: 'What happens to ghosts still outside at dawn?', options: opt(['They fade', 'Ghosts in the sunlight fade away with a sigh, and you try the graveyard again.'], ['They hide', 'They hide behind a stone, and you get them back the next night.']) }
];
const ghosts = async ({ list = GAPS, ...over } = {}) => older(game(GHOSTS, over), list);
/** What is asked now. */
const NEW = [
  { kind: 'gap', topic: 'win', about: 'Winning', question: 'How do you win?', hints: ['saving enough ghosts', 'saving all of them'] },
  { kind: 'gap', topic: 'lose', about: 'Ghosts left outside', question: 'What happens to ghosts still outside at dawn?', hints: ['you try again', 'they come back the next night'] },
  { kind: 'gap', topic: 'players', about: 'Players', question: 'Do you play alone or with friends?', hints: ['alone', 'together'] }
];
const fresh = async (over = {}) => { const g = game(GHOSTS, { reply: { ok: true, list: NEW }, ...over }); g.state.walkStep = 'menus'; await g.actions.walkHowCheck(); return g; };
const tick = () => new Promise((r) => setTimeout(r, 0));
/** The page is drawn: they have seen the questions. */
const see = (g) => { g.state.walkStep = 'idea'; g.w.how.seen = true; };
const factsOf = (g) => ownFactsText(ownGame(recordFromState(g.state), dataset));

/* ------------------------------- the very end ------------------------------- */

test('it is looked over from the menus on, once, and its page is the last one before the document', async () => {
  const g = game(GHOSTS, { reply: { ok: true, list: NEW } });
  g.state.walkStep = 'colour';
  g.actions.walkNext();
  assert.equal(g.calls.length, 0, 'not before everything about the game is said');
  assert.deepEqual(g.steps().slice(-3), ['menus', 'name', 'logo'], 'and no page is counted on');
  g.state.walkStep = g.steps().at(-4);
  g.actions.walkNext();
  assert.equal(g.state.walkStep, 'menus');
  assert.equal(g.calls.length, 1);
  assert.ok(!W.lastSettled(g.state), 'the document waits until it is known what is asked');
  await tick();
  assert.deepEqual(g.steps().slice(-4), ['menus', 'name', 'logo', 'idea']);
  g.actions.walkNext();
  assert.equal(g.state.walkStep, 'name');
  g.actions.walkNext();
  assert.equal(g.state.walkStep, 'logo');
  g.actions.walkNext();
  assert.equal(g.state.walkStep, 'idea');
  assert.equal(g.on.done, 0);
  assert.equal(g.calls.length, 1, 'the same words are not looked over twice');
  see(g);
  g.actions.walkNext();
  assert.equal(g.on.done, 1);
  assert.ok(W.lastSettled(g.state));
});

test('nothing missing, AI off or a failed call: from the logo straight to the document', async () => {
  for (const reply of [{ ok: true, list: [] }, { ok: false, reason: 'off' }]) {
    const g = await fresh({ reply });
    assert.ok(!g.steps().includes('idea'), JSON.stringify(reply));
    g.state.walkStep = 'logo';
    g.actions.walkNext();
    assert.equal(g.on.done, 1);
    assert.equal(recordFromState(g.state).leftOpen, undefined);
  }
  const g = await fresh({ reply: null });
  g.state.walkStep = 'logo';
  g.actions.walkNext();
  assert.equal(g.state.walkStep, 'idea', 'tried once more');
  await tick();
  assert.equal(g.on.done, 1, 'and on by itself');
});

test('answers are written, saved and kept; going on with words in the box takes a skip back', async () => {
  const g = await fresh();
  see(g);
  g.actions.walkHowOwn(0, 'Bring thirty ghosts home');
  g.actions.walkHowSkip();
  assert.equal(g.on.done, 1);
  assert.equal(recordFromState(g.state).asked, undefined);
  g.state.walkStep = 'idea';
  g.actions.walkNext();
  assert.deepEqual(recordFromState(g.state).asked.map((x) => x.answer), ['Bring thirty ghosts home.']);
  assert.equal(recordFromState(g.state).leftOpen.length, 2);
  g.d.desc += ' and make friends';
  await g.actions.walkHowCheck();
  assert.equal(g.calls.length, 1, 'whoever answered is not asked anew');
  assert.ok(g.actions.walkHowOld(), 'but can ask for it');
});

test('left empty is still to decide: no answer of ours stands in for it, anywhere', async () => {
  const g = await fresh();
  see(g);
  g.actions.walkNext();
  assert.match(factsOf(g), /STILL TO DECIDE[^\n]*How do you win\?/);
  assert.match(factsOf(g), /- Players: Still to decide/);
  assert.doesNotMatch(factsOf(g), /How it ends|When a player fails/);
  for (const sheet of [null, { ...SHEET, win: 'Score 500 points.', lose: 'The timer runs out.', fixes: NEW.map((x) => ({ line: x.question, fix: '' })) }]) {
    const text = printedText(docOf(g, sheet));
    assert.doesNotMatch(text, /500 points|timer runs out|a suggestion: this/);
    assert.match(text, /Still to decide/);
    for (const x of NEW) assert.ok(text.includes(x.question), x.question);
  }
  /* Settled on the finished document: decided after all. */
  g.d.over = { answers: { win: 'Thirty ghosts are home' } };
  assert.match(printedText(docOf(g, SHEET)), /Thirty ghosts are home/);
  assert.doesNotMatch(factsOf(g), /How do you win\?/);
});

test('the writer and the last reader are told what is open, and a line that answers it anyway goes', async () => {
  const g = await fresh();
  see(g);
  g.actions.walkNext();
  const a = cleanSheetAsk(sheetAsk(recordFromState(g.state), dataset));
  assert.match(buildSheetPrompt(a), /NOT DECIDED BY THE CREATOR: "How do you win\?"/);
  assert.match(buildCheckPrompt(a, ['x']), /"decided"/);
  assert.doesNotMatch(buildSheetPrompt({ ...a, facts: '' }), /NOT DECIDED BY/);
  const lines = ['Upgrades: Between runs you unlock better cards.', 'How do you win?', 'Win: Still to decide.'];
  assert.deepEqual(decidedLines({ decided: [{ line: 1, fix: '' }, { line: 2, fix: '' }, { line: 3, fix: '' }, { line: 9, fix: '' }] }, lines, ['How do you win?']).map((x) => x.line), [lines[0]]);
  assert.deepEqual(decidedLines({ decided: [{ line: 1, fix: '' }] }, lines, []), []);
});

test('a suggestion they clicked is scenery for the writer too, and none of them says how the game works', async () => {
  const idea = 'A dying mind: each card is a memory of guilt';
  const g = await fresh({ reply: { ok: true, list: [] }, worldText: `Hell. ${idea}`, walk: { scene: { picks: { where: { own: 'Hell', idea } } } } });
  const p = buildSheetPrompt(cleanSheetAsk(sheetAsk(recordFromState(g.state), dataset)));
  assert.match(p, /Where it is set[^\n]*Hell\.?\s*$/m);
  assert.match(p, /scenery and nothing more/);
  assert.doesNotMatch(printedText(docOf(g)), /in the creator's words/i);
  /* A document from before this is not written again for it. */
  g.w.how.v = 3;
  assert.equal(sheetFrom(recordFromState(g.state), dataset).clicked, undefined);
  const row = (name, line) => ['mind', name, line, 'souls', 'remember things', 'forgetting', 'sad'];
  const ask = { where: 'hell', play: '', look: '', desc: 'A card game set in hell', like: '', chosen: '', seen: { where: [] }, age: 16 };
  assert.deepEqual(cleanKinds([row('Inside a fever', 'each card is a memory that shapes what happens next'), row('Run like an office', 'demons file every soul and nobody leaves early')], ask).map((x) => x.t.split(':')[0]), ['Run like an office']);
});

/* ------------------------------- what is asked ------------------------------- */

test('only what they typed counts as theirs: a suggestion they clicked is a name, never a rule', async () => {
  const g = game(['Slay the Spire', 'A card game like Slay the Spire set in hell'], { reply: { ok: true, list: [] }, worldText: 'Hell, with lots of fire. A dying mind: each card is a memory of guilt', castText: 'Damned souls who trade memories', walk: { scene: { picks: { where: { own: 'Hell, with lots of fire', idea: 'A dying mind: each card is a memory of guilt' } } } } });
  g.w.castFrom = g.d.castText;
  await g.actions.walkHowCheck();
  const { facts, settled, ...body } = g.calls[0];
  assert.doesNotMatch(JSON.stringify(body), /memory|guilt|trade/);
  assert.equal(body.world, 'Hell, with lots of fire');
  assert.equal(body.clicked, 'A dying mind');
  /* Something typed after the click is theirs, and the suggestion still is not. */
  g.d.worldText += ' and a frozen lake';
  assert.equal(I.askWords(g.d).world, 'Hell, with lots of fire. and a frozen lake');
});

test('a question that names what they never wrote is thrown away, whatever the AI says', () => {
  const hell = Q.cleanIdeaAsk({ desc: 'A card game like Slay the Spire set in hell', age: 16 });
  const q = (question, topic = 'rule', x = {}) => ({ topic, about: 'Cards', question, hints: ['shops', 'winning battles', 'chests'], ...x });
  const kept = (...l) => Q.cleanIdeaQuestions({ questions: l }, hell).map((x) => x.question);
  assert.deepEqual(kept(q('How do you get new cards?', 'gain'), q('How do guilt cards work?'), q('How do you get spells from the memories of trapped souls?'), q('What happens when a delusion card goes wrong?')), ['How do you get new cards?']);
  assert.deepEqual(kept(q('How many layers of hell are there?'), q('Why are you in hell?'), q('How long is a run?')), [], 'no numbers, no lengths, no story');
  assert.deepEqual(Q.cleanIdeaQuestions({ questions: [q('How do you get new cards?', 'gain')] }, hell)[0].hints, ['shops', 'winning battles', 'chests']);
});

test('five at most, none is fine, and one that is settled or that failed its own test is not asked', () => {
  const q = (n) => ({ topic: 'rule', about: 'Cards', question: `What does card ${n} do?`, hints: ['a', 'b'] });
  assert.equal(Q.cleanIdeaQuestions({ questions: ['one', 'two', 'three', 'four', 'five', 'last', 'first'].map(q) }).length, 5);
  assert.deepEqual(Q.cleanIdeaQuestions({ questions: [] }), []);
  assert.equal(Q.cleanIdeaQuestions({}), null);
  const win = { topic: 'win', about: 'Winning', question: 'How do you win?', hints: ['points', 'time'] };
  assert.deepEqual(Q.cleanIdeaQuestions({ questions: [win] }, { age: 12, settled: ['win'] }), []);
  assert.deepEqual(Q.cleanIdeaQuestions({ tested: [{ topic: 'win', guess: true, rebuild: false }], questions: [win] }), []);
});

test('the AI is never told how many to ask', () => {
  const p = Q.buildIdeaPrompt(Q.cleanIdeaAsk({ desc: GHOSTS[1], like: GHOSTS[0], settled: ['win', 'nonsense'], facts: 'FACTS\n- Players: One player\nONLY GUESSES\n- Money: Yes', age: 7 }));
  assert.doesNotMatch(p, /exactly \d|- "win"|Money: Yes/);
  assert.match(p, /None is a good answer/);
  assert.match(p, /RATED 7/);
});

test('a guess at the number of players is not given to the AI as a fact, and one they saw and kept is not asked about', async () => {
  const g = await fresh();
  assert.match(g.calls[0].facts, /- Players: nobody has said/);
  assert.ok(!g.calls[0].settled.includes('players'));
  const seen = game(GHOSTS);
  V.v2Of(seen.d.route).review = { seen: true };
  Object.assign(seen.d.route, { band: 'solo', bandGuess: true });
  await seen.actions.walkHowCheck();
  assert.ok(seen.calls[0].settled.includes('players'));
  assert.doesNotMatch(seen.calls[0].facts, /nobody has said/);
  /* From the test: one shadow with a name, and a guess of two to four. */
  const moth = game(['Metal Gear Solid stealth', 'Sneak through dark rooms, blow out candles and steal back bedtime stories'], { playText: 'Moth, a shadow without an owner' });
  V.v2Of(moth.d.route).review = { seen: true };
  Object.assign(moth.d.route, { band: 'small', bandGuess: true });
  moth.state.design.playerCount = '2-4';
  await moth.actions.walkHowCheck();
  assert.ok(!moth.calls[0].settled.includes('players'));
  assert.match(moth.calls[0].facts, /- Players: nobody has said/);
  const said = game(['', 'A game for one player where you cannot lose: guide ghosts home']);
  await said.actions.walkHowCheck();
  assert.ok(said.calls[0].settled.includes('players') && said.calls[0].settled.includes('lose'));
});

/* ------------------------------- nobody is kept waiting ------------------------------- */

test('a slow AI: the document is made without the questions after a while', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const g = game(GHOSTS, { reply: () => new Promise(() => {}) });
  g.state.walkStep = 'idea';
  g.actions.walkHowCheck();
  g.actions.walkHowWait();
  t.mock.timers.tick(W.HOW_WAIT - 1);
  assert.equal(g.on.done, 0);
  t.mock.timers.tick(2);
  assert.equal(g.on.done, 1);
});

/* ------------------------------- answers in games from before ------------------------------- */

test('an answer beats the guess: in the facts, in the rules of the document and in its own words', async () => {
  const g = await ghosts();
  see(g);
  pick(g, 1, 0);
  g.actions.walkHowOwn(2, 'The ones left outside turn into garden gnomes');
  g.actions.walkNext();
  const facts = factsOf(g);
  assert.match(facts, /Answered when asked "How many ghosts have to reach the crypt\?" \(has to be in the game\): You win when thirty/);
  assert.doesNotMatch(facts.split('ONLY GUESSES')[1] || '', /How it ends|When a player fails/, 'no guess stands beside it');
  assert.deepEqual(sheetAsk(recordFromState(g.state), dataset).idea, undefined, 'only answers about the idea become rules in four parts');
  for (const sheet of [null, { ...SHEET, win: 'Score 500 points.', lose: 'The timer runs out.' }]) {
    const doc = printedText(docOf(g, sheet));
    assert.match(doc, /What the creator decided/);
    assert.match(doc, /thirty of the forty ghosts/);
    assert.match(doc, /garden gnomes/);
    assert.doesNotMatch(doc, /500 points|timer runs out/, 'what the AI made up instead is not printed');
  }
  /* Said in the AI's own way, it stays as the AI wrote it. */
  assert.match(printedText(docOf(g, { ...SHEET, win: 'Win by bringing thirty of the forty ghosts into the crypt before sunrise.' })), /Win by bringing thirty/);
});

test('how many play: "just me" and "2 to 4 players together" both count', async () => {
  const ask = [{ kind: 'gap', topic: 'players', about: 'Players', question: 'How many of you play?', options: opt(['Together', '2 to 4 players guide the ghosts together, each with their own bell.'], ['Alone', 'One player guides all of them alone.']) }];
  const g = await ghosts({ list: ask });
  const own = () => ownGame(recordFromState(g.state), dataset);
  pick(g, 0, 0);
  assert.equal(own().players, '2 to 4 players');
  assert.equal(own().sides, 'Together, on the same side');
  g.actions.walkHowOwn(0, 'just me');
  assert.equal(own().players, 'One player');
  assert.ok(own().solo && !own().sides);
  /* Asked for on the finished document later: that is the last word. */
  g.d.over = { players: '3 players' };
  assert.equal(own().players, '3 players');
  assert.doesNotMatch(factsOf(g), /just me/);
});

test('an answer about a place reaches the world, the picture and the art, and the old picture says it is older', async () => {
  const P = await import('../public/js/guide/world-pic.js');
  const ask = [{ kind: 'gap', topic: 'place', about: 'The crypt', question: 'Where is the crypt?', options: opt(['On an island', 'The crypt stands on a small island in a black pond, with one plank to it.'], ['Up a hill', 'The crypt is at the top of a steep hill with a gate halfway.']) }, GAPS[1]];
  const g = await ghosts({ worldText: 'An old graveyard', list: ask });
  const rec = () => recordFromState(g.state);
  g.w.worldPic = { src: 'data:x', from: P.drawnFrom(g.d, rec()) };
  assert.ok(!P.worldPicStale(g.d, rec()));
  pick(g, 1, 0);
  assert.ok(!P.worldPicStale(g.d, rec()), 'how it is won changes nothing in the picture');
  pick(g, 0, 0);
  assert.equal(rec().worldText, 'An old graveyard. The crypt stands on a small island in a black pond, with one plank to it.');
  assert.ok(P.worldPicStale(g.d, rec()));
  const body = P.worldPicBody(g.d, rec());
  assert.match(body.place, /black pond/);
  assert.match(body.desc, /thirty of the forty/);
  assert.equal(g.d.worldText, 'An old graveyard', 'what they typed there stays as it was');
});

/* ------------------------------- skipped is not decided ------------------------------- */

test('one skipped: it is listed as open, a suggestion is marked, and nothing is called theirs', async () => {
  const g = await ghosts();
  see(g);
  pick(g, 1, 0);
  g.w.how.answers[1].skip = !g.w.how.answers[1].skip;
  pick(g, 2, 0);
  g.w.how.passed = true;
  const record = recordFromState(g.state);
  assert.deepEqual(record.asked.map((x) => x.topic), ['lose']);
  assert.deepEqual(record.leftOpen.map((x) => x.question), [GAPS[0].question, GAPS[1].question]);
  assert.match(factsOf(g).split('ONLY GUESSES')[1], /NOT DECIDED[^\n]*How many ghosts have to reach the crypt/);
  const text = printedText(docOf(g, { ...SHEET, win: 'Bring 30 ghosts home.', open: ['How many ghosts must reach the crypt?', 'Is there music?'] }));
  assert.match(text, /Bring 30 ghosts home \(a suggestion: this is still open\)/);
  assert.equal(text.match(/ghosts (?:have to|must) reach the crypt\?/g).length, 1, 'the same question is not listed twice');
  assert.match(text, /Is there music/);
  /* Taken back: the pick was only laid aside. */
  g.w.how.answers[1].skip = !g.w.how.answers[1].skip;
  assert.equal(recordFromState(g.state).asked.length, 2);
});

test('all skipped: the document is made, and every one of them is open', async () => {
  const g = await ghosts();
  see(g);
  pick(g, 1, 0);
  g.actions.walkHowSkip();
  assert.equal(g.on.done, 1);
  const record = recordFromState(g.state);
  assert.equal(record.asked, undefined);
  assert.equal(record.ideaHow, undefined);
  assert.equal(record.leftOpen.length, 3);
  assert.doesNotMatch(printedText(docOf(g, SHEET)), /thirty of the forty|What the creator decided/);
});

/* Hush, as it came out: the last reading saw "2-4 players" in the document and struck "How many players can sneak through the palace at the same time?" off the list. */
test('a skipped question stays on the list, even when the last reading wants it gone', async () => {
  const g = await ghosts();
  see(g);
  g.actions.walkHowSkip();
  const record = recordFromState(g.state), front = { ...SHEET, fixes: GAPS.map((x) => ({ line: x.question, fix: '' })) };
  const doc = docOf(g, front), text = printedText(doc);
  for (const x of GAPS) assert.ok(text.includes(x.question), x.question);
  const lines = linesToCheck(doc.sections, record).join('\n');
  for (const x of GAPS) assert.ok(!lines.includes(x.question), 'and it is not sent to be read');
});

/* ------------------------------- going back, saved games, changes ------------------------------- */

test('a saved game keeps the answers and the skips and asks nothing again; new questions keep the answers', async () => {
  const g = await ghosts();
  see(g);
  pick(g, 1, 1);
  g.w.how.answers[0].skip = !g.w.how.answers[0].skip;
  g.actions.walkNext();
  const box = new Map(), storage = { getItem: (k) => box.get(k) || null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) };
  saveSession(storage, g.state);
  const again = createState(dataset);
  assert.ok(restoreSession(storage, again, dataset));
  assert.deepEqual(recordFromState(again).asked, recordFromState(g.state).asked);
  assert.deepEqual(recordFromState(again).leftOpen, recordFromState(g.state).leftOpen);
  await g.actions.walkHowCheck();
  assert.equal(g.calls.length, 0);
  g.on.reply = { ok: true, list: [NEW[2]] };
  await g.actions.walkHowCheck({ again: true });
  assert.deepEqual(g.w.how.list.map((q) => q.question), [GAPS[1].question, NEW[2].question]);
  assert.match(recordFromState(g.state).asked[0].answer, /All forty/);
  /* And a call that fails costs them nothing either. */
  g.on.reply = null;
  await g.actions.walkHowCheck({ again: true });
  assert.match(recordFromState(g.state).asked[0].answer, /All forty/);
});

test('a game from before opens as it was: same document, no new questions, nothing called open', async () => {
  const g = game(TORTOISE);
  g.w.how = { key: I.ideaKey(g.d), list: ASKED, answers: [{ pick: ASKED[0].options[0], own: '' }, { pick: null, own: '' }] };
  g.state.walkStep = 'idea';
  await g.actions.walkHowCheck();
  g.actions.walkNext();
  assert.equal(g.calls.length, 0);
  assert.ok(!g.actions.walkHowOld());
  const record = recordFromState(g.state);
  assert.equal(record.ideaHow.length, 1);
  assert.equal(record.leftOpen, undefined);
  assert.equal(record.asked, undefined);
  assert.doesNotMatch(factsOf(g), /NOT DECIDED|Answered when asked/);
});

test('the older questions nobody answered are looked at again under the new rules', async () => {
  const g = older(game(GHOSTS, { reply: { ok: true, list: [NEW[0]] } }), GAPS);
  g.w.how.seen = g.w.how.passed = true;
  await g.actions.walkHowCheck();
  assert.deepEqual(g.w.how.list.map((x) => x.question), ['How do you win?']);
  assert.equal(g.w.how.v, 4);
});

test('"Ask for changes" finds the answer, changes it where it is kept, and can take it out', async () => {
  const g = await ghosts();
  see(g);
  pick(g, 0, 0);
  pick(g, 1, 0);
  g.actions.walkNext();
  const items = () => itemsOf({ name: '', design: g.d, doc: docOf(g, SHEET), own: ownGame(recordFromState(g.state), dataset), sheet: SHEET });
  const target = { name: '', design: g.d };
  assert.ok(items().some((x) => x.id === 'g:1'));
  changeDesign(target, items(), { changes: [{ id: 'g:1', text: 'You win when twenty ghosts are home.' }, { id: 'i:0:said', text: 'Tap a ghost twice to give it a job.' }] });
  assert.match(printedText(docOf(g, SHEET)), /twenty ghosts are home/);
  assert.equal(recordFromState(g.state).ideaHow[0].answer, 'Tap a ghost twice to give it a job.');
  changeDesign(target, items(), { changes: [{ id: 'g:1', text: '' }] });
  assert.equal(recordFromState(g.state).asked, undefined);
  assert.equal(g.calls.length, 0, 'no question is asked for it');
});

test('the rules on content stay: no romance about children by the back door', async () => {
  const g = game(['', 'A dating game in a seaside town for grown ups'], { reply: { ok: true, list: [GAPS[1]] } });
  await g.actions.walkHowCheck();
  g.actions.walkHowOwn(0, 'You win when you romance the 14 year old girl');
  assert.equal(recordFromState(g.state).asked, undefined);
});
