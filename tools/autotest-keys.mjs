/**
 * Drafts the answer keys for the auto-test benchmark (tests/bench/games.json): for each game, a strong GenMedia model answers the
 * guide's design questions as the real game, and the hand-written sheet in question-answers.json wins wherever it has an answer.
 * Run by hand: node tools/autotest-keys.mjs   (needs GENMEDIA_API_KEY and GENMEDIA_BASE_URL in the environment; neither is stored).
 * Drafted keys are drafts: the games marked `spot: true` should be checked by a person.
 */
import fs from 'node:fs';
import { kindOfGame } from '../public/js/route/kinds.js';
import { callGenMedia, parseJsonReply } from '../server/genmedia.mjs';
import { askable, loadQuestions, buildAnswersPrompt } from '../server/describe-answers.mjs';

export const KEY_MODEL = process.env.AUTOTEST_KEY_MODEL || 'claude-opus-4-8';
const qdata = loadQuestions();
const sheets = JSON.parse(fs.readFileSync(new URL('../public/data/architecture/question-answers.json', import.meta.url), 'utf8'));

/** id (a sheet name), shown name, the description a creator would type, named (does the description name the game), spot (check by hand). */
export const GAMES = [
  ['doom-eternal', 'Doom', 'Doom clone with updated graphics', true, true],
  ['minecraft', 'Minecraft', 'A Minecraft-style survival sandbox where you mine, craft and build', true, false],
  ['among-us', 'Among Us', 'An Among Us clone set on a space station', true, true],
  ['fall-guys', 'Fall Guys', 'A Fall Guys-like party game: 40 players race through silly obstacle courses', true, false],
  ['mario-kart-8', 'Mario Kart 8', 'A Mario Kart style kart racer with power-ups', true, false],
  ['tetris', 'Tetris', 'A Tetris-like falling blocks puzzle game', true, false],
  ['fortnite-br', 'Fortnite Battle Royale', 'A battle royale like Fortnite with 100 players', true, false],
  ['stardew-valley', 'Stardew Valley', 'Stardew Valley but on a space station', true, false],
  ['slay-the-spire', 'Slay the Spire', 'Like Slay the Spire but with fishing: build a deck of lures', true, true],
  ['hades', 'Hades', 'A Hades-like roguelike where you fight through procedurally generated rooms', true, false],
  ['zelda-botw', 'Zelda: Breath of the Wild', 'A Zelda-like open world adventure with dungeons and bosses', true, true],
  ['overwatch-2', 'Overwatch 2', 'A hero shooter like Overwatch: two teams of five, each player picks a hero with special abilities', true, false],
  ['rocket-league', 'Rocket League', 'Rocket League but with hoverboards: two teams knock a ball into goals', true, false],
  ['animal-crossing-nh', 'Animal Crossing', 'A cosy Animal Crossing style island life game with friendly villagers', true, false],
  ['the-sims-4', 'The Sims 4', 'A Sims-like life simulator where you build houses and guide little people through their day', true, false],
  ['cities-skylines', 'Cities: Skylines', 'A city builder like Cities Skylines where you plan roads and zones and keep the budget balanced', true, true],
  ['candy-crush-saga', 'Candy Crush', 'A Candy Crush style match-three puzzle game with hundreds of levels', true, false],
  ['celeste', 'Celeste', 'A tough precision platformer like Celeste with dashing and wall climbing', true, false],
  ['hollow-knight', 'Hollow Knight', 'A Hollow Knight style 2D metroidvania with a big connected map and bosses', true, false],
  ['dark-souls-3', 'Dark Souls III', 'A punishing Dark Souls style action RPG: hard bosses, bonfires and slow careful combat', true, false],
  ['portal-2', 'Portal 2', 'A Portal style first-person puzzle game with a portal gun and test chambers', true, false],
  ['phasmophobia', 'Phasmophobia', 'A co-op ghost hunting horror game for up to four players like Phasmophobia', true, false],
  ['kingdom-rush', 'Kingdom Rush', 'A Kingdom Rush style tower defence: place towers along a path to stop waves of monsters', true, false],
  ['starcraft-2', 'StarCraft II', 'A real-time strategy game like StarCraft: gather resources, build a base, command armies', true, false],
  ['beat-saber', 'Beat Saber', 'A Beat Saber style rhythm game where you slice blocks in time with the music', true, false],
  ['street-fighter-6', 'Street Fighter 6', 'A Street Fighter style one-on-one fighting game with special moves', true, false],
  ['overcooked-2', 'Overcooked 2', 'A chaotic co-op cooking game like Overcooked where friends run a kitchen together', true, false],
  ['vampire-survivors', 'Vampire Survivors', 'A Vampire Survivors style game: survive waves of monsters while your weapons fire on their own', true, false],
  ['pokemon-red', 'Pokemon Red', 'A Pokemon style monster collecting RPG with turn-based battles', true, false],
  ['counter-strike-2', 'Counter-Strike 2', 'Counter-Strike style five versus five round-based tactical shooter: plant or defuse the bomb', true, false]
];

const TOGETHER = /\bco-?op\b|\bfriends\b|\btogether\b|\bup to \w+ players\b|\bmultiplayer\b|\bonline\b/i;
const parseSheet = (s) => Object.fromEntries(String(s || '').split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
  const [k, v] = p.split('=').map((x) => x.trim());
  const ids = (v || '').split('+').map((x) => x.trim()).filter(Boolean);
  return [k, ids];
}));

export async function draftKeys({ log = console.log } = {}) {
  const multi = new Set(qdata.questions.filter((q) => q.multi).map((q) => q.id));
  const valid = new Map(askable(qdata).map((q) => [q.id, new Set(q.answers.map((a) => a.id))]));
  const out = [];
  let calls = 0;
  for (const [id, name, description, named, spot] of GAMES) {
    const prompt = `You know the video game "${name}" well. Answer the design questions below the way ${name} really is. ${buildAnswersPrompt('', qdata).split('\n').filter((l) => !/^(Description:|Also add "quote"|Reply with)/.test(l)).slice(0, 8).join(' ').replace(/You read a short description[^.]*\./, '')}
Reply with one JSON object only: {"pack":"<pack id>", "players":"<players answer id>", "<question id>":"<answer id>" or ["ids"], ...}. Answer every question you can; leave out only what truly does not apply.

Questions:
${askable(qdata).map((q) => `${q.id}${q.multi ? ' (several)' : ''}: ${q.prompt} ${q.answers.map((a) => `${a.id} = ${a.label}`).join('; ')}`).join('\n')}
players: ${(qdata.questions.find((q) => q.id === 'players') || { answers: [] }).answers.map((a) => `${a.id} = ${a.label}`).join('; ')}

Packs:
${(qdata.packs || []).map((p) => `${p.id} = ${p.name}`).join('\n')}`;
    let reply = {};
    try { calls += 1; reply = parseJsonReply(await callGenMedia({ model: KEY_MODEL, prompt, maxTokens: 3500, temperature: 0.1, timeoutMs: 120000, application: 'ForgeMVP auto-test keys' })); } catch (e) { log(`${id}: draft failed (${e.message})`); }
    const key = {};
    for (const [k, v] of Object.entries(reply)) {
      if (k === 'pack') { if ((qdata.packs || []).some((p) => p.id === v)) key.pack = v; continue; }
      if (k === 'players') { key.players = String(v); continue; }
      if (!valid.has(k)) continue;
      const ids = (Array.isArray(v) ? v : [v]).filter((x) => valid.get(k).has(x));
      if (ids.length) key[k] = multi.has(k) ? ids : ids[0];
    }
    const base = parseSheet(sheets[id]);
    let fromSheet = 0;
    for (const [k, ids] of Object.entries(base)) {
      /* 2026-12-21: a sheet lists every way a game can be played (solo+couch+online-small); the key takes the one the
       * description asks for, so "a co-op cooking game where friends run a kitchen" is not scored as solo. */
      if (k === 'players') { key.players = (TOGETHER.test(description) && ids.find((x) => x !== 'solo')) || ids[0]; fromSheet += 1; continue; }
      if (!valid.has(k)) continue;
      key[k] = multi.has(k) ? ids : ids[0];
      fromSheet += 1;
    }
    const pk = (qdata.packs || []).find((p) => (p.like || []).includes(id));
    if (pk) key.pack = pk.id;
    /* 2026-12-21: the kind of game (route/kinds.js) the game is, and its pack. */
    const kd = kindOfGame(id);
    if (kd) { key.kind = kd.id; key.pack = kd.pack; }
    out.push({ id, name, description, named, spot, key, fromSheet, drafted: Object.keys(key).length - fromSheet });
    log(`${id}: ${Object.keys(key).length} answers (${fromSheet} from the hand-written sheet), pack ${key.pack}`);
  }
  return { out, calls };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('autotest-keys.mjs')) {
  const { out, calls } = await draftKeys();
  fs.writeFileSync(new URL('../tests/bench/games.json', import.meta.url), `${JSON.stringify({ note: 'Answer keys for the auto-test (tools/autotest.mjs). Base: the hand-written sheets in question-answers.json; the rest drafted by a strong model (tools/autotest-keys.mjs). Games with spot:true should be checked by a person.', keyModel: KEY_MODEL, games: out }, null, 1)}\n`);
  console.log(`wrote tests/bench/games.json (${out.length} games, ${calls} calls)`);
}
