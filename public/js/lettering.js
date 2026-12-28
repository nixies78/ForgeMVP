/**
 * lettering.js - the lettering a game can use (2026-12-28, Edward: "maybe the lettering ... and some of the stylistic choices"). Pure: no DOM.
 *
 * Each is a pair: one face for the title and the buttons, one for everything else. Every face is on Google Fonts under the SIL Open Font
 * License (checked 28 December 2026 in the google/fonts repository), so it is free to use in a game that is sold. The faces are loaded from
 * Google when the page shows them; nothing is copied here.
 *
 * finish: how the title is drawn on the mock-ups: 'plain', 'pop' (thick edge and a drop), 'glow' or 'cut' (a thin edge, like metal or stone).
 */

export const LETTERING_LICENCE = 'SIL Open Font License';

const pair = (id, label, title, text, finish, suits, more = {}) => ({ id, label, title, text, finish, suits, size: 1, caps: false, weight: 400, textWeight: 600, ...more });

/** suits: UI kits, art styles, tone families, world settings and packs, all in one list of ids. */
export const LETTERING = [
  pair('round-friendly', 'Round and friendly', 'Fredoka', 'Nunito', 'pop', ['sticker', 'clean', 'calm-and-friendly', 'cosy-toy-box', 'clay', 'toy-plastic', 'toy-and-candy-land', 'home-and-interiors', 'countryside-village', 'board-puzzle', 'life-sim'], { weight: 700, textWeight: 700 }),
  pair('chunky-cartoon', 'Chunky cartoon', 'Lilita One', 'Nunito', 'pop', ['sticker', 'arcade', 'funny-and-wild', 'bright-and-bold', 'cel-shaded-toon', 'toy-plastic', 'cartoon-mascot-world', 'ugc-hub-and-obby', 'platformer', 'party', 'tropical-island'], { textWeight: 700 }),
  pair('comic-book', 'Comic book', 'Bangers', 'Comic Neue', 'pop', ['arcade', 'comic-book', 'anime', 'funny-and-wild', 'fast-and-testing', 'cel-shaded-toon', 'fighting', 'party', 'modern-city'], { size: 1.1, textWeight: 700 }),
  pair('hand-written', 'Written by hand', 'Patrick Hand', 'Patrick Hand', 'plain', ['painterly', 'hand-drawn', 'paper-card', 'storybook-watercolour', 'calm-and-friendly', 'school-campus', 'micro-animal-kingdom', 'home-and-interiors'], { size: 1.08, textWeight: 400 }),
  pair('storybook', 'Old storybook', 'Uncial Antiqua', 'Alegreya Sans', 'plain', ['storybook', 'painterly', 'hand-painted', 'dark-storybook', 'storybook-fairytale', 'medieval-fantasy', 'open-fantasy-world', 'viking-norse', 'big-and-curious'], { textWeight: 500 }),
  pair('carved-stone', 'Carved in stone', 'Cinzel', 'EB Garamond', 'cut', ['storybook', 'gothic', 'quiet', 'medieval-fantasy', 'dark-gothic-fantasy', 'ancient-classical', 'lost-ruins', 'big-and-curious', 'action-rpg', 'hellscape', 'underground-kingdom', 'story-rpg'], { weight: 800, caps: true, size: 0.92 }),
  pair('horror-poster', 'Horror poster', 'Creepster', 'Alegreya Sans', 'glow', ['gothic', 'dark-and-tense', 'dark-storybook', 'horror-stealth', 'gothic-mansion', 'hellscape', 'post-apocalypse', 'dark-gothic-fantasy'], { size: 1.1, textWeight: 500 }),
  pair('quiet-novel', 'Quiet and serious', 'Lora', 'Lora', 'plain', ['quiet', 'painterly', 'photoreal', 'grounded', 'puzzle-adventure', 'dark-and-tense', 'gothic-mansion', 'early-1900s-city', 'story-rpg', 'black-and-white'], { weight: 700, size: 0.95, textWeight: 500 }),
  pair('film-poster', 'Film poster', 'Bebas Neue', 'Inter', 'plain', ['quiet', 'clean', 'cinematic', 'photoreal', 'grounded', 'modern-city', 'dark-and-tense', 'solo-shooter', 'post-apocalypse', 'wilderness', 'arctic-frozen', 'desert-and-badlands'], { caps: true, size: 1.12, textWeight: 500 }),
  pair('match-day', 'Loud and sporty', 'Anton', 'Inter', 'plain', ['arcade', 'clean', 'fast-and-testing', 'stadium-and-arena', 'racetrack-and-road', 'sports', 'racing', 'competitive-arena-map', 'team-shooter'], { caps: true, slant: true }),
  pair('tough-technical', 'Tough and technical', 'Russo One', 'Rajdhani', 'cut', ['scifi', 'clean', 'military-warzone', 'near-future-battlefield', 'industrial-outdoors', 'team-shooter', 'battle-royale', 'solo-shooter', 'institutional-facility', 'rts-moba', 'low-poly'], { caps: true, size: 0.95 }),
  pair('space-age', 'Space age', 'Orbitron', 'Exo 2', 'glow', ['scifi', 'cyber', 'spaceship-and-station', 'alien-planet', 'digital-cyberspace', 'bright-future-city', 'abstract-geometric', 'neon-night'], { weight: 900, caps: true, size: 0.82 }),
  pair('neon-sign', 'Neon sign', 'Audiowide', 'Chakra Petch', 'glow', ['cyber', 'neon-night', 'near-future-neon-city', 'racing', 'rhythm', 'digital-cyberspace', 'fast-and-testing'], { size: 0.86 }),
  pair('old-arcade', 'Old arcade', 'Press Start 2P', 'VT323', 'cut', ['pixel', 'pixel-art', 'pixel-sprites-3d', 'nineties-3d', 'old-tv-vhs', 'early-2000s-3d', 'digital-cyberspace'], { size: 0.62, textSize: 1.25, textWeight: 400 }),
  pair('wild-west', 'Wild West', 'Rye', 'Lora', 'plain', ['wild-west', 'desert-and-badlands', 'age-of-sail', 'industrial-steampunk'], { size: 0.92, only: ['wild-west', 'desert-and-badlands', 'age-of-sail', 'industrial-steampunk'] }),
  pair('old-cinema', 'Old cinema', 'Limelight', 'Lora', 'plain', ['early-1900s-city', 'retro-small-town', 'entertainment-venue', 'black-and-white', 'old-tv-vhs'], { size: 0.92, only: ['early-1900s-city', 'retro-small-town', 'entertainment-venue', 'black-and-white', 'old-tv-vhs'] })
];

export const letteringById = (id) => LETTERING.find((x) => x.id === id) || null;

/** How many the page shows before "See all". */
export const LETTERING_SHOWN = 5;

/** The pairs for a game, best first. `facts`: { kit, artStyle, family, setting, pack, age }. The place and the art style count for most. */
export function rankLettering(facts) {
  const f = facts || {};
  const score = (x) => {
    if (x.only && ![f.setting, f.artStyle].some((id) => x.only.includes(id))) return -5;
    if (x.id === 'horror-poster' && (f.age && f.age <= 7)) return -4;
    let s = 0;
    if (x.suits.includes(f.setting)) s += 3;
    if (x.suits.includes(f.artStyle)) s += 3;
    if (x.suits.includes(f.kit)) s += 2;
    if (x.suits.includes(f.family)) s += 2;
    if (x.suits.includes(f.pack)) s += 1.5;
    return s;
  };
  return LETTERING.map((x, i) => ({ x, i, s: score(x) })).sort((a, b) => b.s - a.s || a.i - b.i).map((r) => r.x);
}

/** A CSS font stack. Single quotes: it goes inside style="...". */
export const fontStack = (family) => `'${family}', ${/Lora|Garamond|Cinzel|Uncial|Rye|Limelight/.test(family) ? 'Georgia, serif' : 'Arial, sans-serif'}`;

/** What the kit code needs to draw with a pair (public/js/style/kit/kitview.js, m.lettering). */
export const letteringStyle = (x) => (x ? {
  id: x.id, title: fontStack(x.title), text: fontStack(x.text), weight: x.weight, textWeight: x.textWeight, size: x.size, textSize: x.textSize || 1,
  caps: x.caps, slant: Boolean(x.slant), finish: x.finish
} : null);

/** The Google Fonts stylesheet for some pairs. Inter is already here. */
export function letteringCss(pairs) {
  const want = new Map();
  for (const x of pairs) for (const [family, weights] of [[x.title, [x.weight]], [x.text, [x.textWeight, 700]]]) {
    if (family === 'Inter') continue;
    const set = want.get(family) || new Set();
    if (ONE_WEIGHT.has(family)) set.add(400); else weights.forEach((w) => set.add(w));
    want.set(family, set);
  }
  if (!want.size) return null;
  return `https://fonts.googleapis.com/css2?${[...want].map(([family, set]) => `family=${family.replace(/ /g, '+')}${ONE_WEIGHT.has(family) ? '' : `:wght@${[...set].sort((a, b) => a - b).join(';')}`}`).join('&')}&display=swap`;
}
const ONE_WEIGHT = new Set(['Lilita One', 'Bangers', 'Patrick Hand', 'Uncial Antiqua', 'Creepster', 'Bebas Neue', 'Anton', 'Russo One', 'Audiowide', 'Press Start 2P', 'VT323', 'Rye', 'Limelight']);

/** The document's list of typefaces, as the content library gives them for a place. */
export const letteringFonts = (x) => [
  { voice: 'titles and buttons', font: x.id, family: x.title, licence: 'OFL-1.1', why: `${x.label}: the lettering you picked.`, rule: 'The title screen, headings and buttons, set large.' },
  ...(x.text === x.title ? [] : [{ voice: 'everything else', font: x.id, family: x.text, licence: 'OFL-1.1', why: 'Easy to read when it is small, beside the title face.', rule: 'The HUD, menus and messages.' }])
];

/** One line for the design document. */
export const letteringLine = (x) => (x.title === x.text
  ? `${x.label}: ${x.title} for everything. Free to use in a game (${LETTERING_LICENCE}).`
  : `${x.label}: ${x.title} for the title and buttons, ${x.text} for the rest. Free to use in a game (${LETTERING_LICENCE}).`);
