/**
 * described.js - what the "Describe your game" step does with the creator's words (2026-12-11, Edward: "if we are doing
 * questions, we are going to have to allow people to write stuff in").
 *
 * The words (tidied by one small AI call, server/describe-tidy.mjs, or kept as typed) go to the design record's `desc`, so the
 * document and the AI chat's record both carry them. They are also sent once through the design chat's extraction; what comes
 * back is only ever a GUESS for something the creator has not chosen:
 *   - a value the creator already chose, confirmed or ticked as sure is never replaced;
 *   - a value already in the session (even a default) is not replaced either;
 *   - nothing is marked sure or confirmed, so the document and sign-off still call it a guess and every page still asks.
 *
 * Pure module: no DOM, no fetch, so it is unit-testable in plain node.
 */

/** The design fields a description may inform. The game type is the route's to decide; looks, name and team are asked later. */
export const DESCRIBED_FIELDS = ['players', 'playerCount', 'world', 'session', 'camera', 'controls', 'win', 'setting', 'tone'];

export const MAX_WORDS = 1200;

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

/** The text as stored: one tidy block, trimmed, within the limit. */
export function cleanWords(text) {
  return String(text == null ? '' : text).replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_WORDS);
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
