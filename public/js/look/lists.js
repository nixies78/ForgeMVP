/**
 * lists.js - what the Colours page and the Menus and HUD page offer. Pure data.
 *
 * A palette's c is a list: dark, main, light, highlight, second, extra. In a single-colour one the first three are greys and the fourth is
 * the colour. The full-range palettes are Forge's own (data/library/looks.json).
 */

export const RANGES = {
  full: ['Full range', 'Every colour, all at once'],
  limited: ['Limited', 'A few colours, each with a job'],
  single: ['Single colour', 'Black and white, with one colour that stands out']
};
export const RANGE_NOTE = {
  full: 'The world keeps its own colours. Your palette colours the menus.',
  limited: 'The strong colour is kept for enemies, danger and health.',
  single: 'Everything is black, white and grey. The colour is only on a few things that matter.'
};

/** The range an art style is usually made in. Any style not here is limited. */
export const STYLE_RANGE = {'photoreal': 'full', 'grounded': 'full', 'cinematic': 'full', 'painterly': 'full', 'hand-painted': 'full', 'early-2000s-3d': 'full', 'storybook-watercolour': 'full', 'clean-minimal': 'full', 'clay': 'full', 'toy-plastic': 'full', 'cosy-toy-box': 'full', 'black-and-white': 'single'};

export const LIMITED = [
  {id:'l-furnace',name:'Furnace',line:'Black, blood red and hot orange.',c:['#120808','#B3221B','#F6E3C5','#FF7A1A']},
  {id:'l-bone',name:'Red and bone',line:'Two colours and a lot of black.',c:['#0D0B0B','#A81E1E','#EFE6D2']},
  {id:'l-omen',name:'Omen',line:'Dried blood, brass and bone.',c:['#17100F','#7E1A1F','#E9D8B4','#C6922F']},
  {id:'l-sulphur',name:'Sulphur',line:'Sick yellow over soot.',c:['#14120C','#C9A800','#F4EFD2','#D9431E']},
  {id:'l-gospel',name:'Gospel',line:'Deep violet with candle gold.',c:['#120D1C','#4F2D7F','#F3E7D0','#F2B632']},
  {id:'l-slate',name:'Slate and coat',line:'Cold slate, with one orange coat.',c:['#16202A','#46657A','#E3EAEA','#E8743B']},
  {id:'l-lamp',name:'One lamp',line:'Greys, with a single warm light.',c:['#0E1012','#5E666C','#E8E9E6','#F3B24A']},
  {id:'l-redthread',name:'Red thread',line:'Greys, with one red line through them.',c:['#101113','#6C7075','#F0EFEC','#D92B2B']},
  {id:'l-poster',name:'Shelf poster',line:'Teal, coral, mustard and cream.',c:['#22414A','#2F8F8B','#FFF3DC','#F2694B','#F2B544']},
  {id:'l-bigtop',name:'Big top',line:'Circus red, sky blue and sunshine.',c:['#1C1A4B','#E8343F','#FFF6DF','#FFC928','#2FA8E8']},
  {id:'l-sherbet',name:'Sherbet',line:'Pink, lemon and mint.',c:['#46284F','#FF6F91','#FFF7E6','#FFD166','#4CC9A7']},
  {id:'l-riso',name:'Two-ink print',line:'Like a cheap, lovely poster.',c:['#1D2B64','#FF5C5C','#FBF3E4','#3D5BD9']},
  {id:'l-mint',name:'Mint and ink',line:'Fresh and simple.',c:['#12262B','#3BB59A','#F1FBF4','#FF8A5B']},
  {id:'l-noir',name:'Noir and lipstick',line:'Night streets, one red mouth.',c:['#0C0D12','#3F4656','#E7E5DF','#E0244A']},
  {id:'l-harvest',name:'Harvest',line:'Wheat, rust and olive.',c:['#2A1E14','#A9572B','#F5E7C6','#E0A63A','#6F7A3A']},
  {id:'l-moss',name:'Moss and stone',line:'Quiet greens and greys.',c:['#1A211B','#5C7A4E','#E6EADB','#C8A24A','#7D857C']},
  {id:'l-tide',name:'Low tide',line:'Sea green, sand and rope.',c:['#10292E','#2C7A7B','#F2E8D3','#D98E4A','#8FB8B0']},
  {id:'l-glacier',name:'Glacier',line:'Ice blues with a flare.',c:['#0F2233','#3F7FA6','#EAF6FB','#FF6B4A','#9CC9DE']},
  {id:'l-plum',name:'Plum jam',line:'Plum, blush and cream.',c:['#2B1226','#8C2F5B','#FBEBDD','#F29E7A','#5B2A5E']},
  {id:'l-citrus',name:'Citrus',line:'Orange, lime and white.',c:['#1F2A12','#FF8A00','#FFFBEA','#B7D43A','#F25C3B']},
  {id:'l-nightmarket',name:'Night market',line:'Neon signs over wet streets.',c:['#0B0A1E','#7A2FF2','#F1EDFF','#FF3D9A','#15D6E8']},
  {id:'l-acid',name:'Acid',line:'Black with lime and purple.',c:['#0B0F0A','#7CC100','#F2FFE0','#9B4DFF']},
  {id:'l-laser',name:'Laser grid',line:'Blue on black, pink sparks.',c:['#06081A','#2F6BFF','#E6EEFF','#FF2E93','#22D3EE']},
  {id:'l-synth',name:'Sunset drive',line:'Purple dusk, hot pink sun.',c:['#1A0B3B','#C2309F','#FFEBD6','#FF9A3C','#5B35C9']},
  {id:'l-toxic',name:'Toxic yellow',line:'Warning tape colours.',c:['#121212','#E6C200','#FAFAF0','#FF4B1F','#6B6B6B']},
  {id:'l-copper',name:'Copper and verdigris',line:'Old pipes and old roofs.',c:['#1B1A17','#B0643A','#F0E6D6','#4FA08B','#6E4B36']},
  {id:'l-royal',name:'Royal',line:'Navy, crimson and gold.',c:['#11162E','#27408B','#F6EEDC','#D9A928','#A3243B']},
  {id:'l-sakura',name:'Blossom',line:'Soft pinks and one deep blue.',c:['#26304F','#E58FA8','#FFF5F3','#4C6FB1','#F4C7C3']},
  {id:'l-cocoa',name:'Cocoa',line:'Warm browns and cream.',c:['#24160F','#8A5A3B','#FBF0E0','#E2A76F','#5A3A28']},
  {id:'l-denim',name:'Denim and rust',line:'Blue jeans, orange stitching.',c:['#15202E','#3B5E8C','#F1ECE2','#D8672E','#7FA0C4']},
  {id:'l-jade',name:'Jade temple',line:'Jade, lacquer red and ivory.',c:['#0F211C','#2E8B6A','#F7F1DF','#C8322B','#D8B45A']},
  {id:'l-dusk',name:'Lavender dusk',line:'Purple hills, last light.',c:['#231B3A','#6D5BA8','#F6EFFA','#FFB07C','#A894D6']},
  {id:'l-chalk',name:'Chalkboard',line:'Chalk on a green board.',c:['#1D3029','#4F7562','#F7F7EE','#FFD86B','#F59CA9']},
  {id:'l-comicday',name:'Newsprint',line:'Four-colour comic dots.',c:['#15151A','#D7263D','#FFF8E1','#FFD23F','#1B7FCC']},
  {id:'l-lagoon',name:'Lagoon',line:'Turquoise, coral, white sand.',c:['#0B3340','#12A5A0','#FFF8E8','#FF7D66','#77D6CB']},
  {id:'l-ashrose',name:'Ash and rose',line:'Grey ash with dusty pink.',c:['#1D1A1C','#7F6B70','#F2EAE8','#D9728A','#4B4145']}
];

export const SINGLE = [
  {id:'s-bw',name:'Black and white',line:'No colour at all.',c:['#0A0A0B','#7D7D80','#F5F5F5']},
  {id:'s-blood',name:'Blood red',line:'Danger you can’t miss.',c:['#0A0A0B','#7D7D80','#F5F5F5','#E5121F']},
  {id:'s-ember',name:'Ember',line:'Hot orange, like a coal.',c:['#0A0A0B','#7D7D80','#F5F5F5','#FF5A1C']},
  {id:'s-amber',name:'Amber',line:'A warm lamp in the dark.',c:['#0A0A0B','#7D7D80','#F5F5F5','#FFA012']},
  {id:'s-gold',name:'Gold',line:'Treasure and lit windows.',c:['#0A0A0B','#7D7D80','#F5F5F5','#FFCF33']},
  {id:'s-acid',name:'Acid',line:'Poison and radiation.',c:['#0A0A0B','#7D7D80','#F5F5F5','#C6F221']},
  {id:'s-night',name:'Signal green',line:'Old screens and alarms.',c:['#0A0A0B','#7D7D80','#F5F5F5','#2FD65A']},
  {id:'s-teal',name:'Turquoise',line:'Cold and clean.',c:['#0A0A0B','#7D7D80','#F5F5F5','#14C9B8']},
  {id:'s-ice',name:'Ice',line:'Pale magic.',c:['#0A0A0B','#7D7D80','#F5F5F5','#6FD0FF']},
  {id:'s-cobalt',name:'Electric blue',line:'Power switched on.',c:['#0A0A0B','#7D7D80','#F5F5F5','#2B7BFF']},
  {id:'s-violet',name:'Violet',line:'Strange and rare.',c:['#0A0A0B','#7D7D80','#F5F5F5','#9257FF']},
  {id:'s-magenta',name:'Magenta',line:'Loud and odd.',c:['#0A0A0B','#7D7D80','#F5F5F5','#E531D6']},
  {id:'s-rose',name:'Hot pink',line:'Sweet, but sharp.',c:['#0A0A0B','#7D7D80','#F5F5F5','#FF3F8E']},
  {id:'s-terracotta',name:'Terracotta',line:'Baked clay.',c:['#0A0A0B','#7D7D80','#F5F5F5','#E0653A']}
];

/** The four menu styles, and the UI kit each one is (data/library/style.json). */
export const SKINS = {
  historic: { kit: 'gothic', label: 'Historic', line: 'Metal edges, dark cloth, carved letters' },
  scifi: { kit: 'scifi', label: 'Sci-fi', line: 'Cut corners, thin bright lines' },
  clean: { kit: 'clean', label: 'Clean', line: 'No frames, lots of space' },
  playful: { kit: 'sticker', label: 'Playful', line: 'Thick outlines, bouncy shapes' }
};
/** The nearest of the four for each of Forge's UI kits. */
export const SKIN_OF_KIT = { gothic: 'historic', storybook: 'historic', scifi: 'scifi', cyber: 'scifi', clean: 'clean', quiet: 'clean', painterly: 'clean', sticker: 'playful', arcade: 'playful', pixel: 'playful' };

/** What is on the screen while playing: [name, the kind of game it is usually for]. */
export const LAYOUTS = {
  shooter: ['First or third-person shooter', 'Fast, with a clear middle of the screen'],
  adventure: ['Open world or action RPG', 'Explore, follow quests, grow'],
  abilities: ['Hotbar, ability-driven', 'Skills on a bar, with cooldowns'],
  command: ['Command and strategy', 'Run a city, farm or army'],
  cards: ['Card game or deckbuilder', 'Hands, decks and turns'],
  turns: ['Turn-based or tactical', 'Pick each move from a list'],
  arcade: ['Minimal, arcade or platformer', 'Quick to read, few parts'],
  versus: ['Versus or fighting', 'Two sides, one winner'],
  vehicle: ['Vehicle or cockpit', 'Speed, gears and laps'],
  survival: ['In-world, survival or horror', 'Almost nothing on screen'],
  story: ['Visual novel or point-and-click', 'Talk, read and decide']
};
/** The usual layout for a kind of game (route/kinds.js): its own first, then its pack's. */
const BY_KIND = { 'looter-shooter': 'shooter', 'party-crpg': 'turns', jrpg: 'turns', 'monster-collector': 'turns', 'four-x': 'command', 'board-games': 'arcade', moba: 'abilities', 'auto-battler': 'command', mmorpg: 'abilities', 'space-sim': 'vehicle', 'arpg-loot': 'abilities', 'beat-em-up': 'versus', 'vehicle-combat': 'vehicle', detective: 'story', 'skate-extreme': 'arcade' };
const BY_PACK = { 'solo-shooter': 'shooter', 'team-shooter': 'shooter', 'battle-royale': 'shooter', 'action-rpg': 'adventure', 'action-roguelike': 'abilities', 'horror-stealth': 'survival', fighting: 'versus', 'story-rpg': 'story', 'turn-strategy': 'turns', 'rts-moba': 'command', 'tower-defence': 'command', 'shared-world': 'adventure', 'life-sim': 'adventure', 'build-sandbox': 'adventure', management: 'command', 'card-game': 'cards', racing: 'vehicle' };
/** Kinds without lives that are shown with the same few parts: a match has two scores, tricks have a combo. */
export const sortOf = (kind, pack) => (kind === 'skate-extreme' ? 'tricks' : pack === 'sports' ? 'sport' : null);
export const layoutFor = (kind, pack) => BY_KIND[kind] || BY_PACK[pack] || 'arcade';
