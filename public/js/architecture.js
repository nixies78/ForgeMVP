/**
 * architecture.js - works out how one design is put together, in terms that hold in any engine (2026-12-08).
 *
 * `resolveArchitecture` reads the design record, its game type and the plan its answers resolve to, and picks from
 * the catalogue (architecture-data.js): the game flow (a state machine), the systems the game needs and why, the
 * events between them with who sends and who hears each, the content kept as data, what is spawned and pooled,
 * and the build decisions the guide does not ask yet, each marked with where it came from:
 *
 *   answer   the creator's own answer says so
 *   type     the game type (or the plan its answers resolve to) says so
 *   guess    nothing says so; this is Forge's default, and the creator should check it
 *
 * The plan's building blocks are read only as signals ("this design has a timer"); nothing engine-specific reaches
 * the result. Pure: no DOM, no network, the same input always gives the same architecture.
 */

import { PRINCIPLES, EVENTS, SYSTEMS, FLOWS, DATA_TABLES, SOURCE_LABELS } from './architecture-data.js';

const SCORE_WINS = new Set(['first-to-score', 'most-points', 'most-rounds', 'reach-target']);
const GOAL_WINS = new Set(['take-objective', 'reach-finish', 'complete-objectives', 'solve-it', 'collect-all', 'escape', 'defend', 'beat-boss']);
const TIMED_WINS = new Set(['most-points', 'beat-clock', 'survive', 'defend']);
const ENEMY_WINS = new Set(['survive', 'defend', 'beat-boss']);
const TEAM_PLAYERS = new Set(['teams-against-each-other', 'a-few-against-many']);
const WAVE_TYPES = /wave|horde|defense|defence|boss_rush|gauntlet|pve|infection/;
const BUILD_TYPES = /build|base_building|automation|farming|tycoon_tycoon/;
const RANDOM_TYPES = /roguelike|dungeon|extraction|battle_royale|minigame_collection/;

/** The record's progression answer as a list (the chat writes a comma-separated list; the route a single value). */
function progressList(record) {
  const p = record.progress;
  if (Array.isArray(p)) return p.filter(Boolean);
  return typeof p === 'string' && p.trim() ? p.split(',').map((x) => x.trim()).filter(Boolean) : [];
}

/** The route's answer to "how many rounds make a game", when it was asked: 'one', 'fixed', 'target' or null. */
function roundsAnswer(record) {
  const q = (record.route && typeof record.route === 'object' && record.route.q) || {};
  if (q.rounds === 'single') return 'one';
  if (q.rounds === 'series') return 'target';
  return ['one', 'fixed', 'target'].includes(q.loop_rounds) ? q.loop_rounds : null;
}

/** Pick the game flow, with where the choice came from. */
function chooseFlow({ typeKey, category, record, win, progress, has }) {
  const rounds = roundsAnswer(record);
  if (win === 'no-win') return { id: 'ongoing', source: 'answer', why: 'You said it has no win: it goes on forever.' };
  if (rounds === 'one') return { id: 'match', source: 'answer', why: 'You said one round decides the game.' };
  if (rounds === 'fixed' || rounds === 'target' || win === 'most-rounds') return { id: 'rounds', source: 'answer', why: 'You said several rounds make a game.' };
  if (progress.includes('chapters')) return { id: 'chapters', source: 'answer', why: 'You said the story moves in chapters.' };
  if (category === 'social_roleplay' || (category === 'sim_tycoon' && !win)) return { id: 'ongoing', source: 'type', why: 'Games of this type have no finish line: players come and go.' };
  if (category === 'sim_tycoon' && win === 'reach-target') return { id: 'ongoing', source: 'type', why: 'Players build up over time; reaching the target is a milestone, not the end of a match.' };
  if (category === 'platforming' || /time_trial|roguelike/.test(typeKey)) return { id: 'run', source: 'type', why: 'Each player makes their own runs at the course.' };
  if (category === 'adventure_rpg' || category === 'puzzle_mystery') return { id: 'chapters', source: 'type', why: 'Games of this type move through levels or chapters in order.' };
  if (has('Round Settings')) return { id: 'rounds', source: 'type', why: 'Games of this type are played in rounds.' };
  return { id: 'match', source: 'guess', why: 'Nothing says otherwise, so one match from start to finish.' };
}

/**
 * Work out the architecture.
 *
 * @param {object} input
 * @param {string} input.typeKey   the game type's key
 * @param {object} input.type      the game type (dataset.gameTypes[typeKey])
 * @param {object} input.record    the design record
 * @param {object} input.plan      the resolved plan (guide/resolve.js rebuildDevices): read only as signals
 * @param {string} [input.win]     the win condition id (the record's, or the one its answers imply)
 */
export function resolveArchitecture({ typeKey, type, record, plan, win = null }) {
  const category = (type && type.category) || '';
  const names = new Set(((plan && plan.devices) || []).map((d) => d.name));
  const roles = new Set(((plan && plan.devices) || []).map((d) => d.role));
  const has = (...list) => list.some((n) => names.has(n));
  const progress = progressList(record);
  const winId = win || record.win || null;
  const players = record.players || null;

  const flowPick = chooseFlow({ typeKey, category, record, win: winId, progress, has });
  const flow = FLOWS[flowPick.id];

  /* ---------- the build decisions the guide does not ask yet, each with its source ---------- */
  const decisions = [];
  const decide = (id, question, answer, source, why) => decisions.push({ id, question, answer, source, sourceLabel: SOURCE_LABELS[source], why });

  decide('flow', 'How is the game structured?', `${flow.label}: ${flow.blurb}`, flowPick.source, flowPick.why);

  const roundBased = flowPick.id === 'rounds' || flowPick.id === 'match';
  if (roundBased) decide('join', 'Can someone join a game already in progress?', 'They watch until the next round starts, then join it.', 'guess', 'Joining mid-round would be unfair on a round-based game.');
  else if (flowPick.id === 'chapters') decide('join', 'Can someone join a game already in progress?', 'Yes: they join the others at the current chapter.', 'guess', 'Holding a new player back would stop the group.');
  else decide('join', 'Can someone join a game already in progress?', 'Yes, straight in.', 'guess', 'Nothing here waits for a round to end.');

  const teamGame = TEAM_PLAYERS.has(players) || has('Team Settings and Inventory', 'Class and Team Selector');
  if (teamGame) decide('disconnect', 'What happens if someone disconnects?', 'Their team plays on one short. If they come back before the round ends, they rejoin the same team.', 'guess', 'The usual rule for team games.');
  else if (flowPick.id === 'ongoing' || flowPick.id === 'chapters') decide('disconnect', 'What happens if someone disconnects?', 'Their progress is saved; next time they pick up where they left off.', 'guess', 'Players come and go in this kind of game.');
  else decide('disconnect', 'What happens if someone disconnects?', 'They leave the game; their score stays on the board until it ends.', 'guess', 'The usual rule when everyone plays for themselves.');

  /* What carries over between visits: the progression answer decides, then the flow. */
  /* "Get stronger", "build" and "unlock" say players grow; only a game with no end (or "progress is saved") keeps that
   * growth between visits. In a round, a match or a run it resets when the game does. */
  let carry;
  const growth = () => {
    const saves = [];
    if (progress.includes('stronger') || progress.includes('build')) saves.push('money and upgrades');
    if (progress.includes('build')) saves.push('what they built');
    if (progress.includes('unlock') || progress.includes('collect')) saves.push('unlocks and collections');
    if (progress.includes('chapters')) saves.push('the chapter they reached');
    return saves.length ? saves : ['their progress'];
  };
  if (progress.includes('none')) carry = { saves: [], source: 'answer', why: 'You said nothing carries over.' };
  else if (progress.includes('keep') || progress.includes('chapters')) carry = { saves: growth(), source: 'answer', why: 'You said progress is saved between visits.' };
  else if (flowPick.id === 'ongoing') carry = { saves: growth(), source: progress.length ? 'answer' : 'type', why: 'Players come back to a game with no end, so their progress must wait for them.' };
  else if (flowPick.id === 'chapters') carry = { saves: ['the chapter they reached'], source: 'guess', why: 'A game in chapters usually lets players stop and carry on later.' };
  else carry = { saves: [], source: progress.length ? 'answer' : 'guess', why: progress.length ? 'Players grow during a game, and start fresh in the next one.' : 'Each game starts fresh; nothing says progress should be kept.' };
  decide('carry', 'What carries over to the next visit?', carry.saves.length ? `${carry.saves.join(', ')}.`.replace(/^./, (c) => c.toUpperCase()) : 'Nothing: every game starts fresh.', carry.source, carry.why);

  /* ---------- the systems ---------- */
  const picks = new Map();
  const pick = (id, source, why) => { if (!picks.has(id)) picks.set(id, { source, why }); };
  for (const s of SYSTEMS) if (s.always) pick(s.id, 'type', 'Every game needs it.');

  if (TEAM_PLAYERS.has(players)) pick('teams', 'answer', 'You chose teams.');
  else if (has('Team Settings and Inventory', 'Class and Team Selector')) pick('teams', 'type', 'The game type uses teams.');

  if (winId === 'last-standing') pick('health', 'answer', 'Players are knocked out until one is left.');
  else if (category === 'combat' || roles.has('combat_hazards') || roles.has('monster_setup') || has('Elimination Manager', 'Damage Volume')) pick('health', 'type', 'Players can be hurt or knocked out.');

  if (has('Player Checkpoint', 'Reboot Van', 'Save Point')) pick('lives', 'type', 'Players come back after being knocked out, or from checkpoints.');
  else if (picks.has('health')) pick('lives', 'guess', 'Something has to decide what happens after a knock-out.');

  if (SCORE_WINS.has(winId)) pick('scoring', 'answer', 'The game is won on points.');
  else if (has('Score Manager')) pick('scoring', 'type', 'The game type keeps score.');

  if (TIMED_WINS.has(winId)) pick('clock', 'answer', 'The win condition depends on time.');
  else if (has('Timer', 'Round Settings')) pick('clock', 'type', 'The game type runs on a clock.');
  else if (roundBased) pick('clock', 'type', 'The countdown before play needs a clock.');

  if (GOAL_WINS.has(winId)) pick('objectives', 'answer', 'The game is won by completing goals.');
  else if (has('Tracker', 'Collectible Object', 'Button', 'Switch', 'Lock', 'Conditional Button') || ['platforming', 'puzzle_mystery', 'sports_racing'].includes(category)) pick('objectives', 'type', 'The game type has goals, checkpoints or a finish.');

  if (progress.includes('stronger') || progress.includes('build')) pick('economy', 'answer', 'Players earn and spend to grow.');
  else if (has('Vending Machine', 'Stat Creator') || category === 'sim_tycoon') pick('economy', 'type', 'The game type has money to earn and spend.');

  if (progress.includes('loot')) pick('inventory', 'answer', 'Players find weapons, gear and pickups.');
  else if (has('Class Designer', 'Class and Team Selector', 'Item Granter', 'Item Spawner', 'Vending Machine')) pick('inventory', 'type', 'Players carry items or choose a loadout.');

  if (progress.some((p) => ['unlock', 'stronger', 'collect', 'build'].includes(p))) pick('progression', 'answer', 'Players unlock things or grow stronger.');
  else if (has('Stat Powerup') || category === 'sim_tycoon') pick('progression', 'type', 'The game type has upgrades or unlocks.');

  if (ENEMY_WINS.has(winId) && (roles.has('monster_setup') || players === 'together-against-the-game')) pick('opposition', 'answer', 'Players face enemies the game controls.');
  else if (roles.has('monster_setup')) pick('opposition', 'type', 'The game type has enemies the game controls.');

  if (roles.has('npc_setup')) pick('characters', 'type', 'The game type has characters to talk to.');
  if (roles.has('zones_boundaries')) pick('zones', 'type', 'The game type has a play area edge, a moving zone or hazard areas.');
  if (record.controls === 'drive') pick('movement', 'answer', 'Players drive or fly.');
  else if (roles.has('traversal_vehicles')) pick('movement', 'type', 'The game type has vehicles, boosts or rails.');
  if (progress.includes('build')) pick('building', 'answer', 'Players build and grow something.');
  else if (BUILD_TYPES.test(typeKey)) pick('building', 'type', 'Players build or place things in this game type.');
  if (carry.saves.length) pick('saving', carry.source, 'Something carries over between visits.');

  const systems = SYSTEMS.filter((s) => picks.has(s.id)).map((s) => ({ ...s, ...picks.get(s.id), sourceLabel: SOURCE_LABELS[picks.get(s.id).source] }));
  const active = new Set(systems.map((s) => s.id));

  /* ---------- the events: only those an active system sends, with who sends and who hears ---------- */
  const events = Object.keys(EVENTS).map((id) => ({
    id,
    ...EVENTS[id],
    senders: systems.filter((s) => s.sends.includes(id)).map((s) => s.label),
    hearers: systems.filter((s) => s.hears.includes(id)).map((s) => s.label)
  })).filter((e) => e.senders.length);

  /* ---------- spawning and pooling ---------- */
  const waves = active.has('opposition') && (WAVE_TYPES.test(typeKey) || winId === 'survive' || winId === 'defend');
  const spawned = [{ what: 'Players', pooled: false, why: 'Placed at spawn points at the start and on every respawn.' }];
  if (active.has('opposition')) spawned.push({ what: 'Enemies', pooled: waves, why: waves ? 'Waves bring many of them over and over: reuse them.' : 'Made from their enemy type when needed.' });
  if (active.has('inventory') || has('Item Spawner')) spawned.push({ what: 'Items and loot', pooled: has('Item Spawner'), why: has('Item Spawner') ? 'Items appear around the map again and again: reuse them.' : 'Given to players from their definitions.' });
  if (has('Collectible Object') || progress.includes('collect')) spawned.push({ what: 'Pickups and collectables', pooled: true, why: 'Many small things that appear and disappear: reuse them.' });
  if (category === 'combat' || (active.has('health') && winId === 'last-standing')) spawned.push({ what: 'Projectiles and effects', pooled: true, why: 'Shots and hit effects are made constantly: always reuse them.' });
  if (active.has('movement') && (record.controls === 'drive' || names.has('Vehicle Spawner (specific type, e.g. Sports Car / ATK / Driftboard)'))) spawned.push({ what: 'Vehicles', pooled: false, why: 'Made at their spawn spots; replaced when destroyed.' });
  if (active.has('building')) spawned.push({ what: 'Built pieces', pooled: false, why: 'Placed by players and remembered by Building.' });

  const pooled = spawned.filter((s) => s.pooled).map((s) => s.what.toLowerCase());
  decide('pool', 'Is anything made in large numbers?', pooled.length ? `Yes: ${pooled.join(', ')}. These are reused, not made again each time.` : 'No: nothing appears often enough to need reusing.', pooled.length ? 'type' : 'guess', pooled.length ? 'The game type creates these over and over.' : 'Nothing in the game type is made over and over.');

  const random = progress.includes('random') ? 'answer' : RANDOM_TYPES.test(typeKey) || has('Item Spawner') ? 'type' : null;
  decide('random', 'Is anything random?', random ? 'Yes. All randomness comes from one random source with a seed, so any game can be replayed exactly for testing.' : 'No: the game plays the same way every time.', random || 'guess', random === 'answer' ? 'You said it is different each run.' : random ? 'The game type has random loot, layouts or picks.' : 'Nothing says it should be random.');

  if (flowPick.id === 'rounds') decide('break', 'Is there a break between rounds?', 'Yes: a short break to show the round result and reset the world.', 'guess', 'Players need to see the score before the next round.');

  decide('referee', 'Who decides what happens?', 'The server, always. Players\' machines send what they pressed and show what the server decided.', 'type', 'Every multiplayer game should; it stops cheating and keeps everyone in step.');

  /* ---------- content kept as data ---------- */
  const tables = DATA_TABLES.filter((t) => (t.system === 'always' || active.has(t.system)) && (t.when !== 'waves' || waves)).map((t) => ({ title: t.title, line: t.line }));

  return { flow: { id: flowPick.id, ...flow, source: flowPick.source, sourceLabel: SOURCE_LABELS[flowPick.source], why: flowPick.why }, principles: PRINCIPLES, systems, events, spawned, tables, decisions };
}
