// Writes public/data/library/style.json: the hidden lookup tables of the Style merge (setting -> backdrop kind,
// style -> look and filter recipe, camera -> angle and figure, light -> grade, the ten UI kits, the minimap kinds).
// Run: node tools/build-style-data.mjs   (the file is committed; this is its source, so edit here and rerun).
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const KL = require('../public/js/style/kit/kitlib.js');
globalThis.KitLib = KL;
require('../public/js/style/kit/kits-a.js');
require('../public/js/style/kit/kits-b.js');

const kinds = {
  'modern-town': 'Modern town', 'tropical-island': 'Tropical island', 'forest-jungle': 'Forest and jungle', 'desert-ruins': 'Desert and ruins',
  'snow-mountain': 'Snow and mountains', underwater: 'Underwater', countryside: 'Countryside', 'castle-keep': 'Castle and keep',
  'ancient-ruins': 'Ancient ruins', 'dungeon-cave': 'Dungeon and cave', 'sky-islands': 'Sky islands', 'space-station': 'Space station',
  'neon-city': 'Neon city', 'alien-planet': 'Alien planet', 'haunted-place': 'Haunted place', 'industrial-yard': 'Industrial yard',
  'harbour-docks': 'Harbour and docks', 'toy-world': 'Toy world', 'candy-circus': 'Candy and circus', 'abstract-arena': 'Abstract arena'
};
const settingKind = {
  suburbs: 'modern-town', 'city-centre': 'modern-town', 'shopping-mall': 'modern-town', school: 'modern-town', 'office-tower': 'modern-town', hospital: 'modern-town', 'beach-town': 'tropical-island', 'sports-stadium': 'modern-town', prison: 'industrial-yard',
  jungle: 'forest-jungle', desert: 'desert-ruins', arctic: 'snow-mountain', underwater: 'underwater', 'tropical-island': 'tropical-island', mountains: 'snow-mountain', volcano: 'snow-mountain', 'countryside-farm': 'countryside', swamp: 'forest-jungle', 'dinosaur-valley': 'forest-jungle',
  'classic-island': 'tropical-island', 'sky-platforms': 'sky-islands', 'training-grid': 'abstract-arena', 'party-course': 'candy-circus', 'game-show': 'abstract-arena', 'retro-arcade': 'abstract-arena',
  'medieval-fantasy': 'castle-keep', 'fairy-tale': 'forest-jungle', 'magic-school': 'castle-keep', 'dragons-mountain': 'snow-mountain', 'sky-islands': 'sky-islands', 'mount-olympus': 'ancient-ruins', 'underground-kingdom': 'dungeon-cave', underworld: 'dungeon-cave',
  'space-station': 'space-station', 'neon-city': 'neon-city', 'future-city': 'neon-city', 'alien-planet': 'alien-planet', spaceship: 'space-station', 'moon-base': 'alien-planet', 'secret-lab': 'space-station', 'robot-world': 'space-station',
  'haunted-house': 'haunted-place', graveyard: 'haunted-place', 'vampire-castle': 'castle-keep', 'zombie-town': 'modern-town', 'dark-forest': 'forest-jungle', 'abandoned-fairground': 'haunted-place', 'endless-corridors': 'dungeon-cave', wasteland: 'desert-ruins',
  'stone-age': 'ancient-ruins', 'ancient-egypt': 'desert-ruins', 'greece-and-rome': 'ancient-ruins', vikings: 'snow-mountain', 'feudal-japan': 'castle-keep', pirates: 'harbour-docks', 'wild-west': 'desert-ruins', 'victorian-streets': 'modern-town',
  factory: 'industrial-yard', docks: 'harbour-docks', 'power-plant': 'industrial-yard', 'oil-rig': 'harbour-docks', mine: 'dungeon-cave', scrapyard: 'industrial-yard', 'building-site': 'industrial-yard',
  'toy-box': 'toy-world', 'giant-kitchen': 'toy-world', 'bug-size-garden': 'countryside', 'candy-land': 'candy-circus', circus: 'candy-circus', 'board-game': 'toy-world', 'theme-park': 'candy-circus',
  'not-sure-yet': 'countryside', 'your-own': 'countryside'
};
/* The kinds that have all four angles; every other kind borrows the nearest of these for the raised, top and side views. */
const fullKinds = ['modern-town', 'tropical-island', 'forest-jungle', 'desert-ruins', 'snow-mountain', 'countryside', 'castle-keep', 'dungeon-cave', 'space-station', 'industrial-yard'];
const nearKind = {
  underwater: 'tropical-island', 'ancient-ruins': 'desert-ruins', 'sky-islands': 'tropical-island', 'neon-city': 'modern-town', 'alien-planet': 'desert-ruins',
  'haunted-place': 'castle-keep', 'harbour-docks': 'industrial-yard', 'toy-world': 'countryside', 'candy-circus': 'countryside', 'abstract-arena': 'space-station'
};
const looks = {
  real: { label: 'Real', near: ['stylised', 'toon', 'lowpoly', 'handmade', 'retro'] },
  stylised: { label: 'Stylised 3D', near: ['toon', 'handmade', 'lowpoly', 'real', 'retro'] },
  toon: { label: 'Cartoon and drawn', near: ['stylised', 'handmade', 'lowpoly', 'retro', 'real'] },
  lowpoly: { label: 'Blocky and low-poly', near: ['stylised', 'toon', 'retro', 'handmade', 'real'] },
  retro: { label: 'Retro and pixel', near: ['lowpoly', 'toon', 'stylised', 'handmade', 'real'] },
  handmade: { label: 'Handmade and bold colour', near: ['stylised', 'toon', 'lowpoly', 'retro', 'real'] }
};
/* style -> which of the six pictured looks it borrows, and the browser grade on top (css filter; pix = draw at this width then scale up; scan = scan lines) */
const f = (look, css, extra = {}) => ({ look, css, ...extra });
const styleLook = {
  photoreal: f('real', 'contrast(1.05) saturate(.95)'),
  grounded: f('real', 'saturate(.62) contrast(1.12) brightness(.92)'),
  cinematic: f('real', 'contrast(1.18) saturate(.9) brightness(.92)', { bars: true }),
  'bright-and-bold': f('stylised', 'saturate(1.12)'),
  'hand-painted': f('stylised', 'saturate(1.05) contrast(.96) sepia(.08)'),
  'cosy-toy-box': f('stylised', 'saturate(1.18) brightness(1.05) contrast(1.02)'),
  'dark-storybook': f('stylised', 'saturate(.55) contrast(1.2) brightness(.74) sepia(.2)'),
  'cel-shaded-toon': f('toon', 'saturate(1.3) contrast(1.15)'),
  anime: f('toon', 'saturate(1.22) contrast(1.08) brightness(1.04)'),
  'comic-book': f('toon', 'saturate(1.3) contrast(1.4)', { halftone: true }),
  painterly: f('toon', 'saturate(1.05) contrast(.94) sepia(.12) blur(.4px)'),
  'hand-drawn': f('toon', 'saturate(.8) contrast(1.1) sepia(.15)'),
  'storybook-watercolour': f('toon', 'saturate(.8) contrast(.88) brightness(1.08) sepia(.12) blur(.5px)'),
  'flat-shapes': f('toon', 'saturate(1.3) contrast(.9) brightness(1.05)'),
  'low-poly': f('lowpoly', 'saturate(1.12) contrast(1.05)'),
  'blocky-voxel': f('lowpoly', 'saturate(1.15) contrast(1.1)', { pix: 420 }),
  'clean-minimal': f('lowpoly', 'saturate(.7) contrast(.95) brightness(1.08)'),
  'nineties-3d': f('retro', 'saturate(1.15) contrast(1.15)', { pix: 340 }),
  'early-2000s-3d': f('retro', 'saturate(1.1) contrast(1.05)', { pix: 620 }),
  'old-tv-vhs': f('retro', 'saturate(.8) contrast(1.1) sepia(.15)', { pix: 340, scan: true }),
  'pixel-art': f('retro', 'saturate(1.25) contrast(1.2)', { pix: 200 }),
  'pixel-sprites-3d': f('retro', 'saturate(1.2) contrast(1.15)', { pix: 280 }),
  clay: f('handmade', 'saturate(1.08) sepia(.12)'),
  'paper-card': f('handmade', 'saturate(.9) contrast(.95) brightness(1.06) sepia(.1)'),
  'toy-plastic': f('handmade', 'saturate(1.35) brightness(1.06) contrast(1.05)'),
  'black-and-white': f('stylised', 'grayscale(1) contrast(1.4) brightness(.92)'),
  'two-three-colours': f('toon', 'saturate(1.5) contrast(1.5)', { pix: 520 }),
  'neon-night': f('stylised', 'hue-rotate(-30deg) saturate(1.6) brightness(.7) contrast(1.2)')
};
/* camera -> which backdrop angle, which figure */
const cameraView = {
  'first-person': { angle: 'eye', figure: 'fp' },
  'over-the-shoulder': { angle: 'eye', figure: 'third' },
  'top-down': { angle: 'top', figure: 'top' },
  isometric: { angle: 'raised', figure: 'iso' },
  'side-on': { angle: 'side', figure: 'side' },
  fixed: { angle: 'raised', figure: 'iso' },
  'no-character': { angle: 'eye', figure: null }
};
/* light -> grade on the backdrop and a colour wash over it */
const lightGrade = {
  'bright-midday': { css: '', wash: null },
  'golden-hour': { css: 'brightness(.98) saturate(1.1)', wash: 'rgba(255,150,50,.2)' },
  overcast: { css: 'saturate(.8) brightness(.95)', wash: 'rgba(150,165,185,.18)' },
  dusk: { css: 'brightness(.8) saturate(1.05)', wash: 'rgba(110,60,150,.3)' },
  'moonlit-night': { css: 'brightness(.52) saturate(.75)', wash: 'rgba(20,40,120,.42)' },
  'neon-night': { css: 'brightness(.5) saturate(1.3)', wash: 'rgba(170,0,255,.3)' },
  'lamps-only': { css: 'brightness(.4) saturate(.9)', wash: 'rgba(255,140,40,.22)', vignette: true },
  'pitch-dark': { css: 'brightness(.2) saturate(.6)', wash: 'rgba(0,0,10,.4)', vignette: true }
};
const fogGrade = { none: 0, light: 0.14, heavy: 0.34 };

/* the ten UI kits (code drawn over the picture; the kit pack is built in the browser) */
const ready = { arcade: 'ready' };
const kitDoc = {
  gothic: 'Etched dark frames with thorny corners, thin blood-red bars and a round compass, built as custom widgets in Verse UI.',
  storybook: 'Parchment panels in wood and brass frames with scroll-shaped menus, built as custom widgets in Verse UI.',
  painterly: 'Almost no frames: hearts, a stamina ring and ink-brush icons, built as custom widgets in Verse UI.',
  quiet: 'Hairline bars and a compass strip with no boxes, built as custom widgets in Verse UI.',
  arcade: "Fortnite's own interface: nothing to build, leave the HUD as it is.",
  scifi: 'Angled glowing frames, slanted bars and hexagon slots, built as custom widgets in Verse UI.',
  cyber: 'Notched neon frames with scan lines and terminal menus, built as custom widgets in Verse UI.',
  sticker: 'Fat white outlines, bubbly shapes and chunky type, built as custom widgets in Verse UI.',
  pixel: 'Pixel-art frames, hearts and menus on a blocky grid, built as custom widgets in Verse UI.',
  clean: 'Plain flat panels and simple type, built as custom widgets in Verse UI.'
};
const uiKits = KL.order.map((id) => {
  const k = KL.kits[id];
  return {
    id, label: k.label, line: k.line, like: k.like || [], uefn: ready[id] || 'custom',
    doc: kitDoc[id], takes: id === 'arcade' ? '' : 'The parts come in the UI kit pack (SVG and PNG with masks); each is still built into Verse UI by hand or over the UEFN MCP.',
    font: k.font && k.font.note
  };
});
const legacyMenus = { 'fortnite-own': 'arcade', 'clean-flat': 'clean', 'chunky-playful': 'sticker', themed: 'storybook', 'in-world': 'quiet', 'retro-pixel': 'pixel' };

const minimaps = [
  { id: 'none', label: 'No map', line: 'Players learn the world by looking; use landmarks.', uefn: 'ready', doc: 'No map on screen: players find their way by landmarks.' },
  { id: 'circle', label: 'Corner circle', line: 'A round minimap in the top corner that turns with the player.', uefn: 'ready', doc: "A round minimap in the corner (the HUD Controller's built-in minimap)." },
  { id: 'square', label: 'Corner square', line: 'A square minimap in the top corner.', uefn: 'ready', doc: 'A square minimap in the corner (the HUD Controller built-in minimap).' },
  { id: 'compass', label: 'Compass strip', line: 'A strip across the top showing direction and marker distances.', uefn: 'custom', doc: 'A compass strip across the top, drawn as a custom widget in Verse UI.' },
  { id: 'fullmap', label: 'Full map on a key', line: 'No map on screen; a full-screen map opens on a button.', uefn: 'custom', doc: 'A full-screen map that opens on a button, drawn as a custom widget in Verse UI.' }
];
/* the guide's HUD element ids -> what the kit drawing shows (the kit code knows health, ammo, objective, timer, abilities, prompts) */
const hudMap = { health: 'health', shields: 'health', 'ammo-items': 'ammo', minimap: 'minimap', timer: 'timer', 'objective-marker': 'objective', progress: 'objective', 'interaction-prompts': 'prompts' };
/* the stat chips the kit code does not draw; the scene panel draws them with the kit's own strip part */
const statChips = {
  score: ['Score', '1,250'], 'team-scores': ['Teams', '3 : 2'], round: ['Round', '2 / 5'], 'players-left': ['Left', '12'], money: ['Gems', '480'],
  level: ['Level', '7'], 'lap-position': ['Lap', '2/3 · 1st'], speed: ['Speed', '142'], wave: ['Wave', '4'], 'personal-best': ['Best', '1:12.4']
};

const out = { _note: 'Hidden lookup tables for the Style merge (2026-12-07). Generated by tools/build-style-data.mjs: edit that file and rerun it.', kinds, settingKind, fullKinds, nearKind, looks, styleLook, cameraView, lightGrade, fogGrade, uiKits, legacyMenus, minimaps, hudMap, statChips };
fs.writeFileSync(new URL('../public/data/library/style.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log('style.json written:', Object.keys(settingKind).length, 'settings,', uiKits.length, 'kits');
