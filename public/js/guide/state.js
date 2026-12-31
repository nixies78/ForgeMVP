/**
 * Session state, the progress formula, and — the fix that matters most — an explicit predecessor
 * for every screen.
 *
 * v1 tracked progress as `qIndex = answers.length`, which meant answers were positional: you could
 * only step back one question, you could not edit a specific answer, and `goBackFromBrand()` popped
 * an answer, so going back from the Brand screen silently discarded the last thing the user said
 * (UEFN_GUIDE_V2_HANDOFF.md, Part 7 item 10).
 *
 * Here answers are keyed by `qId`, any answer can be edited, and each screen names its own
 * predecessor instead of inferring one from how many questions happen to be answered.
 *
 * Pure functions only — no DOM, no storage — so the whole flow is testable in node.
 */

import { DESIGN_MODES, WALKTHROUGH_STEPS } from './content.js';
import { emptyRecord, nextStep as recordNextStep, isRealBrand, migrateAiUse, controlsFor, camerasFor, winsFor, derivedAnswers, winFromAnswers, lookPages } from '../design-record.js';
import { cleanArtText, cleanLookBrief } from '../look-brief.js';
import { DIRECTION_FIELDS, tidyRefs } from '../look-direction.js';
import { familiesFor, stylesIn, lookEntry, looksOf, LOOK_FIELDS } from '../design-looks.js';
import { ratingId } from '../age-rating.js';
import { starterPack } from '../world-lists.js';
import { skipsScreen, isLight, depthFor } from '../project-scope.js';
import { RATING_GUESS } from '../age-rating.js';
import { connectRoute, looksLikeRoute, RouteEngine as RE } from '../route/apply.js';
import { romanceIn } from './scene.js';
import { clickedIn, gapAnswers, ideaAnswers, leftOpen } from '../idea-how.js';
import { lookGiven } from './world-pic.js';
import { genderOf, heroOf } from '../who-plays.js';
import { crowdShown, meets, mobsOf, peopleOf, realHistory, walkMain, walkShare, walkSteps, walkStepOf } from './walk.js';
import { archOf, canShow, guideSteps, keyOfStep, settleRoute, stepDone, stepTitle, v2Of } from '../route/v2-route.js';

export const SCREENS = [
  'home',
  /* The project scope, asked first (2026-12-10, screens/scope.js): why it is being made, how long, who, and the depth. */
  'scope',
  /* The gameplay question route (route/, screens/route.js): one screen, one step at a time (#/route/<step>). */
  'route',
  /* The design walk (2026-12-27, walk.js): age rating, feeling, look, pictures, character, after "Here's your game". */
  'design',
  'category',
  'gametype',
  'question',
  'camera',
  'controls',
  'win',
  'shape',
  'brand',
  'restriction',
  'setting',
  /* "What is it about?" (the themes) and "Your starter pack" (2026-12-21, world-lists.js). */
  'theme',
  'starter',
  'tone',
  /* The look direction pages (2026-12-14, the design council): what we pictured, references, three looks, keep and never,
   * and the style guide (screens/direction.js). */
  'pictured',
  'refs',
  'lookpick',
  'keepnever',
  'styleguide',
  'artfamily',
  'artstyle',
  'colours',
  'look',
  'light',
  'characters',
  'buildworld',
  'menus',
  'minimap',
  'hud',
  'hudcontents',
  'finish',
  'name',
  'team',
  'logic',
  'assets',
  'business',
  'signoff',
  'downloads',
  'summary',
  'experience',
  'walkthrough',
  'placeholder'
];

/** The progress bands, verbatim from the brief (§ 2.1). The 40 → 44 gap is intentional: brand
 *  selection occupies a fixed band however many questions were asked. */
export const PROGRESS = {
  home: 0,
  scope: 1,
  /* The route's steps share the band between Home and Camera. */
  routeBase: 3,
  routeBand: 34,
  /* The design walk sits between the route and the document. */
  walkBase: 40,
  walkBand: 18,
  category: 4,
  gametype: 10,
  questionBase: 16,
  questionBand: 24,
  camera: 38,
  controls: 39,
  win: 40,
  shape: 41,
  brand: 42,
  restriction: 43,
  pictured: 43,
  /* 2026-12-21: where it is set and what it is about come before the feeling (the tested lists). */
  setting: 44,
  theme: 45,
  tone: 46,
  refs: 47,
  lookpick: 48,
  artfamily: 48,
  artstyle: 49,
  colours: 50,
  keepnever: 51,
  look: 53,
  styleguide: 54,
  /* The detail pages opened from a How it looks card sit at the same place as the page they came from. */
  lookDetail: 53,
  summary: 55,
  name: 55,
  experience: 56,
  team: 57,
  logic: 58,
  assets: 59,
  starter: 59,
  business: 59,
  signoff: 60,
  downloads: 61,
  walkthroughBase: 61,
  walkthroughBand: 39
};

export function createState(dataset, options = {}) {
  return {
    screen: 'home',
    categoryKey: null,
    gameTypeKey: null,
    brandKey: null,
    previewBrandKey: null,
    /** The question currently on screen or being edited, e.g. after "Edit" from the summary. */
    qId: null,
    /** The gameplay question route's step on screen (#/route/<step>), or null for "the first one not answered yet". */
    routeStep: null,
    /** [{ qId, qPrompt, optionValue, optionLabel }] in the order answered. */
    answers: [],
    /**
     * Answers kept per game type, so switching game type or category and coming back does not throw
     * work away. The category screen promises exactly that, so it has to be true.
     */
    answerHistory: {},
    stepIndex: 0,
    gameId: null,
    gameName: '',
    devMode: Boolean(options.devMode),
    /**
     * Which of the summary screen's two layouts to show: 'classic' (as shipped) or 'new' (the
     * pitch-first redesign). It is a comparison switch rather than a setting, so it goes when the
     * decision is made — see screens/summary.js.
     */
    summaryLayout: options.summaryLayout === 'new' ? 'new' : 'classic',
    /** Whether the comparison bar above the summary is open or rolled up to its tab. */
    summaryBarOpen: options.summaryBarOpen !== false,
    experienceLevel: 'beginner',
    /** Which of the three design modes a placeholder screen is showing. */
    mode: null,
    /** True while a single answer is being edited from the summary, so choosing returns there. */
    editing: false,
    /** { tone: 'info' | 'warn', text } — the one place a screen's message to the user is kept, so
     *  notices survive a re-render instead of being lost with the DOM. */
    notice: null,
    /** True once the creator has picked a level this session (the default above is only a default). */
    experienceChosen: false,
    /**
     * The rest of the design record (public/js/design-record.js) that the questions, the randomiser and
     * the AI chat all fill: the shape of play, the setting or brand, the tone, and the sign-off. The
     * game type, brand, answers, name and experience level above are the record's other fields.
     */
    design: createDesign()
  };
}

/** The record fields the session keeps beside its own, plus the sign-off page's edits and answers. */
export function createDesign() {
  const r = emptyRecord();
  return {
    route: null,
    players: r.players,
    playerCount: r.playerCount,
    world: r.world,
    session: r.session,
    camera: r.camera,
    controls: r.controls,
    win: r.win,
    ...Object.fromEntries(LOOK_FIELDS.map((f) => [f, r[f]])),
    paletteOwn: r.paletteOwn || null,
    paletteMade: r.paletteMade || null,
    lettering: r.lettering || null,
    setting: r.setting,
    settingText: r.settingText,
    worldSetting: r.worldSetting,
    themes: r.themes,
    starterSwaps: r.starterSwaps,
    tone: r.tone,
    /* The creator's own direction for the look (look-direction.js). */
    ...Object.fromEntries(DIRECTION_FIELDS.map((f) => [f, r[f]])),
    lookHints: {},
    lookBrief: null,
    /** Their own version of the art style (art-style.js), and the names they say are spelled as they mean them. */
    artText: null,
    lookNot: [],
    team: r.team,
    timeAvailable: r.timeAvailable,
    logicBy: r.logicBy,
    assetsBy: r.assetsBy,
    assetBase: r.assetBase || '',
    assetSources: r.assetSources || '',
    /** The project scope (project-scope.js): why, how long and how deep. */
    purpose: null,
    timeline: null,
    depth: null,
    /** The creator's own description and content limits, shared with the AI chat (design-record.js), 2026-12-07. */
    desc: '',
    /** The games it plays most like, for how they play only (two-boxes.js). */
    playsLike: '',
    worldText: '',
    playText: '',
    castText: '',
    ageBand: null,
    scare: null,
    violence: null,
    flashing: null,
    progress: null,
    /** The business case cards (business/engine.js), or null until the page has opened. */
    business: null,
    /** { [field]: true } - fields the creator said or corrected themselves (the rest are guesses). */
    sure: {},
    /** The AI-drafted detailed sections: { data, key, stamp, source, model, at } once "Generate the detailed document" has run. */
    ai: null,
    brandRulesAccepted: false,
    confirmed: { ...r.confirmed },
    /** { [field]: true } - which of the first four How it plays cards the creator picked from its list (no tag then). */
    picked: {},
    source: 'guided',
    /** { [editId]: text } - assembled paragraphs the creator rewrote on the sign-off page. */
    edits: {},
    /** { audience, market } - the creator's answers to the document's own questions. */
    authored: {},
    /** { signedBy, signedOn, version } once signed; a change after that needs signing again. */
    signoff: null,
    /** How many times this design has been signed, so the next signature is the next version. */
    versions: 0,
    /** The randomiser game type a spin landed on (design-record.js reelType), for the island name. */
    reelType: null,
    /**
     * True while the game's name is the one Forge suggested from the island names (island-names.js), so a
     * change of setting, type or tone can suggest again. Typing a name makes it the creator's own.
     */
    nameAuto: false,
    /**
     * True once the creator has been past the "Name your game" screen (named it or skipped), so the flow goes
     * on to the design document. A design that arrives with a name (a link, the chat, a saved game) has been.
     */
    nameAsked: false,
    /** How many times "Show me others" was pressed: the round of name ideas showing (name-banks.js). */
    nameRound: 0
  };
}

/* ------------------------------- the design record ------------------------------- */

/** The look answers that were only settled to make the document, not picked: { settled } (look-brief.js pickedByHand). One changed after that is picked. */
function settledLook(d) {
  const kept = d.reviewKept;
  if (!kept || !kept.confirmed) return {};
  const settled = LOOK_FIELDS.filter((f) => (d.confirmed || {})[f] && !kept.confirmed[f] && (!kept.look || kept.look[f] === d[f]));
  return settled.length ? { settled } : {};
}

/** The session as a design record (public/js/design-record.js), the shape every tool shares. */
export function recordFromState(state) {
  const d = state.design || createDesign();
  const gaps = isRealBrand(state.brandKey) ? [] : gapAnswers(d);
  /* An answer about a place or about somebody stands with what they typed about it, so it reaches the world, the pictures and the art prompts. */
  const withAnswers = (text, topic, max) => {
    const typed = String(text || '').trim();
    const all = [typed, ...gaps.filter((x) => x.topic === topic).map((x) => x.answer)].filter(Boolean).map((t, n, l) => (n < l.length - 1 && !/[.!?]$/.test(t) ? `${t}.` : t)).join(' ');
    return all.length <= max ? all : typed;
  };
  return {
    ...emptyRecord(),
    route: looksLikeRoute(d.route) ? d.route : null,
    categoryKey: state.categoryKey,
    gameTypeKey: state.gameTypeKey,
    brandKey: state.brandKey,
    brandRulesAccepted: Boolean(d.brandRulesAccepted),
    answers: state.answers.map((a) => ({ qId: a.qId, optionValue: a.optionValue })),
    players: d.players,
    playerCount: d.playerCount,
    world: d.world,
    session: d.session,
    camera: d.camera || null,
    controls: d.controls || null,
    win: d.win || null,
    ...Object.fromEntries(LOOK_FIELDS.map((f) => [f, d[f] || null])),
    ...(d.worldStyle ? { worldStyle: d.worldStyle } : {}),
    /* The design walk (walk.js): the pictures picked, and the character in the creator's words. */
    ...(d.walk && d.walk.picks && !lookGiven(d) ? { lookPicks: d.walk.picks } : {}),
    ...(d.walk && String(d.walk.hero || '').trim() ? { heroText: d.walk.hero.trim() } : {}),
    ...(d.walk && !d.walk.foeSkip && String(d.walk.foe || '').trim() ? { foeText: d.walk.foe.trim(), ...(d.walk.foeRole ? { foeRole: d.walk.foeRole } : {}) } : {}),
    ...(genderOf(d) ? { heroGender: genderOf(d) } : {}),
    ...(realHistory(d) ? { realHistory: realHistory(d) } : {}),
    ...(romanceIn(d) ? { romance: true } : {}),
    /* "How does it work?": what they answered about the special idea. */
    ...(!isRealBrand(state.brandKey) && ideaAnswers(d).length ? { ideaHow: ideaAnswers(d) } : {}),
    /* Suggestions they clicked for the place and the player: theirs to have, but scenery. Only for documents made since that is told apart. */
    ...(!isRealBrand(state.brandKey) && ((d.walk || {}).how || {}).v === 4 && clickedIn(d).length ? { clicked: clickedIn(d) } : {}),
    /* The gaps they were asked about: their answers, and what they left open. */
    ...(gaps.length ? { asked: gaps.map(({ i, ...x }) => x) } : {}),
    ...(!isRealBrand(state.brandKey) && leftOpen(d).length ? { leftOpen: leftOpen(d) } : {}),
    ...(d.walk && peopleOf(state).length ? { people: peopleOf(state).map(({ pics, ...x }) => x) } : {}),
    ...(crowdShown(state) ? { crowd: (({ pics, ...x }) => x)(crowdShown(state)) } : {}),
    ...(d.walk && d.walk.seen ? { heroSeen: true } : {}),
    /* "Nobody, skip this" on the enemies' page is an answer too. */
    ...(d.walk && d.walk.mobSkip && !(!d.walk.foeSkip && String(d.walk.foe || '').trim()) ? { noFoes: true } : {}),
    ...(d.walk && d.walk.addFoes && !d.walk.mobSkip && mobsOf(state).length ? { addFoes: true } : {}),
    /* The everyday enemies: words only, the sketches stay with the game. */
    ...(d.walk && mobsOf(state).length ? { enemies: mobsOf(state).map(({ pics, ...x }) => x) } : {}),
    paletteOwn: d.paletteOwn || null,
    paletteMade: d.paletteMade || null,
    lettering: isRealBrand(state.brandKey) ? null : d.lettering || null,
    setting: isRealBrand(state.brandKey) ? null : d.setting,
    settingText: isRealBrand(state.brandKey) ? '' : d.settingText || '',
    worldSetting: isRealBrand(state.brandKey) ? null : d.worldSetting || null,
    themes: isRealBrand(state.brandKey) ? '' : d.themes || '',
    starterSwaps: d.starterSwaps || '',
    tone: d.tone,
    feelText: d.feelText || '',
    refs: tidyRefs(d.refs),
    signature: d.signature || '',
    lookText: d.lookText || '',
    keep: d.keep || '',
    never: d.never || '',
    fromDesc: { ...(d.fromDesc || {}) },
    lookHints: { ...(d.lookHints || {}) },
    lookBrief: d.lookBrief || null,
    artText: d.artText || null,
    name: state.gameName || '',
    /* Why it has that name; not when it was renamed since. */
    ...(state.gameName && String(d.nameWhy || '').trim() && d.nameWhyFor === state.gameName ? { nameWhy: d.nameWhy.trim() } : {}),
    experienceLevel: state.experienceChosen ? state.experienceLevel : null,
    purpose: d.purpose || null,
    timeline: d.timeline || null,
    depth: d.depth || null,
    team: d.team,
    timeAvailable: d.timeAvailable,
    logicBy: d.logicBy || null,
    assetsBy: d.assetsBy || null,
    assetBase: d.assetBase || '',
    assetSources: d.assetSources || '',
    desc: d.desc || '',
    /* What "Ask for changes" on the document put right (doc-changes.js): it wins over the answers, being the last thing they said. */
    ...(d.over ? { over: d.over } : {}),
    ...((d.changes || []).length ? { changes: d.changes } : {}),
    playsLike: d.playsLike || '',
    worldText: isRealBrand(state.brandKey) ? '' : withAnswers(d.worldText, 'place', 600),
    playText: isRealBrand(state.brandKey) || heroOf(d) === 'none' ? '' : String(d.playText || '').trim(),
    castText: isRealBrand(state.brandKey) ? '' : withAnswers(d.castText, 'who', 300),
    namedGame: d.namedGame || '',
    ageBand: ratingId(d.ageBand),
    scare: d.scare || null,
    violence: d.violence || null,
    flashing: d.flashing || null,
    progress: d.progress || null,
    business: d.business || null,
    sure: { ...(d.sure || {}), ...((d.walk || {}).age && (d.route || {}).age ? { ageBand: true } : {}) },
    confirmed: { ...d.confirmed },
    ...settledLook(d),
    source: d.source || 'guided',
    reelType: d.reelType || null
  };
}

/** Load a design record (from the randomiser, the chat, or a link) into the session. */
export function applyRecordToState(state, record, dataset) {
  migrateAiUse(record);
  const type = record.gameTypeKey ? dataset.gameTypes[record.gameTypeKey] : null;
  state.categoryKey = type ? type.category : record.categoryKey || null;
  state.gameTypeKey = type ? record.gameTypeKey : null;
  state.brandKey = record.brandKey || null;
  state.previewBrandKey = state.brandKey;
  const questions = (type && type.questions) || [];
  state.answers = (record.answers || [])
    .map((a) => {
      const q = questions.find((x) => x.id === a.qId);
      const o = q && (q.options || []).find((x) => x.value === a.optionValue);
      return q && o ? { qId: q.id, qPrompt: q.prompt, optionValue: o.value, optionLabel: o.label } : null;
    })
    .filter(Boolean);
  if (record.name) state.gameName = record.name;
  if (record.experienceLevel) {
    state.experienceLevel = record.experienceLevel;
    state.experienceChosen = true;
  }
  const d = state.design || createDesign();
  if (looksLikeRoute(record.route)) d.route = record.route;
  for (const field of ['players', 'playerCount', 'world', 'session', 'camera', 'controls', 'win', ...LOOK_FIELDS, 'paletteOwn', 'paletteMade', 'lettering', 'setting', 'settingText', 'worldSetting', 'themes', 'starterSwaps', 'tone', 'purpose', 'timeline', 'depth', 'team', 'timeAvailable', 'logicBy', 'assetsBy', 'assetBase', 'assetSources', 'desc', 'playsLike', 'worldText', 'playText', 'castText', 'ageBand', 'scare', 'violence', 'flashing', 'progress']) {
    if (record[field]) d[field] = record[field];
  }
  if (record.business && typeof record.business === 'object') d.business = record.business;
  for (const field of ['feelText', 'signature', 'lookText', 'keep', 'never']) if (record[field]) d[field] = String(record[field]);
  if (Array.isArray(record.refs) && record.refs.length) d.refs = tidyRefs(record.refs);
  for (const field of ['fromDesc', 'lookHints']) if (record[field] && typeof record[field] === 'object') d[field] = { ...record[field] };
  if (record.lookBrief) d.lookBrief = cleanLookBrief(record.lookBrief);
  if (record.artText) d.artText = cleanArtText(record.artText);
  if (record.sure && typeof record.sure === 'object') d.sure = { ...(d.sure || {}), ...record.sure };
  d.brandRulesAccepted = Boolean(record.brandRulesAccepted);
  d.confirmed = { ...d.confirmed, ...(record.confirmed || {}) };
  delete d.confirmed.aiUse;
  /* Games saved before team and time had best guesses only ever held the creator's own picks: keep them as chosen. */
  for (const field of ['team', 'timeAvailable']) {
    if (record[field] && (record.confirmed || {})[field] === undefined) d.confirmed[field] = true;
  }
  d.source = record.source || d.source || 'guided';
  d.reelType = record.reelType || null;
  if (record.name) d.nameAsked = true;
  /* A link or record from before the logic and assets questions: nothing chosen, so those screens still ask, and
   * guessProfile fills the best guess. */
  if (!d.win) d.win = winFromAnswers(dataset, state.gameTypeKey, record.answers) || d.win;
  state.design = d;
  syncWinAnswer(dataset, state);
  return state;
}

/** The screen that fills the first thing the design still needs (or the sign-off page). */
export function nextDesignStep(dataset, state, lib = null) {
  const record = recordFromState(state);
  const step = recordNextStep(record, dataset, lib);
  const d = state.design || {};
  /* A new design starts with the scope; one already under way without it (made before 2026-12-10) is not sent back. */
  if (!d.purpose && !state.gameTypeKey) return { screen: 'scope', qId: null };
  /* The end of the flow (2026-12-06, Edward: "Name your game should be before the section that is about you"):
   * tone, then "Name your game" once (naming or skipping passes it), then "About you": experience, who is building
   * it, how the logic and the assets are made, then the document. Each is asked once; a pick on the document counts too. */
  if ((step.screen === 'experience' || step.screen === 'signoff') && !d.nameAsked) return { screen: 'name', qId: null };
  if (step.screen === 'signoff') {
    const confirmed = d.confirmed || {};
    /* The review screen showed these as best guesses, each with a way to change it. */
    if (archOf(dataset) && d.route && d.route.v2 && d.route.v2.review && d.route.v2.review.done && d.route.v2.auto) return step;
    if (!confirmed.team) return { screen: 'team', qId: null };
    if (!confirmed.logicBy && !skipsScreen(record, 'logic')) return { screen: 'logic', qId: null };
    if (!confirmed.assetsBy && !skipsScreen(record, 'assets')) return { screen: 'assets', qId: null };
    /* "Your starter pack" (2026-12-21): shown to everyone once, right after Assets; quick to skip. A brand brings its own. */
    if (!confirmed.starter && !isRealBrand(state.brandKey) && starterPack(lib, record).length) return { screen: 'starter', qId: null };
    /* The business case page is no longer a stop on the way (2026-12-09, Edward: "skip this page and go directly to the Game
     * Design document"). The document carries the business case chapter, and the page stays reachable from its side panel. */
  }
  return step;
}

/* --------------------------------- answers --------------------------------- */

export function answerFor(state, qId) {
  return state.answers.find((a) => a.qId === qId) || null;
}

export function hasAnswered(state, qId) {
  return Boolean(answerFor(state, qId));
}

/** Record (or replace) an answer, keeping the original order for questions already answered. */
export function recordAnswer(state, { qId, qPrompt, optionValue, optionLabel }) {
  const existing = answerFor(state, qId);
  if (existing) {
    existing.optionValue = optionValue;
    existing.optionLabel = optionLabel;
    existing.qPrompt = qPrompt;
  } else {
    state.answers.push({ qId, qPrompt, optionValue, optionLabel });
  }
  return state;
}

export function clearAnswer(state, qId) {
  state.answers = state.answers.filter((a) => a.qId !== qId);
  return state;
}

/** Questions the chosen game type asks. Drafts and custom entries ask none. */
export function questions(dataset, state) {
  const type = dataset.gameTypes[state.gameTypeKey];
  if (!type || !Array.isArray(type.questions)) return [];
  /* A question the win condition page now answers (answered_by "win") is not asked as a question. */
  return type.questions.filter((q) => !q.answered_by);
}

/**
 * Keep the answer to a retired question in step with the win condition (Tycoon's "How does a player win?" is now the
 * win condition page): the answer is derived from state.design.win, so the device plan and the document read the same
 * thing as before. Call after the win condition, the game type or the answers change.
 */
export function syncWinAnswer(dataset, state) {
  const type = dataset.gameTypes[state.gameTypeKey];
  const retired = ((type && type.questions) || []).filter((q) => q.answered_by);
  if (!retired.length) return state;
  state.answers = state.answers.filter((a) => !retired.some((q) => q.id === a.qId));
  const win = (state.design || {}).win;
  for (const a of derivedAnswers(dataset, { gameTypeKey: state.gameTypeKey, win })) {
    const q = retired.find((x) => x.id === a.qId);
    const o = q && q.options.find((x) => x.value === a.optionValue);
    if (q && o) state.answers.push({ qId: q.id, qPrompt: q.prompt, optionValue: o.value, optionLabel: o.label });
  }
  return state;
}

/** How many of the type's asked questions have an answer (the answer the win condition stands in for is not one). */
export function askedCount(dataset, state) {
  const list = questions(dataset, state);
  return state.answers.filter((a) => list.some((q) => q.id === a.qId)).length;
}

/** The first question with no answer yet, or null when the list is finished. */
export function nextUnanswered(dataset, state) {
  return questions(dataset, state).find((q) => !hasAnswered(state, q.id)) || null;
}

export function questionIndex(dataset, state, qId) {
  return questions(dataset, state).findIndex((q) => q.id === qId);
}

/** The question before `qId` in the type's own order, or null at the start. */
export function previousQuestion(dataset, state, qId) {
  const list = questions(dataset, state);
  const index = list.findIndex((q) => q.id === qId);
  return index > 0 ? list[index - 1] : null;
}

/* --------------------------------- progress --------------------------------- */

/**
 * The exact v1 curve. Monotonic across the whole flow is a test requirement, so anything that
 * changes a band has to keep this shape.
 */
export function progressFor(dataset, state, options = {}) {
  const steps = options.steps || walkthroughSteps(state.experienceLevel);
  switch (state.screen) {
    case 'home':
      return PROGRESS.home;
    case 'scope':
      return PROGRESS.scope;
    case 'route': {
      const list = routeSteps(dataset, state);
      const found = list.indexOf(routeStepOf(dataset, state));
      const at = found < 0 ? list.length - 1 : found;
      return Math.round(PROGRESS.routeBase + (at / Math.max(list.length, 1)) * PROGRESS.routeBand);
    }
    case 'design': {
      return Math.round(PROGRESS.walkBase + walkShare(walkStepOf(dataset, state)) * PROGRESS.walkBand);
    }
    case 'category':
      return PROGRESS.category;
    case 'gametype':
      return PROGRESS.gametype;
    case 'question': {
      const list = questions(dataset, state);
      const index = state.qId ? Math.max(0, questionIndex(dataset, state, state.qId)) : askedCount(dataset, state);
      return Math.round(
        PROGRESS.questionBase + (index / Math.max(list.length, 1)) * PROGRESS.questionBand
      );
    }
    case 'camera':
      return PROGRESS.camera;
    case 'controls':
      return PROGRESS.controls;
    case 'win':
      return PROGRESS.win;
    case 'shape':
      return PROGRESS.shape;
    case 'brand':
      return PROGRESS.brand;
    case 'restriction':
      return PROGRESS.restriction;
    case 'setting':
      return PROGRESS.setting;
    case 'theme':
      return PROGRESS.theme;
    case 'starter':
      return PROGRESS.starter;
    case 'tone':
    case 'pictured':
    case 'refs':
    case 'lookpick':
    case 'keepnever':
    case 'styleguide':
      return PROGRESS[state.screen];
    case 'artfamily':
      return PROGRESS.artfamily;
    case 'artstyle':
      return PROGRESS.artstyle;
    case 'colours':
      return PROGRESS.colours;
    case 'look':
      return PROGRESS.look;
    case 'light':
    case 'characters':
    case 'buildworld':
    case 'menus':
    case 'minimap':
    case 'hud':
    case 'hudcontents':
    case 'finish':
      return PROGRESS.lookDetail;
    case 'summary':
      return PROGRESS.summary;
    case 'experience':
      return PROGRESS.experience;
    case 'name':
      return PROGRESS.name;
    case 'team':
      return PROGRESS.team;
    case 'logic':
      return PROGRESS.logic;
    case 'assets':
      return PROGRESS.assets;
    case 'business':
      return PROGRESS.business;
    case 'signoff':
      return PROGRESS.signoff;
    case 'downloads':
      return PROGRESS.downloads;
    case 'walkthrough': {
      const span = Math.max(steps.length - 1, 1);
      return Math.round(PROGRESS.walkthroughBase + (state.stepIndex / span) * PROGRESS.walkthroughBand);
    }
    default:
      return PROGRESS.home;
  }
}

/* ------------------------------- the gameplay question route ------------------------------- */

/** The route's answers for this session, kept in step with the data; null before the route is started. */
export function routeAnswers(dataset, state) {
  const d = state.design;
  if (!d || !looksLikeRoute(d.route)) return null;
  connectRoute(dataset);
  d.route = Object.assign(RE.newState(), d.route);
  /* A light purpose (a jam, learning, for fun, a portfolio, a pitch) is not asked the age rating: the best guess stands. */
  if (isLight(d) && !d.route.age) {
    d.route.age = RATING_GUESS;
    if (archOf(dataset)) v2Of(d.route).ageGuess = true;
  }
  RE.normalize(d.route);
  settleRoute(archOf(dataset), d.route);
  return d.route;
}

/** The route's steps for the answers so far, in order (the summary step is not a screen: the document shows it). */
export function routeSteps(dataset, state) {
  connectRoute(dataset);
  const a = routeAnswers(dataset, state) || RE.newState();
  const light = isLight(state.design);
  /* The design questions v2 (2026-12-14, route/v2-route.js): as many as the project's depth asks. Without the architecture
   * data (it could not be loaded) the route asks its own questions, as it did before. */
  const arch = archOf(dataset);
  if (arch) return guideSteps(arch, a, { depth: depthFor(state.design), light });
  return RE.stepsFor(a).filter((s) => s !== 'summary' && !(light && s === 'age'));
}

/**
 * Is the guide still filling in the game: the description is read and the review screen is not accepted yet. Every page opened from the
 * route then (the feeling, the brand, every setting...) goes back to it, both ways.
 */
export function inReview(dataset, state) {
  const v = archOf(dataset) && state.design && state.design.route && state.design.route.v2;
  return Boolean(v && v.auto && v.review && !v.review.done);
}

/** The next question still to ask, or the review screen: where Next goes from any page of the route. */
export function routeNextStep(dataset, state) {
  const steps = routeSteps(dataset, state);
  const a = routeAnswers(dataset, state) || RE.newState();
  const asked = (a.v2 && a.v2.asked) || [];
  return steps.find((s) => keyOfStep(s) && !asked.includes(keyOfStep(s))) || 'review';
}

const planOpts = (state) => ({ depth: depthFor(state.design), light: isLight(state.design) });

/** Is one route step answered? */
export function routeStepDone(dataset, state, step) {
  return doneOn(dataset, routeAnswers(dataset, state) || RE.newState(), step, planOpts(state));
}
const doneOn = (dataset, a, step, opts) => (archOf(dataset) ? stepDone(archOf(dataset), a, step, opts) : RE.stepComplete(a, step));

/** A route step's short title, for the trail. */
export function routeStepTitle(dataset, state, step) {
  const a = routeAnswers(dataset, state) || RE.newState();
  return stepTitle(archOf(dataset), a, step);
}

/** The step on screen: the one named in the address, else the first step not yet complete (or the last one). */
export function routeStepOf(dataset, state) {
  const steps = routeSteps(dataset, state);
  if (state.routeStep && steps.includes(state.routeStep)) return state.routeStep;
  const a = routeAnswers(dataset, state) || RE.newState();
  /* A page opened from the review screen to change one answer. */
  if (state.routeStep && archOf(dataset) && canShow(archOf(dataset), a, state.routeStep, planOpts(state))) return state.routeStep;
  return steps.find((s) => !doneOn(dataset, a, s, planOpts(state))) || steps[steps.length - 1];
}

/** True when the game type came through the route (then Back and the trail lead into it, not the type lists). */
export function cameThroughRoute(dataset, state) {
  const a = routeAnswers(dataset, state);
  return Boolean(a && RE.typeObj(a) && state.gameTypeKey);
}

/** The last step of the route, where Back from the first page after it goes. */
export function routeExit(dataset, state) {
  const steps = routeSteps(dataset, state);
  return { screen: 'route', step: steps[steps.length - 1] };
}

/* ------------------------------- walkthrough ------------------------------- */

/** `basic_nav` appears only for complete beginners — the level screen's one real effect. */
export function walkthroughSteps(experienceLevel, allSteps) {
  const source = allSteps || [];
  if (experienceLevel === 'beginner') return source;
  return source.filter((step) => step.id !== 'basic_nav');
}

/* ------------------------------- breadcrumb trail ------------------------------- */

/**
 * The trail shown in the app container's sticky header.
 *
 * This used to be built inside each screen, which is why the summary screen ended up with no trail at
 * all and the walkthrough's started somewhere different from the question screen's. One definition, in
 * the session layer, means every screen gets a consistent path and the shell can render it once.
 *
 * Each item is `{ label, href }`; the last one has no href because it is where you already are.
 */
/** The part of the guide each screen belongs to (2026-12-06): Part 1 How it plays, Brand, Part 2 How it looks, Part 3 Finish. */
export const WALK_TITLES = { age: 'Age rating', feel: 'Feeling', world: 'Set the scene', found: 'Art style', colour: 'Colours', hero: 'Character', sketch: 'Sketches', fight: 'Enemies', mobs: 'Enemies', foe: 'Boss', 'foe-sketch': 'Boss sketches', crowd: 'Who you see most', 'crowd-sketch': 'Sketches', people: 'People', 'people-sketch': 'Sketches of people', idea: 'Last questions', menus: 'Menus and HUD', name: 'Title', logo: 'Logo' };
const FOE_TITLES = { rival: ['Rival', 'Rival sketches'] };
const walkTitle = (dataset, state) => {
  const step = walkMain(walkStepOf(dataset, state));
  if (step === 'crowd') return 'Who you see';
  if (step === 'crowd-sketch') return 'Pictures';
  if (step === 'people') return (meets(archOf(dataset), state.design) || {}).short || 'Anyone special';
  if (step === 'people-sketch') return 'Sketches';
  const role = FOE_TITLES[((state.design || {}).walk || {}).foeRole];
  return role && (step === 'foe' || step === 'foe-sketch') ? role[step === 'foe' ? 0 : 1] : WALK_TITLES[step];
};
const LOOK_PAGE_LABELS = { light: 'Light', characters: 'Characters', buildworld: 'World', menus: 'UI style', minimap: 'Minimap', hud: 'HUD', hudcontents: 'HUD contents', finish: 'Finish' };

export const PART_OF = {
  scope: 'Before you start',
  design: 'Your design',
  route: 'Part 1 · How it plays', question: 'Part 1 · How it plays', camera: 'Part 1 · How it plays', controls: 'Part 1 · How it plays', win: 'Part 1 · How it plays', shape: 'Part 1 · How it plays',
  brand: 'Brand', restriction: 'Brand',
  setting: 'Part 2 · How it looks', tone: 'Part 2 · How it looks', artfamily: 'Part 2 · How it looks',
  pictured: 'Part 2 · How it looks', refs: 'Part 2 · How it looks', lookpick: 'Part 2 · How it looks', keepnever: 'Part 2 · How it looks', styleguide: 'Part 2 · How it looks', artstyle: 'Part 2 · How it looks', colours: 'Part 2 · How it looks',
  look: 'Part 2 · How it looks', light: 'Part 2 · How it looks', characters: 'Part 2 · How it looks', buildworld: 'Part 2 · How it looks', menus: 'Part 2 · How it looks', minimap: 'Part 2 · How it looks',
  hud: 'Part 2 · How it looks', hudcontents: 'Part 2 · How it looks', finish: 'Part 2 · How it looks',
  name: 'Part 3 · Finish', experience: 'Part 3 · Finish', team: 'Part 3 · Finish', logic: 'Part 3 · Finish', assets: 'Part 3 · Finish', business: 'Part 3 · Finish', signoff: 'Part 3 · Finish', downloads: 'Part 3 · Finish'
};

/** The trail with the part named on its last item: "Part 2 · How it looks · Colours". */
export function trailFor(dataset, state) {
  let trail = baseTrail(dataset, state);
  /* A game that came through the route has no category or type list to go back to: those crumbs lead into the route instead. */
  if (cameThroughRoute(dataset, state)) {
    trail = trail
      .filter((item) => item.href !== '#/category')
      /* The nearest setup's name ("Physics Puzzle") is not their game's: their own answers are what they came through. */
      .map((item) => (item.href === '#/gametype' ? { label: 'Your game', href: '#/route/review' } : item));
  }
  const part = PART_OF[state.screen];
  if (part && trail.length && !trail[trail.length - 1].href) {
    const last = trail[trail.length - 1];
    trail[trail.length - 1] = { ...last, label: `${part} · ${last.label}` };
  }
  return trail;
}

function baseTrail(dataset, state) {
  const type = state.gameTypeKey ? dataset.gameTypes[state.gameTypeKey] : null;
  /* The category comes from the game type once there is one, and before that from the category picked: on the
   * game type screen no type is chosen yet, and the trail read "Home > Category > Category". */
  const categoryId = type ? type.category : state.categoryKey;
  const category = categoryId ? dataset.gameCategories.find((c) => c.id === categoryId) : null;
  const catLabel = category ? category.label : 'Category';
  const typeLabel = type ? type.label : 'Game type';
  const home = { label: 'Home', href: '#/home' };
  const backTo = (label, href) => ({ label, href });

  switch (state.screen) {
    case 'scope':
      return [home, { label: 'Project scope' }];
    case 'route': {
      const step = routeStepOf(dataset, state);
      return [home, backTo('Scope', '#/scope'), { label: routeStepTitle(dataset, state, step) }];
    }
    case 'design':
      return [home, backTo('Your game', '#/route/review'), { label: walkTitle(dataset, state) }];
    case 'category':
      return [home, { label: 'Category' }];

    case 'gametype':
      return [home, backTo(catLabel, '#/category'), { label: 'Game type' }];

    case 'question': {
      const list = questions(dataset, state);
      const index = state.qId ? questionIndex(dataset, state, state.qId) : askedCount(dataset, state);
      return [
        home,
        backTo(catLabel, '#/category'),
        backTo(typeLabel, '#/gametype'),
        { label: `Question ${Math.max(0, index) + 1} of ${list.length}` }
      ];
    }

    case 'camera':
      return [home, backTo(catLabel, '#/category'), backTo(typeLabel, '#/gametype'), { label: 'Camera' }];

    case 'controls':
      return [home, backTo(typeLabel, '#/gametype'), backTo('Camera', '#/camera'), { label: 'Controls' }];

    case 'win':
      return [home, backTo(typeLabel, '#/gametype'), backTo('Camera', '#/camera'), { label: 'How you win' }];

    case 'shape':
      return [home, backTo(catLabel, '#/category'), backTo(typeLabel, '#/gametype'), { label: 'How it plays' }];

    /* Part 2, How it looks (2026-12-06; the look direction pages 2026-12-14). */
    case 'pictured':
      return [home, backTo(typeLabel, '#/gametype'), { label: 'What we pictured' }];
    case 'refs':
      return [home, backTo(typeLabel, '#/gametype'), backTo('Feeling', '#/tone'), { label: 'References' }];
    case 'lookpick':
      return [home, backTo(typeLabel, '#/gametype'), backTo('References', '#/refs'), { label: 'Your look' }];
    case 'keepnever':
      return [home, backTo(typeLabel, '#/gametype'), backTo('Your look', '#/lookpick'), { label: 'Keep and never' }];
    case 'styleguide':
      return [home, backTo(typeLabel, '#/gametype'), backTo('How it looks', '#/look'), { label: 'Style guide' }];
    case 'artfamily':
      return [home, backTo(typeLabel, '#/gametype'), backTo('Your look', '#/lookpick'), { label: 'Art style' }];
    case 'artstyle':
      return [home, backTo(typeLabel, '#/gametype'), backTo('Art style', '#/artfamily'), { label: 'Which style' }];
    case 'colours':
      return [home, backTo(typeLabel, '#/gametype'), backTo('Your look', '#/lookpick'), { label: 'Colours' }];
    case 'look':
      return [home, backTo(typeLabel, '#/gametype'), backTo('Your look', '#/lookpick'), { label: 'How it looks' }];
    case 'light':
    case 'characters':
    case 'buildworld':
    case 'menus':
    case 'minimap':
    case 'hud':
    case 'hudcontents':
    case 'finish':
      return [home, backTo(typeLabel, '#/gametype'), backTo('How it looks', '#/look'), { label: LOOK_PAGE_LABELS[state.screen] }];

    case 'brand':
      return [home, backTo(catLabel, '#/category'), backTo(typeLabel, '#/gametype'), { label: 'Brand template' }];

    case 'setting':
      /* One group's settings (#/setting/<group>) sit under the groups page; the setting screen names the group. */
      if (state.settingGroup && state.settingGroupLabel) {
        return [home, backTo(typeLabel, '#/gametype'), backTo('Setting', '#/setting'), { label: state.settingGroupLabel }];
      }
      return [home, backTo(typeLabel, '#/gametype'), backTo('Brand template', '#/brand'), { label: 'Setting' }];

    case 'tone':
      return [home, backTo(typeLabel, '#/gametype'), backTo('Brand template', '#/brand'), { label: 'Tone' }];

    case 'theme':
      return [home, backTo(typeLabel, '#/gametype'), backTo('Setting', '#/setting'), { label: 'What it is about' }];

    case 'starter':
      return [home, backTo(typeLabel, '#/gametype'), backTo('Assets', '#/assets'), { label: 'Starter pack' }];

    case 'name':
      if (state.nameThen) return [home, backTo('Downloads', '#/downloads'), { label: 'Name your game' }];
      return [home, backTo(typeLabel, '#/gametype'), backTo('How it looks', '#/look'), { label: 'Name your game' }];

    /* "About you": experience, then who is building it, then how the logic and the assets are made (2026-12-06). */
    case 'team':
      return [home, backTo(typeLabel, '#/gametype'), backTo('About you', '#/experience'), { label: 'Who is building it' }];

    case 'logic':
      return [home, backTo(typeLabel, '#/gametype'), backTo('About you', '#/experience'), { label: 'Game logic' }];

    case 'assets':
      return [home, backTo(typeLabel, '#/gametype'), backTo('About you', '#/experience'), { label: 'Assets' }];

    case 'business':
      return [home, backTo(typeLabel, '#/gametype'), backTo('About you', '#/experience'), { label: 'Business case' }];

    case 'signoff':
      return [home, backTo(catLabel, '#/category'), backTo(typeLabel, '#/gametype'), { label: 'Design document' }];

    case 'downloads':
      return [home, backTo(typeLabel, '#/gametype'), backTo('Design document', '#/signoff'), { label: 'Downloads' }];

    case 'restriction':
      return [
        home,
        backTo(catLabel, '#/category'),
        backTo(typeLabel, '#/gametype'),
        backTo('Brand template', '#/brand'),
        { label: 'Usage rules' }
      ];

    case 'summary':
      return [home, backTo(catLabel, '#/category'), backTo(typeLabel, '#/gametype'), { label: 'Summary' }];

    case 'experience':
      return [home, backTo(typeLabel, '#/gametype'), backTo('Name your game', '#/name'), { label: 'About you' }];

    case 'walkthrough': {
      const steps = walkthroughSteps(state.experienceLevel, WALKTHROUGH_STEPS);
      return [
        backTo('Design document', '#/signoff'),
        { label: `Step ${Math.min(state.stepIndex + 1, steps.length)} of ${steps.length}` }
      ];
    }

    case 'placeholder': {
      const mode = DESIGN_MODES.find((m) => m.id === state.mode);
      return [home, { label: mode ? mode.label : 'Not built yet' }];
    }

    default:
      return [{ label: 'Home' }];
  }
}

/* ------------------------------- predecessors ------------------------------- */

/** Screens whose Back is their own while the review screen is open: the route itself, and pages inside another page. */
const REVIEW_KEEPS = new Set(['route', 'design', 'signoff', 'home', 'scope', 'restriction', 'artstyle', 'artfamily', 'minimap', 'light', 'characters', 'buildworld', 'menus', 'hud', 'hudcontents', 'finish']);

/**
 * Where "Back" goes from each screen, decided by name rather than inferred.
 *
 * The two rules the brief calls out explicitly:
 *   - back from Brand returns to the last question *with its answer intact* (not one answer popped);
 *   - a game type with no questions skips the question screen entirely, so its predecessor is the
 *     game-type screen.
 */
export function predecessor(dataset, state, lib = null) {
  const list = questions(dataset, state);
  const viaRoute = cameThroughRoute(dataset, state);
  if (inReview(dataset, state) && !REVIEW_KEEPS.has(state.screen)) return { screen: 'route', step: state.design.route.v2.review.seen ? 'review' : routeStepOf(dataset, state) };
  switch (state.screen) {
    case 'route': {
      const steps = routeSteps(dataset, state);
      const step = routeStepOf(dataset, state);
      const at = steps.indexOf(step);
      if (archOf(dataset)) {
        if (at < 0 || (state.routeEdit && step !== 'review' && step !== 'describe')) return { screen: 'route', step: 'review' };
        /* From the review screen, Back is the description: every question has a tile here already. */
        if (step === 'review') return { screen: 'route', step: 'describe' };
      }
      return at > 0 ? { screen: 'route', step: steps[at - 1] } : { screen: 'scope' };
    }
    case 'design': {
      const list = walkSteps(dataset, state);
      const step = walkStepOf(dataset, state);
      /* One answer opened by itself: Back is the page it was opened from. */
      if (step !== walkMain(step) && state.walkEditFrom === 'review') return { screen: 'route', step: 'review' };
      if (step !== walkMain(step)) return { screen: 'design', step: walkMain(step) };
      const at = list.indexOf(step);
      return at > 0 ? { screen: 'design', step: list[at - 1] } : { screen: 'route', step: 'review' };
    }
    case 'category':
      return { screen: 'home' };
    case 'gametype':
      return { screen: 'category' };
    case 'question': {
      const previous = state.qId ? previousQuestion(dataset, state, state.qId) : null;
      if (previous) return { screen: 'question', qId: previous.id };
      return viaRoute ? routeExit(dataset, state) : { screen: 'gametype' };
    }
    /* The game type's questions, then Camera, then Controls (skipped when only one fits the camera), then How it plays. */
    case 'camera':
      /* The route asked the type's own questions itself, so Back goes into it. */
      if (viaRoute) return routeExit(dataset, state);
      if (!list.length) return { screen: 'gametype' };
      {
        /* The last question answered (not the answer the win condition stands in for). */
        const asked = state.answers.filter((a) => list.some((q) => q.id === a.qId));
        return { screen: 'question', qId: asked.length ? asked[asked.length - 1].qId : list[0].id };
      }
    /* Camera is skipped when only one suits the game type, Controls when only one suits the camera and the type. */
    case 'controls':
      return camerasFor(lib, state.gameTypeKey).length > 1 ? { screen: 'camera' } : predecessor(dataset, { ...state, screen: 'camera' }, lib);
    /* How you win comes after Controls; it is skipped when only one condition suits. */
    case 'win':
      if (controlsFor((state.design || {}).camera, lib, state.gameTypeKey).length > 1) return { screen: 'controls' };
      return predecessor(dataset, { ...state, screen: 'controls' }, lib);
    case 'shape':
      if (winsFor(lib, state.gameTypeKey, state.design || {}).length > 1) return { screen: 'win' };
      return predecessor(dataset, { ...state, screen: 'win' }, lib);
    case 'brand':
      return { screen: 'shape' };
    case 'restriction':
      return { screen: 'brand' };
    case 'summary':
      return { screen: 'signoff' };
    /* Part 2 (2026-12-14): what we pictured, the feeling, references, the place, the look, the colours, keep and never,
     * How it looks and the style guide, each left out when it is not asked (lookChain). Back goes to the page before. */
    case 'pictured':
    case 'tone':
    case 'refs':
    case 'setting':
    case 'theme':
    case 'lookpick':
    case 'colours':
    case 'keepnever':
    case 'look':
    case 'styleguide': {
      const chain = lookChain(state, lib);
      const at = chain.indexOf(state.screen);
      if (at > 0) return { screen: chain[at - 1] };
      if (at < 0 && state.screen === 'colours') return { screen: 'lookpick' };
      return { screen: state.brandKey && state.brandKey !== 'original' ? 'restriction' : 'brand' };
    }
    /* The full style lists, opened from "Browse every style" on the look page. */
    case 'artfamily':
      return { screen: 'lookpick' };
    case 'artstyle':
      return { screen: 'artfamily' };
    case 'light':
    case 'characters':
    case 'buildworld':
    case 'menus':
    case 'hud':
    case 'hudcontents':
    case 'finish':
      return { screen: 'look' };
    case 'minimap':
      return { screen: 'hudcontents' };
    case 'name': {
      if (state.nameThen) return { screen: 'downloads' };
      const chain = lookChain(state, lib);
      return { screen: chain.length ? chain[chain.length - 1] : 'tone' };
    }
    case 'experience':
      return { screen: 'name' };
    case 'team':
      return { screen: 'experience' };
    case 'logic':
      return { screen: 'team' };
    case 'assets':
      return { screen: 'logic' };
    case 'business':
      return { screen: 'assets' };
    case 'starter':
      return { screen: 'assets' };
    case 'signoff':
      /* The document made at the end of the design walk goes back to its last page. */
      if (archOf(dataset) && state.design.route && state.design.route.v2 && state.design.route.v2.auto) return { screen: 'design', step: walkSteps(dataset, state).pop() };
      return { screen: lib && lib.worldLists ? 'starter' : 'assets' };
    case 'downloads':
      return { screen: 'signoff' };
    case 'walkthrough':
      if (state.stepIndex > 0) return { screen: 'walkthrough', stepIndex: state.stepIndex - 1 };
      return { screen: 'signoff' };
    default:
      return null;
  }
}

/**
 * The Part 2 pages that exist for this design, in order (design-record.js lookPages): what we pictured, the feeling,
 * references, the place, the look, the colours, keep and never, How it looks and the style guide. A real brand has no
 * style or colour pages; the project's depth leaves some out.
 */
export function lookChain(state, lib) {
  return lookPages(recordFromState(state), lib).map((p) => p.screen);
}

/** Load a saved game back into a session. Per v1, a saved game jumps straight to the summary. */
export function applySavedGame(state, record, dataset) {
  state.gameId = record.id;
  state.gameName = record.name;
  state.categoryKey = record.categoryKey || (dataset.gameTypes[record.gameTypeKey] || {}).category || null;
  state.gameTypeKey = record.gameTypeKey;
  state.brandKey = record.brandKey || dataset.defaultBrandId;
  state.previewBrandKey = state.brandKey;
  /* Keep only answers the target type still asks. A save that points at a now-different question
   * list must not resurrect stale answers, but the user is told how many were dropped rather than
   * finding out by comparing. */
  const asked = new Set(((dataset.gameTypes[state.gameTypeKey] || {}).questions || []).map((q) => q.id));
  const kept = (record.answers || []).filter((a) => asked.has(a.qId));
  state.answers = kept.map((a) => ({ ...a }));
  state.stepIndex = 0;
  /* The rest of the design record, for games saved since the record existed. Older saves have none and
   * are taken through the screens that fill it. */
  const saved = record.design || {};
  state.design = { ...createDesign(), ...saved, confirmed: { ...createDesign().confirmed, ...(saved.confirmed || {}) } };
  /* A team or time in a game saved before they had best guesses was the creator's own pick: keep it as chosen. */
  for (const field of ['team', 'timeAvailable']) {
    if (saved[field] && (saved.confirmed || {})[field] === undefined) state.design.confirmed[field] = true;
  }
  if (record.name) state.design.nameAsked = true;
  /* A game saved with the old single AI answer: carried over as the logic and assets answers that replaced it. */
  migrateAiUse(state.design);
  /* A game saved before the win condition page: its answer to Tycoon's retired question carries over. */
  if (!state.design.win) state.design.win = winFromAnswers(dataset, state.gameTypeKey, kept) || null;
  syncWinAnswer(dataset, state);
  if (saved.experienceLevel) {
    state.experienceLevel = saved.experienceLevel;
    state.experienceChosen = true;
  }
  return { droppedAnswers: Math.max(0, (record.answers || []).length - kept.length) };
}

/** A save that names a game type which is now a draft still loads — with a note, not in silence. */
export function savedGameNotice(dataset, record) {
  const type = dataset.gameTypes[record.gameTypeKey];
  if (!type) {
    return { tone: 'warn', text: `"${record.name}" was saved against a game type that no longer exists.` };
  }
  if (type.status === 'draft') {
    return {
      tone: 'info',
      text: `"${record.name}" uses ${type.label}, which is still a draft — its device list comes from the ${type.category} baseline.`
    };
  }
  return null;
}
