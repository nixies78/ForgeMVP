/**
 * The feelings suggested on "How should it make you feel?" (2026-12-29). the owner typed a wizard school with romance and mini-games and was offered
 * "Brutal but fair": "this doesn't feel correct for this setup in the slightest. Cosy and unhurried and gentle seem a lot more on the nose".
 * Prints what every kind of game is offered, so an odd one can be spotted by eye. No network.
 *
 * Run:  node tests/feelings.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const { parseData } = await import('../public/js/guide/data.js');
const { loadLibrary } = await import('../public/js/gdd-library.js');
const { createState, recordFromState } = await import('../public/js/guide/state.js');
const { RouteEngine, connectRoute, applyRouteToState } = await import('../public/js/route/apply.js');
const { applyDefaults, VALUE_LABELS } = await import('../public/js/design-record.js');
const { cameraForView } = await import('../public/js/route/topics.js');
const { KINDS } = await import('../public/js/route/kinds.js');
const { KIND_SETUPS, setupsForKind } = await import('../public/js/route/kind-setups.js');
const { KIND_FEELINGS } = await import('../public/js/guide/feelings.js');
const { contradictionsIn } = await import('../public/js/route/facts.js');
const { reviewAnswers } = await import('../public/js/route/review.js');
const { acceptRead } = await import('../server/describe-read.mjs');
const V = await import('../public/js/route/v2-route.js');
const W = await import('../public/js/guide/walk.js');
const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };
const dataset = parseData(await readJson('public/data/uefn_device_logic.json'));
dataset.arch = arch;
connectRoute(dataset);
const lib = await loadLibrary((f) => readJson(`public/data/library/${f}`));
const ALL = new Set(Object.keys(lib.tone));
const HARSH = ['brutal-but-fair', 'punishing-and-proud-of-it', 'sweaty-and-competitive'];

function game({ like = '', desc = '', read = null, age = 'pegi12' }) {
  const state = createState(dataset);
  const a = RouteEngine.newState();
  Object.assign(a, { playsLike: like, desc });
  V.v2Of(a);
  V.settleDescribed(arch, a, { read });
  a.age = age;
  Object.assign(state.design, { route: a, desc, playsLike: like });
  applyRouteToState(state, dataset, lib);
  return { state, a, v: a.v2, kind: (V.kindOf(a) || {}).id, tones: W.suggestedTones(lib, state, ALL), record: applyDefaults(recordFromState(state), lib), tiles: Object.fromEntries(reviewAnswers(arch, a).main.map((x) => [x.key, x.answer])) };
}
const ofKind = (k, players, words = '') => game({ desc: words || k.name, read: { ok: true, kind: k.id, pack: k.pack, kindConf: 'said', answers: { players: [players] }, conf: { players: 'said' }, why: {} } });
const playersOf = (k) => /(?:^|; *)players=([a-z+-]+)/.exec(k.sheet)[1].split('+');

const HIS = { like: 'a social game, where you play a wizard goign to a magic school andyou need to romance the girls', desc: 'minigames, chat, resource manage' };
/** Two readings the AI really gave of it. */
const READ_STORY = { kind: 'visual-novel', answers: { players: ['solo'], sides: 'social', view: 'fixed-screen', camera: 'fixed', session: 'minutes', win: ['none'], failure: 'none', worldShape: 'scenes', worldMaking: 'handmade', activity: ['minigames', 'manage'], hero: 'make', story: 'set', enemies: ['none'], characters: ['talk', 'bonds'] } };
const READ_LIFE = { kind: 'life-sim', answers: { players: ['solo'], sides: 'social', view: 'top-down', camera: 'follow', session: 'minutes', win: ['none'], failure: 'none', worldShape: 'connected', activity: ['minigames', 'manage'], hero: 'make', story: 'main', enemies: ['none'], characters: ['talk', 'bonds'] } };
const reading = (reply, box) => ({ ok: true, ...acceptRead(reply, arch.qdata, { like: box.like, text: box.desc }) });

test('the wizard school with romance is cosy and gentle, and nothing on its page contradicts anything else', () => {
  for (const read of [null, reading(READ_STORY, HIS), reading(READ_LIFE, HIS)]) {
    const g = game({ ...HIS, read });
    assert.equal(g.kind, 'visual-novel', 'romance is what you need to do');
    assert.deepEqual(g.tones.slice(0, 2), ['cosy-and-unhurried', 'gentle-you-can-t-really-lose']);
    assert.ok(!g.tones.some((t) => HARSH.includes(t)));
    assert.match(g.tiles.activity, /Talk and choose/);
    assert.notEqual(g.tiles.win, 'It never ends');
    assert.notEqual(g.tiles.view, 'One fixed screen or board');
    assert.deepEqual(contradictionsIn(V.v2Resolve(arch, g.a).effective, { solo: g.a.band === 'solo', kind: g.kind, words: `${HIS.like}. ${HIS.desc}` }), []);
    assert.doesNotMatch(g.state.gameTypeKey, /survival|combat/);
  }
});

test('every kind of game: its feelings, its game type, its view and its ending', () => {
  assert.deepEqual(Object.keys(KIND_SETUPS).sort(), KINDS.map((k) => k.id).sort());
  assert.deepEqual(Object.keys(KIND_FEELINGS).sort(), KINDS.map((k) => k.id).sort());
  for (const [id, list] of Object.entries(KIND_FEELINGS)) for (const t of list) assert.ok(ALL.has(t), `${id}: ${t}`);
  for (const id of Object.keys(KIND_SETUPS)) for (const s of setupsForKind(id)) {
    const setup = V.setupOf(s.id);
    assert.ok(setup, `${id}: ${s.id}`);
    if (s.arrange) assert.ok(setup.t.variants.some((x) => x.id === s.arrange), `${id}: ${s.arrange}`);
  }
  const FIGHTS = /shoot|fight|souls|rogue|royale|crawler|deckbuilder|platform-fighter/;
  for (const k of KINDS) {
    for (const p of playersOf(k)) {
      const g = ofKind(k, p);
      console.log(`${k.name} (${p}): ${g.tones.map((t) => lib.tone[t].label).join(', ') || 'none'}  [${dataset.gameTypes[g.state.gameTypeKey].label}]`);
      assert.ok(g.tones.length, `${k.id}: something to suggest`);
      assert.ok(KIND_FEELINGS[k.id].includes(g.tones[0]), `${k.id}: the first is one of its own`);
      if (g.tones.some((t) => ['brutal-but-fair', 'punishing-and-proud-of-it'].includes(t))) assert.match(k.id, FIGHTS, `${k.id} is not harsh`);
      if (p === 'solo') assert.ok(!g.tones.includes('sweaty-and-competitive') && (g.a.band !== 'solo' || !g.tones.includes('better-with-friends')), k.id);
      if (!FIGHTS.test(k.id) && !/heist|survivors|beat-em|vehicle-combat|arena-ffa/.test(k.id)) assert.doesNotMatch(g.state.gameTypeKey, /^combat_/, k.id);
      const view = [].concat(g.v.answers.view || [])[0];
      if (view && cameraForView(view)) assert.equal(g.record.camera, cameraForView(view), `${k.id}: the document sees it as the page does`);
      if ([].concat(g.v.answers.win)[0] === 'none') assert.equal(g.record.win, 'no-win', k.id);
      assert.ok(VALUE_LABELS.camera[g.record.camera], k.id);
      assert.deepEqual(contradictionsIn(V.v2Resolve(arch, g.a).effective, { solo: g.a.band === 'solo', kind: k.id, words: k.name }), [], k.id);
    }
  }
});

test('a harsh feeling needs a reason in the words, and the words win', () => {
  const by = (id) => KINDS.find((k) => k.id === id);
  assert.ok(ofKind(by('platformer'), 'solo', 'a really hard platformer').tones.includes('brutal-but-fair'));
  assert.ok(!ofKind(by('platformer'), 'solo', 'a platformer that is not too hard').tones.includes('brutal-but-fair'));
  assert.equal(ofKind(by('racing'), 'online-small', 'ranked racing tournaments').tones[0], 'sweaty-and-competitive');
  assert.equal(ofKind(by('racing'), 'online-small', 'relaxing silly racing').tones.includes('sweaty-and-competitive'), false);
  assert.equal(ofKind(by('management'), 'solo', 'a silly funny shop').tones.includes('loud-and-stupid'), true);
  const none = W.suggestedTones(lib, { design: { desc: '', route: { v2: { answers: {} } } }, gameTypeKey: 'survival_horror_open_world_survival' }, ALL);
  assert.deepEqual(none, [], 'the game type alone suggests nothing');
});

test('a sad or grim game is not offered anything light, and a hint in the words is only a hint', () => {
  const by = (id) => KINDS.find((k) => k.id === id);
  const nurse = ofKind(by('job-sim'), 'solo', 'you are a british nurse in a field hospital in 1943. too many wounded and not enough beds so you decide who gets seen first. sad and serious, no shooting').tones;
  assert.equal(nurse[0], 'grand-and-serious');
  assert.ok(!nurse.includes('cosy-and-unhurried') && !nurse.includes('steady-and-satisfying'));
  assert.ok(!ofKind(by('tower-defence'), 'solo', 'tower defence set in world war one, 1916, muddy, grim, realistic').tones.includes('steady-and-satisfying'));
  assert.ok(!ofKind(by('survival-craft'), 'online-small', 'survival crafting on a frozen oil rig. realistic. The cold is the enemy').tones.includes('full-of-wonder'));
  assert.ok(!ofKind(by('story-rpg'), 'solo', 'a dating game in a seaside town, slow and warm').tones.includes('grand-and-serious'));
  const g = ofKind(by('coop-shooter'), 'online-small', 'co-op shooter in a moon mine');
  Object.assign(g.state.design, { tone: 'brutal-but-fair', fromDesc: { tone: 'guess' } });
  assert.ok(!W.suggestedTones(lib, g.state, ALL).includes('brutal-but-fair'));
  g.state.design.fromDesc.tone = 'said';
  assert.equal(W.suggestedTones(lib, g.state, ALL)[0], 'brutal-but-fair');
});

test('a hangout has other people in it unless they say they are alone', () => {
  const g = game({ desc: 'a virtual world to hang out in', read: reading({ kind: 'shared-world', answers: { players: ['solo'] } }, { like: '', desc: 'a virtual world to hang out in' }) });
  assert.equal(g.kind, 'shared-world');
  assert.notEqual(g.a.band, 'solo');
});

test('a farm where you can romance the villagers is still a farm', () => {
  assert.equal(game({ desc: 'a farming game where you can also romance the villagers' }).kind, 'life-sim');
});

test('the suggestions stay after a pick and are made again when the game has changed', () => {
  const g = game({ ...HIS, read: reading(READ_STORY, HIS) });
  const key = W.hintsKey(g.state);
  g.state.design.tone = 'grand-and-serious';
  g.state.design.worldText = 'A tower';
  assert.equal(W.hintsKey(g.state), key);
  V.chooseKind(g.a, 'horror-stealth');
  assert.notEqual(W.hintsKey(g.state), key);
});

test('no kind loses its setup when the number of players changes: Next went to the front page (the skeleton band parade)', async () => {
  const { KIND_SETUPS } = await import('../public/js/route/kind-setups.js');
  const { settleDescribed: settle, refill, v2Of: v2 } = await import('../public/js/route/v2-route.js');
  const { RouteEngine: Engine } = await import('../public/js/route/apply.js');
  const BANDS = { solo: 'solo', couch: 'small', 'online-small': 'lobby', 'online-large': 'big' };
  const lost = [];
  for (const kind of Object.keys(KIND_SETUPS)) for (const from of Object.keys(BANDS)) for (const to of Object.keys(BANDS)) {
    const read = (who) => ({ ok: true, kind, kindConf: 'said', answers: { players: [who] }, conf: { players: 'likely' }, why: {} });
    const fresh = () => { const a = Engine.newState(); a.desc = 'a game'; v2(a); settle(arch, a, { read: read(from) }); return a; };
    const again = fresh(); settle(arch, again, { read: read(to) }); Engine.normalize(again);
    if (!again.type) lost.push(`${kind}: read again, ${from} to ${to}`);
    const changed = fresh(); Object.assign(changed, { band: BANDS[to], bandGuess: false, showAll: false, phases: null }); refill(arch, changed, 'players'); Engine.normalize(changed);
    if (!changed.type) lost.push(`${kind}: changed, ${from} to ${to}`);
  }
  assert.deepEqual(lost, []);
});
