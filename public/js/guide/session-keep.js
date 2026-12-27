/**
 * Keeps the game in progress across a reload of the page.
 *
 * The session used to live only in memory, so any reload - the browser's own, an accidental F5, or the local dev
 * server's live reload (which on Windows fires on file events that are not edits) - dropped the creator back on
 * the home screen with every answer gone, partway through the questions. Saved games are a different thing: they
 * are kept on purpose, in localStorage, from the sign-off page (store.js).
 *
 * This keeps the session in sessionStorage instead, which belongs to the one tab: it survives a reload of that
 * tab and is gone when the tab is closed, so two tabs never fight over one game and nothing outlives the visit.
 * It is written after every screen is drawn and read once, at start-up, when the address carries no share link
 * and no hand-over of its own (those win: they are what the creator opened).
 *
 * What comes back is checked against the data as it is now: a game type or category the data no longer has is
 * dropped rather than trusted, the same rule share links follow.
 */

export const SESSION_KEY = 'forge.guide.session';

/** The session's own fields worth keeping. Screen-only state (the notice, the layout switches) is left out. */
const FIELDS = [
  'categoryKey',
  'gameTypeKey',
  'brandKey',
  'previewBrandKey',
  'qId',
  'routeStep',
  'walkStep',
  'answers',
  'answerHistory',
  'stepIndex',
  'gameId',
  'gameName',
  'experienceLevel',
  'experienceChosen',
  'mode',
  'editing',
  'design'
];

/** sessionStorage, or null where there is none (a test, a browser with storage switched off). */
export function sessionStore() {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function saveSession(storage, state) {
  if (!storage) return false;
  const kept = {};
  for (const field of FIELDS) kept[field] = state[field];
  try {
    storage.setItem(SESSION_KEY, JSON.stringify(kept));
    return true;
  } catch {
    return false;
  }
}

/** Put a kept session back into a fresh state. Returns true when something was restored. */
export function restoreSession(storage, state, dataset) {
  if (!storage) return false;
  let kept;
  try {
    kept = JSON.parse(storage.getItem(SESSION_KEY) || 'null');
  } catch {
    return false;
  }
  if (!kept || typeof kept !== 'object') return false;

  const type = kept.gameTypeKey ? dataset.gameTypes[kept.gameTypeKey] : null;
  if (kept.gameTypeKey && !type) return false;
  const categoryKey = type ? type.category : kept.categoryKey;
  if (categoryKey && !dataset.gameCategories.some((c) => c.id === categoryKey)) return false;

  for (const field of FIELDS) {
    if (kept[field] === undefined) continue;
    state[field] = field === 'design' && kept.design && typeof kept.design === 'object' ? { ...state.design, ...kept.design } : kept[field];
  }
  state.categoryKey = categoryKey || null;
  if (!Array.isArray(state.answers)) state.answers = [];
  if (!state.answerHistory || typeof state.answerHistory !== 'object') state.answerHistory = {};
  return true;
}
