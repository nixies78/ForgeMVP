// Turns core.json v0.5 into v0.6, one finding at a time. Run once.
import fs from 'node:fs';
const P = new URL('../../public/data/architecture/core.json', import.meta.url);
const a = JSON.parse(fs.readFileSync(P, 'utf8'));
if (a.version !== '0.5.0-draft') throw new Error(`expected v0.5, found ${a.version}`);
const S = (id) => { const s = a.systems.find((x) => x.id === id); if (!s) throw new Error(id); return s; };
const D = (id) => { const d = a.data.find((x) => x.id === id); if (!d) throw new Error(id); return d; };
const M = (id) => { const m = a.modules.find((x) => x.id === id); if (!m) throw new Error(id); return m; };
const C = (id) => { const c = a.commands.find((x) => x.id === id); if (!c) throw new Error(id); return c; };
const E = (id) => { const e = a.events.find((x) => x.id === id); if (!e) throw new Error(id); return e; };
const arr = (o, k) => (o[k] ||= []);
const add = (o, k, ...xs) => { const l = arr(o, k); xs.forEach((x) => { if (!l.some((y) => (y.id || y) === (x.id || x))) l.push(x); }); };
const del = (o, k, id) => { o[k] = (o[k] || []).filter((y) => (y.id || y) !== id); };
const sys = (s) => a.systems.splice(a.systems.findIndex((x) => x.layer === 'presentation'), 0, s);
const mod = (before, m) => a.modules.splice(a.modules.findIndex((x) => x.id === before), 0, m);
const cmd = (id, payload, extra = {}) => a.commands.push({ id, payload, ...extra });
const ev = (id, payload, tags) => a.events.push({ id, payload, ...(tags ? { tags } : {}) });
const data = (d) => a.data.push(d);
const content = (d) => { data({ lifetime: 'content', authority: 'replicated', keyedBy: 'game', ...d }); add(S('content'), 'owns', d.id); };
const link = (m, id, on, send, line, extra = {}) => add(M(m), 'links', { id: `${m}.${id}`, on, send, line, ...extra });

a.version = '0.6.0-draft';
a._note = a._note.replace('DRAFT v0.5', 'DRAFT v0.6');

/* ---------- 1. richer links ---------- */
a.rules.find((r) => r.id === 'linked').text = 'Systems never call each other. Where one system\'s fact should make another act, the game file declares a link: on this event, send that command. A link can set fixed values, map event fields and data onto command fields, compute simple expressions, send once per player or team, carry a condition over named data, and be ordered against other links on the same event. Modules offer the usual links; a game can use one as it is or adjust it.';
S('links').purpose = 'Runs the links the game file declares. For each event, it runs the links that wait for it in their order: checks the condition over named data, then sends the command once (or once per player, team or matching entity), with fields set from fixed values, the event, named data, or a simple expression (+ - * / min max, no loops). What it hears and sends comes from the game file.';
a.linkFormat = {
  _note: 'The shape of one link in a game file. The checker validates every part except the meaning of an expression.',
  fields: [
    { id: 'use', line: 'A module\'s link id to start from; the other fields adjust it.' },
    { id: 'on', line: 'The event that fires it.' },
    { id: 'send', line: 'The command it sends.' },
    { id: 'if', line: 'A condition: { "reads": [data ids], "test": "expression" }, for example Lives.left > 0. A plain string is allowed but the checker cannot see into it.' },
    { id: 'set', line: 'Fixed values for command fields: { "scope": "round" }.' },
    { id: 'map', line: 'Command fields from the event or data: { "entityId": "event.victim", "amount": "EntityDefs.bounty" }.' },
    { id: 'expr', line: 'Command fields computed by a simple expression over the event and data: { "left": "Lives.left + 1" }.' },
    { id: 'forEach', line: 'Send once per: player, team, or a data id (each matching row).' },
    { id: 'order', line: 'A number: lower runs first among links on the same event.' }
  ]
};

/* ---------- 2. payloads carry what the next system needs ---------- */
C('UseItem').payload = ['containerId', 'itemId', 'target (a cell or an entity)', 'frame'];
E('ItemUsed').payload = ['containerId', 'itemId', 'target', 'consumed (true when the use spends the item)'];
D('ItemDefs').fields = [...D('ItemDefs').fields, 'consumedOnUse'];
C('StopLane').payload = ['entityId', 'reason (blocked, arrived)', 'blocker'];
E('PieceLocked').payload = ['cells', 'how (gravity | soft drop | hard drop | spin)', 'dropDistance', 'spin (none | mini | full)'];
C('MoveAction').payload = ['entityId', 'action (any action the entity\'s movement profile names: jump, dash, boost, powerslide...)', 'phase (pressed | held | released)', 'frame'];
D('MovementDefs').fields = [...D('MovementDefs').fields, 'actions (the named actions this profile accepts, and what each does)'];
C('SetItemState').payload = ['containerId or entityId (an item in a container, or one lying in the world)', 'slot', 'state'];
C('StartWave').payload = ['wave', 'calledEarlyBy', 'secondsEarly'];
E('WaveStarted').payload = ['wave', 'calledEarlyBy', 'secondsEarly'];
E('OutcomeReached').payload = ['winner', 'reason', 'results (per player: grade, payout)'];
E('Died').payload = ['entityId', 'by', 'defId'];

/* ---------- 3. tallies as their own module ---------- */
mod('scoring', { id: 'tallies', name: 'Tallies and timers', group: 'Rules', requires: [], needs: [], line: 'Named counters and timers (deaths, depth, lines, best time), per player, team or game, with best values that can be saved.' });
const sc = S('scoring');
del(sc, 'owns', 'Tallies');
del(sc, 'handles', 'AddTally'); del(sc, 'handles', 'SetTally');
del(sc, 'emits', 'TallyChanged');
add(sc, 'readsIf', 'Tallies');
sc.purpose = 'Points for each player or team by the score rule. The score rule can read tallies.';
sys({ id: 'tallies', name: 'Tallies and timers', layer: 'systems', pattern: 'Counters', instance: 'game', role: 'match-state', phase: 'commands', ticks: true, when: ['tallies'],
  purpose: 'Named counters (deaths, depth, lines, goals) and run timers for each player, team or the game, and the best value of each, which can be kept between sessions. Any rule may read them.',
  owns: ['Tallies', 'TallyBests'], handles: ['AddTally', 'SetTally', 'StartTallyTimer', 'StopTallyTimer'], emits: ['TallyChanged', 'NewBest'], implements: ['resettable', 'serializable'] });
D('Tallies').fields = ['for (a player, a team or the game)', 'name', 'value', 'timerStartedAt (when it is a running timer)'];
data({ id: 'TallyBests', lifetime: 'saved', authority: 'replicated', keyedBy: 'player', fields: ['for', 'name', 'best', 'lowerIsBetter'], tags: ['menu'] });
cmd('StartTallyTimer', ['for', 'name']);
cmd('StopTallyTimer', ['for', 'name']);
ev('NewBest', ['for', 'name', 'best'], ['progress', 'menu']);
M('scoring').line = 'Points, by a swappable score rule (tallies are their own module).';
['puzzle_mystery', 'platforming'].forEach((p) => a.presets.find((x) => x.id === p).modules.push('tallies'));

/* ---------- 4. a rule that fills the outcome's grade and payout ---------- */
a.interfaces.push({ id: 'payoutrule', name: 'Payout rule', methods: ['resultsFor(outcome, state, settings)'], line: 'Works out each player\'s grade and payout when the outcome is reached.' });
add(S('win'), 'uses', { id: 'payoutrule', optional: true });
add(S('win'), 'readsIf', 'Tallies', 'Lives');
S('win').purpose = 'Decides the outcome by the win rule, then, when the game picks a payout rule, each player\'s grade and payout (stars from lives left, pay from evidence found), and announces both.';
D('Outcome').fields = ['winner', 'reason', 'results (per player: grade, payout)'];
a.strategies.push(
  { id: 'payout-table', name: 'Grades from thresholds', implements: 'payoutrule', when: ['win'], params: [{ id: 'reads', kind: 'data', line: 'The data the grade is read from (Lives, a tally).' }, { id: 'grades', kind: 'text', line: 'Thresholds and the payout for each grade: 3 stars at 18+ lives, 2 at 6+...' }], line: 'A grade from thresholds over named data, and a payout per grade.' },
  { id: 'payout-formula', name: 'Payout by formula', implements: 'payoutrule', when: ['win'], params: [{ id: 'reads', kind: 'data', line: 'Data the formula reads.' }, { id: 'formula', kind: 'text', line: 'For example: 30 * evidenceFound + 10 * photos.' }], line: 'Each player\'s payout from a formula over named data.' });

/* ---------- 5. offers, shops, upgrades ---------- */
D('RewardPools').fields = ['poolId', 'entries (reward, kind: grant | upgrade | remove, weight, rarity, slot, requires)', 'from (the pool, or the player\'s own items, abilities, effects or cards)', 'count', 'unique'];
const of = S('offers');
add(of, 'sends', { id: 'RemoveEffect', optional: true }, { id: 'RemoveItem', optional: true }, { id: 'RemoveCard', optional: true }, { id: 'UpgradeCard', optional: true });
of.purpose = 'Draws a set of choices from a reward pool (seeded, weighted by rarity, without repeats) or from what the player already has, shows them, and carries out the one picked: grant it, upgrade it (raise its level by one, as its definition says) or remove it. A reward for a slot replaces what filled the slot.';
D('ShopDefs').fields = ['offerId', 'sells (an item, card, ability, unlock, or a removal)', 'price (amount and currency)', 'stock', 'restocks (round | run | never)'];
const sh = S('shop');
add(sh, 'sends', { id: 'AddCard', optional: true }, { id: 'RemoveCard', optional: true }, { id: 'GrantAbility', optional: true }, { id: 'GrantUnlock', optional: true });
sh.sends = sh.sends.map((x) => (x === 'AddItem' ? { id: 'AddItem', optional: true } : x));
sh.purpose = 'Offers and stock. A purchase checks the wallet, spends the named currency and gives what is sold (an item, a card, an ability, a removal or a permanent unlock) as one step, or fails cleanly. Stock restocks per round, per run or never.';
M('shop').requires = ['economy'];
D('ShopStock').lifetime = 'match';
D('ShopStock').lifetimeBy = { restock: 'round' };
const bd = S('building');
add(bd, 'handles', 'UpgradeSkill');
add(bd, 'emits', 'StructureUpgraded', 'StructureSold');
D('Structures').fields = [...D('Structures').fields, 'skillRanks'];
D('StructureDefs').fields = [...D('StructureDefs').fields, 'skills (name, ranks, cost per rank, effect per rank)'];
cmd('UpgradeSkill', ['playerId', 'entityId', 'skill'], { tags: ['choice'], reply: true });
ev('StructureUpgraded', ['entityId', 'to', 'skill', 'rank'], ['progress', 'cue', 'trigger']);
ev('StructureSold', ['entityId', 'refund'], ['progress', 'cue']);

/* ---------- 6. encounters, run maps, chunked generation, starting loadouts ---------- */
mod('waves', { id: 'encounters', name: 'Encounters', group: 'Rules', requires: [], needs: [], line: 'A single fight or event from a table (an enemy group, an elite, a boss), started and cleared, with no waves.' });
sys({ id: 'encounters', name: 'Encounters', layer: 'systems', pattern: 'Fight table', instance: 'game', role: 'rules-authority', phase: 'rules', when: ['encounters'],
  purpose: 'Starts an encounter from the encounter table (spawns its group, starts turns if the game has them) and says when it is cleared or lost.',
  owns: ['EncounterState'], reads: ['EncounterDefs'], handles: ['StartEncounter'], listens: ['Died'], sends: ['SpawnEntity', { id: 'StartTurns', optional: true }], emits: ['EncounterStarted', 'EncounterCleared'], implements: ['resettable'] });
data({ id: 'EncounterState', lifetime: 'round', authority: 'replicated', keyedBy: 'game', fields: ['encounterId', 'alive', 'cleared'], tags: ['hud'] });
content({ id: 'EncounterDefs', fields: ['encounterId', 'group (entity defs)', 'kind (normal | elite | boss | event)', 'rewardPool'] });
cmd('StartEncounter', ['encounterId']);
ev('EncounterStarted', ['encounterId'], ['hud', 'trigger']);
ev('EncounterCleared', ['encounterId'], ['progress', 'outcome', 'trigger']);
link('encounters', 'clear-level', 'EncounterCleared', 'CompleteLevel', 'The level is complete when its encounter is cleared.');
link('levels', 'start-encounter', 'LevelLoaded', 'StartEncounter', 'Loading a fight room starts its encounter.', { map: { encounterId: 'LevelDefs.encounter' } });
mod('procgen', { id: 'runmap', name: 'Run map', group: 'World', requires: ['levels'], needs: [], line: 'A generated map of rooms to choose a path through (a node map, a branching route).' });
sys({ id: 'runmap', name: 'Run map', layer: 'systems', pattern: 'Graph walk', instance: 'game', role: 'match-state', phase: 'rules', when: ['runmap'],
  purpose: 'Generates a map of nodes for the run from the map table (seeded), shows it, and moves the player along the edge they choose, loading that node\'s level.',
  owns: ['RunMap'], reads: ['RunMapDefs'], handles: ['GenerateRunMap', 'ChooseNode'], sends: ['LoadLevel'], emits: ['RunMapGenerated', 'NodeChosen'], uses: ['random'], implements: ['resettable', 'serializable'] });
data({ id: 'RunMap', lifetime: 'run', authority: 'replicated', keyedBy: 'game', fields: ['nodes (id, kind, level, row)', 'edges', 'current', 'visited'], tags: ['menu', 'hud'] });
content({ id: 'RunMapDefs', fields: ['rows', 'width', 'node kinds and weights', 'rules (no two shops in a row, a boss at the end)'] });
cmd('GenerateRunMap', ['seed']);
cmd('ChooseNode', ['playerId', 'nodeId'], { tags: ['choice'] });
ev('RunMapGenerated', [], ['menu']);
ev('NodeChosen', ['nodeId', 'kind'], ['progress', 'trigger']);
D('LevelDefs').fields = [...D('LevelDefs').fields, 'encounter'];
a.keys.push({ id: 'chunk', line: 'One per chunk of an endless world, generated when someone comes near.' });
const pg = S('procgen');
M('procgen').needs = [];
M('procgen').line = 'Layouts built from a seed: once at the start, or chunk by chunk as players explore. A game that builds meshes at runtime also needs procedural geometry.';
add(pg, 'owns', 'Chunks');
add(pg, 'handles', 'GenerateChunk');
add(pg, 'emits', 'ChunkGenerated');
pg.sends = [{ id: 'SpawnEntity', optional: true }, { id: 'SetTile', optional: true }];
add(pg, 'implements', 'serializable');
pg.purpose = 'Builds a layout from the seed and the generation tables: the whole thing at the start of a round or run, or one chunk at a time as players come near. It can place tiles or spawn entities.';
data({ id: 'Chunks', lifetime: 'match', authority: 'replicated', keyedBy: 'chunk', fields: ['chunk', 'generated', 'resources'] });
cmd('GenerateChunk', ['chunk']);
ev('ChunkGenerated', ['chunk'], []);
a.homes.push({ match: { keyedBy: 'chunk' }, ue: 'World Partition cell or a runtime grid of actors', unity: 'Addressable scene or a chunk manager', godot: 'Chunk scenes loaded by a manager node', uefn: 'Not supported: islands are fixed in size' });
D('EntityDefs').fields = [...D('EntityDefs').fields, 'startLoadout (items, cards, abilities, relics it starts with)', 'lifespan (seconds; despawned after)'];

/* ---------- 7. lifespans, moving anything between locations, AI goals, teleports ---------- */
const en = S('entities');
en.ticks = true;
en.purpose = 'Every character, enemy, prop and piece has an id and a definition row. Spawning and despawning go through here, reusing pooled entities where it can. An entity with a lifespan is despawned when it runs out.';
D('EntityRegistry').fields = ['entityId', 'defId', 'owner', 'pooled', 'expiresAt', 'location'];
D('EntityRegistry').timed = true;
a.commands = a.commands.filter((c) => c.id !== 'MovePlayerTo');
const lv = S('levels');
del(lv, 'handles', 'MovePlayerTo');
add(lv, 'handles', 'MoveToLocation');
cmd('MoveToLocation', ['entityId (a player or a character)', 'location', 'at']);
ev('LocationChanged', ['entityId', 'location'], ['progress', 'trigger']);
add(lv, 'emits', 'LocationChanged');
lv.purpose = 'Which levels are loaded, one per location when players can be in different places at once (the farm, the mine), who and what is in each, and moving players and characters between them.';
const mo = S('motion');
add(mo, 'handles', 'Teleport');
cmd('Teleport', ['entityId', 'at', 'resetVelocity']);
const ai = S('ai');
add(ai, 'handles', 'SetAiGoal');
add(ai, 'sends', { id: 'MoveToLocation', optional: true });
cmd('SetAiGoal', ['entityId or group', 'goal', 'target']);
D('Paths').fields = ['entityId', 'goal', 'points', 'index', 'shared (one flow field per goal, for crowds)'];
D('AiDefs').fields = [...D('AiDefs').fields.filter((f) => !f.startsWith('schedule')), 'schedule (where to be and what to do by time of day, season and weather, in any location)'];
D('GameRules').fields = [...D('GameRules').fields.filter((f) => f !== 'respawnSeconds'), 'respawnSeconds (delay before a dead player respawns)'];
link('spawning', 'respawn', 'Died', 'SpawnEntity', 'A dead player respawns after GameRules.respawnSeconds.');

/* ---------- 8. reveals, a director, batches ---------- */
mod('roles', { id: 'reveals', name: 'Reveals', group: 'People', requires: [], needs: ['hidden-info'], line: 'Showing chosen players part of hidden data, or a summary of it (the admin map\'s counts, a detective\'s check).' });
sys({ id: 'reveals', name: 'Reveals', layer: 'systems', pattern: 'Per-player view', instance: 'game', role: 'rules-authority', phase: 'rules', when: ['reveals'],
  purpose: 'Keeps, for each player, the parts of hidden data they may see right now: a summary (how many people are in each room) or a single fact (this player\'s role). The server writes it from the hidden data; only that player receives it.',
  owns: ['Reveals'], readsIf: ['ZoneOccupancy', 'Roles', 'Secret', 'AiState'], handles: ['RevealTo', 'HideFrom'], emits: ['Revealed'], implements: ['resettable'] });
data({ id: 'Reveals', lifetime: 'round', authority: 'owner', keyedBy: 'player', fields: ['playerId', 'what (data id and filter, or summary)', 'value', 'until'], tags: ['hud', 'menu'] });
cmd('RevealTo', ['playerId', 'what', 'summary (count | exists | value)', 'seconds']);
cmd('HideFrom', ['playerId', 'what']);
ev('Revealed', ['playerId', 'what'], ['hud', 'cue']);
mod('perception', { id: 'director', name: 'Director', group: 'Characters', requires: ['ai'], needs: [], line: 'Paces a hidden antagonist or the enemies overall: builds tension, chooses when to strike, backs off.' });
sys({ id: 'director', name: 'Director', layer: 'systems', pattern: 'Pacing loop', instance: 'game', role: 'rules-authority', phase: 'rules', ticks: true, when: ['director'],
  purpose: 'Reads how the players are doing (health, sanity, tallies, where they are) and keeps an intensity, by the director rule. When it is time, it gives AI new goals, starts a hunt or a wave, or changes a zone; then it backs off.',
  owns: ['DirectorState'], reads: ['DirectorDefs'], readsIf: ['AttributeState', 'LifeState', 'Tallies', 'ZoneOccupancy'], sends: ['SetAiGoal', { id: 'StartWave', optional: true }, { id: 'SetZoneProperty', optional: true }, { id: 'ActivateAbility', optional: true }, { id: 'AddTag', optional: true }],
  emits: ['IntensityChanged'], uses: ['random'], implements: ['resettable'] });
data({ id: 'DirectorState', lifetime: 'round', authority: 'server', keyedBy: 'game', fields: ['intensity', 'phase (build | strike | relax)', 'nextAt'] });
content({ id: 'DirectorDefs', fields: ['inputs (data it reads and weights)', 'thresholds', 'actions per phase', 'perType (behaviour by the hidden answer)'] });
ev('IntensityChanged', ['phase'], ['cue']);
['survival_horror'].forEach((p) => a.presets.find((x) => x.id === p).modules.push('director'));
const ti = C('TransferItems');
ti.payload = ['moves (one or many: from, to, itemId, count)'];
ti.batch = true;
a.capabilityKey.batch = 'A command marked batch carries a list, so a system that moves thousands of things a frame sends one command, not thousands.';
link('bulk', 'connect-placed', 'StructurePlaced', 'ConnectNetwork', 'A placed belt, pipe or pole joins the network next to it.');

fs.writeFileSync(P, `${JSON.stringify(a, null, 2)}\n`);
console.log('v0.6 written:', a.systems.length, 'systems,', a.modules.length, 'modules,', a.data.length, 'data,', a.commands.length, 'commands,', a.events.length, 'events');
