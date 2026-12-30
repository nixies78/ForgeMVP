/**
 * What they said and what we guessed (2026-12-29, from 20 test games). Every sentence here is one a test game really had. No network.
 *
 * Run:  node tests/you-said.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const { RouteEngine } = await import('../public/js/route/apply.js');
const V = await import('../public/js/route/v2-route.js');
const { saysAnswer, SAID_ABOUT } = await import('../public/js/route/said-about.js');
const { playerNumber, saysAlone, saysPlayers } = await import('../public/js/route/decide.js');
const { carriedLook, carryWorld, isSomebody, lookPartOf } = await import('../public/js/world-words.js');
const { genderFrom, heroOf } = await import('../public/js/who-plays.js');
const { acceptRead } = await import('../server/describe-read.mjs');
const { acceptWorld, buildWorldPrompt, cleanBoxes, loadWorldLists } = await import('../server/world-read.mjs');
const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };

function game(desc, reply = null, like = '') {
  const a = RouteEngine.newState();
  Object.assign(a, { desc, playsLike: like });
  V.v2Of(a);
  V.settleDescribed(arch, a, { read: reply ? { ok: true, ...acceptRead(reply, arch.qdata, { like, text: desc }) } : null });
  return a;
}

test('a quote is only "You said" when it is about that question', () => {
  const never = [['view', 'side', 'comic book look'], ['view', 'top-down', 'tycoon'], ['view', 'top-down', 'watercolour picture book'], ['view', 'side', 'marching band'], ['view', 'third-person', 'looks like claymation'], ['win', ['none'], 'the rescue ship comes'],
    ['sides', 'coop', 'keep the band together'], ['sides', 'coop', 'two games in one really'], ['failure', 'run-over', 'fight the ghosts that didnt pay'], ['session', 'run', 'By day'], ['save', 'end-of-day', 'choices matter'], ['failure', 'none', 'no combat'], ['world', 'save', 'hotel']];
  for (const [key, value, words] of never) assert.equal(saysAnswer(key, value, words), false, `${key} from "${words}"`);
  const always = [['view', 'side', 'side on'], ['view', 'top-down', 'seen from above'], ['view', 'first-person', 'first person, neon lights'], ['failure', 'none', 'no way to lose'], ['failure', 'none', 'cant lose'], ['enemies', ['none'], "there's nothing to fight"], ['enemies', 'none', 'No fighting'], ['arrivals', ['waves'], 'waves of German attacks'],
    ['win', ['target'], 'first to 21 wins'], ['win', ['none'], 'no goals'], ['hero', 'team', 'you swap between them'], ['characters', ['none'], 'no characters'], ['matchStructure', 'rounds', 'best of three rounds']];
  for (const [key, value, words] of always) assert.equal(saysAnswer(key, value, words), true, `${key} from "${words}"`);
  assert.equal(saysAnswer('enemies', ['chase'], 'no monsters, no ghosts'), false, 'the opposite does not say it');
  const ids = new Map(arch.qdata.questions.map((q) => [q.id, new Set(q.answers.map((x) => x.id))]));
  for (const [key, list] of Object.entries(SAID_ABOUT)) for (const id of list) assert.ok(ids.get(key) && ids.get(key).has(id), `${key}.${id} is a real answer`);
});

test('what they plainly wrote is "You said", the kind of game too, whether or not the AI quoted it', () => {
  const trench = game('tower defence set in world war one, 1916, youre the British holding a trench line against waves of German attacks. muddy, grim, realistic. seen from above', { kind: 'tower-defence', answers: { view: 'top-down', arrivals: ['waves'], session: 'match' }, said: { session: 'muddy, grim' } });
  for (const k of ['pack', 'view', 'arrivals']) assert.equal(V.sourceOf(trench, k), 'said', k);
  assert.equal(V.sourceOf(trench, 'session'), 'likely');
  const fox = game('heist game, sneaky. single player, comic book look', { kind: 'heist', answers: { view: 'side', players: 'solo' }, said: { view: 'comic book look' } });
  assert.equal(V.sourceOf(fox, 'view'), 'likely');
  assert.equal(V.sourceOf(fox, 'players'), 'said');
  assert.equal(V.sourceOf(fox, 'pack'), 'said');
  assert.notEqual(V.sourceOf(game('best of three rounds, side on', { kind: 'fighting', games: ['Street Fighter'], answers: { activity: ['fight'] } }, 'Street Fighter'), 'activity'), 'said', 'the name of a game is not their words');
});

test('how many play, in everyday words', () => {
  assert.deepEqual(['4 of us against waves of robot bugs', '2 to 4 of us on the same sofa', 'up to 4 friends together', 'me and three mates', '8 players online', '3v3 street basketball', 'one of us is the killer', 'keep the band together'].map(playerNumber), [4, 4, 4, 4, 8, 6, null, null]);
  for (const t of ['me and my mates can build whatever we want', 'with my family', 'play together', 'friends can join']) assert.ok(saysPlayers(t), t);
  for (const t of ['hit the beats to keep the band together', 'sharks but they mostly leave you alone', 'a crew of three, a fox, a badger and a mouse', 'get your mates out']) assert.equal(saysPlayers(t), false, t);
  assert.ok(saysAlone('just you on your own with a cup of tea'));
  const bugs = game('Fast co-op shooter, 4 of us against waves of robot bugs', { kind: 'coop-shooter', answers: { players: 'online-small' } });
  assert.deepEqual([bugs.band, V.sourceOf(bugs, 'players')], ['small', 'said']);
  const sea = game('but the whole thing is underwater. me and my mates can build whatever we want, no goals', null, 'Minecraft');
  assert.notEqual(sea.band, 'solo');
  assert.notEqual(V.sourceOf(sea, 'players'), 'said', 'how many was not said');
  const band = game('Rhythm game. youre the drummer in a skeleton marching band, hit the beats to keep the band together', { kind: 'rhythm', answers: { players: 'solo' } });
  assert.deepEqual([band.band, V.sourceOf(band, 'players')], ['solo', 'likely']);
});

test('a side, a river and a number of friends are nobody to dress or to call male or female', () => {
  for (const t of ['The British', 'A river', 'Up to 4 friends together', '4 of us', 'a whole city', 'nobody']) assert.equal(isSomebody(t), false, t);
  for (const t of ['A kitten', 'Ruth Calloway, an ex-codebreaker', 'A British nurse', 'a river god', 'two friends who run a shop', 'Norse gods', 'A time traveller', 'A florist in your thirties', 'a German who hides a family']) assert.equal(isSomebody(t), true, t);
  for (const desc of ['tower defence, youre the British holding a trench line', 'you are a river. you flood bits and little villages grow up along you']) {
    const design = { route: game(desc), desc, playText: '' };
    carryWorld(design, '', desc);
    assert.deepEqual([design.playText, heroOf(design), genderFrom(design)], ['', 'none', null], desc);
  }
  const kitten = { route: game("you're a kitten lost in a toy shop at night"), desc: '', playText: 'A kitten' };
  assert.notEqual(heroOf(kitten), 'none');
  assert.equal(acceptRead({ kind: 'survival-craft', answers: {}, you: 'up to 4 friends together' }, arch.qdata, 'survival. up to 4 friends together').who, '');
});

test('how it looks goes from the first page into the look box, in their words', () => {
  assert.deepEqual([
    'Fast co-op shooter in an abandoned moon mine. first person, neon lights everywhere, loud synth music', 'you hide, you dont fight. soft pastel colours', 'I picture it like a watercolour picture book, golden autumn light', '1v1, pixel art, the fighters are Norse gods', 'realistic driving physics', 'match coloured tiles in a big room'
  ].map(lookPartOf).map((x) => x.toLowerCase()), ['neon lights everywhere', 'soft pastel colours', 'like a watercolour picture book, golden autumn light', 'pixel art', '', '']);
  assert.equal(carriedLook(['neon and marigolds', 'made up'], 'a parade. neon and marigolds, night time'), 'Neon and marigolds');
  const d = { playText: '' };
  carryWorld(d, '', '', '', 'Neon and marigolds');
  assert.equal(d.lookText, 'Neon and marigolds');
  d.lookText = 'mine';
  carryWorld(d, '', '', '', 'Pixel art');
  assert.equal(d.lookText, 'mine', 'what they typed there stays');
});

test('their own look leads, a title only adds to it, and only a style they named is "You said"', () => {
  const lists = loadWorldLists();
  const read = (own, look, reply) => acceptWorld({ setting: ['wilderness'], placeFrom: 'said', ...reply }, lists, cleanBoxes({ where: 'a moon mine', look, own }, lists));
  assert.equal(read('', 'Valiant Hearts', { style: 'hand-painted', refs: ['Valiant Hearts'], said: { style: 'Valiant Hearts' } }).said.style, undefined, 'a title is not a style they named');
  const trench = read('Muddy, grim, realistic', 'Muddy, grim, realistic. Like Valiant Hearts', { style: 'hand-painted', refs: ['Valiant Hearts'], said: { style: 'Valiant Hearts' } });
  assert.deepEqual([trench.style, trench.said.style], ['photoreal', true]);
  assert.equal(read('Muddy, grim, realistic', 'Muddy, grim, realistic. Like 1917', { style: 'grounded', refs: ['1917'], said: {} }).style, 'grounded', 'realistic is realistic');
  const neon = read('Neon lights everywhere', 'Neon lights everywhere. Like Deep Rock Galactic', { style: 'low-poly', palette: 'muted-earth', refs: ['Deep Rock Galactic'], said: {} });
  assert.deepEqual([neon.style, neon.palette], ['neon-night', 'neon-black']);
  assert.equal(read('Soft watercolour anime look', 'Soft watercolour anime look', { style: 'anime', said: {} }).style, 'anime', 'either of two they named');
  assert.equal(read('Big chunky storybook pictures', 'Big chunky storybook pictures', { style: 'bright-and-bold', said: {} }).style, 'storybook-watercolour');
  assert.match(buildWorldPrompt(cleanBoxes({ look: 'Neon. Like Gris', own: 'Neon' }, lists), lists), /OWN WORDS about the look are "Neon"/);
  assert.doesNotMatch(buildWorldPrompt(cleanBoxes({ look: 'Neon' }, lists), lists), /OWN WORDS/);
});
