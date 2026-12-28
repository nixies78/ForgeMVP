/**
 * walk.js - the design walk after "Here's your game" (2026-12-27, Edward): the age rating, the feeling, the world and the character, one thing to a
 * page. The rating and the feeling are deliberate choices, so they are always asked, even when Forge has a good guess. The feeling is never
 * picked for the creator; the rating starts on 12 so its page is never blank, and Next is what chooses it (2026-12-28). The document comes
 * after the last page.
 *
 * The world (2026-12-28, Edward: "have AI fill this out ... without asking them a whole bunch of questions") is two boxes, then one page of what
 * the AI made of them, each answer a click away from its own page (EDITS), with pictures of the style. See world-words.js.
 *
 * What is kept, on state.design.walk (saved with the game):
 *   age, feel      the creator picked it here (the values are the route's own `age` and the design's `tone`)
 *   hints          the feelings Forge suggested when the walk began, so the marks stay put after a pick
 *   carried        what the opening page already said about the world, put in the first box
 *   world          the two boxes were passed, filled in or not
 *   read           the reading of them: { key, ai: 'ok' | 'off' | 'failed' | 'none', said, place, setting, ranked }
 *   took           answers accepted by going on, not picked: { setting, theme }
 *   match          the pictures on show: { key, ids, ranked, seen }
 *   picks          the pictures they said yes to: "030,018"
 *   hero           the character in their words (heroFrom: what the reading put there)
 *   sketch         { words, pics: [small JPEGs], pick, original }: one sheet cut up, and the one they chose
 * On state.sketches (not saved): { on, count }, whether this copy of Forge can draw the character (server/character-sketch.mjs).
 *
 * Pure but for the actions, which take what they need from app.js.
 */

import { archOf, kindOf, sourceOf, v2Resolve } from '../route/v2-route.js';
import { RATING_GUESS, ratingOf } from '../age-rating.js';
import { isRealBrand, typeDefaults } from '../design-record.js';
import { MAX_THEMES, setWorldSetting, settingById, suggestedThemes, themeById, themeList, worldOf } from '../world-lists.js';
import { MAX_CAST, MAX_WHERE, applyWorld, readWorldWords, releaseWorld } from '../world-words.js';
import { familyOfStyle, lookEntry } from '../design-looks.js';
import { OPEN_SETTING, OWN_SETTING } from '../gdd-library.js';
import { bothBoxes } from '../two-boxes.js';
import { lookContext, lookPicks, matchLooks, moodClashes, wordsMood, worldMood, TONE_MOOD, lookPicById } from '../look-match.js';

export const MAX_PICKS = 3;
/** How many pictures a page of the look step shows. */
export const SHOWN = 6;
export const MAX_HERO = 400;

export const walkOf = (state) => {
  const d = state.design;
  if (!d.walk || typeof d.walk !== 'object') d.walk = {};
  return d.walk;
};

/* ------------------------------- which pages ------------------------------- */

/** Nobody to look at: what the player controls is not a person, or not one person. */
const NO_BODY = new Set(['army', 'vehicle', 'team-switch', 'dynasty', 'manager', 'pieces']);
/** A driver, a host or a dancer is seen in these all the same. */
const SEEN_ANYWAY = new Set(['kart-racing', 'party', 'rhythm', 'fighting']);
/** Kinds that usually have no character, whatever the usual view: unless the words, or the game they name, have one. */
const USUALLY_NOBODY = new Set(['match3', 'falling-block', 'logic-puzzle', 'word-game', 'physics-puzzle', 'merge', 'idle-clicker', 'paddle-pinball', 'card-game', 'deckbuilder', 'board-games', 'casino']);
const SOMEBODY = /\b(character|hero|heroine|you are|you play as|play as|boy|girl|man|woman|kid|robot|knight|wizard|princess|prince|animal|cat|dog|creature|explorer|person)\b/i;

/**
 * Can the player see a character of their own? Not in first person or VR, and not in a game with no character (a puzzle, a city from
 * above). Where the answers do not say, the camera on the plan decides.
 */
export function hasHero(arch, design) {
  const a = design && design.route;
  const camera = (design && design.camera) || null;
  if (arch && a && a.v2) {
    const asked = v2Resolve(arch, a).asked;
    const of = (key) => ((asked.find((x) => x.key === key) || {}).chosen || [])[0] || null;
    const view = of('view');
    const control = of('control');
    if (view === 'first-person' || view === 'vr') return false;
    const kind = (kindOf(a) || {}).id;
    if (kind && SEEN_ANYWAY.has(kind)) return true;
    if (control && NO_BODY.has(control)) return false;
    if (kind && USUALLY_NOBODY.has(kind) && !((a.v2.games || []).length) && !SOMEBODY.test(bothBoxes(a))) return false;
    if (view === 'fixed-screen') return false;
    if (view) return true;
  }
  return camera !== 'first-person' && camera !== 'no-character';
}

export const MIN_HERO = 3;
const heroWords = (state) => String((state.design.walk || {}).hero || '').trim();
/** Is there somebody to draw, and may this copy of Forge draw? A sheet already drawn is always shown. */
export const canSketch = (state) => heroWords(state).length >= MIN_HERO && Boolean((state.sketches && state.sketches.on) || (state.design.walk.sketch || {}).pics);
/** The sketch they picked, for the document. */
export const heroPicOf = (state) => (((state.design || {}).walk || {}).sketch || {}).pick || null;

/** The walk's pages for this design, in order. */
export function walkSteps(data, state) {
  const arch = archOf(data);
  const steps = ['age', 'feel'];
  /* A real brand brings its own world and look. */
  if (!isRealBrand(state.brandKey)) steps.push('world', 'found');
  if (hasHero(arch, state.design)) {
    steps.push('hero');
    if (canSketch(state)) steps.push('sketch');
  }
  return steps;
}

/** One answer of "Here's your world", opened on a page of its own. It counts as that page: Back and Done both go there. */
export const EDITS = ['edit-setting', 'edit-subject', 'edit-cast', 'edit-artStyle', 'edit-light', 'edit-palette', 'edit-fog', 'edit-finish', 'edit-characters'];
export const walkMain = (step) => (String(step).startsWith('edit-') ? 'found' : step);
/** Games saved before 28 December stand on one of these. */
const OLD_STEPS = { place: 'world', look: 'world', match: 'found' };

const MUST = {
  age: (state) => Boolean(walkOf(state).age && ratingOf((state.design.route || {}).age)),
  feel: (state) => Boolean(walkOf(state).feel && state.design.tone),
  world: (state) => Boolean(walkOf(state).world || (state.design.confirmed || {}).setting)
};

/** The page on screen: the one in the address, but never past a choice that has not been made. */
export function walkStepOf(data, state) {
  const steps = walkSteps(data, state);
  const want = OLD_STEPS[state.walkStep] || state.walkStep;
  const at = Math.max(0, steps.indexOf(walkMain(want)));
  for (let i = 0; i < at; i += 1) if (MUST[steps[i]] && !MUST[steps[i]](state)) return steps[i];
  return EDITS.includes(want) && steps[at] === 'found' && walkOf(state).read ? want : steps[at];
}

export const walkReady = (state, step) => (MUST[step] ? MUST[step](state) : true);

/* ------------------------------- suggestions ------------------------------- */

/** The rating the page stands on: the one the creator chose, here or on the route's own page, else 12 whatever Forge would suggest. */
export function ageShown(state) {
  const route = (state.design || {}).route || {};
  const theirs = walkOf(state).age || sourceOf(route, 'age') === 'you';
  return (theirs && ratingOf(route.age) || ratingOf(RATING_GUESS)).id;
}

/** The rating Forge would pick: marked "Suggested", never chosen for the creator. */
export function suggestedAge(design) {
  const fact = ratingOf((((design.route || {}).v2 || {}).facts || {}).age);
  if (fact) return fact.id;
  /* The world comes two pages later, so at first only the description can say it is a frightening one. */
  const grim = themeList(design.themes).some((id) => ['zombies-outbreak', 'killers-and-creature-horror', 'demons-and-occult'].includes(id));
  return grim || /\b(zombies?|demons?|horror|serial killers?|slasher|gory|gore)\b/i.test(design.desc || '') ? 'pegi16' : RATING_GUESS;
}

/** Up to three feelings that suit: what the words said, the usual one for this kind of game, and one that fits the world. */
export function suggestedTones(lib, state, choices) {
  const d = state.design;
  const ctx = lookContext(d);
  const mood = wordsMood(ctx.desc);
  const world = worldMood(ctx) ?? (mood ? mood * 1.5 : null);
  const young = ctx.age !== null && ctx.age <= 7;
  const fits = (id) => choices.has(id) && !(young && (TONE_MOOD[id] || 0) < 0) && (world === null || Math.abs((TONE_MOOD[id] || 0) - world) <= 2);
  const out = [];
  const add = (id) => { if (id && fits(id) && !out.includes(id)) out.push(id); };
  if ((d.fromDesc || {}).tone) add(d.tone);
  add((typeDefaults(lib, state.gameTypeKey) || {}).tone);
  if (world !== null && world <= -1) { add('tense-then-sudden'); add('brutal-but-fair'); }
  if (world !== null && world >= 1) { add('better-with-friends'); add('cosy-and-unhurried'); }
  /* A gentle game in a grim place still gets a suggestion. */
  if (!out.length && young && choices.has('full-of-wonder')) out.push('full-of-wonder');
  return out.slice(0, 3);
}

/* ------------------------------- the place and the subject ------------------------------- */

/** Places to start from when nothing points at one (world-lists.json ids), one from each group. */
const USUAL_SETTINGS = ['modern-city', 'medieval-fantasy', 'wilderness', 'spaceship-and-station', 'cartoon-mascot-world', 'gothic-mansion'];
/** How many of each the page shows before "See every place". */
export const PLACES_SHOWN = 6;

/**
 * The places and subjects to show first: { places: [ids], themes: [ids], hinted: Set of the ids the reading put forward }. The rest are a
 * click away.
 */
export function placeChoices(lib, state, record) {
  const w = worldOf(lib);
  if (!w) return { places: [], themes: [], hinted: new Set() };
  const read = walkOf(state).read || {};
  const ideas = (read.settings || []).filter((id) => w.settings[id]).slice(0, 3);
  const places = [...ideas];
  const mine = state.design.worldSetting;
  if (mine && !places.includes(mine)) places.unshift(mine);
  for (const id of USUAL_SETTINGS) if (places.length < PLACES_SHOWN && !places.includes(id)) places.push(id);
  /* The rating picked two pages back rules out the grown-up ones. */
  const rec = { ...record, themes: '', ageBand: (state.design.route || {}).age || record.ageBand };
  const likely = suggestedThemes(lib, rec, read.themes || []);
  const themes = [...likely];
  for (const id of themeList(state.design.themes)) if (w.themes[id] && !themes.includes(id)) themes.push(id);
  return { places, themes, hinted: new Set([...ideas, ...(read.themes || []).filter((id) => likely.includes(id))]) };
}

/* ------------------------------- the two boxes and what was made of them ------------------------------- */

/** What the reading was made from: while none of it changed, nobody is asked again. */
export const readKey = (design) => JSON.stringify([design.worldText, design.lookText, design.desc].map((x) => String(x || '').trim()));
export const needsReading = (state) => (walkOf(state).read || {}).key !== readKey(state.design);

const LOOK_ANSWERS = [['light', 'Light and mood'], ['palette', 'Colours'], ['fog', 'Fog'], ['finish', 'Finish'], ['characters', 'Kind of characters']];

/**
 * The answers on "Here's your world": { main: tiles, more: the rest }. Each is { key, label, answer, note, source: 'you' | 'said' | 'guess', edit,
 * icon: { kind, id } }. `record` has the look as it stands. A place nobody knows is not a tile: the page asks it.
 */
export function worldAnswers(lib, state, record) {
  const d = state.design;
  const w = walkOf(state);
  const read = w.read || {};
  const said = read.said || {};
  const took = w.took || {};
  const c = d.confirmed || {};
  const main = [];
  const more = [];
  const from = (field, own) => (c[field] && !took[field] ? 'you' : own ? 'said' : 'guess');
  const s = settingById(lib, d.worldSetting);
  if (s) main.push({ key: 'setting', label: 'Where it is set', answer: read.place && read.setting === s.id && from('setting') !== 'you' ? read.place : s.label, note: read.place && read.setting === s.id && from('setting') !== 'you' ? s.label : null, source: from('setting', said.setting), edit: 'edit-setting', icon: { kind: 'world', id: s.icon } });
  else if (d.setting) main.push({ key: 'setting', label: 'Where it is set', answer: d.setting === OWN_SETTING && d.settingText ? d.settingText : (lib.setting[d.setting] || {}).label || 'Not sure yet', source: 'you', edit: 'edit-setting', icon: null });
  const themes = themeList(d.themes).map((id) => themeById(lib, id)).filter(Boolean);
  if (themes.length) main.push({ key: 'subject', label: 'What it is about', answer: themes.map((t) => t.label).join(', '), source: from('theme', said.themes), edit: 'edit-subject', icon: { kind: 'world', id: themes[0].icon } });
  else more.push({ key: 'subject', label: 'What it is about', answer: 'Not said', source: null, edit: 'edit-subject' });
  const hero = String(w.hero || '').trim();
  const cast = String(d.castText || '').trim();
  const kind = lookEntry(lib, 'characters', record.characters);
  const people = { key: 'cast', label: 'Characters', answer: [hero ? `You: ${hero}` : '', cast].filter(Boolean).join('. ') || 'Not said', source: hero || cast ? ((hero && hero !== w.heroFrom) || (cast && cast !== d.castFrom) ? 'you' : 'said') : null, edit: 'edit-cast', icon: { kind: 'look', prefix: 'c', id: kind && kind.id !== 'none' ? kind.id : 'match-style' } };
  if (hero || cast) main.push(people); else more.push(people);
  const look = (field, label) => {
    const e = lookEntry(lib, field, record[field]);
    if (!e) return null;
    /* A look the view cannot show is swapped for its nearest, so it is not what they said any more. */
    const same = (d.lookHints || {})[field] === record[field];
    return { key: field, label, answer: e.label, line: e.line, source: from(field, same && (d.fromDesc || {})[field] === 'said'), edit: `edit-${field}`, icon: { kind: field, id: e.id } };
  };
  const style = look('artStyle', 'Art style');
  if (style) main.push(style);
  for (const [field, label] of LOOK_ANSWERS) { const x = look(field, label); if (x) (field === 'light' || field === 'palette' ? main : more).push(x); }
  const refs = (Array.isArray(d.refs) ? d.refs : []).filter((r) => r.from === 'world' && r.name).map((r) => r.name);
  if (refs.length) more.push({ key: 'refs', label: 'Looks like', answer: refs.join(', '), source: 'said', edit: 'world' });
  return { main, more, askPlace: !s && !d.setting };
}

/* ------------------------------- the pictures ------------------------------- */

/** What the pictures were matched to: when none of it changed, coming back shows the same ones and asks nobody again. */
export function matchKey(record) {
  const c = lookContext(record);
  return JSON.stringify([c.words.trim(), c.desc, c.setting, c.themes, c.tone, c.age]);
}

/**
 * The pictures to show: the ones already picked, then the best not seen yet. `ranked` is the AI's order, when it gave one. With words for
 * the look, the first page holds only pictures that fit them, so it can be fewer than SHOWN; "Show different ones" (`seen`) goes wider.
 */
export function picturesToShow(lib, record, { ranked = [], picks = [], seen = [] } = {}) {
  const ctx = { ...lookContext(record), styles: record.worldStyle ? [record.worldStyle] : [] };
  const keep = picks.filter((id) => lookPicById(lib, id));
  let next = matchLooks(lib, ctx, { limit: SHOWN - keep.length, skip: [...new Set([...keep, ...seen])], ai: ranked, wider: seen.length > 0 });
  /* All of them seen: round again. */
  if (seen.length && !next.length) next = matchLooks(lib, ctx, { limit: SHOWN - keep.length, skip: keep, ai: ranked, wider: true });
  return [...keep, ...next.map((x) => x.look.id)];
}

/** A pick makes the look the creator's own; with none, Forge's guess is a guess again. */
export function settlePicks(design, lib) {
  const first = lookPicks(lib, (design.walk || {}).picks)[0];
  const c = { ...(design.confirmed || {}) };
  if (first) {
    design.artStyle = first.style;
    design.artFamily = (lib.looks.styles[first.style] || {}).family || design.artFamily;
    design.worldStyle = null;
    Object.assign(c, { artStyle: true, artFamily: true, lookPick: true });
  } else if ((design.walk || {}).pickedLook) for (const f of ['artStyle', 'artFamily', 'lookPick']) delete c[f];
  design.walk.pickedLook = Boolean(first);
  design.confirmed = c;
}

/** Pictures the rating no longer allows are let go. */
function dropTooOld(design, lib) {
  const w = design.walk;
  const age = ratingOf((design.route || {}).age);
  const keep = lookPicks(lib, w.picks).filter((x) => !age || x.age <= age.age).map((x) => x.id);
  if (keep.join() !== String(w.picks || '')) { w.picks = keep.join(); settlePicks(design, lib); }
}

/** The pictures for what is known now. The AI's order leads while it still answers the same question. */
export function freshPictures(lib, state, record) {
  const w = walkOf(state);
  const read = w.read || {};
  const ranked = (read.ranked || []).length && (String(record.lookText || '').trim() || (record.worldSetting || null) === (read.setting || null)) ? read.ranked : [];
  const ids = picturesToShow(lib, record, { ranked, picks: lookPicks(lib, w.picks).map((x) => x.id) });
  return { key: matchKey(record), ids, ranked, seen: ids };
}

/** An answer, or null when it takes longer than `ms`. */
function within(ms, promise) {
  let timer = null;
  return Promise.race([promise, new Promise((resolve) => { timer = setTimeout(() => resolve(null), ms); })]).finally(() => clearTimeout(timer));
}

/* ------------------------------- the actions ------------------------------- */

/** `on` is what app.js lends: { navigate, render, postJson, getJson, cutSheet, record, touched, save, finish, answerAge, settle }. */
export function walkActions(ctx, on) {
  const { state, data } = ctx;
  const go = (step, options) => on.navigate({ screen: 'design', step }, options);
  /** Changes the page in place and keeps the focus on the control that was used. */
  const redraw = () => {
    const id = typeof document !== 'undefined' && document.activeElement && document.activeElement.id;
    on.render();
    const again = id && document.getElementById(id);
    if (again) again.focus({ preventScroll: true });
  };
  const runs = { read: 0 };
  /** What is being read right now. Not kept with the game: a reload starts it again. */
  let reading = null;
  /** The look fields follow what was just picked or read. */
  const settle = () => { if (on.settle) on.settle(); };
  /** Off a page for one answer, or a redraw of the one it was picked on. */
  const picked = () => { if (EDITS.includes(state.walkStep)) go('found'); else redraw(); };
  const theirs = (field) => { const w = walkOf(state); if (w.took) delete w.took[field]; };

  let drawing = null;

  /** The place is the creator's own now, so nothing Forge reads later moves it. */
  const placed = ({ draw = true } = {}) => {
    state.design.confirmed = { ...state.design.confirmed, setting: true };
    theirs('setting');
    const v = (state.design.route || {}).v2;
    if (v) v.world = { settings: [], themes: [], styles: [], ...(v.world || {}), setting: state.design.worldSetting || null, picked: true };
    on.touched();
    if (draw) picked();
  };

  const actions = {
    walkStart: () => go(walkSteps(data, state)[0]),
    walkGo: go,

    walkNext() {
      const steps = walkSteps(data, state);
      const step = walkStepOf(data, state);
      /* The rating on the page, touched or not, is theirs once they go on with it. */
      if (step === 'age' && !walkReady(state, 'age')) actions.walkAge(ageShown(state), { draw: false });
      if (EDITS.includes(step)) { go('found'); return; }
      /* Both boxes are optional: going on is enough. */
      if (step === 'world') walkOf(state).world = true;
      if (!walkReady(state, step)) return;
      const next = steps[steps.indexOf(step) + 1];
      /* Going on with what the page says settles it, though nothing there was picked; a place nobody knows stays open. */
      if (step === 'found') {
        const d = state.design;
        const w = walkOf(state);
        if (!d.setting && !d.worldSetting) Object.assign(d, { setting: OPEN_SETTING, settingText: '' });
        for (const f of ['setting', 'theme']) if (!d.confirmed[f]) { w.took = { ...(w.took || {}), [f]: true }; d.confirmed = { ...d.confirmed, [f]: true }; }
        on.touched();
      }
      /* The page before says six sketches come next, so the first sheet starts here. Any later one waits to be asked for. */
      if (next === 'sketch' && !walkOf(state).sketch) actions.walkSketch();
      if (next) go(next);
      else on.finish();
    },

    walkAge(id, { draw = true } = {}) {
      const w = walkOf(state);
      w.age = true;
      on.answerAge(id);
      dropTooOld(state.design, ctx.lib);
      if (draw) redraw();
    },

    walkFeel(id) {
      const d = state.design;
      walkOf(state).feel = true;
      d.tone = id;
      d.confirmed = { ...d.confirmed, tone: true };
      if (d.fromDesc) delete d.fromDesc.tone;
      on.touched();
      redraw();
    },

    /** One of the tested places. The subject below may suggest others now. */
    walkPlace(id) {
      if (!setWorldSetting(state.design, ctx.lib, id)) return;
      state.placeOwn = false;
      placed();
    },

    /** "Not sure yet", or a place in their own words. */
    walkPlaceOwn(text) {
      const own = String(text || '').replace(/\s+/g, ' ').trimStart().slice(0, 80);
      Object.assign(state.design, { setting: OWN_SETTING, settingText: own, worldSetting: null });
      placed({ draw: false });
      on.save();
    },
    walkPlaceOpen() {
      state.placeOwn = false;
      Object.assign(state.design, { setting: OPEN_SETTING, settingText: '', worldSetting: null });
      placed();
    },
    /** Opens the box for a place of their own, "See every place" or "See every subject", or another group of them. */
    walkPlaceShow(what) {
      Object.assign(state, what);
      redraw();
    },

    walkTheme(id) {
      const d = state.design;
      const now = themeList(d.themes);
      d.themes = (now.includes(id) ? now.filter((x) => x !== id) : [...now, id].slice(-MAX_THEMES)).join(',');
      d.confirmed = { ...d.confirmed, theme: true };
      theirs('theme');
      on.touched();
      redraw();
    },

    walkHero(text) {
      walkOf(state).hero = String(text || '').slice(0, MAX_HERO);
      on.touched();
      on.save();
    },

    /** The first box: where it is set and who is in it. The second, the look, is the design's own lookText. */
    walkWhere(text) {
      state.design.worldText = String(text || '').slice(0, MAX_WHERE);
      on.touched();
      on.save();
    },
    walkLook(text) {
      state.design.lookText = String(text || '').slice(0, 400);
      on.touched();
      on.save();
    },
    walkWorldSkip() {
      Object.assign(state.design, { worldText: '', lookText: '' });
      actions.walkNext();
    },
    walkCast(text) {
      state.design.castText = String(text || '').slice(0, MAX_CAST);
      on.touched();
      on.save();
    },

    /** One of the look answers, picked by hand on its own page. */
    walkLookPick(field, id) {
      const d = state.design;
      if (!lookEntry(ctx.lib, field, id)) return;
      d[field] = id;
      d.confirmed = { ...d.confirmed, [field]: true };
      if (field === 'artStyle') {
        d.artFamily = familyOfStyle(ctx.lib, id);
        Object.assign(d.confirmed, { artFamily: true, lookPick: true });
        walkOf(state).pickedLook = false;
      }
      settle();
      on.touched();
      picked();
    },

    walkSketching: () => Boolean(drawing),

    /** Can this copy draw? Asked once a visit. */
    async walkSketchStatus() {
      if (state.sketches) return;
      state.sketches = { on: false, count: 6 };
      const got = await on.getJson('/api/character-sketch').catch(() => null);
      if (!got || !got.on) return;
      state.sketches = { on: true, count: Number(got.count) || 6 };
      if (state.screen === 'design') redraw();
    },

    /** One sheet of sketches. Costs money each time, so only ever from a button. The one picked stays until another is. */
    async walkSketch({ more = false } = {}) {
      if (drawing) return;
      const w = walkOf(state);
      const design = state.design;
      const record = on.record();
      const c = lookContext(record);
      const words = heroWords(state);
      const token = {};
      drawing = token;
      if (state.walkStep === 'sketch') on.render();
      const got = await within(200000,
        on.postJson('/api/character-sketch', { hero: words, desc: c.desc, setting: c.setting, themes: c.themes, tone: c.tone, age: c.age, looks: lookPicks(ctx.lib, w.picks).map((x) => x.id), more }).catch(() => null));
      let pics = null;
      if (got && got.ok) pics = await on.cutSheet(got.image, got.boxes).catch(() => null);
      drawing = null;
      if (state.design !== design) return;
      const old = w.sketch || {};
      if (pics && pics.length) w.sketch = { words, pics, pick: old.pick || null, original: Boolean(got.original), why: null };
      else w.sketch = { ...old, why: (got && !got.ok && got.reason) || 'failed' };
      on.save();
      if (state.screen === 'design' && walkStepOf(data, state) === 'sketch') on.render();
    },

    walkSketchPick(i) {
      const s = walkOf(state).sketch;
      const src = s && s.pics && s.pics[i];
      if (!src) return;
      s.pick = s.pick === src ? null : src;
      on.touched();
      on.save();
      redraw();
    },

    /**
     * Read the two boxes. One AI call for all of it: the place, the subject, the characters, the look and the order of the pictures. Nothing is
     * asked again while the words stay the same. When the AI is off or does not answer, plain word rules stand in and the page says so.
     */
    async walkRead({ again = false } = {}) {
      const w = walkOf(state);
      const design = state.design;
      const key = readKey(design);
      if (!again && (!needsReading(state) || reading === key)) return;
      const run = (runs.read += 1);
      const words = { where: String(design.worldText || '').trim(), look: String(design.lookText || '').trim(), desc: String(design.desc || '').trim() };
      const before = w.read ? JSON.parse(w.read.key) : null;
      if (again) w.read = null;
      const take = (got, ai) => {
        /* What was picked for the old words goes with them. */
        if (before) releaseWorld(design, { where: before[0] !== words.where, look: before[1] !== words.look });
        for (const f of Object.keys(w.took || {})) delete design.confirmed[f];
        w.took = {};
        applyWorld(design, ctx.lib, got, { age: (design.route || {}).age || null });
        w.read = { key, ai, said: got.said || {}, place: got.place || null, setting: got.setting || null, settings: got.settings || [], themes: got.themes || [], ranked: got.pictures || [] };
        w.match = null;
        settle();
        on.touched();
        on.save();
      };
      /* Not a word to go by: nothing to ask the AI. */
      if (!words.where && !words.look && !words.desc) { take(readWorldWords(ctx.lib, words), 'none'); return; }
      reading = key;
      if (again) on.render();
      const c = lookContext(on.record());
      const got = await within(26000, on.postJson('/api/read-world', { ...words, tone: c.tone, age: c.age }).catch(() => null));
      if (run !== runs.read) return;
      reading = null;
      if (state.design !== design || readKey(design) !== key) return;
      const ok = got && got.ok && !got.reason;
      take(ok ? got : readWorldWords(ctx.lib, words), ok ? 'ok' : got && got.reason === 'off' ? 'off' : 'failed');
      if (state.screen === 'design' && walkMain(walkStepOf(data, state)) === 'found') on.render();
    },

    /** The pictures follow the answers. No request: the reading already put them in order. */
    walkPictures() {
      const w = walkOf(state);
      if (w.match && w.match.key === matchKey(on.record())) return;
      settle();
      w.match = freshPictures(ctx.lib, state, on.record());
    },

    /** Six more: the ones picked stay. No new request. */
    walkOthers() {
      const w = walkOf(state);
      const m = w.match;
      if (!m) return;
      const picks = lookPicks(ctx.lib, w.picks).map((x) => x.id);
      const ids = picturesToShow(ctx.lib, on.record(), { ranked: m.ranked, picks, seen: m.seen });
      const round = ids.some((id) => !picks.includes(id) && m.seen.includes(id));
      w.match = { ...m, ids, seen: round ? ids : [...new Set([...m.seen, ...ids])] };
      redraw();
    },

    walkPick(id) {
      const w = walkOf(state);
      const now = lookPicks(ctx.lib, w.picks).map((x) => x.id);
      const next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id].slice(0, MAX_PICKS);
      w.picks = next.join();
      settlePicks(state.design, ctx.lib);
      settle();
      on.touched();
      redraw();
    }
  };
  return actions;
}

/** Does this rating and world rule a picture out? For the tests. */
export const pictureClashes = (look, design) => moodClashes(look.mood, lookContext(design));
