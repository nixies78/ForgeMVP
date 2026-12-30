/**
 * cast-list.js - one sentence with several characters in it, taken apart: who each one is, whose side they are on and what sort of being they are.
 *
 * "Mama Bisi, Officer Danladi" was one enemy with one name, and one of the two is a friend. "Bramble, the ancient tortoise ... and a gang of moss
 * spirits" were drawn as one old man. The AI reads who is who (server/cast-read.mjs) and its answer is kept with the design; until it is there, or
 * when it is off, splitCast does what plain rules can.
 *
 * An entry: { name: what to call them, text: the creator's words about them, side: 'foe' | 'friend' | 'player' | 'other', body: 'person' | 'animal' |
 * 'creature' | 'machine' | 'thing', boss, many }. `side` and `body` are null when the rules cannot tell.
 *
 * Pure: no DOM, no network.
 */
export const SIDES = ['foe', 'friend', 'player', 'other'];
export const BODIES = ['person', 'animal', 'creature', 'machine', 'thing'];
/** More than one design ever has. */
export const MAX_CAST_LIST = 8;

const squash = (t) => String(t || '').replace(/\s+/g, ' ').trim();
const upper = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');
export const castKey = (text) => squash(text).toLowerCase().replace(/[.!\s]+$/, '');

/** What was read for these very words, or null. `walk` is state.design.walk, which keeps them. */
export const readFor = (walk, text) => { const r = ((walk || {}).castReads || {})[castKey(text)]; return Array.isArray(r) && r.length ? r : null; };
/** Kept for a few texts at a time: the newest win. */
export function keepRead(walk, text, list) {
  const key = castKey(text);
  if (!key) return;
  const old = Object.entries(walk.castReads || {}).filter(([k]) => k !== key).slice(-5);
  walk.castReads = Object.fromEntries([...old, [key, list]]);
}

const WHO = /^(?:an?|the|my|our|his|her|their|its|your|some|one|two|three|four|five|six|seven|eight|nine|ten|twelve|twins?|several|other|more)\b/i;
const HANGS = /^(?:who|whose|whom|which|that|with|without|in|on|at|from|of|by|for|to|as|but|so|when|while|where|because|like|always|never|only|each|all|both|also|then|very|sharp|quick|slow|he|she|it|they|you|we|i|is|are|was|were|has|have|had|can|will)\b/i;
const NAME = /^[A-Z][\p{L}'’.-]*(?:\s+(?:of|the|de|van|von)\s+[A-Z][\p{L}'’-]*|\s+[A-Z][\p{L}'’-]*)*/u;
const headOf = (t) => t.split(/,| (?:who|whose|that|which|with|in|on|at|from|by|behind|made|drawn|leaking|riding|called|named) /i)[0].trim();
const isPlural = (t) => /[a-z]{2,}[^s\W]s$/i.test(headOf(t)) || /\b(people|men|women|folk|children|mice|wolves|police|crew)$/i.test(headOf(t));
/** Does a piece of a list start somebody new? `first` is how the list began: "paper dragons, crumpled detectives" is a list of kinds. */
function starts(piece, before) {
  if (!piece || HANGS.test(piece)) return false;
  /* "Nell, my gran": the same one, said twice. */
  if (/^[A-Z][\p{L}-]*['’]s /u.test(piece)) return false;
  if (/^(?:my|our|his|her|their|the|an?)\b/i.test(piece) && !/^the [A-Z]/.test(piece) && !isPlural(piece) && NAME.test(before) && !WHO.test(before) && !/ and /.test(before) && before.split(' ').length <= 3) return false;
  if (WHO.test(piece)) return true;
  if (NAME.test(piece)) return true;
  /* "creatures like shy fog and little whirlwinds": examples, not more of them. */
  return isPlural(piece) && !/ (?:like|as|such as|by) /i.test(before) && (isPlural(before) || WHO.test(before));
}
const LINK = /(\s*[,;]\s*(?:and\s+|plus\s+|or\s+)?|\s+and\s+|\s+plus\s+)/i;
function listIn(sentence) {
  const bits = sentence.split(LINK);
  const out = [bits[0]];
  for (let i = 1; i < bits.length; i += 2) {
    const piece = (bits[i + 1] || '').trim();
    if (starts(piece, out.at(-1).trim())) out.push(piece); else out[out.length - 1] += bits[i] + (bits[i + 1] || '');
  }
  return out.map(squash).filter(Boolean);
}
const FRIEND = /\b(?:friends?|friendly|companions?|on (?:my|your|our) side|not an? enem\w+|helps? (?:you|me|us)|pets?|wife|husband|mother|father|mum|mom|dad|gran\w*|brother|sister|son|daughter|travels with (?:you|me))\b/i;
const NOT_FRIEND = /\b(?:not (?:my|your|a) friends?|no friends?)\b/i;
const FOE = /\b(?:enem(?:y|ies)|villains?|monsters?|hunt\w*|chas(?:e|es|ing)|attack\w*|invaders?|bandits?|zombies?|demons?|evil|catch(?:es)? you|cuts? you off|rivals?|imposters?|impostors?)\b/i;
const BOSS = /\b(?:the boss|boss|lord of|king of|queen of|mastermind|overlord)\b/i;
const ANIMAL = /\b(?:tortoises?|turtles?|dogs?|hounds?|cats?|birds?|pigeons?|wol(?:f|ves)|bears?|foxe?s?|horses?|snails?|wasps?|bees?|spiders?|crabs?|eels?|octopus(?:es)?|puffer ?fish|fish|sharks?|rats?|mice|mouse|rabbits?|frogs?|snakes?|lions?|tigers?|ox(?:en)?|cows?|pigs?|goats?|sheep|ducks?|owls?|crows?|squirrels?|hedgehogs?|beetles?|ants?|monkeys?|elephants?)\b/i;
const CREATURE = /\b(?:spirits?|ghosts?|dragons?|monsters?|creatures?|slimes?|goblins?|trolls?|ogres?|demons?|zombies?|skeletons?|fair(?:y|ies)|sprites?|drizzles?|storms?|elementals?|sentinels?|aliens?|yeti|kraken|golems?|puppets?|dolls?|toys?)\b/i;
const MACHINE = /\b(?:robots?|drones?|machines?|androids?|tanks?|turrets?|mechs?|cars?|trucks?)\b/i;
const THING = /\b(?:fung(?:us|i)|mushrooms?|plants?|trees?|books?|cauldrons?|clouds?|flowers?|cact(?:us|i))\b/i;
export const bodyIn = (t) => { const head = headOf(t); for (const x of [head, t]) for (const [body, re] of [['animal', ANIMAL], ['machine', MACHINE], ['creature', CREATURE], ['thing', THING]]) if (re.test(x)) return body; return null; };
const nameIn = (t) => { const head = headOf(t).replace(/^(?:and|plus)\s+/i, ''); const m = !WHO.test(head) && head.match(NAME); return upper(squash(m && m[0].length > 2 && (/ /.test(m[0]) || head.length > m[0].length + 24) ? m[0] : head).split(' ').slice(0, 7).join(' ')).replace(/[.:]+$/, ''); };

/** What plain rules make of it. One character comes back as one entry with every word of theirs. */
export function splitCast(text) {
  const all = squash(text);
  if (!all) return [];
  /* "Four escaped sea creatures, each hunting differently: Baron Crab chases you, Lil the eel cuts you off": the list is after the colon. */
  const colon = all.match(/^([^:.]{4,120}):\s+(.+)$/);
  let family = '';
  let body = all;
  if (colon && listIn(colon[2].split(/(?<=[.!?])\s+/)[0]).length > 1) { family = colon[1]; body = colon[2]; }
  const out = [];
  for (const sentence of body.replace(/\n+/g, '. ').split(/(?<=[a-z\p{L}\d'")]{2}[.!?])\s+(?=[A-Z])/u)) {
    const s = squash(sentence).replace(/[.;]+$/, '').replace(/^(?:and|plus)\s+/i, '');
    if (!s) continue;
    const parts = listIn(s);
    /* "He tastes your potions", "You can fight them", "Wind scatters fog": more about the one before. "The glass hound is my friend" is about somebody. */
    const about = HANGS.test(s) || (!WHO.test(s) && parts.length === 1 && out.length > 0 && !/^[A-Z][\p{L}'’-]*(?:,| [A-Z])/u.test(s) && !isPlural(s));
    if (about && out.length) { out[out.length - 1].text += `. ${upper(s)}`; continue; }
    for (const p of parts) out.push({ text: p.replace(/^(?:and|plus)\s+/i, '') });
  }
  if (out.length < 2) return [{ name: '', text: all, side: sideIn(all), body: bodyIn(all), boss: BOSS.test(all) }];
  return out.slice(0, MAX_CAST_LIST).map((x) => ({ name: nameIn(x.text), text: upper(x.text), side: sideIn(x.text) || (family ? sideIn(family) : null), body: bodyIn(x.text) || (family ? bodyIn(family) : null), boss: BOSS.test(x.text) }));
}
const sideIn = (t) => (FRIEND.test(t) && !NOT_FRIEND.test(t) ? 'friend' : FOE.test(t) ? 'foe' : null);

/** Who is in these words: as read, else as the rules tell. */
export const castIn = (walk, text) => readFor(walk, text) || splitCast(text);
/** One of them in a line: "Puddle, a shy little drizzle". */
const said = (x) => { const t = x.text.replace(/[.\s]+$/, ''); return !x.name || t.toLowerCase().includes(x.name.toLowerCase()) ? t : `${x.name}, ${t.charAt(0).toLowerCase()}${t.slice(1)}`; };
/**
 * Only some of the ones in a text, written as the page shows them. All of them: exactly as the creator wrote it. What was read about them is
 * kept for the new words too, so it is not asked again.
 */
export function onlyThese(walk, text, keep) {
  const all = castIn(walk, text);
  const some = all.filter(keep);
  if (some.length === all.length) return squash(text);
  const t = some.map(said).join('. ');
  if (t && readFor(walk, text)) keepRead(walk, t, some);
  return t;
}

/** What the drawing is told about a body that is not a person's. */
export const BODY_SAYS = {
  animal: 'a real animal of that kind, on its own legs, wings or fins: never a person, never a person with an animal\'s head',
  creature: 'that creature or spirit itself, in its own shape: never a person dressed as one, or one who only looks after them',
  machine: 'that machine itself: never a person',
  thing: 'that very thing, in its own natural shape: never a person, and with no arms, legs or face unless the words give it them'
};
export const cleanBody = (v) => (BODIES.includes(v) ? v : null);
