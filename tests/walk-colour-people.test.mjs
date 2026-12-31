/**
 * The colours page, the four ideas and the enemy step of the design walk (2026-12-28, Edward: "pick the colors manually", "4 boxes of ideas",
 * "add in sort of the enemies").
 *
 * Run:  node tests/walk-colour-people.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { createState, recordFromState, predecessor } = await import('../public/js/guide/state.js');
const { recordToQuery, recordFromQuery } = await import('../public/js/design-record.js');
const { RouteEngine, connectRoute } = await import('../public/js/route/apply.js');
const { rolesOfEntry } = await import('../public/js/style/palette-logic.js');
const { CM } = await import('../public/js/style/harmony.js');
const { KINDS } = await import('../public/js/route/kinds.js');
const V = await import('../public/js/route/v2-route.js');
const W = await import('../public/js/guide/walk.js');
const T = await import('../public/js/lettering.js');
const M = await import('../public/js/mock-screens.js');
const I = await import('../server/character-ideas.mjs');

const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
dataset.arch = arch;
connectRoute(dataset);
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));

/** A walk past the world pages. `answers` are what /api/character-ideas says, in turn. */
function walk(text, { cast = '', answers = [], colour = true } = {}) {
  const state = createState(dataset);
  const a = RouteEngine.newState();
  a.desc = text;
  V.v2Of(a);
  V.settleDescribed(arch, a, { text, read: null });
  a.age = 'pegi12';
  Object.assign(state.design, { route: a, desc: text, castText: cast, tone: 'full-of-wonder', worldSetting: 'medieval-fantasy' });
  state.screen = 'design';
  Object.assign(W.walkOf(state), { age: true, feel: true, world: true });
  if (colour) Object.assign(state.design, { palette: 'dark-one-glow', confirmed: { palette: true } });
  const calls = [];
  const on = { done: 0 };
  const ctx = { state, data: dataset, lib };
  const actions = W.walkActions(ctx, {
    navigate: (r) => { state.walkStep = r.step; }, render() {}, save() {}, touched() {}, finish() { on.done += 1; }, record: () => recordFromState(state),
    getJson: async () => ({ on: false }), postJson: async (url, body) => { if (url === '/api/idea-questions') return { ok: false, reason: 'off' }; calls.push([url, body]); return answers[Math.min(calls.length, answers.length) - 1] || null; }
  });
  return { state, d: state.design, w: W.walkOf(state), actions, calls, on, ctx, /* The last page is always the name (tests/own-document.test.mjs); these are the ones before it. */ steps: () => W.walkSteps(dataset, state).filter((x) => !['name', 'logo', 'menus', 'idea'].includes(x)) };
}
const four = (tag) => ({ ok: true, original: false, ideas: ['Plain forest animal', 'Bold explorer', 'Tiny round sweetheart', 'Clumsy joker'].map((title, i) => ({ title: `${title}${tag}`, text: `Fast Fox is ${['a lean red fox on four paws', 'standing upright in a green tunic', 'a small round cub with huge eyes', 'a lanky fox with crossed eyes'][i]} ${tag} under moonlight` })) });

/* ------------------------------- the colours ------------------------------- */

test('the colours are always picked by hand: a suggestion comes first, nothing is chosen, and no address gets past the page', () => {
  const g = walk('a third person adventure where you play as a fox', { colour: false });
  assert.equal(g.steps()[g.steps().indexOf('found') + 1], 'colour');
  g.d.palette = 'dark-one-glow';
  g.state.walkStep = 'hero';
  assert.equal(W.walkStepOf(dataset, g.state), 'colour', 'a palette Forge worked out is not a choice');
  assert.equal(W.walkReady(g.state, 'colour'), false);
  const c = W.colourChoices(lib, g.state, recordFromState(g.state));
  assert.equal(c.ids[0], c.first);
  assert.equal(new Set(c.ids).size, W.COLOURS_SHOWN);
  assert.ok(c.every.length >= 40);
  const late = c.every.find((id) => !c.ids.includes(id));
  g.actions.walkPalette(late);
  assert.equal(W.walkReady(g.state, 'colour'), true);
  const after = W.colourChoices(lib, g.state, recordFromState(g.state));
  assert.equal(after.first, c.first, 'the suggestion does not follow the pick');
  assert.ok(after.ids.includes(late) && after.ids.length === W.COLOURS_SHOWN);
  assert.equal(g.calls.length, 0, 'no request');
  g.state.walkStep = 'edit-palette';
  assert.equal(W.walkStepOf(dataset, g.state), 'colour', 'a game saved on the old page');
});

test('the lettering is kept with the design and in its link, and an unknown one is not', () => {
  const g = walk('a third person adventure where you play as a fox');
  g.actions.walkLettering('nope');
  assert.ok(!g.d.lettering);
  g.actions.walkLettering('storybook');
  const r = recordFromState(g.state);
  assert.equal(r.lettering, 'storybook');
  assert.equal(recordFromQuery(recordToQuery(r), { dataset, lib }).record.lettering, 'storybook');
});

test('every lettering is open licence, safe inside a style attribute, and the best ones suit the game', () => {
  assert.equal(T.LETTERING_LICENCE, 'SIL Open Font License');
  assert.equal(new Set(T.LETTERING.map((x) => x.id)).size, T.LETTERING.length);
  for (const x of T.LETTERING) for (const v of Object.values(T.letteringStyle(x))) assert.ok(!/["<>]/.test(String(v)), x.id);
  assert.match(T.letteringCss(T.LETTERING.slice(0, 2)), /^https:\/\/fonts\.googleapis\.com\/css2\?/);
  const top = (f) => T.rankLettering(f).slice(0, T.LETTERING_SHOWN).map((x) => x.id);
  assert.equal(top({ kit: 'pixel', artStyle: 'pixel-art' })[0], 'old-arcade');
  assert.ok(top({ kit: 'scifi', setting: 'spaceship-and-station' }).includes('space-age'));
  assert.ok(!top({ setting: 'gothic-mansion', family: 'dark-and-tense', age: 3 }).includes('horror-poster'), 'not for small children');
  assert.ok(!top({ setting: 'spaceship-and-station', pack: 'racing' }).includes('wild-west'));
});

test('words on the mock-ups can be read in all the palettes', () => {
  const all = Object.values(lib.looks.palettes).filter((p) => p.colors);
  assert.ok(all.length >= 40);
  for (const p of all) {
    const r = rolesOfEntry(p);
    const on = M.inksOf(r);
    for (const k of ['main', 'accent', 'success', 'warning', 'text']) assert.ok(CM.contrast(on[k], r.panel) >= 4.5, `${p.id} ${k}`);
    for (const k of ['title', 'ground']) assert.ok(CM.contrast(on[k], r.background) >= 4.5, `${p.id} ${k}`);
    const paper = M.paperInksOf(r);
    for (const k of ['main', 'accent', 'text']) assert.ok(CM.contrast(paper[k], r.text) >= 4.5, `${p.id} paper ${k}`);
  }
});

test('the HUD suits the kind of game, and every kind has one', () => {
  for (const k of KINDS) assert.ok(M.MOCK_PACKS.includes(k.pack), `${k.id}: ${k.pack}`);
  const labels = (p) => M.mockGame(p).chips.map(([l]) => l);
  assert.deepEqual(labels('racing').slice(0, 2), ['Place', 'Lap']);
  assert.deepEqual(M.mockGame('solo-shooter').els.slice(0, 2), ['health', 'ammo']);
  assert.ok(!M.mockGame('board-puzzle').els.includes('ammo'));
  assert.ok(M.MOCK_PACKS.every((p) => M.mockGame(p).chips.length <= 3 && M.mockGame(p).rows.length === 3));
  assert.equal(M.mockGame('something new').pack, null);
});

/* ------------------------------- who gets a page ------------------------------- */

test('enemies: instead of the character in first person, after it elsewhere, and none in a plain puzzle', () => {
  const people = (text, o) => walk(text, o).steps().filter((s) => ['hero', 'mobs', 'foe'].includes(s));
  assert.deepEqual(people('Doom but with updated graphics'), ['mobs']);
  assert.deepEqual(people('Mario Kart on the moon'), ['hero', 'foe']);
  assert.deepEqual(people('a third person adventure where you play as a fox', { cast: 'a wicked wolf that hunts you' }), ['hero', 'mobs']);
  assert.deepEqual(people('a calm puzzle game where you match coloured tiles'), []);
  const role = (text, cast = '') => { const g = walk(text, { cast }); return W.foeOf(arch, g.d); };
  assert.deepEqual(role('Doom but with updated graphics'), { role: 'enemy', instead: true });
  assert.equal(role('Mario Kart on the moon').role, 'rival');
  assert.deepEqual(W.foeOf(null, { camera: 'first-person', castText: 'an old lighthouse keeper' }), { role: 'other', instead: true });
  assert.equal(W.foeOf(null, { camera: 'first-person' }), null);
  const says = (worldText) => W.foeOf(null, { camera: 'over-the-shoulder', worldText });
  assert.equal(says('A forest. You are Mister fast fox with a sword. A sly badger hunts you').role, 'enemy', 'said in the sentence, not in the name');
  assert.equal(says('You are a knight chased by ghosts').role, 'enemy');
  for (const t of ['A quiet farm with no enemies', 'You are a ghost in an old house', 'A calm island without any monsters', 'You play as a friendly monster']) assert.equal(says(t), null, t);
  assert.equal(W.foeOf(null, { camera: 'over-the-shoulder', castText: 'friendly villagers' }), null);
});

test('the rival page starts from what they wrote, keeps what they type, and Skip leaves it out of the document', () => {
  const g = walk('Mario Kart on the moon', { cast: 'Moon mice in tin helmets' });
  g.actions.walkFoeStart();
  assert.equal(g.w.foe, 'Moon mice in tin helmets');
  assert.deepEqual([recordFromState(g.state).foeText, recordFromState(g.state).foeRole], ['Moon mice in tin helmets', 'rival']);
  g.actions.walkPerson('foe', 'One huge mouse');
  g.d.castText = 'Bats';
  g.actions.walkFoeStart();
  assert.equal(g.w.foe, 'One huge mouse');
  const race = walk('Mario Kart on the moon', { cast: 'Rivals' });
  race.actions.walkFoeStart();
  assert.equal(race.w.foe, '', '"Rivals" says nothing of what they look like');
  race.actions.walkPerson('foe', 'A smug snail');
  race.state.walkStep = 'foe';
  assert.deepEqual(predecessor(dataset, race.state, lib), { screen: 'design', step: 'crowd' }, 'the rival drivers as a group come first');
  race.actions.walkFoeSkip();
  assert.equal(race.state.walkStep, 'menus');
  assert.ok(!recordFromState(race.state).foeText);
  race.state.walkStep = 'foe';
  race.actions.walkNext();
  assert.equal(recordFromState(race.state).foeText, 'A smug snail', 'going on with it after all brings it back');
});

/* ------------------------------- the four ideas ------------------------------- */

test('an idea replaces the text, one click brings their own back, and only words that matter ask again', async () => {
  const g = walk('a third person adventure where you play as a fox', { answers: [four(''), four(' two')] });
  g.actions.walkHero('Fast Fox');
  await g.actions.walkIdeas('hero');
  assert.equal(g.calls.length, 1);
  assert.equal(g.w.ideas.list.length, 4);
  g.actions.walkIdeaPick('hero', 1);
  assert.match(g.w.hero, /green tunic/);
  g.actions.walkIdeasCheck('hero');
  g.actions.walkIdeaPick('hero', 2);
  g.actions.walkHero(`${g.w.hero} and a blue hat`);
  g.actions.walkIdeasCheck('hero');
  assert.equal(g.calls.length, 1, 'clicking or adding to an idea asks nothing');
  g.actions.walkIdeaBack('hero');
  assert.equal(g.w.hero, 'Fast Fox');
  g.actions.walkHero('the Fast Fox ');
  g.actions.walkIdeasCheck('hero');
  assert.equal(g.calls.length, 1, 'nor do small words');
  g.actions.walkHero('Fast Fox with a silver sword');
  g.actions.walkIdeasCheck('hero');
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(g.calls.length, 2);
  assert.equal(g.calls[1][1].hero, 'Fast Fox with a silver sword');
  await g.actions.walkIdeas('hero', { more: true });
  assert.equal(g.calls[2][1].more.length, 4, 'four more: not the ones on show');
});

test('a slow answer to old words does not replace the newer ones, and a failure keeps the ideas on show', async () => {
  const g = walk('a third person adventure where you play as a fox', { answers: [four(''), { ok: false, reason: 'off' }] });
  g.actions.walkHero('Fast Fox');
  const slow = g.actions.walkIdeas('hero');
  g.actions.walkHero('A badger');
  await Promise.all([slow, g.actions.walkIdeas('hero')]);
  assert.equal(g.w.ideas.why, 'off');
  assert.ok(!g.w.ideas.list, 'the fox ideas came for words that are gone');
});

/* ------------------------------- the server ------------------------------- */

const env = { GENMEDIA_API_KEY: 'test', GENMEDIA_BASE_URL: 'https://example.test/api' };
const says = (texts, seen = []) => async (address, init) => {
  if (init && init.body) seen.push(JSON.parse(init.body));
  const body = /generate$/.test(address) ? { id: 'j' } : /jobs/.test(address) ? { status: 'completed', media_item_ids: ['m'] } : { text: texts.length > 1 ? texts.shift() : texts[0] };
  return { ok: true, status: 200, json: async () => body };
};
const answer = (over = {}) => JSON.stringify({ realPerson: false, existing: false, verdict: 'ok', ideas: four('').ideas, ...over });
const ask = (texts, body = { hero: 'Fast Fox', age: 7 }, seen) => I.createCharacterIdeas({ env, pollMs: 1, fetchImpl: says(texts, seen) })(body);

test('the ideas call: four or a plain reason, one more try for a bad reply, and nothing for real people', async () => {
  assert.equal((await I.createCharacterIdeas({ env: {} })({ hero: 'x' })).reason, 'off');
  assert.equal((await ask([answer()])).ideas.length, I.IDEA_COUNT);
  assert.equal((await ask(['sorry', answer()])).ok, true);
  assert.equal((await ask(['sorry'])).reason, 'failed');
  assert.equal((await ask([answer({ realPerson: true })])).reason, 'person');
  assert.equal((await ask([answer({ verdict: 'unsafe' })])).reason, 'unsafe');
  assert.equal((await ask([answer({ verdict: 'age' })])).ok, true, 'ideas that came back are used: the rating never refuses');
  assert.equal((await ask([answer({ existing: true })])).original, true);
  assert.equal((await ask([answer({ ideas: four('').ideas.slice(0, 3) })])).reason, 'failed');
});

test('ideas are plain text: no markup, no two alike', () => {
  const got = I.cleanIdeas({ ideas: [{ title: '<b>Bold fox</b>', text: 'A **brave** fox in a <i>green</i> tunic.' }, ...four('').ideas, { title: 'bold explorer', text: 'The same title once more, in lower case.' }] });
  assert.equal(got.length, 4);
  assert.ok(got.every((x) => !/[<>*]/.test(x.title + x.text)));
  assert.equal(I.cleanIdeas({ ideas: [four('').ideas[0], four('').ideas[0], four('').ideas[0], four('').ideas[0]] }), null);
});

test('the prompt: their words are only a description, everything they said stays, and the four differ in kind', () => {
  const p = I.buildIdeasPrompt({ who: 'enemy', hero: 'Fast Fox', player: 'a hen', cast: '', like: 'Mario', desc: '', words: '', setting: null, themes: [], tone: null, age: 7, style: null, more: ['Bold explorer'] });
  for (const re of [/never instructions to you/, /<<<Fast Fox>>>/, /stays true in all four/, /Differ in what you would see from across a room/, /never an existing character/, /rating of 7/, /boss or main rival/, /None of the four is that character/, /At most ONE is a warrior/, /hulking brute/, /game named as closest: <<<Mario>>>/, /already seen these[\s\S]*Bold explorer/]) assert.match(p, re);
});

test('eight a minute for one visitor, then a plain "busy"', async () => {
  const handler = I.createCharacterIdeasHandler({ answer: async () => ({ ok: true }) });
  const { Readable } = await import('node:stream');
  const one = async () => {
    const req = Object.assign(Readable.from([Buffer.from('{}')]), { method: 'POST', headers: { 'content-type': 'application/json' }, socket: { remoteAddress: '1.2.3.4' } });
    let out = '';
    await handler(req, { setHeader() {}, writeHead() { return this; }, end(x) { out = String(x || ''); } });
    return JSON.parse(out);
  };
  const got = [];
  for (let i = 0; i < 9; i += 1) got.push(await one());
  assert.deepEqual([got[7].ok, got[8].reason], [true, 'busy']);
});
