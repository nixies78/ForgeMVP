/**
 * world-lists.js - the tested setting, theme, style and kit lists (2026-12-21, Edward: "change the questions so they fit the art
 * style and stuff that we've come up with now"; the hub's ArtStyles_QuestionFlow page, decisions 1-6).
 *
 * The data is public/data/library/world-lists.json (built from the GameBuilderCloud round 3/4 lists):
 *   - 50 settings in 7 groups (the 46 tested, plus four that cover the Forge places that fitted poorly), each with the Forge
 *     place whose picture it reuses and the place the record keeps when one place is the whole setting;
 *   - 65 themes in 11 groups ("What is it about?");
 *   - Forge's 71 places, each mapped to a setting (and a theme where it carries one);
 *   - Forge's 28 art styles, each mapped to one of 12 main styles and one of 10 asset bases (the base decides the asset pack);
 *   - the 16 gameplay kits and each kind of game's kit (the nearest one where none fits well);
 *   - the starter pack: about 26 named items from the setting, the theme and the kit, of which the creator may swap 5.
 *
 * The record keeps `worldSetting` (a setting id), `themes` (one or two theme ids, comma-joined) and `starterSwaps` (the
 * swaps, "old>new" item ids, comma-joined). `setting` stays a Forge place id where one place is the whole setting, so every
 * page and the document that read a place still work; otherwise it is "Describe your own" with the setting's name.
 *
 * Pure functions, no DOM.
 */

import { ratingId, RATINGS } from './age-rating.js';

export const MAX_THEMES = 2;
export const MAX_SWAPS = 5;
/** How many of each the starter pack shows. */
export const PACK_SLOTS = [
  { id: 'places', label: 'Places', from: 'environment', count: 5 },
  { id: 'props', label: 'Props', from: 'props', count: 6 },
  { id: 'enemies', label: 'Enemies', from: 'enemies', count: 5 },
  { id: 'characters', label: 'Characters', from: 'characters', count: 5 },
  { id: 'ui', label: 'Screens and HUD', from: 'ui', count: 5 }
];

export const worldOf = (lib) => (lib && lib.worldLists && lib.worldLists.settings ? lib.worldLists : null);
export const settingById = (lib, id) => ((worldOf(lib) || {}).settings || {})[id] || null;
export const themeById = (lib, id) => ((worldOf(lib) || {}).themes || {})[id] || null;
export const themeList = (value) => String(value || '').split(',').map((s) => s.trim()).filter(Boolean);

/** The setting a Forge place belongs to, or null. */
export function settingOfPlace(lib, placeId) {
  const m = ((worldOf(lib) || {}).placeMap || {})[placeId];
  return m ? m.setting : null;
}

/** The theme a Forge place carries (a shopping mall is shops and retail), or null. */
export function themeOfPlace(lib, placeId) {
  const m = ((worldOf(lib) || {}).placeMap || {})[placeId];
  return m ? m.theme : null;
}

/** The record's setting: its own, or the one its Forge place belongs to. */
export function worldSettingOf(lib, record) {
  if (record && record.worldSetting && settingById(lib, record.worldSetting)) return record.worldSetting;
  return record && record.setting ? settingOfPlace(lib, record.setting) : null;
}

/**
 * The Forge place a setting puts in the record: the record's own place when it belongs to this setting (a hospital stays a
 * hospital), else the one place that is the whole setting, else null ("Describe your own" with the setting's name).
 */
export function placeForSetting(lib, settingId, currentPlace = null) {
  const s = settingById(lib, settingId);
  if (!s) return null;
  if (currentPlace && s.places.includes(currentPlace)) return currentPlace;
  return s.place || null;
}

/** The creator's age band as an age in years (PEGI), or null. */
function ageOf(record) {
  const id = ratingId(record && record.ageBand);
  const r = RATINGS.find((x) => x.id === id);
  return r ? r.age : null;
}

/* Themes left out for young players: the gory and grown-up ones (the spec: "rules out gory themes for young ratings"). */
const GROWN_UP = new Set(['zombies-outbreak', 'killers-and-creature-horror', 'demons-and-occult', 'war-military', 'tactical-counter-terror', 'gambling-and-casino', 'heist-and-crime', 'romance-and-dating']);
const SCARY = new Set(['ghosts-and-paranormal']);

/** Is a theme offered for this record's age band. */
export function themeSuits(record, themeId) {
  const age = ageOf(record);
  if (age === null) return true;
  if (age < 12 && GROWN_UP.has(themeId)) return false;
  if (age < 7 && SCARY.has(themeId)) return false;
  return true;
}

/** The theme groups with the themes this record may pick. */
export function themeGroupsFor(lib, record) {
  const w = worldOf(lib);
  if (!w) return [];
  return w.themeGroups.map((g) => ({ ...g, themes: g.themes.filter((id) => themeSuits(record, id)) })).filter((g) => g.themes.length);
}

/**
 * Up to five themes to suggest first: the creator's or the AI's own, the theme the record's Forge place carries, the themes games
 * in that setting are most often about, then the themes whose examples share a game with the setting's.
 */
export function suggestedThemes(lib, record, guesses = []) {
  const w = worldOf(lib);
  if (!w) return [];
  const out = [];
  const add = (id) => { if (id && w.themes[id] && !out.includes(id) && themeSuits(record, id)) out.push(id); };
  for (const id of themeList(record && record.themes)) add(id);
  for (const id of guesses) add(id);
  if (record && record.setting) add(themeOfPlace(lib, record.setting));
  const s = settingById(lib, worldSettingOf(lib, record));
  if (s) {
    /* What games in this setting are most often about (the 629 labelled games of the round-3 test). */
    for (const id of (w.settingThemes || {})[s.id] || []) add(id);
    const games = new Set(s.examples.map((x) => x.toLowerCase()));
    for (const t of Object.values(w.themes)) if (t.examples.some((x) => games.has(x.toLowerCase()))) add(t.id);
    /* Places of this setting that carry a theme (the industrial site carries factories and engineering). */
    for (const p of s.places) add(themeOfPlace(lib, p));
  }
  return out.slice(0, 5);
}

/** The asset base behind a Forge art style, and its main style ({ main, base, addon, mainLabel, baseLabel }), or null. */
export function styleBaseOf(lib, artStyle) {
  const w = worldOf(lib);
  const m = w && w.styleMap[artStyle];
  if (!m) return null;
  return { ...m, mainLabel: w.mainStyles[m.main] || m.main, baseLabel: w.bases[m.base] || m.base };
}

/** The kind of game a record's route settled (route.v2.kind), or null. */
export function kindIdOf(record) {
  const v = record && record.route && record.route.v2;
  return (v && v.kind) || null;
}

/** The gameplay kit of the record's kind of game ({ id, label, props, ui }), or null. */
export function kitOf(lib, record) {
  const w = worldOf(lib);
  if (!w) return null;
  const id = w.kindKit[kindIdOf(record)] || null;
  return id ? { id, ...w.kits[id] } : null;
}

const slug = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** "old>new,old>new" as [[old, new]]. */
export function swapList(value) {
  return String(value || '').split(',').map((p) => p.split('>')).filter((p) => p.length === 2 && p[0] && p[1]).slice(0, MAX_SWAPS);
}

/** Does the route say the game has no enemies (the enemies question answered "none")? */
function noEnemies(record) {
  const v = record && record.route && record.route.v2;
  const e = v && v.answers && v.answers.enemies;
  return e === 'none' || (Array.isArray(e) && e.length === 1 && e[0] === 'none');
}

/**
 * The starter pack (the spec's page 9): about 26 named items in five groups, from the setting, the themes and the kit, with
 * the creator's swaps made. Each group: { id, label, items: [{ id, name, from }], spare: [{ id, name, from }] }. The spare
 * items are what a swap brings in, in order. Empty when there is no setting, theme or kit to build it from.
 */
export function starterPack(lib, record) {
  const w = worldOf(lib);
  if (!w) return [];
  const setting = settingById(lib, worldSettingOf(lib, record));
  const themes = themeList(record && record.themes).map((id) => themeById(lib, id)).filter(Boolean);
  const kit = kitOf(lib, record);
  const swaps = swapList(record && record.starterSwaps);
  const out = [];
  for (const slot of PACK_SLOTS) {
    if (slot.id === 'enemies' && noEnemies(record)) continue;
    const lists = [];
    if (kit && (slot.id === 'props' || slot.id === 'ui')) lists.push((kit[slot.id] || []).slice(0, 2).map((name) => ({ name, from: kit.label })));
    if (setting) lists.push((setting.assets[slot.from] || []).map((name) => ({ name, from: setting.label })));
    for (const t of themes) lists.push((t.assets[slot.from] || []).map((name) => ({ name, from: t.label })));
    /* Take from each list in turn, so the setting, the themes and the kit all show. */
    const pool = [];
    const seen = new Set();
    for (let i = 0; lists.some((l) => i < l.length); i += 1) {
      for (const l of lists) {
        const x = l[i];
        if (!x) continue;
        const id = slug(x.name);
        if (seen.has(id)) continue;
        seen.add(id);
        pool.push({ id: `${slot.id}:${id}`, name: x.name.charAt(0).toUpperCase() + x.name.slice(1), from: x.from });
      }
    }
    if (!pool.length) continue;
    let items = pool.slice(0, slot.count);
    let spare = pool.slice(slot.count);
    for (const [from, to] of swaps) {
      const at = items.findIndex((x) => x.id === from);
      const pick = spare.find((x) => x.id === to);
      if (at < 0 || !pick) continue;
      spare = spare.filter((x) => x.id !== to).concat(items[at]);
      items = items.map((x, i) => (i === at ? pick : x));
    }
    out.push({ id: slot.id, label: slot.label, items, spare });
  }
  return out;
}

/** The swap a "Swap" button makes: this item for the first spare one of its group, or null when there is none. */
export function nextSwap(pack, itemId) {
  const group = pack.find((g) => g.items.some((x) => x.id === itemId));
  const spare = group && group.spare.find((x) => x.id !== itemId);
  return spare ? [itemId, spare.id] : null;
}

/** Add a swap to the record's list (a swap of an item already swapped in replaces that swap). Returns the new value or null when full. */
export function addSwap(value, [from, to]) {
  const list = swapList(value);
  const back = list.findIndex((p) => p[1] === from);
  if (back >= 0) {
    /* Swapping the item a swap brought in: the first swap now brings in the new one instead (or undoes itself). */
    if (list[back][0] === to) list.splice(back, 1);
    else list[back] = [list[back][0], to];
    return list.map((p) => p.join('>')).join(',');
  }
  if (list.length >= MAX_SWAPS) return null;
  list.push([from, to]);
  return list.map((p) => p.join('>')).join(',');
}

/**
 * Put a setting into a design: the setting id, the Forge place it keeps (or "Describe your own" with the setting's name), and
 * it counts as the creator's own.
 */
export function setWorldSetting(design, lib, id, { guess = false } = {}) {
  const s = settingById(lib, id);
  if (!s) return false;
  const place = placeForSetting(lib, id, design.setting);
  design.worldSetting = id;
  design.setting = place || 'your-own';
  design.settingText = place ? '' : s.label;
  if (!guess) design.confirmed = { ...(design.confirmed || {}), setting: true };
  return true;
}

/**
 * The world guesses from "Describe your game" (server/describe-world.mjs) as review tiles: [{ key, label, answer, icon }], only
 * the ones the AI was sure of. `got` is the server's reply.
 */
export function worldTiles(lib, got) {
  const w = worldOf(lib);
  if (!w || !got) return [];
  const out = [];
  const sure = got.sure || {};
  const s = got.setting && w.settings[got.setting];
  if (s && sure.setting) out.push({ key: 'world-setting', label: 'Where it is set', answer: s.label, icon: s.icon });
  const themes = (got.themes || []).map((id) => w.themes[id]).filter(Boolean);
  if (themes.length && sure.themes) out.push({ key: 'world-theme', label: 'What it is about', answer: themes.map((t) => t.label).join(' and '), icon: themes[0].icon });
  const style = got.styles && got.styles[0] && lib.looks && lib.looks.styles[got.styles[0]];
  if (style && sure.style) out.push({ key: 'world-style', label: 'How it looks', answer: style.label, icon: null, look: style.id });
  return out;
}

/**
 * After the review screen: the world tiles left ticked become the creator's own (their pages are not asked); every guess stays
 * in `design.worldGuess` for the setting, theme and look pages to offer first. Never replaces a choice already made.
 */
export function applyWorldReview(design, route, lib) {
  const v = route && route.v2;
  const got = v && v.world;
  if (!got || !worldOf(lib)) return;
  design.worldGuess = { settings: got.settings || [], themes: got.themes || [], artStyles: got.styles || [], game: got.game || null };
  const rv = v.review || {};
  const skip = rv.done ? rv.skip || {} : {};
  const c = design.confirmed || {};
  /* Since 2026-12-28 the place and the subject are asked in the design walk, so only what the creator picked there, or their own words
   * state (describe-world.mjs `said`), goes on the design. The rest waits in worldGuess as suggestions: a game they named is there for how
   * it plays, never for its world or its look. */
  if (v.auto) {
    const said = got.said || {};
    if (!c.setting && got.setting && (got.picked || said.setting)) setWorldSetting(design, lib, got.setting, { guess: !got.picked });
    if (!c.theme && (got.themes || []).length && said.themes) design.themes = got.themes.slice(0, MAX_THEMES).join(',');
    return;
  }
  if (skip['world-setting'] && got.setting && !c.setting) setWorldSetting(design, lib, got.setting);
  if (skip['world-theme'] && (got.themes || []).length && !c.theme) {
    design.themes = got.themes.slice(0, MAX_THEMES).join(',');
    design.confirmed = { ...(design.confirmed || {}), theme: true };
  }
  const style = (got.styles || [])[0];
  if (skip['world-style'] && style && lib.looks && lib.looks.styles[style] && !c.artStyle) {
    design.artStyle = style;
    design.artFamily = lib.looks.styles[style].family || design.artFamily;
    design.confirmed = { ...(design.confirmed || {}), artStyle: true, artFamily: true, lookPick: true };
  }
}

/**
 * The design document's lines for the world and the starter pack: [{ title, line }] (gdd-document.js, Art direction). Only what
 * the design has; empty without the tested lists.
 */
export function worldDocLines(lib, record) {
  if (!worldOf(lib)) return [];
  const out = [];
  const s = settingById(lib, worldSettingOf(lib, record));
  if (s) out.push({ title: `Set in: ${s.label}`, line: s.line });
  const themes = themeList(record.themes).map((id) => themeById(lib, id)).filter(Boolean);
  if (themes.length) out.push({ title: `About: ${themes.map((t) => t.label).join(' and ')}`, line: themes.map((t) => t.line).join(' ') });
  const base = styleBaseOf(lib, record.artStyle);
  if (base) out.push({ title: `Asset base: ${base.baseLabel}`, line: `Every asset is made in one look, ${base.mainLabel}, so the pack fits together.` });
  const kit = kitOf(lib, record);
  if (kit) out.push({ title: `Gameplay kit: ${kit.label}`, line: `Brings ${[...kit.props, ...kit.ui].slice(0, 5).join(', ')}.` });
  const swaps = swapList(record.starterSwaps).length;
  for (const g of starterPack(lib, record)) out.push({ title: `Starter pack, ${g.label.toLowerCase()}`, line: `${g.items.map((x) => x.name).join(', ')}.` });
  if (swaps) out.push({ title: 'Swapped by you', line: `${swaps} piece${swaps === 1 ? '' : 's'} of the starter pack.` });
  return out;
}
