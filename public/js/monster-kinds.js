/**
 * monster-kinds.js - the set list of monsters a creator can click on "What do you fight?" (2026-12-29, the owner: "I'd like to offer them some set
 * bunch that they could possibly have").
 *
 * TO CHANGE THE LIST, edit MONSTERS below: add, remove or reword a line. Each has:
 *   id        never changes once used: it is kept in saved games
 *   topic     the asset catalogue's own id for the subject. An id only: the catalogue may have nothing for it, and the page never says it has
 *   label     the button
 *   text      what you would see, and `does` what they do in play. The creator's own world comes from the other pages, so nothing here names a place
 *   job       one of enemy-jobs.js
 *   from      the lowest age rating it is offered at. A kind the creator wrote about is offered whatever the rating
 *   words     how people write it (a word match, any case)
 *   settings, themes   ids from data/library/world-lists.json that it suits
 */
export const MONSTERS = [
  { id: 'zombies', topic: 'zombies', label: 'Zombies', text: 'Slow, grey-faced zombies in worn-out clothes that fit this world, with arms held out in front.', does: 'Shuffle towards you in a crowd', job: 'grunt', from: 7, words: 'zombies?|zombi|infected|walking dead|undead',
    settings: ['post-apocalypse', 'modern-city', 'retro-small-town', 'institutional-facility', 'hellscape', 'gothic-mansion'], themes: ['zombies-outbreak', 'spooky-halloween', 'killers-and-creature-horror', 'survival-and-crafting'] },
  { id: 'skeletons', topic: 'undead_skeletons', label: 'Skeletons', text: 'Rattling skeletons with bits of old armour or clothing that fit this world, and small lights for eyes.', does: 'March at you and swing', job: 'grunt', from: 3, words: 'skeletons?|skellies|undead',
    settings: ['medieval-fantasy', 'dark-gothic-fantasy', 'lost-ruins', 'underground-kingdom', 'ancient-classical', 'age-of-sail', 'open-fantasy-world', 'hellscape', 'gothic-mansion', 'desert-and-badlands'], themes: ['spooky-halloween', 'pirates', 'knights-and-chivalry', 'treasure-hunting', 'demons-and-occult', 'magic-and-wizards'] },
  { id: 'vampires', topic: 'vampires', label: 'Vampires', text: 'Pale vampires with sharp teeth and high collars, dressed for this world, who keep to the shadows.', does: 'Wait in the dark, then rush you', job: 'sneak', from: 7, words: 'vampires?|vampyres?|draculas?|bloodsuckers?',
    settings: ['dark-gothic-fantasy', 'gothic-mansion', 'near-future-neon-city'], themes: ['spooky-halloween', 'demons-and-occult', 'killers-and-creature-horror', 'ghosts-and-paranormal'] },
  { id: 'werewolves', topic: 'werewolves', label: 'Werewolves', text: 'Tall, shaggy werewolves on two legs, in the torn clothes they wore before they changed.', does: 'Leap at you across the room', job: 'fast', from: 7, words: 'were ?wol(?:f|ves)|lycans?|shape ?shifters?',
    settings: ['dark-gothic-fantasy', 'gothic-mansion', 'countryside-village', 'wilderness'], themes: ['spooky-halloween', 'monster-hunting', 'killers-and-creature-horror'] },
  { id: 'demons', topic: 'demons_occult', label: 'Demons', text: 'Horned demons with cracked dark skin that glows from inside, hunched and quick to anger.', does: 'Throw balls of fire from far away', job: 'shooter', from: 12, words: 'demons?|devils?|hell ?spawn|imps?',
    settings: ['hellscape', 'dark-gothic-fantasy'], themes: ['demons-and-occult', 'gods-and-mythology', 'killers-and-creature-horror'] },
  { id: 'orcs-goblins', topic: 'fantasy_races', label: 'Orcs and goblins', text: 'Broad orcs and small, sharp-eared goblins in patched leather, all in the same two colours.', does: 'Small ones swarm you, big ones push through', job: 'grunt', from: 3, words: 'orcs?|goblins?|hobgoblins?|trolls?|ogres?',
    settings: ['medieval-fantasy', 'open-fantasy-world', 'storybook-fairytale', 'underground-kingdom', 'campaign-map', 'tabletop', 'moba-lane-arena'], themes: ['magic-and-wizards', 'knights-and-chivalry', 'monster-hunting'] },
  { id: 'dragons', topic: 'dragons', label: 'Dragons', text: 'Young dragons the size of a horse, with leathery wings, thick scales and smoke at the nose.', does: 'Swoop down and breathe fire', job: 'flyer', from: 3, words: 'dragons?|wyverns?|drakes?',
    settings: ['medieval-fantasy', 'open-fantasy-world', 'storybook-fairytale', 'viking-norse', 'east-asian-historical', 'creature-region'], themes: ['magic-and-wizards', 'gods-and-mythology', 'knights-and-chivalry', 'monster-hunting', 'monster-collecting'] },
  { id: 'dinosaurs', topic: 'dinosaurs', label: 'Dinosaurs', text: 'Fast, bird-like dinosaurs with striped backs, long tails and hooked claws, hunting in a pack.', does: 'Circle round you, then dash in', job: 'fast', from: 3, words: 'dino(?:saur)?s?|raptors?|t-?rex(?:es)?|prehistoric|jurassic',
    settings: ['tropical-island', 'wilderness', 'lost-ruins', 'creature-region'], themes: ['dinosaurs', 'monster-hunting', 'wildlife-and-nature'] },
  { id: 'aliens', topic: 'aliens', label: 'Aliens', text: 'Long-limbed aliens with smooth skin, wide-set eyes and simple gear that is clearly not from here.', does: 'Keep their distance and shoot slow bolts', job: 'shooter', from: 3, words: 'aliens?|extra ?terrestrials?|ufos?|martians?|space invaders?',
    settings: ['alien-planet', 'spaceship-and-station', 'near-future-battlefield', 'near-future-neon-city', 'bright-future-city', 'retro-small-town', 'desert-and-badlands'], themes: ['alien-invasion', 'space-opera', 'space-flight', 'colony-and-city-building'] },
  { id: 'giant-monsters', topic: 'kaiju_behemoths', label: 'Giant monsters', text: 'Building-sized beasts with rough hides and heavy feet, each a different outline against the sky.', does: 'Stamp forward and shake the ground', job: 'tough', from: 3, words: 'kaijus?|giant (?:\\w+ )?(?:monsters?|beasts?|creatures?)|behemoths?|titans?',
    settings: ['modern-city', 'creature-region', 'near-future-battlefield', 'cartoon-mascot-world', 'underwater'], themes: ['monster-hunting', 'monster-collecting', 'superheroes', 'anime-power-battles', 'natural-disasters'] },
  { id: 'robots', topic: 'robots_androids', label: 'Robots', text: 'Plain worker robots with one bright eye, scuffed panels and stiff arms, all from the same factory.', does: 'Roll or march at you in groups', job: 'grunt', from: 3, words: 'robots?|bots|androids?|mechs?|cyborgs?|automatons?|rogue ai',
    settings: ['spaceship-and-station', 'near-future-neon-city', 'digital-cyberspace', 'bright-future-city', 'near-future-battlefield', 'industrial-steampunk', 'industrial-outdoors', 'toy-and-candy-land', 'abstract-geometric', 'cartoon-mascot-world', 'post-apocalypse', 'alien-planet'], themes: ['robots-and-ai', 'factories-and-engineering', 'space-opera', 'mascot-platform-heroes', 'superheroes'] },
  { id: 'wolves', topic: 'foxes_wolves', label: 'Wolves', text: 'Lean wolves with thick coats and pale eyes, one a little bigger than the rest.', does: 'Circle you, then bite from the side', job: 'fast', from: 3, words: '(?<!were ?)wol(?:f|ves)',
    settings: ['wilderness', 'arctic-frozen', 'viking-norse', 'countryside-village', 'storybook-fairytale', 'medieval-fantasy', 'open-fantasy-world', 'micro-animal-kingdom'], themes: ['wildlife-and-nature', 'survival-and-crafting', 'natural-disasters'] }
];

/** Subjects where the ones against you are people. */
const PEOPLE_THEMES = new Set(['war-military', 'heist-and-crime', 'detective-mystery', 'emergency-services', 'spies-and-espionage', 'tactical-counter-terror', 'outlaws-and-bounty-hunters', 'martial-arts-ninja', 'battle-royale', 'ink-and-paint-battles', 'team-ball-sports', 'combat-sports']);
const PEOPLE_WORDS = /\b(people|persons?|humans?|wom[ae]n|m[ae]n|soldiers?|troops?|army|armies|nazis?|police(m[ae]n)?|cops?|officers?|guards?|gangs?|gangsters?|mobsters?|mafia|bandits?|outlaws?|cowboys?|thie(f|ves)|robbers?|burglars?|muggers?|smugglers?|poachers?|criminals?|crooks?|thugs?|terrorists?|mercenar(y|ies)|snipers?|spies|agents?|assassins?|ninjas?|samurai|knights?|vikings?|pirates?|hunters?|cultists?|raiders?|rebels?|villagers?|townsfolk|farmers?|teachers?|bull(y|ies)|kids|students?|players?|teams?|killers?|the (british|germans?|french|romans?|russians?|americans?|japanese|empire))\b/i;
const MONSTER_WORDS = /\b(monsters?|creatures?|beasts?|ghosts?|spirits?|ghouls?|mutants?|mumm(y|ies)|slimes?|blobs?|animals?|spiders?)\b/i;
const SOFT = '(?:no|not|never|without|zero|isn\'?t|aren\'?t|don\'?t want)\\s+(?:\\w+\\s+){0,2}?';
const test = (m) => new RegExp(`\\b(?:${m.words})\\b`, 'i');
const barred = (m, text) => new RegExp(`\\b${SOFT}(?:${m.words})\\b`, 'i').test(text);

/**
 * The kinds to offer, those that suit the game first, or [] where the ones against you are only people.
 *   foes: what they wrote about who is against them; text: the rest of what they wrote, without who the player is; setting, themes: ids; age: 3 to 18;
 *   history: a real war is in it. With nothing to go on the list keeps its own order.
 */
export function monstersFor({ foes = '', text = '', setting = null, themes = [], age = null, history = false } = {}) {
  const all = [foes, text].filter(Boolean).join('. ');
  const scored = MONSTERS.map((m, i) => {
    const no = barred(m, all);
    const named = !no && test(m).test(all);
    const suits = (named ? 10 : 0) + (themes.some((t) => m.themes.includes(t)) ? 3 : 0) + (setting && m.settings.includes(setting) ? 2 : 0);
    return { m, i, no, named, suits };
  });
  /* What they wrote about the enemy decides; after that the rest of their words, then the subject. */
  if (!scored.some((x) => x.named) && !MONSTER_WORDS.test(all)) {
    if (PEOPLE_WORDS.test(foes) || history) return [];
    if (!scored.some((x) => x.m.themes.some((t) => themes.includes(t))) && (PEOPLE_WORDS.test(text) || themes.some((t) => PEOPLE_THEMES.has(t)))) return [];
  }
  return scored.filter((x) => !x.no && (x.named || !age || age >= x.m.from)).sort((a, b) => b.suits - a.suits || a.i - b.i).map((x) => x.m);
}
