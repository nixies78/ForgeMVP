/**
 * The guide's design questions v2 inside the gameplay route (2026-12-14).
 *
 * The route used to ask what players mostly do, then a long list of Fortnite setups, a tick-list of extras, the structure,
 * the progress and the session length. Those are now asked the v2 way (public/data/architecture/questions.json, worked out
 * by architecture/questions.js): the basics and the shape of the game first, then the three closest genre packs, then the
 * closest Fortnite setup from that pack, then one short question per system, then the pack's feel questions.
 *
 * How deep it goes is the project scope's depth (project-scope.js): every question has a tier, and a question deeper than
 * the project is not asked; its default stands as a best guess. A game jam answers about ten questions, a production all
 * of them.
 *
 * The kind of game (2026-12-21, route/kinds.js) is what the creator sees and picks: 110 kinds in 15 families, each on one of the
 * packs, which brings its systems and Fortnite setups. `route.v2.kind` holds the kind picked or guessed; `kindOf` reads it.
 *
 * The answers live on the route object as `route.v2 = { answers, pack, kind }`, so the design record, a share link and a saved
 * game carry them with the rest of the route. `settleRoute` fills the route's older fields (the extras, the structure, the
 * progress, the session length, who plays with whom, how it is won) from them, so the game type, the rules page and the
 * document read them as before.
 *
 * No DOM: runs in the browser and in node.
 */

import E from './engine.js';
import D from './route-data.js';
import { allQuestions, resolve } from '../architecture/questions.js';
import { suggestAll, kindInPack, kindScores, keywordAnswers } from './suggest.js';
import { KINDS, KIND_BY_ID, defaultKindOf, kindOfGame } from './kinds.js';
import { cleanModes, guessModes, hasCouch, modesSaid, hasOnline, hasVersus, onlySolo, playersFor, sidesFit, turnModes } from '../play-modes.js';
import { detailFit } from './detail-fit.js';
import { saysAnswer, withoutNames } from './said-about.js';
import { fixSpelling, isSomebody } from '../world-words.js';
import { MOST_ASKED, kindInWords, kindIsClear, openQuestions, playerNumber, saysAlone, saysOthers, saysPlayers, tellingWords } from './decide.js';
import { setupsForKind } from './kind-setups.js';
import { gameWorld } from './game-worlds.js';
import { CONTRADICTIONS, EXTRA_FACTS, PLACES, contextFor, ruleGuess } from './facts.js';
import { RATING_GUESS } from '../age-rating.js';
import { bothBoxes, borrows } from '../two-boxes.js';
import { fixNames, gamesTyped, sameGame } from './game-names.js';
import { saidFacts } from '../own-words.js';

/** The tier each project depth asks up to (project-scope.js DEPTHS). No scope yet: standard. */
export const DEPTH_TIER = { sketch: 0, standard: 1, full: 2, production: 3 };

/**
 * Questions the Fortnite guide does not ask: the player count comes from the route's own band, and a Fortnite island has
 * no choice of platform, special controller, phone orientation or VR play space.
 */
export const GUIDE_SKIP = new Set(['players', 'platform', 'controls', 'orientation', 'playSpace']);

/** The v2 players answer for the route's band (a Fortnite island is played online). */
const BAND_PLAYERS = { solo: 'solo', small: 'online-small', lobby: 'online-small', big: 'online-large', any: 'online-small' };

/** The closest Fortnite setups (route-data.js TYPES ids) for each genre pack, nearest first. */
export const PACK_SETUPS = {
  'board-puzzle': ['p_logic', 'l_card', 'p_hidden', 'q_trivia'],
  'puzzle-adventure': ['p_escape', 'p_logic', 'p_plat', 'p_coop', 'p_detect', 'e_story'],
  platformer: ['m_parkour', 'p_plat', 'm_trial', 'm_stunt', 'm_run'],
  'action-rpg': ['e_rpg', 'e_dungeon_adv', 'e_aa', 'e_quest', 'e_campaign', 'f_pve'],
  'action-roguelike': ['f_pve', 'e_dungeon_adv', 's_wave', 'e_rpg'],
  'card-game': ['l_card', 'l_auto'],
  'life-sim': ['b_farm', 'b_pet', 'o_town', 'b_deco', 'o_avatar'],
  management: ['b_tycoon', 'b_shop', 'b_auto', 'b_click', 'b_trade', 'b_vehicle'],
  'build-sandbox': ['b_deco', 'o_deco', 's_open', 'b_auto', 'f_zw'],
  'social-deduction': ['p_deduct', 'q_deduct', 'q_hide'],
  'horror-stealth': ['s_horror', 's_stealth', 's_hunter', 's_zombie'],
  sports: ['m_team', 'm_race'],
  racing: ['m_circuit', 'm_race', 'm_trial', 'b_vehicle'],
  party: ['q_mini', 'q_hide', 'q_tag', 'q_trivia', 's_tag', 'm_stunt'],
  'tower-defence': ['l_td', 's_wave'],
  'rts-moba': ['l_rts', 'l_moba', 'l_terr'],
  'turn-strategy': ['l_tactic', 'l_terr', 'l_card'],
  'story-rpg': ['e_story', 'e_rpg', 'e_quest', 'p_detect'],
  rhythm: ['q_music'],
  'battle-royale': ['f_br', 'f_zw', 's_extract'],
  'solo-shooter': ['f_pve', 's_wave', 'e_campaign'],
  'team-shooter': ['f_team', 'f_obj', 'f_hero', 'f_ffa', 'f_box'],
  fighting: ['f_melee', 'f_box', 'f_ffa'],
  'shared-world': ['o_hangout', 'o_hub', 'o_venue', 'o_town', 's_open', 'e_quest']
};

/** Every setup by id, with the activity (verb) it sits under. */
const SETUPS = new Map();
for (const verb of Object.keys(D.TYPES)) for (const t of D.TYPES[verb]) if (!t.basics) SETUPS.set(t.id, { verb, t });
export const setupOf = (id) => SETUPS.get(id) || null;

/** The architecture data the guide loaded (questions.json and core.json), or null when it could not be loaded. */
export function archOf(dataset) {
  const arch = dataset && dataset.arch;
  return arch && arch.qdata && arch.core ? arch : null;
}

/** The route's v2 answers, created on first use. */
export function v2Of(a) {
  if (!a.v2 || typeof a.v2 !== 'object') a.v2 = { answers: {}, pack: null };
  if (!a.v2.answers || typeof a.v2.answers !== 'object') a.v2.answers = {};
  if (a.v2.pack === undefined) a.v2.pack = null;
  return a.v2;
}

/** The shared questions of the pack, held to this kind of game (detail-fit.js). */
const fitOf = (a) => { const kind = kindOf(a); return kind ? detailFit(kind.id, (a.v2 || {}).answers || {}, (key) => isFirm(a, key), bothBoxes(a)) : { set: {}, hide: [] }; };

/** The answers as architecture/questions.js reads them: the creator's own, the players from the band, and the pack. */
export function v2Answers(a) {
  const v = a && a.v2 ? a.v2 : { answers: {}, pack: null };
  const out = { ...v.answers };
  const band = a && a.band ? BAND_PLAYERS[a.band] : null;
  /* Where they play, once it is known (play-modes.js): a game on one sofa is not asked about joining strangers. */
  if (band) out.players = band !== 'solo' && cleanModes(v.modes).length ? playersFor(cleanModes(v.modes), band) : band;
  if (v.pack && v.pack !== 'none') { out.pack = v.pack; Object.assign(out, fitOf(a).set); } else delete out.pack;
  return out;
}

/** The design the answers make (defaults filled in for anything not asked). Throws nothing: a stale answer is dropped. */
export function v2Resolve(arch, a) {
  const answers = v2Answers(a);
  /* One page draw asks for the same answers many times (the steps, each step's state, the settled fields): the last few
   * results are kept, keyed by the answers. Nothing changes a result once made. */
  const { hide } = a && a.v2 ? fitOf(a) : { hide: [] };
  const key = JSON.stringify([answers, hide]);
  const cache = CACHE.get(arch) || new Map();
  CACHE.set(arch, cache);
  if (cache.has(key)) return cache.get(key);
  const all = resolveFresh(arch, answers);
  const r = hide.length ? { ...all, asked: all.asked.filter((x) => !hide.includes(x.key)) } : all;
  cache.set(key, r);
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  return r;
}
const CACHE = new WeakMap();

function resolveFresh(arch, answers) {
  try {
    return resolve(arch.qdata, arch.core, answers);
  } catch {
    const all = new Map(allQuestions(arch.qdata, answers.pack).map((q) => [q.key, q]));
    for (const [k, val] of Object.entries(answers)) {
      if (k === 'pack') continue;
      const q = all.get(k);
      const ids = new Set(q ? q.answers.map((x) => x.id) : []);
      const kept = (Array.isArray(val) ? val : [val]).filter((x) => ids.has(x));
      if (!kept.length) delete answers[k];
      else answers[k] = q.multi ? kept : kept[0];
    }
    return resolve(arch.qdata, arch.core, answers);
  }
}

/** The tier of one question: its own, or 1 for a pack question and 2 for a feel question. */
export const tierOf = (q) => (Number.isInteger(q.tier) ? q.tier : q.stage === 'feel' ? 2 : 1);

/** A question by its key ('session', 'board-puzzle.board', 'feel.board-puzzle.pace'), for the pack chosen. */
export function v2Question(arch, a, key) {
  return allQuestions(arch.qdata, v2Answers(a).pack).find((q) => q.key === key) || null;
}

/** The step id of a question, and the question key of a step id. */
export const stepFor = (key) => `q.${key}`;
export const keyOf = (step) => (typeof step === 'string' && step.startsWith('q.') ? step.slice(2) : null);

/** The questions this project asks, in order, by stage: the visible ones (their conditions hold) within the depth. */
export function askedQuestions(arch, a, { depth = null, light = false } = {}) {
  const tier = DEPTH_TIER[depth] ?? DEPTH_TIER.standard;
  const r = v2Resolve(arch, a);
  const byKey = new Map(allQuestions(arch.qdata, r.pack).map((q) => [q.key, q]));
  return r.asked
    .map((x) => byKey.get(x.key))
    .filter((q) => q && !GUIDE_SKIP.has(q.key) && tierOf(q) <= tier && !(light && q.key === 'business'));
}

/* ------------------------------------------------------------------------------------------------ */
/* What is settled, what is still asked                                                             */
/* ------------------------------------------------------------------------------------------------ */

/**
 * Where an answer came from: 'you' (the creator picked it), 'said' (their own words), 'game' (known from a game they named), 'likely'
 * (the AI's best answer), 'unsure' (the AI's, with another about as likely), 'kind' (usual for this kind of game), 'fits' (changed to
 * agree with another answer), 'usual' (nothing says; the question's own usual answer), or null when there is none.
 */
export function sourceOf(a, key) {
  const v = (a && a.v2) || {};
  const conf = (v.conf || {})[key] || null;
  if (key === 'players') return !a.band ? null : a.bandGuess ? conf || 'likely' : 'you';
  if (key === 'modes') return !a.band ? null : !cleanModes(v.modes).length || v.modesGuess ? conf || 'likely' : 'you';
  if (key === 'pack') return !v.pack ? null : (v.guessed || {}).pack ? conf || ((v.sure || {}).pack ? 'game' : 'kind') : 'you';
  if (key === 'type') return !a.type ? null : v.typeGuess ? 'likely' : 'you';
  if (key === 'age') return !a.age ? null : v.ageGuess ? ((v.facts || {}).age ? 'likely' : 'usual') : 'you';
  if (key.startsWith('rule.')) return (v.ruleGuess || {})[key.slice(5)] ? 'fits' : 'you';
  if (!v.answers || v.answers[key] === undefined) return 'usual';
  if (!(v.guessed || {})[key]) return 'you';
  return conf || ((v.sure || {})[key] ? 'said' : (v.suggested || {})[key] ? 'kind' : 'likely');
}
/** Sources that are somebody's word for it, not a guess: the creator's, or the rules of a game they named. */
const FIRM = new Set(['you', 'said', 'game']);
export const isFirm = (a, key) => FIRM.has(sourceOf(a, key));

/** From this many telling words on, an AI's "two are about as likely" is about their game; before that everything is, and it says nothing. */
const DOUBT_COUNTS_FROM = 6;
/** Nearly every game of this kind is played by the same number of people ("Battle royale", "Card battler"). */
const oneWayToPlay = (a) => /(^|; *)players=[a-z-]+(;|$)/.test((kindOf(a) || {}).sheet || '');

/** Why a question is still open: 'unknown' (nothing answers it), 'either' (two answers about as likely), or null (settled). */
function doubtOf(a) {
  const v = a.v2 || {};
  const kindChosen = sourceOf(a, 'pack') === 'you';
  const described = tellingWords(bothBoxes(a)) >= DOUBT_COUNTS_FROM;
  return (key) => {
    const src = sourceOf(a, key);
    if (FIRM.has(src)) return null;
    if (src === 'fits') return null; // it follows from an answer they gave
    if (key === 'pack') return !v.pack ? 'unknown' : src === 'unsure' || v.vague ? 'either' : null;
    if (key === 'players' && a.band === 'solo' && kindChosen && ONLY_SOLO.has((kindOf(a) || {}).id)) return null;
    /* The AI's doubt counts only for a game they describe themselves, not for one they named: otherwise its best guess is on the review. */
    const torn = src === 'unsure' && described && !(v.games || []).length && !(kindChosen && v.readKind !== v.kind);
    if (key === 'players') return !a.band ? 'unknown' : torn || (v.vague && !(kindChosen && oneWayToPlay(a))) ? 'either' : null;
    if (src === 'unsure') return torn ? 'either' : null;
    if (key === 'hero' || key === 'story') return null;
    /* A mix of kinds has no answer sheet to fall back on. */
    if (src === 'usual' && v.pack === 'none') return 'unknown';
    return null;
  };
}

/** The first of the chosen kind's own questions: it decides what sort of that kind the game is. */
const firstOwnOf = (qs) => (qs.find((q) => q.stage === 'pack') || {}).key || null;

/**
 * The questions the guide asks, in order: those already answered on a page of their own (so Back and the count stay put), then the
 * ones still open, never more than MOST_ASKED in all. See decide.js for the rule.
 */
export function askList(arch, a, { depth = null, light = false } = {}) {
  const v = a.v2 || {};
  const qs = askedQuestions(arch, a, { depth, light });
  const here = new Set(['pack', 'players', ...qs.map((q) => q.key)]);
  const done = (v.asked || []).filter((k) => here.has(k));
  const doubt = doubtOf(a);
  const open = openQuestions([...here].filter((k) => !done.includes(k)), doubt, firstOwnOf(qs));
  /* The kind of game settles most of the others, so nothing that hangs on it is lined up before it is known. */
  const kindOpen = open.length && open[0].key === 'pack';
  return [...done, ...open.filter((x) => !kindOpen || ['pack', 'players'].includes(x.key)).map((x) => x.key).slice(0, Math.max(0, MOST_ASKED - done.length))];
}

/** The route step that asks one key, and the key a step asks. */
export const stepOfKey = (key) => (key === 'pack' || key === 'players' || key === 'age' || key === 'type' ? key : stepFor(key));
export const keyOfStep = (step) => keyOf(step) || (['pack', 'players', 'age', 'type'].includes(step) ? step : null);

/** The creator answered this on its own page (picked it, or pressed Next on what was highlighted). */
export function markAsked(a, key) {
  const v = v2Of(a);
  v.asked = Array.isArray(v.asked) ? v.asked : [];
  if (!v.asked.includes(key)) v.asked.push(key);
}

/** Steps that are never on the way, only opened from the review screen to change an answer. */
export const EDIT_STEPS = new Set(['players', 'age', 'pack', 'type', 'who', 'phases', 'rules']);
/** May this step be shown: it is on the way, or it changes an answer the design has. */
export function canShow(arch, a, step, opts = {}) {
  if (guideSteps(arch, a, opts).includes(step)) return true;
  if (!a.v2 || !a.v2.auto) return false;
  if (EDIT_STEPS.has(step)) return !['who', 'phases', 'rules'].includes(step) || Boolean(E.typeObj(a));
  const key = keyOf(step);
  return Boolean(key && !GUIDE_SKIP.has(key) && v2Resolve(arch, a).asked.some((x) => x.key === key));
}

/**
 * The route's steps in order: the description, the questions it left open (askList), and the review screen, where every answer can
 * be changed. (Until 2026-12-27 every answer that was only a guess had a page: about 36 questions for a well-known game.)
 */
export function guideSteps(arch, a, opts = {}) {
  const v = a.v2 || {};
  const steps = ['describe'];
  if (v.review && (v.review.pending || v.review.stopped)) steps.push('matching');
  if (v.auto) for (const key of askList(arch, a, opts)) steps.push(stepOfKey(key));
  steps.push('review');
  return steps;
}

/**
 * A setup for the kind of game, so the setup is not a question: the one the AI or a named game points at when the kind offers it and it
 * fits the player count, else the kind's first that fits. Picked again when the kind or the player count changes; never over the creator's.
 */
export function autoSetup(a, prefer = null, firm = false) {
  const v = a && a.v2;
  if (!v || !v.pack) return;
  if (a.type && !v.typeGuess) return;
  const own = setupChoices({ ...a, showAll: false });
  const pool = own.all ? own.list.filter((x) => E.typeBandOk(x.t, a.band)) : own.list;
  /* The kind's own setups (kind-setups.js), those made for this many players first. None of them is: the nearest still stands, because a
   * rhythm game for one is a rhythm game and not a fight. A game laid out by hand (`firm`) knows its own setup. */
  const forKind = setupsForKind((kindOf(a) || {}).id).map((x) => setupOf(x.id)).filter(Boolean);
  const fitting = forKind.filter((x) => E.typeBandOk(x.t, a.band));
  const theirs = firm && prefer ? pool.filter((x) => x.t.id === prefer) : [];
  const list = forKind.length ? [...theirs, ...(fitting.length ? fitting : forKind)] : pool.length ? pool : own.list;
  const kept = a.type && !prefer ? list.find((x) => x.t.id === a.type) : null;
  /* Kept though it was made for another number of players: that has to be said, or the engine throws the setup away and Next goes to the front page. */
  if (kept) { if (!E.typeBandOk(kept.t, a.band)) a.showAll = true; return; }
  /* A mix of kinds: the first setup that does what players mostly do. */
  const verb = v.pack === 'none' ? VERB_FOR_ACTIVITY[[].concat((v.answers || {}).activity || [])[0]] : null;
  const first = (prefer && list.find((x) => x.t.id === prefer)) || (verb && list.find((x) => x.verb === verb)) || list[0];
  if (!first) return;
  if (a.type !== first.t.id) chooseSetup(a, first.t.id);
  else if (!E.typeBandOk(first.t, a.band)) a.showAll = true;
  v.typeGuess = true;
}
const VERB_FOR_ACTIVITY = { fight: 'fight', shoot: 'fight', race: 'move', score: 'move', solve: 'solve', deduce: 'solve', build: 'build', manage: 'build', talk: 'social', survive: 'survive', music: 'party', collect: 'explore', explore: 'explore', sneak: 'survive', defend: 'plan', cards: 'plan', minigames: 'party' };

/**
 * With no kind of game read from the words, the pack the answers rank first stands as the guess.
 */
export function settlePack(arch, a) {
  const v = a && a.v2;
  if (!v || v.kindSaid || FIRM.has(sourceOf(a, 'pack'))) return;
  if (v.pack && !(v.guessed && v.guessed.pack)) return;
  const top = packChoices(arch, a).top[0];
  if (!top || top.id === v.pack) return;
  choosePack(a, top.id);
  v.guessed = v.guessed || {};
  v.guessed.pack = true;
}

/** Is one step answered? */
export function stepDone(arch, a, step) {
  if (step === 'matching') return false;
  if (step === 'review') return Boolean(a.v2 && a.v2.review && a.v2.review.done);
  const key = keyOf(step);
  if (key) {
    const got = (a.v2 && a.v2.answers || {})[key];
    return Array.isArray(got) ? got.length > 0 : got !== undefined && got !== null && got !== '';
  }
  if (step === 'pack') return Boolean(a.v2 && a.v2.pack);
  return E.stepComplete(a, step);
}

/** The short title of a step, for the trail. */
export function stepTitle(arch, a, step) {
  const key = keyOf(step);
  if (key && arch) {
    const q = v2Question(arch, a, key);
    if (q) return q.trail || q.prompt.replace(/\?.*$/, '').split(/[,:]/)[0];
  }
  if (step === 'pack') return 'Kind of game';
  if (step === 'review') return 'Your game';
  if (step === 'matching') return 'Matching';
  return E.STEP_TITLE[step] || 'How it plays';
}

/** The packs to offer, best first: the three closest (with a score above nothing), then the rest. */
export function packChoices(arch, a) {
  const ranked = v2Resolve(arch, a).packs;
  const top = ranked.filter((p) => p.score > 0).slice(0, 3);
  const rest = ranked.filter((p) => !top.includes(p));
  const full = (p) => ({ ...arch.qdata.packs.find((x) => x.id === p.id), score: p.score });
  return { top: top.map(full), rest: rest.map(full).sort((x, y) => x.name.localeCompare(y.name)) };
}

/**
 * The kinds of game to offer (2026-12-21), best first: each kind scores its pack's score from the answers so far, plus its own
 * signals, plus what the creator's words say of it. { top: the three best that score, ranked: every kind }.
 */
export function kindChoices(arch, a) {
  const base = new Map(v2Resolve(arch, a).packs.map((p) => [p.id, p.score]));
  const answers = v2Answers(a);
  const has = (q, id) => [].concat(answers[q] === undefined ? [] : answers[q]).includes(id);
  const said = new Map(bothBoxes(a) ? kindScores(bothBoxes(a)).map((x) => [x.arch.id, x.score]) : []);
  const scored = KINDS.map((k, i) => {
    let score = base.get(k.pack) || 0;
    if (score > 0) for (const s of k.signals) if (has(s.q, s.a)) score += s.w;
    score += said.get(k.id) || 0;
    return { kind: k, score, i };
  }).sort((x, y) => y.score - x.score || x.i - y.i);
  return { top: scored.filter((x) => x.score > 0).slice(0, 3).map((x) => x.kind), ranked: scored.map((x) => x.kind) };
}

/**
 * The kind of game the route stands on: the one picked or guessed when it sits on the pack, else the pack's kind the words point
 * at, else the pack's plainest. Null before a pack is picked, and for a mix.
 */
export function kindOf(a) {
  const v = a && a.v2;
  if (!v || !v.pack || v.pack === 'none') return null;
  const own = v.kind && KIND_BY_ID.get(v.kind);
  if (own && own.pack === v.pack) return own;
  const said = bothBoxes(a) ? kindInPack(bothBoxes(a), v.pack) : null;
  return (said && KIND_BY_ID.get(said.id)) || defaultKindOf(v.pack);
}

/**
 * The kinds to offer on the question page, the best first: the one that stands, the AI's second thought, those of the games they named,
 * the others the AI thought of; with none of those, the closest by the answers so far.
 */
export function kindsToOffer(arch, a, n = 4) {
  const v = v2Of(a);
  const now = (kindOf(a) || {}).id;
  /* Two games named: their own kinds first. */
  const named = [...((v.mixKinds || []).length > 1 ? v.mixKinds : []), now, (v.alt || {}).pack, ...(v.mixKinds || []), ...(v.otherKinds || [])];
  return [...new Set([...named, ...kindChoices(arch, a).top.map((k) => k.id)])].filter((id) => KIND_BY_ID.has(id)).slice(0, Math.max(n, new Set(named.filter(Boolean)).size > n ? n + 1 : n));
}

/** Pick a kind of game ('none' for a mix): its pack comes with it (choosePack). */
export function chooseKind(a, kindId) {
  const v = v2Of(a);
  if (kindId === 'none') {
    choosePack(a, 'none');
    v.kind = null;
    return;
  }
  const k = KIND_BY_ID.get(kindId);
  if (!k) return;
  choosePack(a, k.pack);
  v.kind = k.id;
}

/** Pick a pack ('none' for a mix). A change clears the setup, and the answers that belonged to the old pack. */
export function choosePack(a, packId) {
  const v = v2Of(a);
  if (v.pack === packId) return;
  v.pack = packId;
  if (v.kind && (KIND_BY_ID.get(v.kind) || {}).pack !== packId) v.kind = null;
  for (const k of Object.keys(v.answers)) if (k.includes('.')) delete v.answers[k];
  const keep = a.type && (PACK_SETUPS[packId] || []).includes(a.type);
  if (!keep) {
    a.type = null;
    a.verb = null;
    a.showAll = false;
    a.q = {};
  }
}

/** The setups offered for the pack: the pack's own that fit the player count, or every setup when asked for or none fit. */
export function setupChoices(a) {
  const v = a.v2 || {};
  const own = (PACK_SETUPS[v.pack] || []).map(setupOf).filter(Boolean);
  const fits = (s) => E.typeBandOk(s.t, a.band);
  const ownFit = own.filter(fits);
  if (!a.showAll && ownFit.length) return { list: ownFit, all: false, ownCount: own.length, fitCount: ownFit.length };
  const every = [...SETUPS.values()];
  return { list: every, all: true, ownCount: own.length, fitCount: ownFit.length };
}

/** Pick a setup: its activity becomes the route's verb, and the engine settles the rest. */
export function chooseSetup(a, id) {
  const s = setupOf(id);
  if (!s) return;
  E.selectType(a, s.verb, id);
}

/* ------------------------------------------------------------------------------------------------ */
/* The v2 answers -> the route's older fields                                                       */
/* ------------------------------------------------------------------------------------------------ */

const list = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

/** How players play together (route MODES) for the sides answer; solo is solo whatever it says. */
const MODE_FOR_SIDES = { coop: 'coop', ffa: 'ffa', teams: 'teams', duel: 'ffa', asymmetric: 'one', secret: 'ffa', crews: 'teams', social: 'social' };
function sideMode(a) {
  if (a.band === 'solo') return 'solo';
  const sides = list((a.v2 && a.v2.answers || {}).sides)[0];
  return sides ? MODE_FOR_SIDES[sides] || null : null;
}

/** The session length (route VISITS) for the v2 session answer. */
const VISIT_FOR_SESSION = { minutes: '10', match: '30', run: '60', open: '120' };

/** The structure (route STRUCTURES) for the world shape. */
const STRUCTURE_FOR_WORLD = {
  screen: 'matches', arena: 'matches', track: 'matches', lanes: 'matches', scenes: 'matches',
  levels: 'missions', branching: 'missions', hub: 'missions',
  connected: 'world', open: 'world', shared: 'world', provinces: 'world', blocks: 'world',
  tiles: 'base'
};

/** How players progress (route PROGRESS) for what carries over. */
const PROGRESS_FOR_CARRY = { unlocks: 'collect', upgrades: 'stronger', levels: 'stronger', base: 'build', story: 'chapters' };

/** How it is won (the route's loop_win answers) for the v2 win answer, nearest first. */
const LOOP_WIN_FOR = {
  last: ['last'], 'last-team': ['last'], timer: ['timed'], target: ['firstscore', 'firstto'], finish: ['complete', 'finish', 'story'],
  objectives: ['together', 'complete'], waves: ['survive', 'together'], race: ['finish'], sides: ['hunterwin'], none: ['nowin', 'endless'],
  'lives-out': ['best', 'survive'], 'board-full': ['best'], vote: ['together'], rule: ['firstscore']
};

/** What happens when a player is eliminated (the setups' respawns question) for the v2 failure answer. */
const RESPAWNS_FOR = { respawn: ['respawn'], out: ['out'], lives: ['limited'], checkpoint: ['respawn'], 'room-restart': ['respawn'], knocked: ['out'] };

/** The extras (route TICKS) the resolved design has. */
function ticksFrom(r, answers) {
  const m = new Set(r.modules);
  const act = list(answers.activity);
  const t = {};
  if (m.has('combat')) t.combat = true;
  if (m.has('encounters')) t.bosses = true;
  if (m.has('mystery') || m.has('checks') || act.includes('solve') || act.includes('deduce')) t.puzzles = true;
  if (m.has('dialogue') || m.has('timeline')) t.story = true;
  if (m.has('economy') || m.has('shop')) t.economy = true;
  if (m.has('building') || m.has('production') || m.has('voxels')) t.building = true;
  /* Enemies that notice you by sight and sound are not a stealth game: Doom's do too (2026-12-27). */
  if (act.includes('sneak') || r.pack === 'horror-stealth') t.stealth = true;
  if (list(r.effective.movement).includes('platformer')) t.jumps = true;
  if (m.has('vehicles')) t.vehicles = true;
  if (m.has('pickups') || m.has('inventory')) t.loot = true;
  if (act.includes('collect')) t.collect = true;
  if (act.includes('survive') && r.pack === 'horror-stealth') t.threat = true;
  /* Saving only when the creator said so: a best guess of "saved any time" is not a reason to tick it. */
  if (!['none', 'scores'].includes(list(answers.save)[0] || 'none')) t.saving = true;
  return t;
}

/**
 * Fill the route's older fields from the v2 answers, so the setup's rules, the game type and the document read them. Only
 * what the v2 answers say is set; the engine's normalize then keeps everything within what the setup allows. A way of
 * playing together is taken from the sides answer only when that answer changes, so a choice made on the route's own
 * "Playing together" page stays.
 */
export function settleRoute(arch, a) {
  if (!arch || !a || !a.v2) return a;
  const v = v2Of(a);
  const ans = v.answers;
  /* A game that lost its setup (saved before 2026-12-29, or the number of players changed) gets its kind's own again: nothing can go on without one. */
  if (v.auto && v.pack && !a.type) autoSetup(a);
  if (v.auto) { settlePlayer(a); agree(arch, a); }
  const r = v2Resolve(arch, a);
  if (v.auto && (!a.age || v.ageGuess)) {
    a.age = (v.facts || {}).age || a.age || RATING_GUESS;
    v.ageGuess = true;
  }
  const visit = VISIT_FOR_SESSION[list(ans.session)[0]];
  if (visit) a.visit = visit;
  const world = list(ans.worldShape)[0];
  if (world && STRUCTURE_FOR_WORLD[world]) a.structure = list(ans.carry).includes('base') && world !== 'arena' ? 'base' : STRUCTURE_FOR_WORLD[world];
  if (E.typeObj(a)) {
    const progress = {};
    for (const c of list(r.effective.carry)) if (PROGRESS_FOR_CARRY[c]) progress[PROGRESS_FOR_CARRY[c]] = true;
    if (!['none', 'scores'].includes(list(ans.save)[0] || 'none')) progress.keep = true;
    if (list(r.effective.worldMaking)[0] && list(r.effective.worldMaking)[0] !== 'handmade') progress.random = true;
    a.progress = Object.keys(progress).length ? progress : { none: true };
    a.also = ticksFrom(r, ans);
    const side = sideMode(a);
    const sidesNow = list(ans.sides)[0] || (a.band === 'solo' ? 'solo' : null);
    if (side && v.modeFrom !== sidesNow) {
      a.mode = side;
      v.modeFrom = sidesNow;
    }
    E.normalize(a);
    /* The setup's own rules questions that the v2 answers already answer start ticked; the creator can change them. */
    const prefill = (id, wanted) => {
      if (!wanted.length || a.q[id] !== undefined) return;
      const q = E.questions(a).find((x) => x.id === id);
      const pick = q && q.auto === undefined && !q.multi ? wanted.find((v) => q.options.some((o) => o.value === v)) : null;
      if (pick) a.q[id] = pick;
    };
    if (v.auto) settleRules(a, r);
    prefill('loop_win', LOOP_WIN_FOR[list(ans.win)[0]] || []);
    prefill('respawns', RESPAWNS_FOR[list(ans.failure)[0]] || []);
    if (list(ans.failure)[0] === 'knocked') prefill('reboot', ['yes']);
  }
  E.normalize(a);
  return a;
}

/**
 * Two answers that cannot both be true (facts.js CONTRADICTIONS): the one that is only a guess gives way. An answer the creator gave,
 * or their words say, is never touched; when only those disagree, both stand and the review screen shows them. (One player on their own
 * settles more than a few words the AI read as "each side wins its own way", so there only a picked answer stands. The same for a rule that is
 * `mild`: it says better what the same words mean.)
 */
function agree(arch, a) {
  const v = a.v2;
  const known = new Map(allQuestions(arch.qdata, v.pack).map((q) => [q.key, q]));
  for (let pass = 0; pass < 4; pass += 1) {
    const now = v2Resolve(arch, a).effective;
    const ctx = { ...contextFor((kindOf(a) || {}).id, bothBoxes(a), a.band === 'solo'), battles: Boolean(v.battles) };
    let changed = false;
    for (const c of CONTRADICTIONS) {
      if (!c.bad(now, ctx)) continue;
      const fix = Object.entries(c.fix(now, ctx)).filter(([k]) => known.has(k) && now[k] !== undefined);
      if (!fix.length || !c.adds && fix.some(([k, val]) => (c.mild || c.id.startsWith('solo-') ? ['you'] : ['you', 'said']).includes(sourceOf(a, k)) && JSON.stringify(list(val)) !== JSON.stringify(list(now[k])))) continue;
      for (const [k, val] of fix) {
        const q = known.get(k);
        const ids = list(val).filter((x) => q.answers.some((o) => o.id === x));
        if (!ids.length || JSON.stringify(ids) === JSON.stringify(list(now[k]))) continue;
        guess(v, k, q.multi ? (q.max ? ids.slice(0, q.max) : ids) : ids[0], 'fits', c.say);
        changed = true;
      }
      if (changed) break;
    }
    if (!changed) return;
  }
}

/** Kinds where a character is unusual: their own words can have one all the same. */
const YOU_ARE = /\b(you are|you're|you play as|play as|playing as) (an? |the )/i;
const SOMEBODY = /\b(character|hero|heroine|boy|girl|man|woman|kid|robot|knight|wizard|princess|prince|cat|dog|creature|explorer|person)\b/i;
/**
 * Who the player plays and how much story there is (who-plays.js). A game saved before these were asked gets what is usual for its kind,
 * as a guess; a puzzle whose words have somebody in it has a character.
 */
function settlePlayer(a) {
  const v = a.v2;
  if (!v.pack) return;
  const sheet = (kindOf(a) || {}).sheet || '';
  for (const [key, usual] of [['hero', 'set'], ['story', 'some']]) {
    if (v.answers[key] !== undefined) continue;
    guess(v, key, (sheet.match(new RegExp(`(?:^|; *)${key}=([a-z]+)`)) || [])[1] || usual, 'kind', kindOf(a) ? `Usual for ${kindOf(a).name}` : '');
  }
  const words = bothBoxes(a);
  /* "You are a river": the player acts on the game directly, and there is nobody to describe or draw. */
  const me = (words.match(/\b(?:you are|you'?re|ur|you play as|play as|playing as)\s+([^.;!?\n]{2,80})/i) || [])[1];
  if (me && !isSomebody(me)) { if (sourceOf(a, 'hero') !== 'you') guess(v, 'hero', 'none', 'fits', 'What you play is not a person'); return; }
  if (v.answers.hero === 'none' && !['you', 'said'].includes(sourceOf(a, 'hero')) && (YOU_ARE.test(words) || (sourceOf(a, 'hero') === 'kind' && SOMEBODY.test(words)))) guess(v, 'hero', 'set', 'fits', 'You wrote who it is about');
}

/** Put a guess on the route, with where it came from and why. */
function guess(v, key, value, conf, why = '') {
  for (const f of ['guessed', 'conf', 'why', 'alt']) v[f] = v[f] && typeof v[f] === 'object' ? v[f] : {};
  v.answers[key] = value;
  v.guessed[key] = true;
  v.conf[key] = conf;
  delete v.alt[key];
  if (why) v.why[key] = String(why).slice(0, 120); else delete v.why[key];
  if (v.sure) { if (conf === 'said' || conf === 'game') v.sure[key] = true; else delete v.sure[key]; }
  if (v.suggested && conf !== 'kind') delete v.suggested[key];
}

/**
 * The setup's own rules, worked out from the design's answers (facts.js ruleGuess) instead of asked again: how the fights are arranged,
 * what players earn, how a round is won. A guess follows the design when it changes; one the creator picked stays.
 */
function settleRules(a, r) {
  const v = a.v2;
  v.ruleGuess = v.ruleGuess && typeof v.ruleGuess === 'object' ? v.ruleGuess : {};
  const facts = v.facts || {};
  const usual = setupsForKind((kindOf(a) || {}).id).find((x) => x.id === a.type);
  const ctx = { answers: { ...r.effective }, facts, kindArrange: usual ? usual.arrange : null, age: a.age, typeId: a.type, winWanted: LOOP_WIN_FOR[list(r.effective.win)[0]] || [], respawnsWanted: RESPAWNS_FOR[list(r.effective.failure)[0]] || [] };
  if (a.mode === 'teams' && !v.whoPicked) {
    if (facts.teamCount && E.effBand(a) !== 'big') a.numTeams = String(facts.teamCount);
    if (facts.teamSize) a.teamSize = String(facts.teamSize);
  }
  if (E.effBand(a) === 'big' && (!a.phases || v.phaseGuess)) { a.phases = facts.bigMatch || (list(r.effective.hazards).includes('zone') ? 'zone' : 'open'); v.phaseGuess = true; }
  E.normalize(a);
  /* An answer can bring another question (rounds bring how many), so it is done until nothing is left. */
  for (let pass = 0; pass < 4; pass += 1) {
    let changed = false;
    for (const q of E.questions(a)) {
      if (q.auto !== undefined || q.text || !(q.options || []).length) continue;
      if (a.q[q.id] !== undefined && !v.ruleGuess[q.id]) continue;
      const value = ruleGuess(q, ctx) ?? (q.multi ? [q.options[0].value] : q.options[0].value);
      if (JSON.stringify(a.q[q.id]) === JSON.stringify(value)) continue;
      a.q[q.id] = value;
      v.ruleGuess[q.id] = true;
      changed = true;
    }
    if (!changed) break;
  }
  for (const id of Object.keys(v.ruleGuess)) if (a.q[id] === undefined) delete v.ruleGuess[id];
}

/* ------------------------------------------------------------------------------------------------ */
/* What the answers add to the document and the design record                                       */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The architecture the answers make, for the design record and the build: the pack, the settings, the systems (modules),
 * the strategies, the spec settings the model does not have yet, the starting numbers and the pack's known gaps. Null when
 * there are no v2 answers.
 */
export function architectureOf(arch, route) {
  if (!arch || !route || !route.v2) return null;
  const r = v2Resolve(arch, route);
  return {
    model: arch.core.version || null,
    questions: arch.qdata.version || null,
    pack: r.pack,
    kind: (kindOf(route) || {}).id || null,
    settings: r.settings,
    spec: r.spec,
    modules: r.modules,
    strategies: r.strategies,
    tuning: r.tuning,
    knownGaps: r.knownGaps,
    derived: r.derived,
    guessed: r.asked.filter((x) => (x.defaulted || !isFirm(route, x.key)) && !GUIDE_SKIP.has(x.key)).map((x) => x.key)
  };
}

/** "A rule of my own", as they wrote it, or "" while they have not. */
export const ownRuleOf = (route, key, id) => (key === 'win' && id === 'rule' ? String((((route || {}).v2 || {}).own || {}).win || '').replace(/\s+/g, ' ').trim() : '');

/** Sections for the design document ({ id, title, step, lines }), from the v2 answers. Empty with none. */
export function v2Sections(arch, route, { business = true } = {}) {
  if (!arch || !route || !route.v2) return [];
  const r = v2Resolve(arch, route);
  const out = [];
  const pack = r.pack ? arch.qdata.packs.find((p) => p.id === r.pack) : null;
  const all = new Map(allQuestions(arch.qdata, r.pack).map((q) => [q.key, q]));
  const lines = (stages) =>
    r.asked
      .filter((x) => stages.includes(x.stage) && !GUIDE_SKIP.has(x.key) && (business || x.key !== 'business'))
      .map((x) => {
        const q = all.get(x.key);
        const labels = x.chosen.map((id) => ownRuleOf(route, x.key, id) || stillView(x.key, id, r) || (q.answers.find((o) => o.id === id) || {}).label).filter(Boolean);
        return `${q.prompt} ${labels.join('; ')}${x.defaulted || !isFirm(route, x.key) ? ' (best guess)' : sourceOf(route, x.key) === 'game' ? ` (${(whyOf(route, x.key) || 'known from the game you named').replace(/^(.)/, (m) => m.toLowerCase())})` : ''}.`.replace(/\.\.$/, '.');
      });
  const kind = kindOf(route);
  if (kind) out.push({ id: 'v2-pack', title: 'Kind of game', step: 'pack', lines: [`${kind.name}: ${kind.line}`] });
  else if (pack) out.push({ id: 'v2-pack', title: 'Kind of game', step: 'pack', lines: [`${pack.name}: ${pack.line}`] });
  out.push({ id: 'v2-basics', title: 'The basics', step: null, lines: lines(['core']) });
  out.push({ id: 'v2-shape', title: 'The shape of the game', step: null, lines: lines(['shape']) });
  out.push({ id: 'v2-systems', title: 'Systems', step: null, lines: lines(['pack', 'systems']) });
  const feel = lines(['feel']);
  if (feel.length) out.push({ id: 'v2-feel', title: 'How it feels', step: null, lines: feel });
  const spec = (arch.qdata.specSettings || []).filter((s) => r.spec[s.id] !== undefined).map((s) => `${s.name}: ${list(r.spec[s.id]).map((x) => String(x).replace(/-/g, ' ')).join(', ')}.`);
  if (spec.length) out.push({ id: 'v2-spec', title: 'Design rules for the build', step: null, lines: spec });
  const mods = new Map(arch.core.modules.map((m) => [m.id, m]));
  out.push({ id: 'v2-modules', title: 'What it is built from', step: null, lines: r.modules.map((id) => (mods.get(id) ? `${mods.get(id).name}: ${mods.get(id).line}` : id)) });
  if (r.knownGaps.length) out.push({ id: 'v2-gaps', title: 'Known gaps to plan for', step: null, lines: r.knownGaps.map(String) });
  return out.filter((s) => s.lines.length);
}

/* ------------------------------------------------------------------------------------------------ */
/* Answers from the creator's description (2026-12-14)                                              */
/* ------------------------------------------------------------------------------------------------ */

/** A dating game or a point-and-click shows one still picture at a time, of many places: "One fixed screen or board" says the opposite. */
export const stillView = (key, id, r) => (key === 'view' && id === 'fixed-screen' && list(r.effective.worldShape).some((x) => PLACES.includes(x)) ? 'A still picture for each place' : null);

/** Other names a game goes by in a description. A name that is also an everyday word (portal, doom) needs its number. */
const GAME_ALIASES = {
  'civilization-6': ['civilization', 'civ 6', 'civ vi'],
  'gta-5': ['gta', 'grand theft auto'],
  'ea-fc': ['ea sports fc', 'fifa'],
  'zelda-botw': ['breath of the wild', 'zelda'],
  'pokemon-red': ['pokemon'],
  'animal-crossing-nh': ['animal crossing'],
  'counter-strike-2': ['counter strike', 'cs2', 'csgo', 'cs go'],
  'fortnite-br': ['fortnite battle royale'],
  'the-sims-4': ['the sims'],
  'super-mario-odyssey': ['mario odyssey'],
  'baldurs-gate-3': ['baldurs gate', 'baldur s gate'],
  'kerbal-space-program': ['kerbal'],
  'among-us': ['among us'],
  'candy-crush-saga': ['candy crush'],
  'witcher-3': ['the witcher 3', 'the witcher'],
  'monster-hunter-world': ['monster hunter'],
  'doom-eternal': ['doom clone', 'doom but', 'doom with', 'doom except', 'doom meets', 'doom in space', 'doom like', 'doomlike', 'doom style', 'like doom', 'doom 2016', 'doom 1993', 'classic doom', 'doom eternal']
};
const NEEDS_NUMBER = new Set(['portal-2', 'doom-eternal', 'fortnite-br']);
/** Both boxes as one text to find games in. The first box is a list of games, so "Doom" and "Portal" on their own are games there. */
const gameText = (a, text) => {
  const like = String((a && a.playsLike) || '');
  return like ? `${like.replace(/\bdoom\b(?!\s+(eternal|clone|2016|1993))/gi, 'Doom Eternal').replace(/\bportal\b(?!\s+(2|two))/gi, 'Portal 2')}.\n${a.desc || ''}` : text;
};
const words = (text) => ` ${String(text || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;

/** The names a game id is found by, longest first. */
function namesOf(id) {
  const base = id.replace(/-/g, ' ');
  const out = new Set([base, ...(GAME_ALIASES[id] || [])]);
  const parts = base.split(' ');
  if (/^\d+$/.test(parts[parts.length - 1]) && !NEEDS_NUMBER.has(id) && parts.length > 1) out.add(parts.slice(0, -1).join(' '));
  return [...out].sort((x, y) => y.length - x.length);
}

/**
 * A game the description names, from the 61 laid out by hand (question-answers.json): its id, its answers and its pack.
 * The longest name found wins (Pokemon GO over Pokemon), then the first mentioned. Null when none is named.
 */
export function knownGame(arch, text) {
  const best = gamesIn(arch, text)[0];
  return best ? sheetGame(arch, best.id) : null;
}

/** How many of the games laid out by hand the words name ("Mario Kart meets Rocket League" names two). */
export const knownGames = (arch, text, { first = false } = {}) => (first ? gamesIn(arch, text).sort((x, y) => x.at - y.at) : gamesIn(arch, text)).map((x) => x.id);

/** Every game the words name, the longest name first; a name inside a longer one ("pokemon" in "pokemon go") does not count. */
function gamesIn(arch, text) {
  const sheets = arch && arch.sheets;
  if (!sheets) return [];
  const hay = words(text);
  const found = [];
  for (const id of Object.keys(sheets)) {
    if (id.startsWith('_') || id.endsWith('-claude')) continue;
    for (const name of namesOf(id)) {
      const at = hay.indexOf(` ${name} `);
      if (at < 0) continue;
      found.push({ id, len: name.length, at });
      break;
    }
  }
  found.sort((x, y) => y.len - x.len || x.at - y.at);
  return found.filter((x, i) => !found.slice(0, i).some((y) => x.at < y.at + y.len + 1 && y.at < x.at + x.len + 1));
}

/** The closest Fortnite setup for a named game where the kind of game's first setup is wrong for it (Doom is a solo shooter against
 * computer enemies, not a quest RPG). */
const GAME_SETUPS = { 'doom-eternal': 'f_pve' };
/** What the core sheet cannot say: the answers to the kind of game's own questions. */
const GAME_OWN = { 'doom-eternal': { growth: 'gear', 'solo-shooter.fights': 'arenas', 'solo-shooter.secrets': 'keys', world: 'run' } };
/** Games on the hand-written sheets whose fighting is blood and gore. */
const GORY = new Set(['doom-eternal']);
/** How a game is called on a tile when its sheet id says more than the creator did ("doom" is Doom, not Doom Eternal). */
const GAME_NAMES = { 'doom-eternal': 'Doom', 'fortnite-br': 'Fortnite', 'portal-2': 'Portal 2', 'zelda-botw': 'Zelda: Breath of the Wild', 'gta-5': 'Grand Theft Auto', 'ea-fc': 'EA Sports FC', 'mario-kart-8': 'Mario Kart', 'pokemon-red': 'Pokémon' };

/** Names the AI may give a game that the description-reading alone would not match (they are everyday words in a sentence). */
const EXACT_NAMES = { 'doom-eternal': ['doom', 'doom 2016', 'doom 1993', 'doom ii'], 'portal-2': ['portal', 'portal 1'], 'fortnite-br': ['fortnite'], 'minecraft': ['minecraft java'], 'hades': ['hades 2'], 'tetris': ['tetris effect'], 'zelda-botw': ['zelda breath of the wild', 'the legend of zelda breath of the wild', 'zelda tears of the kingdom', 'the legend of zelda'] };

/** A game the AI named ("Doom"), looked up among the hand-written sheets by its whole name. Null when there is no sheet for it. */
export function knownGameByName(arch, name) {
  const sheets = arch && arch.sheets;
  const n = words(name).trim();
  if (!sheets || n.length < 3) return null;
  for (const id of Object.keys(sheets)) {
    if (id.startsWith('_') || id.endsWith('-claude')) continue;
    const all = [...namesOf(id), ...(EXACT_NAMES[id] || [])];
    if (all.some((x) => x === n)) return sheetGame(arch, id);
  }
  return null;
}

function sheetGame(arch, id) {
  const sheets = arch.sheets;
  const best = { id };
  const answers = {};
  const multi = new Set(arch.qdata.questions.filter((q) => q.multi).map((q) => q.id));
  for (const part of String(sheets[best.id]).split(';')) {
    const [k, v] = part.split('=').map((x) => (x || '').trim());
    if (!k || !v) continue;
    const ids = v.split('+').map((x) => x.trim()).filter(Boolean);
    answers[k] = multi.has(k) ? ids : ids[0];
  }
  Object.assign(answers, GAME_OWN[best.id] || {});
  const kind = kindOfGame(best.id);
  const pack = kind ? { id: kind.pack } : (arch.qdata.packs || []).find((p) => (p.like || []).includes(best.id));
  return { id: best.id, answers, pack: pack ? pack.id : null, kind: kind ? kind.id : null, setup: GAME_SETUPS[best.id] || null, name: GAME_NAMES[best.id] || null };
}

/** The band (route BANDS) for a v2 players answer. */
const BAND_FOR_PLAYERS = { solo: 'solo', couch: 'small', 'online-small': 'lobby', 'online-large': 'big', massive: 'big' };

const TEAM_ONLY_PACKS = new Set(['team-shooter', 'battle-royale']);

/**
 * Put guessed answers on the route: each one only where the creator has not answered, and marked as guessed (route.v2.guessed)
 * so its page says it came from the description. A guessed answer is a real answer: the page shows it picked, and Next goes on.
 * `players` sets the player count when it is not chosen yet; a pack is taken only when none is picked. Returns the keys taken.
 */
/** The words give a small group in numbers ("four friends", "2-4 players"), and not a squad inside something bigger. */
export function saysSmallGroup(text) {
  const t = String(text || '');
  if (/\b(teams?|squads?|crews?|groups?) of\b|\b\d{2,3}[- ](players|people)\b/i.test(t)) return false;
  return /\b(two|three|four|2|3|4)(\s*(-|to|or)\s*(three|four|3|4))?[- ](friends|players|people|mates|player co-?op)\b/i.test(t);
}

/** More than one plays. "Keep the band together" is about the band. */
const TOGETHER = { test: (text) => (saysPlayers(text) && !saysAlone(text)) || /\bup to \w+ players\b/i.test(String(text || '')) };

/** Others beside you, not anybody online. */
const SAME_ROOM = /\bwith (my|the|some)\b|\bcouch\b|\bsplit[- ]?screen\b/i;

export function applyGuesses(arch, a, { answers = {}, pack = null, kind = null, why = {}, sure = [], keepSure = false, packSure = false, conf = {}, alt = {}, kindConf = null } = {}) {
  const v = v2Of(a);
  v.conf = v.conf && typeof v.conf === 'object' ? v.conf : {};
  v.alt = v.alt && typeof v.alt === 'object' ? v.alt : {};
  v.sure = v.sure && typeof v.sure === 'object' ? v.sure : {};
  const sureSet = new Set(Array.isArray(sure) ? sure : Object.keys(sure || {}));
  v.guessed = v.guessed && typeof v.guessed === 'object' ? v.guessed : {};
  const taken = [];
  const entries = Object.entries(answers).sort(([x], [y]) => (y === 'players') - (x === 'players'));
  let packDone = false;
  let all = null;
  /* The kind of game goes on after the player count and before the answers that belong to it. */
  const applyPack = () => {
    packDone = true;
    /* Doom is one person walking through a game shooting things: a team shooter or a battle royale is never the match for one player. */
    /* A kind of game (route/kinds.js) brings its pack. */
    let k = kind ? KIND_BY_ID.get(kind) || null : null;
    if (k) pack = k.pack;
    if (pack && TEAM_ONLY_PACKS.has(pack) && v.playersId === 'solo') { pack = null; k = null; }
    if (pack && (!v.pack || v.guessed.pack) && (arch.qdata.packs || []).some((p) => p.id === pack)) {
      if (v.pack !== pack) choosePack(a, pack);
      if (k) v.kind = k.id;
      /* A kind read from the words (the AI's, or a named game's) is never swapped for another behind the creator's back (settlePack). */
      v.kindSaid = Boolean(k);
      v.guessed.pack = true;
      if (packSure) v.sure.pack = true;
      else delete v.sure.pack;
      if (kindConf) v.conf.pack = kindConf; else if (packSure) v.conf.pack = 'game'; else delete v.conf.pack;
      if (alt.kind && kindConf === 'unsure') v.alt.pack = alt.kind; else delete v.alt.pack;
      if (typeof why.pack === 'string' && why.pack) { v.why = v.why || {}; v.why.pack = why.pack; }
      taken.push('pack');
    }
    all = new Map(allQuestions(arch.qdata, v.pack).map((q) => [q.key, q]));
  };
  for (const [key, value] of entries) {
    if (key !== 'players' && !packDone) applyPack();
    if (key === 'players') {
      /* A named game's sheet lists every way it is played (solo+couch+online-small); when the creator's words say friends or
       * co-op, the first of those that is not solo is the player count (2026-12-21: Overcooked 2 and Phasmophobia came out solo). */
      const list = Array.isArray(value) ? value : [value];
      /* A game for a big crowd that also has a solo mode (Fortnite, PUBG: solo+online-large) is a big online game, never a one-player one
       * (2026-12-21: the 629-game check lost their kind, as one player is never a battle royale). */
      const big = list.length > 1 && list[0] !== 'online-small' && list.find((x) => x === 'online-large' || x === 'massive');
      const first = big || (list.length > 1 && saysOthers(bothBoxes(a)) && !SAME_ROOM.test(bothBoxes(a)) && list.find((x) => x.startsWith('online'))) || (list.length > 1 && (TOGETHER.test(bothBoxes(a)) || saysOthers(bothBoxes(a))) && list.find((x) => x !== 'solo')) || list[0];
      if ((!a.band || a.bandGuess) && BAND_FOR_PLAYERS[first]) {
        a.band = BAND_FOR_PLAYERS[first];
        a.bandGuess = true;
        v.playersId = first;
        v.playersAll = list; // every way it is played, for play-modes.js
        if (sureSet.has('players')) { v.sure.players = true; if (typeof why.players === 'string') { v.why = v.why || {}; v.why.players = why.players; } } else delete v.sure.players;
        v.conf.players = conf.players || (sureSet.has('players') ? 'game' : 'likely');
        taken.push('players');
      }
      continue;
    }
    const q = all.get(key);
    if (!q || GUIDE_SKIP.has(key)) continue;
    if (v.answers[key] !== undefined && !v.guessed[key]) continue;
    /* An answer the creator's own words already backed (a quote) is not replaced by a named game's usual one; what an AI
     * remembers of the game is (the hand-written sheet is the better source). */
    if (keepSure && v.guessed[key] && v.sure[key] && /^You wrote/.test((v.why && v.why[key]) || '')) continue;
    const ids = new Set(q.answers.map((x) => x.id));
    let picked = (Array.isArray(value) ? value : [value]).filter((x) => ids.has(x));
    /* "Nothing" never sits beside something. */
    if (picked.length > 1 && picked.some((x) => /^(none|nothing)$/.test(x))) picked = picked.filter((x) => !/^(none|nothing)$/.test(x));
    if (!picked.length) continue;
    v.answers[key] = q.multi ? (q.max ? picked.slice(0, q.max) : picked) : picked[0];
    v.guessed[key] = true;
    if (sureSet.has(key)) v.sure[key] = true;
    else delete v.sure[key];
    if (typeof why[key] === 'string' && why[key].trim()) { v.why = v.why || {}; v.why[key] = why[key].trim().slice(0, 120); }
    else if (v.why) delete v.why[key];
    if (v.suggested) delete v.suggested[key];
    v.conf[key] = conf[key] || (sureSet.has(key) ? 'game' : 'likely');
    if (alt[key] !== undefined && v.conf[key] === 'unsure') v.alt[key] = alt[key]; else delete v.alt[key];
    taken.push(key);
  }
  if (!packDone) applyPack();
  return taken;
}

/**
 * Fill every core question the creator's words can speak to with its best-fit answer and a one-line reason (route/suggest.js),
 * as a guess the page shows ticked and marked "Suggested from your description". Never over an answer the creator gave, and
 * never over a guess the AI or a game named by hand made (those say "From your description" and win). Run again after the
 * words or the kind of game change: it replaces its own earlier suggestions. `route.v2.why[key]` holds each reason.
 */
export function applySuggestions(arch, a, text = bothBoxes(a)) {
  const v = v2Of(a);
  v.guessed = v.guessed && typeof v.guessed === 'object' ? v.guessed : {};
  v.why = v.why && typeof v.why === 'object' ? v.why : {};
  v.suggested = v.suggested && typeof v.suggested === 'object' ? v.suggested : {};
  /* "A co-op game for four friends" is two to four players, not the five to sixteen an online game usually is (2026-12-27). */
  v.conf = v.conf && typeof v.conf === 'object' ? v.conf : {};
  if ((!a.band || a.bandGuess) && a.band !== 'solo' && saysSmallGroup(text)) {
    v.conf.players = 'said';
    a.band = 'small';
    a.bandGuess = true;
    v.playersId = 'online-small';
    v.sure = v.sure && typeof v.sure === 'object' ? v.sure : {};
    v.sure.players = true;
    v.why.players = 'You wrote how many play';
  }
  const questions = allQuestions(arch.qdata, null).filter((q) => !GUIDE_SKIP.has(q.key));
  const suggestions = suggestAll(questions, text, { pack: v.guessed.pack ? v.pack : null, kind: v.auto && v.pack ? (kindOf(a) || {}).id || null : v.kind || null, sheet: Boolean(v.auto && v.pack && v.pack !== 'none'), answers: v.answers });
  const taken = [];
  for (const q of questions) {
    const key = q.key;
    const mine = Boolean(v.suggested[key]);
    if (v.answers[key] !== undefined && !(v.guessed[key] && mine)) continue; // the creator's, or another guess's
    const s = suggestions[key];
    if (!s) {
      if (mine) { delete v.answers[key]; delete v.guessed[key]; delete v.why[key]; delete v.suggested[key]; if (v.sure) delete v.sure[key]; delete v.conf[key]; }
      continue;
    }
    v.answers[key] = s.ids.length === 1 && !q.multi ? s.ids[0] : s.ids;
    v.guessed[key] = true;
    v.why[key] = s.why;
    v.suggested[key] = true;
    /* A plain keyword in the words is evidence; "games like this usually..." is not, so that one is asked. */
    v.sure = v.sure && typeof v.sure === 'object' ? v.sure : {};
    if (s.source === 'keyword') v.sure[key] = true;
    else delete v.sure[key];
    v.conf[key] = s.source === 'keyword' ? 'said' : 'kind';
    if (v.alt) delete v.alt[key];
    taken.push(key);
  }
  return taken;
}

/**
 * "Update from my description": forget what the earlier words set, so the new words start clean (2026-12-21, Edward: after a Doom
 * run, "slay the spire" kept Doom's kind and Fortnite setup, because the review screen had made them the creator's). An answer, the
 * kind, the setup or the player count goes when it was guessed or kept from the review screen's tiles; one the creator picked on a
 * question page of their own stays.
 */
export function forgetDescribed(a, v = v2Of(a)) {
  const skip = (v.review && v.review.skip) || {};
  const guessed = v.guessed || {};
  const sure = v.sure || {};
  for (const key of Object.keys(v.answers || {})) if (skip[key] || guessed[key]) delete v.answers[key];
  if (v.pack && (skip.pack || guessed.pack || sure.pack)) {
    v.pack = null;
    v.kind = null;
    for (const k of Object.keys(v.answers || {})) if (k.includes('.')) delete v.answers[k];
  }
  if (a.type && (skip.type || sure.type || !v.pack)) { a.type = null; a.verb = null; a.showAll = false; a.q = {}; }
  if (skip.players || a.bandGuess) { a.band = null; a.bandGuess = false; delete v.playersId; }
  delete v.playersAll;
  delete v.modesNote;
  if (v.modesGuess || !a.band) { delete v.modes; delete v.modesGuess; }
  v.guessed = {};
  v.sure = {};
  v.why = {};
  v.suggested = {};
  v.world = null;
  v.kindSaid = false;
  for (const f of ['conf', 'alt', 'facts', 'ruleGuess']) v[f] = {};
  v.asked = (v.asked || []).filter((k) => sourceOf(a, k) === 'you');
  Object.assign(v, { games: [], otherKinds: [], mixKinds: [], vague: false, read: false, readKind: null });
  if (v.ageGuess) a.age = null;
  if (v.typeGuess) { a.type = null; a.verb = null; a.q = {}; v.typeGuess = false; }
}

/** The reason an answer was suggested, or ''. */
export const whyOf = (a, key) => (a && a.v2 && a.v2.why && a.v2.why[key]) || '';

/** The creator answered this themselves: it is no longer a guess. */
export function unguess(a, key) {
  if (a.v2 && a.v2.guessed) delete a.v2.guessed[key];
  if (a.v2 && a.v2.why) delete a.v2.why[key];
  if (a.v2 && a.v2.suggested) delete a.v2.suggested[key];
  for (const f of ['sure', 'conf', 'alt']) if (a.v2 && a.v2[f]) delete a.v2[f][key];
}

/** Was this answer guessed from the description? */
export const isGuessed = (a, key) => Boolean(a && a.v2 && a.v2.guessed && a.v2.guessed[key]);

/* ------------------------------------------------------------------------------------------------ */
/* From a description to a filled-in game                                                           */
/* ------------------------------------------------------------------------------------------------ */

/** A game's name as it is shown. */
export const gameNameOf = (known) => (known ? known.name || String(known.id || '').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '');

/**
 * Fill in everything the words, the AI and a named game settle, in one order for the page and the benchmark alike:
 *   1. the AI's read of the description (server/describe-read.mjs), when it has arrived;
 *   2. a game named from the 61 laid out by hand, whose sheet wins over the AI's memory of it, but never over the creator's own words, and
 *      never when they mix two games;
 *   3. the kind of game's usual answers for whatever is left;
 *   4. what they do in their own game (the second box) wins over the games they named for how they play (the first);
 *   5. the closest Fortnite setup, its rules, and answers that disagree put right.
 * Called once without `read` (at once, and all there is when the AI cannot be reached) and again when it lands. Returns the named game.
 */
export function settleDescribed(arch, a, { text = bothBoxes(a), read = null } = {}) {
  const v = v2Of(a);
  v.auto = true;
  v.battles = true;
  v.conf = v.conf && typeof v.conf === 'object' ? v.conf : {};
  const ok = Boolean(read && read.ok !== false && !read.reason);
  /* From here on every game is spelled out ("mario cart" is Mario Kart); what they typed stays as it is in the design. */
  const boxes = { like: a.playsLike || '', text: a.playsLike || a.desc ? a.desc : text };
  const typed = gamesTyped(boxes);
  const right = fixNames(boxes);
  text = bothBoxes(right);
  const named = gameText({ playsLike: right.like, desc: right.text }, text);
  const byHand = knownGames(arch, named);
  const sheets = new Set(typed.map((g) => (knownGameByName(arch, g.name) || {}).id));
  const games = ok && (read.games || []).length ? read.games : [...new Set([...typed.map((g) => g.name), ...byHand.filter((id) => !sheets.has(id)).map((id) => gameNameOf(sheetGame(arch, id))).filter((n) => !typed.some((g) => sameGame(g.name, n)))])];
  /* One thing borrowed from a second game ("Doom, but with the wall-running from Titanfall") is still Doom. */
  /* The AI may call either of two bare names the main one; only the words can say that one of them is. */
  const base = ok ? (borrows(text) || tellingWords(text) >= SAYS_THE_MIX ? read.base || null : null) : byHand.length > 1 && borrows(text) ? gameNameOf(sheetGame(arch, knownGames(arch, named, { first: true })[0])) : null;
  const mix = !base && (games.length > 1 || byHand.length > 1);
  if (ok) {
    v.read = true;
    v.facts = { ...(read.facts || {}), ...(read.arrange ? { arrange: read.arrange } : {}) };
    v.readKind = read.kind || null;
    v.otherKinds = (read.otherKinds || []).filter((id) => KIND_BY_ID.has(id));
    /* The answer arrived after the creator picked another kind of game: only what their words or a named game say still counts. */
    if (sourceOf(a, 'pack') === 'you' && v.kind !== read.kind) read = { ...read, answers: Object.fromEntries(Object.entries(read.answers || {}).filter(([k]) => FIRM.has((read.conf || {})[k]))) };
    const firm = Object.keys(read.conf || {}).filter((k) => read.conf[k] === 'said' || read.conf[k] === 'game');
    applyGuesses(arch, a, { answers: read.answers || {}, pack: read.pack || null, kind: read.kind || null, why: { ...(read.why || {}), pack: (read.why || {}).kind || '' }, conf: read.conf || {}, alt: { ...(read.alt || {}), kind: read.kindAlt || null }, kindConf: read.kindConf || 'likely', sure: firm, packSure: read.kindConf === 'game' });
  }
  v.games = games.slice(0, 3);
  let known = mix ? null : base ? knownGameByName(arch, base) || (ok ? null : knownGame(arch, named)) : knownGame(arch, named) || (games.length ? knownGameByName(arch, games[0]) : null);
  /* What the creator's own words change is theirs: the game's own answer is not put back over it. */
  if (known && ok) known = lessChanged(known, read, right.text);
  if (known) {
    const why = `Known from ${gameNameOf(known)}`;
    applyGuesses(arch, a, { ...known, why: { ...Object.fromEntries(Object.keys(known.answers).map((k) => [k, why])), pack: why }, sure: Object.keys(known.answers), keepSure: true, packSure: Boolean(known.pack) });
  }
  /* A game with no sheet of its own, and no AI to ask about it: at least the kind it is. */
  if (!known && typed.length && !(ok && read.kind)) applyGuesses(arch, a, { kind: typed[0].kind, pack: KIND_BY_ID.get(typed[0].kind).pack, why: { pack: `${typed[0].name} is one` }, packSure: !mix });
  /* Short is not vague: what they typed says whether the kind of game is settled, not how sure the AI says it is. */
  const spelt = ok ? fixSpelling(text, read.spelling) : text;
  const scores = kindScores(spelt);
  const outright = games.length ? null : kindInWords(scores);
  /* "Obstacle course" names a kind; a pick none of their words speak for gives way to it, however much else they wrote. */
  const unspoken = outright && ok && read.kind && read.kind !== outright.id && (scores.find((x) => x.arch.id === read.kind) || { score: 0 }).score <= (scores[0].score >= NAMED_TWICE ? scores[0].score - 2 : 0);
  /* A place to meet others is not a game for one: "a social game" says little when the reading has one player and a kind made for one. */
  const crowd = outright && ok && outright.pack === 'shared-world' && a.band === 'solo' && !saysOthers(text) && KIND_BY_ID.has(read.kind) && /(?:^|; *)players=[a-z+-]*solo/.test(KIND_BY_ID.get(read.kind).sheet || '');
  /* A few words that name a kind ("a fishing game") mean that kind, whatever else the AI thought of. */
  if (outright && !crowd && (tellingWords(text) < SAYS_THE_MIX || unspoken) && sourceOf(a, 'pack') !== 'you' && (kindOf(a) || {}).id !== outright.id && (v.pack !== outright.pack || unspoken || scores[0].score >= NAMED_TWICE)) applyGuesses(arch, a, { kind: outright.id, pack: outright.pack, why: { pack: 'From your words' } });
  v.vague = !kindIsClear(text, { games: games.length, scores, kind: ok ? read.kind || null : null, unsure: v.conf.pack === 'unsure' });
  if (!v.vague && v.conf.pack === 'unsure') v.conf.pack = 'likely';
  /* No AI to say how many play, but the kind is settled: as many as usually play that kind. */
  const usual = !v.vague && !a.band && kindOf(a) && /(?:^|; *)players=([a-z+-]+)/.exec(kindOf(a).sheet || '');
  if (usual) { applyGuesses(arch, a, { answers: { players: usual[1].split('+') }, conf: { players: 'kind' } }); }
  if (a.playsLike && a.desc) ownWordsWin(arch, a);
  /* Until the AI has read where it is set (and when it cannot), the game they named says. */
  if (known && !v.world) v.world = gameWorld(known.id, text);
  /* Doom is gore: the AI's "serious" is a notch short. A gentler word ("Doom for kids") stands. */
  if (known && GORY.has(known.id) && [undefined, 'realistic'].includes((v.facts || {}).violence)) v.facts = { ...(v.facts || {}), violence: 'graphic' };
  if (known && GORY.has(known.id) && !(v.facts || {}).age && !/\b(kids?|child(ren)?|family|all ages)\b/i.test(text || '')) v.facts = { ...(v.facts || {}), age: 'pegi18' };
  /* Two games of different kinds, and hardly a word on how they go together: a farm with shooting in it, or a shooter with a farm? */
  v.mixKinds = mix ? [...new Set([...byHand.map((id) => sheetGame(arch, id)), ...games.map((name) => knownGameByName(arch, name))].map((g) => g && g.kind).filter(Boolean))] : [];
  if (mix && v.mixKinds.length > 1 && tellingWords(text) < SAYS_THE_MIX && (v.guessed || {}).pack && new Set(v.mixKinds.map((id) => KIND_BY_ID.get(id).pack)).size > 1) v.conf.pack = 'unsure';
  const alone = saysAlone(text) && !saysOthers(text);
  /* More than one, by their own words, is never one: a few friends unless they say how many. How many exactly stays our guess. */
  if (a.bandGuess && a.band === 'solo' && !alone && TOGETHER.test(text)) { a.band = saysOthers(text) || /\bco-?op\b/i.test(text) ? 'small' : 'lobby'; v.playersId = 'online-small'; v.conf.players = 'likely'; v.why = { ...(v.why || {}), players: 'You wrote that others play too' }; }
  /* And a hangout nobody said was for one has others in it. */
  if (a.bandGuess && a.band === 'solo' && !alone && MEETING.has((kindOf(a) || {}).id)) { a.band = 'big'; v.playersId = 'online-large'; v.conf.players = 'fits'; v.why = { ...(v.why || {}), players: 'It is a place to meet other players' }; }
  if (a.bandGuess && v.conf && v.conf.players !== 'unsure') { if (alone && a.band === 'solo') v.conf.players = 'said'; else if (v.conf.players === 'said') v.conf.players = 'likely'; }
  countIsSaid(a, playerNumber(a.desc) || playerNumber(text));
  moreThanOne(a, text);
  fillFromKind(arch, a, text);
  /* A handful of friends on the same side is two to four players, not the five to sixteen of a lobby. */
  if (a.bandGuess && v.playersId === 'online-small' && list(v.answers.sides)[0] === 'coop' && !/\b([5-9]|1[0-6]|five|six|eight|ten|twelve)\b/i.test(String(text || ''))) a.band = 'small';
  sizeAndTimeSaid(arch, a, right.text || text);
  settleModes(a);
  autoSetup(a, (known && known.setup) || (ok && read.setup) || null, Boolean(known && known.setup));
  E.normalize(a);
  settleRoute(arch, a);
  markSaid(arch, a, withoutNames(spelt, [...v.games, ...typed.map((g) => g.name)]));
  return { known, games: v.games, mix, base };
}

/** Kinds that are nothing without other people. */
const MEETING = new Set(['shared-world', 'roleplay-town']);
/** More than this many "changed" answers in a game still of the same kind is the AI listing the form, not the creator's changes. */
const MOST_CHANGED = 10;
const FEW_WORDS = 4;
/** A named game's sheet without what the creator's words change (describe-read.mjs `changed`); null when it is another kind of game now. */
function lessChanged(known, read, own = '') {
  const changed = new Set(read.changed || []);
  /* "Mario Kart" and "race other players" is still a kart racer, not a racing sim: a few words do not make it another game of its group. */
  if (changed.has('kind') && read.kind !== known.kind && KIND_BY_ID.has(read.kind) && known.kind && KIND_BY_ID.get(read.kind).pack === KIND_BY_ID.get(known.kind).pack && tellingWords(own) < FEW_WORDS && FOR_MORE[known.kind] !== read.kind && FOR_ONE[known.kind] !== read.kind) changed.delete('kind');
  if (changed.has('kind') && read.kind && known.kind && read.kind !== known.kind && KIND_BY_ID.get(read.kind).pack !== KIND_BY_ID.get(known.kind).pack) return null;
  const said = (k) => (read.conf || {})[k] === 'said';
  const theirs = (k) => (changed.has(k) && changed.size <= MOST_CHANGED) || said(k);
  const answers = Object.fromEntries(Object.entries(known.answers).filter(([k]) => !theirs(k)));
  return { ...known, answers, ...(changed.has('kind') && changed.size <= MOST_CHANGED ? { pack: null, kind: null, setup: null } : {}) };
}

/**
 * "You said" only where they did (route/said-about.js), and everywhere they did: the kind of game too. The answers stay as they are; only
 * where each is said to come from is put right, last of all.
 */
function markSaid(arch, a, words) {
  const v = v2Of(a);
  v.conf = v.conf && typeof v.conf === 'object' ? v.conf : {};
  v.sure = v.sure && typeof v.sure === 'object' ? v.sure : {};
  for (const q of allQuestions(arch.qdata, v.pack)) {
    const key = q.key;
    if (key === 'players' || v.answers[key] === undefined || !(v.guessed || {})[key] || v.conf[key] === 'unsure') continue;
    const does = saysAnswer(key, v.answers[key], words, Object.fromEntries(q.answers.map((x) => [x.id, x.label])));
    /* A label of its own is enough for the AI's quote, not for the whole text. */
    if (does && !key.includes('.')) { v.conf[key] = 'said'; v.sure[key] = true; }
    else if (!does && v.conf[key] === 'said') { v.conf[key] = 'likely'; delete v.sure[key]; if (/^You wrote|^you (?:described|mentioned|said)/.test((v.why || {})[key] || '')) delete v.why[key]; }
  }
  if (!v.pack || !(v.guessed || {}).pack || v.conf.pack === 'unsure') return;
  const now = (kindOf(a) || {}).id;
  const scores = kindScores(words);
  const mine = scores.find((x) => x.arch.id === now);
  if (mine && mine.score >= 4 && mine.score >= scores[0].score) v.conf.pack = 'said';
}

/** "Hundreds of monsters" and "survive twenty minutes": how many move at once, how it is won, how long a sitting is and how long a run is follow from it, whatever a named game or the AI put there. */
function sizeAndTimeSaid(arch, a, words) {
  const v = v2Of(a), { minutes: said, crowd } = saidFacts(words);
  for (const f of ['conf', 'sure', 'why', 'guessed']) v[f] = v[f] && typeof v[f] === 'object' ? v[f] : {};
  const free = (key) => v.answers[key] === undefined || Boolean(v.guessed[key]);
  const put = (key, value, conf, why) => { v.answers[key] = value; v.guessed[key] = true; v.conf[key] = conf; v.why[key] = why; if (conf === 'said') v.sure[key] = true; if (v.alt) delete v.alt[key]; };
  if (crowd && crowd.n && free('crowd')) put('crowd', crowd.n, 'said', `You wrote "${crowd.words}"`);
  if (!said || ['level', 'round'].includes(said.of)) return;
  const why = said.to >= 60 ? `You wrote ${said.to / 60} ${said.to === 60 ? 'hour' : 'hours'}` : `You wrote ${said.to} minutes`;
  if (said.outlast && free('win') && !list(v.answers.win).some((x) => ['waves', 'last', 'last-team'].includes(x))) put('win', ['waves', ...list(v.answers.win).filter((x) => x === 'lives-out')], 'said', `You wrote "${said.outlast}"`);
  if (free('session')) { const id = said.to < 10 ? 'minutes' : said.to <= 30 ? 'match' : 'run'; if (list(v.answers.session)[0] !== id) put('session', id, 'likely', why); }
  if (said.of !== 'session') for (const q of allQuestions(arch.qdata, v.pack)) {
    if (!/\.(?:length|runLength)$/.test(q.key) || !free(q.key)) continue;
    const near = q.answers.map((x) => [x.id, Math.abs((Number((/\d+/.exec(x.label) || [])[0]) || 999) - said.to)]).sort((x, y) => x[1] - y[1])[0];
    if (near && list(v.answers[q.key])[0] !== near[0]) put(q.key, near[0], 'likely', why);
  }
}

/* ------------------------------- alone, on one screen or online (play-modes.js) ------------------------------- */

const waysIn = (sheet) => { const m = /(?:^|; *)players=([a-z+-]+)/.exec(sheet || ''); return m ? m[1].split('+') : []; };
const sidesIn = (sheet) => (/(?:^|; *)sides=([a-z-]+)/.exec(sheet || '') || [])[1] || '';
const sidesNow = (a) => list(((a.v2 || {}).answers || {}).sides)[0] || null;

/** "Solo or couch co-op" and "for the family on the sofa" are not a game for one, whatever a named game's sheet starts with. */
function moreThanOne(a, text) {
  const v = v2Of(a), said = modesSaid(text);
  if (!(said.couch || said.online === true || (said.solo && said.coop)) || (a.band && (a.band !== 'solo' || !a.bandGuess)) || (!a.band && !said.couch)) return;
  Object.assign(a, { band: 'small', bandGuess: true });
  v.playersId = said.couch ? 'couch' : 'online-small';
  v.conf = { ...(v.conf || {}), players: 'likely' };
  v.why = { ...(v.why || {}), players: said.quote ? `You wrote "${said.quote}"` : 'You wrote that others can play too' };
  const to = FOR_MORE[(kindOf(a) || {}).id];
  if (to && (v.guessed || {}).pack) { chooseKind(a, to); v.guessed.pack = true; v.kindSaid = true; v.conf.pack = 'fits'; }
}

/** Forge's guess for this route as it stands. Changes nothing. */
function guessFor(a) {
  const v = a.v2 || {}, sheet = (kindOf(a) || {}).sheet || '', theirs = v.playersAll || [];
  const game = (v.games || []).length > 0 && theirs.length > 0;
  return guessModes({ words: bothBoxes(a), band: a.band, sides: sidesNow(a) || sidesIn(sheet), sidesFirm: sourceOf(a, 'sides') === 'you', named: game ? theirs : [], kind: theirs.length ? theirs : waysIn(sheet) });
}

/** Who plays with whom, and where: { modes, guess }. A game saved before this was a setting gets a worked-out answer, marked as a guess. */
export function playModes(a) {
  if (!a || !a.band) return { modes: [], guess: true };
  const v = a.v2 || {}, stored = cleanModes(v.modes);
  if (stored.length && onlySolo(stored) === (a.band === 'solo')) return { modes: stored, guess: !isFirm(a, 'modes') };
  return { modes: guessFor(a).modes, guess: true };
}

/** The sides answer in step with the modes: this kind of game's own way of it, where it has one. */
function sidesFrom(a, modes) {
  const v = v2Of(a), now = sidesNow(a);
  if (!now || sidesFit(now, modes)) return '';
  const theirs = sourceOf(a, 'sides') === 'you', usual = sidesIn((kindOf(a) || {}).sheet), to = hasVersus(modes) ? (usual && usual !== 'coop' && usual !== 'social' ? usual : 'ffa') : 'coop';
  v.answers.sides = to;
  v.guessed = { ...(v.guessed || {}), sides: true };
  v.conf = { ...(v.conf || {}), sides: 'fits' };
  v.why = { ...(v.why || {}), sides: 'It follows from who plays' };
  return theirs ? (to === 'coop' ? 'Players are on the same side now.' : 'Players are against each other now.') : '';
}

/**
 * The modes, how many play and the sides, kept in step. A guess is made again; an answer the creator gave stays, and only bends when they change one of the
 * other two so that both cannot be true. `changed` is the answer that was changed, if any.
 */
function settleModes(a, { changed = '' } = {}) {
  const v = v2Of(a), stored = cleanModes(v.modes);
  if (!a.band) return;
  v.conf = v.conf && typeof v.conf === 'object' ? v.conf : {};
  v.why = v.why && typeof v.why === 'object' ? v.why : {};
  if (stored.length && !v.modesGuess) {
    let modes = stored;
    /* How many was changed under it (a setup, a kind made for one): one player is solo, more than one is not only solo. */
    if (a.band === 'solo') modes = ['solo'];
    else if (onlySolo(modes)) modes = guessFor(a).modes;
    if (changed === 'sides' && !sidesFit(sidesNow(a), modes)) modes = turnModes(modes, !hasVersus(modes));
    else sidesFrom(a, modes);
    v.modes = modes;
    return;
  }
  const g = guessFor(a);
  /* "On the sofa" is a few people, whatever a lobby of that kind usually holds; a number they gave stands. */
  if (g.conf === 'said' && hasCouch(g.modes) && !hasOnline(g.modes) && a.bandGuess && v.conf.players !== 'said' && ['lobby', 'big'].includes(a.band)) a.band = 'small';
  v.modes = g.modes;
  v.modesGuess = true;
  v.conf.modes = g.conf;
  if (g.why) v.why.modes = g.why; else delete v.why.modes;
  if (sourceOf(a, 'sides') !== 'you') sidesFrom(a, g.modes);
}

/**
 * The creator ticked these. How many play and the sides follow, and `route.v2.modesNote` says in a line what had to change with it.
 * Nothing ticked is no answer, so the last one stays on.
 */
export function chooseModes(a, wanted) {
  const v = v2Of(a), modes = cleanModes(wanted), was = a.band, notes = [];
  if (!modes.length) return a;
  v.modes = modes;
  v.modesGuess = false;
  for (const f of ['conf', 'why']) if (v[f]) delete v[f].modes;
  const setBand = (band) => { a.band = band; a.showAll = false; a.phases = null; v.playersId = BAND_PLAYERS[band]; };
  if (onlySolo(modes)) { if (was !== 'solo') { setBand('solo'); if (was) notes.push('Solo is one player, so how many play is one.'); } } else {
    if (!was || was === 'solo') { setBand('small'); a.bandGuess = true; v.conf = { ...(v.conf || {}), players: 'likely' }; if (was) notes.push('More than one can play now, so we put it at two to four.'); }
    else if (!hasOnline(modes) && was === 'big') { setBand('small'); notes.push('17 or more do not fit on one screen, so we put it at two to four.'); }
    else if (!hasOnline(modes) && was === 'lobby' && a.bandGuess) { setBand('small'); notes.push('One screen is best for a few, so we put it at two to four.'); }
    const sides = sidesFrom(a, modes);
    if (sides) notes.push(sides);
  }
  v.modesNote = notes.join(' ');
  return a;
}

/** The words give the number of players: that settles it, whatever anybody guessed. */
function countIsSaid(a, n) {
  const v = v2Of(a);
  for (const f of ['conf', 'sure', 'why']) v[f] = v[f] && typeof v[f] === 'object' ? v[f] : {};
  if (!n || (a.band && !a.bandGuess)) return;
  const band = n === 1 ? 'solo' : n <= 4 ? 'small' : n <= 16 ? 'lobby' : 'big';
  if (a.band !== band) { a.band = band; v.playersId = BAND_PLAYERS[band]; }
  a.bandGuess = true;
  v.conf.players = 'said';
  v.sure.players = true;
  v.why.players = 'You wrote how many play';
}

/**
 * The second box over the first, by plain words alone ("with three friends", "turn-based", "from above"): what a named game's sheet put
 * there gives way. With the AI off this is all there is; with it on, the AI's own reading of the second box is already in and stays.
 */
function ownWordsWin(arch, a) {
  const v = v2Of(a);
  for (const f of ['conf', 'sure', 'why', 'guessed']) v[f] = v[f] && typeof v[f] === 'object' ? v[f] : {};
  const said = keywordAnswers(allQuestions(arch.qdata, v.pack).filter((q) => !q.key.includes('.')), a.desc);
  const small = saysSmallGroup(a.desc) || /\bco-?op\b|\bwith (my |some |a )?(friends?|mates?)\b/i.test(a.desc);
  const who = said.players ? said.players.ids[0] : small || (said.sides && saysPlayers(a.desc) && said.sides.ids[0] !== 'coop') ? 'online-small' : null;
  if (who && a.bandGuess && (v.conf || {}).players !== 'said' && (v.playersId === 'solo') !== (who === 'solo')) {
    a.band = who === 'solo' ? 'solo' : small ? 'small' : 'lobby';
    v.playersId = who;
    v.conf.players = 'said';
    v.why.players = 'You wrote who plays';
    const to = (who === 'solo' ? FOR_ONE : FOR_MORE)[(kindOf(a) || {}).id];
    if (to && (v.guessed || {}).pack) { chooseKind(a, to); v.guessed.pack = true; v.kindSaid = true; v.conf.pack = 'fits'; }
  }
  for (const [key, s] of Object.entries(said)) {
    if (key === 'players' || (v.answers[key] !== undefined && !(v.guessed || {})[key])) continue;
    if ((v.conf || {})[key] === 'said' || list(v.answers[key]).some((x) => s.ids.includes(x))) continue;
    v.answers[key] = arch.qdata.questions.find((q) => q.id === key).multi ? s.ids : s.ids[0];
    v.guessed[key] = true;
    v.sure[key] = true;
    v.conf[key] = 'said';
    v.why[key] = s.why;
  }
}

/** The words name a kind this plainly when they win over the AI's pick of the same group: "a fishing game" is not a farm. */
const NAMED_TWICE = 8;
/** With this many telling words a description of two games says how they mix ("the fights are played with cards"). */
const SAYS_THE_MIX = 6;

/** How the game makes money (the `business` question), for the business case page and its chapter: { id, label, guess, answers }, or null. */
export function moneyModel(arch, route) {
  if (!arch || !route || !route.v2) return null;
  const q = v2Question(arch, route, 'business');
  const got = q && v2Resolve(arch, route).asked.find((x) => x.key === 'business');
  const o = got && q.answers.find((x) => x.id === got.chosen[0]);
  return o ? { id: o.id, label: o.label, guess: sourceOf(route, 'business') !== 'you', answers: q.answers } : null;
}

/** The kind of game's usual answers for whatever nothing else has settled, and a pack when no kind was read. */
export function fillFromKind(arch, a, text = bothBoxes(a)) {
  applySuggestions(arch, a, text);
  const before = a.v2.pack;
  settlePack(arch, a);
  if (a.v2.pack !== before) applySuggestions(arch, a, text);
}

/**
 * The creator changed something others hang on (the kind of game, how many play): guesses made for the old choice go, the new one's
 * usual answers come in, and the setup and the rules follow. What they picked, wrote, or named a game for stays.
 */
/* Kinds whose very name says how many play, and the kind they become when the creator says otherwise: a single-player shooter for
 * five is a co-op one. */
const FOR_ONE = { 'coop-shooter': 'solo-shooter', 'coop-horror': 'horror-stealth' };
const FOR_MORE = { 'solo-shooter': 'coop-shooter' };
const ONLY_SOLO = new Set(['solo-shooter']);

export function refill(arch, a, key) {
  const v = v2Of(a);
  if (['players', 'pack', 'sides'].includes(key)) settleModes(a, { changed: key });
  if (!v.auto) return;
  if (key === 'players' && a.band) {
    const to = (a.band === 'solo' ? FOR_ONE : FOR_MORE)[(kindOf(a) || {}).id];
    if (to) {
      chooseKind(a, to);
      v.guessed = { ...(v.guessed || {}), pack: true };
      v.conf = { ...(v.conf || {}), pack: 'fits' };
      v.why = { ...(v.why || {}), pack: 'It follows from how many play' };
      v.kindSaid = true; // the keywords do not swap it back
      refill(arch, a, 'pack');
      return;
    }
  }
  if (key === 'pack' && ONLY_SOLO.has((kindOf(a) || {}).id) && !isFirm(a, 'players')) {
    a.band = 'solo';
    a.bandGuess = true;
    v.playersId = 'solo';
    v.conf = { ...(v.conf || {}), players: 'kind' };
  }
  if (key === 'pack' && v.kind !== v.readKind) {
    for (const k of Object.keys(v.guessed || {})) {
      if (k === 'pack' || ['said', 'game'].includes(sourceOf(a, k))) continue;
      for (const f of ['answers', 'guessed', 'conf', 'why', 'alt', 'suggested', 'sure']) if (v[f]) delete v[f][k];
    }
    if (v.facts) delete v.facts.arrange;
  }
  if (key === 'pack' || key === 'players') {
    fillFromKind(arch, a);
    settleModes(a, { changed: key });
    autoSetup(a);
  }
  E.normalize(a);
  settleRoute(arch, a);
}

export { EXTRA_FACTS };
