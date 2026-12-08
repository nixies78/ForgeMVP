/**
 * palette-logic.js - the colour palettes of the Style merge (2026-12-07). Pure functions, no DOM.
 *
 * A palette carries the eight roles the UI kits use (main, secondary, accent, background, panel, text, warning, success)
 * plus a red health token (life). The document keeps its older six-colour view (ground, structure, light, signal,
 * objective, danger), which is worked out from the eight. "Make my own" builds a palette from a base colour and a
 * harmony rule with the maths ported from ColorHarmony (harmony.js).
 */

import { CM } from './harmony.js';

export const ROLES8 = ['main', 'secondary', 'accent', 'background', 'panel', 'text', 'warning', 'success'];
export const ROLE_INFO = {
  main: { label: 'Main', use: 'Health bar, dialog headers, selected tab' },
  secondary: { label: 'Secondary', use: 'Ammo and energy bars, panel trim, minor buttons' },
  accent: { label: 'Accent', use: 'Objective marker, ready abilities, main button, crosshair' },
  background: { label: 'Background', use: 'Minimap ground, menu and map backdrop' },
  panel: { label: 'UI panel', use: 'HUD boxes, ability slots, dialog and menu panels' },
  text: { label: 'Text', use: 'All HUD, menu and dialog words' },
  warning: { label: 'Warning', use: 'Damage flash, low health, danger text, quit button' },
  success: { label: 'Success', use: 'Completed objectives, reward banner, confirm ticks' }
};
export const DEFAULT_LIFE = '#E0323C';
const HEX = /^#[0-9A-F]{6}$/;
export const isHex = (v) => HEX.test(String(v || '').toUpperCase());

/* ---------- the document's six colours, from the eight ---------- */

const SIX = [
  { role: 'ground', name: 'Ground', from: 'background', use: 'Ground and floors' },
  { role: 'structure', name: 'Structure', from: 'panel', use: 'Walls and structures' },
  { role: 'light', name: 'Light', from: 'main', use: 'Lights and glow' },
  { role: 'signal', name: 'Signal', from: 'secondary', use: 'Signs and notices' },
  { role: 'objective', name: 'Objective', from: 'accent', use: 'What the player is after' },
  { role: 'danger', name: 'Danger', from: 'warning', use: 'The threat, and nothing else' }
];
export const sixFromRoles = (roles) => SIX.map((s) => ({ role: s.role, name: s.name, hex: roles[s.from], use: s.use }));

/** The eight roles of a document-style palette (six colours), when only those exist (an old palette or the setting's). */
export function rolesFromSix(six) {
  const by = Object.fromEntries((six || []).map((c) => [c.role, c.hex]));
  if (!by.ground) return null;
  const panel = ensureContrast(darken(by.structure || by.ground, 0.0), '#F2F2F5', 4.5, 'darker');
  const text = CM.contrast(panel, '#F2F2F5') >= CM.contrast(panel, '#111318') ? '#F2F2F5' : '#111318';
  return {
    main: by.light || by.structure, secondary: by.signal || by.light, accent: by.objective, background: by.ground, panel, text,
    warning: by.danger, success: '#3FB950', life: DEFAULT_LIFE
  };
}

/** One palette entry as { main, ... success, life }. */
export function rolesOfEntry(entry) {
  if (!entry || !entry.colors) return null;
  return { ...Object.fromEntries(ROLES8.map((r) => [r, String(entry.colors[r]).toUpperCase()])), life: String(entry.life || DEFAULT_LIFE).toUpperCase() };
}

/** "#RRGGBB,..." with eight colours, or the older six: an array of hex, or null. */
export function parseOwn(text) {
  const list = String(text || '').split(',').map((x) => x.trim().toUpperCase());
  return (list.length === 8 || list.length === 6) && list.every(isHex) ? list : null;
}
export const ownToRoles = (list) => (list && list.length === 8 ? { ...Object.fromEntries(ROLES8.map((r, i) => [r, list[i]])), life: DEFAULT_LIFE } : null);
export const rolesToOwn = (roles) => ROLES8.map((r) => roles[r]).join(',');

/** "rule|#BASE|model" (how an own palette was made), checked. */
export function parseMade(text) {
  const m = String(text || '').match(/^([a-z]+)\|(#[0-9A-Fa-f]{6})\|(ryb|rgb)$/);
  return m && CM.HARMONIES.some((h) => h.id === m[1]) ? { rule: m[1], base: m[2].toUpperCase(), model: m[3] } : null;
}

/** The eight roles (and life) a record uses right now. `settingSix` is the setting's six colours (for the old "setting" palette). */
export function rolesFor(lib, record, settingSix) {
  const entry = lib && lib.looks && lib.looks.palettes ? lib.looks.palettes[record.palette] : null;
  if (entry && entry.colors) return rolesOfEntry(entry);
  if (entry && entry.own) {
    const own = parseOwn(record.paletteOwn);
    if (own && own.length === 8) return ownToRoles(own);
    if (own) return rolesFromSix(PALETTE_ROLES6.map((role, i) => ({ role, hex: own[i] })));
  }
  const six = (entry && entry.colours) || settingSix || [];
  return rolesFromSix(six) || rolesOfEntry(lib && lib.looks && lib.looks.palettes && lib.looks.palettes.simple) || null;
}
const PALETTE_ROLES6 = ['ground', 'structure', 'light', 'signal', 'objective', 'danger'];

/* ---------- colour helpers ---------- */

function darken(hex, k) {
  const c = CM.hexToHsv(hex);
  return CM.hsvToHex({ h: c.h, s: c.s, v: Math.max(0, c.v * (1 - k)) });
}
/** Nudge a colour lighter or darker until it has `min` contrast against `against`. */
export function ensureContrast(hex, against, min, direction = 'auto') {
  let c = CM.hexToHsv(hex);
  const lighter = direction === 'lighter' || (direction === 'auto' && CM.luminance(against) < 0.4);
  for (let i = 0; i < 40 && CM.contrast(CM.hsvToHex(c), against) < min; i++) {
    c = lighter ? { ...c, v: Math.min(1, c.v + 0.04), s: c.v >= 0.96 ? Math.max(0, c.s - 0.04) : c.s } : { ...c, v: Math.max(0, c.v - 0.04) };
  }
  return CM.hsvToHex(c);
}

/* ---------- the colour harmony maker ("Make my own") ---------- */

export const HARMONY_RULES = CM.HARMONIES.filter((h) => h.id !== 'custom').map((h) => ({ id: h.id, label: h.label, desc: h.desc }));

/** The five swatches of a base colour and a rule, with the wheel angle: [{ h, s, v, hex }]. */
export function harmonySwatches(baseHex, ruleId, model = 'ryb') {
  const hsv = CM.hexToHsv(baseHex) || { h: 0, s: 0.7, v: 0.8 };
  const base = { h: CM.hueToWheel(hsv.h, model), s: hsv.s, v: hsv.v };
  return CM.buildPalette(base, ruleId, model);
}

/**
 * The eight roles from a base colour and a rule: the five harmony swatches are shared out (the base is the main colour,
 * the strongest other hue is the accent, the darkest swatch gives the panel and the ground), warning and success are
 * red/orange and green tuned so they never clash with the harmony. Every role can still be tweaked afterwards.
 */
export function harmonyRoles(baseHex, ruleId, model = 'ryb') {
  const rule = CM.getRule(ruleId);
  const sw = harmonySwatches(baseHex, ruleId, model);
  const baseSw = sw[rule.baseIndex] || sw[0];
  const byL = sw.slice().sort((a, b) => CM.lstar(a.hex) - CM.lstar(b.hex));
  const dark = byL[0];
  const darkHsv = CM.hexToHsv(dark.hex);
  const panel = CM.hsvToHex({ h: darkHsv.h, s: Math.min(darkHsv.s, 0.55), v: 0.16 });
  const background = CM.hsvToHex({ h: darkHsv.h, s: Math.min(darkHsv.s, 0.45), v: 0.36 });
  const text = '#F2F2F5';
  const main = ensureContrast(baseSw.hex, panel, 2.6, 'lighter');
  const others = sw.filter((s) => s !== baseSw);
  const hueGap = (s) => CM.hueDist(s.h, baseSw.h);
  const chroma = others.filter((s) => s.s >= 0.3 && s.v >= 0.3);
  const pool = chroma.length ? chroma : others;
  const strong = pool.slice().sort((a, b) => hueGap(b) - hueGap(a) || b.s - a.s);
  const accentSw = strong[0] || baseSw;
  const secondSw = pool.filter((s) => s !== accentSw).sort((a, b) => hueGap(a) - hueGap(b))[0] || accentSw;
  const accent = ensureContrast(accentSw.hex, background, 2.6, 'lighter');
  const secondary = ensureContrast(secondSw.hex, panel, 2.2, 'lighter');
  const hueOf = (hex) => CM.hexToHsv(hex).h;
  const nearRed = [main, accent].some((c) => CM.hueDist(hueOf(c), 5) < 28 && CM.hexToHsv(c).s > 0.4);
  const warning = ensureContrast(nearRed ? '#FF9F1C' : '#E5484D', background, 2.4, 'lighter');
  const nearGreen = [main, accent].some((c) => CM.hueDist(hueOf(c), 135) < 35 && CM.hexToHsv(c).s > 0.4);
  const success = ensureContrast(nearGreen ? '#3AA6E8' : '#3FB950', background, 2.4, 'lighter');
  return { main, secondary, accent, background, panel, text, warning, success, life: DEFAULT_LIFE };
}

/** The same verdict ColorHarmony gives for the five swatches. */
export const harmonyVerdict = (swatches) => CM.analyse(swatches);

/* ---------- which palettes fit the game ---------- */

/** Mood words a tone brings (beside its family), for matching palette tags. */
const TONE_TAGS = {
  'slow-and-creeping': ['dark', 'night', 'gritty'], 'tense-then-sudden': ['dark', 'night'], 'cosy-and-unhurried': ['cosy', 'warm', 'soft'],
  'so-fast-you-barely-think': ['bright', 'neon'], 'weird-played-straight': ['retro'], 'grand-and-serious': ['regal', 'dark'],
  'cute-on-the-surface': ['soft', 'candy', 'bright'], 'quiet-and-curious': ['cool', 'soft'], 'full-of-wonder': ['bright', 'sunset'],
  'sweaty-and-competitive': ['bright', 'metal'], 'loud-and-stupid': ['bright', 'candy'], 'gentle-you-can-t-really-lose': ['soft', 'warm'],
  'punishing-and-proud-of-it': ['gritty', 'dark'], 'better-with-friends': ['warm', 'bright'], 'feel-like-a-hero': ['bright', 'regal']
};
/** Mood words an art style brings. */
const STYLE_TAGS = {
  'neon-night': ['neon', 'night'], 'dark-storybook': ['dark', 'spooky'], 'pixel-art': ['retro'], 'old-tv-vhs': ['retro', 'gritty'], 'nineties-3d': ['retro'],
  'cosy-toy-box': ['cosy', 'soft'], 'storybook-watercolour': ['soft', 'warm'], 'toy-plastic': ['bright', 'candy'], 'grounded': ['gritty', 'earthy'],
  'photoreal': ['earthy'], 'clean-minimal': ['soft', 'cool'], 'bright-and-bold': ['bright'], 'cel-shaded-toon': ['bright'], 'clay': ['warm', 'earthy']
};
const VALUE_NOTE = 'Scores: tone family 3, setting group 3, setting 2 (by group), tone words 1.5 each, style words 1.5 each.';

/** The setting's group id from the library, or null. */
export const settingGroupOf = (lib, settingId) => {
  const g = (lib.settingGroups || []).find((grp) => (grp.settings || []).some((s) => s.id === settingId));
  return g ? g.id : null;
};
export const toneFamilyOf = (lib, toneId) => {
  const f = (lib.toneFamilies || []).find((fam) => (fam.tones || []).includes(toneId));
  return f ? f.id : null;
};

/** The palettes a creator is offered, in the order shown: the generic ones first, then the fitting themed ones best first. */
export function offeredPalettes(lib) {
  return Object.values((lib.looks && lib.looks.palettes) || {}).filter((p) => p.colors);
}

/**
 * Score every palette against what the record says (tone, setting, art style). Returns
 * { best, suggested: [id], themed: [{id, score}], generic: [id] }: `best` is the one marked as the best pick, `suggested`
 * the dozen that fit best (best first), `themed` every themed palette by score, `generic` the six generic ones.
 */
export function rankPalettes(lib, record) {
  const all = offeredPalettes(lib);
  const family = toneFamilyOf(lib, record.tone);
  const group = settingGroupOf(lib, record.setting);
  const moods = new Set([...(TONE_TAGS[record.tone] || []), ...(STYLE_TAGS[record.artStyle] || [])]);
  const toneMoods = new Set(TONE_TAGS[record.tone] || []);
  const score = (p) => {
    const tags = p.tags || [];
    let s = 0;
    if (family && tags.includes(family)) s += 3;
    if (group && tags.includes(group)) s += 3;
    for (const t of tags) if (moods.has(t)) s += toneMoods.has(t) ? 1.5 : 1.5;
    return s;
  };
  const themed = all.filter((p) => p.group !== 'generic').map((p) => ({ id: p.id, score: score(p) })).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const generic = all.filter((p) => p.group === 'generic').map((p) => p.id);
  const suggested = themed.filter((t) => t.score > 0).slice(0, 12).map((t) => t.id);
  return { best: suggested[0] || (themed[0] && themed[0].id) || null, suggested, themed, generic, note: VALUE_NOTE };
}

/** The best palette for a record: the art style's own when it is a palette in itself (black and white, neon), else the best fit. */
export function paletteGuess(lib, record) {
  const style = lib.looks && lib.looks.styles ? lib.looks.styles[record.artStyle] : null;
  if (style && style.palette && lib.looks.palettes[style.palette]) return style.palette;
  return rankPalettes(lib, record).best || 'simple';
}

/** A short plain sentence when the colours would be hard to read in a game, else ''. Uses the eight roles. */
export function roleWarnings(roles) {
  if (!roles) return '';
  const out = [];
  if (CM.contrast(roles.text, roles.panel) < 4.5) out.push('the text is hard to read on the UI panel');
  if (CM.contrast(roles.accent, roles.background) < 1.8) out.push('the accent is too close to the background, so the objective may get lost');
  if (CM.contrast(roles.warning, roles.background) < 1.8) out.push('the warning colour is too close to the background');
  return out.length ? `Careful: ${out.join('; ')}.` : '';
}
