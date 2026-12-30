/**
 * What 20 test games got wrong (2026-12-29): enemies in a game with none, details of another kind of game, the age and the feeling of a game,
 * and scraps of sentences in the boxes. The descriptions are the ones the test games had. No network.
 *
 * Run:  node tests/test-games.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const { RouteEngine } = await import('../public/js/route/apply.js');
const V = await import('../public/js/route/v2-route.js');
const W = await import('../public/js/guide/walk.js');
const X = await import('../public/js/world-words.js');
const { answerRows } = await import('../public/js/route/review.js');
const { KIND_BY_ID } = await import('../public/js/route/kinds.js');
const { FIT_TABLE } = await import('../public/js/route/detail-fit.js');
const { cuteButScary } = await import('../public/js/look-match.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { acceptRead } = await import('../server/describe-read.mjs');
const { acceptWorld, cleanBoxes, loadWorldLists } = await import('../server/world-read.mjs');
const { adultsLine } = await import('../server/their-words.mjs');
const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));

function design(kind, desc, like = '', reply = {}) {
  const a = RouteEngine.newState();
  Object.assign(a, { desc, playsLike: like });
  V.v2Of(a);
  V.settleDescribed(arch, a, { read: { ok: true, ...acceptRead({ kind, ...reply }, arch.qdata, { like, text: desc }) } });
  assert.equal(V.kindOf(a).id, kind);
  return { desc, playsLike: like, route: a, confirmed: {}, walk: {}, fromDesc: {} };
}
const foe = (...args) => { const f = W.foeOf(arch, design(...args)); return f && f.role; };
const rows = (d) => Object.fromEntries(answerRows(arch, d.route).map((r) => [r.key, [].concat(r.ids)]));

const DUCKS = 'counting game for 4 year olds. ducks on a pond, tap the right number of ducks, nothing scary, cant lose. big chunky storybook pictures';
const MUSEUM = 'in a museum after closing time. One team are the night guards, the other team hide as exhibits';
const FLORIST = 'Dating game for grown ups. Youre a florist in your thirties who moves to a small seaside town and can fall for the baker, the lighthouse keeper or the vet, all in their 30s and 40s. slow and warm, choices matter, soft watercolour anime look';
const PLUSH = "a scary game but everything looks cute. you're a kitten lost in a toy shop at night and the plushies are hunting you. soft pastel colours. you hide, you dont fight";
const NAN = "You take over your nan's old allotment by the canal, grow veg, keep bees, have a natter with the other plot holders who all have their own little stories. No fighting, no timers, no way to lose.";
const FOX = "heist game, sneaky. You've got a crew of three, a fox who hacks, a badger who smashes and a mouse who fits through vents. Break into the zoo and get your mates out without the keepers seeing.";

test('"nothing scary" is not a tense game, and players against players have no monsters', () => {
  assert.equal(foe('logic-puzzle', DUCKS), null);
  assert.equal(foe('logic-puzzle', 'match shapes for toddlers, not scary at all'), null);
  assert.ok(!['enemy', 'ask'].includes(foe('prop-hunt', MUSEUM, 'Prop Hunt')));
  assert.ok(!['enemy', 'ask'].includes(foe('prop-hunt', 'hide as furniture in a big house while the seekers look for you')));
  assert.equal(foe('fighting', '1v1, pixel art, the fighters are Norse gods. best of three rounds, side on, special moves', 'Street Fighter'), 'rival');
  assert.equal(foe('horror-stealth', PLUSH), 'enemy');
});

test('a detail of another kind of game is not shown', () => {
  const all = new Map();
  for (const p of arch.qdata.packs) {
    for (const q of p.questions || []) all.set(`${p.id}.${q.id}`, q.answers.map((o) => o.id));
    for (const q of p.feel || []) all.set(`feel.${p.id}.${q.id}`, q.answers.map((o) => o.id));
  }
  for (const [kind, sheet] of Object.entries(FIT_TABLE)) {
    assert.ok(KIND_BY_ID.has(kind), kind);
    for (const [key, ids] of Object.entries(sheet)) { assert.ok(all.has(key), key); for (const id of ids) assert.ok(all.get(key).includes(id), `${key} ${id}`); }
  }
  const heist = rows(design('heist', FOX));
  assert.ok(!('solo-shooter.fights' in heist), 'no wave arenas in a heist');
  const museum = rows(design('prop-hunt', MUSEUM, 'Prop Hunt'));
  assert.ok(!('social-deduction.meet' in museum), 'nobody finds a body');
  assert.deepEqual(rows(design('life-sim', NAN))['life-sim.work'], ['farm']);
  assert.deepEqual(rows(design('visual-novel', FLORIST))['story-rpg.fights'], ['none'], 'no dice or tactics fights on a date');
  assert.deepEqual(rows(design('arcade-sports', '3v3 street basketball on rooftops in Tokyo, first to 21 wins'))['sports.body'], ['athletes']);
});

test('the age suggested follows who it is for and what is in it', () => {
  const age = (...x) => W.suggestedAge(design(...x));
  assert.equal(age('visual-novel', FLORIST), 'pegi16');
  assert.equal(age('logic-puzzle', DUCKS), 'pegi3');
  assert.ok(['pegi12', 'pegi16'].includes(age('visual-novel', 'a dating game with pirates')));
  const nan = design('life-sim', NAN);
  nan.route.v2.facts = { ...nan.route.v2.facts, age: 'pegi3' };
  assert.equal(W.suggestedAge(nan), 'pegi3', 'what the reading says stands when nothing speaks against it');
});

test('cute and scary at once is cute on the surface, not cosy', () => {
  assert.equal(cuteButScary(PLUSH), true);
  for (const t of [DUCKS, NAN, 'a scary game in a dark asylum', 'cute animals, nothing scary']) assert.equal(cuteButScary(t), false, t);
  const d = design('horror-stealth', PLUSH);
  d.route.age = 'pegi7';
  const tones = W.suggestedTones(lib, { design: d, gameTypeKey: Object.keys(arch)[0] }, new Set(Object.keys(lib.tone)));
  assert.equal(tones[0], 'cute-on-the-surface');
  assert.ok(!tones.includes('cosy-and-unhurried'));
});

test('the place box has the creator\'s place, whole, and no scraps', () => {
  const read = (kind, text, reply) => { const got = acceptRead({ kind, ...reply }, arch.qdata, { like: '', text }); const d = {}; X.carryWorld(d, got.world, text, got.who, got.look); return d; };
  assert.equal(read('life-sim', NAN, { place: ['an allotment by the canal'], you: 'you' }).worldText, "Your nan's old allotment by the canal");
  const river = read('life-sim', "not sure what you'd call it. you are a river. you flood bits and feed bits and little villages grow up along you over thousands of years", { place: ['along you'], you: 'a river' });
  assert.ok(!/along you/i.test(river.worldText), river.worldText);
  assert.equal(X.carriedWords(['little villages grow up along you'], 'little villages grow up along you'), 'Little villages');
  assert.equal(read('kart-racing', 'the tracks run through someones greenhouse', { place: ['someones greenhouse'] }).worldText, "Someone's greenhouse");
  assert.equal(read('visual-novel', FLORIST, { place: ['a small seaside town'], you: 'a florist in your thirties' }).playText, 'A florist in their thirties');
  assert.equal(X.carriedWords(['a haunted castle'], 'your nan\'s allotment'), '', 'nothing they did not write');
});

test('only somebody is listed as a character', () => {
  for (const t of ['German attacks', 'The church bell', 'Little villages', 'a street party']) assert.equal(X.onlySomebody(t), '', t);
  for (const t of ['Her missing brother, suspects', 'Waves of robot bugs', 'Toys that have come alive', 'The other plot holders', 'A haunted mirror', 'Vikings', 'Knights', 'An old couple who run the farm', 'A party of heroes']) assert.equal(X.onlySomebody(t), t);
  assert.equal(X.onlySomebody('Suspects, the church bell'), 'Suspects');
  const lists = loadWorldLists();
  const cast = (where, said) => acceptWorld({ setting: [], cast: said }, lists, cleanBoxes({ where }, lists)).cast;
  assert.equal(cast('A trench line, waves of German attacks', 'German attacks'), null);
  assert.equal(cast('A drowned village. The church bell still rings', 'The church bell'), null);
  assert.equal(cast('A farm run by an old couple', 'An old couple'), 'An old couple');
});

test('people in their thirties are not students, unless the creator wrote of a school', () => {
  assert.match(adultsLine({ desc: FLORIST }), /keep to those ages/i);
  assert.doesNotMatch(adultsLine({ desc: FLORIST }), /college student/);
  assert.match(adultsLine({ desc: 'A dating game in a magical academy' }), /college student/);
  assert.match(adultsLine({ desc: FLORIST }), /at least 20/, 'the rule about adults stays');
  assert.equal(adultsLine({ desc: DUCKS }), '');
});

test('the test games: the key can be marked, and the marking is right', async () => {
  const { compare, markGame, tally } = await import('../tools/test-games.mjs');
  const { games } = await readJson('tests/bench/test-games.json');
  assert.ok(games.length >= 26 && new Set(games.map((g) => g.id)).size === games.length);
  const ids = new Map(arch.qdata.questions.map((q) => [q.id, (q.answers || []).map((a) => a.id)]));
  for (const g of games) {
    assert.ok(g.desc && g.scene, g.id);
    for (const p of [...Object.values(g.boxes || {}), ...(g.never || []), ...g.facts.map((f) => f.pattern || '')]) new RegExp(p, 'i');
    for (const f of g.facts) for (const id of f.ids || []) {
      if (f.topic === 'kind') assert.ok(KIND_BY_ID.has(id), `${g.id} ${id}`);
      else if (f.topic === 'feeling') assert.ok([f.ids, f.not || []].flat().every((x) => Object.values(lib.tone).some((t) => t.label.startsWith(x))), g.id);
      else if (!['age', 'gender'].includes(f.topic)) assert.ok((ids.get(f.topic) || []).includes(id), `${g.id} ${f.topic} ${id}`);
    }
  }
  const g = { id: 'x', scene: { where: 'keep' }, boxes: { where: 'allotment' }, never: ['are there enemies'], facts: [{ topic: 'view', level: 'open', want: 'not said' }, { topic: 'setting', level: 'stated', want: 'an allotment', pattern: 'allotment' }, { topic: 'age', level: 'stated', want: 'little ones', ids: ['pegi3'] }] };
  const saw = (box, text, source) => ({ reached: true, problems: [], errors: [], pages: [
    { hash: '#/route/review', text, rows: [{ key: 'view', answer: 'From the side', source }] }, { hash: '#/design/age', suggested: 'pegi3' }, { hash: '#/design/world', scene: { boxes: { where: { value: box } } } },
    { hash: '#/design/found', rows: [{ key: 'setting', answer: box || 'Not said', source: 'You said' }] }
  ] });
  const good = markGame(g, saw('An allotment', 'fine', 'Guess'));
  const bad = markGame(g, saw('', 'Are there enemies to fight?', 'You said'));
  assert.deepEqual(tally(good).total, [6, 6]);
  assert.deepEqual(bad.filter((x) => !x.ok).map((x) => x.topic), ['view', 'setting', 'box:where', 'never:are there enemies']);
  assert.equal(compare(bad, good).better.length, 4);
  assert.equal(compare(good, bad).worse.length, 4);
});
