/**
 * Renders EVERY guide screen, for a story game and a shooter, with a small stand-in for the browser's DOM, and fails on
 * any throw. This is the test that would have caught "This screen failed to render. strip is not defined" (the app turns a
 * throw into that message, so nothing else notices). It checks that screens can be built; layout is checked in the browser.
 *
 * Run:  node tests/render-all-screens.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

/* ---------- a stand-in DOM: enough for h(), the screens and the scene panel to build into ---------- */
class FakeNode {
  constructor(tag) {
    this.tagName = String(tag || '').toUpperCase(); this.children = []; this.attrs = {}; this.style = { setProperty() {}, cssText: '' }; this.dataset = {}; this.childNodes = [];
    this.listeners = {}; this.className = ''; this.textContent = ''; this.hidden = false; this.value = '';
    const self = this;
    this.classList = { add(...c) { self.className = [...new Set((self.className + ' ' + c.join(' ')).split(/\s+/).filter(Boolean))].join(' '); }, remove(...c) { self.className = self.className.split(/\s+/).filter((x) => x && !c.includes(x)).join(' '); }, toggle(c, on) { on === false || (on === undefined && self.className.split(/\s+/).includes(c)) ? this.remove(c) : this.add(c); }, contains: (c) => self.className.split(/\s+/).includes(c) };
  }
  append(...n) { for (const x of n) this.children.push(x); }
  appendChild(n) { this.children.push(n); return n; }
  prepend(...n) { this.children.unshift(...n); }
  replaceChildren(...n) { this.children = n; }
  before() {} after() {} remove() {} focus() {} click() {} scrollIntoView() {}
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  removeEventListener() {}
  querySelector() { return new FakeNode('div'); }
  querySelectorAll() { return []; }
  closest() { return null; }
  getContext() { return new Proxy({}, { get: (_, k) => (k === 'canvas' ? this : () => ({})), set: () => true }); }
  getBoundingClientRect() { return { width: 640, height: 360, left: 0, top: 0 }; }
  get clientWidth() { return 640; }
  get firstChild() { return this.children[0] || null; }
  cloneNode() { return new FakeNode(this.tagName); }
}
const doc = { createElement: (t) => new FakeNode(t), createElementNS: (_, t) => new FakeNode(t), createTextNode: (t) => { const n = new FakeNode('#text'); n.textContent = t; return n; }, createDocumentFragment: () => new FakeNode('#frag'), importNode: (n) => n, body: new FakeNode('body'), head: new FakeNode('head'), documentElement: new FakeNode('html'), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, title: '' };
globalThis.Node = FakeNode;
globalThis.document = doc;
globalThis.window = globalThis;
globalThis.location = { hash: '', search: '', href: 'http://localhost/' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.sessionStorage = globalThis.localStorage;
globalThis.DOMParser = class { parseFromString() { return { documentElement: new FakeNode('svg') }; } };
globalThis.Image = class { set src(_) { this.onload && this.onload(); } };
globalThis.ResizeObserver = class { observe() {} };
globalThis.requestAnimationFrame = (f) => f();
globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({}), text: async () => '' });

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { emptyRecord, applyDefaults } = await import('../public/js/design-record.js');
const { createState, applyRecordToState, recordFromState } = await import('../public/js/guide/state.js');
const { rulesFill } = await import('../public/js/business/engine.js');
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));

const screensDir = path.join(root, 'public', 'js', 'guide', 'screens');
const renderers = [];
for (const file of (await readdir(screensDir)).filter((f) => f.endsWith('.js'))) {
  const mod = await import(pathToFileURL(path.join(screensDir, file)).href);
  for (const [name, fn] of Object.entries(mod)) if (/^render[A-Z]/.test(name) && typeof fn === 'function') renderers.push({ file, name, fn });
}

const noop = new Proxy(function () {}, { get: () => noop, apply: () => noop });
const actions = new Proxy({}, { get: () => () => {} });

/** A game that has been through the questions, as a session state. `typeKey` picks the game type. */
function session(typeKey, screen) {
  const record = applyDefaults({ ...emptyRecord(), gameTypeKey: typeKey, brandKey: 'original', setting: 'haunted-house', tone: 'tense-then-sudden', name: 'Test game' }, lib);
  const state = createState(dataset);
  applyRecordToState(state, record, dataset);
  state.screen = screen;
  state.categoryKey = dataset.gameTypes[typeKey].category;
  state.design.confirmed = {};
  /* The business case page draws the cards the rules fill-in made (the app makes them when the page opens). */
  if (screen === 'business') state.design.business = rulesFill(recordFromState(state), dataset, lib, null);
  return { data: dataset, lib, nameBanks: {}, state, store: { list: () => [], load: () => null, save() {}, remove() {} }, actions };
}

const typeKeys = Object.keys(dataset.gameTypes);
const story = typeKeys.find((k) => /^adventure_/.test(k)) || typeKeys[0];
const shooter = typeKeys.find((k) => /^combat_/.test(k)) || typeKeys[1];
const SCREEN_OF = { renderHome: 'home', renderCategory: 'category', renderGameType: 'gametype', renderQuestion: 'question', renderBrand: 'brand', renderRestriction: 'restriction', renderSummary: 'summary', renderExperience: 'experience', renderWalkthrough: 'walkthrough', renderPlaceholder: 'placeholder', renderShape: 'shape', renderSetting: 'setting', renderTone: 'tone', renderSignoff: 'signoff', renderName: 'name', renderTeam: 'team', renderLogic: 'logic', renderAssets: 'assets', renderCamera: 'camera', renderControls: 'controls', renderRoute: 'route', renderWin: 'win', renderArtFamily: 'artfamily', renderArtStyle: 'artstyle', renderColours: 'colours', renderUiStyle: 'menus', renderMinimap: 'minimap', renderLook: 'look', renderLightPage: 'light', renderCharacters: 'characters', renderBuildWorld: 'buildworld', renderHud: 'hud', renderHudContents: 'hudcontents', renderFinish: 'finish' };

test('the screen modules export their renderers (the sweep is not empty)', () => {
  assert.ok(renderers.length >= 30, `${renderers.length} renderers found`);
  for (const name of ['renderColours', 'renderUiStyle', 'renderMinimap', 'renderLook', 'renderSignoff', 'renderRoute']) assert.ok(renderers.some((r) => r.name === name), name);
});

for (const [label, typeKey] of [['a story adventure', story], ['a shooter', shooter]]) {
  test(`every screen renders for ${label} (${typeKey}) without throwing`, async () => {
    const failures = [];
    for (const r of renderers) {
      const screen = SCREEN_OF[r.name] || r.name.replace(/^render/, '').toLowerCase();
      const ctx = session(typeKey, screen);
      if (screen === 'question') { ctx.state.qId = (dataset.gameTypes[typeKey].questions[0] || {}).id; ctx.state.stepIndex = 0; }
      try {
        const out = r.fn(ctx);
        assert.ok(out !== undefined, 'returned nothing');
      } catch (e) {
        failures.push(`${r.file} ${r.name}: ${e && e.message}`);
      }
    }
    assert.deepEqual(failures, [], `screens that failed to render:\n${failures.join('\n')}`);
  });
}

test('the look pages render with a picked palette, an own palette and the minimap ticked', () => {
  for (const mutate of [(d) => { d.palette = 'simple'; }, (d) => { d.palette = 'own'; d.paletteOwn = '#112233,#445566,#778899,#001122,#223344,#FFFFFF,#FF8800,#22CC66'; d.paletteMade = 'triad|#3A7BD5|ryb'; }, (d) => { d.hudContents = 'health,minimap,objective'; }]) {
    for (const screen of ['look', 'colours', 'menus', 'minimap', 'hudcontents']) {
      const ctx = session(story, screen);
      mutate(ctx.state.design);
      const fn = renderers.find((r) => SCREEN_OF[r.name] === screen).fn;
      assert.doesNotThrow(() => fn(ctx), `${screen}`);
    }
  }
});

/* ------------------------------------------------------------------------------------------------ */
/* the pinned step footer                                                                            */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The screens that do NOT pin a footer, and why. Everything else must render one element carrying
 * `is-sticky` (guide.css), which is what keeps Back and Continue at the foot of the window on a step that
 * is taller than one screenful.
 *
 * A screen keeps its actions in a panel instead when the panel is where the reader already is - the design
 * document and the downloads list are read with their own controls beside them - and Home has no footer at
 * all, because there is nothing before it and its three modes are the page.
 */
const FOOT_NOT_PINNED = new Map([
  ['home', 'no footer: nothing comes before it'],
  ['downloads', 'the downloads keep their actions in the panel that offers them']
]);

/**
 * Screens this harness cannot judge. Both design-document layouts keep their controls in the panel beside the
 * document, and the session here is deliberately incomplete, so what they render is the "a few things are
 * still to choose" page - whose own Carry on row does pin, because that page IS a step. Neither answer is a
 * fact about the document screen, so it is left out rather than asserted either way.
 */
const NOT_REPRESENTATIVE = new Set(['document', 'signoff']);

/** Depth-first: the first element in the tree whose class list carries `is-sticky`. */
function findPinned(node) {
  if (!node || typeof node !== 'object') return null;
  if (typeof node.className === 'string' && node.className.split(/\s+/).includes('is-sticky')) return node;
  for (const child of node.children || []) {
    const hit = findPinned(child);
    if (hit) return hit;
  }
  return null;
}

test('every step pins its own footer, and the screens that keep theirs in a panel are named', () => {
  const missing = [];
  const pinnedAnyway = [];
  for (const r of renderers) {
    const screen = SCREEN_OF[r.name] || r.name.replace(/^render/, '').toLowerCase();
    if (NOT_REPRESENTATIVE.has(screen)) continue;
    const ctx = session(story, screen);
    if (screen === 'question') { ctx.state.qId = (dataset.gameTypes[story].questions[0] || {}).id; ctx.state.stepIndex = 0; }
    let out;
    try {
      out = r.fn(ctx);
    } catch {
      continue; /* the render sweep above already reports a screen that throws */
    }
    const pinned = Boolean(findPinned(out));
    const reason = FOOT_NOT_PINNED.get(screen);
    if (!reason && !pinned) missing.push(`${screen} (${r.name})`);
    if (reason && pinned) pinnedAnyway.push(`${screen} (${r.name}): ${reason}`);
  }
  assert.deepEqual(
    missing,
    [],
    `these screens render no pinned footer - pass { sticky: true } to the row that closes the step, or name the screen in FOOT_NOT_PINNED:\n${missing.join('\n')}`
  );
  assert.deepEqual(pinnedAnyway, [], `these screens pin a footer they should not:\n${pinnedAnyway.join('\n')}`);
});

/* ------------------------------------------------------------------------------------------------ */
/* the design questions all behave the same way (2026-12-21, Edward)                                 */
/* ------------------------------------------------------------------------------------------------ */

const textOf = (n) => (n == null ? '' : typeof n === 'string' ? n : (n.tagName === '#TEXT' ? n.textContent : '') + (n.children || []).map(textOf).join(''));
const allNodes = (n, out = []) => { if (n && typeof n === 'object') { out.push(n); for (const c of n.children || []) allNodes(c, out); } return out; };

/** A game worked out from a few words, on the review screen, with every answer open to change. */
async function described(text, packId = null) {
  const V = await import('../public/js/route/v2-route.js');
  const ctx = session(story, 'route');
  const a = ctx.state.design.route = Object.assign(routeEngine.newState(), ctx.state.design.route || {}, { desc: text, descDone: true });
  ctx.state.design.depth = 'full';
  V.v2Of(a);
  V.settleDescribed(dataset.arch, a, { text });
  if (packId) { V.choosePack(a, packId); V.unguess(a, 'pack'); V.refill(dataset.arch, a, 'pack'); }
  a.v2.review = { done: false, seen: true, pending: false };
  ctx.state.routeEdit = true;
  return { V, ctx, draw: (step) => { ctx.state.routeStep = step; return renderers.find((r) => r.name === 'renderRoute').fn(ctx); } };
}
const loadArch = async () => ({ qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') });
const pressed = (nodes) => nodes.filter((n) => n.tagName === 'BUTTON' && /g-ask-card/.test(String(n.className)) && n.attrs['aria-pressed'] === 'true');

test('every design question, opened from the review screen: big pictures, the answer in use highlighted, a guess marked, Done is on', async () => {
  dataset.arch = await loadArch();
  try {
    const checked = new Set();
    for (const packId of [null, ...dataset.arch.qdata.packs.map((p) => p.id)]) {
      const { V, ctx, draw } = await described('a game', packId);
      for (const x of V.v2Resolve(dataset.arch, ctx.state.design.route).asked) {
        if (V.GUIDE_SKIP.has(x.key)) continue;
        const out = draw(V.stepFor(x.key));
        const nodes = allNodes(out), text = textOf(out), on = pressed(nodes);
        assert.ok(on.length >= 1, `${packId} ${x.key}: an answer is highlighted`);
        assert.ok(on.every((n) => x.chosen.includes(n.attrs['data-value'])), `${packId} ${x.key}: it is the one the design uses (${x.chosen})`);
        assert.match(text, /Our guess/, `${x.key}: a guess says so`);
        assert.doesNotMatch(text, /Suggested|\bUsual\b/, `${x.key}: one word for a guess`);
        const done = nodes.find((n) => n.tagName === 'BUTTON' && /^(Next|Done|Continue)$/.test(textOf(n).trim()));
        assert.ok(done && !('disabled' in done.attrs), `${x.key}: Done is on before anything is clicked`);
        checked.add(x.key);
      }
    }
    assert.ok(checked.size >= 60, `drew ${checked.size} design questions`);
    assert.deepEqual(dataset.arch.qdata.questions.filter((x) => !x.default || !x.answers.some((o) => o.id === x.default)).map((x) => x.id), [], 'every question in the data has a default that is one of its answers');
  } finally { dataset.arch = null; }
});

function RouteEngineOf() { return routeEngine; }
const { RouteEngine: routeEngine } = await import('../public/js/route/apply.js');

test('the other pages (players, age, kind of game, setup, rules) open from the review with the answer in use, and Done is on', async () => {
  dataset.arch = await loadArch();
  try {
    for (const text of ['Doom but with updated graphics', 'a game like Fall Guys', 'a racing game for two to four players', 'like Overwatch']) {
      const { V, ctx, draw } = await described(text);
      for (const step of ['players', 'age', 'pack', 'type', 'who', 'phases', 'rules']) {
        if (!V.canShow(dataset.arch, ctx.state.design.route, step, { depth: 'full' })) continue;
        if (['who', 'phases', 'rules'].includes(step) && !routeEngine.stepsFor(ctx.state.design.route).includes(step)) continue;
        const nodes = allNodes(draw(step));
        const done = nodes.find((n) => n.tagName === 'BUTTON' && /^(Next|Done|Continue)$/.test(textOf(n).trim()));
        assert.ok(done && !('disabled' in done.attrs), `${text}, ${step}: Done is on`);
        /* The ways to play, any number of them, and the size unless it is for one. */
        if (step === 'players') { const { modes } = V.playModes(ctx.state.design.route); assert.ok(modes.length); assert.equal(pressed(nodes).length, modes.length + (modes.join() === 'solo' ? 0 : 1), `${text}, ${step}: the answer is highlighted`); }
        if (['pack', 'type'].includes(step)) assert.equal(pressed(nodes).length, 1, `${text}, ${step}: the answer is highlighted`);
      }
    }
  } finally { dataset.arch = null; }
});

test('with nothing written the kind page guesses nothing: every kind is there and Next waits for a pick', async () => {
  dataset.arch = await loadArch();
  try {
    const { ctx, draw } = await described('');
    ctx.state.routeEdit = false;
    const out = draw('pack');
    const nodes = allNodes(out);
    assert.doesNotMatch(textOf(out), /Our guess/);
    assert.match(textOf(out), /Every kind of game/);
    assert.ok('disabled' in nodes.find((n) => n.tagName === 'BUTTON' && textOf(n).trim() === 'Next').attrs);
  } finally { dataset.arch = null; }
});

test('the review screen: each main answer is a picture to click, guesses are marked, every answer is behind "See all", one button goes on', async () => {
  dataset.arch = await loadArch();
  try {
    const { draw } = await described('Doom but with updated graphics');
    const out = draw('review');
    const nodes = allNodes(out), text = textOf(out);
    const tiles = nodes.filter((n) => n.attrs && n.attrs['data-tile']);
    assert.ok(tiles.length >= 8 && tiles.length <= 15, `${tiles.length} tiles`);
    assert.ok(tiles.every((t) => t.tagName === 'BUTTON'));
    assert.match(textOf(tiles.find((t) => t.attrs['data-tile'] === 'pack')), /Single-player shooter/);
    assert.doesNotMatch(textOf(tiles.find((t) => t.attrs['data-tile'] === 'view')), /Guess/, 'known from Doom');
    const vague = allNodes((await described('a game')).draw('review'));
    assert.ok(vague.some((n) => n.attrs && n.attrs['data-tile'] && /Guess/.test(textOf(n))), 'what nobody said is marked');
    assert.ok(!nodes.some((n) => n.tagName === 'INPUT') && !/Idea:/.test(text), 'no name box here (2026-12-28, Edward)');
    for (const key of ['age', 'tone', 'world-style']) assert.ok(!nodes.some((n) => n.attrs && (n.attrs['data-tile'] === key || n.attrs['data-row'] === key)), `${key} is chosen on its own page (2026-12-27)`);
    assert.match(text, /See all \d+ answers/);
    const keys = nodes.filter((n) => n.attrs && n.attrs['data-row']).map((n) => n.attrs['data-row']);
    assert.equal(new Set(keys).size, keys.length, 'one fact is one row');
    assert.ok(nodes.some((n) => n.tagName === 'BUTTON' && /^Next/.test(textOf(n).trim()) && !('disabled' in n.attrs)));
  } finally { dataset.arch = null; }
});

test('the scope page asks why, how long and who, and says nothing of the size; a size picked by hand in a saved game stays', async () => {
  const { renderScope } = await import('../public/js/guide/screens/scope.js');
  const { applyScope } = await import('../public/js/project-scope.js');
  const ctx = session(story, 'scope');
  Object.assign(ctx.state.design, { purpose: 'production', depth: 'full', confirmed: { ...ctx.state.design.confirmed, depth: true } });
  const text = textOf(renderScope(ctx));
  assert.match(text, /How long do you have\?[^]*Who is making it\?[^]*Continue/);
  assert.doesNotMatch(text, /From your answers|You chose|Sketch|Standard/);
  assert.equal(applyScope(ctx.state.design).depth, 'full');
});

test('the design walk: every page draws, the rating starts on 12, and Next waits for the feeling', async () => {
  dataset.arch = await loadArch();
  try {
    const { ctx } = await described('a third person adventure where you play as a small robot');
    const { state } = ctx;
    const { renderWalk } = await import('../public/js/guide/screens/design-walk.js');
    const draw = () => renderWalk(ctx);
    const next = (out) => allNodes(out).find((n) => n.tagName === 'BUTTON' && /g-btn-primary/.test(n.attrs.class || n.className || ''));
    /* The slider fills its words in with textContent, which the stand-in page keeps on the node itself. */
    const written = (out) => allNodes(out).map((n) => n.textContent || '').join(' ');
    state.walkStep = 'age';
    let out = draw('design');
    /* The rating slider of 10 December (2026-12-28): how many players each rating gives up. It starts on 12, never blank, and is theirs on Next. */
    assert.match(textOf(out), /What age rating is it aiming for/);
    assert.match(written(out), /For 12 and over/);
    assert.match(written(out), /About 20% of players are too young for it/);
    assert.ok(!('disabled' in next(out).attrs));
    assert.ok(!state.design.walk || !state.design.walk.age, 'showing it chooses nothing');
    state.design.route.age = 'pegi16';
    state.design.walk.age = true;
    out = draw('design');
    assert.match(written(out), /About 40% of players are too young for it/);
    assert.ok(!('disabled' in next(out).attrs));
    state.walkStep = 'feel';
    out = draw('design');
    assert.match(textOf(out), /Suggested/);
    assert.ok('disabled' in next(out).attrs);
    state.design.tone = 'full-of-wonder';
    state.design.walk.feel = true;
    for (const [step, says] of [['world', /Where is it set\?[\s\S]*Who do you play as\?[\s\S]*What should it look like\?/], ['found', /Working out your world/], ['colour', /Your colours[\s\S]*Limited/], ['hero', /What does your character look like/], ['mobs', /Who you fight[\s\S]*Add a boss/], ['menus', /Menus and HUD[\s\S]*Title screen/], ['name', /Name your game[\s\S]*Your game is called[\s\S]*Why this name/], ['logo', /Your logo[\s\S]*Simple lettering, not finished logos/]]) {
      state.walkStep = step;
      if (step === 'found') state.design.walk.world = true;
      if (step === 'hero') Object.assign(state.design, { palette: 'dark-one-glow', confirmed: { ...state.design.confirmed, palette: true } });
      assert.match(textOf(draw('design')), says);
    }
    /* What was made of the boxes, and every answer's own page. */
    const { applyWorld } = await import('../public/js/world-words.js');
    const { readKey } = await import('../public/js/guide/walk.js');
    state.design.worldText = 'A bedroom at night. You are a beetle';
    applyWorld(state.design, ctx.lib, { setting: 'home-and-interiors', place: 'A bedroom at night', themes: ['wildlife-and-nature'], hero: 'A beetle', style: 'clay', light: 'moonlit-night', palette: 'dark-one-glow', refs: ['Toy Story'], said: { setting: true, style: true } });
    state.design.walk.read = { key: readKey(state.design), ai: 'ok', said: { setting: true, style: true }, place: 'A bedroom at night', setting: 'home-and-interiors', settings: ['home-and-interiors'], themes: [], ranked: [] };
    state.design.walk.match = { key: '', ids: ['018', '030'], ranked: [], seen: [] };
    state.walkStep = 'found';
    /* The art style: ours first, then the groups, then the styles in one. Ready-made pictures only: nothing is asked for, even where Forge can draw. */
    const asked = [];
    const real = ctx.actions.walkWorldDraw;
    ctx.actions.walkWorldDraw = () => asked.push('world');
    Object.assign(state.design, { lookText: 'Clay, like a stop-motion film', artStyle: 'clay' });
    state.design.walk.read.key = readKey(state.design);
    state.sketches = { on: true, count: 6 };
    let own = textOf(draw('design'));
    assert.match(own, /What should it look like\?[\s\S]*Suggested from what you wrote[\s\S]*Clay[\s\S]*Use this[\s\S]*The Fortnite look[\s\S]*Real world[\s\S]*Cartoon and comic/);
    assert.doesNotMatch(own, /imagined|A picture of your world|Draw it|More fog|A bedroom at night|How it.s made/i);
    assert.ok(!('disabled' in next(draw('design')).attrs), 'the suggestion is enough to go on');
    state.design.walk.artGroup = 'cartoon-comic';
    state.walkStep = 'edit-artStyle';
    own = textOf(draw('design'));
    assert.match(own, /Which kind of .Cartoon and comic.[\s\S]*Anime/);
    assert.doesNotMatch(own, /Use this/, 'the suggestion is in another group');
    assert.ok('disabled' in next(draw('design')).attrs);
    assert.deepEqual(asked, []);
    ctx.actions.walkWorldDraw = real;
    state.sketches = null;
    state.design.lookText = '';
    state.design.walk.read.key = readKey(state.design);
    for (const [step, says] of [['edit-setting', /Where is it set/], ['edit-subject', /What is it about/], ['edit-cast', /Who else is in it/], ['edit-light', /Moonlit night/], ['edit-fog', /How much fog/], ['edit-finish', /What finish/], ['edit-characters', /kind of characters/]]) {
      state.walkStep = step;
      const page = textOf(draw('design'));
      assert.match(page, says, step);
      assert.match(page, /Done/, step);
    }
    state.walkStep = 'hero';
    assert.match(textOf(draw('design')), /What does your character look like/, 'known already, so only the looks are asked');
  } finally { dataset.arch = null; }
});
