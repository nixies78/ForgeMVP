/**
 * "Who does the player play?" and "How much story is there?" (2026-12-29, the owner: "this is going to inform the who you play as"): filled in from
 * the game named or the kind, shown on "Here's your game", never one more question for a game we know, and carried into "Set the scene" and the document.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async (p) => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const V = await import('../public/js/route/v2-route.js');
const W = await import('../public/js/who-plays.js');
const { KINDS } = await import('../public/js/route/kinds.js');
const { RouteEngine } = await import('../public/js/route/apply.js');
const { reviewAnswers } = await import('../public/js/route/review.js');
const { hasHero } = await import('../public/js/guide/walk.js');
const { stampOf } = await import('../public/js/business/engine.js');
const I = await import('../server/scene-ideas.mjs');
const { buildReadPrompt, acceptRead } = await import('../server/describe-read.mjs');
const arch = { qdata: await readJson('public/data/architecture/questions.json'), core: await readJson('public/data/architecture/core.json'), sheets: await readJson('public/data/architecture/question-answers.json') };

function settled(like, desc = '', read = null) {
  const a = Object.assign(RouteEngine.newState(), { playsLike: like, desc });
  V.v2Of(a);
  V.settleDescribed(arch, a, read ? { read } : {});
  return a;
}
const two = (a) => `${a.v2.answers.hero} ${a.v2.answers.story}`;

test('every kind of game and every game laid out by hand answers both', () => {
  const ids = (id) => new Set(arch.qdata.questions.find((q) => q.id === id).answers.map((x) => x.id));
  assert.deepEqual([...ids('hero')], W.HEROES);
  assert.deepEqual([...ids('story')], W.STORIES);
  for (const [name, sheet] of [...KINDS.map((k) => [k.id, k.sheet]), ...Object.entries(arch.sheets).filter(([k]) => k !== '_note')]) {
    assert.ok(ids('hero').has((sheet.match(/; hero=([a-z]+)/) || [])[1]), `${name} hero`);
    assert.ok(ids('story').has((sheet.match(/; story=([a-z]+)/) || [])[1]), `${name} story`);
  }
});

test('a game they name answers both by itself, with no question and no AI', () => {
  for (const [like, want] of [['Minecraft', 'make none'], ['Zelda Breath of the Wild', 'set main'], ['Overwatch', 'pick some'], ['Tetris', 'none none'], ['The Last of Us', 'set set'], ['GTA V', 'team main'], ['Pokemon', 'make set']]) {
    const a = settled(like);
    assert.equal(two(a), want, like);
    assert.deepEqual(V.askList(arch, a).filter((k) => k === 'hero' || k === 'story'), [], like);
    const tiles = reviewAnswers(arch, a).main.map((t) => t.key);
    assert.ok(tiles.includes('hero') && tiles.includes('story'), `${like}: both are shown`);
  }
});

test('their own words win over what is usual', () => {
  assert.equal(settled('Overwatch', 'make your own character and fight in teams').v2.answers.hero, 'make');
  assert.equal(settled('Tetris', 'you are a cat who pushes falling blocks').v2.answers.hero, 'set');
  assert.equal(settled('Hollow Knight', 'there is no story').v2.answers.story, 'none');
});

test('asked only when the AI could not tell, never more than two questions, and never for a game they named', () => {
  const read = (over) => ({ ok: true, answers: { hero: 'set', story: 'main' }, conf: { hero: 'unsure', story: 'unsure' }, alt: { hero: 'make', story: 'set' }, why: {}, facts: {}, games: [], kind: 'open-world-rpg', pack: 'action-rpg', kindConf: 'likely', otherKinds: [], ...over });
  const words = 'explore a land of floating islands, learn magic from old spirits and bring back the lost seasons';
  const open = V.askList(arch, settled('', words, read({})));
  assert.ok(open.includes('hero'), String(open));
  assert.ok(open.length <= 2);
  assert.ok(!V.askList(arch, settled('Skyrim', words, read({ games: ['Skyrim'] }))).some((k) => k === 'hero' || k === 'story'));
  assert.match(buildReadPrompt({ like: '', text: words }, arch.qdata), /hero: Who does the player play\?.*NOTE/);
  assert.equal(acceptRead({ kind: 'open-world-rpg', answers: { hero: 'make', story: 'set' }, unsure: { hero: { or: 'set' } } }, arch.qdata, words).conf.hero, 'unsure');
});

test('a game saved before the two were asked opens, gets the usual answers as guesses, and its document is not called old', () => {
  const a = settled('Minecraft');
  for (const f of ['answers', 'guessed', 'conf', 'why', 'sure', 'suggested']) for (const k of ['hero', 'story']) if (a.v2[f]) delete a.v2[f][k];
  const old = JSON.parse(JSON.stringify(a));
  const before = stampOf({ route: old });
  V.settleRoute(arch, a);
  assert.equal(two(a), 'make none');
  assert.equal(V.sourceOf(a, 'hero'), 'kind');
  assert.equal(stampOf({ route: { ...old, v2: a.v2 } }), before);
  assert.equal(W.heroOf({}), 'set', 'a design with no route at all');
  a.v2.answers.hero = 'none'; V.unguess(a, 'hero');
  assert.notEqual(stampOf({ route: { ...old, v2: a.v2 } }), before, 'one they picked themselves counts');
});

test('it decides the character: no character takes the box and its pages away, making your own means the player chooses male or female', () => {
  const design = (hero, over = {}) => { const route = settled('Zelda Breath of the Wild'); route.v2.answers.hero = hero; V.unguess(route, 'hero'); return { route, walk: {}, ...over }; };
  assert.equal(hasHero(arch, design('set')), true);
  assert.equal(hasHero(arch, design('none', { playText: 'a knight' })), false, 'they said there is none');
  assert.equal(W.genderOf(design('make')), 'choice');
  assert.equal(W.genderOf(design('make', { walk: { gender: 'female' } })), 'female');
  assert.deepEqual(W.genderFrom(design('set')), { value: 'male', from: 'guess' }, 'Zelda has a lead everybody knows');
  assert.equal(W.genderOf(design('pick', { walk: { gender: 'male' } })), null, 'several people are not one or the other');
  /* Our own guess of nobody gives way to somebody they wrote. */
  const tetris = { route: settled('Tetris'), walk: {} };
  assert.equal(W.heroOf(tetris), 'none');
  assert.equal(W.heroOf({ ...tetris, playText: 'A robot who tidies up' }), 'set');
  assert.equal(W.heroOf({ ...tetris, playText: 'nobody' }), 'none');
});

test('the suggestions follow it: a group is a whole group, a character you make is a sort of person', () => {
  const ask = (over) => ({ age: 12, tone: null, like: '', desc: 'race on ice', kind: '', where: '', play: '', look: '', chosen: '', seen: { where: [], play: [], look: [] }, ...over });
  assert.match(I.buildPlayPrompt(ask({ group: true, who: 'team' })), /TEAM and swaps[\s\S]*six whole groups/);
  assert.match(I.buildPlayPrompt(ask({ group: true })), /PICKS ONE of a few/);
  assert.match(I.buildPlayPrompt(ask({ own: true, story: 'set' })), /PLAYERS MAKE THEIR OWN CHARACTER[\s\S]*A set story is told/);
  const crew = 'Dockside smugglers: a fast skater, a giant with a sledge and a small thief';
  assert.deepEqual(I.cleanScene([{ f: 'rebel', t: crew }], 'play', ask({ group: true })), [crew]);
  const long = { f: 'legend', t: 'Veterans of past battles returning at last: a decorated captain with medals, a returning hero from an old war, and a scout who will not retreat' };
  assert.deepEqual(I.cleanScene([long], 'play', ask({ group: true })), ['Veterans of past battles returning at last: a decorated captain, a returning hero and a scout'].filter((x) => x.length <= 86));
  const short = { ...long, t: long.t.replace(' of past battles returning at last', '') };
  assert.deepEqual(I.cleanScene([short], 'play', ask({ group: true })), ['Veterans: a decorated captain, a returning hero and a scout'], 'what they are, never cut in the middle');
  assert.deepEqual(I.cleanScene([{ f: 'creature', t: 'A golem who lifts mountains' }, { f: 'power', t: 'A builder whose walls never fall' }], 'play', ask({ own: true })), ['A builder whose walls never fall']);
});

test('both are in the finished document, and what they wrote about the world reaches the AI drafts', async () => {
  const { buildProDocument } = await import('../public/js/gdd-pro.js');
  const { loadChatContext, sanitizeRecord } = await import('../server/design-chat.mjs');
  const { describeGame } = await import('../public/js/business/engine.js');
  const { applyDefaults, emptyRecord } = await import('../public/js/design-record.js');
  const { dataset, lib } = await loadChatContext();
  const record = applyDefaults({ ...emptyRecord(), gameTypeKey: Object.keys(dataset.gameTypes)[0], brandKey: 'original', name: 'Moon farm', worldText: 'A farm on the moon', playText: 'A new arrival', answers: [], route: settled('Minecraft') }, lib);
  const text = JSON.stringify(buildProDocument({ dataset, lib, record, date: '2026-12-29' }));
  assert.match(text, /Players make their own character\./);
  assert.match(text, /No set story: players make their own\./);
  const facts = describeGame(sanitizeRecord({ dataset, lib }, record), dataset, lib);
  assert.equal(facts.world, 'A farm on the moon');
  assert.equal(facts.hero, 'A new arrival');
  assert.match(facts.whoPlays, /make their own/);
});
