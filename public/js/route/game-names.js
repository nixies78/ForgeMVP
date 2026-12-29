/**
 * game-names.js - the games people name, however they spell them (2026-12-29: "mario cart" was read as no game at all, so a handful of
 * questions came back for a game everybody knows).
 *
 * People type fast: "mario cart", "zeldar", "mine craft", "fortnight", "gta", "botw", "pokemon" for Pokémon. A near miss is the game.
 * An ordinary word is not: "a race cart game" is not Mario Kart, "catch cod" is not Call of Duty, "for a fortnight" is not Fortnite.
 *
 *   gamesTyped(boxes)   every game in the list below that the two boxes name: [{ name, kind, box, from, to, right }]
 *   fixNames(boxes)     the same boxes with those names spelled out, for whatever reads them (the AI, the word lists). What the
 *                       creator typed is never changed in their design.
 *   isNamed(name, boxes) is a game the AI gave really in the words? For the many games that are not in the list.
 *
 * All of it is decided here from what was typed, not from how sure an AI says it is: the AI on the live site is not the one Forge is
 * tested with. Pure: no DOM, no network. Used by the pages and by the server.
 */
import { boxesOf } from '../two-boxes.js';
import { KINDS } from './kinds.js';

/**
 * kind id: Title (other names it goes by); ...  `!` = only where a game's name is expected, because people also say it of other things.
 * The ways to spell a title are not listed, only different names for it.
 */
const LIST = `
solo-shooter: Doom (doom eternal); Wolfenstein; Half-Life; Halo; BioShock; Ultrakill
coop-shooter: Left 4 Dead (l4d, l4d2, left for dead); Helldivers 2 (helldivers); Deep Rock Galactic; Warframe; Killing Floor; Back 4 Blood (back for blood)
team-shooter: Counter-Strike 2 (counter-strike, counter strike global offensive, csgo, cs go, cs2, cs 2); Valorant; Rainbow Six Siege (rainbow six, r6)
hero-shooter: Overwatch; Call of Duty (!cod, black ops, modern warfare, warzone); Team Fortress 2 (!team fortress, tf2); Marvel Rivals; Splatoon; Brawl Stars
arena-ffa: Quake; Unreal Tournament
war-shooter: Battlefield; Star Wars Battlefront
battle-royale: Fortnite (!fortnight); PUBG (player unknowns battlegrounds, playerunknown); Apex Legends (!apex); !Free Fire
extraction-shooter: Escape from Tarkov (tarkov); ARC Raiders
looter-shooter: Borderlands; Destiny 2 (!destiny)
vehicle-combat: War Thunder; World of Tanks; Twisted Metal
arcade-shooter: !Space Invaders; Galaga; Cuphead
heist: Payday 2 (payday)
action-adventure: !God of War (!gow); Uncharted; Spider-Man; The Last of Us (last of us, tlou); Tomb Raider; Assassin's Creed; Ghost of Tsushima
open-world-action: Grand Theft Auto (gta); Red Dead Redemption (red dead, rdr2); Dying Light
soulslike: Elden Ring; Dark Souls; Bloodborne; Sekiro; Lies of P
character-action: Devil May Cry (dmc); Bayonetta
monster-hunting: !Monster Hunter
action-roguelike: Hades; The Binding of Isaac (binding of isaac); !Dead Cells; Risk of Rain
survivors-like: Vampire Survivors
beat-em-up: Streets of Rage; !Castle Crashers
stealth: Hitman; Dishonored; Metal Gear Solid (metal gear); Splinter Cell
fighting: !Street Fighter; Tekken; Mortal Kombat; Dragon Ball FighterZ
platform-fighter: Super Smash Bros. (smash bros, smash brothers, super smash brothers, ssbu, !smash); Brawlhalla
open-world-rpg: The Witcher 3 (the witcher, witcher); Skyrim; Oblivion; Cyberpunk 2077 (!cyberpunk); Genshin Impact (genshin)
zelda-like: Zelda: Breath of the Wild (breath of the wild, botw); Zelda: Tears of the Kingdom (tears of the kingdom, totk); Zelda (the legend of zelda, legend of zelda)
party-crpg: Baldur's Gate 3 (baldurs gate, bg3); Divinity: Original Sin
jrpg: Final Fantasy; Persona 5; Dragon Quest
monster-collector: Pokémon; Digimon; Palworld
tactics-rpg: Fire Emblem; XCOM
arpg-loot: Diablo; Path of Exile (!poe)
mmorpg: World of Warcraft (!wow); RuneScape (old school runescape, osrs)
dungeon-crawler: Darkest Dungeon
platformer: Super Mario Bros. (super mario brothers, mario bros, mario brothers, super mario, mario); Celeste; Donkey Kong; Sonic the Hedgehog (!sonic); Kirby; Rayman
platformer-3d: Super Mario Odyssey (mario odyssey); Astro Bot; Crash Bandicoot; !It Takes Two; Spyro
metroidvania: Hollow Knight (silksong); Metroid; Castlevania
obby: Tower of Hell; !Only Up; Geometry Dash; !Getting Over It
endless-runner: Subway Surfers; !Temple Run; Jetpack Joyride
match3: Candy Crush; Royal Match; Homescapes; Gardenscapes; Bejeweled
falling-block: Tetris; Puyo Puyo
word-game: Wordle; Scrabble
physics-puzzle: Angry Birds; !Cut the Rope
puzzle-adventure: Portal 2
story-adventure: Detroit: Become Human; !Life is Strange; !Until Dawn; Firewatch
story-rpg: Disco Elysium; Undertale
detective: Ace Attorney; Return of the Obra Dinn; L.A. Noire
horror-stealth: Resident Evil; Silent Hill; Alan Wake; Outlast; Alien: Isolation (alien isolation)
coop-horror: Phasmophobia (phasmo); Lethal Company
asym-horror: Dead by Daylight (dbd); Friday the 13th
horror-escape: Five Nights at Freddy's (five nights at freddies, fnaf); Poppy Playtime
survival-craft: Rust; Valheim; Don't Starve; Terraria; Subnautica; ARK: Survival Evolved; Project Zomboid
build-sandbox: Minecraft; Roblox
physics-sandbox: Garry's Mod (gmod); BeamNG
automation: Factorio; Satisfactory
life-sim: Stardew Valley (stardew); Animal Crossing (acnh); Harvest Moon
household-sim: The Sims (sims)
job-sim: PowerWash Simulator (power wash simulator); House Flipper
vehicle-sim: Euro Truck Simulator (euro truck); !Farming Simulator; Microsoft Flight Simulator (!flight simulator)
space-sim: No Man's Sky; EVE Online; Elite Dangerous; Star Citizen
pet-sim: Nintendogs; Adopt Me; Tamagotchi
management: RollerCoaster Tycoon; Planet Coaster; Two Point Hospital; Theme Hospital
grind-simulator: !Pet Simulator; !Grow a Garden; Steal a Brainrot
city-builder: Cities: Skylines (cities skylines); SimCity; Frostpunk
colony-sim: RimWorld; Dwarf Fortress; Oxygen Not Included
idle-clicker: Cookie Clicker
sports-manager: !Football Manager
rts: StarCraft; Age of Empires; Command & Conquer (command and conquer); Warcraft III (warcraft 3)
moba: Dota 2 (dota); League of Legends (!lol)
four-x: Civilization (civ, civ 6, sid meiers civilization)
grand-strategy: Crusader Kings; Hearts of Iron; Europa Universalis
tower-defence: Plants vs. Zombies (plants versus zombies, pvz); Bloons TD (bloons); Kingdom Rush
auto-battler: Teamfight Tactics (tft)
mobile-4x: Clash of Clans (!coc)
card-game: Hearthstone; Clash Royale; Marvel Snap; Magic: The Gathering (magic the gathering, mtg); Yu-Gi-Oh
deckbuilder: Slay the Spire; Balatro; Inscryption
sports: EA Sports FC (ea fc, ea sports fc); FIFA; NBA 2K; Madden NFL (madden); eFootball
arcade-sports: Rocket League
skate-extreme: Tony Hawk's Pro Skater (tony hawk)
racing: Gran Turismo; Forza Motorsport; Trackmania
open-world-racing: Forza Horizon (forza); Need for Speed (nfs); Burnout Paradise
kart-racing: Mario Kart (super mario kart, mk8); Crash Team Racing; Diddy Kong Racing
party: Mario Party (super mario party); WarioWare
elimination-show: Fall Guys; Stumble Guys
social-deduction: Among Us; Town of Salem
party-trivia: Jackbox; Kahoot; Gartic Phone
coop-chaos: Overcooked; PlateUp
prop-hunt: !Prop Hunt; Murder Mystery 2
physics-party: Gang Beasts; Human: Fall Flat; !Party Animals
shared-world: VRChat; !Rec Room
roleplay-town: Brookhaven; Bloxburg
rhythm: Beat Saber; Guitar Hero; !Just Dance; Dance Dance Revolution; Friday Night Funkin
hyper-casual: Flappy Bird; Crossy Road; Fruit Ninja
io-arena: agar.io; slither.io
location-ar: Pokémon GO
maze-arcade: Pac-Man; Bomberman; Frogger
paddle-pinball: Breakout; Peggle
physics-sandbox: Kerbal Space Program (kerbal)
extraction-shooter: Hunt: Showdown
survival-craft: Sea of Thieves
monster-hunting: Shadow of the Colossus
puzzle-platformer: Limbo; Little Nightmares
physics-sandbox: Goat Simulator
action-roguelike: Spelunky`;

/** Words of everyday sentences about games that are, or are a letter away from, a title or a part of one. */
const EVERYDAY = `a an the of in on at to for from with and or is it its this that by be as my your me you we us our they them i he she who what when where how
 fortnight cart carts kart karts night nights knight knights ring rings soul souls dark crash candy crush fall guy guys man men space rust raft snake skate state stake quake quick apex destiny
 smash sonic wow lol cod poe super brothers bros sims sim hades limbo portal portals doom doomed civil creed halo hello hallo metal gear dead cells cell war wars world craft crafts mine mines miner fort forts
 field battle battles front rocket rockets league legend legends call duty duties street fighter fighters fighting mortal combat party parties royal royale match matches clash clans clan rush kingdom kingdoms
 valley crossing animal animals town house flipper pizza good great football soccer basketball manager farming farm simulator simulation racing race racer racers road temple run runner runners subway surfers
 tower towers defence defense hell free fire only up dance just hunt hunter hunters monster monsters escape room rooms life strange until dawn detective evil silent hill hills alien aliens isolation
 city cities builder tycoon theme park hospital hospitals planet coaster cookie clicker plants plant zombies zombie undead age empires empire dungeon dungeons quest quests dragon dragons fantasy final persona
 ghost ghosts god gods creed assassin assassins spider spiders last one two three four stick human flat goat bird birds angry fruit ninja ninjas chess checkers cards card magic gathering
 breakout break out limb limbs burnout payday pay day adopt pet pets garden grow steal star stars citizen citizens elite dangerous sky no mans euro truck trucks flight dish hero heroes guitar beat beats
 castle castles crashers light lights dying dye red blue shadow shadows colossus thieves thief sea seas little nightmare nightmares island islands survival survive survivors survivor vampire vampires evolved
 project block blocks tank tanks invaders invader thunder arc arcs raider raiders tomb impact path exile hearts heart iron command conquer original sin rain risk past future shop shops boss bosses gems gem
 friend friends enemy enemies kid kids cat cats dog dogs car cars ball balls box boxes ship ships boat boats gun guns sword swords story stories word words puzzle puzzles music song songs fish fishing cook cooking kitchen
 personal scramble scrambled scrambles scrambling fortress terrain unchanged changed satisfaction streetlight streetlights blackout blackouts boon boons bloom blooms balloon balloons wireframe warfare
 witch witches inscription inscriptions resident residents rainbow rainbows halftime counter counters strike strikes crossroad crossroads ruin ruins civilisation civilisations civilization civilizations butcher slither slithering crunch
 wither withers withered watcher watchers beaming witched witching maiden maidens
 factory factories cooked overlook overlooked cyberpunk
 mystery murder killer killers build building island cute cosy cozy open big small new old hard easy time times team teams play player players game games online mobile deluxe edition legacy forever adventure adventures`;

const letters = (t) => String(t || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** The words of a text and where each is: [{ w, from, to }]. An apostrophe, a dot or an accent is no reason to be another word. */
function wordsOf(text) {
  const out = [];
  for (const m of String(text || '').matchAll(/[\p{L}\p{N}](?:[\p{L}\p{N}\p{M}'’]|\.(?=\p{L}{2,3}\b))*/gu)) {
    const w = letters(m[0]).replace(/[^a-z0-9]/g, '');
    if (w) out.push({ w, from: m.index, to: m.index + m[0].length });
  }
  return out;
}
const squash = (t) => wordsOf(t).map((x) => x.w).join('');

const ORDINARY = new Set(EVERYDAY.split(/\s+/));
/* The words the kinds of game are described with ("run a pizza shop", "score goals") are ordinary words too. */
for (const k of KINDS) for (const t of [k.line, ...Object.values(k.why && typeof k.why === 'object' ? k.why : {})]) for (const m of String(t || '').matchAll(/(?<![A-Za-z])[a-z]+/g)) ORDINARY.add(m[0]);
/** An everyday word, in one of its forms. */
export const everyday = (w) => /^\d+$/.test(w) || ORDINARY.has(w) || (w.endsWith('s') && ORDINARY.has(w.slice(0, -1))) || (w.endsWith('ing') && ORDINARY.has(w.slice(0, -3)));

/** How many letters are wrong, missing, extra or swapped with their neighbour, given up on past `most`. */
export function slips(x, y, most = 3) {
  if (Math.abs(x.length - y.length) > most) return most + 1;
  let before = [];
  let row = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= y.length; j += 1) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    if (Math.min(...next) > most) return most + 1;
    before = row;
    row = next;
  }
  return row[y.length];
}
/** The slips a name of this many letters may have and still be that name. Short ones have to be right. */
const allowed = (n) => (n < 5 ? 0 : n < 8 ? 1 : n < 12 ? 2 : 3);
/** The same letters, or near enough. The first letter is the one people get right. */
const same = (typed, name) => typed === name || (typed[0] === name[0] && slips(typed, name, allowed(name.length)) <= allowed(name.length));

export const GAMES = LIST.trim().split('\n').flatMap((l) => {
  const at = l.indexOf(':');
  return l.slice(at + 1).split(';').map((x) => {
    const m = x.trim().match(/^(.*?)(?: \((.*)\))?$/);
    return { name: m[1].replace('!', ''), kind: l.slice(0, at), also: (m[2] || '').split(', ').filter(Boolean), strict: m[1].startsWith('!') };
  });
});
const SPELLINGS = GAMES.flatMap((g) => [g.name, ...g.also].map((n, i) => {
  const strict = i ? n.startsWith('!') : g.strict;
  const parts = wordsOf(n).map((x) => x.w);
  return { g, strict, key: parts.join(''), parts: parts.length };
})).sort((x, y) => y.key.length - x.key.length);

/* Words around a name that show it is one: "like mario cart", "a minecraft clone". */
const LEADS = /(?:\b(?:like|similar to|version of|clone of|based on|inspired by|same as|remake of|style of|basically|meets|played|playing|play|love|from|mix of|cross between|copy of)\s+(?:the game\s+)?)$/i;
const TRAILS = /^\s*(?:-\s*(?:like|style|esque|type)\b|(?:clone|but|meets|style|ripoff|rip-off|copy|remake)\b)/i;
const FILLER = /^(?:(?:a|an|the|its|it's|it is|i want|i like|i love|make|maybe|kind of|sort of|something|just|like|similar to|basically|games?|probably|mostly|more|stuff|things|old|new|classic|bit|of|to)\s+)+/i;
const TAIL = /\s+(?:games?|style|clone|type|kind|thing|maybe|i guess|please|or something|probably|series|\d{1,4}|deluxe|remastered)$/i;
const SPLIT = /[,.;:/\n&+!?()"“”]|\s-\s|\b(?:and|or|with|but|meets|mixed|plus|crossed|vs|versus|except|only|on|in)\b/gi;

/** Where a name stands alone: a whole part of the text once the filler round it is gone. [{ from, to }]. */
function parts(text) {
  const out = [];
  const add = (from, to) => {
    let s = text.slice(from, to);
    let at = from + (s.length - s.trimStart().length);
    s = s.trim();
    const lead = s.match(FILLER);
    if (lead && lead[0].length < s.length) out.push({ from: at, to: at + s.length }); // the whole of it as well: "The Sims", "Only Up"
    if (lead && lead[0].length < s.length) { at += lead[0].length; s = s.slice(lead[0].length); }
    out.push({ from: at, to: at + s.length });
    for (let m; (m = s.match(TAIL)) && m.index > 0;) { s = s.slice(0, m.index); out.push({ from: at, to: at + s.length }); }
  };
  add(0, text.length);
  let from = 0;
  for (const m of text.matchAll(SPLIT)) { add(from, m.index); from = m.index + m[0].length; }
  add(from, text.length);
  return out.filter((x) => x.to > x.from);
}

/** Every listed game one text names. `listed`: the text is a list of games (box 1), so each part of it may be a title. */
function inText(text, listed) {
  const ws = wordsOf(text);
  if (!ws.length) return [];
  const alone = parts(text);
  const whole = alone.slice(0, 1);
  const stands = (from, to) => {
    const at = (x) => Math.abs(x.from - from) < 1 && Math.abs(x.to - to) < 2;
    if ((listed ? alone : ws.length <= 4 ? alone.filter((x) => x.to >= text.trim().length - 1 || whole.includes(x)) : []).some(at)) return true;
    return LEADS.test(text.slice(0, from)) || TRAILS.test(text.slice(to));
  };
  const found = [];
  for (const s of SPELLINGS) {
    for (let i = 0; i < ws.length; i += 1) {
      for (let n = 1; n <= s.parts + 1 && i + n <= ws.length; n += 1) {
        const part = ws.slice(i, i + n);
        const typed = part.map((x) => x.w).join('');
        const right = typed === s.key;
        if (!right && (s.key.length < 5 || !same(typed, s.key))) continue;
        /* A number typed after a name is the next one in the series, not a slip in it. */
        if (!right && n > 1 && /^\d+$/.test(part[n - 1].w) && !/\d$/.test(s.key)) continue;
        const from = part[0].from;
        const to = part[n - 1].to;
        /* Everyday words count only where a game's name is expected, unless they are a title word for word ("rocket league"). In the
         * middle of a sentence a name may be a letter out, or two in a long one: "terrain" is not Terraria. */
        const off = right ? 0 : slips(typed, s.key);
        const needsPlace = s.strict || (part.every((x) => everyday(x.w)) && !(right && s.parts > 1 && n === s.parts)) || off > (s.key.length < 7 ? 0 : s.key.length < 12 ? 1 : 2);
        if (needsPlace && !stands(from, to)) continue;
        found.push({ name: s.g.name, kind: s.g.kind, from, to, right: text.slice(from, to) === s.g.name, fit: typed.length - 3 * off });
      }
    }
  }
  /* The longest name with the fewest slips: "mario cart" is Mario Kart before it is Mario, and before it is Mario Party. */
  const kept = [];
  for (const x of found.sort((p, q) => q.fit - p.fit)) if (!kept.some((y) => x.from < y.to && y.from < x.to)) kept.push(x);
  /* "Zelda botw" is one game, not two. */
  const twice = (x) => kept.some((y) => y !== x && y.name.startsWith(`${x.name}:`) && !text.slice(Math.min(x.to, y.to), Math.max(x.from, y.from)).trim());
  return kept.filter((x) => !twice(x)).map(({ fit, ...x }) => x).sort((x, y) => x.from - y.from);
}

const cache = new Map();
/** Every listed game the two boxes name, in the order they are in. `boxes`: { like, text }, a route, or one plain description. */
export function gamesTyped(boxes) {
  const { like, text } = boxesOf(boxes);
  const key = `${like}\n\n${text}`;
  if (!cache.has(key)) {
    if (cache.size > 40) cache.clear();
    cache.set(key, [...inText(like, true).map((x) => ({ ...x, box: 'like' })), ...inText(text, false).map((x) => ({ ...x, box: 'text' }))]);
  }
  return cache.get(key);
}

/** The two boxes with every game in them spelled out. A name that is right already, or only longer than ours, is left as it is. */
export function fixNames(boxes) {
  const { like, text } = boxesOf(boxes);
  const out = { like, text };
  for (const g of [...gamesTyped(boxes)].reverse()) if (!g.right) out[g.box] = out[g.box].slice(0, g.from) + g.name + out[g.box].slice(g.to);
  return out;
}

/* Parts of a title nobody types: the edition, the number, the name in front of the name. */
const FRONT = /^(the legend of|tom clancys|sid meiers|disney|ea sports|the|super|new|marvels|lego)\s+/;
const BACK = /\s+(\d+|[ivx]{1,4}|deluxe|remastered|remake|edition|ultimate|definitive|saga|hd|online|mobile|classic|game)$/;

/** The ways a real title may be typed: whole, one side of its colon, without edition or number. */
function waysToSay(name) {
  const flat = (t) => wordsOf(t).map((x) => x.w).join(' ');
  const out = new Set();
  const add = (t) => { for (let s = t; s && !out.has(s);) { out.add(s); add2(s); s = s.replace(BACK, ''); } };
  const add2 = (s) => { const f = s.replace(FRONT, ''); if (f !== s && f) add(f); };
  add(flat(name));
  const sides = String(name || '').split(/:\s| - | – /);
  if (sides.length > 1) for (const s of sides) add(flat(s));
  return [...out].filter((x) => squash(x).length > 1);
}

/**
 * Is a game the AI gave in the creator's words? One of the ways to say its title is, with a slip or two; or its initials are ("botw");
 * or its longest word is and that is no everyday word ("minecrafty", "overwach"). A game the AI was only reminded of ("an adventure
 * game with a dragon", "run a pizza shop") is not one the creator named.
 */
export function isNamed(name, boxes) {
  const { like, text } = boxesOf(boxes);
  const ways = waysToSay(name);
  if (!ways.length) return false;
  for (const [t, listed] of [[like, true], [text, false]]) {
    if (!t) continue;
    const ws = wordsOf(t);
    const alone = parts(t);
    const stands = (from, to) => (listed ? alone : ws.length <= 4 ? alone.slice(0, 1) : []).some((x) => Math.abs(x.from - from) < 1 && Math.abs(x.to - to) < 2) || LEADS.test(t.slice(0, from)) || TRAILS.test(t.slice(to));
    for (const way of ways) {
      const key = way.replace(/ /g, '');
      const count = way.split(' ').length;
      for (let i = 0; i < ws.length; i += 1) for (let n = 1; n <= count + 1 && i + n <= ws.length; n += 1) {
        const part = ws.slice(i, i + n);
        if (!same(part.map((x) => x.w).join(''), key)) continue;
        /* Words in a row that are a title are that title, however everyday ("counter strike", "untitled goose game"). */
        if (count > 1 && n === count && part.map((x) => x.w).join('') === key) return true;
        if (!part.every((x) => everyday(x.w)) || stands(part[0].from, part[n - 1].to)) return true;
      }
      const initials = way.split(' ').map((w) => (/^\d/.test(w) ? '' : w[0])).join('');
      if (initials.length >= 3 && ws.some((x) => x.w.replace(/\d+$/, '') === initials && (!everyday(x.w) || stands(x.from, x.to)))) return true;
    }
    const longest = ways[0].split(' ').sort((x, y) => y.length - x.length)[0];
    if (longest.length >= 4 && !everyday(longest) && ws.some((x) => x.w.startsWith(longest) || (longest.length >= 6 && !everyday(x.w) && same(x.w, longest)))) return true;
  }
  return false;
}

/** Two titles for one game: "The Legend of Zelda: Breath of the Wild" and "Zelda: Breath of the Wild", "Mario Kart 8 Deluxe" and "Mario Kart". */
export function sameGame(x, y) {
  const a = waysToSay(x).map(squash);
  const b = waysToSay(y).map(squash);
  if (!a.length || !b.length) return false;
  const listed = (keys) => (SPELLINGS.find((s) => keys.includes(s.key)) || {}).g;
  const one = listed(a);
  if (one && one === listed(b)) return true;
  return a[0] === b[0] || a.slice(1).includes(b[0]) || b.slice(1).includes(a[0]);
}
