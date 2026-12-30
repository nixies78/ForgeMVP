/**
 * gdd-pro-tech.js - the technical breakdown of the design document, worked out by rules (no model).
 *
 * From the game's type, its device plan and the creator's answers this lists what a builder has to make: the Verse classes and
 * interfaces, the devices (with how many of each), the "many of" things that want a factory, the things that are spawned and
 * reused and want a pool, and the patterns that tie them together. It is a DESIGN, not generated code:
 *
 *   - devices come from Forge's own UEFN device data (the guide's catalogue). A device that data does not know is marked
 *     "unverified" and is never presented as an Epic fact;
 *   - class and interface names are proposals (the fg_ prefix is Forge's own naming rule: every Forge-made thing starts fg_);
 *   - every count is a TARGET or an ESTIMATE, scaled by the time the creator has, not a measured number.
 *
 * Pure: no DOM, no network.
 */

/** How big the game is, from the time the creator has. Every number here is an estimate, said so where it is printed. */
export const SCALE = {
  'a-weekend': { label: 'a weekend', days: 2, unit: 'hours', props: 20, vfx: 4, sfx: 10, music: 1, levelBase: 1 },
  'a-few-weeks': { label: 'a few weeks', days: 28, unit: 'weeks', props: 60, vfx: 10, sfx: 25, music: 2, levelBase: 2 },
  longer: { label: 'longer than a few weeks', days: 84, unit: 'weeks', props: 140, vfx: 20, sfx: 50, music: 4, levelBase: 3 }
};
export const scaleOf = (time) => SCALE[time] || SCALE['a-weekend'];

/** Levels (separate play areas or stages) a game of this category usually has, by time available. A TARGET. */
const LEVEL_TARGETS = {
  platforming: [3, 8, 15], puzzle_mystery: [4, 10, 20], adventure_rpg: [2, 5, 8], survival_horror: [1, 2, 4], sim_tycoon: [1, 1, 2],
  combat: [1, 2, 3], social_roleplay: [1, 1, 2], party_minigames: [3, 6, 10], sports_racing: [1, 3, 6], strategy_defense: [3, 6, 12]
};
export function levelCount(category, time) {
  const row = LEVEL_TARGETS[category] || [1, 2, 3];
  return row[time === 'longer' ? 2 : time === 'a-few-weeks' ? 1 : 0];
}

/** What a category has "many of", so it wants a factory: [thing, class stem, how many (weekend, weeks, longer)]. */
const MANY_OF = {
  combat: [['Weapons and items', 'weapon', [3, 6, 12]], ['Enemies or opponents', 'enemy', [2, 4, 8]]],
  survival_horror: [['Threats', 'threat', [1, 3, 5]], ['Pickups and tools', 'pickup', [4, 8, 14]]],
  adventure_rpg: [['Quests', 'quest', [2, 5, 12]], ['Enemies', 'enemy', [2, 5, 10]], ['Items', 'item', [6, 14, 30]]],
  social_roleplay: [['Activities', 'activity', [2, 4, 8]], ['Items to collect or wear', 'item', [6, 14, 30]]],
  sim_tycoon: [['Upgrades', 'upgrade', [6, 12, 24]], ['Things to buy or build', 'product', [4, 8, 16]]],
  platforming: [['Levels', 'level', [3, 8, 15]], ['Hazards', 'hazard', [3, 6, 10]], ['Collectables', 'collectable', [10, 25, 50]]],
  puzzle_mystery: [['Puzzles', 'puzzle', [4, 10, 20]], ['Clues or keys', 'clue', [5, 12, 25]]],
  party_minigames: [['Mini-games', 'minigame', [3, 6, 10]], ['Props or power-ups', 'powerup', [3, 6, 10]]],
  sports_racing: [['Tracks or courses', 'track', [1, 3, 6]], ['Vehicles or gear', 'vehicle', [2, 4, 8]]],
  strategy_defense: [['Towers or units', 'unit', [3, 6, 12]], ['Enemy waves', 'wave', [5, 10, 20]]]
};
const idx = (time) => (time === 'longer' ? 2 : time === 'a-few-weeks' ? 1 : 0);

/** Roles (from the device plan) that make things which are spawned and thrown away again: these want a pool. */
const POOLED_ROLES = new Set(['monster_setup', 'npc_setup', 'combat_hazards']);

const snake = (s) => String(s || 'game').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'game';

/**
 * @param {object} input
 * @param {object} input.dataset  the guide catalogue
 * @param {object} input.record   the design record
 * @param {object} input.plan     rebuildDevices(...) result: { devices: [{ name, role, purpose }] }
 * @param {string} input.category the game category id
 * @param {object} input.facts    describeGame(...) result (for the player count)
 */
export function technicalBreakdown({ dataset, record, plan, category, facts, own = null, parts = null }) {
  if (own) return ownBreakdown({ record, own, parts });
  const time = record.timeAvailable || 'a-weekend';
  const sc = scaleOf(time);
  const t = idx(time);
  const levels = levelCount(category, time);
  const devices = (plan && plan.devices) || [];
  const library = (dataset && dataset.deviceLibrary) || {};
  const roles = new Set(devices.map((d) => d.role));
  const maxPlayers = Math.max(1, ...(String((facts && facts.playerCount) || '').match(/\d+/g) || ['1']).map(Number));
  const many = (MANY_OF[category] || []).map(([thing, stem, counts]) => ({ thing, stem, count: counts[t] }));
  const pooled = [];
  if (roles.has('monster_setup') || roles.has('npc_setup') || category === 'combat' || category === 'survival_horror') pooled.push({ thing: 'Enemies and NPCs', stem: 'enemy', why: 'They are spawned and removed all round, so reuse them rather than create and destroy each time.' });
  if (roles.has('combat_hazards') || category === 'combat' || category === 'strategy_defense') pooled.push({ thing: 'Projectiles and hazards', stem: 'projectile', why: 'Many short-lived objects at once; a pool keeps the cost steady.' });
  if (category === 'sim_tycoon' || category === 'platforming' || category === 'party_minigames') pooled.push({ thing: 'Pickups and collectables', stem: 'pickup', why: 'Coins, drops and prizes respawn constantly.' });
  const seen = new Set();
  const pools = pooled.filter((p) => !seen.has(p.stem) && seen.add(p.stem));

  /* ---------- classes and interfaces (proposals) ---------- */
  const gname = `fg_${snake(record.name || 'game')}`;
  const classes = [];
  const add = (name, kind, pattern, count, note, tier) => classes.push({ name, kind, pattern, count, note, tier });
  add(`${gname}_manager`, 'Verse class (device)', 'Singleton-style service', '1 placed in the level', 'The one place that owns the game state and hands it to the rest. Everything else finds it by reference, never creates a second.', 'core');
  add(`${gname}_state`, 'Verse class', 'State machine', '1', 'Lobby, intro, playing, results: one state at a time, one place that decides what comes next.', 'core');
  add(`${gname}_events`, 'Verse class', 'Observer (events)', '1', 'Systems announce what happened (scored, eliminated, round over) and others listen, so they never need to know each other.', 'core');
  add('i_resettable', 'Verse interface', 'Interface', '1', 'One method, Reset(). Anything with state implements it so a new round starts clean.', 'data');
  if (pools.length) add('i_pooled', 'Verse interface', 'Object pool', '1', 'Acquire() and Release() for things that are reused.', 'data');
  add(`${gname}_score`, 'Verse class', 'Observer + Strategy', '1', 'Counts points from events. The rule for what a point is can be swapped without touching the rest.', 'systems');
  add(`${gname}_hud`, 'Verse class (device)', 'Observer (events)', '1', 'Listens to the events and draws the HUD. Holds no game rules.', 'systems');
  if (roles.has('player_setup')) add(`${gname}_players`, 'Verse class', 'Registry', '1', `Tracks who is playing (target up to ${maxPlayers}) and which side each is on.`, 'systems');
  if (roles.has('economy_progression')) add(`${gname}_progress`, 'Verse class', 'Observer', '1', 'Keeps what a player has earned and unlocked during a session; saving between sessions is a separate decision.', 'systems');
  many.forEach((m) => {
    add(`${gname}_${m.stem}_factory`, 'Verse class', 'Factory', '1', `Makes every one of: ${m.thing.toLowerCase()} (target ${m.count}), from a table of definitions, so adding one is adding a row.`, 'factory');
    add(`${m.stem}_def`, 'Verse struct', 'Data table', `${m.count} rows (target)`, 'One row per thing: its name, numbers and which device or asset it uses.', 'data');
  });
  pools.forEach((p) => add(`${gname}_${p.stem}_pool`, 'Verse class', 'Object pool', '1 pool', p.why, 'pool'));
  if (category === 'platforming' || category === 'puzzle_mystery' || category === 'adventure_rpg' || levels > 1) add(`${gname}_level_loader`, 'Verse class', 'Factory + State machine', '1', `Moves the player on to the next of ${levels} level${levels === 1 ? '' : 's'} (target) and resets the last one.`, 'factory');

  /* ---------- devices with counts ---------- */
  const perLevel = Math.max(2, t + 3);
  const deviceRows = devices.map((d) => {
    const verified = Boolean(library[d.name]);
    let count = '1';
    if (/spawn.*(pad|er)|player spawner/i.test(d.name) && /player/i.test(d.name)) count = `${maxPlayers} (one per player slot, target)`;
    else if (/spawner/i.test(d.name) && POOLED_ROLES.has(d.role)) count = `${perLevel * levels} (about ${perLevel} per level, estimate)`;
    else if (d.role === 'structures_interactables' || d.role === 'combat_hazards') count = `${perLevel * levels} (about ${perLevel} per level, estimate)`;
    else if (d.role === 'zones_boundaries') count = `${levels} (one per level, estimate)`;
    return { name: d.name, role: d.role, count, verified, purpose: d.purpose || '' };
  });

  /* ---------- patterns ---------- */
  const patterns = [
    ['Singleton-style manager', `${gname}_manager`, 'Only one of these exists: one placed device that everything else holds a reference to, so there is never a second copy of the game state.'],
    ['State machine', `${gname}_state`, 'The round and the game each move through named states, so "what happens now" has one answer.'],
    ['Observer (events)', `${gname}_events`, 'Score, HUD and sound react to events instead of calling each other, so a system can be added or removed alone.']
  ];
  if (pools.length) patterns.push(['Object pool', pools.map((p) => `${gname}_${p.stem}_pool`).join(', '), 'Spawn a few more than needed once, then reuse; no spikes while play is busy.']);
  if (many.length) patterns.push(['Factory', many.map((m) => `${gname}_${m.stem}_factory`).join(', '), 'One place knows how to make each kind, driven by a table, so content is data and not copy-pasted code.']);
  patterns.push(['Interfaces', 'i_resettable' + (pools.length ? ', i_pooled' : ''), 'A small promise ("I can be reset") that many different classes keep, so a round reset is one loop.']);

  /* ---------- counts of content ---------- */
  const counts = [
    ['Players', `up to ${maxPlayers} (target)`],
    ['Levels', `${levels} (target)`],
    ['Devices placed (rough)', `${deviceRows.reduce((n, d) => n + (parseInt(d.count, 10) || 1), 0)} (estimate)`],
    ['Verse classes and interfaces (proposed)', `${classes.length}`]
  ].concat(many.map((m) => [m.thing, `${m.count} (target)`]));

  return { gname, levels, maxPlayers, scale: sc, classes, devices: deviceRows, many, pools, patterns, counts };
}

/**
 * The same for a game somebody described (own-game.js): its own systems and devices, as the AI worked them out, on the few classes any game
 * needs. Nothing comes from the nearest setup's list, which is for another game.
 */
function ownBreakdown({ record, own, parts }) {
  const gname = `fg_${snake(record.name || 'game')}`;
  const maxPlayers = own.span ? own.span[1] : 1;
  const classes = [
    { name: `${gname}_manager`, kind: 'Verse class (device)', pattern: 'Singleton-style service', count: '1 placed in the level', note: 'The one place that owns the game state and hands it to the rest.', tier: 'core' },
    { name: `${gname}_state`, kind: 'Verse class', pattern: 'State machine', count: '1', note: own.timed || own.at('matchStructure').length ? 'Waiting, playing, results: one state at a time.' : 'Title, playing, paused, over: one state at a time.', tier: 'core' },
    { name: `${gname}_events`, kind: 'Verse class', pattern: 'Observer (events)', count: '1', note: 'Systems announce what happened and others listen, so they never need to know each other.', tier: 'core' },
    { name: 'i_resettable', kind: 'Verse interface', pattern: 'Interface', count: '1', note: 'One method, Reset(). Anything with state has it, so a new go starts clean.', tier: 'data' },
    { name: `${gname}_hud`, kind: 'Verse class (device)', pattern: 'Observer (events)', count: '1', note: 'Listens to the events and draws the HUD. Holds no game rules.', tier: 'systems' }
  ];
  const taken = new Set(classes.map((c) => c.name));
  for (const x of parts.systems) {
    const name = `${gname}_${snake(x.name)}`;
    if (!taken.has(name)) { taken.add(name); classes.push({ name, kind: 'Verse class', pattern: 'System', count: '1', note: x.does, tier: 'systems' }); }
  }
  const patterns = [
    ['Singleton-style manager', `${gname}_manager`, 'Only one exists, and everything else holds a reference to it, so there is never a second copy of the game state.'],
    ['State machine', `${gname}_state`, 'The game moves through named states, so "what happens now" has one answer.'],
    ['Observer (events)', `${gname}_events`, 'The HUD, the sound and the systems react to events instead of calling each other, so one can be added or removed alone.'],
    ['Interfaces', 'i_resettable', 'A small promise ("I can be reset") that many classes keep, so starting again is one loop.']
  ];
  const n = parts.systems.length;
  const notes = parts.devicesOnly ? `It is built from Fortnite devices, wired together, with no code.${n ? ` The ${n} jobs below are what the devices have to do between them.` : ''}`
    : `${parts.why ? `${parts.why.replace(/[.\s]*$/, '.')} ` : ''}One manager owns the game state and the systems talk through events${n ? `. The ${n} systems below are this game's own` : ''}.`;
  return { gname, levels: own.levels.n || 1, maxPlayers, scale: scaleOf(record.timeAvailable || 'a-weekend'), classes, devices: [], many: [], pools: [], patterns, counts: [], notes };
}
