/**
 * Games typed the way people type them (2026-12-29: "mario cart" and "race other players" brought the questions back).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GAMES, fixNames, gamesTyped, isNamed, sameGame, slips } from '../public/js/route/game-names.js';
import { KIND_BY_ID } from '../public/js/route/kinds.js';
import { MOST_ASKED } from '../public/js/route/decide.js';
import { RouteEngine, connectRoute } from '../public/js/route/apply.js';
import { parseData } from '../public/js/guide/data.js';
import { acceptRead, buildReadPrompt } from '../server/describe-read.mjs';
import * as V from '../public/js/route/v2-route.js';

const json = async (p) => JSON.parse(await readFile(new URL(`../public/data/${p}`, import.meta.url), 'utf8'));
const arch = { qdata: await json('architecture/questions.json'), core: await json('architecture/core.json'), sheets: await json('architecture/question-answers.json') };
const dataset = parseData(await json('uefn_device_logic.json'));
dataset.arch = arch;
connectRoute(dataset);

const names = (like, text = '') => gamesTyped({ like, text }).map((g) => g.name);
/** The two boxes worked out, with an AI's reply or none. */
function settled(like, text, reply = null) {
  const a = RouteEngine.newState();
  Object.assign(a, { playsLike: like, desc: text });
  V.v2Of(a);
  V.settleDescribed(arch, a, {});
  if (reply) V.settleDescribed(arch, a, { read: { ok: true, ...acceptRead(reply, arch.qdata, { like, text }) } });
  return a;
}

test('a near miss is the game: spelling, spaces, accents, numbers and short names', () => {
  for (const [typed, name] of [['mario cart', 'Mario Kart'], ['mariokart', 'Mario Kart'], ['super mario cart 8', 'Mario Kart'], ['zeldar', 'Zelda'], ['minecaft', 'Minecraft'], ['mine craft', 'Minecraft'], ['fortnight', 'Fortnite'],
    ['fort nite', 'Fortnite'], ['cod', 'Call of Duty'], ['gta 5', 'Grand Theft Auto'], ['botw', 'Zelda: Breath of the Wild'], ['zelda botw', 'Zelda: Breath of the Wild'], ['pokemon', 'Pokémon'], ['pokeman', 'Pokémon'], ['fallguys', 'Fall Guys'],
    ['amoung us', 'Among Us'], ['roket league', 'Rocket League'], ['leauge of legends', 'League of Legends'], ['hollow night', 'Hollow Knight'], ['candy crash', 'Candy Crush'], ['plants verses zombies', 'Plants vs. Zombies']]) {
    assert.deepEqual(names(typed), [name], typed);
    assert.deepEqual(names('', `a game like ${typed} but on boats`), [name], `like ${typed}`);
  }
  assert.deepEqual(names('mario party and mario cart'), ['Mario Party', 'Mario Kart']);
  assert.deepEqual(fixNames({ like: 'mario cart', text: 'like zeldar, but cosy' }), { like: 'Mario Kart', text: 'like Zelda, but cosy' });
});

test('ordinary words are not games', () => {
  for (const text of ['a race cart game', 'race other players', 'catch cod and sell it', 'you have a fortnight to escape', 'survive the terrain', 'wow, a fun game', 'the watcher hates the witch', 'you are a monster hunter in a village',
    'run through a temple', 'it takes two players', 'a street fighter who lost his dog', 'unchanged since the war', 'climb with rust on the pipes', 'personal space', 'portals open in the sky', 'mines and crafts', 'steal the stars', 'a league of heroes'])
    assert.deepEqual(names('', text), [], text);
  assert.ok(!isNamed('Mario Kart 8', 'a race cart game') && !isNamed('Good Pizza, Great Pizza', 'run a pizza shop') && !isNamed('Football Manager', 'play football') && !isNamed('Cities: Skylines', 'build a city'));
});

test('a game that is not in the list counts when the AI names it and the words do, slips and all', () => {
  assert.ok(isNamed('Outer Wilds', { like: 'outer wild' }) && isNamed('Titanfall 2', { like: 'titan fall' }) && isNamed('Untitled Goose Game', { text: 'you play as a goose like in untitled goose game' }));
  assert.ok(sameGame('Mario Kart 8 Deluxe', 'Mario Kart') && sameGame("Baldur's Gate 3", 'baldurs gate 3') && !sameGame('Mario Kart 8', 'Mario Party') && !sameGame('Super Mario Odyssey', 'Super Mario Bros.'));
  assert.equal(slips('leauge', 'league'), 1);
});

test('every game in the list has a real kind of game', () => {
  for (const g of GAMES) assert.ok(KIND_BY_ID.has(g.kind), g.name);
  assert.equal(new Set(GAMES.map((g) => g.name)).size, GAMES.length);
});

test('the AI is given the right name, and its reply is not needed to know it', () => {
  assert.match(buildReadPrompt({ like: 'mario cart', text: 'race other players' }, arch.qdata), /Mario Kart/);
  const reply = { kind: 'racing', answers: { players: 'online-small' }, changed: ['kind'], unsure: { kind: { or: 'kart-racing', why: 'x' }, players: { or: 'couch', why: 'x' } } };
  for (const games of [undefined, [], [{ name: 'Mario Kart 8 Deluxe' }], ['mario cart']]) {
    const a = settled('mario cart', 'race other players', { ...reply, games });
    assert.deepEqual(V.askList(arch, a), [], `nothing is asked, whatever the AI says: ${JSON.stringify(games)}`);
    assert.deepEqual(a.v2.games, ['Mario Kart']);
    assert.equal(V.kindOf(a).id, 'kart-racing');
    assert.notEqual(a.band, 'solo', '"other players" is more than one');
    assert.ok(V.isFirm(a, 'players'), 'how many comes from the game they named, and is not a guess');
  }
  assert.deepEqual(V.askList(arch, settled('mario cart', 'race other players')), [], 'nor with the AI off');
  assert.equal(settled('mario cart', '').playsLike, 'mario cart', 'what they typed is kept');
});

test('two games with nothing on how they mix are asked about, whichever the AI calls the main one', () => {
  const reply = { games: ['Doom', 'Stardew Valley'], kind: 'solo-shooter', answers: { players: 'solo' } };
  for (const base of [undefined, 'Doom', 'Stardew Valley']) assert.deepEqual(V.askList(arch, settled('doom and stardew valley', '', { ...reply, base })), ['pack'], String(base));
  assert.deepEqual(V.askList(arch, settled('Doom, but with the farming from Stardew Valley', '', { ...reply, base: 'Doom' })), [], 'one thing borrowed: it is Doom');
});

test('short is not vague: plain words for a kind of game settle it; words that fit any game do not', () => {
  const ai = (kind) => ({ kind, answers: { players: 'solo' }, games: [] });
  for (const [text, kind] of [['a racing game', 'racing'], ['tower defence', 'tower-defence'], ['play football', 'sports'], ['match coloured gems', 'match3'], ['build a city', 'city-builder']]) assert.deepEqual(V.askList(arch, settled('', text, ai(kind))), [], text);
  assert.equal(V.kindOf(settled('', 'a fishing game', ai('life-sim'))).id, 'fishing', 'the words win over the AI when they name the kind');
  for (const text of ['a fun game', 'something with friends', 'a shooting game', 'a shooter', 'zombies', 'idk']) {
    const asked = V.askList(arch, settled('', text, ai('platformer')));
    assert.equal(asked[0], 'pack', text);
    assert.ok(asked.length <= MOST_ASKED && MOST_ASKED <= 2, text);
  }
});
