/**
 * foes.js - the enemies with a picture, for "Who you fight". The words for the first twelve are in monster-kinds.js; the rest are here.
 *   pic   concepts/_media/enemies/<pic>.webp: Forge's own quick AI drawings, not final art
 *   from  the lowest age rating it is offered at
 *   group how "See all" sorts them (GROUPS)
 * SUITS says which worlds and subjects each one belongs in; foesFor() picks the ones for a game, best first (2026-12-30, the owner: "only give us ones
 * that would fit").
 */
import { MONSTERS, monstersFor } from '../monster-kinds.js';
import { TONE_MOOD, worldMood } from '../look-match.js';

export const FOE_DIR = 'concepts/_media/enemies';
const PIC = { zombies: 'zombies', skeletons: 'skeletons', vampires: 'vampires', werewolves: 'werewolves', demons: 'demons', 'orcs-goblins': 'goblins', dragons: 'dragons', dinosaurs: 'dinosaurs', aliens: 'aliens', 'giant-monsters': 'giants', robots: 'robots', wolves: 'wildlife' };
const foe = (id, label, text, does, job, from = 3, people = false) => ({ id, pic: id, label, text, does, job, from, people });

/** The ready-made picture of a kind, or null: the document shows it beside the enemy that was picked. */
export const foePicSrc = (id) => { const f = FOES.find((x) => x.id === id); return f ? `${FOE_DIR}/${f.pic}.webp` : null; };

export const FOES = [
  ...MONSTERS.map((m) => ({ ...m, pic: PIC[m.id] })).filter((m) => m.pic),
  foe('knights', 'Knights', 'Armoured foot soldiers with shields and helmets that hide their faces, all in the same colours.', 'Block with a shield, then swing', 'tough', 3, true),
  foe('bandits', 'Bandits', 'Hooded thieves in patched leather and scarves, each carrying something they stole.', 'Rush you from two sides', 'fast', 3, true),
  foe('wizards', 'Wizards', 'Robed magic users with glowing hands and faces half in shadow.', 'Stay back and throw spells', 'shooter', 3, true),
  foe('ghosts', 'Ghosts', 'Pale floating spirits with trailing edges, a little see-through, and dark hollow eyes.', 'Drift through walls towards you', 'sneak', 3),
  foe('minotaurs', 'Minotaurs', 'Huge bull-headed fighters with broad shoulders, thick horns and a heavy axe.', 'Lower their heads and charge', 'tough', 7),
  foe('mutants', 'Mutants', 'Lumpy, uneven creatures with too many arms and patchy skin, from an experiment gone wrong.', 'Grab at you from every side', 'grunt', 12),
  foe('spiders', 'Giant spiders', 'Spiders the size of a dog with thick legs, a patterned back and a cluster of small shiny eyes.', 'Drop down and scuttle at you', 'fast', 7),
  foe('slimes', 'Slimes', 'Wobbling blobs of see-through jelly with a simple face and things floating inside.', 'Hop at you, then split in two', 'grunt', 3),
  foe('elementals', 'Rock golems', 'Walking piles of stone held together by a light in the chest, slow and very heavy.', 'Slam the ground around them', 'tough', 3),
  foe('fire', 'Fire spirits', 'Living flames shaped like small people, brighter at the head and hands.', 'Leave a burning trail', 'shooter', 3),
  foe('ice', 'Ice spirits', 'Sharp, pale figures made of ice, with cold mist falling from their arms.', 'Slow you down when they touch you', 'shooter', 3),
  foe('soldiers', 'Soldiers', 'Troops in matching plain kit and helmets, moving in small groups.', 'Take cover and shoot in bursts', 'shooter', 12, true),
  foe('future', 'Future soldiers', 'Armoured troopers with smooth helmets, glowing seams and strange weapons.', 'Advance together behind shields', 'shooter', 7, true),
  foe('heavies', 'Heavy gunners', 'Very large fighters in thick armour with a weapon nobody else could lift.', 'Walk forward and never stop firing', 'tough', 12, true),
  foe('thugs', 'Street thugs', 'Rough gang members in the same kind of jacket, ready for trouble.', 'Come at you two at a time', 'grunt', 12, true),
  foe('mechs', 'Mechs', 'Two-legged war machines with a cockpit, thick arms and scuffed paint.', 'Stomp in and fire rockets', 'tough', 7),
  foe('vehicles', 'Tanks and turrets', 'Armoured vehicles and fixed guns that turn slowly to follow you.', 'Aim for a moment, then fire', 'tough', 7),
  foe('helis', 'Attack helicopters', 'Low-flying helicopters with a searchlight and a gun under the nose.', 'Circle above and sweep the ground', 'flyer', 7),
  foe('bear', 'Bears', 'Big, shaggy bears with heavy paws and small, angry eyes.', 'Rear up, then charge', 'tough', 3),
  foe('rats', 'Giant rats', 'Scruffy rats as big as a cat, with long tails and yellow teeth.', 'Swarm you in large packs', 'grunt', 3),
  foe('bats', 'Bats', 'Ragged bats with wide wings and big ears, in a dark flapping cloud.', 'Dive at your head and fly off', 'flyer', 3),
  foe('guards', 'Guards', 'Watchful guards in plain dark coats with a lamp and a long stick.', 'Spot you, shout, then give chase', 'grunt', 3, true),
  foe('police', 'Police officers', 'Officers in a plain dark uniform and cap, with a torch and a whistle.', 'Chase you and block your way', 'fast', 3, true),
  foe('hunters', 'Hunters', 'Patient hunters in thick jackets and boots, with a net, rope and traps.', 'Lay traps, then close in', 'sneak', 3, true),
  foe('townsfolk', 'Angry townsfolk', 'Ordinary people in everyday clothes, cross and waving brooms, pans and lanterns.', 'Crowd round you and drive you back', 'grunt', 3, true),
  foe('workers', 'Workers', 'Strong workers in overalls and heavy gloves, with a big spanner or a crate.', 'Stand in your way and swing tools', 'tough', 3, true),
  foe('pirates', 'Pirates', 'Weather-beaten pirates in striped shirts, sashes and patched coats.', 'Swing in close with a cutlass', 'fast', 3, true),
  foe('cultists', 'Masked cultists', 'Silent followers in ragged dark cloaks and plain wooden masks, each with a strange green lamp.', 'Creep up and surround you', 'sneak', 7, true),
  foe('rivals', 'Rival adventurers', 'Other explorers with packs, ropes and good boots, after the same thing as you.', 'Race you, then fight you for it', 'fast', 3, true)
];

export const GROUPS = [['people', 'People'], ['monsters', 'Monsters'], ['animals', 'Animals'], ['machines', 'Machines'], ['magic', 'Magic']];
/* Worlds that are alike, so a kind can name a whole sort. */
const FANTASY = 'medieval-fantasy open-fantasy-world storybook-fairytale campaign-map tabletop moba-lane-arena underground-kingdom', GOTHIC = 'dark-gothic-fantasy gothic-mansion', PAST = 'ancient-classical viking-norse east-asian-historical age-of-sail wild-west';
const TOWN = 'modern-city early-1900s-city retro-small-town', CALM = 'countryside-village seaside-town home-and-interiors school-campus micro-animal-kingdom', WILD = 'wilderness lost-ruins desert-and-badlands arctic-frozen tropical-island creature-region', TOY = 'cartoon-mascot-world toy-and-candy-land surreal-dreamscape ugc-hub-and-obby abstract-geometric';
const WAR = 'military-warzone near-future-battlefield', SPACE = 'spaceship-and-station alien-planet', NEON = 'near-future-neon-city bright-future-city digital-cyberspace', PLANT = 'institutional-facility industrial-outdoors industrial-steampunk';
/* id: [group, worlds, subjects, how people write it]. The monsters keep the worlds and words they have in monster-kinds.js, and may name more here. */
const SUITS = {
  zombies: ['monsters'], skeletons: ['monsters', GOTHIC], vampires: ['monsters'], werewolves: ['monsters'], demons: ['monsters'], 'orcs-goblins': ['monsters'], dragons: ['monsters'], dinosaurs: ['animals'], aliens: ['monsters'], 'giant-monsters': ['monsters'], robots: ['machines'], wolves: ['animals', WILD, 'pets-and-animal-care farming-and-gardening'],
  knights: ['people', `${FANTASY} dark-gothic-fantasy`, 'knights-and-chivalry magic-and-wizards', 'knights?'],
  bandits: ['people', `${FANTASY} ${PAST} wilderness desert-and-badlands countryside-village lost-ruins post-apocalypse`, 'outlaws-and-bounty-hunters treasure-hunting knights-and-chivalry survival-and-crafting farming-and-gardening', 'bandits?|outlaws?|thie(?:f|ves)|robbers?|raiders?'],
  wizards: ['magic', `${FANTASY} dark-gothic-fantasy`, 'magic-and-wizards gods-and-mythology', 'wizards?|witch(?:es)?|mages?|sorcerers?'],
  ghosts: ['magic', `${GOTHIC} storybook-fairytale surreal-dreamscape`, 'ghosts-and-paranormal spooky-halloween', 'ghosts?|haunt\\w*|spirits?|phantoms?'],
  minotaurs: ['monsters', 'ancient-classical lost-ruins underground-kingdom medieval-fantasy', 'gods-and-mythology', 'minotaurs?|labyrinth'],
  mutants: ['monsters', 'post-apocalypse institutional-facility hellscape', 'zombies-outbreak killers-and-creature-horror', 'mutants?|experiments?'],
  spiders: ['animals', `${GOTHIC} underground-kingdom micro-animal-kingdom lost-ruins tropical-island wilderness countryside-village home-and-interiors`, 'spooky-halloween wildlife-and-nature killers-and-creature-horror farming-and-gardening pets-and-animal-care', 'spiders?|insects?|bugs?'],
  slimes: ['monsters', `${FANTASY} ${TOY} creature-region micro-animal-kingdom`, 'magic-and-wizards monster-collecting mascot-platform-heroes farming-and-gardening sweets-and-fruit', 'slimes?|blobs?|goo'],
  elementals: ['magic', `${FANTASY} lost-ruins desert-and-badlands industrial-outdoors`, 'magic-and-wizards gods-and-mythology treasure-hunting', 'golems?|rock monsters?|elementals?'],
  fire: ['magic', 'hellscape underground-kingdom desert-and-badlands', 'magic-and-wizards emergency-services natural-disasters demons-and-occult', 'fires?|flames?|lava'],
  ice: ['magic', 'arctic-frozen viking-norse', 'magic-and-wizards holidays-and-festivals natural-disasters', 'ice|frost|frozen|snow'],
  soldiers: ['people', `${WAR} post-apocalypse`, 'war-military tactical-counter-terror battle-royale', 'soldiers?|troops?|army|armies|war|snipers?|nazis?'],
  future: ['people', `near-future-battlefield ${SPACE} ${NEON}`, 'space-opera robots-and-ai alien-invasion', 'troopers?|future soldiers?|space marines?'],
  heavies: ['people', WAR, 'war-military tactical-counter-terror battle-royale', 'heavy gunners?|heavies|riot'],
  thugs: ['people', 'modern-city early-1900s-city near-future-neon-city', 'heist-and-crime detective-mystery combat-sports martial-arts-ninja superheroes', 'thugs?|gangs?|gangsters?|mobsters?|mafia|criminals?|crooks?'],
  mechs: ['machines', `near-future-battlefield ${SPACE} ${NEON} industrial-steampunk`, 'robots-and-ai space-opera anime-power-battles', 'mechs?|war machines?'],
  vehicles: ['machines', WAR, 'war-military tactical-counter-terror', 'tanks?|turrets?|artillery'],
  helis: ['machines', WAR, 'war-military tactical-counter-terror heist-and-crime aviation', 'helicopters?|choppers?|gunships?'],
  bear: ['animals', 'wilderness countryside-village viking-norse arctic-frozen storybook-fairytale', 'wildlife-and-nature survival-and-crafting fishing', 'bears?'],
  rats: ['animals', `${CALM} ${GOTHIC} ${TOWN} underground-kingdom medieval-fantasy industrial-outdoors post-apocalypse`, 'pets-and-animal-care farming-and-gardening cooking-and-restaurants home-and-decor wildlife-and-nature shops-and-retail', 'rats?|mice|mouse|vermin'],
  bats: ['animals', `${GOTHIC} underground-kingdom lost-ruins countryside-village`, 'spooky-halloween ghosts-and-paranormal wildlife-and-nature', 'bats?|caves?'],
  guards: ['people', `${FANTASY} ${TOWN} ${PLANT} ${PAST} school-campus entertainment-venue bright-future-city`, 'heist-and-crime spies-and-espionage detective-mystery war-military tactical-counter-terror', 'guards?|prison|museum|sneak\\w*|stealth'],
  police: ['people', `${TOWN} seaside-town near-future-neon-city`, 'heist-and-crime detective-mystery emergency-services racing spies-and-espionage', 'police\\w*|cops?|officers?|sheriffs?|heists?'],
  hunters: ['people', `${WILD} countryside-village storybook-fairytale`, 'monster-hunting wildlife-and-nature survival-and-crafting dinosaurs pets-and-animal-care', 'hunters?|poachers?|trappers?|catchers?'],
  townsfolk: ['people', `${CALM} ${TOWN} medieval-fantasy gothic-mansion`, 'farming-and-gardening shops-and-retail memes-and-absurd spooky-halloween school-life', 'villagers?|townsfolk|neighbou?rs?|farmers?|teachers?|parents?|crowds?|people'],
  workers: ['people', `${PLANT} modern-city`, 'factories-and-engineering trades-and-repair transport-and-delivery cooking-and-restaurants shops-and-retail', 'workers?|builders?|miners?|factory|chefs?'],
  pirates: ['people', 'age-of-sail tropical-island seaside-town', 'pirates treasure-hunting fishing', 'pirates?|smugglers?|ships?'],
  cultists: ['people', `${GOTHIC} hellscape`, 'demons-and-occult killers-and-creature-horror detective-mystery ghosts-and-paranormal', 'cult\\w*|sects?|secret order|rituals?|worshippers?'],
  rivals: ['people', `${WILD} ${FANTASY} ${TOY} stadium-and-arena racetrack-and-road competitive-arena-map`, 'treasure-hunting racing extreme-sports game-show-competition battle-royale monster-collecting ink-and-paint-battles', 'rivals?|explorers?|adventurers?|other players?|competitors?|teams?']
};
const list = (t) => (t ? t.split(' ') : []);
for (const f of FOES) { const [group, worlds, subjects, words] = SUITS[f.id]; Object.assign(f, { group, settings: [...(f.settings || []), ...list(worlds)], themes: [...(f.themes || []), ...list(subjects)], words: f.words || words }); }

/** Not in a bright or gentle game, unless the creator wrote about them. */
const GRIM = new Set(['zombies', 'vampires', 'werewolves', 'demons', 'skeletons', 'mutants', 'cultists', 'soldiers', 'heavies', 'thugs', 'helis', 'vehicles', 'minotaurs']);
/** In a real war or a real year: people, their machines and animals. */
const TRUE = new Set(['soldiers', 'guards', 'vehicles', 'heavies', 'police', 'bandits', 'thugs', 'wolves', 'rats', 'pirates', 'knights', 'hunters']);
/** Only where nothing is known about the game yet, or nothing here suits it: shown as "some to start from", never as ones that fit. */
const ANYWHERE = ['guards', 'rats', 'bandits', 'wolves', 'slimes', 'robots', 'hunters', 'spiders', 'rivals', 'townsfolk', 'bats', 'bear'], EARTHLY = ['guards', 'thugs', 'police', 'hunters', 'workers', 'rivals', 'townsfolk', 'bandits', 'rats', 'wolves'];
const AHEAD = ['future', 'robots', 'mechs', 'guards', 'workers', 'mutants', 'slimes', 'giant-monsters', 'rivals'], BELOW = ['demons', 'fire', 'mutants', 'bats', 'spiders', 'minotaurs', 'elementals', 'ghosts', 'giant-monsters'];
const fillers = (setting, people) => (people ? EARTHLY : `${SPACE} ${NEON} near-future-battlefield`.split(' ').includes(setting) ? AHEAD : `hellscape ${GOTHIC}`.split(' ').includes(setting) ? BELOW : ANYWHERE);
const NO = '(?:no|not|never|without|zero|isn\'?t|aren\'?t|don\'?t want)\\s+(?:\\w+\\s+){0,2}?';
export const BEST = 10;
/** Creatures people write about that have no picture here yet (2026-12-31, the third group test), so the page can say so instead of offering a wolf. */
const NO_PICTURE = 'slugs?|snails?|beetles?|ants?|wasps?|hornets?|caterpillars?|moths?|locusts?|aphids?|garden pests?|insects?|bugs?|worms?|crows?|hawks?|owls?|seagulls?|geese|goose|sharks?|crabs?|octopus(?:es)?|squids?|jellyfish|eels?|sea monsters?|snakes?|crocodiles?|(?:killer|evil|living) plants?|ink (?:creatures?|monsters?|blots?)|(?:word|letter|paper|book) (?:creatures?|monsters?)|living (?:letters?|words?|books?|toys?|shadows?)|evil clowns?|ninjas?|samurai|mermaids?|trolls?|gremlins?|snowmen|scarecrows?|shadows?';
export function notPictured(text) {
  const out = [];
  for (const m of String(text || '').matchAll(new RegExp(`\\b(?:${NO_PICTURE})\\b`, 'gi'))) { const x = m[0].toLowerCase(); if (!out.some((y) => y.replace(/s$/, '') === x.replace(/s$/, ''))) out.push(x); }
  return out.slice(0, 4);
}
/**
 * The kinds for this game: { best: at most ten, best first; rest: the others it may have; sure: the first one really suits it;
 * top: the first, and any as good; fits: false when nothing here suits the game and these are only some to start from }. What they wrote about
 * the enemy counts most, then the rest of their words, the subject and the place. ctx as monstersFor() takes it, with tone.
 */
export function foesFor(ctx = {}) {
  const { foes = '', text = '', setting = null, themes = [], tone = null, age = null, history = false } = ctx;
  const all = [foes, text].filter(Boolean).join('. '), people = !monstersFor(ctx).length;
  const mood = (worldMood({ setting, themes }) || 0) + (TONE_MOOD[tone] || 0) / 2, gentle = mood >= 1 || Number(age) === 3;
  const scored = FOES.map((f, i) => {
    const has = (t) => new RegExp(`\\b(?:${f.words})\\b`, 'i').test(t), plain = (t) => new RegExp(`\\b(?:${plainOf(f)})\\b`, 'i').test(t), no = new RegExp(`\\b${NO}(?:${f.words})\\b`, 'i').test(all);
    const named = !no && has(foes), said = !no && plain(text), near = !no && !said && has(text), subject = themes.filter((t) => f.themes.includes(t)).length;
    /* A game about people has people in it. A gentle one has nothing grim. */
    /* The ones they look after, guide or collect are not the ones to fight. */
    const ours = new RegExp(`\\b${OURS}\\s+(?:(?!from\\b|against\\b)[\\w'-]+\\s+){0,2}(?:${plainOf(f)})\\b`, 'i').test(all) && !named;
    const off = ours || !named && !said && ((people && !['people', 'machines'].includes(f.group)) || (people && f.group === 'machines' && !subject) || (gentle && GRIM.has(f.id)));
    const r = { f, i, off, named, out: no || (!named && !said && age && age < f.from) || (history && !named && !TRUE.has(f.id)), score: off ? 0 : (named ? 10 : 0) + (said ? 4 : near ? 1 : 0) + Math.min(subject, 2) * 3 + (setting && f.settings.includes(setting) ? 2 : 0) + (people && f.group === 'people' && subject ? 1 : 0) - (mood > 0 && GRIM.has(f.id) ? 1.5 : 0) };
    /* One subject in common, in another sort of place: only to fill a short list. */
    if (!r.off && !named && !said && subject === 1 && setting && !f.settings.includes(setting)) r.score = Math.min(r.score, 2.5);
    return r;
  }).filter((x) => !x.out).sort((a, b) => b.score - a.score || a.i - b.i);
  /* What the game is about, or their words, make one fit. The kind of place alone only fills a short list: there are wolves in a wood, whatever the game is. */
  const fit = scored.filter((x) => x.score >= 3), near = scored.filter((x) => x.score > 2 && x.score < 3), place = scored.filter((x) => x.score >= 1.5 && x.score <= 2), some = [...fit, ...near.slice(0, Math.max(0, 8 - fit.length))], best = [...some, ...place.slice(0, Math.max(0, 5 - some.length))].slice(0, BEST), fits = best.length > 0;
  if (!fits) for (const id of fillers(setting, people)) if (best.length < 8) { const x = scored.find((y) => y.f.id === id); if (x && !(gentle && GRIM.has(id))) best.push(x); }
  return { fits, best: best.map((x) => x.f), rest: scored.filter((x) => !best.includes(x)).map((x) => x.f), sure: Boolean(best[0] && best[0].score >= 5), top: best.filter((x) => x.score > 0 && x.score === best[0].score).map((x) => x.f) };
}

/* ------------------------------- the ones Forge is sure of ------------------------------- */

/**
 * "Who you fight" opens with one picked when Forge is about 80% sure of it (2026-12-31, the owner). A score cannot tell "a tiny robot" who is the
 * player from robots to fight, so it goes by three plain things, in this order:
 *   1. their own words about who else is in the game name it (walk.js reads those one character at a time: kindNamed);
 *   2. the rest of their words name it as something to fight: several of them, or with a word such as "fight" or "chased by" beside it. People,
 *      animals and war machines always need such a word. Never what they ride, train, collect or play as, and never the name of another game;
 *   3. the subject can hardly mean anybody else (SIGNATURE), and it is the top match as well.
 */
export const MAX_SURE = 3;
/** Only the words that name the kind itself. `words` also has what merely goes with it: "caves" for bats, "snow" for ice spirits. */
const PLAIN = {
  zombies: 'zombies?|infected', skeletons: 'skeletons?|skellies', ghosts: 'ghosts?|phantoms?|poltergeists?', minotaurs: 'minotaurs?', mutants: 'mutants?', spiders: 'spiders?', slimes: 'slimes?', dinosaurs: 'dino(?:saur)?s?|raptors?|t-?rex(?:es)?',
  fire: 'fire (?:spirits?|elementals?|monsters?)', ice: 'ice (?:spirits?|elementals?|monsters?)', soldiers: 'soldiers?|troops?|nazis?', future: 'troopers?|future soldiers?', heavies: 'heavy gunners?', thugs: 'thugs?|gangsters?|mobsters?|mafia|criminals?|crooks?', robots: 'robots?|bots|androids?|cyborgs?|automatons?',
  rats: 'rats?|vermin', bats: 'bats', guards: 'guards?', police: 'police|policem[ae]n|cops?|sheriffs?', hunters: 'hunters?|poachers?|trappers?', townsfolk: 'angry (?:villagers?|townsfolk|neighbou?rs?|farmers?)|mobs? of villagers', workers: 'workers?|miners?', cultists: 'cultists?', rivals: 'rival (?:adventurers?|explorers?|treasure hunters?)'
};
const plainOf = (f) => PLAIN[f.id] || f.words;
const FIGHTY = /\b(?:fight\w*|shoot\w*|kill\w*|slay\w*|defeat\w*|destroy\w*|battl\w*|blast\w*|smash\w*|against|waves?|hordes?|swarms?|packs? of|hunt(?:s|ed|ing)?|chas(?:e|es|ed|ing)|attack\w*|escap\w*|surviv\w*|defend\w*|invad\w*|infest\w*|overrun|full of|crawling with|enem(?:y|ies)|evil|hostile|killer|sneak\w*|dodg\w*|avoid\w*|flee\w*|from)\b/i;
const OURS = '(?:rid(?:e|es|ing)|guid(?:e|es|ing)|car(?:e|es|ing) for|tam(?:e|es|ing)|train(?:s|ing)?|collect(?:s|ing)?|catch(?:es|ing)?|befriend(?:s|ing)?|breed(?:s|ing)?|rais(?:e|es|ing)|feed(?:s|ing)?|look(?:s|ing)? after|build(?:s|ing)?|sell(?:s|ing)?|command(?:s|ing)?|control(?:s|ling)?|lead(?:s|ing)?|help(?:s|ing)?|rescu(?:e|es|ing)|sav(?:e|es|ing)|heal(?:s|ing)?|race|racing|play(?:s|ing)?(?: as)?|as|become|army of|team of|crew of|family of|friendly|friends? with|your|my|our)';
const KINDLY = /\b(?:friendly|friends?|pets?|kind|gentle|helpful|cute)\b/i;
/** A kind that is as easily the player, a friend or part of the scenery: it takes a word of fighting to make it an enemy. */
const NEEDS_FIGHT = (f) => f.group === 'people' || f.id === 'vehicles' || f.id === 'helis' || f.id === 'mechs' || (f.group === 'animals' && f.id !== 'dinosaurs');
const SIGNATURE = { zombies: ['zombies-outbreak'], ghosts: ['ghosts-and-paranormal'], dinosaurs: ['dinosaurs'], aliens: ['alien-invasion'], soldiers: ['war-military', 'military-warzone'], demons: ['demons-and-occult', 'hellscape'], pirates: ['pirates', 'age-of-sail'] };

/** The kind one character of theirs is, or null: { f, said }. Two in one name ("robot guards"): the one that is not only a person's job. */
export function kindNamed(name, text = '') {
  const head = (t) => String(t || '').split(/[,:.]| (?:who|whose|that|which|with|in|on|at|from|of|by|behind|chasing|hunting) /i)[0];
  for (const t of [head(name), head(text)]) {
    const hits = FOES.map((f) => ({ f, m: t.match(new RegExp(`\\b(?:${plainOf(f)})\\b`, 'i')) })).filter((x) => x.m);
    if (hits.length) { const x = hits.sort((a, b) => (a.f.group === 'people') - (b.f.group === 'people') || b.m.index - a.m.index)[0]; return { f: x.f, said: x.m[0] }; }
  }
  return null;
}
/** Is this kind named here as one to fight? "Spider-Man" is nobody's spider. */
function foughtIn(f, text) {
  const re = new RegExp(`\\b(?:${plainOf(f)})\\b`, 'gi');
  for (const clause of String(text || '').replace(/\bplants vs\.? zombies\b/gi, ' ').split(/[.;,!?\n]+|\s(?:but|while)\s/)) {
    for (const m of clause.matchAll(re)) {
      /* "Ghost of Tsushima": a capital in the middle is another game's name. */
      if (/^[A-Z]/.test(m[0]) && clause.slice(0, m.index).trim()) continue;
      if (KINDLY.test(clause) || new RegExp(`\\b${OURS}\\s+(?:(?!from\\b|against\\b)[\\w'-]+\\s+){0,2}$`, 'i').test(clause.slice(0, m.index))) continue;
      if (/^(?:\s*of [A-Z]|-)/.test(clause.slice(m.index + m[0].length))) continue;
      const many = /(?:s|infected|vermin|mafia|police|men)$/i.test(m[0]);
      if (FIGHTY.test(clause) || (many && !NEEDS_FIGHT(f))) return true;
    }
  }
  return false;
}
/**
 * The kinds to have picked on arrival, the surest first, or []. ctx as foesFor() takes it, with `player`: who they play as. What they wrote about
 * the others in it is not looked at here (kindNamed).
 */
export function foesSure(ctx = {}) {
  const { text = '', player = '', setting = null, themes = [] } = ctx;
  const { best, rest, top } = foesFor(ctx);
  const isPlayer = (f) => new RegExp(`\\b(?:${plainOf(f)})\\b`, 'i').test(player);
  const offered = [...best, ...rest].filter((f) => !isPlayer(f));
  const fought = offered.filter((f) => foughtIn(f, text));
  if (fought.length) return fought.slice(0, MAX_SURE);
  return offered.filter((f) => { const s = SIGNATURE[f.id]; return s && top.includes(f) && themes.includes(s[0]) && (!s[1] || setting === s[1]); }).slice(0, 1);
}
