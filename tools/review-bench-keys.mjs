/**
 * The top-100 games for the review-screen benchmark (2026-12-21, Edward: "a list of 100 of the top games, split across consoles and
 * PCs and mobile ... we will use them for the tests"), and their answer keys.
 *
 * Each game is one a creator might name: best-known, best-selling or most-played, about a third each on console, PC and mobile,
 * across the kinds of game (not 30 shooters). Each has the words a creator might type: mostly "like <game>" or "<game> but ...",
 * a few with a typo, and some that describe the game without naming it.
 *
 * The key is every review tile's right answer, written by a strong model (Opus via GenMedia), five games to a call: the kind of
 * game (one of route/kinds.js), the player count, every design question, where it is set (world-lists.json), what it is about (one
 * or two themes) and the art styles that would fit (Forge's looks). Where the guide has a hand-written sheet for the game
 * (question-answers.json), the sheet wins, as in tools/autotest-keys.mjs.
 *
 *   node tools/review-bench-keys.mjs [--estimate]     writes tests/bench/top100.json (needs GENMEDIA_API_KEY and GENMEDIA_BASE_URL)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS, FAMILIES, kindOfGame } from '../public/js/route/kinds.js';
import { callGenMedia, parseJsonReply } from '../server/genmedia.mjs';
import { askable, loadQuestions } from '../server/describe-answers.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const KEY_MODEL = process.env.AUTOTEST_KEY_MODEL || 'claude-opus-4-8';
export const OUT_FILE = path.join(root, 'tests', 'bench', 'top100.json');

/** [id, name, platform, what a creator types]. An id that is a hand-written sheet's (question-answers.json) uses that sheet. */
export const TOP100 = [
  /* Console (34) */
  ['super-mario-odyssey', 'Super Mario Odyssey', 'console', 'A 3D platformer like Mario Odyssey where you explore big kingdoms collecting moons'],
  ['mario-kart-8', 'Mario Kart 8', 'console', 'mario kart but with hover cars'],
  ['zelda-botw', 'Zelda: Breath of the Wild', 'console', 'Breath of the Wild but in a desert'],
  ['animal-crossing-nh', 'Animal Crossing: New Horizons', 'console', 'Animal Crossing on a floating sky island'],
  ['smash-bros-ultimate', 'Super Smash Bros. Ultimate', 'console', 'A Smash Bros style fighter where you knock friends off the stage'],
  ['pokemon-scarlet', 'Pokemon Scarlet', 'console', 'Pokemon Scarlet but with robots instead of monsters'],
  ['splatoon-3', 'Splatoon 3', 'console', 'Splatoon clone: two teams of four cover the map in paint'],
  ['god-of-war', 'God of War (2018)', 'console', 'God of War but with Egyptian gods'],
  ['the-last-of-us', 'The Last of Us', 'console', 'A story game like The Last of Us: sneak through a ruined city full of infected'],
  ['spider-man', "Marvel's Spider-Man", 'console', 'Spider-Man style open world where you swing between skyscrapers fighting crime'],
  ['gta-5', 'Grand Theft Auto V', 'console', 'GTA 5 but set in a small seaside town'],
  ['red-dead-redemption-2', 'Red Dead Redemption 2', 'console', 'Red Dead Redemption but with dinosaurs'],
  ['elden-ring', 'Elden Ring', 'console', 'elden ring but cute'],
  ['gran-turismo-7', 'Gran Turismo 7', 'console', 'A realistic racing sim like Gran Turismo with real cars and tuning'],
  ['fortnite-br', 'Fortnite Battle Royale', 'console', 'Fortnite but everyone is a cat'],
  ['fall-guys', 'Fall Guys', 'console', 'fall guys with zombies'],
  ['rocket-league', 'Rocket League', 'console', 'Rocket League but with tanks'],
  ['street-fighter-6', 'Street Fighter 6', 'console', 'Street Fighter with animals'],
  ['ea-fc', 'EA Sports FC', 'console', 'A football game like FIFA with career mode'],
  ['nba-2k', 'NBA 2K', 'console', 'NBA 2K style basketball'],
  ['call-of-duty-warzone', 'Call of Duty: Warzone', 'console', 'Warzone style battle royale with loadouts and a gulag'],
  ['overwatch-2', 'Overwatch 2', 'console', 'overwatch but medieval'],
  ['crash-bandicoot', 'Crash Bandicoot', 'console', 'A Crash Bandicoot style platformer running into the screen smashing crates'],
  ['ghost-of-tsushima', 'Ghost of Tsushima', 'console', 'Ghost of Tsushima but in ancient Greece'],
  ['astro-bot', 'Astro Bot', 'console', 'Astro Bot style cheerful 3D platformer with a tiny robot'],
  ['mario-party', 'Super Mario Party', 'console', 'Mario Party style board game full of minigames for four friends'],
  ['luigis-mansion-3', "Luigi's Mansion 3", 'console', "Luigi's Mansion but in a haunted school"],
  ['metroid-dread', 'Metroid Dread', 'console', 'A Metroid style side-scrolling exploration game on an alien planet'],
  ['just-dance', 'Just Dance', 'console', 'Just Dance with pop songs'],
  ['it-takes-two', 'It Takes Two', 'console', 'It Takes Two style co-op adventure for two players'],
  ['monster-hunter-world', 'Monster Hunter: World', 'console', 'Monster Hunter but with robots'],
  ['final-fantasy-7-remake', 'Final Fantasy VII Remake', 'console', 'A Final Fantasy style JRPG with a party of heroes'],
  ['persona-5', 'Persona 5', 'console', 'Persona 5 but at a space academy'],
  ['minecraft-dungeons', 'Minecraft Dungeons', 'console', 'Minecraft Dungeons style dungeon crawler for four players'],
  /* PC (33) */
  ['minecraft', 'Minecraft', 'pc', 'minecraft but underwater'],
  ['league-of-legends', 'League of Legends', 'pc', 'League of Legends but with pirates'],
  ['counter-strike-2', 'Counter-Strike 2', 'pc', 'counter strike with paintball guns'],
  ['dota-2', 'Dota 2', 'pc', 'A Dota style 5v5 battle arena with three lanes'],
  ['valorant', 'Valorant', 'pc', 'Valorant but in a fantasy world with magic'],
  ['starcraft-2', 'StarCraft II', 'pc', 'Starcraft but underwater'],
  ['civilization-6', 'Civilization VI', 'pc', 'Civilization but on Mars'],
  ['the-sims-4', 'The Sims 4', 'pc', 'The Sims but you are a family of mice'],
  ['cities-skylines', 'Cities: Skylines', 'pc', 'Cities Skylines on the moon'],
  ['stardew-valley', 'Stardew Valley', 'pc', 'stardew valley but you farm crystals in a cave'],
  ['terraria', 'Terraria', 'pc', 'A 2D sandbox like Terraria: dig, build and fight bosses'],
  ['hades', 'Hades', 'pc', 'Hades but with Norse gods'],
  ['slay-the-spire', 'Slay the Spire', 'pc', 'slay the spire but with updated grpahics'],
  ['hollow-knight', 'Hollow Knight', 'pc', 'Hollow Knight with frogs'],
  ['celeste', 'Celeste', 'pc', 'Celeste style hard platformer on a volcano'],
  ['factorio', 'Factorio', 'pc', 'Factorio but you build a chocolate factory'],
  ['rimworld', 'RimWorld', 'pc', 'RimWorld on a pirate ship'],
  ['baldurs-gate-3', "Baldur's Gate 3", 'pc', "Baldur's Gate 3 but in a cyberpunk city"],
  ['diablo-4', 'Diablo IV', 'pc', 'A Diablo style loot game: kill demons, get better gear'],
  ['world-of-warcraft', 'World of Warcraft', 'pc', 'World of Warcraft but small, for a few hundred players'],
  ['among-us', 'Among Us', 'pc', 'among us on a pirate ship'],
  ['phasmophobia', 'Phasmophobia', 'pc', 'Phasmophobia in an old hospital'],
  ['lethal-company', 'Lethal Company', 'pc', 'Lethal Company style co-op scavenging on scary moons'],
  ['valheim', 'Valheim', 'pc', 'Valheim but with samurai'],
  ['rust', 'Rust', 'pc', 'A Rust style survival game: build a base and raid other players'],
  ['apex-legends', 'Apex Legends', 'pc', 'Apex Legends with dinosaurs'],
  ['portal-2', 'Portal 2', 'pc', 'portal but with gravity guns'],
  ['doom-eternal', 'Doom', 'pc', 'Doom clone with updated graphics'],
  ['age-of-empires-2', 'Age of Empires II', 'pc', 'Age of Empires style strategy with castles and villagers'],
  ['vampire-survivors', 'Vampire Survivors', 'pc', 'vampire survivors in space'],
  ['balatro', 'Balatro', 'pc', 'Balatro but with dominoes'],
  ['football-manager', 'Football Manager', 'pc', 'Football Manager for ice hockey'],
  ['undertale', 'Undertale', 'pc', 'Undertale style RPG where you can spare every monster'],
  /* Mobile (33) */
  ['candy-crush-saga', 'Candy Crush Saga', 'mobile', 'candy crush with fruit'],
  ['clash-of-clans', 'Clash of Clans', 'mobile', 'Clash of Clans but with aliens'],
  ['clash-royale', 'Clash Royale', 'mobile', 'Clash Royale with robots'],
  ['subway-surfers', 'Subway Surfers', 'mobile', 'Subway Surfers style endless runner on train tracks'],
  ['angry-birds', 'Angry Birds', 'mobile', 'Angry Birds but you fling cats'],
  ['pokemon-go', 'Pokemon GO', 'mobile', 'Pokemon Go but with ghosts'],
  ['monument-valley', 'Monument Valley', 'mobile', 'A calm puzzle game like Monument Valley with impossible buildings'],
  ['plants-vs-zombies', 'Plants vs. Zombies', 'mobile', 'Plants vs Zombies with robots attacking a garden'],
  ['fruit-ninja', 'Fruit Ninja', 'mobile', 'Fruit Ninja with vegetables'],
  ['genshin-impact', 'Genshin Impact', 'mobile', 'genshin impact but in a jungle'],
  ['pubg-mobile', 'PUBG Mobile', 'mobile', 'PUBG Mobile style battle royale with 100 players'],
  ['free-fire', 'Garena Free Fire', 'mobile', 'Free Fire style quick 10 minute battle royale on phones'],
  ['brawl-stars', 'Brawl Stars', 'mobile', 'brawl stars with pirates'],
  ['hay-day', 'Hay Day', 'mobile', 'Hay Day style farm where you grow crops and sell to neighbours'],
  ['gardenscapes', 'Gardenscapes', 'mobile', 'Gardenscapes style: match three to fix up a mansion garden'],
  ['royal-match', 'Royal Match', 'mobile', 'Royal Match with a knight'],
  ['coin-master', 'Coin Master', 'mobile', 'Coin Master style: spin a slot machine, raid friends, build villages'],
  ['monopoly-go', 'Monopoly GO', 'mobile', 'Monopoly Go but with dragons'],
  ['2048', '2048', 'mobile', 'A 2048 style number sliding puzzle'],
  ['flappy-bird', 'Flappy Bird', 'mobile', 'flappy bird with a bee'],
  ['crossy-road', 'Crossy Road', 'mobile', 'Crossy Road but with penguins'],
  ['wordle', 'Wordle', 'mobile', 'Wordle in French'],
  ['asphalt-9', 'Asphalt 9', 'mobile', 'Asphalt style arcade racing with nitro and stunts'],
  ['marvel-snap', 'Marvel Snap', 'mobile', 'Marvel Snap with fairy tale characters'],
  ['hearthstone', 'Hearthstone', 'mobile', 'Hearthstone but with dinosaurs'],
  ['mobile-legends', 'Mobile Legends: Bang Bang', 'mobile', 'Mobile Legends style 5v5 MOBA for phones'],
  ['geometry-dash', 'Geometry Dash', 'mobile', 'geometry dash but in 3D'],
  ['township', 'Township', 'mobile', 'Township style: build a town and farm, then trade goods by train'],
  ['raid-shadow-legends', 'RAID: Shadow Legends', 'mobile', 'Raid Shadow Legends style hero collector with turn-based battles'],
  ['archero', 'Archero', 'mobile', 'Archero style roguelike where you shoot arrows while dodging'],
  ['hill-climb-racing', 'Hill Climb Racing', 'mobile', 'Hill Climb Racing with a skateboard'],
  ['stumble-guys', 'Stumble Guys', 'mobile', 'You run through obstacle courses against 32 other players and the last one standing wins'],
  ['my-talking-tom', 'My Talking Tom', 'mobile', 'You look after a pet cat that talks back, feed it and dress it up']
];

const parseSheet = (s) => Object.fromEntries(String(s || '').split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
  const [k, v] = p.split('=').map((x) => x.trim());
  return [k, (v || '').split('+').map((x) => x.trim()).filter(Boolean)];
}));

/** The prompt for up to five games: answer each the way the real game is. */
export function keyPrompt(batch, qdata, lists, looks) {
  const players = qdata.questions.find((q) => q.id === 'players');
  return [
    'You know these video games well. For each one, give the true answers for the real game (not a typical game of its kind) to the design questions below.',
    'Use only the ids listed. For a question marked (several), give a list of ids; otherwise one id. Answer every question that applies; leave out only what truly does not. A pause menu does not count as "pause" for timeControl.',
    'Also give: "kind" (the closest kind of game id), "players" (how many play a normal match), "setting" (where it is set, one id), "themes" (what it is about, one or two ids) and "styles" (one to three art style ids that fit its look).',
    'Reply with one JSON object only, keyed by the game id: {"<game id>": {"kind": "...", "players": "...", "setting": "...", "themes": ["..."], "styles": ["..."], "<question id>": "<id>" or ["ids"], ...}, ...}. No prose.',
    '',
    'Games:',
    ...batch.map(([id, name, platform]) => `${id} = ${name} (${platform})`),
    '',
    'Questions:',
    ...askable(qdata).map((q) => `${q.id}${q.multi ? ' (several)' : ''}: ${q.prompt} ${q.answers.map((a) => `${a.id} = ${a.label}`).join('; ')}`),
    `players: ${players.answers.map((a) => `${a.id} = ${a.label}`).join('; ')}`,
    '',
    'Kinds of game:',
    ...FAMILIES.flatMap((f) => f.kinds.map((id) => KINDS.find((k) => k.id === id)).filter(Boolean).map((k) => `${k.id} = ${k.name} (like ${k.examples.slice(0, 3).join(', ')})`)),
    '',
    'Settings:',
    ...Object.values(lists.settings).map((s) => `${s.id} = ${s.label}`),
    '',
    'Themes:',
    ...Object.values(lists.themes).map((t) => `${t.id} = ${t.label}`),
    '',
    'Art styles:',
    ...Object.values(looks.styles).map((s) => `${s.id} = ${s.label}`)
  ].join('\n');
}

/** Keep only real ids; the hand-written sheet wins; a sheet game's kind comes from route/kinds.js. */
export function cleanKey(id, raw, qdata, lists, looks, sheets) {
  const multi = new Set(qdata.questions.filter((q) => q.multi).map((q) => q.id));
  const valid = new Map(qdata.questions.map((q) => [q.id, new Set(q.answers.map((a) => a.id))]));
  const key = {};
  const r = raw && typeof raw === 'object' ? raw : {};
  if (KINDS.some((k) => k.id === r.kind)) key.kind = r.kind;
  for (const [k, v] of Object.entries(r)) {
    if (!valid.has(k) || k === 'platform' || k === 'controls' || k === 'orientation' || k === 'playSpace') continue;
    const ids = (Array.isArray(v) ? v : [v]).filter((x) => valid.get(k).has(x));
    if (ids.length) key[k] = multi.has(k) ? ids : ids[0];
  }
  if (lists.settings[r.setting]) key.setting = r.setting;
  const themes = (Array.isArray(r.themes) ? r.themes : [r.themes]).filter((t) => lists.themes[t]).slice(0, 2);
  if (themes.length) key.themes = themes;
  const styles = (Array.isArray(r.styles) ? r.styles : [r.styles]).filter((s) => looks.styles[s]).slice(0, 3);
  if (styles.length) key.styles = styles;
  let fromSheet = 0;
  for (const [k, ids] of Object.entries(parseSheet(sheets[id]))) {
    if (!valid.has(k) || !ids.length) continue;
    key[k] = k === 'players' ? ids[0] : multi.has(k) ? ids : ids[0];
    fromSheet += 1;
  }
  const kd = kindOfGame(id);
  if (kd) key.kind = kd.id;
  if (key.kind) key.pack = KINDS.find((k) => k.id === key.kind).pack;
  return { key, fromSheet };
}

export function loadLists() {
  const lists = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'library', 'world-lists.json'), 'utf8'));
  const looks = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'library', 'looks.json'), 'utf8'));
  const sheets = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'architecture', 'question-answers.json'), 'utf8'));
  return { lists, looks, sheets };
}

async function main() {
  const qdata = loadQuestions();
  const { lists, looks, sheets } = loadLists();
  const batches = [];
  for (let i = 0; i < TOP100.length; i += 5) batches.push(TOP100.slice(i, i + 5));
  const promptTokens = Math.round(keyPrompt(batches[0], qdata, lists, looks).length / 3.6);
  const est = batches.length * (promptTokens * 5 + 2600 * 25) / 1e6;
  console.log(`${TOP100.length} games in ${batches.length} calls to ${KEY_MODEL}, about ${promptTokens} tokens in and 2600 out a call: about $${est.toFixed(2)}`);
  if (process.argv.includes('--estimate')) return;
  const out = [];
  let i = 0;
  const work = async () => {
    while (i < batches.length) {
      const batch = batches[i++];
      let reply = {};
      for (let tries = 0; tries < 2 && !Object.keys(reply).length; tries += 1) {
        try { reply = parseJsonReply(await callGenMedia({ model: KEY_MODEL, prompt: keyPrompt(batch, qdata, lists, looks), maxTokens: 9000, temperature: 0.1, timeoutMs: 240000, application: 'ForgeMVP review benchmark keys' })) || {}; } catch (e) { console.log(`batch ${batch[0][0]}: ${e.message}`); }
      }
      for (const [id, name, platform, description] of batch) {
        const { key, fromSheet } = cleanKey(id, reply[id], qdata, lists, looks, sheets);
        out.push({ id, name, platform, description, named: !/^You /.test(description), key, fromSheet });
        console.log(`${id}: ${Object.keys(key).length} answers (${fromSheet} from a sheet), kind ${key.kind || '-'}`);
      }
    }
  };
  await Promise.all([work(), work(), work(), work()]);
  const order = new Map(TOP100.map(([id], n) => [id, n]));
  out.sort((a, b) => order.get(a.id) - order.get(b.id));
  fs.writeFileSync(OUT_FILE, `${JSON.stringify({ note: 'The review-screen benchmark (tools/review-bench.mjs): 100 well-known games, about a third each console, PC and mobile, with the words a creator might type. Keys drafted by a strong model (tools/review-bench-keys.mjs); a hand-written sheet (question-answers.json) wins where there is one.', keyModel: KEY_MODEL, games: out }, null, 1)}\n`);
  console.log(`wrote ${path.relative(root, OUT_FILE)} (${out.length} games)`);
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/review-bench-keys.mjs')) await main();
