/**
 * model.js - everything the look pages show for one game: the colour range, the palettes and which one suits it, the menu style, the layout
 * and the example screens. Pure: no DOM, nothing is saved here (guide/look-walk.js does that).
 */
import { C } from './colour.js';
import { LAYOUTS, LIMITED, RANGES, SINGLE, SKINS, SKIN_OF_KIT, STYLE_RANGE, layoutFor } from './lists.js';
import { parseOwn, rolesOfEntry, toneFamilyOf } from '../style/palette-logic.js';
import { sceneModel } from '../style/style.js';
import { letteringById } from '../lettering.js';
import { kindOf } from '../route/v2-route.js';
import { ratingOf } from '../age-rating.js';

const BLANK = SINGLE[0].c;
const full = new WeakMap();
/** Forge's own palettes as lists of five. Worked out once. */
export function fullPalettes(lib) {
  const P = lib.looks.palettes;
  if (!full.has(P)) full.set(P, Object.values(P).filter((p) => p.colors).map((p) => C.fromForge({ id: p.id, name: p.label, line: p.line, c: rolesOfEntry(p) })));
  return full.get(P);
}
export const palettesOf = (lib, range) => (range === 'full' ? fullPalettes(lib) : range === 'single' ? SINGLE : [...LIMITED, ...fullPalettes(lib)]);

export const usualRange = (artStyle) => STYLE_RANGE[artStyle] || 'limited';
export const rangeOf = (walk, artStyle) => (RANGES[(walk.pal || {}).range] ? walk.pal.range : usualRange(artStyle));

const lead = (p, range) => C.labOf(range === 'single' ? p.c[3] || p.c[1] : p.c[1]);
const apart = (a, b) => Math.hypot(a[1] - b[1], a[2] - b[2]);
/** The palette of this range nearest to the one Forge suggests for the place, the feeling and the style. */
export function suggestedPalette(lib, range, firstId) {
  const all = fullPalettes(lib), first = all.find((p) => p.id === firstId) || all[0];
  if (range === 'full') return first;
  const r = C.roles(first.c), t = C.traits(first.c);
  if (range === 'single') { const want = C.labOf(C.chroma(r.accent) >= C.chroma(r.main) ? r.accent : r.main); return SINGLE.slice(1).sort((a, b) => apart(C.labOf(a.c[3]), want) - apart(C.labOf(b.c[3]), want))[0]; }
  const score = (p) => { const q = C.roles(p.c), u = C.traits(p.c); return apart(C.labOf(q.main), C.labOf(r.main)) * 2 + apart(C.labOf(q.accent), C.labOf(r.accent)) * 2 + Math.abs(C.labOf(q.dark)[0] - C.labOf(r.dark)[0]) - [...t].filter((x) => u.has(x)).length * 0.08; };
  return [...LIMITED].sort((a, b) => score(a) - score(b))[0];
}
/** The palettes that suit the game, the suggested one first. */
export function suiting(lib, range, def, count = 12) {
  const want = lead(def, range), like = C.traits(def.c);
  const near = (p) => apart(lead(p, range), want) * 3 - [...C.traits(p.c)].filter((x) => like.has(x)).length * 0.12;
  return [def, ...palettesOf(lib, range).filter((p) => p !== def).sort((a, b) => near(a) - near(b)).slice(0, count - 1)];
}

/** Their own palettes of one range. */
export const mineOf = (walk, range) => ((walk.pal || {}).mine || []).filter((p) => p.range === range && Array.isArray(p.c) && p.c.length > 2);

/** A palette saved before this page, as a list of five: one of Forge's, or their own eight. */
function savedPalette(lib, design) {
  if (!(design.confirmed || {}).palette) return null;
  if (design.palette === 'own') { const l = parseOwn(design.paletteOwn); return l ? { id: 'my-saved', name: 'Your own colours', line: 'Made by you', c: [l[3], l[0], l[5], l[2], l[1]] } : null; }
  return fullPalettes(lib).find((p) => p.id === design.palette) || null;
}
export function paletteNow(lib, design, walk, range, firstId) {
  const id = ((walk.pal || {}).ids || {})[range];
  const def = suggestedPalette(lib, range, firstId);
  const own = !id && !walk.pal ? savedPalette(lib, design) : null;
  return { def, now: mineOf(walk, range).find((p) => p.id === id) || palettesOf(lib, range).find((p) => p.id === id) || (own && range !== 'single' ? own : def) };
}

/** The palette as the eight roles the rest of Forge keeps (style/palette-logic.js), with words that can be read on the panels. */
export function eightRoles(c, range) {
  const r = C.roles(c), panel = C.mix(r.dark, r.light, 0.1), text = C.contrast(r.light, panel) >= 4.5 ? r.light : C.on(panel);
  const one = range === 'single';
  return { main: one ? r.accent : r.main, secondary: one ? r.main : r.second, accent: r.accent, background: r.dark, panel, text, warning: one ? '#D8D8DA' : '#F2B233', success: one ? '#B9B9BC' : '#4CC38A' };
}

export const skinOf = (walk, kit) => (SKINS[(walk.menus || {}).skin] ? walk.menus.skin : SKIN_OF_KIT[kit] || 'clean');
export const usualLayout = (design) => { const a = design.route || {}, k = a.v2 ? kindOf(a) || {} : {}; return layoutFor(k.id, k.pack || (a.v2 || {}).pack); };
export const layoutOf = (walk, design) => (LAYOUTS[(walk.menus || {}).layout] ? walk.menus.layout : usualLayout(design));

/** What the example screens say. Everything typed by the creator is made safe where it is drawn (hud.js). */
function wordsFor({ game, design, walk, kind }) {
  const goal = game.goal || ['Reach the way out', 'Stay alive'];
  const foe = ((walk.mobs || [])[0] || {}).title;
  const place = String(design.settingText || '').trim();
  return {
    item: 'Loaded', goal: goal[0], goal2: goal[1], who: 'You', foe: foe && foe.length < 26 ? foe : 'Rival', place: place && place.length < 34 ? place : 'The first level', prompt: game.prompt || 'Talk',
    score: kind === 'falling-block' ? '12,480' : '12 / 30', menu: ['New game', 'Carry on', 'Settings', 'Quit'], say: 'There you are. I was starting to think nobody would come.'
  };
}

const MOOD = { 'dark-and-tense': 'dark', 'calm-and-friendly': 'calm' };
export const GAME_TITLE_DIR = 'concepts/_media/game-title';

/**
 * The model the drawings read (now.js use()). choices: guide/walk.js colourChoices(); photo: their own picture of the place; logo: { src, svg, name }.
 */
export function lookModel({ lib, design, walk, choices, manifest = null, photo = null, heroPic = null, logo = null }) {
  const range = rangeOf(walk, design.artStyle);
  const { now, def } = paletteNow(lib, design, walk, range, choices.first);
  const skin = skinOf(walk, choices.kit);
  const record = choices.record;
  const picture = (camera) => (sceneModel(lib, camera ? { ...record, camera } : record, manifest) || {}).backdrop;
  const kind = (((design.route || {}).v2 && kindOf(design.route)) || {}).id;
  const pair = letteringById(design.lettering) || choices.pairs[0];
  const age = ratingOf((design.route || {}).age);
  const family = toneFamilyOf(lib, record.tone);
  return {
    range, pal: now, suggested: def, usual: usualRange(design.artStyle), skin, usualSkin: SKIN_OF_KIT[choices.usualKit || choices.kit] || 'clean', layout: layoutOf(walk, design), usualLayout: usualLayout(design), pair, font: pair.title,
    parts: (walk.menus || {}).parts || {}, titleLook: (walk.menus || {}).titleLook, titleArt: `${GAME_TITLE_DIR}/${skin}-${MOOD[family] || (family === 'big-and-curious' && skin === 'scifi' ? 'calm' : 'bright')}.webp`,
    hero: { src: heroPic }, logo, age: age ? age.age : 12, board: kind === 'falling-block', world: photo || picture('no-character'), play: photo || picture(null), words: wordsFor({ game: choices.game, design, walk, kind })
  };
}
