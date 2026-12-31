/**
 * How human an animal character is (server/animal-mix.mjs), and descriptions without the surroundings (2026-12-30, the owner: "a mixture of human-esque
 * character but with cat ears", "avoid having a setting"). No network.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { animalMode, onlyCharacter } from '../server/animal-mix.mjs';
import { buildPlanPrompt, buildSketchPrompt, cleanPlan } from '../server/character-sketch.mjs';
import { buildIdeasPrompt, cleanIdeas } from '../server/character-ideas.mjs';

const CATS = 'A Zelda game, but with cats';
const base = { hero: '', like: 'Zelda', words: '', desc: CATS, setting: null, themes: [], tone: null, age: 7, style: null, more: [], who: 'hero' };

test('an animal comes in a mix, unless their own words ask for a real one', () => {
  const cases = [
    [{ hero: '', desc: CATS }, 'mix'], [{ hero: 'a cat', desc: CATS }, 'mix'], [{ hero: 'Fast Fox, a red fox' }, 'mix'], [{ hero: 'Mister Whiskers', desc: CATS }, 'mix'], [{ hero: 'not a real cat, a magic one' }, 'mix'], [{ hero: 'the wolf king', enemy: true }, 'mix'],
    [{ hero: 'A street cat with no home', typed: '', desc: CATS }, 'mix'], [{ hero: 'A real grey cat on four legs', typed: '', desc: CATS }, 'mix'],
    [{ hero: 'a real cat, on four legs' }, 'real'], [{ hero: 'An ordinary house cat' }, 'real'], [{ hero: 'a brave cat', desc: 'You play as an ordinary house cat. You knock things over.' }, 'real'],
    [{ hero: 'a cat who walks on two legs' }, 'upright'], [{ hero: 'a girl with cat ears' }, 'human'],
    [{ hero: 'A boy with a robot dog' }, null], [{ hero: 'A dog walker' }, null], [{ hero: 'Tom, a boy, and his dog', desc: 'You walk a dog' }, null], [{ hero: 'A tired knight', desc: 'You fight wolves in the snow' }, null], [{ hero: 'an old wizard', desc: 'A story about a dragon' }, null], [{ hero: 'A night guard' }, null], [{ hero: 'a warlord', enemy: true, desc: 'You play as a fox' }, null]
  ];
  for (const [ask, want] of cases) assert.equal(animalMode(ask), want, JSON.stringify(ask));
});

test('the page of sketches and the four ideas both say who is which', () => {
  const plan = buildPlanPrompt({ ...base, hero: 'A street cat with no home', typed: '' });
  assert.match(plan, /Sketches 1 and 4: the real animal[\s\S]*Sketches 2 and 5: the animal standing upright[\s\S]*Sketches 3 and 6: a human-like hero/);
  assert.doesNotMatch(plan, /GRID A, for|never a person with ears/);
  assert.match(buildPlanPrompt({ ...base, hero: 'a real cat on four legs' }), /all of them: the real animal/);
  assert.match(buildPlanPrompt({ ...base, desc: '', hero: 'A tired knight' }), /GRID A, for[\s\S]*GRID B, for/);
  assert.match(buildIdeasPrompt(base), /Idea 1 is the real animal[\s\S]*Ideas 2 and 3 are[\s\S]*Idea 4 is a human-like hero/);
  for (const p of [plan, buildIdeasPrompt(base), buildPlanPrompt({ ...base, enemy: true, hero: 'a warlord' }), buildIdeasPrompt({ ...base, who: 'enemy' })]) assert.match(p, /ONLY THE CHARACTER/);
  const square = (i) => ({ label: `The cat ${'abcdef'[i]}`, who: 'a cat', body: 'slim', clothes: 'its coat', holds: 'nothing', with: 'nothing', face: 'round', pose: 'creeping through tall grass', hand: 'quick lines' });
  const made = cleanPlan({ stated: ['a cat', 'in the rain', 'orange fur'], directions: Array.from({ length: 6 }, (_, i) => square(i)) }, 6, { ...base, hero: 'a cat in the rain with orange fur' });
  assert.equal(made.animals, 'mix');
  assert.deepEqual(made.stated, ['a cat', 'orange fur']);
  assert.doesNotMatch(buildSketchPrompt(made, []), /grass|in the rain/);
});

test('where they are is left out, and clothes that sound like a place are not', () => {
  const same = ['A woman in a padded snow coat and felt boots, with eyes like the night sky', 'A scarf in forest green and gloves', 'Stands on two legs, tail high'];
  for (const t of same) assert.equal(onlyCharacter(t), t);
  for (const [a, b] of [['A ginger cat in a green jerkin, creeping through tall grass', 'A ginger cat in a green jerkin'], ['A tall man in a long coat standing in the rain, with a red scarf', 'A tall man in a long coat, with a red scarf'], ['A grey cat with a small satchel, walking across a moonlit rooftop.', 'A grey cat with a small satchel.']]) assert.equal(onlyCharacter(a), b);
  const ideas = cleanIdeas({ ideas: [1, 2, 3, 4].map((n) => ({ title: `Cat ${n}`, text: `A small grey cat number ${n} with a red scarf, padding through a dark forest.` })) }, base);
  for (const x of ideas) assert.doesNotMatch(x.text, /forest/);
});
