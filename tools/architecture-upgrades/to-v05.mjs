// Turns core.json v0.4 into v0.5, one finding at a time. Run once.
import fs from 'node:fs';
const P = new URL('../../public/data/architecture/core.json', import.meta.url);
const a = JSON.parse(fs.readFileSync(P, 'utf8'));
if (a.version !== '0.4.0-draft') throw new Error(`expected v0.4, found ${a.version}`);
const S = (id) => { const s = a.systems.find((x) => x.id === id); if (!s) throw new Error(id); return s; };
const D = (id) => { const d = a.data.find((x) => x.id === id); if (!d) throw new Error(id); return d; };
const M = (id) => { const m = a.modules.find((x) => x.id === id); if (!m) throw new Error(id); return m; };
const C = (id) => { const c = a.commands.find((x) => x.id === id); if (!c) throw new Error(id); return c; };
const E = (id) => { const e = a.events.find((x) => x.id === id); if (!e) throw new Error(id); return e; };
const arr = (o, k) => (o[k] ||= []);
const add = (o, k, ...xs) => { const l = arr(o, k); xs.forEach((x) => { if (!l.some((y) => (y.id || y) === (x.id || x))) l.push(x); }); };
const tag = (o, ...ts) => add(o, 'tags', ...ts);
const sys = (s) => a.systems.splice(a.systems.findIndex((x) => x.layer === 'presentation'), 0, s);
const mod = (before, m) => a.modules.splice(a.modules.findIndex((x) => x.id === before), 0, m);
const cmd = (id, payload, extra = {}) => a.commands.push({ id, payload, ...extra });
const ev = (id, payload, tags) => a.events.push({ id, payload, ...(tags ? { tags } : {}) });
const data = (d) => a.data.push(d);
const content = (d) => { data({ lifetime: 'content', authority: 'replicated', keyedBy: 'game', ...d }); add(S('content'), 'owns', d.id); };
const link = (m, id, on, send, line, extra = {}) => add(M(m), 'links', { id: `${m}.${id}`, on, send, line, ...extra });

a.version = '0.5.0-draft';
a._note = a._note.replace('DRAFT v0.4', 'DRAFT v0.5');
a.rules.push({ id: 'linked', text: 'Systems never call each other. Where one system\'s fact should make another act (the last wave clears, so the level completes), the game file declares a link: on this event, send that command. Modules offer the usual links; a game picks the ones it wants.' });

/* ---------- 1. links: the glue between model systems ---------- */
a.systems.splice(a.systems.findIndex((x) => x.id === 'save'), 0, {
  id: 'links', name: 'Links', layer: 'core', pattern: 'Event-to-command table', instance: 'game', role: 'rules-authority', phase: 'triggers',
  purpose: 'Runs the links the game file declares: when an event happens (and an optional condition over named data holds), send a command, with its fields taken from the event. This is how one module\'s facts make another module act without either knowing the other. What it hears and sends comes from the game file.',
  reads: [], listens: [], sends: [], emits: [], implements: [] });
a.keys.push({ id: 'pair', line: 'One per pair (a player and a villager, two players).' }, { id: 'location', line: 'One per loaded location (a farm, a mine, a town), when players can be in different places at once.' });
// The usual links each module offers. A game file turns one on by naming its id in "links".
link('waves', 'clear-level', 'WaveCleared', 'CompleteLevel', 'The level is complete when its last wave clears.', { if: 'last wave' });
link('levels', 'open-scope', 'LevelLoaded', 'StartScope', 'Loading a level starts its scope (a chamber, a room, a contract).');
link('levels', 'close-scope', 'LevelCompleted', 'EndScope', 'Completing a level ends its scope, so its data settles and resets.');
link('levels', 'offer-on-complete', 'LevelCompleted', 'MakeOffer', 'Completing a level offers its reward pool.');
link('lanes', 'leak-life', 'LaneEnded', 'LoseLife', 'An enemy that reaches the end of its lane costs lives (its livesCost).');
link('lanes', 'leak-despawn', 'LaneEnded', 'DespawnEntity', 'An enemy that reaches the end of its lane is removed.');
link('vitals', 'death-costs-life', 'Died', 'LoseLife', 'A death spends a life from the pool.');
link('hazards', 'kill', 'HazardTriggered', 'Kill', 'A deadly hazard kills on touch (no health needed).');
link('economy', 'bounty', 'Died', 'GrantCurrency', 'A kill pays the killer the bounty in its entity definition.');
link('progression', 'payout-xp', 'OutcomeReached', 'GrantXP', 'The outcome\'s payout grants XP.');
link('economy', 'payout', 'OutcomeReached', 'GrantCurrency', 'The outcome\'s payout grants money.');
link('zones', 'enter-effect', 'ZoneEntered', 'ApplyEffect', 'Entering a zone applies its enter effect (darkness drains sanity).');
link('zones', 'leave-effect', 'ZoneLeft', 'RemoveEffect', 'Leaving a zone removes it.');
link('tilemap', 'use-tool', 'ItemUsed', 'SetTileState', 'Using a tool or seed on a tile changes it, by the item\'s tileAction.');
link('building', 'remove-destroyed', 'Died', 'RemoveStructure', 'A destroyed building is removed.');
// Lanes no longer take lives on their own: that is the leak-life link, so it can be switched off.
S('lanes').sends = ['MoveEntity'];
// Tile edits go through the rules (a tool, energy), not straight from the controls.
C('SetTile').tags = (C('SetTile').tags || []).filter((t) => t !== 'input');
// One-touch death: health is optional.
M('vitals').requires = [];
M('vitals').line = 'Alive, downed, dead and lives: from the health attribute when there is one, or one touch.';
add(S('vitals'), 'handles', 'Kill');
S('vitals').purpose = 'Alive, downed and dead for each entity, and pools of lives. Reads the health attribute when the game has attributes; without them a Kill command is enough (one-touch death).';
cmd('Kill', ['entityId', 'cause']);
D('EntityDefs').fields = [...D('EntityDefs').fields, 'bounty (currency paid to whoever kills it)', 'livesCost (lives lost when it leaks)'];
D('ItemDefs').fields = [...D('ItemDefs').fields, 'tileAction (what using it on a tile does: till, water, plant a crop)'];
D('ZoneDefs').fields = ['zoneId', 'volume', 'properties', 'enterEffect', 'leaveEffect', 'scores (team that scores when the tracked thing enters)'];

/* ---------- 2. games tag model data; more presentation roles ---------- */
a.roles.push(
  { id: 'board', name: 'Board or map view', ue: 'UMG widget or a dedicated actor that draws the board', unity: 'Tilemap or a custom renderer on its own canvas', godot: 'TileMapLayer or a Node2D that draws the board', uefn: 'Grid of props or a Verse UI canvas' },
  { id: 'world-view', name: 'World renderer', ue: 'Instanced Static Meshes (HISM) or Niagara', unity: 'GPU instancing / Entities Graphics', godot: 'MultiMeshInstance', uefn: 'Prop spawning in batches (limited)' });
a.capabilityKey.tags = 'A game file can add tags to the model\'s data, commands and events ("tags"), so the model\'s HUD and menus can show and send them.';

/* ---------- 3. triggers on definitions; slotted offers; items in the world; richer abilities ---------- */
mod('objectives', { id: 'triggers', name: 'Triggers', group: 'Rules', requires: [], needs: [], line: 'Relics, powers, perks and passives: things that do something when an event happens, written in their definitions.' });
sys({ id: 'triggers', name: 'Triggers', layer: 'systems', pattern: 'Data-driven reactions', instance: 'game', role: 'rules-authority', phase: 'triggers', when: ['triggers'],
  purpose: 'Reads the triggers written in item, effect, card and ability definitions ("at the start of each turn, gain 1 block"; "when an enemy dies, heal 3") and, for whoever holds them, sends the command when the event happens. Counts uses per turn or per scope.',
  owns: ['TriggerState'], reads: ['ItemDefs', 'EffectDefs'], readsIf: ['CardDefs', 'AbilityDefs', 'Inventories', 'GrantedAbilities'], hears: ['trigger'],
  sends: [{ id: 'ApplyEffect', optional: true }, { id: 'AddItem', optional: true }, { id: 'GrantCurrency', optional: true }, { id: 'DrawCards', optional: true }, { id: 'SpawnEntity', optional: true }, { id: 'Kill', optional: true }],
  emits: ['Triggered'], implements: ['resettable'] });
data({ id: 'TriggerState', lifetime: 'round', authority: 'server', keyedBy: 'entity', fields: ['holder', 'source (item, effect, card)', 'usesThisTurn', 'usesThisScope'] });
ev('Triggered', ['holder', 'source', 'event'], ['cue', 'hud']);
['Died', 'TurnStarted', 'TurnEnded', 'ItemAdded', 'AbilityActivated', 'EffectApplied', 'CardPlayed', 'ScopeStarted', 'ScopeEnded', 'OfferPicked', 'WaveCleared', 'ItemUsed'].forEach((e) => tag(E(e), 'trigger'));
['ItemDefs', 'EffectDefs', 'CardDefs', 'AbilityDefs'].forEach((d) => { D(d).fields = [...D(d).fields, 'triggers (on event, if, send command)']; });
D('AbilityDefs').fields = [...D('AbilityDefs').fields, 'spawns (entities it summons)', 'targets (filter: team, tags such as flying, range)'];
add(S('abilities'), 'sends', { id: 'SpawnEntity', optional: true });
// Offers: slots, drawing from what the player has, rarity.
D('RewardPools').fields = ['poolId', 'entries (reward, weight, rarity, requires)', 'from (the pool, or the player\'s own items, abilities or effects to upgrade)', 'count', 'unique', 'slot (the slot a reward fills: attack, dash...)'];
data({ id: 'OfferSlots', lifetime: 'run', authority: 'replicated', keyedBy: 'player', fields: ['playerId', 'slot', 'reward'], tags: ['hud', 'menu'] });
add(S('offers'), 'owns', 'OfferSlots');
add(S('offers'), 'readsIf', 'Inventories', 'GrantedAbilities');
add(S('offers'), 'sends', { id: 'RevokeAbility', optional: true });
S('offers').purpose = 'Draws a set of choices from a reward pool (seeded, weighted by rarity, without repeats) or from what the player already has (to upgrade it), shows them, and grants the one picked. A reward for a slot replaces what filled the slot before.';
D('Offers').fields = ['playerId', 'offerId', 'choices (reward, rarity, slot)', 'picked'];
// Items move between containers and the world with their state.
const inv = S('inventory');
add(inv, 'owns', 'WorldItems');
add(inv, 'handles', 'DropItem', 'PickUpItem');
add(inv, 'sends', { id: 'SpawnEntity', optional: true }, { id: 'DespawnEntity', optional: true });
add(inv, 'emits', 'ItemDropped', 'ItemPickedUp');
add(inv, 'implements', 'serializable');
inv.purpose = 'Containers of items (a player, a chest, a machine), each slot with its own state. Items can be dropped or placed into the world as an entity and picked up again, keeping their state.';
data({ id: 'WorldItems', lifetime: 'entity', authority: 'replicated', keyedBy: 'entity', fields: ['entityId', 'itemId', 'count', 'state'] });
cmd('DropItem', ['containerId', 'slot', 'at'], { tags: ['input'] });
cmd('PickUpItem', ['entityId', 'containerId'], { tags: ['input'] });
ev('ItemDropped', ['containerId', 'itemId', 'entityId'], ['progress']);
ev('ItemPickedUp', ['containerId', 'itemId', 'entityId'], ['progress', 'trigger']);

/* ---------- 4. fallbacks say what they turn off; hidden room data; leaving re-checks the win ---------- */
a.capabilityKey.fallback = 'A game can name a fallback for a capability its engine lacks: { "to": what it does instead, "disables": [commands or systems that stop working] }. The checker then warns instead of refusing, and lists what is turned off.';
D('ZoneState').fields = ['zoneId', 'properties'];
data({ id: 'ZoneOccupancy', lifetime: 'round', authority: 'server', keyedBy: 'game', fields: ['zoneId', 'occupants'] });
add(S('zones'), 'owns', 'ZoneOccupancy');
S('zones').purpose = 'Which named area each entity is in (kept on the server, so a hidden-information game does not tell every client who is where), and each area\'s properties (lights off, safe room, cold), which everyone sees. Entering and leaving are events.';
add(S('win'), 'listens', 'PlayerLeft');

/* ---------- 5. tallies, event order, score zones ---------- */
const sc = S('scoring');
add(sc, 'owns', 'Tallies');
add(sc, 'handles', 'AddTally', 'SetTally');
add(sc, 'emits', 'TallyChanged');
sc.purpose = 'Points for each player or team by the score rule, and named tallies beside them (lines cleared, level, goals, saves, assists) for each player, team or the whole game. Rules can read tallies, so the level that speeds up a board is a tally.';
data({ id: 'Tallies', lifetime: 'match', authority: 'replicated', keyedBy: 'player', fields: ['for (a player, a team or the game)', 'name', 'value'], tags: ['hud', 'menu'] });
cmd('AddTally', ['for', 'name', 'amount']);
cmd('SetTally', ['for', 'name', 'value']);
ev('TallyChanged', ['for', 'name', 'value'], ['progress', 'hud']);
add(S('grid'), 'readsIf', 'Tallies');
D('GridDefs').fields = [...D('GridDefs').fields, 'speedFrom (a tally, such as level)', 'rotation (rotation system and kicks)', 'sequence (piece randomiser: bag, random)'];
a.strategies.push({ id: 'points-zone', name: 'Points for a zone', implements: 'scorerule', when: ['scoring'], params: [{ id: 'tracked', kind: 'text', line: 'The entity definition whose entry scores (the ball).' }], line: 'A team scores when the tracked thing enters a zone marked as theirs (a goal). Needs the zones module.' });
add(sc, 'listens', 'ZoneEntered');
D('FlowDef').fields = [...D('FlowDef').fields, 'eventOrder (for an event several systems react to, which goes first)'];

/* ---------- 6. bulk networks own what they move; building ---------- */
const bk = S('bulk');
bk.purpose = 'Steps belts, pipes, power and inserters in one pass per frame. Items on belts belong to the networks; an item crosses into or out of a container only with a TransferItems command to the inventory, batched per frame. Announces only summaries (a network starved, a belt full).';
bk.sends = ['TransferItems'];
bk.reads = ['NetworkDefs'];
bk.readsIf = ['Inventories', 'Structures'];
D('Networks').fields = ['networkId', 'kind (belt | pipe | power | rail | inserter)', 'members', 'lanes (items on each belt lane)', 'flow', 'satisfaction'];
D('NetworkDefs').fields = ['kind', 'capacity', 'speed', 'reach (for inserters: from and to)'];
M('bulk').requires = ['inventory'];
C('PlaceStructure').payload = ['playerId', 'structureId', 'at', 'facing'];
D('Structures').fields = ['entityId', 'structureId', 'owner', 'at', 'facing'];
D('StructureDefs').fields = ['structureId', 'footprint (cells it covers; placing checks they are free)', 'cost (currency or items)', 'entityDef', 'upgradesTo (one or a choice)', 'refund'];
const bd = S('building');
add(bd, 'readsIf', 'Tiles', 'Inventories');
add(bd, 'sends', { id: 'RemoveItem', optional: true });
bd.purpose = 'Placing, upgrading, selling and removing structures. Placing checks the footprint is free (on the tile map when there is one), faces the way asked, and charges currency or items.';

/* ---------- 7. frame-stamped input; physics bodies and prediction ---------- */
a.commands.filter((c) => (c.tags || []).includes('input')).forEach((c) => { if (!c.payload.includes('frame')) c.payload.push('frame'); });
a.ports.splice(a.ports.findIndex((p) => p.id === 'character') + 1, 0, {
  id: 'physics-body', name: 'Physics body', purpose: 'A body moved by forces (a car, a ball, a thrown prop), predicted and corrected on the network.',
  targets: { ue: 'APawn with a simulating UPrimitiveComponent (Chaos) + Network Physics Component', unity: 'Rigidbody + Netcode for Entities physics prediction', godot: 'RigidBody3D/2D with a custom rollback buffer', uefn: 'Physics-enabled props (limited; no client prediction)' } });
const mo = S('motion');
mo.uses = ['movementrule', { id: 'character', optional: true }, { id: 'physics-body', optional: true }];
mo.purpose = 'Moves bodies by their movement profile: each entity definition names its profile and movement rule, so a car, a ball and a character can move differently in one game. Characters live in the engine\'s character port and physics bodies in its physics-body port. Owns position, rotation, velocities, movement resources and timers, so they can be snapshotted, predicted, rolled back and saved. Input commands carry the frame they were made on.';
const np = a.strategies.find((s) => s.id === 'net-predicted');
np.params = [{ id: 'predicts', kind: 'data', line: 'The data predicted and corrected together (Motion for every body, the ball included).' }];
np.line = 'Clients run movement ahead from frame-stamped input and correct from the server, for every body named in the settings (cars and the ball together).';

/* ---------- 8. relationships, schedules, several locations ---------- */
mod('dialogue', { id: 'relationships', name: 'Relationships', group: 'People', requires: [], needs: [], line: 'How each player stands with each character (friendship, affinity, romance), kept per pair.' });
sys({ id: 'relationships', name: 'Relationships', layer: 'systems', pattern: 'Per-pair ledger', instance: 'game', role: 'saved', phase: 'commands', when: ['relationships'],
  purpose: 'A value for each pair (a player and a villager, two players) with named levels and limits per day, changed by gifts, talk and events.',
  owns: ['Affinity'], reads: ['RelationshipDefs'], handles: ['AdjustAffinity'], emits: ['AffinityChanged'], implements: ['serializable'] });
data({ id: 'Affinity', lifetime: 'saved', authority: 'replicated', keyedBy: 'pair', fields: ['a', 'b', 'value', 'level', 'todayCount'], tags: ['menu'] });
content({ id: 'RelationshipDefs', fields: ['with', 'levels', 'gifts (loved, liked, disliked)', 'dailyLimit'] });
cmd('AdjustAffinity', ['a', 'b', 'amount', 'reason']);
ev('AffinityChanged', ['a', 'b', 'value', 'level'], ['progress', 'menu', 'trigger']);
const dl = S('dialogue');
add(dl, 'readsIf', 'Affinity');
dl.purpose = 'Conversations from the dialogue table. The line said is the highest-priority one whose conditions hold (flags, affinity, time), so characters respond to what has happened.';
D('DialogueDefs').fields = ['nodeId', 'speaker', 'line', 'conditions (flags, affinity, time)', 'priority', 'choices', 'setsFlag'];
D('AiDefs').fields = ['aiId', 'behaviour', 'senses', 'abilities', 'schedule (where to be and what to do by time of day and season)'];
add(S('ai'), 'readsIf', 'Calendar');
S('ai').purpose = 'Decides what computer-controlled entities do, using the AI table: on its own clock in real time, once per turn in a turn-based game (choosing and showing an intent), or by a daily timetable read from the calendar. It sends the same commands a player would.';
const lv = S('levels');
D('LevelState').keyedBy = 'location';
D('LevelState').fields = ['location', 'levelId', 'loaded', 'occupants', 'completed', 'offered'];
C('LoadLevel').payload = [...C('LoadLevel').payload, 'location (to keep several loaded at once)'];
add(lv, 'handles', 'MovePlayerTo');
lv.purpose = 'Which levels are loaded, one per location when players can be in different places at once (the farm, the mine), who is in each, and moving players between them.';
cmd('MovePlayerTo', ['playerId', 'location', 'at']);
D('Players').fields = ['playerId', 'name', 'ready', 'connected', 'location'];
a.homes.splice(a.homes.length, 0,
  { match: { keyedBy: 'pair' }, ue: 'Replicated map keyed by (player, character) on the GameState or a manager', unity: 'NetworkList of pair entries on a manager', godot: 'Synchronized dictionary keyed by pair', uefn: 'weak_map keyed by player, holding a map by character' },
  { match: { keyedBy: 'location' }, ue: 'One streamed sub-level per location, state on a manager actor', unity: 'Additive scene per location, state on a manager', godot: 'One SubViewport or scene per location', uefn: 'Areas of one island (no separate levels)' });

['adventure_rpg', 'social_roleplay'].forEach((p) => a.presets.find((x) => x.id === p).modules.push('relationships'));
a.presets.find((x) => x.id === 'card_board').modules.push('triggers');

fs.writeFileSync(P, `${JSON.stringify(a, null, 2)}\n`);
console.log('v0.5 written:', a.systems.length, 'systems,', a.modules.length, 'modules,', a.data.length, 'data,', a.commands.length, 'commands,', a.events.length, 'events');
