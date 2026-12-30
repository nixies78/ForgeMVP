/**
 * described.js - what the "Describe your game" step does with the creator's words (2026-12-11, Edward: "if we are doing
 * questions, we are going to have to allow people to write stuff in").
 *
 * The words (kept as typed) go to the design record's `desc`, so the
 * document and the AI chat's record both carry them. They are also sent once through the design chat's extraction; what comes
 * back is only ever a GUESS for something the creator has not chosen:
 *   - a value the creator already chose, confirmed or ticked as sure is never replaced;
 *   - a value already in the session (even a default) is not replaced either;
 *   - nothing is marked sure or confirmed, so the document and sign-off still call it a guess and every page still asks.
 *
 * Pure module: no DOM, no fetch, so it is unit-testable in plain node.
 */

/** The design fields a description may inform. The game type is the route's to decide; the place, looks, name and team are asked later. */
export const DESCRIBED_FIELDS = ['players', 'playerCount', 'world', 'session', 'camera', 'controls', 'win', 'tone'];

export { MAX_LIKE, MAX_WORDS, cleanWords } from '../two-boxes.js';

/** The player-count band (route/route-data.js BANDS) a design record's player count falls in. */
export function bandFromCount(playerCount) {
  switch (String(playerCount || '')) {
    case '1': return 'solo';
    case '2-4': return 'small';
    case '5-10':
    case '10-20': return 'lobby';
    case '20-50': return 'big';
    default: return null;
  }
}

/** True when the creator chose, confirmed or marked sure this field. */
export function isTheirs(design, field) {
  return Boolean((design.sure || {})[field] || (design.confirmed || {})[field] || (design.picked || {})[field]);
}

/**
 * Fold the AI's record into the session as guesses. `design` is state.design, `route` the route's answers (or null).
 * Returns the names of what was taken (for a short note on the next page and for tests).
 */
export function applyDescribedGuesses(design, ai, route = null) {
  const taken = [];
  if (!ai || typeof ai !== 'object') return taken;
  for (const field of DESCRIBED_FIELDS) {
    if (!ai[field] || design[field] || isTheirs(design, field)) continue;
    design[field] = ai[field];
    design.descTaken = { ...(design.descTaken || {}), [field]: true };
    taken.push(field);
  }
  const band = bandFromCount(ai.playerCount);
  if (route && band && !route.band && !(design.confirmed || {}).players) {
    route.band = band;
    route.bandGuess = true;
    taken.push('band');
  }
  return taken;
}

/**
 * New words replace the old ones (2026-12-27): take back what the earlier description set on the look and the world, so a cosy farm
 * does not keep Doom's setting, theme or feeling. The route's own answers are cleared by forgetDescribed (route/v2-route.js); call this
 * first, as it reads the review screen's ticks. Anything the creator chose on a page of their own stays.
 */
export function forgetDescribedLook(design, route = null) {
  const v = (route && route.v2) || {};
  const kept = (v.review && v.review.skip) || {};
  const got = v.world || {};
  const c = { ...(design.confirmed || {}) };
  /* The world read from the walk's two boxes is read again with the new description; what was picked there stays. */
  const walk = design.walk || {};
  for (const f of Object.keys(walk.took || {})) delete c[f];
  if (walk.carried && design.worldText === walk.carried) design.worldText = '';
  if (walk.carriedPlay && design.playText === walk.carriedPlay) design.playText = '';
  Object.assign(walk, { took: {}, read: null, carried: '', carriedPlay: '' });
  /* The world the guide guessed (route.v2.auto): whatever was not picked goes. */
  if (v.auto) {
    if (!c.setting) Object.assign(design, { worldSetting: null, setting: null, settingText: '' });
    if (!c.theme) design.themes = '';
    if (!c.artStyle && !c.lookPick) Object.assign(design, { artStyle: null, artFamily: null });
  }
  if (kept['world-setting'] && got.setting && design.worldSetting === got.setting) {
    Object.assign(design, { worldSetting: null, setting: null, settingText: '' });
    delete c.setting;
  }
  if (kept['world-theme'] && (got.themes || []).length && String(design.themes || '') === got.themes.join(',')) {
    design.themes = '';
    delete c.theme;
  }
  if (kept['world-style'] && (got.styles || [])[0] && design.artStyle === got.styles[0]) {
    Object.assign(design, { artStyle: null, artFamily: null });
    for (const f of ['artStyle', 'artFamily', 'lookPick']) delete c[f];
  }
  design.confirmed = c;
  design.worldGuess = null;
  for (const field of Object.keys(design.descTaken || {})) if (!isTheirs(design, field)) design[field] = null;
  design.descTaken = {};
  const from = design.fromDesc || {};
  if (from.tone && !isTheirs(design, 'tone')) design.tone = null;
  for (const field of ['feelText', 'keep', 'never']) if (from[field] && !isTheirs(design, field)) design[field] = '';
  if (Array.isArray(design.refs)) design.refs = design.refs.filter((r) => r.from !== 'description');
  design.lookHints = {};
  design.lookBrief = null;
  design.artText = null;
  design.lookNot = [];
  design.fromDesc = {};
  return design;
}
