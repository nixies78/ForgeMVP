/**
 * world-words.js - the three boxes on "Set the scene" (2026-12-28, Edward) and what is done with the reading of them.
 *
 *   worldText   "Where is it set?"            the place, the subject; anyone else in it
 *   playText    "Who do you play as?"         the player's character ("we need to specifically ask them who they play as"). Games saved
 *                                             before it have the character in worldText, and are read as they were.
 *   lookText    "What should it look like?"   the look alone
 *
 * The AI reads them all at once (server/world-read.mjs). When it is off or does not answer, readWorldWords below makes what it can of them by
 * plain word rules. applyWorld puts a reading on the design, as answers the creator can change: never over one they picked themselves.
 *
 * Pure: no DOM, no network. Used by the pages and by the server.
 */

import { aboutChildren, grownUp, playsRomance } from './grown-ups.js';
import { readLookWords, refsInText, newRef, notPlastic, tidyRefs, MAX_REFS } from './look-direction.js';
import { lampsFit, lightAsked } from './look-words.js';
import { putLookBrief, readRefs } from './look-brief.js';
import { setWorldSetting, themeSuits, worldOf, MAX_THEMES } from './world-lists.js';

/** The most characters the first box takes. */
export const MAX_WHERE = 600;
export const MAX_CAST = 300;
/** "Who do you play as?" goes straight into the character's own box, so it is as long as that one. */
export const MAX_PLAY = 400;

const plain = (t) => ` ${String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;

/* ------------------------------- from the opening page ------------------------------- */

/** Parts of any game, not a place or a somebody. */
const ANYWHERE = /\b(big|small|large|open|whole|each|every|different|new|bad|good|guys?|worlds?|rooms?|levels?|arenas?|maps?|tracks?|race|dungeons?|path|floors?|stages?|places?|areas?|matches|match|rounds?|blocks?|around|through|enemies|enemy|monsters?|bosses|boss|players?|friends?|teams?|opponents?|you|youre|your|play|as|are|the|in|on|along|alongside|beside|near|a|an|of|out|way|one|two|by|to|and|with|other|others|against|people|everyone)\b/g;

/** "A dating game set in a magical school" is a magical school, and so is "in a magical school". */
const justPlace = (t) => (YOU_ARE.test(t) ? t : t.replace(/^.*?\b(?:set|takes? place|taking place|happens|located|based)\s+(?:(?:in|on|at)|(?=(?:inside|under|aboard|between|near)\b))\s*/i, '').replace(/^(?:in|on|at)\s+(?=\S+\s+\S|space\b|hell\b)/i, '')).trim();
/** "Little villages grow up along you" is little villages: what they do to the player is not a place. */
const aboutYou = (t) => t.replace(/(?:\s+(?:that |which |who )?(?:grow|appear|spring|gather|live|stand|build|settle|hunt|chase|follow|wait)(?:s|ing)?(?:\s+(?:up|out|all))?)?\s+(?:along|alongside|beside|around|near|behind|above|below|under|over|on|by|with|for|after)\s+you\b.*$/i, '').trim();
/**
 * Where the AI's quote stands in the creator's words, as they wrote it, or ''. A small model says "an allotment by the canal" of "your nan's
 * old allotment by the canal": all but its first little word is theirs, and theirs is the one to show, whole.
 */
function ownWords(quote, own) {
  const low = own.toLowerCase();
  let at = low.indexOf(quote.toLowerCase());
  if (at >= 0) return own.slice(at, at + quote.length);
  const rest = quote.replace(/^(?:an?|the|your|my|our|their|his|her|some)\s+/i, '');
  at = rest !== quote && rest.length > 3 ? low.search(new RegExp(`\\b${rest.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`)) : -1;
  if (at < 0) return '';
  const front = own.slice(0, at).match(/\b(?:an?|the|your|my|our|their|his|her|some)\s+(?:[\p{L}'’-]+\s+){0,3}$/iu);
  return (front ? front[0] : '') + own.slice(at, at + rest.length);
}
/**
 * The parts of "What do you do in your game?" that already say where it is or who is in it, for the first box here. `quotes` are the AI's;
 * each has to be in the creator's own text, and is taken from there, so the box holds their words and nothing else.
 */
export function carriedWords(quotes, text) {
  const own = String(text || '');
  const out = [];
  for (const q of (Array.isArray(quotes) ? quotes : [quotes]).slice(0, 5)) {
    const words = typeof q === 'string' ? q.trim().replace(/^[\s"'.,;]+|[\s"'.,;]+$/g, '') : '';
    const found = words.length >= 3 ? ownWords(words, own) : '';
    if (!found || !plain(found).replace(ANYWHERE, ' ').trim()) continue;
    const mine = aboutYou(justPlace(found));
    if (!plain(mine).replace(ANYWHERE, ' ').trim()) continue;
    if (out.some((x) => x.toLowerCase().includes(mine.toLowerCase()))) continue;
    out.push(mine);
  }
  return out.map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join('. ').slice(0, MAX_WHERE);
}

/** One or two letters out: a spelling put right is still their word. */
export function near(a, b) {
  if (a === b) return true;
  const most = Math.min(a.length, b.length) > 5 ? 2 : 1;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > most) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next.push(Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length] <= most;
}
/** Spelling the AI says is wrong, put right: { exscape: 'escape' }. Only a word one or two letters out, so nobody's words are swapped. */
export function fixSpelling(text, list) {
  /* "Someones greenhouse": the mark is all that is missing. */
  let out = String(text || '').replace(/\b(some|any|every|no)(one|body)s\b/gi, "$1$2's");
  for (const [wrong, right] of Object.entries(list && typeof list === 'object' ? list : {}).slice(0, 12)) {
    if (!/^[a-z']{3,24}$/i.test(wrong) || typeof right !== 'string' || !/^[a-z']{2,24}$/i.test(right) || wrong.toLowerCase() === right.toLowerCase() || !near(wrong.toLowerCase(), right.toLowerCase())) continue;
    out = out.replace(new RegExp(`\\b${wrong}\\b`, 'gi'), (x) => (/^[A-Z]/.test(x) ? right.charAt(0).toUpperCase() + right.slice(1) : right));
  }
  return out;
}

/** "A robot hunted by police drones": the drones are in it too. */
export function hunters(text) {
  const m = String(text || '').match(/\b(?:hunted|chased|followed|pursued|attacked|haunted) by\s+([^.,;\n]{3,60})/i);
  return m ? cap(m[1].replace(/\s+(?:and|but|who|while|because)\s.*$/i, '').trim()) : null;
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** What you do, not a place. */
const DOING = /^(smash|hide|creep|sneak|clear|jump|run|climb|collect|gather|fight|shoot|kill|defeat|destroy|solve|match|build|grow|race|drive|fly|swim|explore|escape|survive|find|search|dodge|throw|push|pull|catch|cook|craft|trade|sell|manage|protect|defend|reach|beat|win|steal|rescue|save|hunt|swing|slide|roll)\b/i;
/** Their words sorted into the boxes they belong in: { where, play }. "In a robot city our hero is a trash bot" is a place, then who you are. */
export function sortWords(words) {
  const where = [];
  const play = [];
  for (const part of String(words || '').split(/(?<=[.!?;])\s+|\n+/).map((x) => x.trim()).filter(Boolean)) {
    const m = part.match(YOU_ARE);
    /* "You play a card game" is not somebody. */
    if (m && !/^(?:an?|the)\s+(?:\S+\s+){0,2}games?\b/i.test(m[1])) {
      where.push(part.slice(0, m.index).replace(/[\s,;:]*(?:\b(?:and|where|as|so|when|while))?[\s,;:]*$/i, ''));
      /* "You're a beetle, and the toys have come alive": what follows is about the others. */
      const [me, rest] = part.slice(m.index + m[0].length - m[1].length).split(/,\s+(?:and|but|while)\s+(?=(?:the|some|something|someone|somebody|other|others|everyone|everything|there)\b)/i);
      /* "A little baker, jump and collect cherries": the rest is what you do. */
      play.push(me.split(/,\s+/).filter((x, i, all) => !all.slice(1, i + 1).some((y) => DOING.test(y))).join(', '));
      if (rest) where.push(rest);
    } else if (/^with (?:your|my)\b/i.test(part)) play.push(part);
    else where.push(part);
  }
  const join = (list) => list.map((x) => x.replace(/[\s.,;]+$/, '').trim()).filter(Boolean).map(cap).join('. ');
  return { where: join(where).slice(0, MAX_WHERE), play: join(play).slice(0, MAX_PLAY) };
}

/* What people write when they say how a game looks. */
const LOOKS = /\b(?:pixel|voxel|low[- ]?poly|cel[- ]?shad\w*|claymation|clay|plasticine|stop[- ]motion|cartoon\w*|comic[- ]?book|comics|manga|anime|hand[- ]?(?:drawn|painted)|water ?colou?rs?|painterly|oil painting|sketch\w*|line art|storybook|picture ?book|paper ?craft|origami|felt|knitted|minimal(?:ist)?|abstract|photo ?real\w*|realistic|hyper ?real\w*|gritty|grimy|muddy|grim|stylised|stylized|chunky|retro|8[- ]?bit|16[- ]?bit|ps1|noir|black (?:and|&) white|monochrome|sepia|silhouettes?|vector|flat colou?rs?|rubber ?hose|art ?style|art deco|visuals?|graphics|aesthetic|colou?rs?|colou?rful|pastels?|neon|glow\w*|(?:golden|soft|warm|cold|low|autumn|evening|dim|harsh) light|sunset|candle ?lit|moonlit|bright|brite|vibrant|gloomy|foggy|misty|synthwave|cyberpunk|steampunk|(?:looks?|looking|styled|drawn|picture it|imagine it|picture this) like)\b|\blooks? (?:really |very |so |all )?(?:cute|scary|old|soft|dark|sweet|creepy|cosy|cozy|dirty|clean|magical|real)\b|\bstyle$/i;
const NOT_LOOK = /\b(?:physics|driving model|damage|first person|third person|(?:seen )?from above|top[- ]?down|side[- ]?on|music|sound)\b/i;
const tidyLook = (x) => x.replace(/^[\s"'.,;:-]+|[\s"'.,;:-]+$/g, '').replace(/^(?:and|but|with|so|its|it's|it is|i (?:picture|imagine|see) it(?: as)?|the whole thing (?:is|looks))\s+/i, '').trim();
const joinLook = (list) => { const out = []; for (const x of list.map(tidyLook).filter((x) => x.length > 2)) if (!out.some((y) => y.toLowerCase().includes(x.toLowerCase()))) out.push(x); const t = out.join(', '); return t ? cap(t).slice(0, 300) : ''; };
/** The AI's quotes of how it looks, each really in the creator's own words and taken from there. */
export function carriedLook(quotes, text) {
  const own = String(text || '');
  return joinLook((Array.isArray(quotes) ? quotes : [quotes]).slice(0, 6).map((q) => { const words = typeof q === 'string' ? q.trim().replace(/^[\s"'.,;]+|[\s"'.,;]+$/g, '') : ''; const at = words.length > 2 ? own.toLowerCase().indexOf(words.toLowerCase()) : -1; return at < 0 || (NOT_LOOK.test(words) && !LOOKS.test(words)) ? '' : own.slice(at, at + words.length); }));
}
/** The same without the AI: the parts of the text with a word for how things look. */
export const lookPartOf = (text) => joinLook(String(text || '').split(/[.;!?\n]+|,\s*|\s+but\s+/).filter((x) => LOOKS.test(x.trim()) && !NOT_LOOK.test(x) && x.trim().split(/\s+/).length <= 14));

const namesPlace = (x) => PLACE_WORDS.some(([, re]) => re.test(plain(x)));
/** "A run-down farm" is what they look after, not who they are; "an old lighthouse keeper" is somebody. */
const placeNotWho = (t) => { const last = String(t || '').split(/,| (?:on|in|at|of|with|who|that|where|which|from|by|under|inside) /i)[0].trim().split(/\s+/).pop() || ''; return namesPlace(last); };
/** Who the player is, without "you are" in front: "as a tired baker" is a tired baker. */
const justWho = (t) => { const x = sortWords(t).play || String(t || ''); return cap(x.replace(/^(?:you(?:'|’)?re|you are|you play as|you play|you control|play(?:ing)? as|as|i am|i'm|with your|with my)\s+/i, '').trim()); };
/** Put them in the first two boxes, unless the creator wrote there already. `design.walk.carried` and `carriedPlay` keep what came from the opening page. */
export function carryWorld(design, words, text = '', who = '', look = '') {
  const w = design.walk || (design.walk = {});
  const got = sortWords(words);
  if (who) got.play = justWho(who).slice(0, MAX_PLAY);
  /* The AI quotes the place and may leave out who they are. */
  if (!got.play && YOU_ARE.test(String(text || ''))) got.play = sortWords(text).play;
  /* "Smash robots and collect scrap" is what you do, not where it is; the reading has that from the description. */
  got.where = got.where.split(/(?<=\.)\s+/).filter((x) => !DOING.test(x) || namesPlace(x)).join(' ');
  /* "Everyone picks a hero" says nobody yet, and stood in front of whoever was chosen after it. */
  if (!isSomebody(got.play) || placeNotWho(got.play) || /^\W*(?:(?:an?|the|your|their|own|one|different|unique)\s+)*(?:hero(?:es|ine)?|characters?|players?|fighters?|class(?:es)?|roles?)\W*$/i.test(got.play)) got.play = '';
  /* "You're a florist in your thirties", said of the florist. */
  got.play = got.play.replace(/\bin your (?=(?:early |mid |late |mid-)?(?:teens|twenties|thirties|forties|fifties|sixties|seventies|eighties|\d0'?s)\b)/gi, 'in their ');
  for (const [box, kept, text] of [['worldText', 'carried', got.where], ['playText', 'carriedPlay', got.play], ['lookText', 'carriedLook', look]]) {
    const now = String(design[box] || '').trim();
    if (now && now !== w[kept]) continue;
    design[box] = w[kept] = text;
  }
}

/** The same without the AI: the parts of the text that name a place or say who you are. */
export function worldPartOf(text, like = '') {
  /* The first box is about games, so only words that plainly place the creator's own one count there. */
  if (like) {
    const own = String(like).split(/[.;!?\n]+/).map((x) => (x.match(/\b(?:set|takes? place|taking place)\s+(?:in|on|at|inside|under|aboard)\s+[^,]{3,80}|\b(?:in|inside|on|under|aboard) (?:an?|space\b)[^,]{0,80}/i) || [])[0]).filter((x) => x && (/^(?:set|take)/i.test(x) || namesPlace(x)));
    const both = [worldPartOf(text), carriedWords(own, like)].filter(Boolean);
    return [...new Set(both)].join('. ').slice(0, MAX_WHERE);
  }
  const parts = String(text || '').split(/[.,;!?\n]+|\s+(?=in an? |inside |on an? )/).map((x) => x.trim());
  return carriedWords(parts.filter((x) => YOU_ARE.test(x) || namesPlace(x)), text);
}

/* ------------------------------- without the AI ------------------------------- */

/** Words that plainly name one of the tested places, most telling first (world-lists.json ids). */
const PLACE_WORDS = [
  ['hellscape', /\b(hell|underworld|inferno)\b/], ['underwater', /\b(underwater|under the sea|undersea|ocean floor|seabed|coral reef|submarine)\b/],
  ['spaceship-and-station', /\b(space ?ships?|space ?stations?|starship|moon ?base)\b/], ['alien-planet', /\b(alien (planet|world)|mars|moon|outer space|asteroids?|planets?)\b/],
  ['gothic-mansion', /\b(haunted (house|hotel|mansion)|mansion|old hotel)\b/], ['dark-gothic-fantasy', /\b(graveyard|cemetery|gothic|crypt|vampire castle)\b/],
  ['institutional-facility', /\b(hospital|lab|laboratory|asylum|prison|research (base|facility))\b/], ['school-campus', /\b(school|campus|university|college|classroom)\b/],
  ['wild-west', /\b(wild west|western|saloon|frontier)\b/], ['viking-norse', /\b(vikings?|norse)\b/], ['age-of-sail', /\b(pirates?|caribbean|galleon)\b/],
  ['east-asian-historical', /\b(feudal japan|samurai|dojo|ancient china)\b/], ['ancient-classical', /\b(ancient (rome|greece|egypt)|rome|olympus|pyramids?|pharaohs?)\b/],
  ['industrial-steampunk', /\b(steampunk|victorian|dieselpunk)\b/], ['near-future-neon-city', /\b(cyberpunk|neon city|neon)\b/], ['post-apocalypse', /\b(post apocalyptic|post apocalypse|wasteland|after the end)\b/],
  ['military-warzone', /\b(war ?zone|battlefield|trenches|military base)\b/], ['toy-and-candy-land', /\b(toy ?box|toy ?shop|candy|sweets|toy land)\b/], ['micro-animal-kingdom', /\b(ant hill|anthill|bee ?hive|bug sized?|insect (world|kingdom)|in the grass)\b/],
  ['home-and-interiors', /\b(bedroom|kitchen|living room|bathroom|attic|house|flat|apartment)\b/], ['countryside-village', /\b(farm|village|countryside|barn)\b/], ['seaside-town', /\b(seaside|harbour|harbor|pier|fishing town)\b/],
  ['tropical-island', /\b(tropical|beach|desert island|island)\b/], ['arctic-frozen', /\b(arctic|antarctica?|snow|frozen|ice|glacier)\b/], ['desert-and-badlands', /\b(desert|canyon|badlands)\b/],
  ['wilderness', /\b(forest|jungle|woods|mountains?|swamp)\b/], ['underground-kingdom', /\b(underground|caves?|caverns?)\b/], ['industrial-outdoors', /\b(docks?|oil rig|mines?|shipyard)\b/],
  ['medieval-fantasy', /\b(medieval|castle|kingdom|knights?|dragons?)\b/], ['storybook-fairytale', /\b(fairy ?tale|storybook|enchanted)\b/], ['stadium-and-arena', /\b(stadium|sports ground)\b/], ['racetrack-and-road', /\b(race ?track|highway|motorway)\b/],
  ['entertainment-venue', /\b(nightclub|theatre|theater|casino|game show|circus|theme park|fairground)\b/], ['retro-small-town', /\b(small town|suburbs?)\b/], ['modern-city', /\b(city|streets?|office|mall|downtown)\b/], ['surreal-dreamscape', /\b(dreams?|dreamscape|nightmare world)\b/]
];
const THEME_WORDS = [
  ['zombies-outbreak', /\bzombies?\b/], ['demons-and-occult', /\b(demons?|devils?|cultists?)\b/], ['ghosts-and-paranormal', /\b(ghosts?|haunted|spirits?)\b/], ['pirates', /\bpirates?\b/], ['dinosaurs', /\b(dinosaurs?|t rex)\b/], ['robots-and-ai', /\b(robots?|androids?)\b/],
  ['alien-invasion', /\baliens?\b/], ['magic-and-wizards', /\b(wizards?|witch(es)?|magic)\b/], ['knights-and-chivalry', /\bknights?\b/], ['martial-arts-ninja', /\b(ninjas?|samurai|kung fu)\b/], ['superheroes', /\bsuper ?hero(es)?\b/], ['war-military', /\b(soldiers?|war|army)\b/],
  ['farming-and-gardening', /\b(farm(er|ing)?|garden(er|ing)?)\b/], ['cooking-and-restaurants', /\b(chefs?|cooks?|cooking|restaurant)\b/], ['pets-and-animal-care', /\b(pets?|puppy|kitten)\b/], ['wildlife-and-nature', /\b(animals?|insects?|bugs?|beetles?|ants?|bees?|foxes|fox|deer|birds?)\b/],
  ['detective-mystery', /\b(detectives?|mystery)\b/], ['spies-and-espionage', /\b(spy|spies|secret agents?)\b/], ['racing', /\b(racing|racers?|race cars?)\b/], ['circus-and-carnival', /\b(circus|clowns?|carnival)\b/], ['sweets-and-fruit', /\b(candy|sweets|fruit)\b/], ['heist-and-crime', /\b(thief|thieves|heist|robbers?|gangsters?)\b/]
];
const YOU_ARE = /\b(?:you(?:'|’)?re|you are|you play as|you play|you control|play as|playing as|(?:the|our|your) (?:player|hero|heroine|main character) is|i am|i'm)\s+((?:an?|the|two|three|four|a group of|one of)\s+[^.,;\n]{2,90})/i;
/** "Nobody" in the second box is an answer too: there is no character. */
export const NOBODY = /^\W*(?:none|no ?-?one|nobody|nothing|n\/?a|no (?:character|hero|player|person)|not sure|don'?t know|idk|there is(?:n'?t| no).*)\W*$/i;

/** What plain word rules make of the boxes: far less than the AI, and only what is written. */
export function readWorldWords(lib, { where = '', play = '', look = '', desc = '' } = {}) {
  const w = worldOf(lib) || { settings: {}, themes: {} };
  const own = String(play || '').trim();
  const world = [String(where || '').trim() || (own ? '' : String(desc || '')), own].filter(Boolean).join('. ') || String(desc || '');
  const text = plain(world);
  const first = (rules, table) => (rules.find(([id, re]) => table[id] && re.test(text)) || [])[0] || null;
  const setting = first(PLACE_WORDS, w.settings);
  const theme = first(THEME_WORDS, w.themes);
  const you = own ? null : world.match(YOU_ARE);
  const words = readLookWords(String(look || '').trim() || String(desc || ''));
  const out = { setting, settings: setting ? [setting] : [], place: null, themes: theme ? [theme] : [], hero: null, cast: null, castKind: null, style: null, palette: null, light: null, fog: null, finish: null, refs: refsInText(look), pictures: [], said: {} };
  if (you) { const t = you[1].replace(/\s+(?:and|but|who is|trying)\s.*$/i, '').trim(); out.hero = t.charAt(0).toUpperCase() + t.slice(1); }
  /* The second box is the answer: only a "You are" in front is dropped. */
  if (own && !NOBODY.test(own)) out.hero = sortWords(own).play || cap(own);
  if (setting) out.said.setting = true;
  if (theme) out.said.themes = true;
  out.cast = hunters(world);
  for (const [field, from] of [['style', 'artStyle'], ['palette', 'palette'], ['light', 'light']]) if (words[from]) { out[field] = words[from].value; if (look && words[from].how === 'said') out.said[field] = true; }
  if (/\bat night\b|\bmidnight\b/.test(text) && !out.light) { out.light = 'moonlit-night'; out.said.light = true; }
  return out;
}

/* A side, a place or a force of nature: "the British", "a river", "a whole city". Somebody of one ("a British nurse", "a river god") is a person. */
const THING = /^\W*(?:an?|the|one|some|your|whole|entire|\s)*(?:(?:big|small|wide|great|old|young|ancient|little|wild|mighty|living|long|growing|tiny|huge|slow|angry|magic(?:al)?|whole|entire|lonely|quiet) )*(?:rivers?|streams?|seas?|oceans?|lakes?|winds?|storms?|hurricanes?|tornado(?:es)?|weather|rain|clouds?|sun|moon|planets?|worlds?|galax(?:y|ies)|black holes?|mountains?|volcano(?:es)?|forests?|islands?|trees?|gardens?|deserts?|glaciers?|virus(?:es)?|diseases?|fires?|time|nature|cit(?:y|ies)|towns?|villages?|countr(?:y|ies)|nations?|empires?|kingdoms?|civili[sz]ations?|governments?|compan(?:y|ies)|arm(?:y|ies)|sides?|british|english|scottish|irish|welsh|french|germans|dutch|spanish|portuguese|italians?|russians?|soviets?|americans|japanese|chinese|romans|greeks|persians|egyptians|ottomans|mongols|vikings|allies|axis|resistance|rebels|defenders|attackers)(?=\s*(?:$|[.,;]|(?:that|which|who|holding|defending|fighting|flowing|running|against|in|on|at|from|of|and|as)\b))/i;
/** How many play, which is nobody in the game: "Up to 4 friends together", "4 of us". */
const HEADCOUNT = /^\W*(?:up to |just |all |the |about |me and )*(?:my |our |some |a few |(?:\d+|two|three|four|five|six|eight|ten)(?: ?(?:-|to|or) ?(?:\d+|\w+))? )*(?:of us|players?|friends|mates|people|family)\b(?! (?:who|from|of the|with|in))/i;
/** Do these words name somebody the player could be? Not a side, a place, a force of nature or a number of players. */
export const isSomebody = (words) => { const t = String(words || '').trim(); return Boolean(t) && !NOBODY.test(t) && !HEADCOUNT.test(t) && !THING.test(t); };

/* What happens, and things: "German attacks" and "the church bell" are not somebody you meet. The word that counts is the last before what is said of it. */
const NOT_ALIVE = /\b(?:attacks?|assaults?|raids?|invasions?|bombardments?|shelling|battles?|wars?|explosions?|traps?|hazards?|obstacles?|puzzles?|clues?|secrets?|weapons?|guns?|bells?|doors?|keys?|lamps?|lights?|mirrors?|beams?|blocks?|buildings?|houses?|villages?|towns?|cit(?:y|ies)|streets?|rivers?|canals?|seas?|weather|storms?|snow|ice|rain|fog|cold|heat|dark(?:ness)?|night|vegetables?|veg|flowers?|marigolds?|parades?|part(?:y|ies)|festivals?)$/i;
/** "Each corridor is somebody's worst choice": somebody in general is nobody in the game, nor is what they feel or did. */
const NOBODY_IN_PARTICULAR = /^(?:(?:some|every|any|no)(?:body|one)|you|each (?:other|person|one)|whoever)(?:['’]s)?(?:\s|$)|^the (?:others?|rest|wrong side|other side)$|\b(?:choices?|regrets?|memor(?:y|ies)|guilt|sins?|fears?|dreams?|wish(?:es)?|debts?|rules?|power|crimes?|mistakes?|past|li(?:fe|ves))$/i;
const MADE_ALIVE = /\b(?:alive|living|talking|haunted|possessed|walking|angry|evil|friendly|cursed|sentient|with (?:a )?(?:face|eyes|legs)s?)\b/i;
/** The others in the game, without what is not somebody: "Suspects, the church bell" is suspects. '' when nobody is left. */
export function onlySomebody(words) {
  const t = String(words || '').trim();
  const parts = t.split(/(\s*[,;]\s*(?:and\s+)?|\s+and\s+)/i);
  const alive = (x) => {
    if (/^(?:some|every|any|no)(?:body|one)['’]s\s/i.test(x.trim())) return false;
    if (MADE_ALIVE.test(x)) return true;
    const head = x.replace(/\s+(?:that|which|who|whose|with|in|on|at|of|from|by|along|around|under|near|grow\w*|liv\w*|com(?:e|es|ing)|hunt\w*|wait\w*)\b.*$/i, '').replace(/[^\p{L}\p{N}]+$/u, '');
    /* "Waves of robots" are robots. */
    const many = x.match(/\b(?:waves?|swarms?|packs?|arm(?:y|ies)|hordes?|part(?:y|ies)|parades?|towns?|cit(?:y|ies)|villages?|houses?) of\s+(.+)$/i);
    return many ? alive(many[1]) : !NOT_ALIVE.test(head) && !NOBODY_IN_PARTICULAR.test(head.trim());
  };
  if (parts.filter((_, i) => i % 2 === 0).every((x) => alive(x))) return t;
  let out = '';
  for (let i = 0; i < parts.length; i += 2) if (parts[i].trim() && alive(parts[i])) out += (out ? parts[i - 1] || ', ' : '') + parts[i];
  return out.trim() ? cap(out.trim()) : '';
}

/* ------------------------------- onto the design ------------------------------- */

/** The look fields a reading settles, and what each is called on the design. */
export const READ_LOOK = { style: 'artStyle', palette: 'palette', light: 'light', fog: 'fog', finish: 'finish', castKind: 'characters' };

/** What a changed box lets go: answers picked for the old words no longer hold. `walk` is design.walk. */
export function releaseWorld(design, { where = false, play = false, look = false } = {}) {
  const c = { ...(design.confirmed || {}) };
  const w = design.walk || (design.walk = {});
  if (where) {
    for (const f of ['setting', 'theme', 'characters']) delete c[f];
    Object.assign(design, { setting: null, settingText: '', worldSetting: null, themes: '' });
  }
  if (play) delete c.characters;
  if (look) {
    for (const f of ['artStyle', 'artFamily', 'lookPick', 'palette', 'light', 'fog', 'finish']) delete c[f];
    Object.assign(w, { picks: '', pickedLook: false });
  }
  design.confirmed = c;
}

/** A text the reading may fill: empty, or still exactly what the last reading put there. */
function fillText(at, field, from, value) {
  const now = String(at[field] || '').trim();
  if (now && now !== at[from]) return;
  at[field] = value || '';
  at[from] = value || '';
}

/* The time of day where they say it is set. */
const HOURS = [[/\b(?:dusk|twilight|sundown|nightfall)\b/i, 'dusk'], [/\b(?:sunset|sunrise|golden hour)\b/i, 'golden-hour'], [/\b(?:at|by|one|late at|all|every|each|a|the|dark|moonlit) (?:night|midnight)\b(?! ?(?:club|market|shift|watch|mare))|\bmoonli(?:t|ght)\b/i, 'moonlit-night']];

/**
 * Put a reading on the design. The place, the subject and the look are best guesses the creator can change (design.walk.read.said says which
 * their own words state); one they picked themselves stays.
 */
export function applyWorld(design, lib, got, { age = null, newPlay = false } = {}) {
  /* "Romance girls": in the document and the drawings they are women. A game that is about children is never turned into one about adults. */
  const theirs = [design.playsLike, (design.route || {}).playsLike, design.desc, design.worldText, design.playText, design.lookText];
  if (playsRomance(...theirs.slice(0, 5)) && !aboutChildren(...theirs)) got = { ...got, cast: got.cast && grownUp(got.cast), hero: got.hero && grownUp(got.hero) };
  /* "A pond at dusk" is at dusk, however flat and grey the light is in the film it should look like. */
  const hour = (HOURS.find(([say]) => say.test(String(design.worldText || ''))) || [])[1];
  if (hour && !(got.said || {}).light) got = { ...got, light: hour, said: { ...(got.said || {}), light: true } };
  /* The light they wrote themselves is the light. "Lamps only" is what a reader makes of any room, so it stays only where the words are about lamps or the dark. */
  const lit = lightAsked(design);
  if (lit) got = { ...got, light: lit.id, said: { ...(got.said || {}), light: true } };
  else if (got.light === 'lamps-only' && !lampsFit(`${design.worldText || ''} . ${design.lookText || ''} . ${design.playText || ''}`)) got = { ...got, light: null, said: { ...(got.said || {}), light: false } };
  /* A painted film poster is paint you can see. "Hand-painted" is the way Fortnite's own surfaces are made, which is nothing like it. */
  if (got.style === 'hand-painted' && !/\bhand[- ]?painted\b/i.test(design.lookText || '') && (readLookWords(design.lookText || '').artStyle || {}).value === 'painterly') got = { ...got, style: 'painterly' };
  const c = design.confirmed || {};
  const w = design.walk || (design.walk = {});
  if (!c.setting) {
    Object.assign(design, { setting: null, settingText: '', worldSetting: null });
    /* Where they wrote a place, that is the place in the document and the names: a set from Forge's list (which a word about the look can tip,
     * "impossible shapes" into endless corridors) only lends its lists of things. */
    if (got.setting && setWorldSetting(design, lib, got.setting, { guess: true }) && got.place) Object.assign(design, { setting: 'your-own', settingText: got.place.slice(0, 80) });
  }
  if (!c.theme) design.themes = (got.themes || []).filter((id) => (got.said || {}).themes || themeSuits({ ageBand: age }, id)).slice(0, MAX_THEMES).join(',');
  /* Somebody new in "Who do you play as?" is the character now. The same one with more about them on the character page stays. */
  const has = new Set(plain(w.hero).trim().split(' '));
  if (newPlay && got.hero && !plain(got.hero).trim().split(' ').every((x) => has.has(x))) w.hero = '';
  fillText(w, 'hero', 'heroFrom', got.hero);
  fillText(design, 'castText', 'castFrom', got.cast);
  /* `by` tells look-direction.js that the words were read already, so its own word rules do not second-guess them. */
  const hints = { by: 'reading' };
  design.fromDesc = { ...(design.fromDesc || {}) };
  for (const [from, field] of Object.entries(READ_LOOK)) {
    delete design.fromDesc[field];
    if (!got[from]) continue;
    hints[field] = got[from];
    design.fromDesc[field] = (got.said || {})[from] ? 'said' : 'guess';
    /* "Antique tin toys", "blown glass", "painted figures": the reader's nearest style is plastic, and that is a guess, never what they said. */
    if (field === 'artStyle' && got[from] === 'toy-plastic' && notPlastic(design.lookText)) design.fromDesc[field] = 'guess';
  }
  design.lookHints = hints;
  putLookBrief(design, got.lookBrief);
  const mine = tidyRefs(design.refs).filter((r) => r.from !== 'world');
  for (const name of got.refs || []) if (mine.length < MAX_REFS && !mine.some((x) => x.name.toLowerCase() === name.toLowerCase())) mine.push(newRef({ name, from: 'world' }));
  design.refs = mine;
  readRefs(design);
}
