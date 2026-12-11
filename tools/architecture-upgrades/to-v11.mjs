// v1.0 -> v1.1: effects for the inputs that had none; triggers scoped by holder with an optional match; late
// reactions; refuses that were missing; start values on spawn; a damage pipeline (absorb, resist, ranges, crits,
// timed effects); per-type maximums and tuning; machines, crops and weather on the clock; Tetris hold, bag, lock delay,
// kicks and spins; squads that respawn and disband; and fields for the tuning pass's gaps. Idempotent; run after to-v10.
import fs from 'node:fs';

const file = new URL('../../public/data/architecture/core.json', import.meta.url);
const a = JSON.parse(fs.readFileSync(file, 'utf8'));
const cmd = (id) => { const c = a.commands.find((x) => x.id === id); if (!c) throw new Error(`no command ${id}`); return c; };
const ev = (id) => { const e = a.events.find((x) => x.id === id); if (!e) throw new Error(`no event ${id}`); return e; };
const data = (id) => { const d = a.data.find((x) => x.id === id); if (!d) throw new Error(`no data ${id}`); return d; };
const strat = (id) => { const s = a.strategies.find((x) => x.id === id); if (!s) throw new Error(`no strategy ${id}`); return s; };
const sys = (id) => { const s = a.systems.find((x) => x.id === id); if (!s) throw new Error(`no system ${id}`); return s; };
const addField = (list, f) => { const name = f.split(' ')[0]; const i = list.findIndex((x) => x.split(' ')[0] === name); if (i < 0) list.push(f); else list[i] = f; };
const newCmd = (c) => { const i = a.commands.findIndex((x) => x.id === c.id); if (i < 0) a.commands.push(c); else a.commands[i] = { ...a.commands[i], ...c }; };
const newEv = (e) => { const i = a.events.findIndex((x) => x.id === e.id); if (i < 0) a.events.push(e); else a.events[i] = e; };
const handles = (sid, ids) => { const s = sys(sid); s.handles = [...new Set([...(s.handles || []), ...ids])]; };
const emits = (sid, ids) => { const s = sys(sid); s.emits = [...new Set([...(s.emits || []), ...ids])]; };
const listens = (sid, ids) => { const s = sys(sid); s.listens = [...new Set([...(s.listens || []), ...ids])]; };
const maySend = (sid, ids) => {
  const s = sys(sid);
  const have = new Set((s.sends || []).map((x) => (typeof x === 'string' ? x : x.id)));
  s.sends = [...(s.sends || []), ...ids.filter((id) => !have.has(id)).map((id) => ({ id, optional: true }))];
};
const react = (sid, r) => {
  const s = sys(sid);
  s.reacts = (s.reacts || []).filter((x) => x.id !== r.id);
  s.reacts.push({ copy: false, ...r });
  listens(sid, [r.on]);
  maySend(sid, r.sends ? r.sends.map((x) => x.send) : [r.send]);
};
const effect = (id, e, refuse) => { const c = cmd(id); c.effect = e; if (refuse !== undefined) { if (refuse) c.refuse = refuse; else delete c.refuse; } };
const note = (id, text) => { const c = cmd(id); c.line = `${(c.line || '').replace(/ v1\.1:.*$/, '')} v1.1: ${text}`; };

a.version = '1.1.0-draft';
a._note = a._note.replace(/DRAFT v\d+\.\d+ \([0-9-]+\)/, 'DRAFT v1.1 (2026-12-11)');
const NOW = 'default(ClockState.now, 0)';
const timer = (name, forExpr, seconds, dataExpr, scope = "''") => ({ data: 'Timers', op: 'upsert', match: { name, for: forExpr },
  set: { endsAt: `${NOW} + ${seconds}`, data: dataExpr, paused: 'false', clock: "'game'", every: '0', scope } });
const SLOTS = (c) => `default(Inventories[${c}].slots, [])`;

/* ================================================================ fields for the tuning pass's gaps */
addField(data('EntityDefs').fields, 'maxAttributes (per attribute: this type\'s own maximum, such as { health: 1000 }; empty: AttributeDefs.max)');
addField(data('EntityDefs').fields, 'tuning (any named numbers this type\'s links read: killDistance, visionRange, splash)');
addField(data('GameRules').fields, 'tuning (any named numbers the game\'s links read: meetingSeconds, das, arr, buttonCooldown)');
addField(data('GameRules').fields, 'cardCost (the attribute or currency card costs are paid from: Energy; empty: costs are not checked)');
addField(data('StructureDefs').fields, 'materials (items paid as well as the cost: [{ itemId, count }])');
addField(data('StructureDefs').fields, 'tuning (any named numbers: craftSpeed, miningSpeed, power, pollution)');
addField(data('ShopDefs').fields, 'currency (what price is paid in; empty: gold)');
addField(data('ShopDefs').fields, 'kind (item | card | unlock | ability | currency; empty: item)');
addField(data('ShopDefs').fields, 'materials (items paid as well as the price: [{ itemId, count }])');
addField(data('EffectDefs').fields, 'seconds (how long a timed effect lasts; it is removed when the time runs out)');
addField(data('EffectDefs').fields, 'amountMax (each application rolls a whole number from amount to amountMax)');
addField(data('EffectDefs').fields, 'critChance (0-1)');
addField(data('EffectDefs').fields, 'critMultiplier (empty: 2)');
addField(data('EffectDefs').fields, 'absorbedBy (an attribute on the target that soaks the change first: Block, shield)');
addField(data('EffectDefs').fields, 'resistedBy (an attribute on the target that cuts the change by that many percent: armour, magicResist)');
addField(data('EffectDefs').fields, 'chance (0-1: the chance it applies at all)');
addField(data('EffectDefs').fields, 'radius (it applies to every entity this far from the target; the engine finds them)');
addField(data('AttributeDefs').fields, 'atZero (kill | none: what reaching 0 does; empty: kill for health, none for the rest)');
addField(data('AttributeState').fields, 'max (this entity\'s own maximum)');
addField(data('AttributeState').fields, 'soaked (how much of the last change an absorbing attribute took)');
Object.assign(data('AttributeState'), { key: ['entityId', 'attribute'] });
addField(data('WaveDefs').fields, 'levelId (the level this wave belongs to; empty: every level)');
addField(data('PathDefs').fields, 'levelId (the level this path belongs to)');
addField(data('ItemDefs').fields, 'qualities (price multiplier per quality: { silver: 1.25, gold: 1.5 })');
const lt = data('LootTables');
lt.fields = lt.fields.map((f) => (f.startsWith('entries') ? 'entries (itemId, weight, chance 0-1, min, max)' : f));
const rp = data('RewardPools');
rp.fields = rp.fields.map((f) => (f.startsWith('entries') ? 'entries (reward, kind: item | card | currency | unlock | ability | effect, weight, rarity, slot, requires, amount)' : f));
addField(data('Machines').fields, 'made (how many it has made)');
addField(data('Tiles').fields, 'age (days a crop has grown)');
addField(data('TileDefs').fields, 'needsWater (false: a crop grows without watering)');
addField(data('Calendar').fields, 'sleepers (players in bed; the day ends when every player is)');
addField(data('GridState').fields, 'holdUsed (true once hold is used, until the piece locks)');
addField(data('GridState').fields, 'lastMove');
addField(data('GridState').fields, 'lastDrop (rows the last hard drop fell)');
addField(data('PieceDefs').fields, 'rotates (false: it does not turn, like O)');
addField(data('Motion').fields, 'lastForce (the last force applied; the engine\'s physics moves it)');
addField(data('MovementDefs').fields, 'actions (the named actions this profile accepts: { boost: { resource: \'boost\', drainPerSecond: 33.3 } })');

/* ================================================================ 1. inputs that had no effect */
// Interact: instant, or held for InteractionDefs.holdSeconds (a timer named interact for the player).
newCmd({ id: 'CompleteInteraction', payload: ['playerId', 'entityId'], line: 'v1.1: a held interaction finished (sent when its timer ends).' });
handles('interaction', ['CompleteInteraction']);
const HOLD = 'default(InteractionDefs[EntityRegistry[cmd.entityId].defId].holdSeconds, 0)';
const PHASE = "default(cmd.phase, 'pressed')";
effect('Interact', [
  { op: 'none', emits: [{ event: 'Interacted', map: { playerId: 'cmd.playerId', entityId: 'cmd.entityId', state: PHASE } }] },
  { ...timer("'interact'", 'cmd.playerId', HOLD, 'cmd.entityId'), if: `${PHASE} == 'pressed' and ${HOLD} > 0` },
  { data: 'Timers', op: 'remove', match: { name: "'interact'", for: 'cmd.playerId' }, if: `${PHASE} == 'released'` },
  { op: 'none', if: `${PHASE} == 'pressed' and ${HOLD} <= 0`, emits: [{ event: 'InteractionCompleted', map: { playerId: 'cmd.playerId', entityId: 'cmd.entityId', defId: "default(EntityRegistry[cmd.entityId].defId, '')" } }] }
]);
effect('CompleteInteraction', [{ op: 'none', emits: [{ event: 'InteractionCompleted', map: { playerId: 'cmd.playerId', entityId: 'cmd.entityId', defId: "default(EntityRegistry[cmd.entityId].defId, '')" } }] }]);
react('interaction', { id: 'held-done', on: 'TimerExpired', if: { reads: [], test: "event.name == 'interact'" }, send: 'CompleteInteraction', map: { playerId: 'event.for', entityId: 'event.data' } });
note('Interact', 'pressed completes at once, or after InteractionDefs.holdSeconds (released before then cancels); announces Interacted, then InteractionCompleted.');

// UseItem: refused without the item; spends it when consumedOnUse; its useEffect is applied by the inventory.
effect('UseItem', [
  { data: 'Inventories', match: { containerId: 'cmd.containerId' }, in: 'slots', entry: { itemId: 'cmd.itemId' }, op: 'update', if: 'default(ItemDefs[cmd.itemId].consumedOnUse, false)', set: { count: 'old.count - 1' }, dropIf: 'row.count <= 0' },
  { op: 'none', emits: [{ event: 'ItemUsed', map: { containerId: 'cmd.containerId', itemId: 'cmd.itemId', target: "default(cmd.target, '')", consumed: 'default(ItemDefs[cmd.itemId].consumedOnUse, false)' } }] }
], `sum(where(${SLOTS('cmd.containerId')}, 'itemId', cmd.itemId).count) < 1`);
react('inventory', { id: 'use-effect', on: 'ItemUsed', if: { reads: [], test: "default(ItemDefs[event.itemId].useEffect, '') != ''" }, send: 'ApplyEffect',
  map: { effectId: 'ItemDefs[event.itemId].useEffect', target: "if(default(event.target, '') != '', event.target, default(Players[event.containerId].entityId, event.containerId))", source: 'event.itemId' } });

// Purchase: price in ShopDefs.currency (gold), plus materials; the shop delivers by kind.
const SHOP = 'ShopDefs[cmd.offerId]';
const SCUR = `default(${SHOP}.currency, 'gold')`;
effect('Purchase', [
  { data: 'Wallets', op: 'update', match: { playerId: 'cmd.playerId', currency: SCUR }, if: `default(${SHOP}.price, 0) > 0`, set: { amount: `old.amount - ${SHOP}.price` },
    emits: [{ event: 'CurrencyChanged', map: { playerId: 'cmd.playerId', currency: SCUR, amount: 'row.amount', previous: 'default(old.amount, 0)' } }] },
  { data: 'Inventories', forEach: `default(${SHOP}.materials, [])`, match: { containerId: 'cmd.playerId' }, in: 'slots', entry: { itemId: 'item.itemId' }, op: 'update', set: { count: 'old.count - default(item.count, 1)' }, dropIf: 'row.count <= 0' },
  { op: 'none', emits: [{ event: 'Purchased', map: { playerId: 'cmd.playerId', offerId: 'cmd.offerId' } }] }
], `not exists(${SHOP}) or default(Wallets[cmd.playerId][${SCUR}].amount, 0) < default(${SHOP}.price, 0) or not hasItems(${SLOTS('cmd.playerId')}, default(${SHOP}.materials, []))`);
const KIND = "default(ShopDefs[event.offerId].kind, 'item')";
const deliver = (id, kind, send, map) => react('shop', { id, on: 'Purchased', if: { reads: [], test: `${KIND} == '${kind}'` }, send, map });
deliver('deliver-item', 'item', 'AddItem', { containerId: 'event.playerId', itemId: 'ShopDefs[event.offerId].sells', count: '1' });
deliver('deliver-card', 'card', 'AddCard', { playerId: 'event.playerId', cardId: 'ShopDefs[event.offerId].sells' });
deliver('deliver-unlock', 'unlock', 'GrantUnlock', { playerId: 'event.playerId', unlockId: 'ShopDefs[event.offerId].sells' });
deliver('deliver-ability', 'ability', 'GrantAbility', { entityId: 'default(Players[event.playerId].entityId, event.playerId)', abilityId: 'ShopDefs[event.offerId].sells' });
note('Purchase', 'refused without the price (ShopDefs.currency, default gold) or the materials; pays, announces Purchased, and the shop delivers ShopDefs.sells by kind. Stock is the game\'s own.');

// Turns: StartTurns sets the order; EndTurn passes to the next, counting a turn when it comes round.
effect('StartTurns', [{ data: 'TurnState', op: 'upsert', match: {}, let: { order: 'default(cmd.participants, Players.playerId)' },
  set: { participants: 'order', order: 'order', current: 'first(order)', turnNumber: '1' },
  emits: [{ event: 'TurnStarted', map: { playerId: 'row.current', turnNumber: 'row.turnNumber' } }] }]);
effect('EndTurn', [{ data: 'TurnState', op: 'update', match: {}, let: { next: 'after(old.order, cmd.playerId)' },
  set: { current: 'next', turnNumber: 'if(next == first(old.order), old.turnNumber + 1, old.turnNumber)' },
  emits: [{ event: 'TurnEnded', map: { playerId: 'cmd.playerId' } }, { event: 'TurnStarted', map: { playerId: 'row.current', turnNumber: 'row.turnNumber' } }] }],
  "exists(TurnState) and default(TurnState.current, '') != '' and TurnState.current != cmd.playerId");

// Tiles: acting on a cell announces what is there; an area sets many cells.
const TILE = "first(where(where(default(Tiles, []), 'map', cmd.map), 'cell', cmd.cell))";
effect('ActOnCell', [{ op: 'none', emits: [{ event: 'CellActed', map: { playerId: 'cmd.playerId', map: 'cmd.map', cell: 'cmd.cell', tileId: `default(${TILE}.tileId, '')`, state: `default(${TILE}.state, '')` } }] }]);
effect('ApplyArea', [{ data: 'Tiles', op: 'update', forEach: 'default(cmd.shape, [cmd.center])', match: { map: 'cmd.map', cell: 'item' }, set: { state: 'cmd.state' },
  emits: [{ event: 'TileChanged', map: { map: 'cmd.map', cell: 'item', tileId: 'row.tileId', state: 'cmd.state' } }] }]);

// Craft: inputs out, outputs in (RecipeDefs.inputs and outputs as [{ itemId, count }]); machines work over time below.
const REC = 'RecipeDefs[cmd.recipeId]';
const N = 'default(cmd.count, 1)';
effect('Craft', [
  { data: 'Inventories', forEach: `default(${REC}.inputs, [])`, match: { containerId: 'cmd.containerId' }, in: 'slots', entry: { itemId: 'item.itemId' }, op: 'update', set: { count: `old.count - default(item.count, 1) * ${N}` }, dropIf: 'row.count <= 0' },
  { data: 'Inventories', forEach: `default(${REC}.outputs, [])`, match: { containerId: 'cmd.containerId' }, in: 'slots', entry: { itemId: 'item.itemId' }, op: 'upsert', set: { count: `default(old.count, 0) + default(item.count, 1) * ${N}` },
    emits: [{ event: 'ItemProduced', map: { entityId: 'cmd.containerId', itemId: 'item.itemId' } }] }
], `not exists(${REC}) or not hasItems(${SLOTS('cmd.containerId')}, default(${REC}.inputs, []))`);

// TransferItems: each move takes from one container and puts into another.
effect('TransferItems', [
  { data: 'Inventories', forEach: 'default(cmd.moves, [])', match: { containerId: 'item.from' }, in: 'slots', entry: { itemId: 'item.itemId' }, op: 'update', set: { count: 'old.count - default(item.count, 1)' }, dropIf: 'row.count <= 0' },
  { data: 'Inventories', forEach: 'default(cmd.moves, [])', match: { containerId: 'item.to' }, in: 'slots', entry: { itemId: 'item.itemId' }, op: 'upsert', set: { count: 'default(old.count, 0) + default(item.count, 1)' },
    emits: [{ event: 'ItemsTransferred', map: { from: 'item.from', to: 'item.to', itemId: 'item.itemId', count: 'default(item.count, 1)' } }] }
]);

// UpgradeSkill: one more rank of a skill on a structure.
effect('UpgradeSkill', [{ data: 'Structures', op: 'update', match: { entityId: 'cmd.entityId' }, set: { skillRanks: 'append(default(old.skillRanks, []), cmd.skill)' },
  emits: [{ event: 'StructureUpgraded', map: { entityId: 'cmd.entityId', to: "''", skill: 'cmd.skill', rank: 'countOf(row.skillRanks, cmd.skill)' } }] }],
  'not exists(Structures[cmd.entityId])');

// PickUpItem: an item lying in the world goes into a container (or is held, with holdUntil, for the game's link).
effect('PickUpItem', [
  { op: 'none', emits: [{ event: 'ItemPickedUp', map: { containerId: 'cmd.containerId', itemId: 'WorldItems[cmd.entityId].itemId', entityId: 'cmd.entityId' } }] },
  { data: 'Inventories', match: { containerId: 'cmd.containerId' }, in: 'slots', entry: { itemId: 'WorldItems[cmd.entityId].itemId' }, op: 'upsert', if: "default(cmd.holdUntil, '') == ''", set: { count: 'default(old.count, 0) + default(WorldItems[cmd.entityId].count, 1)' } },
  { data: 'WorldItems', op: 'update', match: { entityId: 'cmd.entityId' }, if: "default(cmd.holdUntil, '') != ''", set: { heldBy: 'cmd.containerId' } }
], "not exists(WorldItems[cmd.entityId]) or default(WorldItems[cmd.entityId].heldBy, '') != ''");
react('inventory', { id: 'picked-up', on: 'ItemPickedUp', if: { reads: [], test: "exists(WorldItems[event.entityId]) and default(WorldItems[event.entityId].heldBy, '') == ''" }, send: 'DespawnEntity', map: { entityId: 'event.entityId' } });

// SetItemState: an item lying in the world (containerId names it) or in a container's slot (slot names the item).
newEv({ id: 'ItemStateChanged', payload: ['containerId', 'slot', 'state'], tags: ['inventory'], line: 'v1.1: an item\'s state changed (a torch lit, a tool charged).' });
emits('inventory', ['ItemStateChanged']);
effect('SetItemState', [
  { data: 'WorldItems', op: 'update', match: { entityId: 'cmd.containerId' }, set: { state: 'cmd.state' } },
  { data: 'Inventories', match: { containerId: 'cmd.containerId' }, in: 'slots', entry: { itemId: 'cmd.slot' }, op: 'update', set: { state: 'cmd.state' } },
  { op: 'none', emits: [{ event: 'ItemStateChanged', map: { containerId: 'cmd.containerId', slot: "default(cmd.slot, '')", state: 'cmd.state' } }] }
]);

// ChooseNext: only an offered choice; the level it names is loaded.
newEv({ id: 'NextChosen', payload: ['playerId', 'choice'], tags: ['levels'], line: 'v1.1: a player chose where to go next from the offered choices.' });
emits('levels', ['NextChosen']);
effect('ChooseNext', [{ data: 'LevelState', op: 'update', forEach: "whereHas(LevelState, 'offered', cmd.choice).location", match: { location: 'item' }, set: { offered: '[]' } },
  { op: 'none', emits: [{ event: 'NextChosen', map: { playerId: 'cmd.playerId', choice: 'cmd.choice' } }] }],
  "count(whereHas(default(LevelState, []), 'offered', cmd.choice)) == 0");
react('levels', { id: 'load-choice', on: 'NextChosen', if: { reads: [], test: 'exists(LevelDefs[event.choice])' }, send: 'LoadLevel', map: { levelId: 'event.choice' } });

// The run map: nodes come from the game (or its content); generating starts the run at the first row.
effect('GenerateRunMap', [{ data: 'RunMap', op: 'upsert', match: {}, set: { nodes: 'default(old.nodes, [])', edges: 'default(old.edges, [])', current: "''", visited: '[]' }, emits: [{ event: 'RunMapGenerated', map: {} }] }]);
effect('ChooseNode', [{ data: 'RunMap', op: 'update', match: {}, set: { current: 'cmd.nodeId', visited: 'append(default(old.visited, []), cmd.nodeId)' },
  emits: [{ event: 'NodeChosen', map: { nodeId: 'cmd.nodeId', kind: "default(first(where(default(old.nodes, []), 'nodeId', cmd.nodeId)).kind, '')" } }] }],
  "exists(RunMap) and default(RunMap.current, '') != '' and count(where(where(default(RunMap.edges, []), 'from', RunMap.current), 'to', cmd.nodeId)) == 0");
note('ChooseNode', 'refused unless an edge leads from the current node (edges as { from, to }); the first choice is free.');

effect('DisconnectNetwork', [{ data: 'Networks', op: 'update', forEach: "whereHas(default(Networks, []), 'members', cmd.entityId).networkId", match: { networkId: 'item' }, set: { members: 'removeFrom(old.members, cmd.entityId)' },
  emits: [{ event: 'NetworkChanged', map: { networkId: 'item', satisfaction: 'row.satisfaction' } }] }]);
effect('ApplyForce', [{ data: 'Motion', op: 'upsert', match: { entityId: 'cmd.entityId' }, set: { lastForce: 'cmd.force' } }]);
note('ApplyForce', 'records the force; the engine\'s physics moves the entity.');
effect('SetWeather', [{ data: 'Weather', op: 'upsert', match: {}, set: { today: 'cmd.kind' }, emits: [{ event: 'WeatherChanged', map: { today: 'cmd.kind', tomorrow: "default(old.tomorrow, '')" } }] }]);

/* ================================================================ 2. triggers */
const trig = sys('triggers');
trig.contentTriggers = trig.contentTriggers.map((t) => {
  if (t.data === 'AbilityDefs') return { ...t, scope: { entityId: 'entityId' }, line: 'A granted ability\'s triggers run for the entity that has it (row is the GrantedAbilities row: level). v1.1: an event that names another entity does not fire it; a trigger can narrow further with match (an expression over event, row, holder and def), so a passive reacts to any attack its holder makes and a kill reacts only to its own ability.' };
  if (t.data === 'ItemDefs') return { ...t, scope: { containerId: 'containerId' }, line: 'An item\'s triggers run while a player or their character carries it (row is the slot, plus containerId). v1.1: an event that names a container (ItemUsed) fires only the items in that container.' };
  return t;
});
maySend('triggers', ['AddTag', 'RemoveTag', 'Teleport', 'SetFixture', 'SetZoneProperty', 'SetLives', 'GrantCurrency', 'SpendCurrency', 'StartTimer', 'DespawnEntity', 'SpawnEntity', 'Kill', 'Revive']);
const lf = a.linkFormat || {};
if (lf.reactions && typeof lf.reactions === 'string' && !lf.reactions.includes('late')) lf.reactions += ' v1.1: a reaction with late: true runs after the picked rules\' links (the grid spawns the next piece after a clear\'s score and win rules).';

/* ================================================================ 3. order, zero health, ties, encounters, sleep */
const grid = sys('grid');
grid.reacts = grid.reacts.filter((r) => r.id !== 'next');
react('grid', { id: 'next', on: 'PieceLocked', if: { reads: [], test: 'count(fullLines(GridState.cells, default(GridDefs.width, 10))) == 0' }, send: 'SpawnPiece' });
react('grid', { id: 'next-after-clear', on: 'CellsCleared', late: true, send: 'SpawnPiece' });
// lock delay: a blocked gravity step starts a lock timer; a hard drop locks at once.
grid.reacts = grid.reacts.filter((r) => r.id !== 'lock');
react('grid', { id: 'lock', on: 'PieceMoved', if: { reads: [], test: "(event.blocked and event.move == 'gravity' and default(GridDefs.lockDelayMs, 0) <= 0) or event.move == 'hard drop'" }, send: 'LockPiece', map: { how: 'event.move' } });
react('grid', { id: 'lock-delay', on: 'PieceMoved', if: { reads: [], test: "event.blocked and event.move == 'gravity' and default(GridDefs.lockDelayMs, 0) > 0 and not exists(Timers['lock'])" }, send: 'StartTimer', map: { name: "'lock'", seconds: 'GridDefs.lockDelayMs / 1000' } });
react('grid', { id: 'lock-timer', on: 'TimerExpired', if: { reads: [], test: "event.name == 'lock'" }, send: 'LockPiece', map: { how: "'gravity'" } });

addField(ev('AttributeChanged').payload, 'source (who or what caused it)');
const ae = cmd('ApplyEffect');
const at = sys('attributes');
at.reacts = at.reacts.filter((r) => r.id !== 'zero-health');
react('attributes', { id: 'zero-health', on: 'AttributeChanged', if: { reads: [], test: "event.to <= 0 and event.from > 0 and default(AttributeDefs[event.attribute].atZero, if(event.attribute == 'health', 'kill', 'none')) == 'kill'" },
  send: 'Kill', map: { entityId: 'event.entityId', cause: 'event.attribute', by: "default(event.source, '')" } });
react('attributes', { id: 'effect-ends', on: 'TimerExpired', if: { reads: [], test: "startsWith(event.name, 'effect:')" }, send: 'RemoveEffect', map: { effectId: 'event.data', target: 'event.for' } });

const wt = strat('win-timer');
wt.params = wt.params.map((p) => (p.id === 'tied' ? { ...p, default: "($winner) == '' or count(where(Scores, 'points', default(top(Scores, 'points').points, 0))) > 1", line: 'When the end is a tie (default: nobody leads, as at 0-0 before any score, or two or more share the top score; a side that wins by lasting is never tied).' } : p));
wt.links.forEach((l) => { if (l.send === 'StartTimer') l.set = { ...(l.set || {}), scope: 'match' }; });
wt.line = `${wt.line.replace(/ v1\.1:.*$/, '')} v1.1: 0-0 is a tie, and the overtime timer lives for the match.`;

// encounters: a cleared group moves on to the next; the encounter is cleared after its last group.
effect('MarkDefeated', [{ data: 'EncounterState', op: 'update', match: { cleared: 'false' }, if: 'has(old.alive, cmd.entityId)',
  let: { left: 'removeFrom(old.alive, cmd.entityId)', groups: 'count(default(EncounterDefs[old.encounterId].groups, []))', g: 'default(old.group, 1)' },
  set: { alive: 'left', cleared: 'count(left) == 0 and g >= groups', group: 'if(count(left) == 0 and g < groups, g + 1, g)' },
  emits: [{ event: 'EncounterCleared', map: { encounterId: 'row.encounterId' }, if: 'row.cleared' },
    { event: 'EncounterGroupCleared', map: { encounterId: 'row.encounterId', group: 'row.group - 1' }, if: 'count(left) == 0 and not row.cleared' }] }]);
note('MarkDefeated', 'a cleared group announces EncounterGroupCleared (group: the index of the next group) and the next group spawns; the last group clears the encounter.');

// the farm day ends when every player is in bed.
effect('RequestSleep', [{ data: 'Calendar', op: 'upsert', match: {}, if: 'not default(old.asleep, false)',
  let: { s: 'addTo(default(old.sleepers, []), cmd.playerId)' }, set: { sleepers: 's', asleep: 'count(s) >= max(1, count(Players))' },
  emits: [{ event: 'DayEnded', map: { day: 'default(old.day, 1)' }, if: 'row.asleep' }] }]);
cmd('SkipTo').effect[0].set.sleepers = '[]';

/* ================================================================ 4. refuses */
cmd('PickOffer').refuse = "not exists(Offers[cmd.offerId]) or default(Offers[cmd.offerId].picked, '') != '' or count(where(default(Offers[cmd.offerId].choices, []), 'reward', cmd.choice)) == 0";
const PAYER = 'default(Players[cmd.playerId].entityId, cmd.playerId)';
cmd('PlayCard').refuse = `not has(Decks[cmd.playerId].hand, cmd.cardId) or (default(GameRules.cardCost, '') != '' and default(CardDefs[cmd.cardId].cost, 0) > default(AttributeState[${PAYER}][GameRules.cardCost].current, default(Wallets[cmd.playerId][GameRules.cardCost].amount, 0)))`;
note('PlayCard', 'refused when the card costs more than the player has of GameRules.cardCost (an attribute such as Energy, or a currency).');
const actRefuse = cmd('ActivateAbility').refuse;
if (!actRefuse.includes('blockedBy')) cmd('ActivateAbility').refuse = `${actRefuse} or count(without(default(AbilityDefs[cmd.abilityId].blockedBy, []), default(Tags[cmd.entityId].tags, []))) < count(default(AbilityDefs[cmd.abilityId].blockedBy, []))`;
note('ActivateAbility', 'refused while the entity has any tag in AbilityDefs.blockedBy.');
const upRefuse = cmd('UpgradeStructure').refuse;
if (!upRefuse.includes('upgradesTo, []), cmd.to')) cmd('UpgradeStructure').refuse = `${upRefuse} or (default(cmd.to, '') != '' and not has(default(StructureDefs[Structures[cmd.entityId].structureId].upgradesTo, []), cmd.to))`;
const ps = cmd('PlaceStructure');
const SD = 'StructureDefs[cmd.structureId]';
const CELLS = `footprintAt(default(${SD}.footprint, []), cmd.at)`;
ps.refuse = `default(Wallets[cmd.playerId][default(${SD}.currency, 'gold')].amount, 0) < default(${SD}.cost, 0) or (exists(cmd.at) and (count(where(Structures, 'at', cmd.at)) > 0 or overlaps(${CELLS}, default(Structures.cells, [])))) or not hasItems(${SLOTS('cmd.playerId')}, default(${SD}.materials, []))`;
addField(data('Structures').fields, 'cells (the cells it covers: its footprint placed at at)');
ps.effect[0].set.cells = `if(exists(cmd.at), ${CELLS}, [])`;
if (!ps.effect.some((s) => s.forEach && String(s.forEach).includes('materials'))) ps.effect.push({ data: 'Inventories', forEach: `default(${SD}.materials, [])`, match: { containerId: 'cmd.playerId' }, in: 'slots', entry: { itemId: 'item.itemId' }, op: 'update', set: { count: 'old.count - default(item.count, 1)' }, dropIf: 'row.count <= 0' });
note('PlaceStructure', 'every cell of the footprint must be free; materials are paid as well as the cost.');

// the grid: no input while paused or after the outcome; O does not turn; kicks; hold; drop distance; spins.
const mog = cmd('MoveOnGrid');
mog.refuse = "default(ClockState.paused, false) or exists(Outcome) or count(default(GridState.activePiece, [])) == 0 and default(cmd.move, '') != 'hold'";
const ml = mog.effect.find((s) => s.data === 'GridState' && s.let && s.let.moved);
const W = 'default(GridDefs.width, 10)';
const H = 'default(GridDefs.height, 20)';
const FITS = (x) => `(not overlaps(${x}, old.cells) and not outside(${x}, ${W}, ${H}))`;
ml.if = "cmd.move != 'hold'";
ml.let = {
  m: 'cmd.move',
  dx: "if(m == 'left', -1, if(m == 'right', 1, 0))",
  dy: `if(m == 'soft drop' or m == 'gravity', 1, if(m == 'hard drop', dropDistance(old.activePiece, old.cells, ${H}), 0))`,
  turns: "(m == 'rotate cw' or m == 'rotate ccw') and default(PieceDefs[old.pieceKind].rotates, true) != false",
  spun: "if(m == 'rotate ccw', rotate(old.activePiece, 'ccw'), rotate(old.activePiece, 'cw'))",
  kicked: `if(${FITS('spun')}, spun, if(${FITS("shift(spun, -1, 0)")}, shift(spun, -1, 0), if(${FITS("shift(spun, 1, 0)")}, shift(spun, 1, 0), if(${FITS("shift(spun, 0, -1)")}, shift(spun, 0, -1), spun))))`,
  moved: "if(m == 'rotate cw' or m == 'rotate ccw', if(turns, kicked, old.activePiece), shift(old.activePiece, dx, dy))",
  fits: `count(old.activePiece) > 0 and ${FITS('moved')}`
};
ml.set = { activePiece: 'if(fits, moved, old.activePiece)', lastMove: 'if(fits, m, old.lastMove)', lastDrop: "if(m == 'hard drop', dy, default(old.lastDrop, 0))" };
mog.effect = mog.effect.filter((s) => !(s.if && String(s.if).includes("cmd.move == 'hold'")));
mog.effect.push({ data: 'GridState', op: 'update', match: {}, if: "cmd.move == 'hold' and not default(old.holdUsed, false)",
  let: { kind: "if(default(old.hold, '') != '', old.hold, first(old.next))" },
  set: { hold: 'old.pieceKind', pieceKind: 'kind', activePiece: 'default(PieceDefs[kind].cells, [])', next: "if(default(old.hold, '') != '', old.next, drop(old.next, 1))", holdUsed: 'true' },
  emits: [{ event: 'PieceMoved', map: { move: "'hold'", cells: 'row.activePiece', blocked: 'false' } }, { event: 'CellsChanged', map: { cells: 'row.activePiece' } }] });
note('MoveOnGrid', 'refused while paused or after the outcome; O (PieceDefs.rotates false) does not turn; a rotation that does not fit tries a step left, right and up (kicks); hold swaps the piece once per lock; a hard drop records its distance.');
const lp = cmd('LockPiece');
lp.effect[0].set.holdUsed = 'false';
lp.effect[0].emits = lp.effect[0].emits.map((e) => (e.event === 'PieceLocked' ? { ...e, map: { ...e.map,
  dropDistance: "if(default(cmd.how, '') == 'hard drop', default(old.lastDrop, 0), 0)",
  spin: `if(old.pieceKind == 'T' and startsWith(default(old.lastMove, ''), 'rotate') and corners(first(old.activePiece), old.cells, ${W}, ${H}) >= 3, 'T', 'none')` } } : e));
note('LockPiece', 'announces the hard drop\'s distance and a T-spin (the last move a rotation, and 3 of the centre\'s corners filled).');
const sp = cmd('SpawnPiece');
sp.effect[0].set.next = "if(exists(cmd.pieceId), old.next, if(count(old.next) <= 7, concat(drop(old.next, 1), shuffle(default(GridDefs.pieces, PieceDefs.pieceId))), drop(old.next, 1)))";
note('SpawnPiece', 'the next queue refills with a shuffled bag of GridDefs.pieces (or every piece) when it runs low.');

// MoveAction: the resource is MovementDefs.actions[action].resource (or the action's own name); held actions drain;
// a Frozen or Stunned entity is refused.
const PROF = 'MovementDefs[EntityDefs[EntityRegistry[cmd.entityId].defId].movementProfile]';
const RES = `default(${PROF}.actions[cmd.action].resource, cmd.action)`;
const ma = cmd('MoveAction');
addField(ma.payload, 'seconds (how long a held action was held)');
ma.refuse = `has(default(Tags[cmd.entityId].tags, []), 'Frozen') or has(default(Tags[cmd.entityId].tags, []), 'Stunned') or (default(cmd.phase, 'pressed') == 'pressed' and has(keys(default(Motion[cmd.entityId].resources, [])), ${RES}) and Motion[cmd.entityId].resources[${RES}] <= 0)`;
const mae = ma.effect[0];
mae.if = `default(cmd.phase, 'pressed') == 'pressed' and has(keys(old.resources), ${RES})`;
mae.set = { ...mae.set };
delete mae.set['resources[cmd.action]'];
mae.let = { ...(mae.let || {}), res: RES };
mae.set['resources[res]'] = 'old.resources[res] - 1';
if (!ma.effect.some((s) => s.if && String(s.if).includes("'held'"))) ma.effect.push({ data: 'Motion', op: 'update', match: { entityId: 'cmd.entityId' }, let: { res: RES, drain: `default(${PROF}.actions[cmd.action].drainPerSecond, 0)` },
  if: `default(cmd.phase, '') == 'held' and has(keys(old.resources), ${RES})`,
  set: { 'resources[res]': 'max(0, old.resources[res] - drain * default(cmd.seconds, 0))', moveState: 'if(old.resources[res] - drain * default(cmd.seconds, 0) > 0, cmd.action, \'\')' },
  emits: [{ event: 'MoveStateChanged', map: { entityId: 'cmd.entityId', from: "default(old.moveState, '')", to: 'row.moveState' }, if: 'row.moveState != old.moveState' }] });
note('MoveAction', 'spends MovementDefs.actions[action].resource (or the action\'s own name); held drains drainPerSecond times seconds; refused while Frozen or Stunned.');

/* ================================================================ 5. keys, holders and entities */
['CancelTimer', 'PauseTimer'].forEach((id) => {
  const c = cmd(id);
  addField(c.payload, 'for (whose timer; empty: any)');
  c.effect[0].match = { name: 'cmd.name', for: 'cmd.for' };
  c.effect[0].any = ['for'];
});
// SpawnEntity: start tags, attributes (with the type's maximum) and abilities from EntityDefs.
const sp2 = cmd('SpawnEntity');
const DEF = 'EntityDefs[cmd.defId]';
sp2.effect = sp2.effect.filter((s) => !['AttributeState', 'Tags', 'GrantedAbilities'].includes(s.data));
sp2.effect.push(
  { data: 'AttributeState', op: 'upsert', forEach: `keys(default(${DEF}.startAttributes, []))`, match: { entityId: 'prev.entityId', attribute: 'item' },
    set: { base: `${DEF}.startAttributes[item]`, current: `${DEF}.startAttributes[item]`, max: `default(default(${DEF}.maxAttributes, [])[item], default(AttributeDefs[item].max, ''))` } },
  { data: 'Tags', op: 'upsert', if: `count(default(${DEF}.startTags, [])) > 0`, match: { entityId: 'prev.entityId' }, set: { tags: `concat(default(old.tags, []), ${DEF}.startTags)` } },
  { data: 'GrantedAbilities', op: 'upsert', forEach: `default(${DEF}.startAbilities, [])`, match: { entityId: 'prev.entityId', abilityId: 'item' }, set: { level: 'default(old.level, 1)' } }
);
note('SpawnEntity', 'the new entity gets EntityDefs.startTags, startAttributes (each capped by maxAttributes or AttributeDefs.max) and startAbilities.');

/* ================================================================ 6. the damage pipeline */
// ApplyEffect: chance; rolled amount (amount to amountMax); a crit; resisted by a percent attribute; soaked by an
// absorbing attribute first; clamped by the entity's own maximum; a timed effect ends after seconds.
const E = 'EffectDefs[cmd.effectId]';
ae.refuse = `default(${E}.chance, 1) < 1 and not chance(${E}.chance)`;
const stepFx = ae.effect.find((s) => s.data === 'ActiveEffects');
stepFx.set.endsAt = `if(default(${E}.seconds, 0) > 0, ${NOW} + ${E}.seconds, default(old.endsAt, ''))`;
const AMT = `default(cmd.magnitude, roll(default(${E}.amount, 0), default(${E}.amountMax, default(${E}.amount, 0))))`;
const CRIT = `if(chance(default(${E}.critChance, 0)), default(${E}.critMultiplier, 2), 1)`;
const RESIST = `if(default(${E}.resistedBy, '') != '', default(AttributeState[cmd.target][${E}.resistedBy].current, 0), 0)`;
const ABS = `default(${E}.absorbedBy, '')`;
const hurts = `default(${E}.attributeChange, 'add') == 'subtract'`;
ae.effect = [
  stepFx,
  { ...timer("'effect:' + cmd.effectId", 'cmd.target', `${E}.seconds`, 'cmd.effectId'), if: `default(${E}.seconds, 0) > 0 and default(${E}.duration, 'seconds') != 'instant'` },
  { data: 'AttributeState', op: 'update', match: { entityId: 'cmd.target', attribute: ABS }, if: `${ABS} != '' and ${hurts} and default(${E}.attribute, '') != ''`,
    let: { amt: `max(0, floor(${AMT} * ${CRIT} * (100 - ${RESIST}) / 100))`, soak: 'min(max(0, default(old.current, 0)), amt)' },
    set: { current: 'default(old.current, 0) - soak', soaked: 'soak' },
    emits: [{ event: 'AttributeChanged', map: { entityId: 'cmd.target', attribute: ABS, from: 'default(old.current, 0)', to: 'row.current', source: "default(cmd.source, '')" }, if: 'soak > 0' }] },
  { data: 'AttributeState', op: 'upsert', match: { entityId: 'cmd.target', attribute: `${E}.attribute` },
    let: { attr: `${E}.attribute`, how: `default(${E}.attributeChange, 'add')`,
      base: `${AMT} * if(how == 'subtract', ${CRIT} * (100 - ${RESIST}) / 100, 1)`,
      soaked: `if(${ABS} != '' and how == 'subtract', default(AttributeState[cmd.target][${ABS}].soaked, 0), 0)`,
      amt: "if(how == 'subtract', max(0, floor(base) - soaked), base)",
      was: 'default(old.current, default(AttributeDefs[attr].default, 0))',
      top: 'default(old.max, default(AttributeDefs[attr].max, 1000000000))',
      raw: "if(how == 'subtract', was - amt, if(how == 'set', amt, was + amt))" },
    if: "default(attr, '') != ''",
    set: { base: 'default(old.base, was)', current: 'max(default(AttributeDefs[attr].min, -1000000000), min(top, raw))' },
    emits: [{ event: 'AttributeChanged', map: { entityId: 'cmd.target', attribute: 'attr', from: 'was', to: 'row.current', source: "default(cmd.source, '')" }, if: 'row.current != was' }] },
  { op: 'none', emits: [{ event: 'EffectApplied', map: { effectId: 'cmd.effectId', target: 'cmd.target', magnitude: 'cmd.magnitude' } }] }
];
note('ApplyEffect', 'chance, a rolled amount (amount to amountMax), crits, resistedBy (a percent) and absorbedBy (Block soaks a hit first); clamped by the entity\'s own maximum; an effect with seconds ends when they run out (RemoveEffect).');
// the absorbed amount must be read after the soak step wrote it: clear it at the start of every application.
ae.effect.splice(1, 0, { data: 'AttributeState', op: 'update', match: { entityId: 'cmd.target', attribute: ABS }, if: `${ABS} != ''`, set: { soaked: '0' } });

/* ================================================================ 7. on the clock: machines, crops, weather */
newCmd({ id: 'RunMachines', payload: ['seconds'], line: 'v1.1: machines work for some seconds: each with a recipe moves on by seconds / RecipeDefs.seconds (times its StructureDefs.tuning.craftSpeed) and makes one output per whole recipe.' });
handles('production', ['RunMachines']);
const MREC = 'RecipeDefs[item.recipe]';
const SPEED = 'default(default(StructureDefs[Structures[item.entityId].structureId].tuning, []).craftSpeed, 1)';
effect('RunMachines', [{ data: 'Machines', op: 'update', forEach: "where(default(Machines, []), 'recipe', item.recipe)", match: { entityId: 'item.entityId' }, if: "default(item.recipe, '') != ''",
  let: { p: `default(old.progress, 0) + default(cmd.seconds, 1) * ${SPEED} / max(0.001, default(${MREC}.seconds, 1))`, done: 'floor(p)' },
  set: { progress: 'p - done', made: 'default(old.made, 0) + done' },
  emits: [{ event: 'ItemProduced', map: { entityId: 'item.entityId', itemId: `default(first(default(${MREC}.outputs, [])).itemId, '')` }, if: 'done >= 1' }] }]);
// forEach over the machines themselves (the filter above keeps rows with a recipe)
cmd('RunMachines').effect[0].forEach = 'default(Machines, [])';
react('production', { id: 'tick', on: 'TimerExpired', if: { reads: [], test: "event.name == 'machines'" }, send: 'RunMachines', map: { seconds: "if(default(event.data, '') != '', event.data, 1)" } });

newCmd({ id: 'GrowCrops', payload: [], line: 'v1.1: a new day: every crop tile that was watered (or needs no water) grows a day, is ready at TileDefs.growth days, and dries out.' });
handles('tilemap', ['GrowCrops']);
effect('GrowCrops', [{ data: 'Tiles', op: 'update', forEach: "where(default(Tiles, []), 'layer', 'crop')", match: { map: 'item.map', cell: 'item.cell', layer: "'crop'" },
  let: { grows: "old.state != 'ready' and (old.state == 'watered' or default(TileDefs[old.tileId].needsWater, true) == false)", age: 'default(old.age, 0) + if(grows, 1, 0)', ready: 'age >= default(TileDefs[old.tileId].growth, 1)' },
  set: { age: 'age', state: "if(old.state == 'ready' or (grows and ready), 'ready', if(grows, 'dry', old.state))" },
  emits: [{ event: 'TileChanged', map: { map: 'item.map', cell: 'item.cell', tileId: 'row.tileId', state: 'row.state' }, if: 'row.state != old.state' }] }]);
react('tilemap', { id: 'grow', on: 'DayStarted', if: { reads: [], test: "count(where(default(Tiles, []), 'layer', 'crop')) > 0" }, send: 'GrowCrops' });
react('weather', { id: 'roll', on: 'DayStarted', if: { reads: [], test: 'exists(WeatherDefs)' }, send: 'SetWeather',
  map: { kind: "default(first(pick(default(first(where(WeatherDefs, 'season', default(Calendar.season, ''))).kinds, default(first(WeatherDefs).kinds, [])), 'weight', 1)).kind, 'sunny')", day: 'event.day' } });

/* ================================================================ 8. squads respawn and disband */
newCmd({ id: 'LeaveSquad', payload: ['squadId', 'entityId'], line: 'v1.1: a member leaves its squad (it died); a replacement comes after SquadDefs.respawnSeconds.' });
handles('squads', ['LeaveSquad']);
effect('LeaveSquad', [
  { data: 'Squads', op: 'update', match: { squadId: 'cmd.squadId' }, set: { members: 'removeFrom(old.members, cmd.entityId)' }, emits: [{ event: 'SquadChanged', map: { squadId: 'cmd.squadId' } }] },
  { ...timer("'respawn'", 'cmd.squadId', 'default(SquadDefs[Squads[cmd.squadId].squadDef].respawnSeconds, 10)', 'cmd.entityId', "'match'"), if: 'exists(Squads[cmd.squadId])' }
]);
const sq = sys('squads');
sq.reacts = sq.reacts.filter((r) => r.id !== 'fill');
react('squads', { id: 'fill', on: 'SquadChanged', if: { reads: [], test: "exists(Squads[event.squadId]) and count(Squads[event.squadId].members) == 0 and not exists(Timers['respawn'][event.squadId])" },
  forEach: "repeatEach(where(default(SquadDefs, []), 'squadDef', Squads[event.squadId].squadDef), 'member', 'size')", send: 'SpawnEntity', map: { defId: 'item', owner: 'event.squadId' } });
react('squads', { id: 'member-died', on: 'Died', if: { reads: [], test: "count(whereHas(default(Squads, []), 'members', event.entityId)) > 0" }, send: 'LeaveSquad',
  map: { squadId: "first(whereHas(Squads, 'members', event.entityId)).squadId", entityId: 'event.entityId' } });
react('squads', { id: 'respawn', on: 'TimerExpired', if: { reads: [], test: "event.name == 'respawn' and exists(Squads[event.for])" }, send: 'SpawnEntity',
  map: { defId: 'SquadDefs[Squads[event.for].squadDef].member', owner: 'event.for' } });
addField(ev('SquadDisbanded').payload, 'members');
effect('DisbandSquad', [{ data: 'Squads', op: 'remove', match: { squadId: 'cmd.squadId' }, emits: [{ event: 'SquadDisbanded', map: { squadId: 'cmd.squadId', members: 'default(old.members, [])' } }] }]);
react('squads', { id: 'disband', on: 'SquadDisbanded', forEach: 'default(event.members, [])', send: 'DespawnEntity', map: { entityId: 'item' } });

/* ================================================================ 9. waves by level */
addField(cmd('StartWave').payload, 'levelId (empty: the loaded level, or any)');
const sw = cmd('StartWave').effect[0];
const WD = "default(first(where(where(default(WaveDefs, []), 'wave', n), 'levelId', default(cmd.levelId, default(first(LevelState).levelId, '')))), WaveDefs[n])";
sw.let = { n: 'default(cmd.wave, default(old.wave, 0) + 1)', def: WD };
sw.set.alive = "count(repeatEach(default(def.groups, []), 'defId', 'count'))";
note('StartWave', 'WaveDefs rows may name a levelId; the wave for the loaded level is used.');

fs.writeFileSync(file, `${JSON.stringify(a, null, 2)}\n`);
console.log('v1.1:', a.commands.length, 'commands,', a.commands.filter((c) => c.effect).length, 'with effects,', a.events.length, 'events');
