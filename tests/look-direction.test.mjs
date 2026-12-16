/* The creator's own direction for the look (public/js/look-direction.js, 2026-12-14, the design council). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  refsInText, readLookWords, applyLookGuesses, descTag, markTheirs, newRef, tidyRefs, guessKind, lookHints, styleGuide, MAX_REFS
} from '../public/js/look-direction.js';
import { searchPictures, queryVariants } from '../public/js/style/ref-search.js';

test('references are read from the description, games and non-games alike', () => {
  assert.deepEqual(refsInText('A platformer like Cuphead meets 1930s rubber-hose cartoons.'), ['Cuphead', '1930s rubber-hose cartoons']);
  assert.deepEqual(refsInText('Inspired by old seaside postcards'), ['old seaside postcards']);
  assert.deepEqual(refsInText('I would like to make a game about pizza.'), [], 'a plain "like to" is not a reference');
  assert.equal(guessKind('1930s rubber-hose cartoons'), 'cartoon');
});

test('the look words become guesses, tagged, and never replace a choice', () => {
  const read = readLookWords('A spooky pixel art dungeon like Cuphead, no gore.');
  assert.equal(read.artStyle && read.artStyle.how, 'said');
  assert.ok(read.refs.value.includes('Cuphead'));
  const design = { tone: null, confirmed: {}, refs: [], never: '' };
  const taken = applyLookGuesses(design, read);
  assert.ok(taken.includes('refs'));
  assert.equal(descTag(design, 'refs'), 'From your description');
  assert.equal(design.refs[0].from, 'description');
  assert.ok(design.never, 'never is taken from "no gore"');
  markTheirs(design, 'refs');
  assert.equal(descTag(design, 'refs'), null, 'once changed, it is the creator’s and no longer tagged');

  const chosen = { tone: 'cosy', confirmed: { tone: true }, refs: [] };
  applyLookGuesses(chosen, { tone: { value: 'tense', how: 'guess' } });
  assert.equal(chosen.tone, 'cosy', 'a chosen tone is kept');
});

test('references are tidied and capped, and a picture with no name is kept', () => {
  const many = Array.from({ length: MAX_REFS + 3 }, (_, i) => ({ name: `Ref ${i}` }));
  assert.equal(tidyRefs(many).length, MAX_REFS);
  assert.equal(tidyRefs([{ name: '' }]).length, 0);
  assert.equal(tidyRefs([{ name: '', image: 'data:image/jpeg;base64,AAAA' }]).length, 1);
  assert.equal(newRef({ name: 'x', link: 'javascript:alert(1)' }).link, '', 'only http links');
});

test('reference traits point the art style, and the style guide keeps names out of the prompt block', () => {
  const record = { refs: [newRef({ name: '1930s rubber-hose cartoons' })], confirmed: {}, fromDesc: {}, never: 'gore', keep: 'one warm light' };
  assert.equal(lookHints(record).artStyle, 'hand-drawn');
  const guide = styleGuide(record, { style: { label: 'Hand-drawn', line: 'Drawn by hand', look: 'hand-drawn look' } });
  assert.ok(guide.sections.some((s) => s.id === 'refs'));
  assert.ok(!/1930s rubber-hose cartoons/.test(guide.block), 'the reference name is not in the block');
  assert.match(guide.block, /thick ink outlines/, 'its traits are');
  assert.match(guide.negatives, /gore/);
  assert.match(guide.prompts.enemy, /common enemy/);
});

test('the picture search never throws, and reads both providers', async () => {
  assert.deepEqual(await searchPictures('', {}), []);
  const failing = async () => { throw new Error('offline'); };
  assert.deepEqual(await searchPictures('cartoons', { fetchImpl: failing }), []);
});

test('Find pictures falls back to simpler wordings when a long name finds nothing (1930s rubber-hose cartoons, 2026-12-16)', async () => {
  assert.deepEqual(queryVariants('1930s rubber-hose cartoons').slice(0, 3), ['1930s rubber-hose cartoons', 'rubber hose cartoon', 'rubber hose']);
  const asked = [];
  const fetchImpl = async (url) => {
    const q = decodeURIComponent(String(url).match(/[?&](?:q|gsrsearch)=([^&]+)/)[1]).replace('filetype:bitmap ', '');
    asked.push(q);
    const hit = q === 'rubber hose';
    return { ok: true, json: async () => ({ results: hit ? [{ thumbnail: 'https://x/t.jpg', url: 'https://x/p.jpg', title: 'Old cartoon', license: 'cc0' }] : [] }) };
  };
  const found = await searchPictures('1930s rubber hose cartoons', { fetchImpl, providers: ['openverse'] });
  assert.equal(found.length, 1);
  assert.ok(asked[0].includes('1930s') && asked.includes('rubber hose cartoon') && asked.at(-1) === 'rubber hose');
  assert.deepEqual(await searchPictures('zzz', { fetchImpl: async () => ({ ok: true, json: async () => ({ results: [] }) }), providers: ['openverse'] }), []);
});
