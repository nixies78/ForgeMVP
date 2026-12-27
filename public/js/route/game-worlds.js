/**
 * game-worlds.js - where each of the games laid out by hand is set, what it is about and how it looks (2026-12-27): used when the AI is
 * off or does not answer, so naming Doom is enough to know it is set in hell. The AI's own reading wins when there is one, as it also
 * hears "but in a desert".
 *
 * One line a game: setting; themes; art styles (ids in data/library/world-lists.json and looks.json).
 */
const LINES = {
  'among-us': 'spaceship-and-station; space-opera+detective-mystery; flat-shapes+cosy-toy-box',
  'beat-saber': 'digital-cyberspace; music-and-performance; neon-night',
  celeste: 'arctic-frozen; mascot-platform-heroes+traps-and-obstacle-courses; pixel-art',
  'civilization-6': 'campaign-map; colony-and-city-building+war-military; hand-painted',
  'disco-elysium': 'retro-small-town; detective-mystery; painterly',
  'ea-fc': 'stadium-and-arena; team-ball-sports; photoreal',
  factorio: 'alien-planet; factories-and-engineering+survival-and-crafting; grounded',
  'fortnite-br': 'cartoon-mascot-world; battle-royale+survival-and-crafting; bright-and-bold',
  hades: 'hellscape; gods-and-mythology+demons-and-occult; hand-painted+comic-book',
  'kingdom-rush': 'medieval-fantasy; war-military+magic-and-wizards; hand-drawn',
  'mario-kart-8': 'racetrack-and-road; racing+mascot-platform-heroes; bright-and-bold',
  minecraft: 'wilderness; survival-and-crafting; blocky-voxel',
  phasmophobia: 'gothic-mansion; ghosts-and-paranormal+detective-mystery; grounded',
  'rocket-league': 'stadium-and-arena; team-ball-sports+racing; bright-and-bold',
  'slay-the-spire': 'dark-gothic-fantasy; cards-and-board-games+magic-and-wizards; hand-drawn',
  'stardew-valley': 'countryside-village; farming-and-gardening+fishing; pixel-art',
  'street-fighter-6': 'modern-city; martial-arts-ninja+combat-sports; cel-shaded-toon',
  tetris: 'abstract-geometric; puzzles-and-brainteasers+shapes-and-colours; flat-shapes',
  'the-sims-4': 'home-and-interiors; home-and-decor+romance-and-dating; bright-and-bold',
  'world-of-warcraft': 'open-fantasy-world; magic-and-wizards+war-military; hand-painted',
  'animal-crossing-nh': 'tropical-island; home-and-decor+wildlife-and-nature; cosy-toy-box',
  'baldurs-gate-3': 'open-fantasy-world; magic-and-wizards+gods-and-mythology; cinematic',
  'candy-crush-saga': 'toy-and-candy-land; sweets-and-fruit+puzzles-and-brainteasers; bright-and-bold',
  'cities-skylines': 'modern-city; colony-and-city-building+transport-and-delivery; grounded',
  'clash-royale': 'medieval-fantasy; war-military+cards-and-board-games; bright-and-bold',
  'dark-souls-3': 'dark-gothic-fantasy; knights-and-chivalry+demons-and-occult; cinematic+grounded',
  'dead-by-daylight': 'wilderness; killers-and-creature-horror; grounded+cinematic',
  'fall-guys': 'toy-and-candy-land; game-show-competition+traps-and-obstacle-courses; bright-and-bold',
  hearthstone: 'tabletop; cards-and-board-games+magic-and-wizards; hand-painted',
  'hollow-knight': 'underground-kingdom; knights-and-chivalry+treasure-hunting; hand-drawn+dark-storybook',
  'league-of-legends': 'moba-lane-arena; magic-and-wizards; hand-painted',
  'overwatch-2': 'bright-future-city; superheroes+robots-and-ai; bright-and-bold',
  'papers-please': 'retro-small-town; detective-mystery; pixel-art',
  'pokemon-red': 'creature-region; monster-collecting; pixel-art',
  'portal-2': 'institutional-facility; puzzles-and-brainteasers+robots-and-ai; clean-minimal+grounded',
  rimworld: 'alien-planet; colony-and-city-building+survival-and-crafting; flat-shapes',
  'starcraft-2': 'alien-planet; space-opera+war-military; cinematic',
  'vampire-survivors': 'dark-gothic-fantasy; demons-and-occult+monster-hunting; pixel-art',
  'xcom-2': 'near-future-battlefield; alien-invasion+war-military; cinematic',
  'zelda-botw': 'open-fantasy-world; magic-and-wizards+treasure-hunting; cel-shaded-toon+painterly',
  balatro: 'tabletop; cards-and-board-games+gambling-and-casino; pixel-art',
  'clash-of-clans': 'medieval-fantasy; war-military+colony-and-city-building; bright-and-bold',
  'counter-strike-2': 'competitive-arena-map; tactical-counter-terror+war-military; photoreal',
  'crusader-kings-3': 'campaign-map; knights-and-chivalry+war-military; painterly',
  'doom-eternal': 'hellscape; demons-and-occult+war-military; photoreal+cinematic',
  'football-manager': 'stadium-and-arena; team-ball-sports; clean-minimal',
  'genshin-impact': 'open-fantasy-world; magic-and-wizards+treasure-hunting; anime',
  'gta-5': 'modern-city; heist-and-crime; photoreal',
  'hitman-3': 'modern-city; spies-and-espionage; photoreal',
  'it-takes-two': 'home-and-interiors; romance-and-dating+puzzles-and-brainteasers; cosy-toy-box',
  'kerbal-space-program': 'alien-planet; space-flight+factories-and-engineering; bright-and-bold',
  'monster-hunter-world': 'wilderness; monster-hunting; photoreal',
  'outer-wilds': 'alien-planet; space-flight+detective-mystery; painterly',
  'overcooked-2': 'entertainment-venue; cooking-and-restaurants; cosy-toy-box',
  'pokemon-go': 'creature-region; monster-collecting; bright-and-bold',
  'sea-of-thieves': 'age-of-sail; pirates+treasure-hunting; painterly',
  'super-mario-odyssey': 'cartoon-mascot-world; mascot-platform-heroes+treasure-hunting; bright-and-bold',
  undertale: 'underground-kingdom; monster-collecting+memes-and-absurd; pixel-art',
  'witcher-3': 'medieval-fantasy; monster-hunting+magic-and-wizards; cinematic+photoreal',
  wordle: 'abstract-geometric; puzzles-and-brainteasers; clean-minimal'
};

/** Words that put the game somewhere else, or make it about something else: then the real game's setting is only a guess. */
const ELSEWHERE = /\b(in|on|under|inside|set|at|with|about|instead)\b/i;

/** The world of a game laid out by hand, in the shape the AI's reading has (server/describe-world.mjs), or null. */
export function gameWorld(id, text = '') {
  const line = LINES[id];
  if (!line) return null;
  const [setting, themes, styles] = line.split(';').map((x) => x.trim().split('+'));
  const sure = !ELSEWHERE.test(String(text).replace(/\bwith (better|updated|new|nicer|improved|modern) \w+/gi, ''));
  const conf = sure ? 'sure' : 'likely';
  return { setting: setting[0], settings: setting, themes, styles, game: id, sure: { setting: sure, themes: sure, style: sure }, conf: { setting: conf, themes: conf, style: conf }, offline: true };
}
export const GAME_WORLD_IDS = Object.keys(LINES);
export const gameWorldLine = (id) => LINES[id];
