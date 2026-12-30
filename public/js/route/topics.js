/**
 * One question per topic (2026-12-16, Edward: "I feel like I have already answered this question. We need to make sure we
 * don't have duplicate questions.").
 *
 * The guide asks from three places: the design questions v2 (public/data/architecture/questions.json: 60 core questions
 * and 23 genre packs), the pages of the design record (Camera, Controls, How you win, How it plays; design-record.js) and
 * the route's own steps. Several of them are about the same thing. This file names the topic each live question belongs to
 * and, where two of them share one, which follows which: the later one is pre-filled from the earlier answer and skipped
 * (or, when only a detail is added, kept and says so). tests/question-topics.test.mjs fails when a live question has no
 * topic or two share one without a declared relation, so a duplicate cannot be added by accident.
 *
 * Sources are written 'v2:<key>' (core, or '<pack>.<key>' for a pack question), 'record:<field>' (design-record page) and
 * 'route:<step>'. Questions the guide never asks (GUIDE_SKIP, or answered by the route) are listed as `unasked`.
 */

/** The design record's camera for each v2 "How do you look at the game?" answer. VR looks through the character's eyes. */
export const CAMERA_FOR_VIEW = {
  side: 'side-on',
  'top-down': 'top-down',
  isometric: 'isometric',
  'third-person': 'over-the-shoulder',
  'first-person': 'first-person',
  vr: 'first-person',
  'fixed-screen': 'fixed'
};

/** The v2 view answer for a design-record camera (the reverse, so a camera picked later is the answer on the saved plan). */
export const VIEW_FOR_CAMERA = {
  'side-on': 'side',
  'top-down': 'top-down',
  isometric: 'isometric',
  'over-the-shoulder': 'third-person',
  'first-person': 'first-person',
  fixed: 'fixed-screen'
};

/** The design record's world shape for each v2 "What is the world made of?" answer (only where they mean the same). */
export const WORLD_FOR_SHAPE = {
  screen: 'one-arena',
  arena: 'one-arena',
  track: 'a-course',
  lanes: 'a-course',
  levels: 'a-course',
  branching: 'a-hub-with-branches',
  hub: 'a-hub-with-branches',
  connected: 'a-big-open-space',
  open: 'a-big-open-space',
  shared: 'a-big-open-space'
};

/**
 * Every topic the guide asks about. `asks` lists where it is asked, in the order a creator meets them; `follows` says the
 * later source takes its answer from the earlier one and is not asked again; `adds` says what a source that stays adds.
 * verdict: 'one' (one source only), 'skip' (a later question is pre-filled and skipped), 'detail' (kept: it adds real
 * detail), 'borderline' (kept for now, flagged for the owner).
 */
export const TOPICS = [
  { topic: 'camera-view', label: 'Camera and view', verdict: 'skip',
    asks: ['v2:view', 'v2:camera', 'record:camera'],
    follows: { 'record:camera': 'v2:view' },
    adds: { 'v2:camera': 'Whether the camera follows, jumps or is moved: only asked when the view allows it (askIf view not VR or fixed).' },
    note: 'Over the shoulder / top-down / side were asked twice: once as "How do you look at the game?" and again as the Camera page. The Camera page now takes the view answer and is skipped.' },
  { topic: 'controls', label: 'Controls and what to hold', verdict: 'one',
    asks: ['record:controls'], unasked: ['v2:controls', 'v2:platform', 'v2:orientation', 'v2:playSpace'],
    note: 'v2 controls, platform, orientation and play space are not asked by the guide (GUIDE_SKIP); the Controls page asks.' },
  { topic: 'players', label: 'Who plays, and how many', verdict: 'one',
    asks: ['route:band', 'route:mode', 'v2:sides'], unasked: ['v2:players'],
    follows: { 'record:players': 'route:mode', 'record:playerCount': 'route:band' },
    note: 'The route asks the count and who plays with whom; v2 players is not asked; the How it plays cards read both.' },
  { topic: 'session-length', label: 'How long one sitting is', verdict: 'detail',
    asks: ['v2:session', 'v2:matchStructure'], follows: { 'record:session': 'v2:session' },
    adds: { 'v2:matchStructure': 'How a match is put together (rounds, phases), not its length.' },
    note: 'The shape card takes the v2 session answer.' },
  { topic: 'pack-lengths', label: 'Match, run or day length inside a genre', verdict: 'borderline',
    asks: ['v2:feel.sports.length', 'v2:feel.battle-royale.length', 'v2:feel.turn-strategy.length', 'v2:feel.action-roguelike.runLength', 'v2:feel.life-sim.day'],
    follows: {},
    note: 'These give the length in seconds (tuning) where the session answer is a band. They add real detail, so they stay; flagged for the owner in case a band is enough.' },
  { topic: 'win', label: 'How you win', verdict: 'skip',
    asks: ['v2:win', 'record:win'], follows: { 'record:win': 'v2:win' },
    note: 'The route settles the How you win page from the v2 answer and skips it (winCandidates in apply.js).' },
  { topic: 'failure', label: 'What happens when you fail', verdict: 'detail',
    asks: ['v2:failure', 'v2:rhythm.fail', 'v2:board-puzzle.limit', 'v2:team-shooter.between'],
    follows: {},
    adds: { 'v2:rhythm.fail': 'Whether a song can be failed partway: specific to rhythm.', 'v2:board-puzzle.limit': 'What limits one try: moves, time or lives; specific to puzzles.', 'v2:team-shooter.between': 'What happens between lives in a match; specific to shooters.' },
    note: 'One general failure question and three genre details that follow from it.' },
  { topic: 'world-shape', label: 'The shape of the world', verdict: 'skip',
    asks: ['v2:worldShape', 'record:world'], follows: { 'record:world': 'v2:worldShape' },
    note: 'The How it plays world card is filled from the v2 answer when it means the same (WORLD_FOR_SHAPE).' },
  { topic: 'world-lifespan', label: 'How long a world lasts and what carries over', verdict: 'detail',
    asks: ['v2:world', 'v2:save', 'v2:saveRule', 'v2:carry'],
    adds: { 'v2:world': 'How long the world lasts.', 'v2:save': 'What is kept when you stop.', 'v2:saveRule': 'Whether an old save can be loaded.', 'v2:carry': 'What carries to the next attempt.' },
    note: 'Four different facts that sound alike; each feeds a different part of the plan.' },
  { topic: 'time', label: 'Time in the game', verdict: 'detail',
    asks: ['v2:time', 'v2:timeControl', 'v2:days', 'v2:life-sim.clock'],
    adds: { 'v2:time': 'Real-time, turns or phases.', 'v2:timeControl': 'Pause and speed.', 'v2:days': 'Day, night and weather.', 'v2:life-sim.clock': 'Whether time passes while the game is closed.' } },
  { topic: 'group-play', label: 'Playing together', verdict: 'detail',
    asks: ['v2:groupShape', 'v2:private', 'v2:talking', 'v2:voting', 'v2:competitive'],
    adds: { 'v2:groupShape': 'How a group gets into a game.', 'v2:private': 'Private copies of a dungeon.', 'v2:talking': 'Chat.', 'v2:voting': 'Votes.', 'v2:competitive': 'Ranked play.' } },
  { topic: 'difficulty', label: 'Challenge', verdict: 'borderline',
    asks: ['v2:difficulty', 'v2:scaling'],
    follows: {},
    note: 'The difficulty answer "enemies grow with the player or the party" overlaps "Does the game get harder with more players?" (asked only for co-op). Kept: one is the level, the other the party size.' },
  { topic: 'health', label: 'Health and powers', verdict: 'detail',
    asks: ['v2:health', 'v2:growMax', 'v2:powers', 'v2:hits', 'v2:damageTypes'],
    adds: { 'v2:growMax': 'Whether the maximum goes up.', 'v2:powers': 'Cooldown powers.', 'v2:hits': 'How attacks land.', 'v2:damageTypes': 'Resistances.' } },
  { topic: 'enemies', label: 'Enemies', verdict: 'detail',
    asks: ['v2:enemies', 'v2:arrivals', 'v2:enemyRespawn', 'v2:spawn', 'v2:crowd'],
    adds: { 'v2:arrivals': 'How they arrive.', 'v2:enemyRespawn': 'Whether they come back.', 'v2:spawn': 'Where things appear.', 'v2:crowd': 'How many at once.' } },
  { topic: 'world-things', label: 'Things in the world', verdict: 'detail',
    asks: ['v2:hazards', 'v2:areas', 'v2:things', 'v2:items', 'v2:vehicles', 'v2:vision', 'v2:worldMaking'],
    adds: { 'v2:hazards': 'Hurts on touch.', 'v2:areas': 'Areas with their own rules.', 'v2:things': 'Doors and switches.', 'v2:items': 'Carried items.', 'v2:vehicles': 'Rides.', 'v2:vision': 'Fog of war.', 'v2:worldMaking': 'Handmade or generated.' } },
  { topic: 'economy', label: 'Money inside the game', verdict: 'detail',
    asks: ['v2:money', 'v2:making', 'v2:placement', 'v2:growth', 'v2:cards'],
    adds: { 'v2:money': 'In-game money.', 'v2:making': 'Crafting.', 'v2:placement': 'Where building is allowed.', 'v2:growth': 'Getting stronger.', 'v2:cards': 'Card play.' } },
  { topic: 'business', label: 'How the game earns', verdict: 'detail',
    asks: ['v2:business'], note: 'The Business case page is no longer a stop; its money card reads the plan.' },
  { topic: 'scoring', label: 'Points and records', verdict: 'detail',
    asks: ['v2:scoring', 'v2:records', 'v2:rewards', 'v2:tieBreak'],
    adds: { 'v2:scoring': 'What earns points.', 'v2:records': 'Best times and deaths.', 'v2:rewards': 'End-of-match rewards.', 'v2:tieBreak': 'Ties.' } },
  { topic: 'activity', label: 'What players do and who they control', verdict: 'one',
    asks: ['v2:activity', 'v2:control', 'v2:movement', 'v2:characters', 'v2:tasks', 'v2:turnOrder'],
    note: 'Activity is the what; control and movement are the who and how.' },
  { topic: 'player-story', label: 'Who the player plays, and the story', verdict: 'detail',
    asks: ['v2:hero', 'v2:story'],
    adds: { 'v2:story': 'How set the story is. It does not follow from who you play: a set story can have a character you make.' },
    note: 'v2 control is how many things the player moves; hero is who they are. "Set the scene" then asks about that person, or not at all.' },
  { topic: 'feel-tuning', label: 'Genre feel sliders (pace, harshness, strictness)', verdict: 'detail',
    asks: [
      'v2:feel.board-puzzle.pace', 'v2:feel.platformer.forgiving', 'v2:feel.action-rpg.harsh', 'v2:feel.card-game.punishing',
      'v2:feel.management.pressure', 'v2:feel.build-sandbox.scale', 'v2:feel.social-deduction.talk', 'v2:feel.horror-stealth.fear',
      'v2:feel.racing.catchup', 'v2:feel.tower-defence.waves', 'v2:feel.story-rpg.checks', 'v2:feel.rhythm.strict', 'v2:feel.fighting.speed'
    ],
    note: 'Tuning numbers for one genre each; no core question sets them.' },
  { topic: 'genre-details', label: 'Genre-pack questions', verdict: 'detail',
    asks: [
      'v2:board-puzzle.board', 'v2:puzzle-adventure.tool', 'v2:puzzle-adventure.hints', 'v2:platformer.moves', 'v2:platformer.collect',
      'v2:action-rpg.fightStyle', 'v2:action-rpg.world', 'v2:action-roguelike.runShape', 'v2:action-roguelike.hub', 'v2:card-game.against',
      'v2:card-game.collection', 'v2:life-sim.work', 'v2:management.what', 'v2:build-sandbox.builds', 'v2:social-deduction.meet',
      'v2:horror-stealth.who', 'v2:sports.body', 'v2:racing.items', 'v2:party.rounds', 'v2:tower-defence.soldiers', 'v2:rts-moba.kind',
      'v2:turn-strategy.scale', 'v2:story-rpg.fights', 'v2:story-rpg.collect', 'v2:battle-royale.build', 'v2:solo-shooter.fights', 'v2:solo-shooter.secrets', 'v2:fighting.inputs', 'v2:shared-world.kind'
    ],
    note: 'Each is specific to its genre; none repeats a core question. Platformer and story-RPG "collect" add the collectable itself on top of the core items question.' }
];

/** Every source the topics name as asked, flat. */
export const ASKED_SOURCES = TOPICS.flatMap((t) => t.asks);
/** The sources the guide never asks (skipped or answered elsewhere). */
export const UNASKED_SOURCES = TOPICS.flatMap((t) => t.unasked || []);

/** The topic of one source, or null. */
export const topicOf = (source) => TOPICS.find((t) => t.asks.includes(source) || (t.unasked || []).includes(source)) || null;

/** The design-record camera for a v2 view answer ('' when the answer has no match). */
export function cameraForView(view) {
  return CAMERA_FOR_VIEW[view] || null;
}

/** The v2 view for a design-record camera (null for "no player character", which has no v2 twin). */
export function viewForCamera(camera) {
  return VIEW_FOR_CAMERA[camera] || null;
}

/** The design-record world shape for a v2 worldShape answer. */
export function worldForShape(shape) {
  return WORLD_FOR_SHAPE[shape] || null;
}

/**
 * Carry the v2 answers the creator already gave onto the design record: the camera (from "How do you look at the game?")
 * and the shape of the world. `design` is the record (state.design); `route` the route with its v2 answers;
 * `cameras` the cameras that suit the game type, or null to allow any. A guessed answer (from the description or a known
 * game) only pre-fills the record's own guess; an answer the creator gave counts as theirs, so the Camera page is skipped.
 * Returns the fields it settled.
 */
export function carryEarlierAnswers(design, route, cameras = null) {
  const out = [];
  const v2 = route && route.v2;
  if (!design || !v2 || !v2.answers) return out;
  const one = (x) => (Array.isArray(x) ? x[0] : x);
  /* route.v2.guessed and .suggested are objects keyed by question (v2-route.js). */
  const theirs = (key) => !(v2.guessed && v2.guessed[key]) && !(v2.suggested && v2.suggested[key]);
  const view = one(v2.answers.view);
  const camera = cameraForView(view);
  const own = (v2.auto && design.own) || {};
  if (camera && !own.camera && (!cameras || cameras.includes(camera))) {
    design.camera = camera;
    if (theirs('view')) design.confirmed = { ...design.confirmed, camera: true };
    out.push('camera');
  }
  const shape = one(v2.answers.worldShape);
  const world = worldForShape(shape);
  /* The guide's own best answer is used too (2026-12-27), as a guess: only a picked one counts as the creator's. */
  if (world && !own.world && (theirs('worldShape') || v2.auto)) {
    design.world = world;
    if (theirs('worldShape')) design.picked = { ...(design.picked || {}), world: true };
    out.push('world');
  }
  return out;
}

/** After the creator picks a camera on the Camera page or the How it plays card, keep the v2 view answer the same. */
export function writeBackCamera(route, camera) {
  const v2 = route && route.v2;
  const view = viewForCamera(camera);
  if (!v2 || !v2.answers || !view) return false;
  const now = Array.isArray(v2.answers.view) ? v2.answers.view[0] : v2.answers.view;
  if (now === view || (now === 'vr' && view === 'first-person')) return false;
  v2.answers.view = view;
  for (const bag of [v2.guessed, v2.suggested, v2.why]) if (bag && typeof bag === 'object') delete bag.view;
  return true;
}
