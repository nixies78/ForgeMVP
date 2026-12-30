/**
 * "Where is it set?" gives kinds of place, not ornaments (2026-12-30, the owner: "worthwhile decisions which dictate a whole load of things, rather than
 * just sort of one artistic element").
 *
 * Run:  node tests/place-kinds.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScenePrompt, cleanKinds, kindsApart, openQuestion, KIND_MAX } from '../server/scene-ideas.mjs';
import { ideaParts, moreWords } from '../public/js/guide/scene.js';
import { carryWorld, onlySomebody } from '../public/js/world-words.js';
import { acceptWorld, heroOfPlay, loadWorldLists } from '../server/world-read.mjs';

const ASK = { where: 'Hell', play: '', look: '', desc: 'fight your way out', like: 'Hades', age: 16, tone: null, chosen: '', seen: { where: [], play: [], look: [] } };
const ROWS = [
  ['place', 'Warring demon lords', 'each holds a circle and steals souls from the rest', 'demon armies, stolen souls', 'choose a side, break sieges', 'armies on the march', 'grand and brutal'],
  ['people', 'An office of the damned', 'sinners file papers for ever and hope for a transfer', 'clerks, bored managers', 'forge forms, bribe, sneak', 'being audited', 'dry and absurd'],
  ['mind', 'Your own worst day', 'the same morning again until you put it right', 'your family, your younger self', 'relive, change one thing', 'forgetting who you were', 'sad and close'],
  ['place', 'An empty hell', 'everyone left and something still rings the bell', 'one bell ringer, echoes', 'explore, listen, hide', 'the thing that stayed', 'lonely and still']
];

test('four kinds, each a name and how life works, and all three sorts of grip', () => {
  const got = cleanKinds(ROWS, ASK);
  assert.equal(got.length, 4);
  for (const x of got) { assert.ok(x.t.length <= KIND_MAX); const p = ideaParts(x.t); assert.ok(p.name && p.name.split(' ').length <= 5 && p.line.split(' ').length >= 4, x.t); }
  assert.deepEqual([...new Set(got.map((x) => x.works))].sort(), ['mind', 'people', 'place']);
});

test('the same hell with another ornament is not a second choice', () => {
  const same = ['place', 'Skull paved roads', 'broken skulls pave every twisted path of it', 'demon armies, stolen souls', 'choose a side, break sieges', 'armies on the march', 'grand and brutal'];
  const got = cleanKinds([ROWS[0], same, ...ROWS.slice(1)], ASK).map((x) => x.t);
  assert.equal(got.length, 4);
  assert.ok(!got.some((t) => /skull/i.test(t)));
  assert.equal(kindsApart({ who: 'clerks', do: 'forge forms', danger: 'an audit', mood: 'dry' }, { who: 'clerks', do: 'forge forms', danger: 'an audit', mood: 'dry' }), 0);
});

test('real suffering is never offered as a setting unless they wrote about it', () => {
  const ship = ['people', 'Slave ship at sea', 'crew and captives turn on each other as the hold floods', 'captives, crew', 'break chains, take the wheel', 'rising water', 'desperate and dark'];
  assert.ok(!cleanKinds([ship, ...ROWS], ASK).some((x) => /slave/i.test(x.t)));
  assert.ok(cleanKinds([ship], { ...ASK, where: '', desc: 'the revolt aboard a slave ship in 1839' }).length === 1);
});

test('one already shown never comes back, nor does a half-written row', () => {
  const got = cleanKinds([...ROWS, ['place', 'Broken row', 'shifted by one column so it is thrown away']], { ...ASK, seen: { ...ASK.seen, where: ['Warring demon lords: each holds a circle'] } }).map((x) => x.t);
  assert.ok(!got.some((t) => /demon lords|Broken row/.test(t)));
  assert.match(buildScenePrompt({ ...ASK, seen: { ...ASK.seen, where: ['An empty hell: everyone left'] } }), /THEY HAVE SEEN THESE/);
});

test('the question is what is still open, and there is none before a place is named', () => {
  assert.equal(openQuestion('What drives the fighting in Hell right now?', 'Hell'), 'What kind of hell is it?');
  assert.equal(openQuestion('', 'Atlantis'), 'What kind of Atlantis is it?');
  assert.equal(openQuestion('Who runs the train now?', 'A sleeper train where every passenger is a retired spy'), 'Who runs the train now?');
  assert.equal(openQuestion('What kind of place is it?', ''), '');
});

test('the button for four more says what they will be about', () => {
  const d = { worldText: 'Hell', walk: { scene: { where: { list: ['A a'], place: '' }, play: { list: ['B b'], place: 'hell' } } } };
  assert.equal(moreWords(d, 'where'), 'Four about what you wrote');
  assert.equal(moreWords(d, 'play'), 'Four more');
  d.worldText = 'A school';
  assert.equal(moreWords(d, 'play'), 'Four for this place');
});

test('nobody in particular is not somebody in the game', () => {
  assert.equal(onlySomebody('Somebody’s worst choice'), '');
  assert.equal(onlySomebody('Demons, everybody'), 'Demons');
  assert.equal(onlySomebody('Guard commanders'), 'Guard commanders');
});

test('a group that players pick from is not the enemy as well, and "a hero" is nobody yet', () => {
  const lists = loadWorldLists();
  const group = 'Guard commanders: a tower sharpshooter, a gate breaker and a riot suppressor';
  const got = acceptWorld({ setting: ['institutional-facility'], hero: group, cast: group, themes: [], said: {} }, lists, { where: 'A prison', play: group, look: '', desc: 'Two teams fight', literal: [] });
  assert.equal(got.cast, null);
  assert.equal(got.hero, group);
  assert.equal(heroOfPlay('', group), group);
  const d = {};
  carryWorld(d, 'a prison', 'Everyone picks a hero with their own powers.', 'a hero');
  assert.equal(d.playText, '');
  const e = {};
  carryWorld(e, 'a prison', '', 'a lost scientist');
  assert.equal(e.playText, 'A lost scientist');
});
