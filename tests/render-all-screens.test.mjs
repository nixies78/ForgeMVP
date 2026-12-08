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
