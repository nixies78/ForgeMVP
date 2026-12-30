/**
 * crowd.js - who the players will see the most, when it is not enemies (2026-12-29, the owner: "from the description, we need to figure out who they will
 * see the most, and then we can generate images for that ... it's the uniforms really we'd be looking at"). Other students, customers, passengers:
 * a group, and how they all dress. This works out who it is from the words, the place and the kind of game; the AI puts it better when it thinks of
 * the outfits (server/crowd-kinds.mjs), and the creator can always change it.
 *
 * Kept on state.design.walk: crowdWho, crowdBy ('you' | 'guess'), crowdPick { title, text: what they all wear, varies }, crowdOwn (their own words for
 * the dress), crowdIdeas, crowdSketch { words, pics, info, keep }, crowdSkip.
 *
 * Pure: no DOM, no network.
 */

import { splitCast } from '../cast-list.js';

/** What the player does with them, from the creator's own words. The first that fits. */
const DOES = [
  [/\b(interrogat\w*|suspects?|question(?:s|ing)? (?:the |people|witnesses|everyone)|murder mystery|whodunn?it|detective)\b/i, 'suspects and witnesses'],
  [/\b(patients?|nurs(?:e|es|ing)|clinic|hospital|heal(?:s|ing)? (?:people|villagers|the sick))\b/i, 'patients'],
  [/\b(?:rescu(?:e|es|ing)|sav(?:e|es|ing)) (?:the |all |as many )?(?:\w+ )?(people|survivors|villagers|passengers|hostages|crew|workers|miners)\b/i, null],
  [/\b(passengers?|commuters?|(?:taxi|bus|train|tram|ferry|airline) driver|drive an? (?:\w+ )?(?:taxi|bus|train|tram))\b/i, 'passengers'],
  [/\b(guests|(?:run|manage|own)(?:s|ning)? an? (?:\w+ )?(?:hotel|inn|resort|campsite))\b/i, 'guests'],
  [/\b(customers?|waiter|waitress|barista|bartender|serv(?:e|es|ing) (?!as\b)|(?:run|manage|own)(?:s|ning)? an? (?:\w+ ){0,2}(?:caf[eé]|bar|restaurant|diner|bakery|shop|store|salon|market stall)|shop ?keeper)\b/i, 'customers'],
  [/\b(?:race|racing) (?:\w+ )?(?:against|other|rival)\b/i, 'rival drivers']
];
/** Who is there because of the place. */
const PLACES = [
  [/\b(school|academy|college|university|campus|classmates?|students?)\b/i, 'other students'],
  [/\b(prison|jail)\b/i, 'other prisoners'],
  [/\b(space ?ship|space station|starship|submarine|pirate ship)\b/i, 'the crew'],
  [/\b(train|airport|cruise ship|ferry|station)\b/i, 'passengers'],
  [/\b(circus|carnival|fairground)\b/i, 'performers'],
  [/\b(office|factory|mine|building site)\b/i, 'your co-workers'],
  [/\b(royal court|palace|castle)\b/i, 'people of the castle'],
  [/\b(village|farm|valley|island)\b/i, 'villagers'],
  [/\b(town|city|neighbou?rhood|street|harbou?r)\b/i, 'people of the town']
];
const KIND = {
  'kart-racing': 'rival drivers', racing: 'rival drivers', 'open-world-racing': 'rival drivers', sports: 'the other team', 'arcade-sports': 'the other team', 'sports-manager': 'your players',
  management: 'customers', 'ugc-tycoon': 'customers', 'cooking-rush': 'customers', 'job-sim': 'customers', 'life-sim': 'villagers', 'household-sim': 'family and neighbours', 'raising-sim': 'villagers', detective: 'suspects and witnesses',
  'visual-novel': 'the people you meet', 'story-adventure': 'the people you meet', 'story-rpg': 'the people you meet', 'roleplay-town': 'people of the town', 'shared-world': 'the people you meet',
  'elimination-show': 'other contestants', party: 'other contestants', 'party-trivia': 'other contestants', 'social-deduction': 'other contestants'
};
/** Races and matches are about who you are up against, wherever they are. */
const AGAINST = new Set(['kart-racing', 'racing', 'open-world-racing', 'sports', 'arcade-sports', 'sports-manager', 'elimination-show', 'party', 'party-trivia', 'social-deduction']);
/** "An old lighthouse keeper" is one person; "tired robots" are a group. */
const ONE = /^(?:an?|one|the) [^,]*$/i;
const MANY = /\b(people|men|women|folk|crew|team|staff|family|crowd|police|\w{2,}s)$/i;
/** "Madame Verdigris" and "Mama Bisi" end in an s or an i, but each is one person with a name. */
const NAMED = /^(?:mrs?|ms|miss|mister|madame?|sir|lady|lord|doctor|dr|professor|captain|officer|inspector|mama|papa|aunt|uncle|granny|grandad|saint)\b/i;
export const groupIn = (cast) => { const t = String(cast || '').trim().replace(/[.!]+$/, ''); const head = t.split(/,| (?:who|that|with|in|from|and|at|on) /i)[0].trim(); if (NAMED.test(head) || /^[A-Z]\S* [A-Z]/.test(head)) return ''; return head && head.length <= 40 && !ONE.test(head) && MANY.test(head) ? head.charAt(0).toLowerCase() + head.slice(1) : ''; };

/** Others they wrote about, more than one somebody: a pigeon whose wife waits at home does not make a town full of people. */
const crowdly = (cast) => { const list = splitCast(cast); return list.length > 1 || Boolean(list.length && !/^(?:an?|one|the|my|our|his|her|their|your)\b/i.test(list[0].text) && !NAMED.test(list[0].text)); };

/** Who it is, as far as the words and the kind of game tell: 'other students', or ''. `facts`: { kind, place, love, eyes, party }. */
export function crowdGuess(design, { kind = null, love = false, eyes = false, party = false, nobody = false } = {}) {
  const d = design || {};
  const own = [d.desc, d.playsLike || (d.route || {}).playsLike].filter(Boolean).join('. ');
  const place = [d.worldText, own].filter(Boolean).join('. ');
  if (kind && AGAINST.has(kind) && !nobody) return KIND[kind];
  const school = love && PLACES[0][0].test(place) ? PLACES[0][1] : '';
  if (school) return school;
  const cast = groupIn(d.castText);
  if (cast) return cast;
  for (const [re, who] of DOES) { const m = own.match(re); if (m) return who || (/^people$/i.test(m[1]) ? 'the people you rescue' : m[1].toLowerCase()); }
  /* No character of their own: there are people only when the words have them. */
  if (nobody && !love) return '';
  if (!(kind && KIND[kind]) && !love && !eyes && !crowdly(d.castText)) return '';
  for (const [re, who] of PLACES) if (re.test(place)) return who;
  return KIND[kind] || (party ? 'the other players' : love || crowdly(d.castText) ? 'the people you meet' : '');
}
