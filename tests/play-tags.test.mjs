/**
 * How it plays: a card says "Usual" or "Best guess" only while its value is still Forge's (2026-12-06, Edward, on a
 * tycoon whose Camera and Controls he had just picked himself: "So I selected these. How would it be best guess?").
 *
 * Draws the real How it plays screen into a small stand-in DOM and reads the tag on each card: before any pick,
 * after picking Camera and Controls on their pages, after picking one of the first four from its list, and after
 * "These look right". Also checks the actions that record those picks.
 *
 * Run:  node tests/play-tags.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/* ---------- a stand-in DOM: just enough for h() and the screen ---------- */
class FakeNode {
  constructor(tag = '#text', text = '') {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.style = {};
    this.className = '';
    this._text = text;
    const self = this;
    this.classList = {
      add: (c) => { if (!self.className.split(' ').includes(c)) self.className = `${self.className} ${c}`.trim(); },
      remove: (c) => { self.className = self.className.split(' ').filter((x) => x !== c).join(' '); },
      contains: (c) => self.className.split(' ').includes(c),
      toggle: (c, on) => ((on ?? !self.classList.contains(c)) ? self.classList.add(c) : self.classList.remove(c))
    };
  }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k] ?? null; }
  removeAttribute(k) { delete this.attributes[k]; }
  addEventListener() {}
  remove() {}
  removeEventListener() {}
  append(...nodes) { for (const n of nodes) if (n.tagName === '#FRAGMENT') this.children.push(...n.children); else this.children.push(n); }
  appendChild(n) { this.append(n); return n; }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  get textContent() { return this.tagName === '#TEXT' ? this._text : this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { this.children = [new FakeNode('#text', String(v))]; }
  *walk() { yield this; for (const c of this.children) yield* c.walk(); }
}
globalThis.Node = FakeNode;
globalThis.document = {
  createElement: (tag) => new FakeNode(tag),
  createElementNS: (_, tag) => new FakeNode(tag),
  createTextNode: (text) => new FakeNode('#text', text),
  createDocumentFragment: () => new FakeNode('#fragment')
};

const { loadLibrary } = await import('../public/js/gdd-library.js');
const { emptyRecord, applyDefaults } = await import('../public/js/design-record.js');
const { parseData } = await import('../public/js/guide/data.js');
const { createState, applyRecordToState } = await import('../public/js/guide/state.js');
const { renderShape } = await import('../public/js/guide/screens/shape.js');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const data = parseData(await readJson('public/data/uefn_device_logic.json'));

function tycoon() {
  const state = createState(data, {});
  applyRecordToState(state, applyDefaults({ ...emptyRecord(), gameTypeKey: 'sim_tycoon_tycoon' }, lib), data);
  return state;
}

/** { field: tag on the card's face, or '' } */
function tags(state) {
  const page = renderShape({ data, state, lib, actions: {} });
  const out = {};
  for (const node of page.walk()) {
    if (!node.classList.contains('g-shape-tile')) continue;
    const marker = [...node.walk()].find((n) => n.classList.contains('g-shape-marker'));
    out[node.dataset.field] = marker ? marker.textContent : '';
  }
  return out;
}

test('before any pick: the first four say Usual, camera, controls and how you win say Best guess', () => {
  assert.deepEqual(tags(tycoon()), { players: 'Usual', playerCount: 'Usual', world: 'Usual', session: 'Usual', camera: 'Best guess', controls: 'Best guess', win: 'Best guess' });
});

test('camera and controls picked on their own pages carry no tag (the bug Edward saw)', () => {
  const state = tycoon();
  state.design.confirmed.camera = true;
  state.design.confirmed.controls = true;
  const t = tags(state);
  assert.equal(t.camera, '');
  assert.equal(t.controls, '');
  assert.equal(t.players, 'Usual', 'the others are still ours');
});

test('one of the first four picked from its list, even the usual value, carries no tag', () => {
  const state = tycoon();
  state.design.picked = { players: true };
  const t = tags(state);
  assert.equal(t.players, '');
  assert.equal(t.world, 'Usual');
});

test('after These look right nothing is tagged', () => {
  const state = tycoon();
  state.design.confirmed = { ...state.design.confirmed, shape: true, camera: true, controls: true, win: true };
  assert.deepEqual(Object.values(tags(state)), ['', '', '', '', '', '', '']);
});

test('the actions: a pick from a card list is the creator\'s; controls Forge swaps are a guess again; a new type starts over', async () => {
  const app = await readFile(path.join(root, 'public/js/guide/app.js'), 'utf8');
  assert.match(app, /if \(PLAY_FIELDS\.includes\(field\)\) state\.design\.confirmed = \{ \.\.\.state\.design\.confirmed, \[field\]: true \};\s*else state\.design\.picked = \{ \.\.\.\(state\.design\.picked \|\| \{\}\), \[field\]: true \};/);
  assert.match(app, /d\.controls = fitted;[\s\S]{0,120}d\.confirmed\.controls = false;/);
  assert.match(app, /d\.confirmed\.controls = false;\s*d\.picked = \{\};/);
  assert.deepEqual(createState(data, {}).design.picked, {});
});
