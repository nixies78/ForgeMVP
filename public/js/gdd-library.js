/**
 * gdd-library.js - assembles the pre-written parts of a game design document from the content library.
 *
 * The library (public/data/library/*.json) holds short pieces of text, each written once and owned by one
 * thing a creator can choose: a game type, a setting (or brand), a tone, a world shape or a player setup.
 * `recipes.json` says which pieces make each GDD section. This file follows the recipes. It writes no
 * prose and calls no model: the same design record always produces the same sections.
 *
 * Pure functions, no DOM, so the browser and `node tests/library.test.mjs` run the same code.
 * Format and rules: support/gdd-content-library.md. Record fields: support/gdd-design-record.md.
 *
 *   const lib = await loadLibrary(fetchJson);        // fetchJson(path) -> parsed JSON
 *   const gdd = assembleGdd(lib, record);            // { strapline, sections, scope, sources, missing }
 *   const problems = checkLibrary(lib);              // [] when every entry is well formed
 */

import { letteringById, letteringFonts } from './lettering.js';
import { article, endSentence } from '../concepts/randomiser-1-slots/randomiser.js';
import { mergeStyle } from './style/style.js';

/** The other library files loadLibrary reads, each in its own try block. */
const OTHER_FILES = ['inferred-defaults.json', 'settings-drafted.json', 'setting-groups.json', 'tones-drafted.json', 'tone-families.json', 'play-defaults.json', 'win-conditions.json', 'looks.json', 'business.json', 'style.json', 'style-palettes.json', 'world-lists.json', 'look-pictures.json'];

/** Library kinds, the key a record uses to choose an entry, and the file each lives in. */
export const KINDS = {
  gameType: { file: 'game-types.json', recordKey: 'gameTypeKey' },
  setting: { file: 'settings.json', recordKey: 'setting' },
  brand: { file: 'brands.json', recordKey: 'brandKey' },
  tone: { file: 'tones.json', recordKey: 'tone' },
  world: { file: 'worlds.json', recordKey: 'world' },
  players: { file: 'players.json', recordKey: 'players' }
};

/**
 * Load the library. `fetchJson(relativePath)` reads one file under public/data/library/. A kind whose file
 * does not exist yet (brands, before any are written) loads as empty rather than failing.
 */
export async function loadLibrary(fetchOne) {
  /* Every file is asked for at once, up front, so the page waits one round trip for the whole library instead of one
   * per file (the reading below still goes in order and finds each answer already on its way). A file that does not
   * exist still fails in the place that reads it, as before. */
  const asked = new Map();
  const fetchJson = (file) => {
    if (!asked.has(file)) asked.set(file, Promise.resolve().then(() => fetchOne(file)));
    return asked.get(file);
  };
  for (const file of ['recipes.json', 'fonts.json', ...Object.values(KINDS).map((k) => k.file), ...OTHER_FILES]) fetchJson(file).catch(() => {});
  const lib = { recipes: await fetchJson('recipes.json'), fonts: await fetchJson('fonts.json') };
  for (const [kind, { file }] of Object.entries(KINDS)) {
    try {
      lib[kind] = (await fetchJson(file)).entries || {};
    } catch {
      lib[kind] = {};
    }
  }
  /* Draft "How it plays" defaults for the game types not reviewed yet (source 'inferred', reviewed false).
   * Kept apart from the entries: they pre-select answers and nothing else, and are never offered as content. */
  try {
    lib.inferredDefaults = (await fetchJson('inferred-defaults.json')).entries || {};
  } catch {
    lib.inferredDefaults = {};
  }
  /* The "Where is it set?" list (2026-12-05): nine groups of settings, and a drafted entry for every setting the
   * owner has not reviewed yet (source 'drafted', status 'draft'). A reviewed entry always wins over a draft. */
  try {
    const drafted = (await fetchJson('settings-drafted.json')).entries || {};
    for (const [id, entry] of Object.entries(drafted)) if (!lib.setting[id]) lib.setting[id] = entry;
  } catch {
    /* no drafts: the reviewed settings only */
  }
  try {
    lib.settingGroups = (await fetchJson('setting-groups.json')).groups || [];
  } catch {
    lib.settingGroups = [];
  }
  /* The tone list (2026-12-06): six drafted tones beside the 13 reviewed ones (source 'drafted', status 'draft';
   * a reviewed entry always wins), and the five families the tone screen shows them in. */
  try {
    const drafted = (await fetchJson('tones-drafted.json')).entries || {};
    for (const [id, entry] of Object.entries(drafted)) if (!lib.tone[id]) lib.tone[id] = entry;
  } catch {
    /* no drafts: the reviewed tones only */
  }
  try {
    lib.toneFamilies = (await fetchJson('tone-families.json')).families || [];
  } catch {
    lib.toneFamilies = [];
  }
  /* Best-guess camera and controls for every game type (2026-12-06), drafted (reviewed false). */
  try {
    lib.playDefaults = (await fetchJson('play-defaults.json')).entries || {};
  } catch {
    lib.playDefaults = {};
  }
  /* How you win (2026-12-06): every type's best guess and what suits it, the 17 conditions and their five groups. */
  try {
    lib.winConditions = await fetchJson('win-conditions.json');
  } catch {
    lib.winConditions = null;
  }
  /* How it looks (2026-12-06): the art styles and every other look choice, with the defaults per type. */
  try {
    lib.looks = await fetchJson('looks.json');
  } catch {
    lib.looks = null;
  }
  /* The business case's data (2026-12-07): audiences, the five ways to earn, reference games and risk flags. */
  try {
    lib.business = await fetchJson('business.json');
  } catch {
    lib.business = null;
  }
  /* The Style merge (2026-12-07): palettes with eight roles, the ten UI kits, the minimap kinds and the lookup tables. */
  try {
    const [style, palettes] = await Promise.all([fetchJson('style.json'), fetchJson('style-palettes.json')]);
    mergeStyle(lib, style, palettes);
  } catch {
    lib.style = null;
  }
  /* The tested setting, theme, style and kit lists (2026-12-21, world-lists.js): the setting and theme pages and the starter pack. */
  try {
    lib.worldLists = await fetchJson('world-lists.json');
  } catch {
    lib.worldLists = null;
  }
  /* The real pictures of each look, for the look step (2026-12-27, look-match.js). */
  try {
    lib.lookPictures = await fetchJson('look-pictures.json');
  } catch {
    lib.lookPictures = null;
  }
  return lib;
}

/** The setting the creator described in their own words (record.settingText), when they chose "Describe your own". */
export const OWN_SETTING = 'your-own';
/** "Not sure yet": a neutral entry, so the document still has a look to build in until the setting is chosen. */
export const OPEN_SETTING = 'not-sure-yet';

/**
 * The library entry a record's setting uses. For "Describe your own" it is the generic entry with the creator's
 * words put in as the name, the phrase and the start of the direction; every other part stays generic.
 */
export function settingEntry(lib, record) {
  const entry = record && record.setting ? (lib.setting || {})[record.setting] : null;
  if (!entry) return null;
  const text = String((record && record.settingText) || '').trim().replace(/[.!?\s]+$/, '');
  if (record.setting !== OWN_SETTING || !text) return entry;
  const name = text.charAt(0).toUpperCase() + text.slice(1);
  return {
    ...entry,
    label: name,
    parts: { ...entry.parts, phrase: `set in ${text.charAt(0).toLowerCase()}${text.slice(1)}`, direction: `${name}. ${entry.parts.direction}` }
  };
}

/** The name of a record's setting, for a summary line: the creator's own words for "Describe your own". */
export function settingName(lib, record) {
  const entry = settingEntry(lib, record);
  return entry ? entry.label : (record && record.setting) || '';
}

/** Entries a creator may be offered: reviewed only, or every entry in dev mode (library decision 4). */
export function offered(lib, kind, { devMode = false } = {}) {
  return Object.values(lib[kind] || {}).filter((e) => devMode || e.status === 'reviewed');
}

const ref = (kind, entry, part) => `${kind}/${entry.id}@${entry.version}#${part}`;

/**
 * Assemble every library-made section of a GDD from a design record.
 *
 * record: { gameTypeKey, setting, brandKey, tone, world, players, playerCount, session,
 *           experienceLevel, team }. `setting` is a flavour slug; when `brandKey` is a real brand the
 *           brand's entry is used in its place (design-record decision 3).
 *
 * Returns the sections as structured data, not markup: the GDD renderer and the sign-off page lay them
 * out. Every section carries `sources`, the exact entry, version and part each piece came from, so the
 * sign-off page can show provenance and re-assemble after a change. `missing` lists any entry the record
 * asked for that the library does not have; the sections that needed it are left out, never invented.
 */
export function assembleGdd(lib, record) {
  const missing = [];
  const pick = (kind, id) => {
    const entry = id ? (lib[kind] || {})[id] : null;
    if (!entry) missing.push(`${kind}/${id || '(none)'}`);
    return entry || null;
  };

  const brandChosen = record.brandKey && record.brandKey !== 'original';
  const type = pick('gameType', record.gameTypeKey);
  const place = brandChosen ? pick('brand', record.brandKey) : pick('setting', record.setting) && settingEntry(lib, record);
  const placeKind = brandChosen ? 'brand' : 'setting';
  const tone = pick('tone', record.tone);
  const world = pick('world', record.world);
  const players = pick('players', record.players);

  const palette = place ? Object.fromEntries(place.parts.palette.map((c) => [c.role, c])) : {};
  const fill = (text) =>
    String(text)
      .replace(/\{palette\.([a-z]+)\}/g, (m, role) => (palette[role] ? palette[role].name : m))
      .replace(/\{type\.noun\}/g, type ? type.parts.noun : '{type.noun}')
      .replace(/\{setting\.label\}/g, place ? place.label : '{setting.label}');

  const sections = {};
  const sources = {};
  const put = (id, value, refs) => {
    sections[id] = value;
    sources[id] = refs;
  };

  if (type && place && tone) {
    const noun = type.parts.noun;
    put('strapline', `${article(noun)} ${noun}, ${endSentence(place.parts.phrase)} ${endSentence(tone.label)}`, [
      ref('gameType', type, 'noun'), ref(placeKind, place, 'phrase'), ref('tone', tone, 'label')
    ]);
  }
  if (type && tone) {
    put('hook', fill(`${type.parts.hook} ${tone.parts.hookLine}`), [ref('gameType', type, 'hook'), ref('tone', tone, 'hookLine')]);
  }
  if (type && players && tone) {
    put('pillars', [type.parts.pillar, players.parts.pillar, tone.parts.pillar].map((p) => ({ title: p.title, line: fill(p.line) })), [
      ref('gameType', type, 'pillar'), ref('players', players, 'pillar'), ref('tone', tone, 'pillar')
    ]);
  }
  if (place && tone) {
    put('art', {
      lead: `${place.parts.direction} ${tone.parts.lighting}`,
      inspirations: place.parts.inspirations,
      awayFromDefault: [...place.parts.awayFromDefault, tone.parts.awayFromDefault]
    }, [
      ref(placeKind, place, 'direction'), ref('tone', tone, 'lighting'), ref(placeKind, place, 'inspirations'),
      ref(placeKind, place, 'awayFromDefault'), ref('tone', tone, 'awayFromDefault')
    ]);
  }
  if (place && type) {
    const fonts = new Map((lib.fonts.fonts || []).map((f) => [f.id, f]));
    put('typeAndColour', {
      palette: place.parts.palette,
      colourRule: fill(type.parts.colourRule),
      fonts: letteringById(record.lettering) ? letteringFonts(letteringById(record.lettering)) : place.parts.fonts.map((f) => ({ ...f, family: (fonts.get(f.font) || {}).family || f.font, licence: (fonts.get(f.font) || {}).licence || '' }))
    }, [ref(placeKind, place, 'palette'), ref('gameType', type, 'colourRule'), ref(placeKind, place, 'fonts')]);
  }
  if (world && type && tone && place) {
    const labels = lib.recipes.pacingLabels[record.session] || lib.recipes.pacingLabels['5-15-minutes'];
    put('level', {
      layout: world.parts.layout,
      rules: world.parts.rules,
      pacing: lib.recipes.pacingStages.map((stage, i) => ({ label: labels[i], text: fill(type.parts.pacing[stage]) })),
      pacingNote: tone.parts.pacingNote,
      places: place.parts.places,
      greybox: world.parts.greybox
    }, [
      ref('world', world, 'layout'), ref('world', world, 'rules'), ref('gameType', type, 'pacing'),
      ref('tone', tone, 'pacingNote'), ref(placeKind, place, 'places'), ref('world', world, 'greybox')
    ]);
  }
  if (type) put('firstMinute', type.parts.firstMinute.map(fill), [ref('gameType', type, 'firstMinute')]);
  if (place && tone && type) {
    put('audio', fill(`${place.parts.soundscape} ${tone.parts.music} ${type.parts.cues}`), [
      ref(placeKind, place, 'soundscape'), ref('tone', tone, 'music'), ref('gameType', type, 'cues')
    ]);
  }
  if (type && players) {
    put('risks', [...type.parts.risks, players.parts.risk].map((r) => ({ title: r.title, line: fill(r.line) })), [
      ref('gameType', type, 'risks'), ref('players', players, 'risk')
    ]);
  }

  return { strapline: sections.strapline || '', sections, sources, scope: scopeBand(lib, record, type), missing };
}

/** The GDD's rough size (design-record decision 7), from recipes.json `scopeRule`. */
export function scopeBand(lib, record, type) {
  const rule = lib.recipes.scopeRule;
  if (!type) return null;
  let points = rule.base[type.parts.scope] || 0;
  for (const add of rule.add) if (record[add.field] === add.equals) points += add.points;
  const band = rule.bands.find((b) => points <= b.upTo);
  return { points, label: band ? band.label : '' };
}

/* ---------------------------------------------------------------------------------------------------- */
/* Checking the library                                                                                  */
/* ---------------------------------------------------------------------------------------------------- */

const words = (s) => String(s).trim().split(/\s+/).filter(Boolean).length;
const isText = (v) => typeof v === 'string' && v.trim().length > 0;

/**
 * Every problem with the library's entries, as readable strings. Checks each entry against its kind in
 * recipes.json (parts present, shapes, counts, word budgets), the style rules (no digits, no "must not"
 * words, only known tokens), and the palette and font rules. Combination checks live in the test.
 */
export function checkLibrary(lib) {
  const problems = [];
  const { kinds, style, vocab } = lib.recipes;
  const fontsById = new Map((lib.fonts.fonts || []).map((f) => [f.id, f]));
  const banned = style.mustNot.map((w) => ({ w, re: new RegExp(`(^|[^a-z])${w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`, 'i') }));

  for (const [kind, spec] of Object.entries(kinds)) {
    for (const [key, entry] of Object.entries(lib[kind] || {})) {
      const at = (part, msg) => problems.push(`${kind}/${key}${part ? `#${part}` : ''}: ${msg}`);
      if (entry.id !== key) at('', `id "${entry.id}" does not match its key`);
      if (!isText(entry.label)) at('', 'has no label');
      if (!Number.isInteger(entry.version) || entry.version < 1) at('', 'version must be a whole number from one');
      if (!['draft', 'reviewed'].includes(entry.status)) at('', 'status must be draft or reviewed');
      const parts = entry.parts || {};
      for (const extra of Object.keys(parts)) if (!spec.parts[extra]) at(extra, 'is not a part of this kind');

      /** Prose checks for one string: budget, digits, banned words, tokens. */
      const prose = (part, text, budget, label = '') => {
        const where = label ? `${part} ${label}` : part;
        if (!isText(text)) return at(part, `${label || 'text'} is empty`);
        if (budget && words(text) > budget) at(part, `${label || 'text'} is ${words(text)} words (budget ${budget})`);
        if (style.noDigits && /\d/.test(text)) at(part, `${label || 'text'} contains a digit: "${text}"`);
        /* An entry may name itself: a brand's phrase is "set in the world of <brand>", and some brand names
         * are on the list only because they are also games. */
        const own = String(text).split(entry.label).join(' ');
        for (const { w, re } of banned) if (re.test(own)) at(part, `${label || 'text'} uses "${w}"`);
        for (const token of text.match(/\{[^}]*\}/g) || []) {
          if (!style.tokens.includes(token)) at(part, `unknown token ${token} in ${where}`);
        }
      };
      const titled = (part, v, s, label) => {
        if (!v || typeof v !== 'object') return at(part, `${label || ''} must be {title, line}`);
        prose(part, v.title, s.title, `${label || ''} title`.trim());
        prose(part, v.line, s.words, `${label || ''} line`.trim());
      };
      const list = (part, v, s, each) => {
        if (!Array.isArray(v)) return at(part, 'must be a list');
        if (s.count && v.length !== s.count) at(part, `has ${v.length} items (needs ${s.count})`);
        v.forEach((item, i) => each(item, `item ${i + 1}`));
      };

      for (const [part, s] of Object.entries(spec.parts)) {
        const v = parts[part];
        if (v === undefined) {
          at(part, 'is missing');
          continue;
        }
        switch (s.shape) {
          case 'phrase':
          case 'text':
            prose(part, v, s.words);
            break;
          case 'titled':
            titled(part, v, s);
            break;
          case 'titledList':
            list(part, v, s, (item, label) => titled(part, item, s, label));
            break;
          case 'placeList':
            list(part, v, s, (item, label) => {
              prose(part, item && item.name, s.title, `${label} name`);
              prose(part, item && item.line, s.words, `${label} line`);
            });
            break;
          case 'lines':
            list(part, v, s, (item, label) => prose(part, item, s.words, label));
            break;
          case 'compare':
            prose(part, v && v.fortnite, s.fortnite, 'fortnite');
            prose(part, v && v.ours, s.words, 'ours');
            break;
          case 'compareList':
            list(part, v, s, (item, label) => {
              prose(part, item && item.fortnite, s.fortnite, `${label} fortnite`);
              prose(part, item && item.ours, s.words, `${label} ours`);
            });
            break;
          case 'pacing':
            for (const stage of lib.recipes.pacingStages) prose(part, v && v[stage], s.words, stage);
            break;
          case 'defaults':
            for (const field of ['verb', 'players', 'playerCount', 'world', 'session']) {
              if (!vocab[field].includes(v && v[field])) at(part, `${field} "${v && v[field]}" is not a record value`);
            }
            if (!v || !(lib.tone || {})[v.tone]) at(part, `tone "${v && v.tone}" is not a tone in the library`);
            break;
          case 'scope':
            if (!vocab.scope.includes(v)) at(part, `"${v}" must be one of ${vocab.scope.join(', ')}`);
            break;
          case 'palette': {
            if (!Array.isArray(v)) {
              at(part, 'must be a list');
              break;
            }
            const roles = v.map((c) => c.role);
            for (const role of vocab.paletteRoles) {
              const n = roles.filter((r) => r === role).length;
              if (n !== 1) at(part, `needs exactly one ${role} colour (has ${n})`);
            }
            if (v.length !== vocab.paletteRoles.length) at(part, `has ${v.length} colours (needs ${vocab.paletteRoles.length})`);
            const hexes = new Set();
            for (const c of v) {
              if (!/^#[0-9A-F]{6}$/.test(c.hex || '')) at(part, `${c.role} hex "${c.hex}" must be #RRGGBB in capitals`);
              if (hexes.has(c.hex)) at(part, `${c.hex} is used twice`);
              hexes.add(c.hex);
              prose(part, c.name, 3, `${c.role} name`);
              prose(part, c.use, 8, `${c.role} use`);
            }
            break;
          }
          case 'fonts': {
            if (!Array.isArray(v)) {
              at(part, 'must be a list');
              break;
            }
            for (const voice of vocab.fontVoices) {
              const n = v.filter((f) => f.voice === voice).length;
              if (n !== 1) at(part, `needs exactly one ${voice} face (has ${n})`);
            }
            for (const f of v) {
              const font = fontsById.get(f.font);
              if (!font) at(part, `font "${f.font}" is not on the shortlist`);
              else if (!font.voices.includes(f.voice)) at(part, `${font.family} is not listed for the ${f.voice} voice`);
              prose(part, f.why, 15, `${f.voice} why`);
              prose(part, f.rule, 15, `${f.voice} rule`);
            }
            break;
          }
          default:
            at(part, `unknown shape "${s.shape}" in recipes.json`);
        }
      }
    }
  }
  return problems;
}
