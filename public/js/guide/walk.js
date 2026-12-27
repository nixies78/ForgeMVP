/**
 * walk.js - the design walk after "Here's your game" (2026-12-27, Edward): the age rating, the feeling, the look and the character, one
 * thing to a page. The rating and the feeling are deliberate choices, so they are always asked and never picked for the creator, even
 * when Forge has a good guess. The document comes after the last page.
 *
 * What is kept, on state.design.walk (saved with the game):
 *   age, feel      the creator picked it here (the values are the route's own `age` and the design's `tone`)
 *   hints          the feelings Forge suggested when the walk began, so the marks stay put after a pick
 *   match          the pictures on show: { key, ids, ranked, seen, ai }, set once they are found
 *   picks          the pictures they said yes to: "030,018"
 *   hero           the character in their words
 *   sketch         { words, pics: [small JPEGs], pick, original }: one sheet cut up, and the one they chose
 * On state.sketches (not saved): { on, count }, whether this copy of Forge can draw the character (server/character-sketch.mjs).
 *
 * Pure but for the actions, which take what they need from app.js.
 */

import { archOf, kindOf, v2Resolve } from '../route/v2-route.js';
import { RATING_GUESS, ratingOf } from '../age-rating.js';
import { isRealBrand, typeDefaults } from '../design-record.js';
import { themeById, themeList } from '../world-lists.js';
import { lookContext, lookPicks, matchLooks, moodClashes, worldMood, THEME_MOOD, TONE_MOOD, lookPicById } from '../look-match.js';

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
    if (kind && USUALLY_NOBODY.has(kind) && !((a.v2.games || []).length) && !SOMEBODY.test(a.desc || '')) return false;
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
  /* A real brand brings its own look. */
  if (!isRealBrand(state.brandKey)) steps.push('look', 'match');
  if (hasHero(arch, state.design)) {
    steps.push('hero');
    if (canSketch(state)) steps.push('sketch');
  }
  return steps;
}

const MUST = { age: (state) => Boolean(walkOf(state).age && ratingOf((state.design.route || {}).age)), feel: (state) => Boolean(walkOf(state).feel && state.design.tone) };

/** The page on screen: the one in the address, but never past a choice that has not been made. */
export function walkStepOf(data, state) {
  const steps = walkSteps(data, state);
  const at = Math.max(0, steps.indexOf(state.walkStep));
  for (let i = 0; i < at; i += 1) if (MUST[steps[i]] && !MUST[steps[i]](state)) return steps[i];
  return steps[at];
}

export const walkReady = (state, step) => (MUST[step] ? MUST[step](state) : true);

/* ------------------------------- suggestions ------------------------------- */

/** The rating Forge would pick, and why in a few words. */
export function suggestedAge(lib, design) {
  const a = design.route || {};
  const v = a.v2 || {};
  const games = v.games || [];
  const fact = ratingOf((v.facts || {}).age);
  const dark = themeList(design.themes).filter((id) => (THEME_MOOD[id] || 0) <= -2).map((id) => (themeById(lib, id) || {}).label).filter(Boolean)[0];
  const lower = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  if (fact) {
    if (games.length) return { id: fact.id, why: `because you named ${games[0]}` };
    if (fact.age >= 16 && dark) return { id: fact.id, why: `because it is about ${lower(dark)}` };
    return { id: fact.id, why: 'from your description' };
  }
  if (dark && themeList(design.themes).some((id) => ['zombies-outbreak', 'killers-and-creature-horror', 'demons-and-occult'].includes(id))) return { id: 'pegi16', why: `because it is about ${lower(dark)}` };
  return { id: RATING_GUESS, why: 'the same as Fortnite itself' };
}

/** Up to three feelings that suit: what the words said, the usual one for this kind of game, and one that fits the world. */
export function suggestedTones(lib, state, choices) {
  const d = state.design;
  const ctx = lookContext(d);
  const world = worldMood(ctx);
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

/* ------------------------------- the pictures ------------------------------- */

/** What the pictures were matched to: when none of it changed, coming back shows the same ones and asks nobody again. */
export function matchKey(record) {
  const c = lookContext(record);
  return JSON.stringify([c.words.trim(), c.desc, c.setting, c.themes, c.tone, c.age]);
}

/** The pictures to show: the ones already picked, then the best not seen yet. `ranked` is the AI's order, when it gave one. */
export function picturesToShow(lib, record, { ranked = [], picks = [], seen = [] } = {}) {
  const ctx = { ...lookContext(record), styles: record.worldStyle ? [record.worldStyle] : [] };
  const keep = picks.filter((id) => lookPicById(lib, id));
  let next = matchLooks(lib, ctx, { limit: SHOWN - keep.length, skip: [...new Set([...keep, ...seen])], ai: ranked });
  /* All of them seen: round again. */
  if (next.length < SHOWN - keep.length) next = matchLooks(lib, ctx, { limit: SHOWN - keep.length, skip: keep, ai: ranked });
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

/** An answer, or null when it takes longer than `ms`. */
function within(ms, promise) {
  let timer = null;
  return Promise.race([promise, new Promise((resolve) => { timer = setTimeout(() => resolve(null), ms); })]).finally(() => clearTimeout(timer));
}

/* ------------------------------- the actions ------------------------------- */

/** `on` is what app.js lends: { navigate, render, postJson, getJson, cutSheet, record, touched, save, finish, answerAge }. */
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
  const runs = { match: 0 };
  /** What is being matched right now. Not kept with the game: a reload starts it again. */
  let finding = null;

  let drawing = null;

  const actions = {
    walkStart: () => go(walkSteps(data, state)[0]),
    walkGo: go,

    walkNext() {
      const steps = walkSteps(data, state);
      const step = walkStepOf(data, state);
      if (!walkReady(state, step)) return;
      const next = steps[steps.indexOf(step) + 1];
      /* The page before says six sketches come next, so the first sheet starts here. Any later one waits to be asked for. */
      if (next === 'sketch' && !walkOf(state).sketch) actions.walkSketch();
      if (next) go(next);
      else on.finish();
    },

    walkAge(id) {
      const w = walkOf(state);
      w.age = true;
      on.answerAge(id);
      dropTooOld(state.design, ctx.lib);
      redraw();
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

    walkHero(text) {
      walkOf(state).hero = String(text || '').slice(0, MAX_HERO);
      on.touched();
      on.save();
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
     * Match pictures to what is known now. Nothing is asked again while nothing changed. The AI puts them in order; when it is off or
     * does not answer, the page says so and Forge's own matching stands in until "Try again".
     */
    async walkMatch({ again = false } = {}) {
      const w = walkOf(state);
      const record = on.record();
      const key = matchKey(record);
      if (!again && ((w.match && w.match.key === key) || finding === key)) return;
      const run = (runs.match += 1);
      const design = state.design;
      finding = key;
      if (again) { w.match = null; on.render(); }
      const c = lookContext(record);
      const got = await within(20000,
        on.postJson('/api/look-match', { words: c.words, desc: c.desc, setting: c.setting, themes: c.themes, tone: c.tone, age: c.age }).catch(() => null));
      if (run !== runs.match) return;
      finding = null;
      if (state.design !== design) return;
      const ranked = got && got.ok && Array.isArray(got.ids) ? got.ids : [];
      const picks = lookPicks(ctx.lib, w.picks).map((x) => x.id);
      const ids = picturesToShow(ctx.lib, record, { ranked, picks });
      w.match = { key, ids, ranked, seen: ids, ai: ranked.length ? 'ok' : got && got.reason === 'off' ? 'off' : 'failed' };
      on.save();
      if (state.screen === 'design' && walkStepOf(data, state) === 'match') on.render();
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
      on.touched();
      redraw();
    }
  };
  return actions;
}

/** Does this rating and world rule a picture out? For the tests. */
export const pictureClashes = (look, design) => moodClashes(look.mood, lookContext(design));
