/**
 * design-looks.js - the rules for "How it looks" (2026-12-06, support/art-style-route-proposal.md).
 *
 * Pure functions over the library's looks.json (`lib.looks`) and a design record: which art styles a camera allows, the
 * best guess for every look field, and how the guesses follow the creator's earlier answers (type, tone, camera, win
 * condition, players, controls, setting). The creator's own picks (record.confirmed[field]) are never overwritten; a
 * pick that no longer fits gives way to the best guess.
 *
 * Fields: artFamily, artStyle, palette, light, fog, outfit, characters, worldBuild, menus, hudAmount, finish (one
 * value each) and hudContents (a comma-separated list of hud element ids).
 */

/** Record field -> the collection in looks.json that holds its choices. */
export const LOOK_COLLECTIONS = {
  artFamily: 'families', artStyle: 'styles', palette: 'palettes', light: 'lights', fog: 'fogs', outfit: 'outfits',
  characters: 'characters', worldBuild: 'worlds', menus: 'menus', hudAmount: 'hudAmounts', finish: 'finishes', hudContents: 'hudElements',
  minimap: 'minimaps'
};
export const LOOK_FIELDS = Object.keys(LOOK_COLLECTIONS);
/** What the look fields are called, for the chat and the review sheets. */
export const LOOK_LABELS = {
  artFamily: 'Art style family', artStyle: 'Art style', palette: 'Colours', light: 'Light', fog: 'Fog', outfit: 'Players',
  characters: 'Characters', worldBuild: 'World', menus: 'UI style', hudAmount: 'HUD', hudContents: 'HUD contents', finish: 'Finish', minimap: 'Minimap'
};

export const RATING_LABELS = { ready: 'Ready in UEFN', custom: 'Needs custom work', hard: 'Hard in UEFN' };

import { paletteGuess, rolesFor, sixFromRoles, parseOwn, ownToRoles, ROLES8, ROLE_INFO, DEFAULT_LIFE } from './style/palette-logic.js';
import { uiKitGuess, minimapGuess, kitIdOf } from './style/style.js';
import { letteringById, letteringLine } from './lettering.js';
import { briefAnswer, briefOf, briefSource, ledName, pickedByHand, promptBrief, touchLine } from './look-brief.js';
import { lightLine, lookHints, plainColour, styleGuide } from './look-direction.js';
import { agreesWith, coloursAsked, lightAsked, lookSaid, paletteMisses } from './look-words.js';

const isRealBrand = (brandKey) => Boolean(brandKey && brandKey !== 'original');

export const looksOf = (lib) => (lib && lib.looks) || null;
export const lookEntry = (lib, field, id) => {
  const looks = looksOf(lib);
  const col = looks && looks[LOOK_COLLECTIONS[field]];
  return (col && id && col[id]) || null;
};
export const lookList = (lib, field) => {
  const looks = looksOf(lib);
  return looks ? Object.values(looks[LOOK_COLLECTIONS[field]] || {}) : [];
};
export const lookLabel = (lib, field, id) => (lookEntry(lib, field, id) || {}).label || id || '';
export const lookValid = (lib, field, id) => Boolean(lookEntry(lib, field, id));

/** The hud list as an array, and back. */
export const hudList = (value) => String(value || '').split(',').map((s) => s.trim()).filter(Boolean);
export const hudString = (list) => [...new Set(list)].join(',');

/* ---------- which styles a camera allows ---------- */

/**
 * The styles in a family that suit a camera. Flat and drawn styles need a side or top view: hidden for first person,
 * and only "Pixel sprites in 3D" works over the shoulder. Every other family is open to every camera.
 */
export function stylesIn(lib, familyId, camera = null) {
  const family = lookEntry(lib, 'artFamily', familyId);
  if (!family) return [];
  let ids = family.styles.slice();
  if (familyId === 'flat-drawn') {
    if (camera === 'first-person') ids = [];
    else if (camera === 'over-the-shoulder') ids = ids.filter((id) => id === 'pixel-sprites-3d');
  }
  /* Where the camera suits some styles of a family, those come first. */
  const suits = (id) => { const c = (lookEntry(lib, 'artStyle', id) || {}).cameras || []; return c.includes('any') || c.includes(camera); };
  return ids.filter(suits).concat(ids.filter((id) => !suits(id)));
}

/** The families with at least one style the camera allows, in the page's order (flat styles first for flat cameras). */
export function familiesFor(lib, camera = null) {
  const all = lookList(lib, 'artFamily').map((f) => f.id).filter((id) => stylesIn(lib, id, camera).length);
  if (['side-on', 'top-down', 'isometric', 'fixed'].includes(camera) && all.includes('flat-drawn')) return ['flat-drawn', ...all.filter((id) => id !== 'flat-drawn')];
  return all;
}

export const familyOfStyle = (lib, styleId) => (lookEntry(lib, 'artStyle', styleId) || {}).family || null;

/** A flat style in a view that cannot show it: the closest one that can. */
const NEAREST = { 'pixel-art': 'pixel-sprites-3d', 'hand-drawn': 'cel-shaded-toon', 'flat-shapes': 'clean-minimal', 'storybook-watercolour': 'hand-painted', 'pixel-sprites-3d': 'blocky-voxel' };

/** Keep the style allowed by the camera: the value if it is, else its nearest, else the guess if it is, else the first style that is. */
export function fitStyle(lib, style, guess, camera) {
  const allowed = familiesFor(lib, camera).flatMap((f) => stylesIn(lib, f, camera));
  if (allowed.includes(style)) return style;
  if (allowed.includes(NEAREST[style])) return NEAREST[style];
  if (allowed.includes(guess)) return guess;
  return allowed[0] || style || null;
}

/* ---------- the best guesses ---------- */

const FIRST_WORD = { combat: 'combat', survival: 'survival_horror', adventure: 'adventure_rpg', sim: 'sim_tycoon', platforming: 'platforming', puzzle: 'puzzle_mystery', party: 'party_minigames', sports: 'sports_racing', social: 'social_roleplay', strategy: 'strategy_defense' };
const CATEGORY_OF = (key) => FIRST_WORD[String(key || '').split('_')[0]] || null;

/**
 * The best guess for every look field, from what the record already says. `record` needs gameTypeKey; camera, tone, win,
 * players, playerCount, controls, setting, session and hudAmount improve it when present.
 */
export function lookGuess(lib, record) {
  const looks = looksOf(lib);
  if (!looks || !record || !record.gameTypeKey) return {};
  const cat = CATEGORY_OF(record.gameTypeKey);
  const base = { ...(looks.categoryDefaults[cat] || {}), ...(looks.typeOverrides[record.gameTypeKey] || {}) };
  const nudge = looks.toneNudges[record.tone] || {};
  const g = { style: base.style, light: null, fog: null, finish: null, characters: base.characters, worldBuild: base.worldBuild, menus: base.menus, hudAmount: base.hudAmount, outfit: base.outfit };
  if (nudge.style) g.style = nudge.style;
  /* The look worked out from the game's own world (look-match.js agreedStyle): it knows more than the game type does. */
  if (record.worldStyle && looks.styles[record.worldStyle]) g.style = record.worldStyle;
  /* The creator's own words (the description, references, their own look) point at a style, colours and light: those come first. */
  const hints = lookHints(record);
  if (hints.artStyle && looks.styles[hints.artStyle]) g.style = hints.artStyle;
  g.style = fitStyle(lib, g.style, base.style, record.camera);
  const style = lookEntry(lib, 'artStyle', g.style) || {};
  g.light = (hints.light && looks.lights[hints.light] ? hints.light : null) || nudge.light || style.light || 'bright-midday';
  g.fog = (hints.fog && looks.fogs[hints.fog] ? hints.fog : null) || nudge.fog || style.fog || 'none';
  g.finish = (hints.finish && looks.finishes[hints.finish] ? hints.finish : null) || nudge.finish || style.finish || 'clean';
  if (hints.characters && looks.characters[hints.characters]) g.characters = hints.characters;
  /* A style that is the palette (black and white, neon) sets the finish and light itself. */
  if (style.palette) { g.finish = style.finish; g.light = style.light; }
  /* A space setting starts at night. */
  if (/space|moon/.test(record.setting || '') && !style.palette && !hints.light) g.light = 'moonlit-night';
  g.artFamily = style.family || null;
  g.artStyle = g.style;
  delete g.style;
  /* The Style merge: the colours, the UI kit and the minimap follow the setting, the tone and the art style. */
  g.palette = !style.palette && hints.palette && looks.palettes[hints.palette] && hints.palette !== 'own' ? hints.palette : paletteGuess(lib, { ...record, artStyle: g.artStyle });
  g.menus = uiKitGuess(lib, { ...record, artStyle: g.artStyle });
  g.minimap = minimapGuess(lib, record);
  /* No player character: nobody else to dress, and nothing to follow. */
  if (record.camera === 'no-character') g.outfit = 'own-outfit';
  g.hudContents = hudString(hudGuess(lib, { ...record, hudAmount: record.hudAmount || g.hudAmount, camera: record.camera }));
  return g;
}

/** The HUD elements a game most likely needs, from the win condition, the players, the controls and the amount chosen. */
export function hudGuess(lib, record) {
  const looks = looksOf(lib);
  if (!looks) return [];
  const amount = record.hudAmount || 'trimmed';
  if (amount === 'nothing') return [];
  const cat = CATEGORY_OF(record.gameTypeKey);
  const win = (looks.hudByWin[record.win] || []).slice();
  let list = win.concat(looks.hudByCategory[cat] || []);
  if (record.controls === 'drive') list.push('speed');
  const teams = record.players === 'teams-against-each-other';
  if (teams) list.push('team-scores');
  if (record.players === 'on-your-own' || String(record.playerCount) === '1') list = list.filter((id) => id !== 'players-left');
  if (record.camera === 'no-character') list = list.filter((id) => !['health', 'shields', 'ammo-items', 'minimap'].includes(id));
  if (amount === 'full') list.push('health', 'shields', 'minimap');
  if (amount === 'minimal') list = win.concat(list.includes('interaction-prompts') ? ['interaction-prompts'] : []).concat(teams ? ['team-scores'] : []);
  /* Keep to elements that exist, once each, in the list's own order. */
  const ids = Object.keys(looks.hudElements);
  return ids.filter((id) => list.includes(id));
}

/**
 * Fill the look fields of a record. A field the creator chose (record.confirmed[field]) is kept if it is still valid;
 * every other field follows the best guess, so a changed tone or camera moves the guess along. A real brand sets the
 * style, colours and characters itself, so those are left empty.
 */
export function applyLookDefaults(record, lib) {
  if (!looksOf(lib) || !record.gameTypeKey) return record;
  const c = record.confirmed || {};
  const g = lookGuess(lib, record);
  const brand = isRealBrand(record.brandKey);
  const follow = (field) => {
    if (brand && ['artStyle', 'artFamily', 'palette', 'characters'].includes(field)) { record[field] = null; return; }
    if (c[field] && lookValid(lib, field, record[field])) return;
    record[field] = g[field] || null;
  };
  /* The style first: it is the family, the palette and the guess for the light and finish. */
  if (!brand && c.artStyle && lookValid(lib, 'artStyle', record.artStyle)) {
    record.artStyle = fitStyle(lib, record.artStyle, g.artStyle, record.camera);
    record.artFamily = familyOfStyle(lib, record.artStyle);
  } else if (!brand && c.artFamily && lookValid(lib, 'artFamily', record.artFamily) && stylesIn(lib, record.artFamily, record.camera).length) {
    /* A family picked, no style yet: the guess if it is in the family, else the family's first. */
    const inFamily = stylesIn(lib, record.artFamily, record.camera);
    record.artStyle = inFamily.includes(g.artStyle) ? g.artStyle : inFamily[0];
  } else {
    follow('artStyle');
    record.artFamily = brand ? null : familyOfStyle(lib, record.artStyle) || g.artFamily;
  }
  /* The rest of the guess depends on the style actually in the record. */
  const style = lookEntry(lib, 'artStyle', record.artStyle) || {};
  const g2 = lookGuess(lib, { ...record, tone: record.tone });
  const guessFor = { ...g2 };
  if (!brand && style.id) {
    const hint = lookHints(record);
    guessFor.light = (hint.light && looksOf(lib).lights[hint.light] ? hint.light : null) || (looksOf(lib).toneNudges[record.tone] || {}).light || style.light || g2.light;
    guessFor.finish = (hint.finish && looksOf(lib).finishes[hint.finish] ? hint.finish : null) || (looksOf(lib).toneNudges[record.tone] || {}).finish || style.finish || g2.finish;
    guessFor.fog = (hint.fog && looksOf(lib).fogs[hint.fog] ? hint.fog : null) || (looksOf(lib).toneNudges[record.tone] || {}).fog || style.fog || g2.fog;
    if (style.palette) { guessFor.light = style.light; guessFor.finish = style.finish; }
    guessFor.palette = !style.palette && hint.palette && looksOf(lib).palettes[hint.palette] && hint.palette !== 'own' ? hint.palette : paletteGuess(lib, record);
    guessFor.menus = uiKitGuess(lib, record);
  }
  /* An older menus pick (six plain choices) is now the nearest of the ten UI kits. */
  if (record.menus && lookEntry(lib, 'menus', record.menus) && lookEntry(lib, 'menus', record.menus).legacy) {
    record.menus = lookEntry(lib, 'menus', record.menus).id === 'themed' ? uiKitGuess(lib, record) : kitIdOf(lib, record.menus);
  }
  for (const field of ['palette', 'light', 'fog', 'finish', 'outfit', 'characters', 'worldBuild', 'menus', 'hudAmount', 'minimap']) {
    if (brand && ['palette', 'characters'].includes(field)) { record[field] = null; continue; }
    if (c[field] && lookValid(lib, field, record[field])) continue;
    record[field] = guessFor[field] || null;
  }
  /* The HUD list follows the amount, the win condition and the players until the creator ticks their own. */
  if (!(c.hudContents && record.hudContents != null)) record.hudContents = hudString(hudGuess(lib, record));
  else record.hudContents = hudString(hudList(record.hudContents).filter((id) => lookValid(lib, 'hudContents', id)));
  return record;
}

/** The look fields a link, the chat or a saved game may carry, checked against the library: [field, value] that fail. */
export function badLookValues(lib, record) {
  const bad = [];
  for (const field of LOOK_FIELDS) {
    const v = record[field];
    if (!v) continue;
    if (field === 'hudContents') { for (const id of hudList(v)) if (!lookValid(lib, 'hudContents', id)) bad.push([field, id]); }
    else if (!lookValid(lib, field, v)) bad.push([field, v]);
  }
  return bad;
}

export const PALETTE_ROLES = ['ground', 'structure', 'light', 'signal', 'objective', 'danger'];

/** "#RRGGBB,..." (six colours) as an array, or null when it is not six valid colours. */
export function ownPalette(text) {
  const list = String(text || '').split(',').map((x) => x.trim().toUpperCase());
  return list.length === 6 && list.every((c) => /^#[0-9A-F]{6}$/.test(c)) ? list : null;
}

/**
 * The six colours (role, name, hex, use) the document and the colour page use. A mood set brings its own; "the
 * setting's colours" are the place's (settingColours); "your own" keeps the setting's names and uses with the creator's
 * hex codes (record.paletteOwn).
 */
export function paletteColours(lib, record, settingColours) {
  const entry = lookEntry(lib, 'palette', record.palette);
  if (entry && entry.colours) return entry.colours;
  const base = settingColours || [];
  const own = entry && entry.own ? parseOwn(record.paletteOwn) : null;
  if (own && own.length === 8) return sixFromRoles(ownToRoles(own));
  return own && base.length === 6 ? base.map((c, i) => ({ ...c, hex: own[i] })) : base;
}

/**
 * What the document, the PDF and the kit pack list as the game's colours: the eight roles and the red health token for a palette
 * that has them (all the new ones, and your own), else the older six.
 */
export function paletteSwatches(lib, record, settingColours) {
  const entry = lookEntry(lib, 'palette', record.palette);
  const eight = (entry && entry.colors) || (entry && entry.own && (parseOwn(record.paletteOwn) || []).length === 8);
  if (!eight) return paletteColours(lib, record, settingColours);
  const roles = rolesFor(lib, record, settingColours);
  return [...ROLES8.map((r) => ({ role: r, name: ROLE_INFO[r].label, hex: roles[r], use: ROLE_INFO[r].use })), { role: 'life', name: 'Health', hex: roles.life || DEFAULT_LIFE, use: 'The red health bar and hearts' }];
}

const lum = (hex) => {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

/**
 * The one colour rule that breaks a game: the objective and the danger must stand out from the ground. Returns a plain
 * sentence, or '' when they do.
 */
export function readabilityWarning(colours) {
  const by = Object.fromEntries((colours || []).map((c) => [c.role, c.hex]));
  if (!by.ground) return '';
  const weak = ['objective', 'danger'].filter((r) => by[r] && contrast(by.ground, by[r]) < 1.8);
  if (!weak.length) return '';
  return `The ${weak.join(' and ')} colour${weak.length > 1 ? 's are' : ' is'} too close to the ground colour, so players may not see ${weak.length > 1 ? 'them' : 'it'}. Pick a lighter or darker one.`;
}

/* ---------- the document's Art direction section ---------- */

const VIEW_WORDS = {
  'first-person': 'First-person view',
  'over-the-shoulder': 'Over-the-shoulder view',
  'top-down': 'Top-down view',
  isometric: 'Isometric view',
  'side-on': 'Side-on view',
  fixed: 'Fixed-camera view',
  'no-character': 'Straight-on view of the board and menus'
};

const lower = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : '');
const endDot = (s) => String(s || '').trim().replace(/[.!?\s]*$/, '.');

/**
 * Everything the Art direction section says, from the record and the look data (support/art-style-route-proposal.md
 * section 4). `place` is { colours, phrase, direction } of the setting or the brand; `brandLabel` names the brand when one
 * sets the style, colours and characters. Returns null when the look data is not loaded.
 *
 *   rows     [{ title, line }]         one per heading: Art style, Colours, Light, World, Characters, Menus, HUD, Finish
 *   colours  [{ role, name, hex, use }]
 *   doable   { text, items: [{ title, line }] }   what is not Ready in UEFN, and what to expect
 *   build    [{ title, line }]   how the light, finish and HUD are made in UEFN
 *
 * The rows say what the game looks like and nothing about UEFN (2026-12-08): the UEFN detail is in doable and build,
 * which the document puts with the build notes, not in the art direction.
 *   prompt   the image prompt, assembled from data
 */
export function artDirection(lib, record, { place = {}, brandLabel = '' } = {}) {
  const looks = looksOf(lib);
  if (!looks) return null;
  const brand = Boolean(brandLabel);
  const entry = (field) => lookEntry(lib, field, record[field]);
  const style = brand ? null : entry('artStyle');
  const family = style ? lookEntry(lib, 'artFamily', style.family) : null;
  const light = entry('light');
  const fog = entry('fog');
  const finish = entry('finish');
  const world = entry('worldBuild');
  const menus = entry('menus');
  const hudAmount = entry('hudAmount');
  const minimapKind = hudList(record.hudContents).includes('minimap') ? entry('minimap') : null;
  const outfit = entry('outfit');
  const characters = brand ? null : entry('characters');
  const colours = paletteColours(lib, record, place.colours || []);
  const hud = hudList(record.hudContents).map((id) => lookEntry(lib, 'hudContents', id)).filter(Boolean);

  const rows = [];
  const mine = brand ? '' : lookSaid(record);
  const quoted = `“${String(record.lookText || '').replace(/\s+/g, ' ').trim().replace(/\.$/, '')}.”`;
  /* What they named really looks like this, so it is said in those words; a choice of their own is said as they chose it (look-brief.js). */
  const lead = (field) => (brand ? null : briefAnswer(record, field));
  const brief = brand ? null : briefOf(record);
  const led = { style: lead('artStyle'), light: lead('light'), palette: lead('palette'), finish: lead('finish'), fog: lead('fog') };
  if (led.style) rows.push({ title: 'Art style', line: `${ledName(led.style) ? `${ledName(led.style)}, ${briefSource(brief)}. ` : ''}${led.style.line}` });
  else if (style && mine && !pickedByHand(record, 'artStyle')) rows.push({ title: 'Art style', line: `${quoted} Those are your words, and they lead. Of Forge's own styles, ${style.label} is the nearest: a starting point for building, not how it should look.` });
  else if (style && mine) { const agrees = agreesWith(mine, style.line || '') === (style.line || ''); rows.push({ title: 'Art style', line: `${quoted} Those are your words, and they lead. Built in the style you picked: ${style.label}${agrees && style.line ? `. ${endDot(style.line)}` : ', where that does not go against them.'}` }); }
  else if (style) rows.push({ title: 'Art style', line: `${style.label}${family ? ` (${family.label})` : ''}. ${endDot(style.line)}` });
  else rows.push({ title: 'Art style', line: `Set by ${brandLabel}: the game follows its look.` });
  if (brief && (brief.shapes || brief.detail)) rows.push({ title: 'Shapes', line: [brief.shapes, brief.detail].filter(Boolean).map(endDot).join(' ') });
  if (touchLine(brief)) rows.push({ title: 'Touches', line: brief.touches.map((x) => endDot(`${x.what}${x.from ? ` (${x.from})` : ''}`)).join(' ') });
  if (led.palette) rows.push({ title: 'Colours', line: `${led.palette.line} The colours below are the nearest set to start from.` });
  else rows.push({ title: 'Colours', line: brand ? `Set by ${brandLabel}.` : record.palette === 'own' ? `Your own colours${record.paletteMade ? ' (made with a colour harmony rule)' : ''}, shown below.` : `${(entry('palette') || {}).label || 'The setting’s colours'}. Shown below.` });
  /* Colours they wrote down that the set does not have: said openly. */
  const missed = !brand && !led.palette && colours.length ? paletteMisses(coloursAsked(record), colours.filter((x) => !['warning', 'success', 'life'].includes(x.role)).flatMap((x) => [x.name, plainColour(x.hex)])) : [];
  if (missed.length) rows.push({ title: 'Your words and this set of colours', line: `You wrote ${missed.join(', ')}, and this set has ${missed.length > 1 ? 'none of those' : 'none of that'}. The pictures follow your words. Use the set for the title, the buttons and the screens, or pick another one.` });
  const letters = brand ? null : letteringById(record.lettering);
  if (letters) rows.push({ title: 'Lettering', line: letteringLine(letters) });
  const later = (lightAsked(record) || {}).later;
  if (led.light && !later) rows.push({ title: 'Light', line: [ledName(led.light) ? endDot(ledName(led.light)) : '', led.light.line, led.fog ? led.fog.line : ''].filter(Boolean).join(' ') });
  else if (light && !brand && lightAsked(record)) {
    const asked = lightAsked(record), byHand = !later && pickedByHand(record, 'light');
    rows.push({ title: 'Light', line: byHand && light.id !== asked.id ? `${light.label}, which you picked. ${endDot(light.line)} You also wrote “${asked.words}”: change one of them if they should not both be true.` : lightLine(asked, light) });
  } else if (light) rows.push({ title: 'Light', line: `${light.label}${fog && fog.id !== 'none' ? `, ${lower(fog.label)}` : ''}. ${endDot(light.line)}` });
  if (world) rows.push({ title: 'World', line: `${world.label}. ${endDot(world.doc)}` });
  const people = [outfit ? endDot(outfit.doc) : '', characters && record.camera !== 'no-character' ? `Characters you add: ${characters.label}. ${endDot(characters.doc)}` : ''].filter(Boolean).join(' ');
  if (people) rows.push({ title: 'Characters', line: people });
  const menuWords = String(((record.over || {}).look || {}).menus || '').trim();
  if (menus) rows.push({ title: 'UI style', line: menuWords ? `${menus.label}, to your words: ${endDot(menuWords)}` : `${menus.label}. ${endDot(menus.doc)}` });
  if (hudAmount) rows.push({ title: 'HUD', line: `${hudAmount.label}${hud.length ? `: ${hud.map((h) => lower(h.label)).join(', ')}` : ''}. ${endDot(hudAmount.doc)}${minimapKind ? ` Minimap: ${lower(minimapKind.label)}. ${endDot(minimapKind.doc)}` : ''}` });
  if (led.finish) rows.push({ title: 'Finish', line: led.finish.line });
  else if (finish) rows.push({ title: 'Finish', line: `${finish.label}. ${endDot(finish.line)}` });

  /* What the picture was told to leave out; a pick of their own may be just that, so then it is not said (server/look-brief.mjs). */
  if (brief && brief.avoid && !['artStyle', 'palette', 'light', 'fog', 'finish'].some((f) => pickedByHand(record, f))) rows.push({ title: 'Never', line: endDot(brief.avoid) });

  /* How the look is made in UEFN, for the build notes. */
  const build = [];
  if (light) build.push({ title: `Light: ${light.label}`, line: `${endDot(light.uefn)}${fog && fog.id !== 'none' ? ` ${endDot(fog.uefn)}` : ''}` });
  if (finish && finish.recipe) build.push({ title: `Finish: ${finish.label}`, line: `${endDot(finish.recipe)}${finish.test ? ' Not yet tried in a test island.' : ''}` });
  if (hudAmount) build.push({ title: 'HUD', line: `The crosshair and the game-mode panel cannot be hidden in UEFN.${hud.length ? ` Drawn by: ${[...new Set(hud.map((h) => h.device))].join('; ')}.` : ''}` });

  /* "Is it doable?": every choice that is not Ready, with what to expect. */
  const picks = [['Art style', style], ['World', world], ['Characters', characters], ['UI style', menus], ['Players', outfit], ['Finish', finish], ['HUD', hudAmount]];
  const notReady = picks.filter(([, e]) => e && e.uefn && e.uefn !== 'ready');
  const items = notReady.map(([title, e]) => ({ title: `${title}: ${e.label}. ${RATING_LABELS[e.uefn]}`, line: endDot(e.takes || e.doc || e.recipe || e.line) }));
  if (outfit && outfit.business) items.push({ title: 'Players: what you give up', line: `${endDot(outfit.business)} See the Fortnite Developer Rules.` });
  const hard = notReady.some(([, e]) => e.uefn === 'hard');
  const doable = {
    text: !notReady.length ? 'Everything here is Ready in UEFN.' : hard ? 'Some of this is hard in UEFN. It is still your game: here is what to expect.' : 'All of this can be done in UEFN, and some of it needs custom work.',
    items
  };

  /* The image prompt: the style's look words, the camera's view words, the setting, the light, the colours with their hex
   * codes, the finish words, and no text. Never written by hand. */
  const by = Object.fromEntries(colours.map((c) => [c.role, c]));
  const drawn = promptBrief(brief);
  const ownWay = (field) => Boolean(brief && brief.edited && !pickedByHand(record, field));
  const pieces = [
    `${VIEW_WORDS[record.camera] || 'Wide view'}${place.phrase ? ` of a place ${place.phrase}` : ''}`,
    led.style ? drawn.made : style ? style.look : 'a stylised 3D look',
    brief ? drawn.shapes : '',
    led.palette ? `colours: ${drawn.colours}` : '',
    led.light ? drawn.light : light ? light.words : '',
    led.fog ? drawn.air : ownWay('fog') ? '' : fog && fog.id !== 'none' ? fog.words : '',
    !led.palette && by.light ? `${lower(by.light.name)} ${by.light.hex} for the lights` : '',
    !led.palette && by.objective ? `${lower(by.objective.name)} ${by.objective.hex} for what the player is after` : '',
    !led.palette && by.danger ? `${lower(by.danger.name)} ${by.danger.hex} for the threat` : '',
    brief ? touchLine(drawn) : '',
    led.finish ? [drawn.surfaces, drawn.materials].filter(Boolean).join('. ') : ownWay('finish') ? '' : finish && finish.id !== 'clean' ? finish.words : '',
    hudAmount ? `${lower(hudAmount.label)} HUD` : '',
    'no text, no logos'
  ].filter(Boolean);
  const prompt = `${pieces.join(', ')}.`;
  /* The style guide (2026-12-14, the design council): the creator's feeling, references, keep and never, with the look
   * choices, and the fixed block every image prompt starts from. */
  const guide = styleGuide(record, {
    style, family, light, fog, finish, world, outfit, characters, brief, led,
    colours: paletteColours(lib, record, place.colours || []),
    placePhrase: place.phrase || '',
    tone: (lib.tone || {})[record.tone] || null,
    view: VIEW_WORDS[record.camera] || 'Wide view'
  });
  return { rows, colours: paletteSwatches(lib, record, place.colours || []), doable, build, prompt: mine ? guide.prompts.world : prompt, guide };
}
