/**
 * The gameplay question route (ported from ForgeRouteLab, 2026-12-07) and how its answers land in the guide.
 *
 * The route asks: what players do, how many take part, what age it is for, which setup fits closest, what else is in it,
 * how it is structured, how players progress, how they play together, how a big match plays out, how long a session is,
 * and the rules. Its answers live in one plain object (`design.route`, the lab's own shape, see engine.js newState), so a
 * saved game, a share link and the document all read the same thing.
 *
 * When the route is finished, `applyRoute` turns that object into what the rest of the guide already understands:
 * the game type (the first Forge type the setup maps to), the type's own questions answered, and the shape fields the
 * route settled (who plays, how many, how long a session is, how it is won). Camera, controls, brand, setting, tone and
 * the look pages are untouched and still follow.
 */

import E from './engine.js';
import D from './route-data.js';
import { winsFor, winGuess, camerasFor } from '../design-record.js';
import { carryEarlierAnswers } from './topics.js';
import { archOf, settleRoute, sourceOf, v2Sections } from './v2-route.js';

export { E as RouteEngine, D as RouteData };

/** Give the engine the guide's game types (their ids, labels and questions): the route maps its setups onto them. */
export function connectRoute(dataset) {
  E.setForge(dataset.gameTypes);
  return E;
}

/** A fresh route answer object. */
export const newRoute = () => E.newState();

/** The route of a design, kept in step with the data (answers that no longer fit are dropped). */
export function routeOf(design, dataset) {
  if (!design || !design.route) return null;
  connectRoute(dataset);
  design.route = Object.assign(E.newState(), design.route);
  E.normalize(design.route);
  return design.route;
}

/**
 * Plain-object check for a route that arrives from a link or a saved game: one with an activity (the route before
 * 2026-12-14, or a setup picked since), or one with the design questions v2 answers (route.v2, v2-route.js).
 */
export function looksLikeRoute(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if (typeof value.verb === 'string' && D.VERBS.some((v) => v.id === value.verb)) return true;
  return Boolean(value.v2) && typeof value.v2 === 'object' && !Array.isArray(value.v2) && (value.verb === null || value.verb === undefined);
}

/* ------------------------------------------------------------------------------------------------ */
/* Route answers -> the guide's shape fields                                                         */
/* ------------------------------------------------------------------------------------------------ */

/** Who plays against whom (design-record.js VALUE_LABELS.players) from the route's way of playing together. */
const PLAYERS_FOR_MODE = {
  solo: 'on-your-own',
  coop: 'together-against-the-game',
  ffa: 'everyone-for-themselves',
  teams: 'teams-against-each-other',
  one: 'a-few-against-many',
  social: 'together-against-the-game'
};

/** How many players (VALUE_LABELS.playerCount) from the band, and the exact size where the route gives one. */
function playerCountFor(a) {
  const band = E.effBand(a);
  if (band === 'solo' || a.mode === 'solo') return '1';
  if (band === 'small') return '2-4';
  if (band === 'big') return '20-50';
  let n = null;
  if (a.mode === 'teams' && a.numTeams && a.teamSize) n = Number(a.numTeams) * Number(a.teamSize);
  else if (a.size) n = ({ '2-4': 4, '5-8': 8, '9-16': 16, '17-32': 32, '33+': 40 })[a.size] || null;
  if (band === 'lobby') return n && n > 10 ? '10-20' : '5-10';
  if (n) return n <= 4 ? '2-4' : n <= 10 ? '5-10' : n <= 20 ? '10-20' : '20-50';
  return '5-10';
}

/** How long a session lasts (VALUE_LABELS.session) from the visit length. */
const SESSION_FOR_VISIT = { 10: '5-15-minutes', 30: '15-45-minutes', 60: '15-45-minutes', 120: 'longer-than-that' };

/**
 * How it is won (VALUE_LABELS.win): for each way the route words it, the guide's win conditions that mean the same, nearest first.
 * The first one the game type allows (win-conditions.json) is used; if none is allowed the guide's own How you win page asks.
 */
const WIN_FOR_ANSWER = {
  last: ['last-standing'],
  firstscore: ['first-to-score', 'take-objective'],
  timed: ['most-points', 'beat-clock'],
  acrossrounds: ['most-points', 'most-rounds'],
  mostwins: ['most-rounds', 'most-points'],
  firstto: ['most-rounds', 'first-to-score'],
  hunterwin: ['each-side', 'survive'],
  together: ['complete-objectives', 'escape', 'solve-it', 'defend', 'survive', 'beat-boss', 'reach-target'],
  beatclock: ['beat-clock', 'escape', 'complete-objectives', 'solve-it'],
  survive: ['survive', 'defend'],
  finish: ['reach-finish', 'beat-clock'],
  complete: ['complete-objectives', 'beat-boss', 'solve-it', 'escape'],
  story: ['complete-objectives', 'beat-boss', 'escape'],
  best: ['beat-clock', 'most-points', 'reach-target'],
  endless: ['no-win'],
  nowin: ['no-win'],
  goal: ['reach-target'],
  timelimit: ['most-points']
};

/** The win conditions the route's answers say, nearest first (empty when it did not ask). */
export function winCandidates(a) {
  const questions = E.questions(a);
  const own = questions.find((q) => q.id === 'win_condition');
  const loop = questions.find((q) => q.id === 'loop_win');
  const key = (own && E.qValue(a, own)) || (loop && E.qValue(a, loop));
  return (key && WIN_FOR_ANSWER[key]) || [];
}

/** The route's answers to the types' own questions, as the guide's answer records. */
function answersFor(a, dataset, gameTypeKey) {
  const type = dataset.gameTypes[gameTypeKey];
  const asked = ((type && type.questions) || []).filter((q) => !q.answered_by);
  const out = [];
  for (const q of E.questions(a)) {
    if (!q.own) continue;
    const real = asked.find((x) => x.id === q.id);
    if (!real) continue;
    const value = E.qValue(a, q);
    if (value === undefined || value === '' || Array.isArray(value)) continue;
    const option = (real.options || []).find((o) => o.value === value);
    if (option) out.push({ qId: real.id, qPrompt: real.prompt, optionValue: option.value, optionLabel: option.label });
  }
  return out;
}

/**
 * Settle the route into the session: the game type, its answers, and the shape fields the route decided. Returns
 * { ok: true } or { ok: false, reason }. Nothing is changed when the route has not reached a game type yet.
 */
export function applyRouteToState(state, dataset, lib = null) {
  connectRoute(dataset);
  const d = state.design;
  const a = d && d.route;
  if (!a) return { ok: false, reason: 'no-route' };
  E.normalize(a);
  settleRoute(archOf(dataset), a);
  const maps = E.effMaps(a);
  const key = maps.find((id) => dataset.gameTypes[id]);
  if (!key) return { ok: false, reason: 'no-type' };
  if (state.gameTypeKey && state.gameTypeKey !== key) {
    state.answerHistory[state.gameTypeKey] = state.answers.map((x) => ({ ...x }));
  }
  state.gameTypeKey = key;
  state.categoryKey = dataset.gameTypes[key].category;
  state.answers = answersFor(a, dataset, key);
  state.qId = null;
  /* The route settled these four, so their cards on How it plays read as the creator's own picks. */
  /* A game the creator said is for one player stays a one-player game in the document even when the closest setup wants a crowd. */
  const soloSaid = a.band === 'solo';
  const players = soloSaid ? 'on-your-own' : PLAYERS_FOR_MODE[a.mode] || null;
  const playerCount = soloSaid ? '1' : playerCountFor(a);
  const session = SESSION_FOR_VISIT[a.visit] || null;
  /* What the guide only guessed (route.v2.auto) stays a guess here, and a value changed later on How it plays (design.own) stands. */
  const auto = Boolean(a.v2 && a.v2.auto);
  const own = d.own || {};
  const theirs = (key) => !auto || sourceOf(a, key) === 'you';
  const put = (field, value, key) => {
    if (!value || (auto && own[field])) return;
    d[field] = value;
    const picked = { ...(d.picked || {}) };
    if (theirs(key)) picked[field] = true; else delete picked[field];
    d.picked = picked;
  };
  put('players', players, 'sides');
  put('playerCount', playerCount, 'players');
  put('session', session, 'session');
  /* How it is won: the nearest condition the game type allows. With no library to check against, the first is taken. */
  const allowed = lib ? winsFor(lib, key, d) : null;
  const wanted = [].concat(((a.v2 || {}).answers || {}).win || []);
  /* "Reach the end" on the page is never "no winning" in the document because the closest type has no such ending: then it is that type's own. */
  const ends = auto && allowed && wanted.length && !wanted.includes('none') ? [winGuess(lib, key, { ...d, session: null }), ...allowed].find((id) => id !== 'no-win') : null;
  const win = winCandidates(a).find((id) => (!allowed || allowed.includes(id)) && !(ends && id === 'no-win')) || ends || null;
  if (win && !(auto && own.win)) {
    d.win = win;
    if (theirs('win')) d.confirmed = { ...d.confirmed, win: true };
  }
  /* The camera and the shape of the world were asked as design questions v2 ("How do you look at the game?", "What is the
   * world made of?"): take those answers so the Camera page and the world card do not ask again (route/topics.js). */
  const carried = carryEarlierAnswers(d, a, lib && !auto ? camerasFor(lib, key) : null);
  /* No view answered: the kind of game says how it is usually seen (a falling-blocks puzzle is not first person). */
  const packCamera = a.v2 && PACK_CAMERA[a.v2.pack];
  if (!carried.includes('camera') && packCamera && !(d.confirmed && d.confirmed.camera)) {
    const allowedCams = lib ? camerasFor(lib, key) : null;
    if (!allowedCams || allowedCams.includes(packCamera)) d.camera = packCamera;
  }
  return { ok: true, gameTypeKey: key };
}

/** How each kind of game is usually seen, for the Camera page's suggestion when the view was not answered. */
const PACK_CAMERA = {
  'board-puzzle': 'fixed', 'card-game': 'fixed', rhythm: 'fixed', 'tower-defence': 'top-down', management: 'isometric', 'rts-moba': 'isometric',
  'turn-strategy': 'top-down', platformer: 'side-on', fighting: 'side-on', racing: 'over-the-shoulder', 'battle-royale': 'over-the-shoulder',
  'team-shooter': 'first-person', 'solo-shooter': 'first-person', 'life-sim': 'over-the-shoulder', 'build-sandbox': 'over-the-shoulder', 'story-rpg': 'over-the-shoulder', 'action-rpg': 'over-the-shoulder'
};

/** The route's summary sections ({ id, title, step, lines }) for the design document; empty when there is no route. */
/** `business: false` leaves out how it makes money: the document has a business chapter of its own that says it. */
export function routeSummary(route, dataset, { business = true } = {}) {
  if (!looksLikeRoute(route)) return { sections: [], text: '' };
  connectRoute(dataset);
  const a = Object.assign(E.newState(), route);
  E.normalize(a);
  settleRoute(archOf(dataset), a);
  if (!E.typeObj(a)) return { sections: [], text: '' };
  const sum = E.summary(a);
  /* The design questions v2 answers (2026-12-14): the kind of game, the basics, the shape, the systems, the feel, the
   * design rules the build must follow and the modules it is built from. Only when the guide loaded the architecture. */
  const extra = v2Sections(archOf(dataset), a, { business });
  if (!extra.length) return sum;
  const sections = [...sum.sections, ...extra];
  const text = ['GAME DESIGN SUMMARY', ''].concat(...sections.map((x) => [x.title.toUpperCase(), ...x.lines.map((l) => '- ' + l), ''])).join('\n').trim() + '\n';
  const md = ['# Game design summary', ''].concat(...sections.map((x) => ['## ' + x.title, '', ...x.lines.map((l) => '- ' + l), ''])).join('\n').trim() + '\n';
  return { ...sum, sections, text, md };
}
