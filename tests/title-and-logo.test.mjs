/**
 * The title and the logo, a page each (2026-12-31, the owner: "have a page just for the title, where they need to justify the title and some
 * suggestions, and then a page for the logo"). A name comes with its reason; the first six logos start by themselves and are never paid for twice.
 *
 * Run:  node tests/title-and-logo.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { createState, recordFromState } = await import('../public/js/guide/state.js');
const { restoreSession, saveSession } = await import('../public/js/guide/session-keep.js');
const { buildProDocument } = await import('../public/js/gdd-pro.js');
const { printedText } = await import('../public/js/doc-changes.js');
const { RouteEngine, applyRouteToState, connectRoute } = await import('../public/js/route/apply.js');
const V = await import('../public/js/route/v2-route.js');
const W = await import('../public/js/guide/walk.js');
const T = await import('../server/title-ideas.mjs');
const { createLogoHandler } = await import('../server/logo-draw.mjs');

const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
dataset.arch = arch;
connectRoute(dataset);
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));
const tick = () => new Promise((r) => setTimeout(r, 5));

const NAMES = [{ name: 'Rent’s Due', why: 'It sounds like a landlord at the door, and you wonder what he wants from a ghost.' }, { name: 'Check Out', why: 'It is what guests do and what the ghosts will not, so the joke is in the name.' }, { name: 'Night Desk', why: 'Somebody has to sit there at night, and you can guess it will not be quiet.' }];
function game({ reply = { ok: true, list: NAMES }, logos = false } = {}) {
  const state = createState(dataset), a = RouteEngine.newState(), desc = 'You run a haunted hotel and fight the ghosts that did not pay';
  a.desc = desc; V.v2Of(a); V.settleDescribed(arch, a, { text: desc, read: null }); a.age = 'pegi12';
  Object.assign(state.design, { route: a, desc, tone: 'full-of-wonder', worldSetting: 'medieval-fantasy', palette: 'dark-one-glow', confirmed: { palette: true } });
  Object.assign(W.walkOf(state), { age: true, feel: true, world: true });
  assert.ok(applyRouteToState(state, dataset, lib).ok);
  state.screen = 'design';
  const calls = [], on = { done: 0, reply };
  const make = (s) => W.walkActions({ state: s, data: dataset, lib }, { navigate: (r) => { s.walkStep = r.step; }, render() {}, save() {}, touched() {}, finish() { on.done += 1; }, record: () => recordFromState(s), cutSheet: async () => [],
    getJson: async () => ({ on: logos }), postJson: async (url, body) => { if (url !== '/api/title-ideas') return { ok: true, list: [] }; calls.push(body); return on.reply; } });
  return { state, d: state.design, w: W.walkOf(state), actions: make(state), make, calls, on };
}
const again = (g) => { const box = new Map(), storage = { getItem: (k) => box.get(k) || null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) }; saveSession(storage, g.state); const s = createState(dataset); assert.ok(restoreSession(storage, s, dataset)); s.screen = 'design'; s.walkStep = 'logo'; return s; };
const docOf = (state) => printedText(buildProDocument({ dataset, lib, record: recordFromState(state), edits: {}, authored: {}, ai: null, front: null, mobs: [] }));

/* ------------------------------- the title ------------------------------- */

test('names are thought of while they do the menus, from the whole idea, once; "More names" never brings one back', async () => {
  const g = game();
  g.state.walkStep = 'menus';
  g.actions.walkNext();
  await tick();
  assert.equal(g.state.walkStep, 'name');
  assert.equal(g.calls.length, 1);
  assert.match(g.calls[0].desc, /haunted hotel/);
  assert.equal(g.calls[0].feel, 'full of wonder');
  await g.actions.walkTitles();
  assert.equal(g.calls.length, 1);
  await g.actions.walkTitles({ more: true });
  assert.deepEqual(g.calls[1].seen, NAMES.map((x) => x.name));
  g.on.reply = { ok: false, reason: 'failed' };
  await g.actions.walkTitles({ more: true });
  assert.equal(g.w.titles.list.length, 3, 'a failure keeps the ones on the page');
});

test('a pick brings its reason; a reason they wrote stays; both reach the document, until it is renamed', async () => {
  const g = game();
  await g.actions.walkTitles();
  g.actions.walkTitlePick(NAMES[0].name);
  assert.equal(g.d.nameWhy, NAMES[0].why);
  g.actions.walkTitlePick(NAMES[1].name);
  assert.equal(g.d.nameWhy, NAMES[1].why, 'one of ours is replaced by the next');
  g.actions.walkTitleWhy('My nan said it every morning.');
  g.actions.walkTitlePick(NAMES[2].name);
  assert.equal(g.d.nameWhy, 'My nan said it every morning.');
  assert.match(docOf(g.state), /Why it is called Night Desk[\s\S]*My nan said it/);
  assert.match(docOf(again(g)), /My nan said it/);
  g.state.gameName = 'Something Else';
  assert.doesNotMatch(docOf(g.state), /My nan said it|Why it is called/);
});

test('no name and no reason are fine, and a game from before with a name only opens as it was', () => {
  const g = game();
  g.state.walkStep = 'name';
  g.actions.walkNext();
  assert.equal(g.state.walkStep, 'logo');
  g.state.gameName = 'Old Game';
  assert.equal(recordFromState(g.state).nameWhy, undefined);
  assert.doesNotMatch(docOf(g.state), /Why it is called/);
});

test('names that are a pattern, too close to a game, invented, seen or empty praise are thrown away', () => {
  const why = 'It sounds like the last call at a stop, so somebody is about to be left behind.';
  const kept = (...l) => T.cleanTitles({ names: l.map((x) => ({ why, near: 'none', close: false, adds: '', ...x })) }, T.cleanTitleAsk({ desc: 'cards in hell', like: 'Slay the Spire', age: 16, seen: ['Grim Hand'] })).map((x) => x.name);
  assert.deepEqual(kept({ name: 'Hell Kerfuffle' }, { name: 'Wobbly Hell' }, { name: 'Hell: Day One' }, { name: 'Legends of the Hell' }, { name: 'Slay the Spire' }, { name: 'Inked', close: true }, { name: 'The Pit Broker', adds: 'the player is a broker' }, { name: 'Grim Hands' }, { name: 'No Redraws', why: 'It is a catchy and memorable name for a game like this one.' }, { name: 'Paper Hell' }), ['Paper Hell']);
  assert.equal(kept(...['Last Bus', 'Cold Tea', 'Loud Moth', 'Nine Doors', 'Old Salt', 'Tin Roof', 'Wet Paint'].map((name) => ({ name }))).length, 6);
});

/* ------------------------------- the logo ------------------------------- */

/** The page's own fetch, answered line by line. */
const lines = (...l) => ({ body: new ReadableStream({ start(c) { for (const x of l) c.enqueue(new TextEncoder().encode(`${JSON.stringify(x)}\n`)); c.close(); } }) });
async function withFetch(answer, fn) { const old = globalThis.fetch, sent = []; globalThis.fetch = async (url, o) => { sent.push(JSON.parse(o.body)); return answer(sent.length); }; try { return await fn(sent); } finally { globalThis.fetch = old; } }

test('the six start by themselves once for a name: not on coming back, a reload or a new name', () => withFetch(() => lines({ ideas: ['a'] }, { ok: false, reason: 'failed' }), async (sent) => {
  const g = game({ logos: true });
  g.state.walkStep = 'logo';
  g.actions.walkLogoStatus();
  await tick();
  assert.equal(g.actions.walkLogoArrive({}), '', 'no name, nothing drawn');
  g.state.gameName = 'Night Desk';
  assert.equal(g.actions.walkLogoArrive({ why: 'x' }), 'draw');
  await tick();
  assert.equal(sent.length, 1);
  assert.deepEqual([sent[0].step, sent[0].name, sent[0].why], ['first', 'Night Desk', 'x']);
  assert.equal(g.actions.walkLogoArrive({}), '', 'not again, also when it failed');
  g.state.gameName = 'Check Out';
  assert.equal(g.actions.walkLogoArrive({}), '', 'a new name is offered new ones, by a button');
  const s = again(g), actions = g.make(s);
  s.logos = { on: true };
  assert.equal(actions.walkLogoArrive({}), '');
  await tick();
  assert.equal(sent.length, 1);
}));

test('a set is asked for with what was shown before, and a change with how the picked one was made', () => withFetch(() => lines({ ok: false, reason: 'failed' }), async (sent) => {
  const g = game({ logos: true });
  g.state.walkStep = 'logo'; g.state.gameName = 'Night Desk'; g.state.logos = { on: true };
  g.w.logo = { sets: [{ kind: 'first', name: 'Night Desk', items: [{ src: 'a', idea: 'x', style: 'ink', mono: true }, { src: 'b', idea: 'y' }] }], at: 1, shown: ['plain-3'], seen: ['A bell stamp'] };
  await g.actions.walkLogoPick(1, 0, async () => 'a');
  assert.deepEqual([g.w.logo.src, g.w.logo.style, g.w.logo.mono], ['a', 'ink', true]);
  await g.actions.walkLogoDraw('first', {});
  await g.actions.walkLogoDraw('more', {});
  assert.deepEqual([sent[0].shown, sent[0].seen, sent[1].style, sent[1].mono], [['plain-3'], ['A bell stamp'], 'ink', true]);
  await g.actions.walkLogoPick(1, 1, async () => 'b');
  assert.equal(g.w.logo.style, undefined, 'one from a game from before is used as it is');
}));

test('in the document a logo in one ink is shown white on dark and black on pale; any other as it is', () => {
  const g = game();
  g.state.gameName = 'Night Desk';
  const doc = (more) => buildProDocument({ dataset, lib, record: recordFromState(g.state), edits: {}, authored: {}, ai: null, front: null, mobs: [], logo: 'L', ...more });
  const items = (d) => d.sections.flatMap((s) => s.blocks).find((b) => b && b.title === 'The logo').items;
  assert.deepEqual(items(doc({ logoInk: true })).map((x) => [x.key, Boolean(x.turn), x.ground]), [['Logo', false, '#16161a'], ['LogoPale', true, '#F2EFE8']]);
  assert.equal(items(doc({})).length, 1);
  assert.equal(doc({ logoInk: true }).cover.logo, 'L', 'it is on the cover whatever its colour');
});

test('where Forge can’t draw, nothing is asked for', () => withFetch(() => lines({}), async (sent) => {
  const g = game();
  g.state.walkStep = 'logo'; g.state.gameName = 'Night Desk';
  g.actions.walkLogoStatus();
  await tick();
  assert.equal(g.actions.walkLogoArrive({}), '');
  assert.equal(sent.length, 0);
}));

test('a page that was reloaded picks its drawing up', () => withFetch((n) => (n === 1 ? new Promise(() => {}) : lines({ ideas: ['a'] }, { ok: false, reason: 'gone' })), async (sent) => {
  const g = game({ logos: true });
  g.state.walkStep = 'logo'; g.state.gameName = 'Night Desk'; g.state.logos = { on: true };
  g.actions.walkLogoArrive({});
  await tick();
  const s = again(g), actions = g.make(s);
  s.logos = { on: true };
  assert.equal(actions.walkLogoArrive({}), 'resume');
  await tick();
  assert.equal(sent[1].job, sent[0].job);
  assert.equal(sent[1].resume, true);
  assert.equal(s.logoWhy, 'gone');
  assert.equal(actions.walkLogoArrive({}), '', 'and never starts another by itself');
}));

test('a cut connection is not the end of a drawing: it is picked up again, and nothing half done is kept', () => withFetch((n) => (n === 1 ? { body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('{"ideas":["a"]}\n')); c.error(new Error('cut')); } }) } : lines({ ideas: ['a'] }, { ok: false, reason: 'failed' })), async (sent) => {
  const g = game({ logos: true });
  g.state.walkStep = 'logo'; g.state.gameName = 'Night Desk'; g.state.logos = { on: true };
  g.actions.walkLogoArrive({});
  await tick();
  const l = again(g).design.walk.logo;
  assert.ok(l.job, 'the job is still on the save, for a page that was reloaded');
  assert.equal((l.sets || []).length, 0);
  await new Promise((r) => { setTimeout(r, 1700); });
  assert.deepEqual(sent.map((x) => [x.job === sent[0].job, Boolean(x.resume)]), [[true, false], [true, true]]);
}));

const call = (handler, body) => new Promise((done) => {
  const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]), { method: 'POST', headers: {}, socket: { remoteAddress: '10.0.0.1' } }), out = [];
  const res = { destroyed: false, setHeader() {}, writeHead() {}, write(x) { out.push(x); }, end(x) { if (x) out.push(x); done(out.join('').trim().split('\n').map((l) => JSON.parse(l))); } };
  handler(req, res);
});
test('the server draws one job once, whoever reads along, and never starts one it is only asked to pick up', async () => {
  let made = 0, go;
  const wait = new Promise((r) => { go = r; });
  const handler = createLogoHandler({ maker: { status: () => ({ on: true }), make: async (b, who, say) => { made += 1; say({ ideas: ['a'] }); await wait; say({ i: 0, image: 'x' }); return { done: true }; } } });
  const ask = { step: 'first', name: 'Night Desk', job: 'abcdefgh-1' };
  const one = call(handler, ask);
  await tick();
  const two = call(handler, { ...ask, resume: true });
  await tick();
  go();
  assert.deepEqual(await one, [{ ideas: ['a'] }, { i: 0, image: 'x' }, { done: true }]);
  assert.deepEqual(await two, await one);
  assert.deepEqual(await call(handler, { ...ask, resume: true }), await one, 'also a moment after it was done');
  assert.equal(made, 1);
  assert.deepEqual(await call(handler, { ...ask, job: 'zzzzzzzz-9', resume: true }), [{ ok: false, reason: 'gone' }]);
  assert.equal(made, 1);
});
