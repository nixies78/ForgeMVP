/**
 * Who is in the game, and whose side they are on (2026-12-29). In the 20-game group test a friend was filled in as the enemy four times, a tortoise
 * was drawn as an old man, four creatures shared one entry, and sketches of a four-green pixel game came back in coloured pencil. The
 * sentences are the ones the testers typed.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { castIn, keepRead, onlyThese, readFor, splitCast } from '../public/js/cast-list.js';
import { buildCastPrompt, cleanCast, createCastRead } from '../server/cast-read.mjs';
import * as W from '../public/js/guide/walk.js';
import { crowdGuess, groupIn } from '../public/js/guide/crowd.js';
import { romanceIn } from '../public/js/guide/scene.js';
import { carryWorld } from '../public/js/world-words.js';
import { buildSketchPrompt, buildPlanPrompt, faceless, finishFor } from '../server/character-sketch.mjs';
import { buildPeoplePlanPrompt, cleanPeople } from '../server/people-kinds.mjs';
import { buildCrowdPlanPrompt, buildCrowdSheetPrompt } from '../server/crowd-kinds.mjs';
import { cleanKinds } from '../server/enemy-kinds.mjs';

const names = (t) => splitCast(t).map((x) => x.name || 'one');
const FOUR = 'Four escaped sea creatures, each hunting differently: Baron Crab chases you, Slippery Lil the eel cuts you off, Old Puff the pufferfish wanders, and Nervous Norman the octopus panics when he gets close';

test('several in one sentence come apart, without the AI', () => {
  assert.equal(splitCast(FOUR).length, 4);
  assert.deepEqual(names('Granny Torque, the Bishop of Rust, and twins who share one steering wheel'), ['Granny Torque', 'The Bishop of Rust', 'Twins']);
  assert.deepEqual(names('The Honey Court, the Pale Ring and Old Bracket'), ['The Honey Court', 'The Pale Ring', 'Old Bracket']);
  assert.equal(splitCast('Mama Bisi, Officer Danladi').length, 2);
  assert.equal(splitCast('Folded paper book monsters by genre: paper dragons, crumpled detectives, and romance novels that throw roses').length, 3);
  assert.deepEqual(splitCast("Ode, who repairs clocks and won't say why they left home. Bramble, the ancient tortoise we live on, who is very fond of radishes. A gang of moss spirits who steal one sock a week.").map((x) => x.body), [null, 'animal', 'creature']);
});

test('one stays one, with every word about them', () => {
  for (const t of ['small rusty robots that roll in groups', 'Grubbins, a goblin food critic', 'Nell, my gran, sharp and funny and sometimes lost', 'Officer Danladi, a parking officer riding a scooter that is slightly too small for him. If you miss a jump he catches you.',
    'Horned demons with rusty armour', 'Wild weather creatures drawn as swirling ink and waves, like shy fog and little whirlwinds']) {
    const got = splitCast(t);
    assert.equal(got.length, 1, `${t} -> ${got.map((x) => x.text).join(' | ')}`);
  }
});

test('"my friend, not an enemy" is a friend', () => {
  const got = splitCast('Old glass sentinels that wake in the sun. You can fight them, but it is smarter to trick them with the lens. The glass hound is my friend, not an enemy.');
  assert.deepEqual(got.map((x) => x.side), [null, 'friend']);
  assert.match(got[0].text, /trick them/, 'what follows is about the one before');
});

test('the reading: only their own words, only known sides, and it is told that a companion is a friend', async () => {
  const ask = { text: 'Puddle, a shy little drizzle, and eight harbour masters', desc: '', play: 'A child who travels with Puddle', world: '' };
  const read = { cast: [{ name: 'Puddle', text: 'A shy little drizzle', side: 'friend', body: 'creature' }, { name: 'Harbour masters', text: 'They rule the storm fleet', side: 'foe', body: 'person', many: true }, { name: 'Captain Zog', text: 'Invented', side: 'foe', body: 'person' }] };
  const got = cleanCast(read, ask);
  assert.deepEqual(got.map((x) => [x.name, x.text, x.side]), [['Puddle', 'A shy little drizzle', 'friend'], ['Harbour masters', 'Harbour masters', 'foe']], 'made-up words and people are left out');
  assert.equal(cleanCast({ cast: [{ name: 'Zog', text: 'Zog' }] }, ask), null);
  assert.match(buildCastPrompt(ask), /a hound who follows the hero and learns to trust them is a friend/i);
  assert.deepEqual(await createCastRead({ env: {} })({ text: 'A dog' }), { ok: false, reason: 'off' });
});

test('the page of enemies starts without friends, the player or the boss', () => {
  const w = {};
  const cast = 'Mama Bisi, Officer Danladi';
  keepRead(w, cast, [{ name: 'Mama Bisi', text: 'Mama Bisi', side: 'friend', body: 'person' }, { name: 'Officer Danladi', text: 'Officer Danladi', side: 'foe', body: 'person' }]);
  const t = onlyThese(w, cast, (x) => x.side === 'foe');
  assert.equal(t, 'Officer Danladi');
  assert.equal(readFor(w, t)[0].side, 'foe', 'known for the shorter words too');
  assert.equal(onlyThese({}, 'A glass hound', () => true), 'A glass hound');
  assert.equal(castIn(w, 'mama bisi, officer danladi.').length, 2, 'the same words whatever the capitals');
});

test('four chasers are four: each with its own words, and one that was picked is not there twice', () => {
  const w = { mobOwn: FOUR, mobFrom: 'Four escaped sea creatures', mobs: [{ title: 'Slippery Lil', text: 'A long eel with shimmering scales', does: '' }, { title: 'Nervous Norman', text: 'A small octopus with wiggly tentacles', does: '' }] };
  assert.equal(W.MAX_MOBS, 4);
  const t = W.mobTypes(w);
  assert.equal(t.length, 4);
  assert.ok(['Baron Crab', 'Old Puff'].every((n) => t.some((x) => `${x.title} ${x.text}`.includes(n))));
  assert.equal(t.filter((x) => /Lil/.test(`${x.title} ${x.text}`)).length, 1);
  assert.ok(!W.mobFits(w, { title: 'Fifth', text: 'Another one' }) || W.mobTypes({ ...w, mobs: [...w.mobs, { title: 'Fifth', text: 'Another one' }] }).length <= 4);
});

test('a sketch is captioned with who is on it', () => {
  const types = [{ name: 'Aggressive Wasp', key: 'a' }, { name: 'Bumbling Dog', key: 'b' }];
  assert.equal(W.drawnFor(types, 'Bumbling dog', 'a').name, 'Bumbling Dog', 'the dog drawn in the wasp\'s place');
  assert.equal(W.drawnFor(types, 'Stinger wasp', 'a').name, 'Aggressive Wasp');
  const state = { design: { walk: { peopleOwn: 'The Drowned: the old lighthouse crew with the sea got into them', peopleSketch: { kept: [
    { src: '1', name: 'Drowned lighthouse keeper', of: ': The Drowned: the old lighthouse crew with the sea got into them', look: 'keeper' }, { src: '2', name: 'Drowned watchman', of: ': The Drowned: the old lighthouse crew with the sea got into them', look: 'watchman' }, { src: '3', name: 'Barnacle brute', of: null, look: 'brute' }] } } } };
  assert.deepEqual(W.peopleOf(state).map((x) => [x.name, x.pics.length]), [['Drowned lighthouse keeper', 2], ['Barnacle brute', 1]], 'one person may be drawn twice');
});

test('nobody is a crowd by mistake, and a farm is nobody', () => {
  assert.equal(groupIn('Madame Verdigris, whose charming, sinister voice comes over the tannoy'), '');
  assert.equal(groupIn('Villagers who come aboard'), 'villagers');
  assert.equal(crowdGuess({ desc: 'Tap to flap over the rooftops', worldText: 'The rooftops of a small town', castText: 'His wife Maureen' }, { kind: 'endless-runner' }), '', 'a pigeon walking home sees nobody much');
  const d = {};
  carryWorld(d, 'You look after a run-down farm on the back of a giant walking tortoise', 'You look after a run-down farm on the back of a giant walking tortoise: plant, water, harvest', 'A run-down farm');
  assert.ok(!d.playText);
  const e = {};
  carryWorld(e, '', 'You are an old lighthouse keeper', 'an old lighthouse keeper');
  assert.match(e.playText, /lighthouse keeper/);
});

test('romance is asked about only in a game of romance, and never beside a child', () => {
  assert.equal(romanceIn({ playsLike: 'Overcooked', desc: 'Put the furious books back before morning', worldText: 'A library at night', playText: 'Mr Pemberton, a tired librarian. Unlock a caretaker with a mop and a toddler who bites books', castText: 'Folded paper book monsters by genre: paper dragons, crumpled detectives, and romance novels that throw roses' }), false);
  assert.equal(romanceIn({ desc: 'Shelve books', worldText: 'A shop that sells love songs and romance films' }), false);
  assert.equal(romanceIn({ desc: 'A dating game where you romance the other bakers' }), true);
  assert.equal(romanceIn({ desc: 'Run a caf\u00e9', castText: 'A toddler and a baker you can flirt with' }), false, 'a child in it: no romance pages');
});

test('sketches are in the look they chose, and in pencil only when there is none', () => {
  const plan = { stated: [], directions: Array.from({ length: 6 }, (_, i) => ({ name: `P${i}`, look: 'a stout pigeon; body round; drawn with thick wobbly lines' })), enemy: false };
  const palette = { colours: [{ name: 'Deep moss' }, { name: 'Pale lime' }] };
  const finish = finishFor({ style: { look: 'big square pixels, few colours' }, palette });
  const p = buildSketchPrompt(plan, [], 6, finish);
  assert.match(p, /big square pixels[\s\S]*deep moss, pale lime/);
  assert.doesNotMatch(p, /graphite|sketchbook|drawn with thick wobbly/i);
  assert.match(p, /white background/);
  assert.equal(finishFor({}), null);
  assert.match(buildSketchPrompt(plan, [], 6), /graphite/);
  assert.match(finishFor({ looks: 'Chunky low-detail models', style: { look: 'photoreal' }, chosen: [] }).lead, /Chunky low-detail/, 'what they named comes before our nearest style');
});

test('an animal is an animal, a spirit a spirit, and "no face, no arms or legs" has none', () => {
  const HERO = 'Old Bracket, a real shelf fungus on a mossy log. No face, no eyes, no arms or legs, not a cartoon.';
  assert.ok(faceless(HERO));
  for (const t of ['A baker with no mouth for lies', 'A tiny robot', 'A knight who has no fear']) assert.ok(!faceless(t), t);
  const base = { themes: [], more: [], hero: HERO, kinds: [], age: 12 };
  const plan = buildPlanPrompt(base, 6);
  assert.match(plan, /IT HAS NO FACE AND NO LIMBS/);
  assert.doesNotMatch(plan.split('GRID B')[0], /top hat|superhero suit made/);
  const people = buildPeoplePlanPrompt({ ...base, kinds: cleanPeople([{ name: 'Bramble', does: 'The ancient tortoise we live on', body: 'animal' }]) }, 6);
  assert.match(people, /Bramble[^\n]*real animal of that kind[^\n]*never a person/);
  const crowd = { ...base, crowd: 'paper monsters', body: 'creature', kinds: [{ name: 'Torn covers', who: 'Folded card in three colours', look: '' }] };
  assert.match(buildCrowdPlanPrompt(crowd), /NONE OF THEM IS A PERSON/);
  assert.match(buildCrowdSheetPrompt({ outfit: 'Folded card', beings: 'creature', directions: [], period: [] }, [], { where: () => '' }), /none of them human/);
  assert.equal(cleanKinds([1, 2, 3, 4, 5].map((i) => ({ name: `K${i}`, look: 'a thing', body: 'animal' }))).length, 4);
});
