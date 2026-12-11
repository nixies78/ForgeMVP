// v0.7 -> v0.8: command effects (a runnable dry run), rules as links, formulas as expressions, and the v0.7 findings.
import fs from 'node:fs';

const file = new URL('../../public/data/architecture/core.json', import.meta.url);
const a = JSON.parse(fs.readFileSync(file, 'utf8'));
const cmd = (id) => { const c = a.commands.find((x) => x.id === id); if (!c) throw new Error(`no command ${id}`); return c; };
const ev = (id) => { const e = a.events.find((x) => x.id === id); if (!e) throw new Error(`no event ${id}`); return e; };
const data = (id) => { const d = a.data.find((x) => x.id === id); if (!d) throw new Error(`no data ${id}`); return d; };
const strat = (id) => { const s = a.strategies.find((x) => x.id === id); if (!s) throw new Error(`no strategy ${id}`); return s; };
const link = (id) => { for (const m of a.modules) { const l = (m.links || []).find((x) => x.id === id); if (l) return l; } throw new Error(`no link ${id}`); };
const sys = (id) => { const s = a.systems.find((x) => x.id === id); if (!s) throw new Error(`no system ${id}`); return s; };
const addField = (list, f) => { const name = f.split(' ')[0]; if (!list.some((x) => x.split(' ')[0] === name)) list.push(f); };

a.version = '0.8.0-draft';

/* ---- payload and data fixes the effects need ---- */
['AddTally', 'SetTally', 'StartTallyTimer', 'StopTallyTimer'].forEach((c) => addField(cmd(c).payload, 'key (the extra key: a chapter, a level; empty for none)'));
['TallyChanged', 'NewBest'].forEach((e) => addField(ev(e).payload, 'key'));
data('Scores').fields = ['who (a player or team id)', 'points'];
addField(data('Timers').fields, 'for');
addField(data('Timers').fields, 'data');
addField(ev('Died').payload, 'cause');
addField(cmd('ApplyEffect').payload, 'magnitude (how much: damage, stacks of poison, the block amount; empty uses the effect\'s own)');
addField(ev('EffectApplied').payload, 'magnitude');
addField(data('ActiveEffects').fields, 'magnitude');
addField(data('GrantedAbilities').fields, 'level (1 when granted; raised by RankUpAbility)');
addField(data('LevelDefs').fields, 'tags (kinds of level: elite, shop, boss, rest)');
ev('DifficultyChanged').payload = ['total', 'level', 'modifiers (id, rank)'];
addField(cmd('CompleteObjective').payload, 'playerId (empty when shared)');
addField(ev('ObjectiveUpdated').payload, 'playerId');
addField(ev('ObjectiveCompleted').payload, 'playerId');
addField(data('Players').fields, 'entityId (the character this player controls, if any)');
addField(cmd('SpawnEntity').payload, 'entityId (optional: the id to give it; empty makes one)');
addField(data('ZoneState').fields, 'properties');
data('ZoneState').fields = ['zoneId', 'properties (list of { property, value })'];
cmd('ConnectNetwork').payload = ['entityId', 'networkId (empty: join the network next to it, or start one)'];
addField(cmd('CallVote').payload, 'eligible (player ids who may vote; empty means every living player)');
addField(data('Votes').fields, 'eligible');
addField(ev('Landed').payload, 'safe (true on solid, still ground: not a hazard, not moving)');
addField(data('WorldItems').fields, 'heldBy (a player holding it until a confirm event; empty when lying free)');
addField(cmd('PickUpItem').payload, 'holdUntil (an event id: the item is held, and only added to the container when that event comes for the holder)');
data('RecipeDefs').fields = data('RecipeDefs').fields.map((f) => (f.startsWith('requires') ? 'requires (unlock ids; production refuses SetRecipe until the owner has them all)' : f));

/* ---- new commands and events ---- */
const newCmd = (c) => { if (!a.commands.some((x) => x.id === c.id)) a.commands.push(c); };
const newEv = (e) => { if (!a.events.some((x) => x.id === e.id)) a.events.push(e); };
newCmd({ id: 'RankUpAbility', payload: ['entityId', 'abilityId', 'by (how many ranks; empty is 1)'] });
newCmd({ id: 'ResetCooldown', payload: ['entityId', 'abilityId', 'seconds (the new cooldown; 0 makes it ready)'] });
newCmd({ id: 'MoveCard', payload: ['playerId', 'cardId', 'from (draw | hand | discard | exhaust | deck)', 'to (draw | hand | discard | exhaust | deck)', 'position (top | bottom | random)'] });
newEv({ id: 'CardMoved', payload: ['playerId', 'cardId', 'from', 'to'] });
newEv({ id: 'AbilityRanked', payload: ['entityId', 'abilityId', 'level'] });
newEv({ id: 'AbilityGranted', payload: ['entityId', 'abilityId'] });
newEv({ id: 'DeviceReading', payload: ['itemId', 'holder', 'kind (emf, temperature, spirit-box: what it measures)', 'value', 'source (the entity it read, if any)'] });
newEv({ id: 'Manifested', payload: ['entityId', 'kind (an appearance, a sound, a thrown object)', 'location'] });
addField(cmd('AddCard').payload, 'pile (deck | draw | hand | discard; empty is deck)');
data('CardDefs').fields = [...new Set([...data('CardDefs').fields, 'type (attack | skill | power | status | curse)', 'target (enemy | all-enemies | self | none)', 'flags (ethereal, innate, unplayable)'])];
if (!a.data.some((d) => d.id === 'TeleportLinks')) a.data.push({ id: 'TeleportLinks', lifetime: 'content', authority: 'server', keyedBy: 'game', fields: ['nodeId', 'to (the node ids it connects to)', 'at (where it puts you)'], line: 'Linked teleport points: vents, doors between rooms, fast travel. A link on Interacted reads it and sends Teleport.' });

// Systems that handle or announce the new ones.
const handles = (sid, ids) => { const s = sys(sid); s.handles = [...new Set([...(s.handles || []), ...ids])]; };
const emits = (sid, ids) => { const s = sys(sid); s.emits = [...new Set([...(s.emits || []), ...ids])]; };
handles('abilities', ['RankUpAbility', 'ResetCooldown']);
emits('abilities', ['AbilityRanked', 'AbilityGranted']);
handles('cards', ['MoveCard']);
emits('cards', ['CardMoved']);
const itemsSys = a.systems.find((s) => (s.handles || []).includes('UseItem')) || a.systems.find((s) => s.id === 'inventory');
emits(itemsSys.id, ['DeviceReading']);
const aiSys = a.systems.find((s) => s.id === 'ai') || a.systems.find((s) => (s.handles || []).includes('SetAiGoal'));
emits(aiSys.id, ['Manifested']);
sys('motion').owns = (sys('motion').owns || []).filter((d) => d !== 'TeleportLinks');
sys('content').owns = [...new Set([...(sys('content').owns || []), 'TeleportLinks'])];

/* ---- the three link bugs scenarios found ---- */
Object.assign(link('building.remove-destroyed'), { if: { reads: ['Structures'], test: 'exists(Structures[event.entityId])' }, map: { entityId: 'event.entityId' } });
Object.assign(link('tilemap.harvest'), { map: { containerId: 'event.playerId', itemId: 'TileDefs[event.tileId].harvest.itemId', count: 'default(TileDefs[event.tileId].harvest.count, 1)' } });
Object.assign(link('bulk.connect-placed'), { map: { entityId: 'event.entityId' }, set: { networkId: '' } });

/* ---- command effects ---- */
const E = (id, effect) => { cmd(id).effect = effect; };
const T = { for: 'cmd.for', name: 'cmd.name', key: 'cmd.key' };
E('AddTally', [{ data: 'Tallies', op: 'upsert', match: T, set: { previous: 'default(old.value, 0)', value: 'default(old.value, 0) + default(cmd.amount, 1)' },
  emits: [{ event: 'TallyChanged', map: { for: 'cmd.for', name: 'cmd.name', key: 'cmd.key', value: 'row.value', previous: 'row.previous' } }] }]);
E('SetTally', [{ data: 'Tallies', op: 'upsert', match: T, set: { previous: 'default(old.value, 0)', value: 'cmd.value' },
  emits: [{ event: 'TallyChanged', map: { for: 'cmd.for', name: 'cmd.name', key: 'cmd.key', value: 'row.value', previous: 'row.previous' }, if: 'row.value != row.previous' }] }]);
E('AddTag', [{ data: 'Tags', op: 'upsert', match: { entityId: 'cmd.entityId' }, set: { tags: 'addTo(old.tags, cmd.tag)' },
  emits: [{ event: 'TagChanged', map: { entityId: 'cmd.entityId', tag: 'cmd.tag', added: 'true' }, if: 'not has(old.tags, cmd.tag)' }] }]);
E('RemoveTag', [{ data: 'Tags', op: 'update', match: { entityId: 'cmd.entityId' }, set: { tags: 'removeFrom(old.tags, cmd.tag)' },
  emits: [{ event: 'TagChanged', map: { entityId: 'cmd.entityId', tag: 'cmd.tag', added: 'false' }, if: 'has(old.tags, cmd.tag)' }] }]);
const W = { playerId: 'cmd.playerId', currency: 'cmd.currency' };
const walletChanged = { event: 'CurrencyChanged', map: { playerId: 'cmd.playerId', currency: 'cmd.currency', amount: 'row.amount', previous: 'default(old.amount, 0)' } };
E('GrantCurrency', [{ data: 'Wallets', op: 'upsert', match: W, set: { amount: 'default(old.amount, 0) + cmd.amount' }, emits: [walletChanged] }]);
cmd('SpendCurrency').refuse = 'default(Wallets[cmd.playerId][cmd.currency].amount, 0) < cmd.amount';
E('SpendCurrency', [{ data: 'Wallets', op: 'update', match: W, set: { amount: 'old.amount - cmd.amount' }, emits: [walletChanged] }]);
E('SetFlag', [{ data: 'Flags', op: 'upsert', match: { key: 'cmd.key' }, set: { value: 'cmd.value' }, emits: [{ event: 'FlagChanged', map: { key: 'cmd.key', value: 'cmd.value' }, if: 'old.value != cmd.value' }] }]);
E('SetLives', [{ data: 'Lives', op: 'upsert', match: { pool: 'cmd.pool' }, set: { left: 'cmd.left' }, emits: [{ event: 'LivesOut', map: { pool: 'cmd.pool' }, if: 'row.left <= 0 and default(old.left, 1) > 0' }] }]);
E('LoseLife', [{ data: 'Lives', op: 'upsert', match: { pool: 'cmd.pool' }, set: { left: 'max(default(old.left, 0) - default(cmd.count, 1), 0)' }, emits: [{ event: 'LivesOut', map: { pool: 'cmd.pool' }, if: 'row.left <= 0 and default(old.left, 0) > 0' }] }]);
E('AwardPoints', [{ data: 'Scores', op: 'upsert', match: { who: 'cmd.who' }, set: { points: 'default(old.points, 0) + cmd.points' }, emits: [{ event: 'ScoreChanged', map: { who: 'cmd.who', points: 'row.points', previous: 'default(old.points, 0)' } }] }]);
E('StartTimer', [{ data: 'Timers', op: 'upsert', match: { name: 'cmd.name' }, set: { endsAt: 'cmd.seconds', for: 'cmd.for', data: 'cmd.data', paused: 'false' } }]);
E('CancelTimer', [{ data: 'Timers', op: 'remove', match: { name: 'cmd.name' } }]);
cmd('Kill').refuse = 'exists(LifeState[cmd.entityId]) and LifeState[cmd.entityId].alive == false';
E('Kill', [{ data: 'LifeState', op: 'upsert', match: { entityId: 'cmd.entityId' }, set: { alive: 'false', downed: 'false' },
  emits: [{ event: 'Died', map: { entityId: 'cmd.entityId', by: 'cmd.by', cause: 'cmd.cause', defId: 'EntityRegistry[cmd.entityId].defId' } }] }]);
E('Revive', [{ data: 'LifeState', op: 'update', match: { entityId: 'cmd.entityId' }, set: { alive: 'true', downed: 'false' }, emits: [{ event: 'Revived', map: { entityId: 'cmd.entityId' }, if: 'old.alive == false' }] }]);
E('SpawnEntity', [{ data: 'EntityRegistry', op: 'insert', set: { entityId: "default(cmd.entityId, cmd.defId + '#' + (count(EntityRegistry) + 1))", defId: 'cmd.defId', owner: 'cmd.owner', location: 'cmd.at' },
  emits: [{ event: 'EntitySpawned', map: { entityId: 'row.entityId', defId: 'cmd.defId', owner: 'cmd.owner' } }] }]);
E('DespawnEntity', [{ data: 'EntityRegistry', op: 'remove', match: { entityId: 'cmd.entityId' }, emits: [{ event: 'EntityDespawned', map: { entityId: 'cmd.entityId' } }] }]);
E('StartScope', [{ op: 'none', emits: [{ event: 'ScopeStarted', map: { scope: 'cmd.scope', id: 'cmd.id', for: 'cmd.for', epoch: '0' } }] }]);
E('EndScope', [{ op: 'none', emits: [{ event: 'ScopeEnded', map: { scope: 'cmd.scope', for: 'cmd.for', reason: 'cmd.reason' } }] }]);
const slot = { data: 'Inventories', match: { containerId: 'cmd.containerId' }, in: 'slots', entry: { itemId: 'cmd.itemId' } };
E('AddItem', [{ ...slot, op: 'upsert', set: { count: 'default(old.count, 0) + default(cmd.count, 1)' }, emits: [{ event: 'ItemAdded', map: { playerId: 'cmd.containerId', itemId: 'cmd.itemId', count: 'default(cmd.count, 1)' } }] }]);
cmd('RemoveItem').refuse = "sum(where(Inventories[cmd.containerId].slots, 'itemId', cmd.itemId).count) < default(cmd.count, 1)";
E('RemoveItem', [{ ...slot, op: 'update', set: { count: 'old.count - default(cmd.count, 1)' }, dropIf: 'row.count <= 0', emits: [{ event: 'ItemRemoved', map: { playerId: 'cmd.containerId', itemId: 'cmd.itemId', count: 'default(cmd.count, 1)' } }] }]);
E('GrantAbility', [{ data: 'GrantedAbilities', op: 'upsert', match: { entityId: 'cmd.entityId', abilityId: 'cmd.abilityId' }, set: { level: 'default(old.level, 1)' }, emits: [{ event: 'AbilityGranted', map: { entityId: 'cmd.entityId', abilityId: 'cmd.abilityId' }, if: 'not exists(old.level)' }] }]);
E('RankUpAbility', [{ data: 'GrantedAbilities', op: 'update', match: { entityId: 'cmd.entityId', abilityId: 'cmd.abilityId' }, set: { level: 'old.level + default(cmd.by, 1)' }, emits: [{ event: 'AbilityRanked', map: { entityId: 'cmd.entityId', abilityId: 'cmd.abilityId', level: 'row.level' } }] }]);
E('ResetCooldown', [{ data: 'GrantedAbilities', op: 'update', match: { entityId: 'cmd.entityId', abilityId: 'cmd.abilityId' }, set: { cooldownEndsAt: 'default(cmd.seconds, 0)' } }]);
E('ApplyEffect', [{ data: 'ActiveEffects', op: 'upsert', match: { effectId: 'cmd.effectId', target: 'cmd.target' }, set: { source: 'cmd.source', stacks: 'default(old.stacks, 0) + 1', magnitude: 'cmd.magnitude' },
  emits: [{ event: 'EffectApplied', map: { effectId: 'cmd.effectId', target: 'cmd.target', magnitude: 'cmd.magnitude' } }] }]);
E('RemoveEffect', [{ data: 'ActiveEffects', op: 'remove', match: { effectId: 'cmd.effectId', target: 'cmd.target' }, emits: [{ event: 'EffectRemoved', map: { effectId: 'cmd.effectId', target: 'cmd.target' }, if: 'exists(old.effectId)' }] }]);
E('SetZoneProperty', [{ data: 'ZoneState', op: 'upsert', match: { zoneId: 'cmd.zoneId' }, in: 'properties', entry: { property: 'cmd.property' }, set: { value: 'cmd.value' },
  emits: [{ event: 'ZoneChanged', map: { zoneId: 'cmd.zoneId', property: 'cmd.property', value: 'cmd.value' } }] }]);
E('SetVolumeActive', [{ data: 'Volumes', op: 'upsert', match: { volumeId: 'cmd.volumeId' }, set: { active: 'cmd.active' }, emits: [{ event: 'VolumeChanged', map: { volumeId: 'cmd.volumeId', active: 'cmd.active' }, if: 'old.active != cmd.active' }] }]);
E('GrantUnlock', [{ data: 'Profile', op: 'upsert', match: { playerId: 'cmd.playerId' }, set: { unlocks: 'addTo(old.unlocks, cmd.unlockId)' }, emits: [{ event: 'Unlocked', map: { playerId: 'cmd.playerId', unlockId: 'cmd.unlockId' }, if: 'not has(old.unlocks, cmd.unlockId)' }] }]);
E('GrantXP', [{ data: 'Profile', op: 'upsert', match: { playerId: 'cmd.playerId' }, set: { xp: 'default(old.xp, 0) + cmd.amount' } }]);
E('SetTile', [{ data: 'Tiles', op: 'upsert', match: { map: 'cmd.map', cell: 'cmd.cell' }, set: { tileId: 'cmd.tileId' }, emits: [{ event: 'TileChanged', map: { map: 'cmd.map', cell: 'cmd.cell', tileId: 'cmd.tileId', state: 'row.state' } }] }]);
E('SetTileState', [{ data: 'Tiles', op: 'update', match: { map: 'cmd.map', cell: 'cmd.cell' }, set: { state: 'cmd.state' }, emits: [{ event: 'TileChanged', map: { map: 'cmd.map', cell: 'cmd.cell', tileId: 'row.tileId', state: 'cmd.state' } }] }]);
E('CompleteLevel', [{ data: 'LevelState', op: 'upsert', match: { levelId: 'cmd.levelId' }, set: { completed: 'true' }, emits: [{ event: 'LevelCompleted', map: { levelId: 'cmd.levelId' }, if: 'not old.completed' }] }]);
E('LoadLevel', [{ data: 'LevelState', op: 'upsert', match: { location: "default(cmd.location, 'main')" }, set: { levelId: 'cmd.levelId', loaded: 'true', completed: 'false' }, emits: [{ event: 'LevelLoaded', map: { levelId: 'cmd.levelId' } }] }]);
const OBJ = { playerId: 'cmd.playerId', objectiveId: 'cmd.objectiveId' };
E('CompleteObjective', [{ data: 'ObjectiveState', op: 'upsert', match: OBJ, set: { done: 'true' }, emits: [{ event: 'ObjectiveCompleted', map: { playerId: 'cmd.playerId', objectiveId: 'cmd.objectiveId' }, if: 'not old.done' }] }]);
E('AdvanceObjective', [{ data: 'ObjectiveState', op: 'upsert', match: OBJ, set: { count: 'default(old.count, 0) + default(cmd.amount, 1)' },
  emits: [{ event: 'ObjectiveUpdated', map: { playerId: 'cmd.playerId', objectiveId: 'cmd.objectiveId', count: 'row.count' } }] }]);
E('AdjustAffinity', [{ data: 'Affinity', op: 'upsert', match: { a: 'cmd.a', b: 'cmd.b' }, set: { value: 'default(old.value, 0) + cmd.amount' }, emits: [{ event: 'AffinityChanged', map: { a: 'cmd.a', b: 'cmd.b', value: 'row.value', level: 'row.level' } }] }]);
E('SetFixture', [{ data: 'Fixtures', op: 'upsert', match: { entityId: 'cmd.entityId' }, set: { state: 'cmd.state', brokenBy: "if(cmd.state == 'broken', cmd.by, old.brokenBy)" }, emits: [{ event: 'FixtureChanged', map: { entityId: 'cmd.entityId', state: 'cmd.state' }, if: 'old.state != cmd.state' }] }]);
E('MoveToLocation', [{ data: 'EntityRegistry', op: 'update', match: { entityId: 'cmd.entityId' }, set: { location: 'cmd.location' }, emits: [{ event: 'LocationChanged', map: { entityId: 'cmd.entityId', location: 'cmd.location' } }] }]);
cmd('SetRecipe').refuse = 'not hasAll(Profile[Structures[cmd.entityId].owner].unlocks, default(RecipeDefs[cmd.recipeId].requires, []))';

/* ---- rules as links: formulas are expressions, run by the dry run ---- */
const pf = strat('points-formula');
pf.params = [
  { id: 'on', kind: 'event', line: 'The event that scores (CellsCleared, Died, LevelCompleted).' },
  { id: 'who', kind: 'expression', line: 'Who gets the points: an expression over the event, for example event.playerId or \'game\'.' },
  { id: 'let', kind: 'lets', line: 'Optional named steps, computed in order: { "n": "event.count / GridDefs.width", "L": "..." }.' },
  { id: 'points', kind: 'expression', line: 'The points: an expression over the event, data and the let names, for example 100 * n * L.' },
  { id: 'if', kind: 'expression', line: 'Optional: score only when this holds.' },
  { id: 'reads', kind: 'data', line: 'Data the formula reads.' }
];
pf.link = { on: '$on', send: 'AwardPoints', let: '$let', if: '$if', expr: { who: '$who', points: '$points' }, set: { reason: 'formula' } };
const pay = strat('payout-formula');
pay.params = [
  { id: 'reads', kind: 'data', line: 'Data the formula reads.' },
  { id: 'currency', kind: 'text', line: 'The currency it pays in.' },
  { id: 'let', kind: 'lets', line: 'Optional named steps, per player (row is the player).' },
  { id: 'amount', kind: 'expression', line: 'Each player\'s payout: an expression over row (the player), event (the outcome) and data.' }
];
pay.link = { on: 'OutcomeReached', forEach: 'player', send: 'GrantCurrency', let: '$let', expr: { playerId: 'row.playerId', amount: '$amount' }, set: { currency: '$currency' } };
const tab = strat('payout-table');
tab.params = [
  { id: 'reads', kind: 'data', line: 'The data the grade is read from (Lives, a tally).' },
  { id: 'currency', kind: 'text', line: 'The currency it pays in.' },
  { id: 'grades', kind: 'grades', line: 'In order, first match wins: [{ "grade": "3 stars", "when": "Lives.left >= 18", "payout": 3 }, ...]. Each when is an expression; row is the player.' }
];
tab.link = { on: 'OutcomeReached', forEach: 'player', send: 'GrantCurrency', expr: { playerId: 'row.playerId', amount: '$grades' }, set: { currency: '$currency' } };
['win-conditions', 'win-roles'].forEach((id) => {
  const s = strat(id);
  s.params = [{ id: 'conditions', kind: 'conditions', line: 'Each: { "side", "result": "win" or "lose" (default win), "reads": [data], "when": "an expression" }. Tested after every event; the first one met sends OutcomeReached once.' }];
});

/* ---- the frame, effects and scenarios, written down ---- */
const lf = a.linkFormat;
lf.fields = lf.fields.filter((f) => !['let', 'copy'].includes(f.id));
lf.fields.push({ id: 'let', line: 'Optional named steps, computed in order before if, map and expr: { "n": "event.count / GridDefs.width" }. Later steps and expressions use the names.' });
lf.fields.push({ id: 'copy', line: 'Command fields left empty are copied from the event field of the same name. "copy": false turns that off; a list copies only those fields. The dry run reports what it copied.' });
lf.expressions.functions = [...new Set([...lf.expressions.functions, 'default(x, d)', "where(Data, 'field', value)", 'addTo(list, x)', 'removeFrom(list, x)', 'hasAll(list, items)'])];
lf.expressions.reads = [...new Set([...lf.expressions.reads, '<let name>: a step named in the link\'s or rule\'s "let"', 'cmd.<field>, old.<field>, row.<field>: inside a command effect, the command, the row before and the row after'])];
lf.frame = 'One event at a time, first in first out. For each event: (1) the game\'s links waiting for it run, lowest order first, then file order; (2) then the links of the rules the game picked (points by formula, payouts) run, so they see what the game\'s links changed; (3) each command is handled at once, as it is sent: its effect changes the data before the next link reads it, and a refused command changes nothing; (4) the events a command announces join the end of the queue; (5) when the event is done, the win conditions are tested, and the first one met announces OutcomeReached once. A chain stops after 200 events, which is reported as a loop.';
lf.effects = 'A command may carry "effect": a list of steps { data, op: upsert | update | insert | remove | none, match: { field: expression }, set: { field: expression }, in, entry, dropIf, emits: [{ event, map, if }] }, and "refuse": an expression that, when true, refuses it. Expressions see cmd (the command), old (the row before; empty when new) and row (the row after). With "in", the step works on a list inside the matched row (an inventory\'s slots), finding the entry by "entry". A command with no effect is handled outside the dry run: the dry run records it as not modelled and goes on. Game extensions may carry effects too.';
lf.scenarios = 'A game file may carry "scenarios": [{ "name", "state": { "<Data>": [rows] }, "events": [{ "id", "payload" }], "expect": [{ "send", "fields" }], "exact", "expectEvents": [{ "id", "payload" }], "expectState": ["expression that must be true at the end"], "chain": true }]. The checker plays the events through the frame above: links and rules send commands, effects change the state and announce events, and those run links in turn. expect matches the commands sent in order (a subsequence, or all of them with exact); expectEvents matches the events handled; expectState is tested on the final state. "chain": false plays only the events given, through the links (the v0.7 dry run).';

fs.writeFileSync(file, `${JSON.stringify(a, null, 2)}\n`);
console.log('v0.8 written:', a.commands.filter((c) => c.effect).length, 'commands with effects;', a.commands.length, 'commands,', a.events.length, 'events,', a.data.length, 'data');

/* ---- added after the first run: a losing condition names the loser ---- */
{
  const b = JSON.parse(fs.readFileSync(file, 'utf8'));
  const o = b.events.find((e) => e.id === 'OutcomeReached');
  if (!o.payload.some((p) => p.startsWith('loser'))) o.payload.splice(1, 0, 'loser (the side that lost, when a condition says lose)');
  const d = b.data.find((x) => x.id === 'Outcome');
  if (!d.fields.some((p) => p.startsWith('loser'))) d.fields.splice(1, 0, 'loser');
  fs.writeFileSync(file, `${JSON.stringify(b, null, 2)}\n`);
}

/* ---- after the v0.8 run: fixes the ten games found ---- */
{
  const b = JSON.parse(fs.readFileSync(file, 'utf8'));
  const C = (id) => b.commands.find((x) => x.id === id);
  const add = (list, f) => { if (!list.some((x) => x.split(' ')[0] === f.split(' ')[0])) list.push(f); };
  // tiles: a layer, matched when given
  ['SetTile', 'SetTileState'].forEach((id) => {
    add(C(id).payload, 'layer (which layer: ground, crop, ore; empty means the first tile at that cell)');
    C(id).effect[0].match = { map: 'cmd.map', cell: 'cmd.cell', layer: 'cmd.layer' };
    C(id).effect[0].any = ['layer'];
  });
  // affinity counts today's changes
  C('AdjustAffinity').effect[0].set = { value: 'default(old.value, 0) + cmd.amount', todayCount: 'default(old.todayCount, 0) + 1' };
  // zone properties announce only a change
  C('SetZoneProperty').effect[0].emits[0].if = 'old.value != cmd.value';
  // bests are recorded when the game asks, not on every change
  if (!C('RecordBest')) b.commands.push({ id: 'RecordBest', payload: ['for', 'name', 'key'] });
  C('RecordBest').effect = [{ data: 'TallyBests', op: 'upsert', match: { for: 'cmd.for', name: 'cmd.name', key: 'cmd.key' },
    let: { v: "sum(where(where(where(Tallies, 'for', cmd.for), 'name', cmd.name), 'key', cmd.key).value)" },
    if: 'not exists(old.best) or if(default(old.lowerIsBetter, false), v < old.best, v > old.best)',
    set: { best: 'v' }, emits: [{ event: 'NewBest', map: { for: 'cmd.for', name: 'cmd.name', key: 'cmd.key', best: 'row.best', previousBest: 'old.best' } }] }];
  const t = b.systems.find((s) => s.id === 'tallies');
  t.handles = [...new Set([...(t.handles || []), 'RecordBest'])];
  b.linkFormat.effects = b.linkFormat.effects.replace('dropIf, emits', 'dropIf, any, let, if, emits').replace('Game extensions may carry effects too.', 'A step may have "let" (named steps, which see cmd and old), "if" (skip the step when false) and "any" (match fields that match every row when the command leaves them empty). Game extensions may carry effects too.');
  b.linkFormat.frame = b.linkFormat.frame.replace('One event at a time, first in first out.', 'Each event a scenario gives is its own frame: it and everything it causes are handled before the next given event. Inside a frame, one event at a time, first in first out.').replace('(5) when the event is done, the win conditions are tested', '(5) when the event is done, a ScopeEnded clears the data that lives for that scope, and the win conditions are tested');
  fs.writeFileSync(file, `${JSON.stringify(b, null, 2)}\n`);
}

/* ---- RecordBest knows the direction on its first write (Celeste) ---- */
{
  const b = JSON.parse(fs.readFileSync(file, 'utf8'));
  const c = b.commands.find((x) => x.id === 'RecordBest');
  c.payload = ['for', 'name', 'key', 'lowerIsBetter (true for times and deaths; kept on the row; empty keeps the row\'s own)'];
  const st = c.effect[0];
  st.let = { v: st.let.v, low: 'default(cmd.lowerIsBetter, default(old.lowerIsBetter, false))' };
  st.if = 'not exists(old.best) or if(low, v < old.best, v > old.best)';
  st.set = { best: 'v', lowerIsBetter: 'low' };
  fs.writeFileSync(file, `${JSON.stringify(b, null, 2)}\n`);
}
