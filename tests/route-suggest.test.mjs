/**
 * Tests for the suggested answers (public/js/route/suggest.js, applySuggestions in route/v2-route.js, 2026-12-16): every core
 * design question v2 has a suggestion, three sample descriptions give sensible answers, and an unknown description falls back
 * to nothing, so the usual answer stands, unmarked.
 *
 * Run:  node tests/route-suggest.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARCHETYPES, SUGGESTED_QUESTION_IDS, NOT_ASKED, archetypeOf, suggestFor, suggestAll } from '../public/js/route/suggest.js';
import { applySuggestions, applyGuesses, unguess, whyOf } from '../public/js/route/v2-route.js';
import { acceptRead } from '../server/describe-read.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const qdata = JSON.parse(await readFile(path.join(root, 'public/data/architecture/questions.json'), 'utf8'));
const core = qdata.questions.map((q) => ({ ...q, key: q.id }));
const arch = { qdata, sheets: {} };

export const ZELDA = 'I want to make a Zelda-like game where you do a bunch of quests based around a village.';
export const RACING = 'A fast racing game with cars, drifting and lap times on neon city tracks.';
export const HORROR = 'A scary horror game where a monster hunts you through a haunted house and you have to hide.';

test('every core question has a suggestion rule (the four the guide never asks through askV2 aside)', () => {
  const missing = core.filter((q) => !SUGGESTED_QUESTION_IDS.has(q.id) && !NOT_ASKED.has(q.id)).map((q) => q.id);
  assert.deepEqual(missing, []);
  assert.equal(core.length, 60);
});

test('every sheet answer is a real answer of a real question', () => {
  const byId = new Map(core.map((q) => [q.id, new Set(q.answers.map((a) => a.id))]));
  for (const a of ARCHETYPES) {
    for (const q of core) {
      const s = suggestFor(q, `${a.words[0][0].source.split('|')[0].replace(/\\b/g, '')} game`, {});
      if (!s) continue;
      for (const id of s.ids) assert.ok(byId.get(q.id).has(id), `${a.id}: ${q.id} = ${id}`);
    }
  }
  for (const text of [ZELDA, RACING, HORROR]) {
    for (const [key, s] of Object.entries(suggestAll(core, text))) for (const id of s.ids) assert.ok(byId.get(key).has(id), `${key} = ${id}`);
  }
});

test('the Zelda village quest description is read as an adventure with quests, health hearts and a shop', () => {
  assert.equal(archetypeOf(ZELDA).id, 'zelda-like');
  const s = suggestAll(core, ZELDA);
  assert.ok(Object.keys(s).length >= 40, 'about 90% of the asked questions get a suggestion');
  assert.deepEqual(s.health.ids, ['health']);
  assert.match(s.health.why, /Dungeons-and-items adventure/);
  assert.deepEqual(s.tasks.ids, ['yes']);
  assert.deepEqual(s.view.ids, ['top-down'], 'a Zelda-like is the dungeons-and-items kind (route/kinds.js), seen from above');
  assert.deepEqual(s.worldShape.ids, ['connected']);
  assert.ok(s.activity.ids.includes('explore') && s.activity.ids.includes('fight'));
});

test('a racing description and a horror description give their own, different answers', () => {
  const r = suggestAll(core, RACING);
  const h = suggestAll(core, HORROR);
  assert.equal(archetypeOf(RACING).id, 'racing');
  assert.equal(archetypeOf(HORROR).id, 'horror-stealth');
  assert.deepEqual(r.win.ids, ['race']);
  assert.deepEqual(r.control.ids, ['vehicle']);
  assert.deepEqual(h.view.ids, ['third-person'], 'survival horror (route/kinds.js) is played over the shoulder');
  assert.deepEqual(h.vision.ids, ['fog']);
  assert.notDeepEqual(r.health, h.health);
});

test('keywords override one question whatever the archetype', () => {
  const q = core.find((x) => x.id === 'time');
  assert.deepEqual(suggestFor(q, 'A turn-based Zelda-like with quests').ids, ['turns']);
  const view = core.find((x) => x.id === 'view');
  assert.deepEqual(suggestFor(view, 'A racing game in first person').ids, ['first-person']);
});

test('an unknown, empty or junk description suggests nothing, so the usual answer stands', () => {
  for (const text of ['', '   ', 'hello there', 'asdf qwer 1234', 'a thing', null, undefined]) {
    assert.deepEqual(suggestAll(core, text), {}, JSON.stringify(text));
    assert.equal(archetypeOf(text), null);
  }
});

test('applySuggestions picks the answers on the route as guesses with a reason, and the creator\'s own answers win', () => {
  const a = { desc: ZELDA, v2: { answers: { health: 'none' }, pack: null } };
  const taken = applySuggestions(arch, a);
  assert.ok(taken.length >= 40);
  assert.equal(a.v2.answers.health, 'none', 'the creator\'s answer is never replaced');
  assert.equal(a.v2.answers.tasks, 'yes');
  assert.ok(a.v2.guessed.tasks && a.v2.suggested.tasks);
  assert.match(whyOf(a, 'tasks'), /Dungeons-and-items adventure/);
  assert.deepEqual(a.v2.answers.activity, ['explore', 'fight', 'solve'].slice(0, 3));
  /* answering a suggestion yourself makes it your answer: no longer a guess */
  unguess(a, 'tasks');
  assert.equal(whyOf(a, 'tasks'), '');
  applySuggestions(arch, a);
  assert.equal(a.v2.answers.tasks, 'yes', 'a re-run does not touch an answer that is no longer a guess');
  assert.ok(!a.v2.guessed.tasks);
});

test('with no signal in the words, nothing is picked and nothing is marked', () => {
  const a = { desc: 'something fun', v2: { answers: {}, pack: null } };
  assert.deepEqual(applySuggestions(arch, a), []);
  assert.deepEqual(a.v2.answers, {});
});

test('new words replace the old suggestions, and an AI guess is not overwritten by the rules', () => {
  const a = { desc: ZELDA, v2: { answers: {}, pack: null } };
  applySuggestions(arch, a);
  assert.equal(a.v2.answers.health, 'health');
  a.desc = 'A cosy farming game';
  applySuggestions(arch, a);
  assert.equal(a.v2.answers.health, 'resources', 'replaced by the new words\' suggestion');
  a.desc = 'hello';
  applySuggestions(arch, a);
  assert.equal(a.v2.answers.health, undefined, 'no signal: the old suggestion is withdrawn');
  const b = { desc: ZELDA, v2: { answers: {}, pack: null } };
  applyGuesses(arch, b, { answers: { health: 'one-hit' }, why: { health: 'one touch kills' } });
  applySuggestions(arch, b);
  assert.equal(b.v2.answers.health, 'one-hit', 'the AI\'s guess stands');
  assert.equal(whyOf(b, 'health'), 'one touch kills');
});

test('an AI answer counts as said only when the words it quotes are really in the description', () => {
  const text = 'A Zelda-like with hearts and quests.';
  const out = acceptRead({ kind: 'zelda-like', answers: { health: 'health', tasks: 'yes', hazards: 'yes' }, said: { health: 'Hearts', tasks: 'a fishing minigame', zzz: 'x' } }, qdata, text);
  assert.deepEqual(out.answers.health, 'health');
  assert.deepEqual(Object.keys(out.conf).filter((k) => out.conf[k] === 'said'), ['health'], 'the quote that is in the text counts; the invented one does not; no quote, not said');
  assert.match(out.why.health, /Hearts/);
  assert.doesNotMatch(String(out.why.tasks), /fishing/);
  assert.deepEqual(acceptRead('nonsense', qdata).answers, {});
  assert.equal(acceptRead('nonsense', qdata).kind, null);
});

test('the guide marks a guess in two words, with no separate "use the suggested answer" link', async () => {
  const route = await readFile(path.join(root, 'public/js/guide/screens/route.js'), 'utf8');
  assert.match(route, /class: 'g-ask-guess' \}, 'Our guess'/, 'a guess is marked Our guess, in as many words');
  assert.doesNotMatch(route, /tags:[^\n]*From your description/, 'no long badge that overflows the card');
  assert.doesNotMatch(route, /Use the (suggested|usual) answer/, 'the redundant links are gone: the suggestion is already selected and Next takes it');
  const app = await readFile(path.join(root, 'public/js/guide/app.js'), 'utf8');
  assert.match(app, /settleDescribed\(/);
});
