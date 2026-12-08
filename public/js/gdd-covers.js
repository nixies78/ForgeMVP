/**
 * gdd-covers.js - twenty cover styles for the design document (PROPOSAL, 2026-12-08; not wired into the app yet).
 *
 * A cover style is a layout (where the picture and the live-text title sit), a type face, a colour recipe and a picture
 * motif. The game name and subtitle are always live text; the picture is drawn from shapes (gdd-pro-art.js), so a style
 * costs no images. `pickCoverStyle` chooses one from the art style, the tone family and the game category, in that order.
 *
 * Pure: no DOM, no network. `coverHtml` returns markup for the sample page and, later, the document's cover picker.
 */

import { coverArt, artSvg, mix, onColour } from './gdd-pro-art.js';

/** layouts: art-top (picture above, title below), full (picture behind, title over a scrim), band (title in a band across the picture),
 *  frame (a border round a small picture), stacked (huge title, small picture), badge (title in a round badge), minimal (no picture) */
export const COVER_STYLES = [
  { id: 'bright-arcade', label: 'Bright arcade', layout: 'art-top', face: '"Trebuchet MS","Segoe UI",sans-serif', upper: false, category: 'platforming', c: { bg: '#1b2748', a: '#ff9f1c', b: '#2ec4b6', c: '#fdfcdc' }, arts: ['bright-and-bold', 'cosy-toy-box'], tones: [], cats: ['platforming'] },
  { id: 'cartoon-pop', label: 'Cartoon pop', layout: 'band', face: '"Arial Black","Segoe UI Black",sans-serif', upper: true, category: 'party_minigames', c: { bg: '#241337', a: '#ff4fa3', b: '#38d6ff', c: '#ffe14d' }, arts: ['cel-shaded-toon', 'anime'], tones: ['funny-and-wild'], cats: ['party_minigames'] },
  { id: 'comic-burst', label: 'Comic burst', layout: 'full', face: 'Impact,"Arial Black",sans-serif', upper: true, category: 'combat', c: { bg: '#fff3b0', a: '#e8332a', b: '#1f3fbf', c: '#14161a' }, arts: ['comic-book'], tones: [], cats: [] },
  { id: 'simple-shapes', label: 'Simple shapes', layout: 'stacked', face: '"Segoe UI","Helvetica Neue",sans-serif', upper: false, category: 'puzzle_mystery', c: { bg: '#f4f1ea', a: '#e4572e', b: '#29335c', c: '#f3a712' }, arts: ['flat-shapes', 'low-poly'], tones: [], cats: [] },
  { id: 'retro-3d', label: 'Nineties 3D', layout: 'frame', face: '"Courier New",Consolas,monospace', upper: true, category: 'sports_racing', c: { bg: '#1c0f3a', a: '#ff3cac', b: '#2de2e6', c: '#f9f871' }, arts: ['nineties-3d', 'early-2000s-3d'], tones: [], cats: [] },
  { id: 'hand-drawn', label: 'Hand drawn', layout: 'art-top', face: '"Palatino Linotype",Palatino,Georgia,serif', upper: false, category: 'adventure_rpg', c: { bg: '#f1e7d0', a: '#c4572f', b: '#5c7a5a', c: '#3a2e24' }, arts: ['hand-drawn', 'painterly', 'storybook-watercolour', 'hand-painted'], tones: [], cats: ['adventure_rpg'] },
  { id: 'clay-badge', label: 'Clay and toys', layout: 'badge', face: '"Trebuchet MS","Segoe UI",sans-serif', upper: false, category: 'social_roleplay', c: { bg: '#f7d9c4', a: '#e0675a', b: '#7bb6a3', c: '#4a3b35' }, arts: ['clay', 'toy-plastic', 'paper-card'], tones: [], cats: ['social_roleplay'] },
  { id: 'three-colour', label: 'Three colours', layout: 'stacked', face: '"Arial Black",Impact,sans-serif', upper: true, category: 'strategy_defense', c: { bg: '#f2f2ee', a: '#d7263d', b: '#14161a', c: '#14161a' }, arts: ['two-three-colours', 'black-and-white'], tones: [], cats: [] },
  { id: 'gritty-real', label: 'Gritty and real', layout: 'full', face: 'Impact,"Arial Narrow",sans-serif', upper: true, category: 'combat', c: { bg: '#15181a', a: '#9aa38f', b: '#5b6b55', c: '#d9d4c3' }, arts: ['photoreal', 'grounded', 'cinematic'], tones: ['fast-and-testing'], cats: [] },
  { id: 'dark-horror', label: 'Dark horror', layout: 'full', face: 'Georgia,"Times New Roman",serif', upper: false, category: 'survival_horror', c: { bg: '#0d0f12', a: '#c9d4c0', b: '#5b2a35', c: '#8fbf6a' }, arts: ['dark-storybook'], tones: ['dark-and-tense'], cats: ['survival_horror'] },
  { id: 'cosy-paper', label: 'Cosy paper', layout: 'frame', face: '"Palatino Linotype",Palatino,Georgia,serif', upper: false, category: 'social_roleplay', c: { bg: '#f3e6d3', a: '#d9694a', b: '#8aa57a', c: '#6b4a2f' }, arts: [], tones: ['calm-and-friendly'], cats: [] },
  { id: 'sci-fi', label: 'Sci-fi', layout: 'band', face: 'Consolas,"Courier New",monospace', upper: true, category: 'sim_tycoon', c: { bg: '#0a1a22', a: '#3ad1e8', b: '#1d5f7a', c: '#f6c453' }, arts: [], tones: [], cats: ['sim_tycoon'] },
  { id: 'fantasy-gold', label: 'Fantasy gold', layout: 'frame', face: '"Palatino Linotype",Palatino,Georgia,serif', upper: true, category: 'adventure_rpg', c: { bg: '#17202e', a: '#f0b94a', b: '#3d6e8f', c: '#e9e2cf' }, arts: [], tones: ['big-and-curious'], cats: [] },
  { id: 'retro-arcade', label: 'Retro arcade', layout: 'stacked', face: '"Courier New",Consolas,monospace', upper: true, category: 'party_minigames', c: { bg: '#080818', a: '#39ff88', b: '#ff2e97', c: '#fff200' }, arts: ['neon-night', 'old-tv-vhs'], tones: [], cats: [] },
  { id: 'clean-corporate', label: 'Clean corporate', layout: 'minimal', face: 'Inter,"Segoe UI",sans-serif', upper: false, category: 'strategy_defense', c: { bg: '#ffffff', a: '#2850c8', b: '#9aa6bd', c: '#14161a' }, arts: ['clean-minimal'], tones: [], cats: [] },
  { id: 'noir', label: 'Noir', layout: 'band', face: 'Georgia,"Times New Roman",serif', upper: true, category: 'puzzle_mystery', c: { bg: '#111111', a: '#e8e8e8', b: '#6b6b6b', c: '#c9a227' }, arts: ['black-and-white'], tones: [], cats: ['puzzle_mystery'] },
  { id: 'sunset-western', label: 'Sunset', layout: 'badge', face: '"Palatino Linotype",Georgia,serif', upper: true, category: 'adventure_rpg', c: { bg: '#3b1f2b', a: '#f28c38', b: '#d1495b', c: '#f9dc5c' }, arts: [], tones: [], cats: [] },
  { id: 'pastel-party', label: 'Pastel party', layout: 'art-top', face: '"Trebuchet MS","Segoe UI",sans-serif', upper: false, category: 'party_minigames', c: { bg: '#fde8f0', a: '#ff7eb6', b: '#7ad7f0', c: '#5a4a78' }, arts: [], tones: [], cats: [] },
  { id: 'pixel', label: 'Pixel', layout: 'full', face: '"Courier New",Consolas,monospace', upper: true, category: 'platforming', c: { bg: '#0f380f', a: '#9bbc0f', b: '#8bac0f', c: '#306230' }, arts: ['pixel-art', 'pixel-sprites-3d', 'blocky-voxel'], tones: [], cats: [] },
  { id: 'blueprint', label: 'Blueprint', layout: 'frame', face: 'Consolas,"Courier New",monospace', upper: true, category: 'strategy_defense', c: { bg: '#12377a', a: '#ffffff', b: '#7fb2ff', c: '#ffd966' }, arts: [], tones: [], cats: [] }
];

const byId = Object.fromEntries(COVER_STYLES.map((s) => [s.id, s]));
export const coverStyle = (id) => byId[id] || null;

/** The chosen look, in order of what we know: the art style, then the tone family, then the category. Always returns a style. */
export function pickCoverStyle({ artStyle = '', toneFamily = '', category = '' } = {}) {
  return COVER_STYLES.find((s) => s.arts.includes(artStyle))
    || COVER_STYLES.find((s) => s.tones.includes(toneFamily))
    || COVER_STYLES.find((s) => s.cats.includes(category))
    || COVER_STYLES[0];
}

/** The style's own colours with the game's picked palette laid over: the palette sets the accents, the style keeps its background logic. */
export function coverColours(style, palette = null) {
  if (!palette) return style.c;
  return { bg: style.c.bg, a: palette.a || style.c.a, b: palette.b || style.c.b, c: palette.c || style.c.c };
}

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Markup for one cover (A4 portrait box, sized by its container). Text is live. Needs CSS from `COVER_CSS`. */
export function coverHtml(style, { name = 'Hide Out', tagline = 'Round after round', category = '', palette = null } = {}) {
  const c = coverColours(style, palette);
  const art = artSvg(coverArt(category || style.category, name, c), { title: name });
  const ink = onColour(c.bg);
  const soft = mix(c.bg, ink, 0.7);
  const text = style.upper ? 'text-transform:uppercase;letter-spacing:.04em;' : '';
  const accent = onColour(c.bg) === '#ffffff' ? c.a : c.a;
  const title = `<h3 style="${text}">${esc(name)}</h3>`;
  const sub = `<b style="color:${accent}">GAME DESIGN DOCUMENT</b><em style="color:${soft}">${esc(tagline)}</em>`;
  const base = `class="cv cv-${style.layout}" style="background:${c.bg};color:${ink};font-family:${style.face};--a:${c.a};--b:${c.b};--c:${c.c};--ink:${ink}"`;
  switch (style.layout) {
    case 'full': return `<div ${base}><div class="art full">${art}</div><div class="scrim" style="background:linear-gradient(transparent,${c.bg}ee 55%)"></div><div class="tx">${title}${sub}</div></div>`;
    case 'band': return `<div ${base}><div class="art top70">${art}</div><div class="bandbox" style="background:${c.a};color:${onColour(c.a)}">${title}</div><div class="tx low">${sub}</div></div>`;
    case 'frame': return `<div ${base}><div class="rule" style="border-color:${c.a}"><div class="art inset">${art}</div><div class="tx">${title}${sub}</div></div></div>`;
    case 'stacked': return `<div ${base}><div class="tx big">${title}</div><div class="art mini">${art}</div><div class="tx low">${sub}</div></div>`;
    case 'badge': return `<div ${base}><div class="art top70">${art}</div><div class="badge" style="background:${c.bg};border-color:${c.a}">${title}</div><div class="tx low">${sub}</div></div>`;
    case 'minimal': return `<div ${base}><div class="rail" style="background:${c.a}"></div><div class="tx left">${title}${sub}</div></div>`;
    default: return `<div ${base}><div class="art top62">${art}</div><div class="tx">${title}${sub}</div></div>`;
  }
}

export const COVER_CSS = `
.cv{aspect-ratio:210/297;position:relative;overflow:hidden;border-radius:4px;box-shadow:0 8px 24px #0009;container-type:inline-size}
.cv svg{width:100%;height:100%;display:block}
.cv h3{margin:0;font-size:13cqw;line-height:1.02;font-weight:800}
.cv b{font:700 3.3cqw Inter,'Segoe UI',sans-serif;letter-spacing:.3em}
.cv em{font-size:4.6cqw}
.cv .art{position:absolute;left:0;right:0}
.cv .art.full{inset:0}.cv .art.top62{top:0;height:62%}.cv .art.top70{top:0;height:70%}
.cv .art.inset{position:relative;margin:0 0 6%;height:56%}.cv .art.mini{top:44%;left:14%;right:14%;height:34%}
.cv .scrim{position:absolute;inset:0}
.cv .tx{position:absolute;left:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;text-align:center;gap:.5em;padding:0 8% 9%}
.cv .tx.low{bottom:0;padding-bottom:7%}.cv .tx.big{top:7%;bottom:auto}.cv .tx.big h3{font-size:19cqw}
.cv .tx.left{align-items:flex-start;text-align:left;bottom:auto;top:36%;padding-left:14%}
.cv-art-top .tx{top:62%;bottom:auto;justify-content:center;height:38%;padding-bottom:0}
.cv .bandbox{position:absolute;left:0;right:0;top:56%;padding:5% 6%;text-align:center}
.cv .badge{position:absolute;left:50%;top:60%;width:56%;aspect-ratio:1;transform:translate(-50%,-30%);border:1.4cqw solid;border-radius:50%;display:grid;place-items:center;text-align:center;padding:4%}
.cv .badge h3{font-size:9.5cqw}
.cv .rule{position:absolute;inset:5%;border:.7cqw solid;display:flex;flex-direction:column;padding:4%}
.cv .rule .tx{position:static;padding:0;gap:.5em;flex:1;justify-content:center}
.cv .rail{position:absolute;left:8%;top:0;bottom:0;width:2.2cqw}
`;

/* ======================= the shipped set (2026-12-08) =======================
 * Generated artwork (GenMedia, one picture per art-style family and per game category) kept as four flat tones in
 * public/covers/<id>.webp, painted at render time with the game's own palette. A missing picture falls back to the drawn
 * shapes, so a cover is never blank. Chosen by art style family first, then game category; the creator can switch. */

export const COVER_PIECES = [
  { id: 'family-fortnite-look', kind: 'family', key: 'fortnite-look', label: 'The Fortnite look' },
  { id: 'family-real-world', kind: 'family', key: 'real-world', label: 'Real world' },
  { id: 'family-cartoon-comic', kind: 'family', key: 'cartoon-comic', label: 'Cartoon and comic' },
  { id: 'family-simple-shapes', kind: 'family', key: 'simple-shapes', label: 'Simple shapes' },
  { id: 'family-retro-3d', kind: 'family', key: 'retro-3d', label: 'Retro 3D' },
  { id: 'family-flat-drawn', kind: 'family', key: 'flat-drawn', label: 'Flat and drawn' },
  { id: 'family-made-by-hand', kind: 'family', key: 'made-by-hand', label: 'Made by hand' },
  { id: 'family-bold-colour', kind: 'family', key: 'bold-colour', label: 'Bold colour' },
  { id: 'type-combat', kind: 'type', key: 'combat', label: 'Combat' },
  { id: 'type-survival_horror', kind: 'type', key: 'survival_horror', label: 'Survival and horror' },
  { id: 'type-adventure_rpg', kind: 'type', key: 'adventure_rpg', label: 'Adventure and RPG' },
  { id: 'type-social_roleplay', kind: 'type', key: 'social_roleplay', label: 'Social and roleplay' },
  { id: 'type-sim_tycoon', kind: 'type', key: 'sim_tycoon', label: 'Simulation and tycoon' },
  { id: 'type-platforming', kind: 'type', key: 'platforming', label: 'Platforming' },
  { id: 'type-puzzle_mystery', kind: 'type', key: 'puzzle_mystery', label: 'Puzzle and mystery' },
  { id: 'type-party_minigames', kind: 'type', key: 'party_minigames', label: 'Party and minigames' },
  { id: 'type-sports_racing', kind: 'type', key: 'sports_racing', label: 'Sports and racing' },
  { id: 'type-strategy_defense', kind: 'type', key: 'strategy_defense', label: 'Strategy and defence' }
].map((p) => ({ ...p, src: `/covers/${p.id}.webp` }));

export const coverPiece = (id) => COVER_PIECES.find((p) => p.id === id) || null;

/* ---------------------------------------------------------------------------------------------------------------------------------
 * Which picture a game gets. Nobody picks: the cover is chosen from the game's own answers, always the same picture for the same
 * answers. The rules, in order (edit the lists below to extend it):
 *   1. the art style family, when its picture is specific to that look;
 *   2. otherwise the game category (its type group), from the category or the game type's key;
 *   3. otherwise a generic family's picture (the abstract style pictures);
 *   4. otherwise the tone (dark, light, fast, or the middle);
 *   5. otherwise 'shapes': the clean code-drawn cover in the game's colours.
 * ------------------------------------------------------------------------------------------------------------------------------- */

/** Families whose picture is an abstract style sample rather than a place or a look: a game type picture says more about the game. */
export const GENERIC_FAMILIES = ['simple-shapes', 'bold-colour'];

/** Tones grouped by the mood of a cover, each with the type picture that suits it best. */
export const TONE_COVERS = [
  { id: 'type-survival_horror', tones: ['tense-then-sudden', 'slow-and-creeping', 'punishing-and-proud-of-it', 'brutal-but-fair', 'weird-played-straight', 'dry-and-deadpan'] },
  { id: 'type-party_minigames', tones: ['loud-and-stupid', 'chaotic-nobody-s-in-control', 'cute-on-the-surface', 'gentle-you-can-t-really-lose', 'cosy-and-unhurried'] },
  { id: 'type-sports_racing', tones: ['so-fast-you-barely-think'] },
  { id: 'type-adventure_rpg', tones: ['grand-and-serious', 'full-of-wonder', 'quiet-and-curious'] }
];

const typeKeyOf = (category, gameTypeKey) => {
  const keys = COVER_PIECES.filter((p) => p.kind === 'type').map((p) => p.key);
  if (keys.includes(category)) return category;
  return keys.find((k) => String(gameTypeKey || '').startsWith(`${k}_`) || gameTypeKey === k) || null;
};

/** The picture for a game and the reason: { id, why }. `id` is a COVER_PIECES id or 'shapes'. Pure and deterministic. */
export function chooseCover({ artFamily = '', category = '', gameTypeKey = '', tone = '' } = {}) {
  const family = COVER_PIECES.find((p) => p.kind === 'family' && p.key === artFamily);
  const typeKey = typeKeyOf(category, gameTypeKey);
  const type = typeKey ? COVER_PIECES.find((p) => p.kind === 'type' && p.key === typeKey) : null;
  if (family && !GENERIC_FAMILIES.includes(artFamily)) return { id: family.id, why: 'the art style family' };
  if (type) return { id: type.id, why: 'the game category' };
  if (family) return { id: family.id, why: 'the art style family (generic)' };
  const mood = TONE_COVERS.find((t) => t.tones.includes(tone));
  if (mood) return { id: mood.id, why: 'the tone' };
  return { id: 'shapes', why: 'drawn shapes' };
}

/** Just the id of chooseCover(). */
export const autoCoverPiece = (answers) => chooseCover(answers).id;

const lum = (hex) => {
  const n = parseInt(String(hex).slice(1), 16);
  const f = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
};

/** The four colours the four tones of a picture are painted with, darkest tone first: the background, then the palette's three
 *  accents ordered so each step is clearly lighter (on a dark cover) or darker (on a light one) than the one before. */
export function toneColours(colours) {
  const { bg, a, b, c } = colours;
  const dark = lum(bg) < 0.4;
  const rest = [a, b, c].sort((x, y) => (dark ? lum(x) - lum(y) : lum(y) - lum(x)));
  const out = [bg];
  for (const col of rest) {
    const prev = out[out.length - 1];
    out.push(Math.abs(lum(col) - lum(prev)) >= 0.06 ? col : mix(col, dark ? '#ffffff' : '#000000', 0.35));
  }
  return out;
}
