/**
 * Tests for Forge's randomiser page (public/randomise.html): which entries it spins, and the design record
 * a spin hands to the guide (public/js/randomise-page.js).
 *
 * Run:  node tests/randomise-page.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { loadLibrary } from '../public/js/gdd-library.js';
import { offeredIds, recordFromQuery } from '../public/js/design-record.js';
import { parseData } from '../public/js/guide/data.js';
import { buildReels, IMAGE_ROOT } from '../public/concepts/randomiser-1-slots/randomiser.js';
import { filterReelsByLibrary, recordFromSpin, handOverUrl } from '../public/js/randomise-page.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (rel) => JSON.parse(await readFile(path.join(root, rel), 'utf8'));
const lib = await loadLibrary((file) => readJson(`public/data/library/${file}`));
const data = await readJson('public/data/randomiser.json');
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));

const PAGE_IMAGES = 'concepts/_media/randomiser';
const reels = buildReels(data, { imageRoot: PAGE_IMAGES });
const offered = offeredIds(lib, { dataset });
const kept = filterReelsByLibrary(reels, offered);

const find = (key, name) => reels[key].find((e) => e.name === name);

test('the reels keep only what the library offers', () => {
  const libTypes = Object.values(lib.gameType).filter((e) => e.status === 'reviewed').map((e) => e.id);
  assert.ok(libTypes.length > 0);
  // Every randomiser type whose key is a library game type survives, and nothing else.
  const expected = data.game_types.filter((t) => libTypes.includes(t.key)).map((t) => t.name);
  assert.deepEqual(kept.t.map((e) => e.name), expected);
  assert.deepEqual(new Set(kept.t.map((e) => e.key)), new Set(libTypes), 'every library game type is on the reel');
  // Prop Hunt and Hide and Seek share a key, and both stay.
  assert.ok(kept.t.some((e) => e.name === 'Prop Hunt') && kept.t.some((e) => e.name === 'Hide and Seek'));

  assert.equal(kept.h.length, 13, 'one hook per library tone');
  for (const e of kept.f) {
    assert.ok(e.kind === 'brand' ? offered.brands.has(e.brandKey) : offered.settings.has(e.slug), e.name);
  }
  assert.equal(kept.f.filter((e) => e.kind === 'flavour').length, offered.settings.size);
  assert.ok(kept.f.length < reels.f.length, 'the flavour reel is narrowed');
});

test('a brand on the reel survives when the library offers that brand', () => {
  const fake = { ...offered, brands: new Set(['star_wars']) };
  const f = filterReelsByLibrary(reels, fake).f;
  assert.deepEqual(f.filter((e) => e.kind === 'brand').map((e) => e.name), ['Star Wars']);
});

test('dev mode offers drafts as well, so its reels are never smaller', () => {
  const dev = filterReelsByLibrary(reels, offeredIds(lib, { devMode: true, dataset }));
  for (const k of ['f', 't', 'h']) assert.ok(dev[k].length >= kept[k].length, k);
});

test('the image paths resolve from the page, and the mockups keep theirs', async () => {
  for (const e of kept.t) {
    assert.ok(e.image.startsWith(`${PAGE_IMAGES}/`), e.image);
  }
  // The folder the page points at is really there beside randomise.html.
  assert.ok((await stat(path.join(root, 'public', PAGE_IMAGES))).isDirectory());
  assert.ok(buildReels(data).t[0].image.startsWith(`${IMAGE_ROOT}/`), 'the default is unchanged');
});

test('a flavour spin makes an original record with the setting and tone', () => {
  const spin = { flavour: find('f', 'Haunted house'), type: find('t', 'Tycoon'), hook: find('h', 'Dry and deadpan') };
  const record = recordFromSpin(spin, lib);
  assert.equal(record.source, 'randomiser');
  assert.equal(record.gameTypeKey, 'sim_tycoon_tycoon');
  assert.equal(record.brandKey, 'original');
  assert.equal(record.setting, 'haunted-house');
  assert.equal(record.tone, 'dry-and-deadpan');
  /* Only the tone is the spin's pick; how it is won and how it looks (2026-12-06) are still best guesses. */
  assert.deepEqual(Object.keys(record.confirmed).filter((k) => record.confirmed[k]), ['tone']);
  const d = lib.gameType.sim_tycoon_tycoon.parts.defaults;
  for (const f of ['players', 'playerCount', 'world', 'session']) assert.equal(record[f], d[f] || null, f);
  assert.ok(record.players && record.world && record.session, 'the shape is filled from the type');
});

test('a brand spin keeps the brand and leaves the setting empty', () => {
  const spin = { flavour: find('f', 'Star Wars'), type: find('t', 'Prop Hunt'), hook: find('h', 'Loud and stupid') };
  const record = recordFromSpin(spin, lib);
  assert.equal(record.brandKey, 'star_wars');
  assert.equal(record.setting, null);
  assert.equal(record.gameTypeKey, 'party_prop_hunt');
  assert.equal(record.tone, 'loud-and-stupid', 'the spun tone wins over the type default');
});

test('the hand-over link round-trips through recordFromQuery', () => {
  for (const names of [['Pirates', 'Escape Room', 'Tense, then sudden'], ['Star Wars', 'Hide and Seek', 'Cosy and unhurried']]) {
    const spin = { flavour: find('f', names[0]), type: find('t', names[1]), hook: find('h', names[2]) };
    const record = recordFromSpin(spin, lib);
    const url = handOverUrl(record);
    assert.match(url, /^index\.html\?from=randomiser&.*&go=quick#\/next$/, 'go=quick: the guide fills every answer and asks how much the creator does themselves');
    const query = url.slice('index.html'.length, url.indexOf('#')).replace('&go=quick', '');
    const back = recordFromQuery(query, { dataset, lib });
    assert.deepEqual(back.ignored, []);
    assert.deepEqual(back.record, record);
  }
});

test('randomise.html is a page of the app, wired to its module', async () => {
  const html = await readFile(path.join(root, 'public/randomise.html'), 'utf8');
  /* The header is the guide's own bar, by the owner's ask, which means this page takes the token layer and the
   * shell's markup - and the links here are files rather than the guide's hash routes, because this is a page
   * and not an app screen. */
  assert.match(html, /<link rel="stylesheet" href="css\/tokens\.css">/, 'it takes the token layer');
  assert.match(html, /<link rel="stylesheet" href="css\/shell\.css">/, 'and the shell, so the bar can be styled by it');
  assert.match(html, /<header class="sh-header" id="siteHeader">/, 'with the shell\'s header');
  assert.match(html, /class="sh-nav-link" href="index\.html">Home</, 'whose Home points at a page, not a route');
  assert.match(html, /class="sh-nav-link sh-nav-tool" href="design-chat\.html">AI Chat</, 'and it offers the other tool');
  assert.match(html, /<script type="module" src="js\/randomise-app\.js"><\/script>/);
  assert.match(html, /id="reels" data-rm-mount="manual"/);
  assert.match(html, /id="start-doc"[^>]*>\s*<span class="btn-label">Start a design document from this</);
  assert.doesNotMatch(html, /Suggest a pitch|class="tag"|\.\.\//);
});

/* The owner's specification for the marker on this page, in their words: the step-closing CTA keeps the lift, the
 * lighter colour on hover, AND the glow. It is pinned here because both CTAs are styled by ID, and an id-scoped rule
 * outranks every class-level rule on the page: an earlier pass put the lighter fill on .btn-primary:hover and saw
 * nothing change, because #start-doc's own rest rule (specificity 100) beat it (30) even while the pointer was down,
 * and the glow could not be taken off #spin-again by any class either. So the assertions below pin what each id
 * rule must resolve to, and that only one button on the page carries the marker at all. */
test('the randomiser CTAs resolve to the lift, the lighter fill and the glow', async () => {
  const css = await readFile(path.join(root, 'public/css/randomiser-tool.css'), 'utf8');
  const tokens = await readFile(path.join(root, 'public/css/tokens.css'), 'utf8');
  const page = await readFile(path.join(root, 'public/randomise.html'), 'utf8');
  const bodyOf = (re) => {
    const m = re.exec(css);
    return m ? m[1].replace(/\s+/g, ' ').trim() : null;
  };

  /* The marker's vocabulary is real, and shared with the guide's family rather than invented here. */
  assert.match(tokens, /--fn-action-hover\s*:/, 'the library has a lighter action step to hover to');
  assert.match(tokens, /--fn-glow-final-rest\s*:/, 'and a token for the glow a step-closing action carries');
  assert.match(tokens, /--fn-glow-final-hover\s*:/, 'in two steps, rest and under the pointer');

  /* Both id-named CTAs: the lighter fill, and nothing that glows. */
  const idHover = bodyOf(/#start-doc:hover:not\(:disabled\),\s*#spin-again:hover:not\(:disabled\)\s*\{([^}]*)\}/);
  assert.ok(idHover, 'the two CTAs are named by id, so their hover states are stated by id');
  assert.match(idHover, /background:\s*var\(--fn-action-hover\)/, 'and the pointer lightens the fill, as on the wizard\'s primaries');
  assert.ok(!/box-shadow/.test(idHover), 'while the id rule leaves the glow alone, so an ordinary CTA cannot inherit one');

  /* The marker itself: lift AND glow, the owner's three, on the one action that closes the step. */
  const markerRest = bodyOf(/\.btn-primary\.is-final:not\(:disabled\)\s*\{([^}]*)\}/);
  assert.ok(markerRest, 'the marker is a state class, so any family of primary can carry it');
  assert.match(markerRest, /var\(--fn-glow-final-rest\)/, 'it is lit at rest, so the signal survives a touch screen');
  const markerHover = bodyOf(/\.btn-primary\.is-final:not\(:disabled\):hover\s*\{([^}]*)\}/);
  assert.ok(markerHover, 'and it has its own hover');
  assert.match(markerHover, /translateY\(-1px\)/, 'which lifts');
  assert.match(markerHover, /var\(--fn-glow-final-hover\)/, 'and glows harder');

  /* One a screen, or the marker means nothing. */
  assert.equal((page.match(/is-final/g) || []).length, 1, 'exactly one button on the page carries the marker');
  assert.match(page, /class="btn btn-primary is-final" id="start-doc"/, 'and it is the action that closes the step, not the repeat of the spin');
});