/**
 * design-record.js - the one record every way into Forge fills, and the rules for when it is complete.
 *
 * The questions, the randomiser and the AI chat all end in the same game design document. They get there
 * by filling this record (support/gdd-design-record.md, section 3); the GDD is built from the record
 * alone, so two people who reach the same game by different tools get the same document.
 *
 * Pure functions, no DOM: the guide, the randomiser page, the chat page, the server and the tests all
 * share them.
 */

import { looksLikeRoute } from './route/apply.js';
import { cameraForView } from './route/topics.js';
import { RATINGS, ratingId, ratingLabel } from './age-rating.js';
import { PURPOSES, TIMELINES, DEPTHS, skipsScreen, timelineOf } from './project-scope.js';
import { BASE_IDS, SOURCE_IDS } from './assets-plan.js';
import { parseOwn, parseMade } from './style/palette-logic.js';
import { letteringById } from './lettering.js';
import { worldOf, settingById, themeById, themeList, swapList } from './world-lists.js';
import { applyLookDefaults, badLookValues, familiesFor, stylesIn, lookEntry, looksOf, LOOK_FIELDS, hudList } from './design-looks.js';

/** The fields, in the record's own order. `answers` is `[{ qId, optionValue }]`. */
export function emptyRecord() {
  return {
    /** The gameplay question route's answers (route/engine.js newState): what players do, how many, what age, the setup,
     *  what else is in it, structure, progress, playing together, session length and the rules (2026-12-07). Null for a
     *  design that did not come through the route (the randomiser, the chat, an older link or save). */
    route: null,
    gameTypeKey: null,
    brandKey: null,
    brandRulesAccepted: false,
    answers: [],
    players: null,
    playerCount: null,
    world: null,
    session: null,
    /** How the camera sees the player, and how the player controls the game (VALUE_LABELS camera and controls),
     *  asked after the game type's questions (2026-12-06). */
    camera: null,
    controls: null,
    /** How the game is won (VALUE_LABELS.win), asked after Controls (2026-12-06). */
    win: null,
    /** The creator's own description of the game (the first thing the AI chat asks for) and the content limits the creator
     *  named: age band, scariness, violence, flashing (VALUE_LABELS ageBand, scare, violence, flashing), and how players
     *  progress (a comma-separated list of VALUE_LABELS.progress ids). Added 2026-12-07 so the chat and the guide fill the
     *  same fields; each is null until said. The route's own answers (route.age, route.q) count when these are empty. */
    desc: '',
    /** The games it plays most like, for how they play only (two-boxes.js, 2026-12-28). */
    playsLike: '',
    /** Where it is set and who the player is, in the creator's words, and everyone else in it (world-words.js, 2026-12-28). */
    worldText: '',
    playText: '',
    castText: '',
    ageBand: null,
    scare: null,
    violence: null,
    flashing: null,
    progress: null,
    /** The business case (public/js/business/engine.js): audience, what is different, description and pitch, similar games,
     *  how the game earns, risks. Null until one is made. */
    business: null,
    /** Which fields the creator said or corrected themselves ({ [field]: true }), as against the ones that are a guess. */
    sure: {},
    setting: null,
    /** The creator's own words for the setting, when they chose "Describe your own" (setting 'your-own'). */
    settingText: '',
    /** The tested lists (world-lists.js, 2026-12-21): the setting (one of 50), what the game is about (one or two of 65 themes,
     *  comma-joined) and the starter pack's swaps ("old>new" item ids, comma-joined, at most five). `setting` above stays the
     *  Forge place where one place is the whole setting. */
    worldSetting: null,
    themes: '',
    starterSwaps: '',
    tone: null,
    /** How it looks (design-looks.js, public/data/library/looks.json), Part 2 of the guide (2026-12-06). hudContents is a
     *  comma-separated list of HUD element ids. A real brand sets the style, colours and characters itself. */
    artFamily: null,
    artStyle: null,
    palette: null,
    light: null,
    fog: null,
    outfit: null,
    characters: null,
    worldBuild: null,
    menus: null,
    hudAmount: null,
    hudContents: null,
    minimap: null,
    paletteOwn: null,
    paletteMade: null,
    /** The lettering picked on the Colours page (lettering.js), 2026-12-28. */
    lettering: null,
    finish: null,
    /** The creator's own direction for the look (look-direction.js, 2026-12-14, the design council): the feeling in their
     *  words, references (anything, each with what to borrow and what to leave), what makes it theirs, their own look in
     *  words, what it must keep and must never be. `fromDesc` says which answers came from "Describe your game" ('said' or
     *  'guess'); `lookHints` the style, colours and light the description pointed at. */
    feelText: '',
    refs: [],
    signature: '',
    lookText: '',
    keep: '',
    never: '',
    fromDesc: {},
    lookHints: {},
    /** How the titles they named really look (look-brief.js), or null. */
    lookBrief: null,
    /** Their own version of it, written on the world page (art-style.js), or null. */
    artText: null,
    name: '',
    experienceLevel: null,
    /** The project scope, asked first (2026-12-10, project-scope.js): why it is being made, how long there is, and the
     *  depth the guide and the document go to. The team is `team` below. */
    purpose: null,
    timeline: null,
    depth: null,
    team: null,
    timeAvailable: null,
    /** How the creator means to program the game logic (VALUE_LABELS.logicBy) and to make the assets
     *  (VALUE_LABELS.assetsBy), asked on "About you" (2026-12-06). They replaced the one flat "How much AI" question. */
    logicBy: null,
    assetsBy: null,
    /** The assets plan (assets-plan.js): what to use for the initial build. assetBase is null or a placeholder id; assetSources is comma-joined source ids. assetsBy above is derived from it. */
    assetBase: null,
    assetSources: null,
    /** Which of the defaulted choices the creator has actually seen and accepted (team and timeAvailable: chosen
     *  on the sign-off page, "Not given" included, so a best guess never replaces it). */
    confirmed: {
      shape: false, camera: false, controls: false, win: false, tone: false, team: false, teamFromPurpose: false, timeline: false, depth: false, timeAvailable: false, logicBy: false, assetsBy: false,
      /* The look pages the creator has been through or picked on: artFamily, artStyle, palette (the colours page) and look
       * (the How it looks page), then each field picked on its own page. */
      artFamily: false, artStyle: false, palette: false, look: false, light: false, fog: false, outfit: false, characters: false,
      worldBuild: false, menus: false, hudAmount: false, hudContents: false, minimap: false, finish: false,
      /* The look direction pages (2026-12-14): what we pictured, references, the three looks, keep and never, the style guide. */
      pictured: false, refs: false, lookPick: false, keepNever: false, styleGuide: false,
      /* The setting and theme pages and the starter pack (2026-12-21): picked on their page or ticked on the review screen. */
      setting: false, theme: false, starter: false
    },
    /** Which tool started the record: guided, randomiser or chat. */
    source: 'guided',
    /**
     * The randomiser game type a spin landed on, when that matters: several share one catalogue type (Prop
     * Hunt and Hide and Seek are both party_prop_hunt) but each has its own island names (island-names.js).
     */
    reelType: null
  };
}

/** The group (setting-groups.json) a setting belongs to, or null. */
export function settingGroupOf(lib, settingId) {
  return (lib && lib.settingGroups || []).find((g) => g.settings.some((s) => s.id === settingId)) || null;
}

/* ------------------------------------------------------------------------------------------------ */
/* The fixed values and how they read                                                                */
/* ------------------------------------------------------------------------------------------------ */

export const SHAPE_FIELDS = ['players', 'playerCount', 'world', 'session'];

/**
 * Camera and controls (2026-12-06, Edward: "we're going to need to decide the camera view ... then we're going to
 * need controls"). Each has its own page after the game type's questions, and both are two more cards on How it
 * plays. "No player character" is a camera, since without a character there is nothing for a camera to follow.
 */
export const PLAY_FIELDS = ['camera', 'controls', 'win'];

/** What a win condition hides for one player, and for a game played together against the game. */
const WIN_HIDDEN_SOLO = ['last-standing', 'most-rounds', 'take-objective', 'each-side'];
const WIN_HIDDEN_COOP = ['last-standing', 'most-rounds', 'each-side'];

const winRule = (lib, gameTypeKey) => (gameTypeKey && lib && lib.winConditions && lib.winConditions.types && lib.winConditions.types[gameTypeKey]) || null;

/**
 * The win conditions that suit a game type (win-conditions.json, drafted), narrowed by the players: one player or a
 * game played together against the game has no one to beat, so the beat-the-others choices drop out. "No win, it goes
 * on forever" is always there, and the list is never empty. Without a library or a type, every condition.
 */
export function winsFor(lib = null, gameTypeKey = null, record = {}) {
  const all = Object.keys(VALUE_LABELS.win);
  const rule = winRule(lib, gameTypeKey);
  if (!rule) return all;
  const list = rule.allowed.filter((id) => all.includes(id));
  if (!list.includes('no-win')) list.push('no-win');
  const solo = record.players === 'on-your-own' || String(record.playerCount) === '1';
  const hide = solo ? WIN_HIDDEN_SOLO : record.players === 'together-against-the-game' ? WIN_HIDDEN_COOP : [];
  const out = list.filter((id) => !hide.includes(id));
  return out.length ? out : ['no-win'];
}

/**
 * The best guess: the type's own, but each side's own way for a few against many, no win for "As long as you like", and
 * the course's finish or the clock for a course, whenever those suit the type.
 */
export function winGuess(lib = null, gameTypeKey = null, record = {}) {
  const rule = winRule(lib, gameTypeKey);
  const list = winsFor(lib, gameTypeKey, record);
  if (!rule) return list[0];
  let guess = rule.win;
  if (record.players === 'a-few-against-many' && list.includes('each-side')) guess = 'each-side';
  if (record.world === 'a-course' && !['reach-finish', 'beat-clock'].includes(guess)) guess = ['reach-finish', 'beat-clock'].find((id) => list.includes(id)) || guess;
  if (record.session === 'as-long-as-you-like') guess = 'no-win';
  return list.includes(guess) ? guess : list[0];
}

/** Keep the win condition suiting the game and the players: the value if it does, else the best guess. */
export function fitWin(win, lib = null, gameTypeKey = null, record = {}) {
  const list = winsFor(lib, gameTypeKey, record);
  return list.includes(win) ? win : winGuess(lib, gameTypeKey, record);
}

/**
 * Which controls fit each camera. A side-scroller is left, right and jump or an auto-runner; with no player character
 * the game is played through its UI, so the Controls page has nothing to ask and is skipped.
 */
export const CONTROLS_FOR_CAMERA = {
  'first-person': ['move-and-look', 'auto-run', 'drive'],
  'over-the-shoulder': ['move-and-look', 'click-to-move', 'auto-run', 'drive'],
  'top-down': ['move-and-look', 'click-to-move', 'drive', 'ui-only'],
  isometric: ['move-and-look', 'click-to-move', 'ui-only'],
  'side-on': ['left-right-jump', 'auto-run'],
  fixed: ['move-and-look', 'click-to-move', 'ui-only'],
  'no-character': ['ui-only']
};

/**
 * Which cameras and controls suit each game type (2026-12-06, Edward: "go through all the games and have a logic of
 * ones that will suit ... an auto runner and a drive or a fly wouldn't really suit" a tycoon). play-defaults.json
 * gives every type allowedCameras and allowedControls, drafted. The Controls page offers the controls that fit the
 * camera AND suit the game type; if a type's list would leave none for a camera, the camera's own list is used, so
 * there is always something to pick. Without a library or a game type, only the camera decides, as before.
 */
const playRule = (lib, gameTypeKey) => (gameTypeKey && lib && lib.playDefaults && lib.playDefaults[gameTypeKey]) || {};

/** The cameras that suit a game type, in the Camera page's order. Every camera when the type has no list. */
export function camerasFor(lib = null, gameTypeKey = null) {
  const all = Object.keys(VALUE_LABELS.camera);
  const allowed = playRule(lib, gameTypeKey).allowedCameras;
  const suit = Array.isArray(allowed) ? all.filter((c) => allowed.includes(c)) : [];
  return suit.length ? suit : all;
}

/** The controls that fit a camera (and suit the game type, given one), in the Controls page's order. */
export function controlsFor(camera, lib = null, gameTypeKey = null) {
  const fits = CONTROLS_FOR_CAMERA[camera] || Object.keys(VALUE_LABELS.controls);
  const allowed = playRule(lib, gameTypeKey).allowedControls;
  if (!Array.isArray(allowed)) return fits;
  const both = fits.filter((c) => allowed.includes(c));
  return both.length ? both : fits;
}

/** Keep the camera suiting the game type: the value if it suits, else the best guess if that does, else the first. */
export function fitCamera(camera, guess = null, lib = null, gameTypeKey = null) {
  const suit = camerasFor(lib, gameTypeKey);
  if (suit.includes(camera)) return camera;
  return suit.includes(guess) ? guess : suit[0];
}

/**
 * Is this the view on "Here's your game"? The game type behind a design is only the closest one (2026-12-29): a dating game told in still
 * pictures is not seen over the shoulder because the nearest type is.
 */
function seenThatWay(record) {
  const view = (((record.route || {}).v2 || {}).answers || {}).view;
  return Boolean(record.camera) && cameraForView(Array.isArray(view) ? view[0] : view) === record.camera;
}

/** Keep the controls fitting the camera: the value if it fits, else the best guess if that fits, else the first. */
export function fitControls(camera, controls, guess = null, lib = null, gameTypeKey = null) {
  const fits = controlsFor(camera, lib, gameTypeKey);
  if (fits.includes(controls)) return controls;
  return fits.includes(guess) ? guess : fits[0];
}

/** Display labels for the record's fixed values (the slugs live in public/data/library/recipes.json). */
export const VALUE_LABELS = {
  verb: {
    fighting: 'Fighting', 'getting-through': 'Getting through', hiding: 'Hiding', hunting: 'Hunting', solving: 'Solving',
    surviving: 'Surviving', building: 'Building', collecting: 'Collecting', defending: 'Defending', scoring: 'Scoring',
    exploring: 'Exploring', sneaking: 'Sneaking', 'hanging-out': 'Hanging out'
  },
  players: {
    'teams-against-each-other': 'Teams against each other', 'everyone-for-themselves': 'Everyone for themselves',
    'a-few-against-many': 'A few against many', 'together-against-the-game': 'Together against the game', 'on-your-own': 'On your own'
  },
  playerCount: { 1: 'One player', '2-4': '2–4 players', '5-10': '5–10 players', '10-20': '10–20 players', '20-50': '20–50 players' },
  world: {
    'one-arena': 'One arena', 'a-course': 'A course', 'a-tower': 'A tower', 'rooms-and-corridors': 'Rooms and corridors',
    'a-hub-with-branches': 'A hub with branches', 'a-big-open-space': 'A big open space'
  },
  camera: {
    'first-person': 'First person', 'over-the-shoulder': 'Over the shoulder', 'top-down': 'Top-down', isometric: 'Isometric',
    'side-on': 'Side-scroller', fixed: 'Fixed camera', 'no-character': 'No player character'
  },
  controls: {
    'move-and-look': 'Move and look', 'click-to-move': 'Click to move', 'left-right-jump': 'Left, right, jump',
    'auto-run': 'Auto-runner', drive: 'Drive or fly', 'ui-only': 'UI only'
  },
  win: {
    'last-standing': 'Last one standing', 'first-to-score': 'First to a score', 'most-points': 'Most points when time runs out',
    'most-rounds': 'Win the most rounds', 'take-objective': 'Take the objective', 'reach-finish': 'Reach the finish',
    'beat-clock': 'Beat the clock', escape: 'Escape', survive: 'Survive to the end', defend: 'Defend it to the end',
    'complete-objectives': 'Complete every objective', 'beat-boss': 'Beat the boss', 'solve-it': 'Solve it',
    'collect-all': 'Collect everything', 'reach-target': 'Reach a target', 'each-side': 'Each side wins its own way',
    'no-win': 'No win, it goes on forever'
  },
  session: {
    'under-5-minutes': 'Under 5 minutes', '5-15-minutes': '5–15 minutes', '15-45-minutes': '15–45 minutes',
    'longer-than-that': '1 hour plus', 'as-long-as-you-like': 'As long as you like'
  },
  /* The age band, content limits and progression the route and the chat share (route-data.js AGES, SCARE, VIOLENCE, PROGRESS). */
  /* The target age rating (2026-12-10, age-rating.js). The field keeps its name; an old age group is read as its nearest rating. */
  ageBand: Object.fromEntries(RATINGS.map((r) => [r.id, ratingLabel(r.id)])),
  scare: {
    cosy: 'Cosy-spooky: mystery and odd noises', spooky: 'Spooky: shadows and tension, nothing violent', tense: 'Tense chases, no gore',
    scary: 'Scary: jump scares, little blood', intense: 'Intense horror: gore allowed'
  },
  violence: { cartoon: 'Cartoon: nobody gets hurt', action: 'Action: weapons, no blood', realistic: 'Serious: some blood', graphic: 'Graphic: blood and gore' },
  flashing: { yes: 'Has flashing or strobing effects', no: 'No flashing or strobing' },
  progress: {
    loot: 'Find weapons, gear and pickups', unlock: 'Unlock new areas', stronger: 'Get stronger or richer', build: 'Build and grow something',
    collect: 'Collect or unlock things', chapters: 'The story moves in chapters', keep: 'Progress is saved between visits',
    random: 'Different each run', none: 'Nothing carries over'
  },
  experienceLevel: { beginner: 'Complete beginner', some: 'Some experience', experienced: 'Experienced', expert: 'Expert' },
  /* Just me or a team (2026-12-10): '4-or-more' is an older design's team, read as a team and no longer offered (TEAM_CHOICES). */
  team: { solo: 'Just me', '2-3': 'A team', '4-or-more': 'A team' },
  /* The project scope (2026-12-10, project-scope.js). */
  purpose: Object.fromEntries(PURPOSES.map((p) => [p.id, p.label])),
  timeline: Object.fromEntries(TIMELINES.map((t) => [t.id, t.label])),
  depth: Object.fromEntries(DEPTHS.map((d) => [d.id, d.label])),
  timeAvailable: { 'a-weekend': 'A weekend', 'a-few-weeks': 'A few weeks', longer: 'Longer' },
  /* "How do you want to program the game logic?" (2026-12-06, Edward: devices, Verse, MCP, AI, or a mix of AI and
   * your own code): the no-AI choices first. */
  logicBy: { devices: 'Devices only', verse: 'Verse myself', mcp: 'MCP helps me', ai: 'AI writes it', mix: 'AI and my own code' },
  /* "How do you want to create the assets?": Fortnite and Epic's own, bought or imported, the two together, AI, or AI
   * with the Fortnite brand. */
  assetsBy: { fortnite: 'Fortnite and Epic', bought: 'Buy or import', 'fortnite-plus': 'Fortnite plus bought', ai: 'AI creates them', 'mix-ai': 'AI and Fortnite mix' }
};

/**
 * The old single AI answer (aiUse, until 2026-12-06) as the two answers that replaced it. Only what the old answer said
 * is carried over as chosen (`confirmed`); the other side starts as a best guess, so that screen still asks. "No AI"
 * said nothing about devices or Verse, or about bought assets, so neither side is carried as chosen.
 */
export const LEGACY_AI_USE = {
  none: { logicBy: 'devices', assetsBy: 'fortnite', confirm: [] },
  'mcp-code': { logicBy: 'mcp', assetsBy: null, confirm: ['logicBy'] },
  'art-only': { logicBy: null, assetsBy: 'ai', confirm: ['assetsBy'] },
  everything: { logicBy: 'ai', assetsBy: 'ai', confirm: ['logicBy', 'assetsBy'] }
};

/** Move an old record's aiUse (and its confirmed flag) onto logicBy and assetsBy, without overwriting a new answer. */
export function migrateAiUse(record) {
  if (!record || !Object.hasOwn(record, 'aiUse')) return record;
  const old = LEGACY_AI_USE[record.aiUse];
  const wasAsked = record.confirmed && record.confirmed.aiUse;
  if (old) {
    for (const field of ['logicBy', 'assetsBy']) {
      if (!record[field] && old[field]) record[field] = old[field];
      if (wasAsked && old.confirm.includes(field)) record.confirmed[field] = true;
    }
  }
  delete record.aiUse;
  if (record.confirmed) delete record.confirmed.aiUse;
  return record;
}

/** What each shape field asks, for the confirm screen and the chat panel. */
export const FIELD_LABELS = {
  gameTypeKey: 'Game type', brandKey: 'Brand', setting: 'Setting', tone: 'Tone', players: 'Who plays against whom',
  playerCount: 'How many players', world: 'The shape of the world', session: 'How long a session lasts',
  camera: 'Camera', controls: 'Controls', win: 'How you win',
  experienceLevel: 'Your UEFN experience', name: 'Game name', team: 'Who is building it', timeAvailable: 'Time available',
  purpose: 'Why it is being made', timeline: 'How long there is', depth: 'How deep the design goes',
  logicBy: 'Game logic', assetsBy: 'Assets'
};

export const valueLabel = (field, value) => (VALUE_LABELS[field] && VALUE_LABELS[field][value]) || value || '';

/* ------------------------------------------------------------------------------------------------ */
/* What a creator may choose: only what the library has reviewed content for                         */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The ids a creator may be offered (library decision 4: reviewed entries only; dev mode sees drafts).
 * A game type also has to exist in the guide's catalogue, since its questions and devices come from there.
 */
export function offeredIds(lib, { devMode = false, dataset = null } = {}) {
  const ids = (kind) =>
    new Set(Object.values(lib[kind] || {}).filter((e) => (devMode || e.status === 'reviewed') && e.source !== 'drafted').map((e) => e.id));
  const gameTypes = ids('gameType');
  if (dataset) for (const key of [...gameTypes]) if (!dataset.gameTypes[key]) gameTypes.delete(key);
  /* `settings` is what the randomiser may spin and stays as it was: reviewed entries (drafts too in dev mode), never
   * the drafted ones the setting list added. The guide's own list, `settingChoices`, is every setting in the
   * groups (setting-groups.json) that has an entry, reviewed or drafted, plus "Not sure yet" and "Describe your own". */
  const settingChoices = new Set(
    (lib.settingGroups || []).flatMap((g) => g.settings.map((s) => s.id)).concat(['not-sure-yet', 'your-own']).filter((id) => (lib.setting || {})[id])
  );
  /* Tones the same way: `tones` is the randomiser's (reviewed only, as before); `toneChoices` is the guide's and the AI
   * chat's, every tone in the five families (tone-families.json) that has an entry, the drafted ones included. A
   * library with no families falls back to the reviewed tones. */
  const families = lib.toneFamilies || [];
  const toneChoices = families.length
    ? new Set(families.flatMap((f) => f.tones).filter((id) => (lib.tone || {})[id]))
    : ids('tone');
  return { gameTypes, settings: ids('setting'), settingChoices, brands: ids('brand'), tones: ids('tone'), toneChoices, worlds: ids('world'), players: ids('players') };
}

/* ------------------------------------------------------------------------------------------------ */
/* Defaults, completeness and the next step                                                          */
/* ------------------------------------------------------------------------------------------------ */

/**
 * A game type's usual shape and tone: the reviewed library entry's defaults, or, for a type not reviewed yet, the
 * draft defaults inferred from its name and category (inferred-defaults.json; `inferred: true` says which).
 * Null when there are neither.
 */
export function typeDefaults(lib, gameTypeKey) {
  if (!lib || !gameTypeKey) return null;
  const type = (lib.gameType || {})[gameTypeKey];
  const draft = (lib.inferredDefaults || {})[gameTypeKey];
  const base = type ? type.parts.defaults || {} : draft ? { ...draft.defaults, inferred: true } : null;
  if (!base) return null;
  /* Camera and controls are drafted for every type (play-defaults.json), reviewed or not, so they are always a
   * best guess (`playGuess`) until the library reviews them. */
  const play = (lib.playDefaults || {})[gameTypeKey];
  const win = (winRule(lib, gameTypeKey) || {}).win;
  return play ? { camera: play.camera, controls: play.controls, ...(win ? { win } : {}), ...base, playGuess: true } : base;
}

/**
 * Fill every empty shape field, and the tone, from the game type's defaults. Values already set are kept,
 * so a choice the creator made (or the randomiser spun) is never overwritten.
 */
export function applyDefaults(record, lib) {
  const d = typeDefaults(lib, record.gameTypeKey);
  if (!d) return record;
  for (const field of SHAPE_FIELDS) if (!record[field] && d[field]) record[field] = d[field];
  if (!record.tone && d.tone) record.tone = d.tone;
  /* A camera or controls that do not suit the game type (one switched since) give way to ones that do. */
  if ((record.camera || d.camera) && !seenThatWay(record)) record.camera = fitCamera(record.camera || d.camera, d.camera, lib, record.gameTypeKey);
  if (record.camera) record.controls = fitControls(record.camera, record.controls, d.controls, lib, record.gameTypeKey);
  /* How it is won suits the type and the players (one player has no one to beat). */
  if (winRule(lib, record.gameTypeKey)) record.win = fitWin(record.win, lib, record.gameTypeKey, record);
  /* How it looks follows from all of the above (design-looks.js). */
  applyLookDefaults(record, lib);
  return record;
}

/* ------------------------------------------------------------------------------------------------ */
/* "Who is building it" and "Time available": best guesses until the creator picks                   */
/* ------------------------------------------------------------------------------------------------ */

export const PROFILE_FIELDS = ['team', 'timeAvailable', 'logicBy', 'assetsBy'];

/** Who the guide assumes is building, until told otherwise: one creator. Most people using it build alone. */
export const DEFAULT_TEAM = 'solo';

/**
 * How the guide assumes the game logic is made until told, per game type and experience: devices for a beginner, a
 * small or a medium game; Verse for an experienced or expert creator, or a large game that is not for a beginner. AI is
 * never the guess: the creator opts in.
 */
export function guessLogicBy(lib, record) {
  const level = record.experienceLevel;
  if (level === 'experienced' || level === 'expert') return 'verse';
  if (level !== 'beginner' && typeScope(lib, record.gameTypeKey) === 'large') return 'verse';
  return 'devices';
}

/** The assets guess: Fortnite and Epic's own, with some bought for a large game (more art to fill). A real brand's game uses the brand. */
export function guessAssetsBy(lib, record) {
  if (isRealBrand(record.brandKey)) return 'fortnite';
  return typeScope(lib, record.gameTypeKey) === 'large' ? 'fortnite-plus' : 'fortnite';
}

/** A game type's rough size (small, medium or large): the reviewed entry's, or the draft inferred for it. */
export function typeScope(lib, gameTypeKey) {
  if (!lib || !gameTypeKey) return null;
  const type = (lib.gameType || {})[gameTypeKey];
  if (type && type.parts.scope) return type.parts.scope;
  const draft = (lib.inferredDefaults || {})[gameTypeKey];
  return (draft && draft.scope) || null;
}

/**
 * The best-guess team and time for a record. Time comes from the same rule as the document's "Rough size"
 * (recipes.json scopeRule: the game type's size, plus a point each for a big lobby, a complete beginner and building
 * alone), so the two never disagree. Empty when the game type has no size.
 */
export function profileDefaults(lib, record) {
  const scope = typeScope(lib, record.gameTypeKey);
  const rule = lib && lib.recipes && lib.recipes.scopeRule;
  const logicBy = guessLogicBy(lib, record);
  const assetsBy = guessAssetsBy(lib, record);
  if (!scope || !rule) return { logicBy, assetsBy };
  const team = record.team || DEFAULT_TEAM;
  const sized = { ...record, team };
  let points = rule.base[scope] || 0;
  for (const add of rule.add) if (sized[add.field] === add.equals) points += add.points;
  const band = rule.bands.find((b) => points <= b.upTo);
  const timeAvailable = band ? Object.keys(VALUE_LABELS.timeAvailable).find((id) => VALUE_LABELS.timeAvailable[id] === band.label) : null;
  return { team: DEFAULT_TEAM, timeAvailable: timeAvailable || null, logicBy, assetsBy };
}

/**
 * Team and time, where the creator has not chosen, are the best guess for the game as it stands now, so a guess
 * follows a change of game type, lobby size, experience or team. Whatever the creator chose stays, "Not given"
 * included.
 */
export function applyProfileDefaults(record, lib) {
  const confirmed = record.confirmed || {};
  const guess = profileDefaults(lib, { ...record, team: confirmed.team ? record.team : null });
  for (const field of PROFILE_FIELDS) if (!confirmed[field] && guess[field]) record[field] = guess[field];
  return record;
}

/**
 * The questions the chosen game type asks, from the guide's catalogue. A question the win condition page now answers
 * (Tycoon's "How does a player win?", marked answered_by "win" in the catalogue) is not asked: see derivedAnswers.
 */
export function typeQuestions(dataset, record) {
  return rawQuestions(dataset, record.gameTypeKey).filter((q) => !q.answered_by);
}

/** Every question of a game type, those the win condition page answers included. */
export function rawQuestions(dataset, gameTypeKey) {
  const type = gameTypeKey && dataset.gameTypes[gameTypeKey];
  return (type && type.questions) || [];
}

/**
 * The answers the win condition stands in for: a question marked answered_by "win" has options carrying a `win` id, and
 * the record's win picks the option (Tycoon: reach a target = a goal, most points = the time limit, no win = endless).
 * Returns [{ qId, optionValue }].
 */
export function derivedAnswers(dataset, record) {
  const out = [];
  for (const q of rawQuestions(dataset, record.gameTypeKey)) {
    if (q.answered_by !== 'win' || !record.win) continue;
    const option = (q.options || []).find((o) => o.win === record.win);
    if (option) out.push({ qId: q.id, optionValue: option.value });
  }
  return out;
}

/** The win condition an old answer to a retired question carries over to (a saved game or link from before the page). */
export function winFromAnswers(dataset, gameTypeKey, answers) {
  for (const q of rawQuestions(dataset, gameTypeKey)) {
    if (q.answered_by !== 'win') continue;
    const a = (answers || []).find((x) => x.qId === q.id);
    const option = a && (q.options || []).find((o) => o.value === a.optionValue);
    if (option && option.win) return option.win;
  }
  return null;
}

export const isRealBrand = (brandKey) => Boolean(brandKey && brandKey !== 'original');

/**
 * Every required field still missing, in the order the guided flow asks for them. Each item names the
 * screen that fills it, so the next step is simply the first item.
 */
export function missingSteps(record, dataset, lib = null) {
  const out = [];
  if (!record.gameTypeKey || !dataset.gameTypes[record.gameTypeKey]) {
    /* A design with a category but no type (an older link) goes to the type list; everything else starts at the route. */
    out.push({ field: 'gameTypeKey', screen: record.categoryKey ? 'gametype' : 'route' });
    return out;
  }
  for (const q of typeQuestions(dataset, record)) {
    if (!record.answers.some((a) => a.qId === q.id)) out.push({ field: 'answers', qId: q.id, screen: 'question' });
  }
  /* Camera, then controls, each on its own page, unless How it plays was already confirmed (a chat that settled the
   * shape, a saved game): that page shows both as cards. Controls are skipped when only one fits the camera. */
  const c = record.confirmed;
  /* The project's depth (project-scope.js) leaves some pages out; their best guesses stand. */
  const asks = (screen) => !skipsScreen(record, screen);
  if (!c.shape && !c.camera && asks('camera') && camerasFor(lib, record.gameTypeKey).length > 1) out.push({ field: 'camera', screen: 'camera' });
  if (!c.shape && !c.controls && asks('controls') && controlsFor(record.camera, lib, record.gameTypeKey).length > 1) out.push({ field: 'controls', screen: 'controls' });
  /* How you win, after Controls (skipped when only one condition suits, or when the shape was already settled). */
  if (!c.shape && !c.win && winRule(lib, record.gameTypeKey) && winsFor(lib, record.gameTypeKey, record).length > 1) out.push({ field: 'win', screen: 'win' });
  if (!c.shape || SHAPE_FIELDS.some((f) => !record[f])) out.push({ field: 'shape', screen: 'shape' });
  if (!record.brandKey) out.push({ field: 'brandKey', screen: 'brand' });
  if (isRealBrand(record.brandKey) && !record.brandRulesAccepted) out.push({ field: 'brandRulesAccepted', screen: 'restriction' });
  /* Part 2, How it looks (2026-12-14, the design council's route): what we pictured from the description, the feeling,
   * references, the place, three looks to pick from, the colours, must keep and never, the detail cards, and the style
   * guide. A brand sets the style and colours itself; the project's depth leaves some pages out. */
  for (const page of lookPages(record, lib)) if (!page.done) out.push({ field: page.field, screen: page.screen });
  if (!record.experienceLevel) out.push({ field: 'experienceLevel', screen: 'experience' });
  return out;
}

/**
 * Part 2's pages for this design, in the order they are asked: [{ screen, field, done }]. A page the design does not ask
 * (a brand sets it, the depth leaves it out) is not in the list. The guide's Back follows the same order.
 */
export function lookPages(record, lib = null) {
  const c = record.confirmed || {};
  const asks = (screen) => !skipsScreen(record, screen);
  const brand = isRealBrand(record.brandKey);
  const pages = [];
  const add = (screen, field, done) => pages.push({ screen, field, done: Boolean(done) });
  if (record.desc && Object.keys(record.fromDesc || {}).length && asks('pictured')) add('pictured', 'pictured', c.pictured);
  /* 2026-12-21 (the tested lists, ArtStyles_QuestionFlow): where it is set, then what it is about, come first; each is skipped
   * when it was picked or ticked on the review screen. Colours are never asked: they stay a best-guess card on How it looks. */
  if (!brand) add('setting', 'setting', settingDone(record, lib));
  if (!brand && worldOf(lib)) add('theme', 'theme', c.theme);
  add('tone', 'tone', record.tone && c.tone);
  if (looksOf(lib) && !brand && asks('refs')) add('refs', 'refs', c.refs);
  if (looksOf(lib)) {
    if (!brand) {
      if (asks('lookpick')) add('lookpick', 'lookPick', c.lookPick || c.artStyle);
      const fixed = (lookEntry(lib, 'artStyle', record.artStyle) || {}).palette;
      if (!worldOf(lib) && asks('colours') && !fixed) add('colours', 'palette', c.palette);
    }
    if (asks('keepnever')) add('keepnever', 'keepNever', c.keepNever);
    if (asks('look')) add('look', 'look', c.look);
    if (asks('styleguide')) add('styleguide', 'styleGuide', c.styleGuide);
  }
  return pages;
}

/**
 * Is the setting settled: picked on its page or ticked on the review screen; a design from the randomiser or the chat keeps
 * the place it came with; without the tested lists, any place counts (as before). A described guess alone does not.
 */
export function settingDone(record, lib = null) {
  const c = record.confirmed || {};
  if (c.setting) return true;
  if (!worldOf(lib)) return Boolean(record.setting);
  return Boolean(record.setting && record.source && record.source !== 'guided');
}

/** The screen that fills the first missing field, or the sign-off page when nothing is missing. */
export function nextStep(record, dataset, lib = null) {
  const first = missingSteps(record, dataset, lib)[0];
  return first ? { screen: first.screen, qId: first.qId || null } : { screen: 'signoff' };
}

/** True when a GDD can be signed off: every required field set, and the game named. */
export function readyToSign(record, dataset, lib = null) {
  return missingSteps(record, dataset, lib).length === 0 && Boolean(String(record.name || '').trim());
}

/* ------------------------------------------------------------------------------------------------ */
/* Handing a record from one tool to another                                                         */
/* ------------------------------------------------------------------------------------------------ */

const SIMPLE = ['gameTypeKey', 'brandKey', 'players', 'playerCount', 'world', 'session', 'camera', 'controls', 'win', 'desc', 'playsLike', 'worldText', 'playText', 'castText', 'feelText', 'signature', 'lookText', 'keep', 'never', 'ageBand', 'scare', 'violence', 'flashing', 'progress', 'setting', 'settingText', 'worldSetting', 'themes', 'starterSwaps', 'tone', ...LOOK_FIELDS, 'paletteOwn', 'paletteMade', 'lettering', 'experienceLevel', 'purpose', 'timeline', 'depth', 'team', 'timeAvailable', 'logicBy', 'assetsBy', 'assetBase', 'assetSources', 'name', 'reelType', 'source'];

/**
 * The record as URL query parameters, so the randomiser and chat pages can hand over to the guide with a
 * plain link (index.html?<query>#/next). Only known fields are written.
 */
export function recordToQuery(record) {
  const params = new URLSearchParams();
  params.set('from', record.source || 'guided');
  for (const field of SIMPLE) if (field !== 'source' && record[field]) params.set(field, String(record[field]));
  if (record.answers && record.answers.length) params.set('answers', record.answers.map((a) => `${a.qId}:${a.optionValue}`).join(','));
  if (record.brandRulesAccepted) params.set('brandRulesAccepted', '1');
  if (looksLikeRoute(record.route)) params.set('route', JSON.stringify(record.route));
  const confirmed = Object.entries(record.confirmed || {}).filter(([, v]) => v).map(([k]) => k);
  if (confirmed.length) params.set('confirmed', confirmed.join(','));
  const sure = Object.entries(record.sure || {}).filter(([, v]) => v).map(([k]) => k);
  if (sure.length) params.set('sure', sure.join(','));
  if (record.business && typeof record.business === 'object') params.set('business', JSON.stringify(record.business));
  return params.toString();
}

/**
 * Read a record back from a query string, checking every value against the data so a stale or edited
 * link cannot put something into the record the app does not know. Unknown values are dropped and
 * reported in `ignored`.
 */
export function recordFromQuery(search, { dataset, lib }) {
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const record = emptyRecord();
  const ignored = [];
  if (!params.get('from')) return { record: null, ignored };
  record.source = ['guided', 'randomiser', 'chat'].includes(params.get('from')) ? params.get('from') : 'guided';
  const vocab = lib.recipes.vocab;
  const ok = {
    gameTypeKey: (v) => Boolean(dataset.gameTypes[v]),
    brandKey: (v) => v === 'original' || dataset.brands.some((b) => b.id === v),
    setting: (v) => Boolean((lib.setting || {})[v]),
    settingText: (v) => v.length <= 80,
    tone: (v) => Boolean((lib.tone || {})[v]),
    worldSetting: (v) => Boolean(settingById(lib, v)),
    themes: (v) => themeList(v).length <= 2 && themeList(v).every((id) => themeById(lib, id)),
    starterSwaps: (v) => v.length <= 400 && swapList(v).length === v.split(',').length,
    players: (v) => vocab.players.includes(v),
    playerCount: (v) => vocab.playerCount.includes(v),
    world: (v) => vocab.world.includes(v),
    session: (v) => vocab.session.includes(v),
    camera: (v) => Object.hasOwn(VALUE_LABELS.camera, v),
    controls: (v) => Object.hasOwn(VALUE_LABELS.controls, v),
    win: (v) => Object.hasOwn(VALUE_LABELS.win, v),
    experienceLevel: (v) => vocab.experienceLevel.includes(v),
    team: (v) => vocab.team.includes(v),
    timeAvailable: (v) => ['a-weekend', 'a-few-weeks', 'longer'].includes(v),
    logicBy: (v) => Object.hasOwn(VALUE_LABELS.logicBy, v),
    assetsBy: (v) => Object.hasOwn(VALUE_LABELS.assetsBy, v),
    assetBase: (v) => BASE_IDS.includes(v),
    assetSources: (v) => v.split(',').every((id) => SOURCE_IDS.includes(id)),
    paletteOwn: (v) => Boolean(parseOwn(v)),
    paletteMade: (v) => Boolean(parseMade(v)),
    lettering: (v) => Boolean(letteringById(v)),
    desc: (v) => v.length <= 1500,
    playsLike: (v) => v.length <= 600,
    worldText: (v) => v.length <= 600,
    playText: (v) => v.length <= 400,
    castText: (v) => v.length <= 300,
    feelText: (v) => v.length <= 400,
    signature: (v) => v.length <= 400,
    lookText: (v) => v.length <= 400,
    keep: (v) => v.length <= 400,
    never: (v) => v.length <= 400,
    ageBand: (v) => Boolean(ratingId(v)),
    purpose: (v) => Object.hasOwn(VALUE_LABELS.purpose, v),
    timeline: (v) => Boolean(timelineOf(v)),
    depth: (v) => Object.hasOwn(VALUE_LABELS.depth, v),
    scare: (v) => Object.hasOwn(VALUE_LABELS.scare, v),
    violence: (v) => Object.hasOwn(VALUE_LABELS.violence, v),
    flashing: (v) => Object.hasOwn(VALUE_LABELS.flashing, v),
    progress: (v) => v.split(',').every((id) => Object.hasOwn(VALUE_LABELS.progress, id)),
    name: (v) => v.length <= 60,
    reelType: (v) => v.length <= 40
  };
  for (const field of LOOK_FIELDS) ok[field] = field === 'hudContents' ? (v) => hudList(v).every((id) => lookEntry(lib, 'hudContents', id)) : (v) => Boolean(lookEntry(lib, field, v));
  for (const [field, check] of Object.entries(ok)) {
    const value = params.get(field);
    if (value === null || value === '') continue;
    if (check(value)) record[field] = field === 'ageBand' ? ratingId(value) : value;
    else ignored.push(`${field}=${value}`);
  }
  const questions = rawQuestions(dataset, record.gameTypeKey);
  for (const pair of (params.get('answers') || '').split(',').filter(Boolean)) {
    const [qId, optionValue] = pair.split(':');
    const q = questions.find((x) => x.id === qId);
    if (q && (q.options || []).some((o) => o.value === optionValue)) record.answers.push({ qId, optionValue });
    else ignored.push(`answer ${pair}`);
  }
  /* An old link's answer to a question the win condition page now asks carries over as the win condition. */
  const carried = winFromAnswers(dataset, record.gameTypeKey, record.answers);
  if (carried && !record.win) record.win = carried;
  const retired = new Set(questions.filter((q) => q.answered_by).map((q) => q.id));
  record.answers = record.answers.filter((a) => !retired.has(a.qId));
  /* The win condition has to suit the game type and the players. */
  if (record.win && record.gameTypeKey && !winsFor(lib, record.gameTypeKey, record).includes(record.win)) {
    ignored.push(`win=${record.win}`);
    record.win = null;
  }
  /* The route's answers: kept only as a plain object that names a real activity; the route itself drops any answer that no longer fits. */
  const routeText = params.get('route');
  if (routeText) {
    let parsed = null;
    try {
      parsed = JSON.parse(routeText);
    } catch {
      parsed = null;
    }
    if (looksLikeRoute(parsed)) record.route = parsed;
    else ignored.push('route');
  }
  /* The camera has to suit the game type or be the view the route settled, and the controls the camera and the game type. */
  if (record.camera && !camerasFor(lib, record.gameTypeKey).includes(record.camera) && !seenThatWay(record)) {
    ignored.push(`camera=${record.camera}`);
    record.camera = null;
  }
  if (record.controls && !controlsFor(record.camera, lib, record.gameTypeKey).includes(record.controls)) {
    ignored.push(`controls=${record.controls}`);
    record.controls = null;
  }
  record.brandRulesAccepted = params.get('brandRulesAccepted') === '1';
  const confirmedKeys = (params.get('confirmed') || '').split(',');
  for (const key of confirmedKeys) if (key in record.confirmed) record.confirmed[key] = true;
  for (const key of (params.get('sure') || '').split(',')) if (key && /^[A-Za-z]+$/.test(key)) record.sure[key] = true;
  const bizText = params.get('business');
  if (bizText) {
    let parsed = null;
    try {
      parsed = JSON.parse(bizText);
    } catch {
      parsed = null;
    }
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) record.business = parsed;
    else ignored.push('business');
  }
  /* A link from before the AI question was split (aiUse=...): carried over as the two answers that replaced it. */
  const oldAi = params.get('aiUse');
  if (oldAi) {
    if (Object.hasOwn(LEGACY_AI_USE, oldAi)) {
      record.aiUse = oldAi;
      record.confirmed.aiUse = confirmedKeys.includes('aiUse');
      migrateAiUse(record);
    } else ignored.push(`aiUse=${oldAi}`);
  }
  return { record, ignored };
}

/** The guide's answer shape ({ qId, qPrompt, optionValue, optionLabel }) for a record's answers. */
export function guideAnswers(dataset, record) {
  const questions = rawQuestions(dataset, record.gameTypeKey);
  /* A retired question's answer comes from the win condition, whatever an older record says. */
  const retired = new Set(questions.filter((q) => q.answered_by).map((q) => q.id));
  return record.answers
    .filter((a) => !retired.has(a.qId))
    .concat(derivedAnswers(dataset, { ...record, win: record.win || winFromAnswers(dataset, record.gameTypeKey, record.answers) }))
    .map((a) => {
      const q = questions.find((x) => x.id === a.qId);
      const o = q && (q.options || []).find((x) => x.value === a.optionValue);
      return q && o ? { qId: q.id, qPrompt: q.prompt, optionValue: o.value, optionLabel: o.label } : null;
    })
    .filter(Boolean);
}
