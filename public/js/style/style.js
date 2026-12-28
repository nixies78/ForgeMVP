/**
 * style.js - the Style merge's lookups and picture model (2026-12-07). Pure functions, no DOM.
 *
 * The Style lab's questions that the guide already asks are not asked twice: the setting picks the kind of backdrop, the
 * art style picks the look and the browser grade, the camera picks the angle and the figure, the tone picks the UI kit.
 * The picture is layered in the browser: backdrop + figure + UI kit + palette tint. See support/style-merge.md.
 */

import { lookEntry, lookList, hudList } from '../design-looks.js';
import { rolesFor, sixFromRoles, rolesOfEntry, settingGroupOf, toneFamilyOf } from './palette-logic.js';

/* ---------- merging the style data into the library's looks ---------- */

/**
 * Add the style data to the loaded library (gdd-library.js): the palettes with eight roles replace the six-colour ones of the
 * same id, the menus become the ten UI kits (the six older menu ids stay valid and map to a kit), and the minimap kinds
 * are a new collection. Safe to call once; a library with no style data is left as it is.
 */
export function mergeStyle(lib, style, paletteFile) {
  if (!lib || !lib.looks || !style) return lib;
  lib.style = style;
  const looks = lib.looks;
  const palettes = (paletteFile && paletteFile.palettes) || [];
  for (const p of palettes) {
    const roles = rolesOfEntry(p);
    looks.palettes[p.id] = { ...(looks.palettes[p.id] || {}), id: p.id, label: p.label, line: p.line, group: p.group, tags: p.tags, colors: p.colors, life: p.life, colours: sixFromRoles(roles) };
  }
  for (const [id, kit] of Object.entries(style.legacyMenus || {})) if (looks.menus[id]) looks.menus[id] = { ...looks.menus[id], legacy: true, kitId: kit };
  for (const k of style.uiKits || []) looks.menus[k.id] = { id: k.id, label: k.label, line: k.line, uefn: k.uefn, doc: k.doc, takes: k.takes, like: k.like, font: k.font, kit: true };
  looks.minimaps = Object.fromEntries((style.minimaps || []).map((m) => [m.id, m]));
  return lib;
}

/** The UI kits a creator is offered (the ten), in the kit library's order. */
export const uiKitList = (lib) => lookList(lib, 'menus').filter((m) => m.kit);
/** An older menus id (or a kit id) as a kit id. */
export function kitIdOf(lib, menus) {
  const e = lookEntry(lib, 'menus', menus);
  if (!e) return null;
  return e.kit ? e.id : e.kitId || null;
}

/* ---------- the place, when it was picked from the 50 tested settings ---------- */

/** Tested settings with no place of their own in the guide's library, or where the first one is a poor picture: the nearest place. */
const NEAR_PLACE = {
  'cartoon-mascot-world': 'sky-islands', 'early-1900s-city': 'victorian-streets', 'retro-small-town': 'suburbs', 'military-warzone': 'scrapyard', 'lost-ruins': 'greece-and-rome',
  'campaign-map': 'medieval-fantasy', 'creature-region': 'countryside-farm', 'moba-lane-arena': 'dark-forest', 'near-future-battlefield': 'scrapyard'
};
/** These say more in the creator's words than in the list: a bedroom full of toys, a track through a neon city. */
const BY_WORDS = {
  'home-and-interiors': (words) => (PLAYROOM.test(words) ? 'toy-box' : 'suburbs'),
  'racetrack-and-road': (words) => (/\b(neon|cyber\w*|futur\w*)\b/i.test(words) ? 'neon-city' : /\b(desert|canyon|dunes?)\b/i.test(words) ? 'desert' : /\b(beach|island|jungle)\b/i.test(words) ? 'tropical-island' : 'city-centre')
};
const PLAYROOM = /\b(toys?|dolls?|bed ?rooms?|nursery|play ?rooms?|child|kids?)\b/i;

/** The record with a library place on it, so its pictures and its colours suit a tested setting that has none ("your own"). */
export function placedRecord(lib, record) {
  const w = lib && lib.worldLists && lib.worldLists.settings ? lib.worldLists.settings[record.worldSetting] : null;
  if (w && BY_WORDS[w.id]) return { ...record, setting: BY_WORDS[w.id](`${record.worldText || ''} ${record.playText || ''} ${record.castText || ''}`) };
  if (!w || (record.setting && !['your-own', 'not-sure-yet'].includes(record.setting))) return record;
  const id = NEAR_PLACE[w.id] || w.place || (w.places || [])[0];
  return id ? { ...record, setting: id } : record;
}

/* ---------- the UI kit that fits ---------- */

const KIT_BY_STYLE = {
  'pixel-art': 'pixel', 'pixel-sprites-3d': 'pixel', 'nineties-3d': 'pixel', 'early-2000s-3d': 'pixel', 'old-tv-vhs': 'pixel',
  'dark-storybook': 'gothic', painterly: 'painterly', 'storybook-watercolour': 'painterly', 'hand-painted': 'storybook',
  'bright-and-bold': 'arcade', 'cel-shaded-toon': 'sticker', anime: 'sticker', 'comic-book': 'sticker', 'toy-plastic': 'sticker', clay: 'sticker', 'paper-card': 'sticker', 'cosy-toy-box': 'sticker',
  'neon-night': 'cyber', photoreal: 'quiet', grounded: 'quiet', cinematic: 'quiet',
  'low-poly': 'clean', 'blocky-voxel': 'clean', 'clean-minimal': 'clean', 'flat-shapes': 'clean', 'black-and-white': 'quiet', 'two-three-colours': 'clean', 'hand-drawn': 'painterly'
};
const DARK_TONES = ['dark-and-tense'];
const KIT_BY_GROUP = { history: 'storybook', fantasy: 'storybook', spooky: 'gothic', 'sci-fi': 'scifi', 'modern-day': 'clean', industrial: 'clean', 'toy-sized': 'sticker', arenas: 'clean', nature: 'painterly' };

/** The UI kit that suits the art style, the setting and the tone (the Style lab's suggestion rules, rewritten for the guide's answers). */
export function uiKitGuess(lib, record) {
  const group = settingGroupOf(lib, record.setting);
  const family = toneFamilyOf(lib, record.tone);
  const style = record.artStyle;
  if (style === 'photoreal' || style === 'grounded' || style === 'cinematic') {
    if (['history', 'spooky', 'fantasy'].includes(group) && DARK_TONES.includes(family)) return 'gothic';
    return 'quiet';
  }
  if (KIT_BY_STYLE[style] && !['nature', 'arenas', 'modern-day', 'industrial'].includes(group) && ['pixel', 'gothic', 'cyber', 'arcade', 'painterly'].includes(KIT_BY_STYLE[style])) return KIT_BY_STYLE[style];
  if (group === 'sci-fi' && ['neon-city', 'future-city'].includes(record.setting)) return 'cyber';
  if (group === 'sci-fi' && family === 'funny-and-wild') return 'sticker';
  if (group === 'spooky' || (group === 'history' && DARK_TONES.includes(family))) return 'gothic';
  if (KIT_BY_STYLE[style] && !(style === 'bright-and-bold' && group !== 'modern-day' && group !== 'arenas' && group !== 'nature')) return KIT_BY_STYLE[style];
  return KIT_BY_GROUP[group] || KIT_BY_STYLE[style] || 'clean';
}

/** The minimap kind that suits the game (category), as a starting guess. */
export function minimapGuess(lib, record) {
  const first = String(record.gameTypeKey || '').split('_')[0];
  if (first === 'combat' || first === 'sports') return first === 'sports' ? 'circle' : 'square';
  if (first === 'adventure') return 'compass';
  if (first === 'party') return 'fullmap';
  if (first === 'survival') return 'circle';
  if (first === 'strategy') return 'fullmap';
  return 'circle';
}

/* ---------- the picture: which backdrop, which figure, which grade ---------- */

/** The pictured look (one of the six) and the browser grade for an art style. A real brand uses the Fortnite look. */
export function lookRecipe(style, artStyle) {
  return (style.styleLook || {})[artStyle] || style.styleLook['bright-and-bold'];
}

/**
 * Everything the scene panel needs for a record: which backdrop and figure files, the grade, the light, the colours, the HUD.
 * `manifest` is public/scenes/manifest.json ({ scenes: ['look/angle/kind'], figures: ['look/cam'] }); a picture that does not
 * exist yet falls back to the same kind in the nearest look, then to the nearest kind that has the angle, so nothing is blank.
 */
export function sceneModel(lib, record, manifest) {
  const style = lib && lib.style;
  if (!style) return null;
  const man = manifest || { scenes: [], figures: [] };
  const scenes = new Set(man.scenes || []);
  const figures = new Set(man.figures || []);
  const recipe = lookRecipe(style, record.artStyle);
  const view = style.cameraView[record.camera] || style.cameraView['over-the-shoulder'];
  const kind0 = style.settingKind[record.setting] || 'countryside';
  const kindFor = (angle) => (angle === 'eye' || style.fullKinds.includes(kind0) ? kind0 : style.nearKind[kind0] || 'countryside');
  const kind = kindFor(view.angle);
  const looks = [recipe.look, ...(style.looks[recipe.look] ? style.looks[recipe.look].near : [])];
  let found = null;
  const tryKey = (look, angle, k) => (scenes.has(`${look}/${angle}/${k}`) ? { look, angle, kind: k } : null);
  for (const look of looks) found = found || tryKey(look, view.angle, kind);
  for (const look of looks) found = found || tryKey(look, view.angle, style.nearKind[kind] || kind);
  for (const look of looks) found = found || tryKey(look, view.angle, 'countryside');
  for (const look of looks) found = found || tryKey(look, 'eye', kind0);
  found = found || (man.scenes && man.scenes[0] ? (([l, a, k]) => ({ look: l, angle: a, kind: k }))(man.scenes[0].split('/')) : null);
  const exact = Boolean(found && found.look === recipe.look && found.angle === view.angle && found.kind === kind0);
  let figure = null;
  if (view.figure) for (const look of looks) if (!figure && figures.has(`${look}/${view.figure}`)) figure = { look, cam: view.figure };
  const light = style.lightGrade[record.light] || style.lightGrade['bright-midday'];
  const roles = rolesFor(lib, record, null);
  const els = [...new Set(hudList(record.hudContents).map((id) => style.hudMap[id]).filter(Boolean))];
  const stats = hudList(record.hudContents).filter((id) => style.statChips[id]);
  const minimap = hudList(record.hudContents).includes('minimap') ? record.minimap || minimapGuess(lib, record) : 'none';
  return {
    backdrop: found ? `/scenes/${found.look}/${found.angle}/${found.kind}.webp` : null,
    exact, wantedKind: kind0, kind, angle: view.angle, look: recipe.look, found,
    figure: figure ? `/figures/${figure.look}/${figure.cam}.webp` : null, figureCam: view.figure,
    recipe, light, fog: (style.fogGrade || {})[record.fog] || 0, roles,
    kit: kitIdOf(lib, record.menus) || uiKitGuess(lib, record),
    els, stats, minimap, camera: record.camera, shape: 'between',
    combat: ['combat', 'survival'].includes(String(record.gameTypeKey || '').split('_')[0])
  };
}
