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
import { suggestAll, kindInPack, kindScores } from './suggest.js';
import { KINDS, KIND_BY_ID, defaultKindOf, kindOfGame } from './kinds.js';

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

/** The answers as architecture/questions.js reads them: the creator's own, the players from the band, and the pack. */
export function v2Answers(a) {
  const v = a && a.v2 ? a.v2 : { answers: {}, pack: null };
  const out = { ...v.answers };
  const band = a && a.band ? BAND_PLAYERS[a.band] : null;
  if (band) out.players = band;
  if (v.pack && v.pack !== 'none') out.pack = v.pack;
  else delete out.pack;
  return out;
}

/** The design the answers make (defaults filled in for anything not asked). Throws nothing: a stale answer is dropped. */
export function v2Resolve(arch, a) {
  const answers = v2Answers(a);
  /* One page draw asks for the same answers many times (the steps, each step's state, the settled fields): the last few
   * results are kept, keyed by the answers. Nothing changes a result once made. */
  const key = JSON.stringify(answers);
  const cache = CACHE.get(arch) || new Map();
  CACHE.set(arch, cache);
  if (cache.has(key)) return cache.get(key);
  const r = resolveFresh(arch, answers);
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

/**
 * Questions that get a page of their own when they are asked (the game's ending and its money), and are asked whenever the words
 * do not settle them. (2026-12-21, Edward: when the creator names a known game, that game settles them: "we have pretty much the
 * answer to everything".) The age rating is always asked.
 */
export const MUST_ASK = new Set(['win', 'failure', 'business']);

/** The most questions on one page of the unsure ones. */
export const BATCH_SIZE = 6;

export const batchStep = (firstKey) => `b.${firstKey}`;
export const isBatch = (step) => typeof step === 'string' && step.startsWith('b.');

/**
 * The questions the review screen shows as ticked tiles: those the creator's own words back (the AI quoted them, a game was
 * named, or a plain keyword said so), within the depth, never a must-ask and never a kind-of-game question.
 */
export function reviewTiles(arch, a, opts = {}) {
  const v = a && a.v2;
  if (!v || !v.sure || !v.answers) return [];
  return askedQuestions(arch, a, opts).filter((q) => q.stage !== 'feel' && !String(q.key).includes('.') && v.sure[q.key] && v.answers[q.key] !== undefined);
}

/**
 * Tiles for the route's own choices (not design questions), when the words settled them: how many play, the kind of game, and the
 * closest Fortnite setup. Each { key, label, answer, why, iconKind, id }.
 */
export function reviewExtras(arch, a) {
  const v = a && a.v2;
  if (!v || !v.sure) return [];
  const out = [];
  if (v.sure.players && v.playersId && a.band) {
    const pq = (arch.qdata.questions || []).find((q) => q.id === 'players');
    const ans = pq && pq.answers.find((x) => x.id === v.playersId);
    if (ans) out.push({ key: 'players', label: 'How many play', answer: a.band === 'small' && v.playersId === 'online-small' ? 'Two to four' : ans.label, why: (v.why || {}).players || '', iconKind: 'v2', id: ans.id });
  }
  if (v.sure.pack && v.pack && v.pack !== 'none') {
    const k = kindOf(a);
    if (k) out.push({ key: 'pack', label: 'Kind of game', answer: k.name, why: (v.why || {}).pack || '', iconKind: 'pack', id: k.id });
  }
  if (v.sure.type && a.type) {
    const t = setupOf(a.type);
    if (t) out.push({ key: 'type', label: 'Closest Fortnite setup', answer: t.t.label, why: (v.why || {}).type || '', iconKind: 'gametype', id: (t.t.maps || [])[0] || a.type });
  }
  return out;
}

/**
 * When the kind of game is backed by a named game and no setup is picked yet, pick the pack's first setup that fits the player
 * count, so the setup does not need a page of its own (the creator can untick it on the review screen).
 */
export function autoSetup(a, prefer = null) {
  const v = a && a.v2;
  if (!v || !v.sure || !v.sure.pack || !v.pack || v.pack === 'none' || a.type) return;
  const list = setupChoices(a).list;
  const first = (prefer && list.find((x) => x.t.id === prefer)) || list.find((x) => (PACK_SETUPS[v.pack] || []).includes(x.t.id)) || null;
  if (!first) return;
  chooseSetup(a, first.t.id);
  v.sure.type = true;
  v.why = v.why || {};
  v.why.type = (v.why.pack || 'Closest to your kind of game');
}

/**
 * The kind of game, kept in line with the answers: a guess nothing backs is the pack the answers rank first. A kind the words were
 * read as (the AI picked it) stays, sure or not (2026-12-21, Edward: "Don't make it change the kind, because that confuses
 * people"; a 100-game check found battle royales and Spider-Man swapped to Single-player shooter here); one that is not sure is
 * asked on its own page with that kind ready.
 */
export function settlePack(arch, a) {
  const v = a && a.v2;
  if (!v || !v.guessed || !v.guessed.pack || (v.sure && v.sure.pack) || v.kindSaid) return;
  const top = packChoices(arch, a).top[0];
  if (top && top.id !== v.pack) choosePack(a, top.id);
}

/** Does this game get the review screen: it has a description and something in it backs an answer. */
export const hasReview = (arch, a, opts = {}) => Boolean(a && a.desc && (a.v2 && a.v2.review || reviewTiles(arch, a, opts).length || reviewExtras(arch, a).length));

/**
 * The steps and, after the review, the pages that hold several questions: { steps, batches: Map(step -> keys) }. Before the
 * review is done every question is its own step (as before). After it, the questions the creator confirmed there are gone, the
 * must-asks stay single, and the rest go up to BATCH_SIZE to a page.
 */
export function guidePlan(arch, a, { depth = null, light = false } = {}) {
  const qs = askedQuestions(arch, a, { depth, light });
  const rv = a.v2 && a.v2.review;
  const done = Boolean(rv && rv.done);
  const skip = done && rv.skip ? rv.skip : {};
  const batches = new Map();
  const group = (list) => {
    const out = [];
    let chunk = [];
    const flush = () => {
      if (chunk.length === 1) out.push(stepFor(chunk[0].key));
      else if (chunk.length) {
        const id = batchStep(chunk[0].key);
        batches.set(id, chunk.map((q) => q.key));
        out.push(id);
      }
      chunk = [];
    };
    for (const q of list) {
      if (skip[q.key]) continue;
      if (!done || MUST_ASK.has(q.key)) { flush(); out.push(stepFor(q.key)); continue; }
      chunk.push(q);
      if (chunk.length >= BATCH_SIZE) flush();
    }
    flush();
    return out;
  };
  const steps = ['describe'];
  if (rv && rv.pending) steps.push('matching');
  if (hasReview(arch, a, { depth, light })) steps.push('review');
  if (!skip.players) steps.push('players');
  if (!light) steps.push('age');
  steps.push(...group(qs.filter((q) => q.stage === 'core' || q.stage === 'shape')));
  if (!skip.pack) steps.push('pack');
  if (!a.v2 || !a.v2.pack) return { steps, batches };
  if (!skip.type) steps.push('type');
  if (!E.typeObj(a)) return { steps, batches };
  steps.push(...group(qs.filter((q) => q.stage === 'pack' || q.stage === 'systems')));
  const own = E.stepsFor(a);
  if (own.includes('who') && whoStillAsks(a)) steps.push('who');
  if (own.includes('phases')) steps.push('phases');
  if (own.includes('rules')) steps.push('rules');
  steps.push(...group(qs.filter((q) => q.stage === 'feel')));
  return { steps, batches };
}

/**
 * The route's steps in order. Before the pack: the description, the review of what the words back, the player count, the age
 * rating, then the basics and the shape. Then the pack and the closest Fortnite setup; once there is a setup, the pack's and
 * the systems' questions, the route's own pages that still have something to ask (teams, a big match's flow, the setup's
 * rules), and the feel questions.
 */
export function guideSteps(arch, a, opts = {}) {
  return guidePlan(arch, a, opts).steps;
}

/** "How do players play together?" is still a page when the sides answer did not settle it, or teams need a size. */
function whoStillAsks(a) {
  const side = sideMode(a);
  if (side === 'solo') return false; // one player plays with nobody, whatever size the nearest setup is made for
  return !side || a.mode !== side || a.mode === 'teams' || E.effBand(a) === 'any';
}

/** Is one step answered? */
export function stepDone(arch, a, step, opts = {}) {
  if (step === 'matching') return false;
  if (step === 'review') return Boolean(a.v2 && a.v2.review && a.v2.review.done);
  if (isBatch(step)) {
    /* The page's questions depend on the project's depth, so it must be asked with the same one. */
    const keys = (guidePlan(arch, a, opts).batches.get(step)) || [];
    return keys.length > 0 && keys.every((k) => stepDone(arch, a, stepFor(k)));
  }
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
  if (isBatch(step)) return 'A few more';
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
  const said = new Map(a && a.desc ? kindScores(a.desc).map((x) => [x.arch.id, x.score]) : []);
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
  const said = a.desc ? kindInPack(a.desc, v.pack) : null;
  return (said && KIND_BY_ID.get(said.id)) || defaultKindOf(v.pack);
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
  if (m.has('perception') || act.includes('sneak')) t.stealth = true;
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
  const r = v2Resolve(arch, a);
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
    prefill('loop_win', LOOP_WIN_FOR[list(ans.win)[0]] || []);
    prefill('respawns', RESPAWNS_FOR[list(ans.failure)[0]] || []);
    if (list(ans.failure)[0] === 'knocked') prefill('reboot', ['yes']);
  }
  E.normalize(a);
  return a;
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
    guessed: r.asked.filter((x) => x.defaulted && !GUIDE_SKIP.has(x.key)).map((x) => x.key)
  };
}

/** Sections for the design document ({ id, title, step, lines }), from the v2 answers. Empty with none. */
export function v2Sections(arch, route) {
  if (!arch || !route || !route.v2) return [];
  const r = v2Resolve(arch, route);
  const out = [];
  const pack = r.pack ? arch.qdata.packs.find((p) => p.id === r.pack) : null;
  const all = new Map(allQuestions(arch.qdata, r.pack).map((q) => [q.key, q]));
  const lines = (stages) =>
    r.asked
      .filter((x) => stages.includes(x.stage) && !GUIDE_SKIP.has(x.key))
      .map((x) => {
        const q = all.get(x.key);
        const labels = x.chosen.map((id) => (q.answers.find((o) => o.id === id) || {}).label).filter(Boolean);
        return `${q.prompt} ${labels.join('; ')}${x.defaulted ? ' (best guess)' : ''}.`.replace(/\.\.$/, '.');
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
  'doom-eternal': ['doom clone', 'doom but', 'doom with', 'doom except', 'doom meets', 'doom in space', 'doom like', 'doomlike', 'doom style', 'like doom', 'doom 2016', 'doom 1993', 'classic doom', 'doom eternal']
};
const NEEDS_NUMBER = new Set(['portal-2', 'doom-eternal', 'fortnite-br']);
const words = (text) => ` ${String(text || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim()} `;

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
  const sheets = arch && arch.sheets;
  if (!sheets) return null;
  const hay = words(text);
  let best = null;
  for (const id of Object.keys(sheets)) {
    if (id.startsWith('_') || id.endsWith('-claude')) continue;
    for (const name of namesOf(id)) {
      const at = hay.indexOf(` ${name} `);
      if (at < 0) continue;
      if (!best || name.length > best.len || (name.length === best.len && at < best.at)) best = { id, len: name.length, at };
      break;
    }
  }
  return best ? sheetGame(arch, best.id) : null;
}

/** The closest Fortnite setup for a named game where the kind of game's first setup is wrong for it (Doom is a solo shooter against
 * computer enemies, not a quest RPG). */
const GAME_SETUPS = { 'doom-eternal': 'f_pve' };
/** How a game is called on a tile when its sheet id says more than the creator did ("doom" is Doom, not Doom Eternal). */
const GAME_NAMES = { 'doom-eternal': 'Doom', 'fortnite-br': 'Fortnite', 'portal-2': 'Portal 2', 'zelda-botw': 'Zelda: Breath of the Wild' };

/** Names the AI may give a game that the description-reading alone would not match (they are everyday words in a sentence). */
const EXACT_NAMES = { 'doom-eternal': ['doom', 'doom 2016', 'doom 1993', 'doom ii'], 'portal-2': ['portal', 'portal 1'], 'fortnite-br': ['fortnite'], 'minecraft': ['minecraft java'], 'hades': ['hades 2'], 'tetris': ['tetris effect'] };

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

const TOGETHER = /\bco-?op\b|\bfriends\b|\btogether\b|\bup to \w+ players\b|\bmultiplayer\b|\bonline\b/i;

export function applyGuesses(arch, a, { answers = {}, pack = null, kind = null, why = {}, sure = [], keepSure = false, packSure = false } = {}) {
  const v = v2Of(a);
  v.sure = v.sure && typeof v.sure === 'object' ? v.sure : {};
  const sureSet = new Set(Array.isArray(sure) ? sure : Object.keys(sure || {}));
  v.guessed = v.guessed && typeof v.guessed === 'object' ? v.guessed : {};
  const taken = [];
  const all = new Map(allQuestions(arch.qdata, null).map((q) => [q.key, q]));
  for (const [key, value] of Object.entries(answers)) {
    if (key === 'players') {
      /* A named game's sheet lists every way it is played (solo+couch+online-small); when the creator's words say friends or
       * co-op, the first of those that is not solo is the player count (2026-12-21: Overcooked 2 and Phasmophobia came out solo). */
      const list = Array.isArray(value) ? value : [value];
      /* A game for a big crowd that also has a solo mode (Fortnite, PUBG: solo+online-large) is a big online game, never a one-player one
       * (2026-12-21: the 629-game check lost their kind, as one player is never a battle royale). */
      const big = list.length > 1 && list.find((x) => x === 'online-large' || x === 'massive');
      const first = big || (list.length > 1 && TOGETHER.test(String(a.desc || '')) && list.find((x) => x !== 'solo')) || list[0];
      if ((!a.band || a.bandGuess) && BAND_FOR_PLAYERS[first]) {
        a.band = BAND_FOR_PLAYERS[first];
        a.bandGuess = true;
        v.playersId = first;
        if (sureSet.has('players')) { v.sure.players = true; if (typeof why.players === 'string') { v.why = v.why || {}; v.why.players = why.players; } } else delete v.sure.players;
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
    taken.push(key);
  }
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
    taken.push('pack');
  }
  return taken;
}

/**
 * Fill every core question the creator's words can speak to with its best-fit answer and a one-line reason (route/suggest.js),
 * as a guess the page shows ticked and marked "Suggested from your description". Never over an answer the creator gave, and
 * never over a guess the AI or a game named by hand made (those say "From your description" and win). Run again after the
 * words or the kind of game change: it replaces its own earlier suggestions. `route.v2.why[key]` holds each reason.
 */
export function applySuggestions(arch, a, text = a && a.desc) {
  const v = v2Of(a);
  v.guessed = v.guessed && typeof v.guessed === 'object' ? v.guessed : {};
  v.why = v.why && typeof v.why === 'object' ? v.why : {};
  v.suggested = v.suggested && typeof v.suggested === 'object' ? v.suggested : {};
  /* "A co-op game for four friends" is two to four players, not the five to sixteen an online game usually is (2026-12-27). */
  if ((!a.band || a.bandGuess) && a.band !== 'solo' && saysSmallGroup(text)) {
    a.band = 'small';
    a.bandGuess = true;
    v.playersId = 'online-small';
    v.sure = v.sure && typeof v.sure === 'object' ? v.sure : {};
    v.sure.players = true;
    v.why.players = 'You wrote how many play';
  }
  const questions = allQuestions(arch.qdata, null).filter((q) => !GUIDE_SKIP.has(q.key));
  const suggestions = suggestAll(questions, text, { pack: v.guessed.pack ? v.pack : null, kind: v.kind || null, answers: v.answers });
  const taken = [];
  for (const q of questions) {
    const key = q.key;
    const mine = Boolean(v.suggested[key]);
    if (v.answers[key] !== undefined && !(v.guessed[key] && mine)) continue; // the creator's, or another guess's
    const s = suggestions[key];
    if (!s) {
      if (mine) { delete v.answers[key]; delete v.guessed[key]; delete v.why[key]; delete v.suggested[key]; if (v.sure) delete v.sure[key]; }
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
  v.guessed = {};
  v.sure = {};
  v.why = {};
  v.suggested = {};
  v.world = null;
  v.kindSaid = false;
}

/** The reason an answer was suggested, or ''. */
export const whyOf = (a, key) => (a && a.v2 && a.v2.why && a.v2.why[key]) || '';

/** The creator answered this themselves: it is no longer a guess. */
export function unguess(a, key) {
  if (a.v2 && a.v2.guessed) delete a.v2.guessed[key];
  if (a.v2 && a.v2.why) delete a.v2.why[key];
  if (a.v2 && a.v2.suggested) delete a.v2.suggested[key];
}

/** Was this answer guessed from the description? */
export const isGuessed = (a, key) => Boolean(a && a.v2 && a.v2.guessed && a.v2.guessed[key]);
