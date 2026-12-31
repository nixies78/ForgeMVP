/**
 * model.js - everything the look pages show for one game: the colour range, the palettes and which one suits it, the menu style, the layout
 * and the example screens. Pure: no DOM, nothing is saved here (guide/look-walk.js does that).
 */
import { C } from './colour.js';
import { LAYOUTS, LIMITED, RANGES, SINGLE, SKINS, SKIN_OF_KIT, STYLE_RANGE } from './lists.js';
import { screenKind, screenPicture, screenSort } from './screens.js';
import { parseOwn, rolesOfEntry, toneFamilyOf } from '../style/palette-logic.js';
import { letteringById } from '../lettering.js';
import { coloursAsked, colourSaid, paletteMisses, paletteSaid } from '../look-words.js';
import { plainColour } from '../look-direction.js';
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
const spoken = (c) => c.flatMap((x) => plainColour(x));
/** Colours they wrote down that a palette does not have. */
export const missing = (asked, p) => (asked && asked.basic.length ? paletteMisses(asked, spoken(p.c)) : []);
/** The palette made of the colours they wrote down, when they wrote two or more. */
export function theirPalette(asked, range) {
  const c = asked && range !== 'single' ? paletteSaid(asked, C.mix) : null;
  return c ? { id: `said-${range}`, name: 'From your words', line: `${[...asked.named, ...asked.touch].slice(0, 5).join(', ')}.`.replace(/^./, (x) => x.toUpperCase()), c } : null;
}
/** The palette of this range nearest to the one Forge suggests for the place, the feeling and the style. Colours they wrote down come before all of that. */
export function suggestedPalette(lib, range, firstId, asked = null) {
  const theirs = theirPalette(asked, range);
  if (theirs) return theirs;
  const all = fullPalettes(lib), first = all.find((p) => p.id === firstId) || all[0];
  const hue = range === 'single' && asked ? colourSaid(asked, C.mix) : '';
  if (hue) return SINGLE.slice(1).sort((a, b) => apart(C.labOf(a.c[3]), C.labOf(hue)) - apart(C.labOf(b.c[3]), C.labOf(hue)))[0];
  /* One colour of theirs and no more: Forge's nearest set that has it. */
  const lacks = (p) => missing(asked, p).length;
  if (range === 'full') return lacks(first) ? [...all].sort((a, b) => lacks(a) - lacks(b) || apart(C.labOf(a.c[1]), C.labOf(first.c[1])) - apart(C.labOf(b.c[1]), C.labOf(first.c[1])))[0] : first;
  const r = C.roles(first.c), t = C.traits(first.c);
  if (range === 'single') { const want = C.labOf(C.chroma(r.accent) >= C.chroma(r.main) ? r.accent : r.main); return SINGLE.slice(1).sort((a, b) => apart(C.labOf(a.c[3]), want) - apart(C.labOf(b.c[3]), want))[0]; }
  const score = (p) => { const q = C.roles(p.c), u = C.traits(p.c); return apart(C.labOf(q.main), C.labOf(r.main)) * 2 + apart(C.labOf(q.accent), C.labOf(r.accent)) * 2 + Math.abs(C.labOf(q.dark)[0] - C.labOf(r.dark)[0]) - [...t].filter((x) => u.has(x)).length * 0.08; };
  return [...LIMITED].sort((a, b) => lacks(a) - lacks(b) || score(a) - score(b))[0];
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
  const asked = coloursAsked(design);
  const id = ((walk.pal || {}).ids || {})[range];
  const def = suggestedPalette(lib, range, firstId, asked);
  const own = !id && !walk.pal ? savedPalette(lib, design) : null;
  return { def, asked, now: mineOf(walk, range).find((p) => p.id === id) || (def.id === id ? def : null) || palettesOf(lib, range).find((p) => p.id === id) || (own && range !== 'single' ? own : def) };
}

/** The palette as the eight roles the rest of Forge keeps (style/palette-logic.js), with words that can be read on the panels. */
export function eightRoles(c, range) {
  const r = C.roles(c), panel = C.mix(r.dark, r.light, 0.1), text = C.contrast(r.light, panel) >= 4.5 ? r.light : C.on(panel);
  const one = range === 'single';
  return { main: one ? r.accent : r.main, secondary: one ? r.main : r.second, accent: r.accent, background: r.dark, panel, text, warning: one ? '#D8D8DA' : '#F2B233', success: one ? '#B9B9BC' : '#4CC38A' };
}

export const skinOf = (walk, kit) => (SKINS[(walk.menus || {}).skin] ? walk.menus.skin : SKIN_OF_KIT[kit] || 'clean');
export const usualLayout = screenKind;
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
 * The model the drawings read (now.js use()). choices: guide/walk.js colourChoices(); logo: { src, svg, name }.
 */
export function lookModel({ lib, design, walk, choices, heroPic = null, logo = null }) {
  const range = rangeOf(walk, design.artStyle);
  const { now, def, asked } = paletteNow(lib, design, walk, range, choices.first);
  const skin = skinOf(walk, choices.kit);
  const record = choices.record;
  const layout = layoutOf(walk, design), picture = (what, more = {}) => screenPicture({ lib, design, style: record.artStyle, kind: layout, range, what, ...more });
  const kind = (((design.route || {}).v2 && kindOf(design.route)) || {}).id;
  const pair = letteringById(design.lettering) || choices.pairs[0];
  const age = ratingOf((design.route || {}).age);
  const family = toneFamilyOf(lib, record.tone);
  return {
    range, pal: now, suggested: def, missing: range === 'single' ? [] : missing(asked, now), betterSet: missing(asked, def).length < missing(asked, now).length, usual: usualRange(design.artStyle), skin, usualSkin: SKIN_OF_KIT[choices.usualKit || choices.kit] || 'clean', layout, usualLayout: usualLayout(design), pair, font: pair.title,
    parts: (walk.menus || {}).parts || {}, titleLook: (walk.menus || {}).titleLook, titleArt: `${GAME_TITLE_DIR}/${skin}-${MOOD[family] || (family === 'big-and-curious' && skin === 'scifi' ? 'calm' : 'bright')}.webp`,
    hero: { src: heroPic }, logo, age: age ? age.age : 12, board: kind === 'falling-block', sort: screenSort(design), world: picture('title'), play: picture('play'), playSmall: picture('play', { small: true }), colourful: picture('title', { range: 'full' }), words: wordsFor({ game: choices.game, design, walk, kind })
  };
}
