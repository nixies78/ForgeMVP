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

import { aboutChildren, grownUp, isRomance } from './grown-ups.js';
import { readLookWords, refsInText, newRef, tidyRefs, MAX_REFS } from './look-direction.js';
import { setWorldSetting, themeSuits, worldOf, MAX_THEMES } from './world-lists.js';

/** The most characters the first box takes. */
export const MAX_WHERE = 600;
export const MAX_CAST = 300;
/** "Who do you play as?" goes straight into the character's own box, so it is as long as that one. */
export const MAX_PLAY = 400;

const plain = (t) => ` ${String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;

/* ------------------------------- from the opening page ------------------------------- */

/** Parts of any game, not a place or a somebody. */
const ANYWHERE = /\b(big|small|large|open|whole|each|every|different|new|bad|good|guys?|worlds?|rooms?|levels?|arenas?|maps?|tracks?|race|dungeons?|path|floors?|stages?|places?|areas?|matches|match|rounds?|blocks?|around|through|enemies|enemy|monsters?|bosses|boss|players?|friends?|teams?|opponents?|you|youre|your|play|as|are|the|in|on|a|an|of|out|way|one|two|by|to|and|with|other|others|against|people|everyone)\b/g;

/** "A dating game set in a magical school" is a magical school, and so is "in a magical school". */
const justPlace = (t) => (YOU_ARE.test(t) ? t : t.replace(/^.*?\b(?:set|takes? place|taking place|happens|located|based)\s+(?:(?:in|on|at)|(?=(?:inside|under|aboard|between|near)\b))\s*/i, '').replace(/^(?:in|on|at)\s+(?=\S+\s+\S|space\b|hell\b)/i, '')).trim();
/**
 * The parts of "What do you do in your game?" that already say where it is or who is in it, for the first box here. `quotes` are the AI's;
 * each has to be in the creator's own text, and is taken from there, so the box holds their words and nothing else.
 */
export function carriedWords(quotes, text) {
  const own = String(text || '');
  const out = [];
  for (const q of (Array.isArray(quotes) ? quotes : [quotes]).slice(0, 5)) {
    const words = typeof q === 'string' ? q.trim().replace(/^[\s"'.,;]+|[\s"'.,;]+$/g, '') : '';
    const at = words.length >= 3 ? own.toLowerCase().indexOf(words.toLowerCase()) : -1;
    if (at < 0 || !plain(words).replace(ANYWHERE, ' ').trim()) continue;
    const mine = justPlace(own.slice(at, at + words.length));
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
  let out = String(text || '');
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

const namesPlace = (x) => PLACE_WORDS.some(([, re]) => re.test(plain(x)));
/** Who the player is, without "you are" in front: "as a tired baker" is a tired baker. */
const justWho = (t) => { const x = sortWords(t).play || String(t || ''); return cap(x.replace(/^(?:you(?:'|’)?re|you are|you play as|you play|you control|play(?:ing)? as|as|i am|i'm|with your|with my)\s+/i, '').trim()); };
/** Put them in the first two boxes, unless the creator wrote there already. `design.walk.carried` and `carriedPlay` keep what came from the opening page. */
export function carryWorld(design, words, text = '', who = '') {
  const w = design.walk || (design.walk = {});
  const got = sortWords(words);
  if (who) got.play = justWho(who).slice(0, MAX_PLAY);
  /* The AI quotes the place and may leave out who they are. */
  if (!got.play && YOU_ARE.test(String(text || ''))) got.play = sortWords(text).play;
  /* "Smash robots and collect scrap" is what you do, not where it is; the reading has that from the description. */
  got.where = got.where.split(/(?<=\.)\s+/).filter((x) => !DOING.test(x) || namesPlace(x)).join(' ');
  for (const [box, kept, text] of [['worldText', 'carried', got.where], ['playText', 'carriedPlay', got.play]]) {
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

/**
 * Put a reading on the design. The place, the subject and the look are best guesses the creator can change (design.walk.read.said says which
 * their own words state); one they picked themselves stays.
 */
export function applyWorld(design, lib, got, { age = null, newPlay = false } = {}) {
  /* "Romance girls": in the document and the drawings they are women. A game that is about children is never turned into one about adults. */
  const theirs = [design.playsLike, (design.route || {}).playsLike, design.desc, design.worldText, design.playText, design.lookText];
  if (isRomance(...theirs.slice(0, 5)) && !aboutChildren(...theirs)) got = { ...got, cast: got.cast && grownUp(got.cast), hero: got.hero && grownUp(got.hero) };
  const c = design.confirmed || {};
  const w = design.walk || (design.walk = {});
  if (!c.setting) {
    Object.assign(design, { setting: null, settingText: '', worldSetting: null });
    if (got.setting && setWorldSetting(design, lib, got.setting, { guess: true }) && design.setting === 'your-own' && got.place) design.settingText = got.place.slice(0, 80);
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
  }
  design.lookHints = hints;
  const mine = tidyRefs(design.refs).filter((r) => r.from !== 'world');
  for (const name of got.refs || []) if (mine.length < MAX_REFS && !mine.some((x) => x.name.toLowerCase() === name.toLowerCase())) mine.push(newRef({ name, from: 'world' }));
  design.refs = mine;
}
