// Title fonts: free Google Fonts (SIL Open Font License, fine for commercial use), grouped by mood.
// The first font in each set is the one "Auto" picks.
// Only thick faces: thin ones (Monoton, MedievalSharp, light Orbitron/Cinzel) don't read as a big title.
export const FONT_SETS = {
  Bold:    ['Luckiest Guy', 'Bangers', 'Lilita One', 'Titan One'],
  Spooky:  ['Creepster', 'Butcherman', 'Eater'],
  Cute:    ['Chewy', 'Fredoka', 'Baloo 2', 'Sniglet'],
  'Sci-fi': ['Russo One', 'Audiowide', 'Orbitron'],
  Neon:    ['Bungee', 'Tilt Warp', 'Press Start 2P'],
  Action:  ['Black Ops One', 'Bungee', 'Russo One'],
  Fantasy: ['Cinzel Decorative', 'Uncial Antiqua'],
  Pirate:  ['Germania One', 'Titan One', 'Grenze Gotisch', 'Pirata One'], // blackletter is hard to read at a glance, so it's never the Auto pick
  Western: ['Rye'],
  Cinematic: ['Anton', 'Bebas Neue'], // Grand and serious: heavy, condensed, film-poster style, no cartoon bounce
  Street:  ['Bungee', 'Rubik Glitch', 'Permanent Marker'], // Auto picks the first font of a set, so hard-to-read faces (glitch, drip, blackletter) never go first
};
// Heaviest weight for fonts that come in several (the title asks for 900; the browser uses the nearest loaded).
const HEAVY = { Fredoka: 700, 'Baloo 2': 800, Sniglet: 800, Orbitron: 900, 'Cinzel Decorative': 900, 'Grenze Gotisch': 900 };
export const FONTS_CSS = 'https://fonts.googleapis.com/css2?' + [...new Set(Object.values(FONT_SETS).flat())]
  .map(f => 'family=' + f.replace(/ /g, '+') + (HEAVY[f] ? ':wght@' + HEAVY[f] : '')).join('&') + '&display=swap';

// Theme → font set. The hook wins when it sets a strong mood (cute/cosy/gentle, creeping/tense).
const FLAVOUR_SET = {
  Vampires: 'Spooky', 'Haunted house': 'Spooky', Zombies: 'Spooky', 'The Walking Dead': 'Spooky',
  'Toy box': 'Cute', 'Fall Guys': 'Cute', Kitchen: 'Cute', LEGO: 'Bold',
  'Sci-fi future': 'Sci-fi', 'Space station': 'Sci-fi', 'Star Wars': 'Sci-fi',
  'Neon city': 'Neon', 'K-Pop Demon Hunters': 'Neon', Cyberpunk: 'Street',
  'Medieval fantasy': 'Fantasy', 'Fairy tale': 'Fantasy', 'Ancient Egypt': 'Fantasy',
  Pirates: 'Pirate', 'Wild West': 'Western',
  Superheroes: 'Action', Ninjas: 'Action', TMNT: 'Action', Prison: 'Action', 'Squid Game': 'Action', 'After the end': 'Action',
};
const HOOK_SET = {
  'Cute on the surface': 'Cute', 'Cosy and unhurried': 'Cute', "Gentle — you can't really lose": 'Cute',
  'Slow and creeping': 'Spooky', 'Tense, then sudden': 'Spooky',
  'Grand and serious': 'Cinematic',
};
export const fontSetFor = (flavour, hook) => HOOK_SET[hook] || FLAVOUR_SET[flavour] || 'Bold';
export const autoFont = (flavour, hook) => FONT_SETS[fontSetFor(flavour, hook)][0];
export const fontStack = f => `"${f}", "Luckiest Guy", Impact, "Arial Black", sans-serif`;
// <option> list grouped by set, for a <select>.
export const fontOptions = (selected, auto) => `<option value="">Auto (${auto})</option>` + Object.entries(FONT_SETS)
  .map(([set, fs]) => `<optgroup label="${set}">${fs.map(f => `<option ${f === selected ? 'selected' : ''}>${f}</option>`).join('')}</optgroup>`).join('');
// Load the stylesheet once.
export function loadFonts() {
  if (document.querySelector('link[data-title-fonts]')) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS_CSS; l.dataset.titleFonts = '1';
  document.head.appendChild(l);
}
