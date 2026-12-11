// v0.9 -> v1.0: data keys and holders, kept currencies, entity data that goes with its entity, ids from a counter,
// timers on game or real time that can repeat, the effects of the genre cores (attributes, the grid, movement,
// building, waves, the farm day, roles and objectives), offers that grant, encounters and squads that spawn, win
// rules for tallies, lives and overtime, and content triggers that are scoped. Idempotent.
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
  const sends = r.sends ? r.sends.map((x) => x.send) : [r.send];
  maySend(sid, sends);
};
const effect = (id, e, refuse) => { const c = cmd(id); c.effect = e; if (refuse !== undefined) { if (refuse) c.refuse = refuse; else delete c.refuse; } };

a.version = '1.0.0-draft';
a._note = a._note.replace(/DRAFT v0\.\d+ \([0-9-]+\)|DRAFT v1\.\d+ \([0-9-]+\)/, 'DRAFT v1.0 (2026-12-11)');
const NOW = 'default(ClockState.now, 0)';
const REAL = 'default(ClockState.realNow, 0)';

/* ---- data: keys, holders, kept currencies, row scopes ---- */
Object.assign(data('Offers'), { key: ['offerId'], holder: 'playerId' });
Object.assign(data('ActiveEffects'), { key: ['effectId', 'target'], holder: 'target' });
Object.assign(data('Wallets'), { key: ['playerId', 'currency'], keptBy: { data: 'CurrencyDefs', match: 'currency', field: 'keptAcross' } });
const cd = data('CurrencyDefs');
cd.fields = cd.fields.map((f) => (f.startsWith('keptAcross') ? 'keptAcross (the scopes a balance survives: none, run, round, or saved for every scope; a currency lost on death and one kept forever can share one wallet)' : f));
Object.assign(data('Timers'), { key: ['name', 'for'] });
addField(data('Timers').fields, 'clock (game: scaled and paused with the game; real: wall time, for replays, respawns and the end of a slow motion)');
addField(data('Timers').fields, 'every (seconds: the timer starts again when it ends; empty: once)');
addField(data('Timers').fields, 'scope (the scope this one timer lives for; empty: the data\'s own lifetime, round)');
addField(data('ClockState').fields, 'realNow (seconds of real time since the match began)');
addField(data('Squads').fields, 'squadDef');
addField(data('Reveals').fields, 'mode (count | exists | value: how the value is shown)');
addField(data('EffectDefs').fields, 'attribute (the attribute an application changes: health, block; empty: none)');
addField(data('EffectDefs').fields, 'attributeChange (add | subtract | set; empty: add)');
addField(data('EffectDefs').fields, 'amount (how much per application; the command\'s magnitude wins)');
addField(data('StructureDefs').fields, 'currency (what cost and refund are paid in; empty: gold)');
addField(data('RoleDefs').fields, 'fakeObjectives (true: their objectives are shown but never counted)');
addField(data('GameRules').fields, 'defaultRole (the role dealt once RoleDefs counts run out)');
const gs = data('GridState');
gs.fields = ['cells (filled cells, \'x,y\' with y = 0 the top row)', 'activePiece (the falling piece\'s cells)', 'pieceKind', 'next', 'hold', 'stepAt', 'lockAt'];
data('GridState').line = (data('GridState').line || '') .replace(/ v1\.0:.*$/, '') + ' v1.0: gravity is a clock timer named gravity with every, so pausing or slowing the game slows the fall.';

/* ---- payloads ---- */
['clock (game | real; empty: game)', 'every (seconds: start again when it ends)', 'scope (the scope it lives for; empty: round)'].forEach((f) => addField(cmd('StartTimer').payload, f));
addField(cmd('RevealTo').payload, 'value (what to show; the sender computes it)');
addField(cmd('LockPiece').payload, 'how (gravity | soft drop | hard drop)');
addField(cmd('ClearCells').payload, 'lines (the rows to clear)');
addField(ev('CellsCleared').payload, 'lines');
addField(ev('OfferPicked').payload, 'kind (what the reward is: item, card, currency, unlock, ability, effect)');
addField(ev('OfferPicked').payload, 'amount');
addField(cmd('MoveEntity').payload, 'to (a position, when it moves straight there)');

/* ---- new commands and events ---- */
newEv({ id: 'PieceMoved', payload: ['move', 'cells', 'blocked (true when the move did not fit)'], tags: ['grid'], line: 'The falling piece moved, or tried to.' });
newEv({ id: 'EntityMoved', payload: ['entityId', 'from', 'to'], tags: ['motion'], line: 'An entity moved to a new position.' });
emits('grid', ['PieceMoved']);
emits('motion', ['EntityMoved']);
newCmd({ id: 'ReduceWave', payload: ['entityId'], line: 'One of the current wave\'s enemies is gone; the wave is cleared when none are left.' });
handles('waves', ['ReduceWave']);
newCmd({ id: 'JoinSquad', payload: ['squadId', 'entityId'], line: 'An entity joins a squad.' });
handles('squads', ['JoinSquad']);

/* ---- timers ---- */
effect('StartTimer', [{ data: 'Timers', op: 'upsert', match: { name: 'cmd.name', for: 'cmd.for' }, any: ['for'],
  set: { endsAt: `if(cmd.clock == 'real', ${REAL}, ${NOW}) + cmd.seconds`, for: "default(cmd.for, '')", data: 'cmd.data', paused: 'false', clock: "default(cmd.clock, 'game')", every: 'default(cmd.every, 0)', scope: "default(cmd.scope, '')" } }]);
effect('CancelTimer', [{ data: 'Timers', op: 'remove', match: { name: 'cmd.name' } }]);
effect('SetTimeScale', [
  { data: 'ClockState', op: 'upsert', match: {}, set: { 'scales[cmd.layer]': 'cmd.scale' }, emits: [{ event: 'TimeScaled', map: { layer: 'cmd.layer', scale: 'cmd.scale' } }] },
  { data: 'Timers', op: 'upsert', match: { name: "'scale:' + cmd.layer" }, if: 'default(cmd.seconds, 0) > 0',
    set: { endsAt: `${REAL} + cmd.seconds`, for: "''", data: 'cmd.layer', paused: 'false', clock: "'real'", every: '0', scope: "'match'" } }
]);

/* ---- entities: ids from a counter, no duplicates, their data goes with them ---- */
const spawn = cmd('SpawnEntity');
spawn.effect[0].set.entityId = 'default(cmd.entityId, nextId(cmd.defId))';
spawn.refuse = "default(cmd.entityId, '') != '' and exists(EntityRegistry[cmd.entityId])";
effect('DespawnEntity', [
  { data: 'EntityRegistry', op: 'remove', match: { entityId: 'cmd.entityId' }, emits: [{ event: 'EntityDespawned', map: { entityId: 'cmd.entityId' } }] },
  { op: 'forget', keyedBy: 'entity', value: 'cmd.entityId' }
]);
cmd('DespawnEntity').line = 'Remove an entity. v1.0: every row kept per entity that it holds (effects, items, structures, motion) goes with it.';

/* ---- offers: weighted, keyed by offer, and they grant ---- */
const mo = cmd('MakeOffer');
mo.effect[0].set.offerId = 'nextId(cmd.poolId)';
mo.effect[0].set.choices = "pick(default(pool.entries, []), 'weight', default(cmd.count, default(pool.count, 3)))";
effect('PickOffer', [{ data: 'Offers', op: 'update', match: { offerId: 'cmd.offerId' },
  let: { entry: "first(where(old.choices, 'reward', cmd.choice))" },
  set: { picked: 'cmd.choice' },
  emits: [{ event: 'OfferPicked', map: { playerId: 'cmd.playerId', offerId: 'cmd.offerId', reward: 'cmd.choice', kind: "default(entry.kind, '')", amount: 'default(entry.amount, 1)' } }] }]);
const grant = (id, kind, send, map) => react('offers', { id, on: 'OfferPicked', if: { reads: [], test: `event.kind == '${kind}'` }, send, map });
grant('grant-item', 'item', 'AddItem', { containerId: 'event.playerId', itemId: 'event.reward', count: 'event.amount' });
grant('grant-card', 'card', 'AddCard', { playerId: 'event.playerId', cardId: 'event.reward' });
grant('grant-currency', 'currency', 'GrantCurrency', { playerId: 'event.playerId', currency: 'event.reward', amount: 'event.amount' });
grant('grant-unlock', 'unlock', 'GrantUnlock', { playerId: 'event.playerId', unlockId: 'event.reward' });
grant('grant-ability', 'ability', 'GrantAbility', { entityId: "default(Players[event.playerId].entityId, event.playerId)", abilityId: 'event.reward' });
grant('grant-effect', 'effect', 'ApplyEffect', { effectId: 'event.reward', target: "default(Players[event.playerId].entityId, event.playerId)", source: "'offer'" });

/* ---- voting, reveals, recipes ---- */
cmd('CallVote').effect[0].set.voteId = "nextId('vote')";
cmd('CallVote').effect[0].set.eligible = "if(count(cmd.eligible) > 0, cmd.eligible, without(Players.playerId, whereIn(Players, 'entityId', where(LifeState, 'alive', false).entityId).playerId))";
const rv = cmd('RevealTo').effect[0];
rv.set.value = 'cmd.value';
rv.set.mode = "default(cmd.summary, 'value')";
cmd('SetRecipe').refuse = "not hasAll(concat(default(Profile[Structures[cmd.entityId].owner].unlocks, []), default(WorldUnlocks['game'].unlocks, []), default(WorldUnlocks[default(Teams[Structures[cmd.entityId].owner].teamId, '-')].unlocks, [])), default(RecipeDefs[cmd.recipeId].requires, []))";
const pick = a.commands.find((c) => c.id === 'SpawnPickup');
if (pick) JSON.stringify(pick.effect).includes('count(PickupState)') && (pick.effect = JSON.parse(JSON.stringify(pick.effect).split("'pickup#' + (count(PickupState) + 1)").join("nextId('pickup')")));

/* ---- encounters and squads spawn ---- */
react('encounters', { id: 'spawn-group', on: 'EncounterStarted', forEach: "default(EncounterDefs[event.encounterId].groups[0], [])", send: 'SpawnEntity', map: { defId: 'item', owner: 'event.encounterId' } });
react('encounters', { id: 'next-group', on: 'EncounterGroupCleared', forEach: "default(EncounterDefs[event.encounterId].groups[event.group], [])", send: 'SpawnEntity', map: { defId: 'item', owner: 'event.encounterId' } });
const fs1 = cmd('FormSquad').effect[0];
fs1.set.squadId = 'nextId(cmd.squadDef)';
fs1.set.squadDef = 'cmd.squadDef';
effect('JoinSquad', [{ data: 'Squads', op: 'update', match: { squadId: 'cmd.squadId' }, set: { members: 'addTo(old.members, cmd.entityId)' }, emits: [{ event: 'SquadChanged', map: { squadId: 'cmd.squadId' } }] }]);
react('squads', { id: 'fill', on: 'SquadChanged', if: { reads: ['Squads'], test: 'exists(Squads[event.squadId]) and count(Squads[event.squadId].members) == 0' },
  forEach: "repeatEach(where(SquadDefs, 'squadDef', Squads[event.squadId].squadDef), 'member', 'size')", send: 'SpawnEntity', map: { defId: 'item', owner: 'event.squadId' } });
react('squads', { id: 'join', on: 'EntitySpawned', if: { reads: ['Squads'], test: 'exists(Squads[event.owner])' }, send: 'JoinSquad', map: { squadId: 'event.owner', entityId: 'event.entityId' } });
addField(data('SquadDefs').fields, 'member (the entity def each member is)');
data('SquadDefs').fields = data('SquadDefs').fields.filter((f) => f !== 'member entity def');

/* ---- attributes: effects change them; zero health kills ---- */
effect('ApplyEffect', [
  { data: 'ActiveEffects', op: 'upsert', match: { effectId: 'cmd.effectId', target: 'cmd.target' }, if: "default(EffectDefs[cmd.effectId].duration, 'seconds') != 'instant'",
    set: { source: 'cmd.source', stacks: 'default(old.stacks, 0) + 1', magnitude: 'cmd.magnitude' } },
  { data: 'AttributeState', op: 'upsert', match: { entityId: 'cmd.target', attribute: 'EffectDefs[cmd.effectId].attribute' },
    let: { attr: 'EffectDefs[cmd.effectId].attribute', how: "default(EffectDefs[cmd.effectId].attributeChange, 'add')", amt: 'default(cmd.magnitude, default(EffectDefs[cmd.effectId].amount, 0))', was: 'default(old.current, default(AttributeDefs[attr].default, 0))', raw: "if(how == 'subtract', was - amt, if(how == 'set', amt, was + amt))" },
    if: "default(attr, '') != ''",
    set: { base: 'default(old.base, was)', current: 'max(default(AttributeDefs[attr].min, -1000000000), min(default(AttributeDefs[attr].max, 1000000000), raw))' },
    emits: [{ event: 'AttributeChanged', map: { entityId: 'cmd.target', attribute: 'attr', from: 'was', to: 'row.current' }, if: 'row.current != was' }] },
  { op: 'none', emits: [{ event: 'EffectApplied', map: { effectId: 'cmd.effectId', target: 'cmd.target', magnitude: 'cmd.magnitude' } }] }
]);
cmd('ApplyEffect').line = 'Apply an effect. v1.0: an effect that names an attribute changes AttributeState (clamped by AttributeDefs) and announces AttributeChanged; an instant one leaves no ActiveEffects row.';
react('attributes', { id: 'zero-health', on: 'AttributeChanged', if: { reads: [], test: "event.attribute == 'health' and event.to <= 0 and event.from > 0" }, send: 'Kill', map: { entityId: 'event.entityId', cause: "'health'" } });

/* ---- the grid: move, gravity, lock, clear, spawn ---- */
const W = 'default(GridDefs.width, 10)';
const H = 'default(GridDefs.height, 20)';
effect('MoveOnGrid', [{ data: 'GridState', op: 'update', match: {},
  let: {
    m: 'cmd.move',
    dx: "if(m == 'left', -1, if(m == 'right', 1, 0))",
    dy: `if(m == 'soft drop' or m == 'gravity', 1, if(m == 'hard drop', dropDistance(old.activePiece, old.cells, ${H}), 0))`,
    moved: "if(m == 'rotate cw', rotate(old.activePiece, 'cw'), if(m == 'rotate ccw', rotate(old.activePiece, 'ccw'), shift(old.activePiece, dx, dy)))",
    fits: `count(old.activePiece) > 0 and not overlaps(moved, old.cells) and not outside(moved, ${W}, ${H})`
  },
  set: { activePiece: 'if(fits, moved, old.activePiece)' },
  emits: [{ event: 'PieceMoved', map: { move: 'm', cells: 'row.activePiece', blocked: 'not fits' } }, { event: 'CellsChanged', map: { cells: 'row.activePiece' }, if: 'fits' }] }]);
effect('LockPiece', [{ data: 'GridState', op: 'update', match: {}, if: 'count(old.activePiece) > 0',
  set: { cells: 'concat(old.cells, old.activePiece)', activePiece: '[]' },
  emits: [{ event: 'PieceLocked', map: { cells: 'old.activePiece', how: "default(cmd.how, 'gravity')", dropDistance: '0', spin: "'none'" } }] }]);
effect('ClearCells', [{ data: 'GridState', op: 'update', match: {}, let: { lines: 'default(cmd.lines, [])' }, if: 'count(lines) > 0',
  set: { cells: 'clearLines(old.cells, lines)' },
  emits: [{ event: 'CellsCleared', map: { count: `count(lines) * ${W}`, lines: 'lines', by: "'lines'" } }] }]);
const sp = cmd('SpawnPiece');
sp.payload = ['pieceId', 'cells (where it appears: \'x,y\' cells; empty: the piece def\'s spawn cells)'];
effect('SpawnPiece', [{ data: 'GridState', op: 'upsert', match: {},
  let: { kind: 'default(cmd.pieceId, first(old.next))', at: 'default(cmd.cells, default(PieceDefs[kind].cells, []))' },
  set: { pieceKind: 'kind', activePiece: 'at', next: 'if(exists(cmd.pieceId), old.next, drop(old.next, 1))' },
  emits: [{ event: 'BoardFull', map: {}, if: 'overlaps(at, default(old.cells, []))' }, { event: 'CellsChanged', map: { cells: 'at' } }] }]);
if (!a.data.some((d) => d.id === 'PieceDefs')) a.data.push({ id: 'PieceDefs', lifetime: 'content', authority: 'server', keyedBy: 'game', fields: ['pieceId', 'cells (spawn cells, \'x,y\')', 'color'], line: 'The pieces a grid game drops and where each appears.' });
const content = sys('content');
content.owns = [...new Set([...(content.owns || []), 'PieceDefs'])];
sys('grid').reads = [...new Set([...(sys('grid').reads || []), 'PieceDefs', 'GridDefs'])];
react('grid', { id: 'gravity', on: 'TimerExpired', if: { reads: [], test: "event.name == 'gravity'" }, send: 'MoveOnGrid', set: { move: 'gravity' } });
react('grid', { id: 'lock', on: 'PieceMoved', if: { reads: [], test: "event.blocked and event.move == 'gravity' or event.move == 'hard drop'" }, send: 'LockPiece', map: { how: 'event.move' } });
react('grid', { id: 'clear', on: 'PieceLocked', if: { reads: ['GridState'], test: `count(fullLines(GridState.cells, ${W})) > 0` }, send: 'ClearCells', map: { lines: `fullLines(GridState.cells, ${W})` } });
react('grid', { id: 'next', on: 'PieceLocked', send: 'SpawnPiece', set: {} });
listens('grid', ['TimerExpired', 'PieceMoved', 'PieceLocked']);

/* ---- movement ---- */
effect('MoveEntity', [{ data: 'Motion', op: 'upsert', match: { entityId: 'cmd.entityId' }, if: 'exists(cmd.to)',
  set: { position: 'cmd.to' }, emits: [{ event: 'EntityMoved', map: { entityId: 'cmd.entityId', from: "default(old.position, '')", to: 'cmd.to' } }] }]);
const pressed = "default(cmd.phase, 'pressed') == 'pressed'";
effect('MoveAction', [
  { data: 'Motion', op: 'upsert', match: { entityId: 'cmd.entityId' }, if: `${pressed} and has(keys(old.resources), cmd.action)`,
    set: { 'resources[cmd.action]': 'old.resources[cmd.action] - 1', moveState: 'cmd.action' },
    emits: [{ event: 'MoveStateChanged', map: { entityId: 'cmd.entityId', from: "default(old.moveState, '')", to: 'cmd.action' } }] },
  { data: 'Motion', op: 'upsert', match: { entityId: 'cmd.entityId' }, if: `${pressed} and not has(keys(old.resources), cmd.action) and old.moveState != cmd.action`,
    set: { moveState: 'cmd.action' },
    emits: [{ event: 'MoveStateChanged', map: { entityId: 'cmd.entityId', from: "default(old.moveState, '')", to: 'cmd.action' } }] }
], `${pressed} and has(keys(default(Motion[cmd.entityId].resources, [])), cmd.action) and Motion[cmd.entityId].resources[cmd.action] <= 0`);
cmd('MoveAction').line = 'A movement action (jump, dash, boost). v1.0: an action the entity has a resource for spends one and is refused at 0; physics stays in the engine.';

/* ---- building ---- */
const COST = (sid) => `default(StructureDefs[${sid}].cost, 0)`;
const CUR = (sid) => `default(StructureDefs[${sid}].currency, 'gold')`;
const HAVE = (sid) => `default(Wallets[cmd.playerId][${CUR(sid)}].amount, 0)`;
effect('PlaceStructure', [
  { data: 'Structures', op: 'insert', set: { entityId: 'nextId(cmd.structureId)', structureId: 'cmd.structureId', owner: 'cmd.playerId', at: 'cmd.at', facing: 'cmd.facing', skillRanks: '[]' },
    emits: [{ event: 'StructurePlaced', map: { entityId: 'row.entityId', structureId: 'cmd.structureId' } }] },
  { data: 'Wallets', op: 'update', match: { playerId: 'cmd.playerId', currency: CUR('cmd.structureId') }, if: `${COST('cmd.structureId')} > 0`,
    set: { amount: `old.amount - ${COST('cmd.structureId')}` },
    emits: [{ event: 'CurrencyChanged', map: { playerId: 'cmd.playerId', currency: 'row.currency', amount: 'row.amount', previous: 'old.amount' } }] }
], `${HAVE('cmd.structureId')} < ${COST('cmd.structureId')} or (exists(cmd.at) and count(where(Structures, 'at', cmd.at)) > 0)`);
const UP_TO = "default(cmd.to, first(StructureDefs[Structures[cmd.entityId].structureId].upgradesTo))";
effect('UpgradeStructure', [
  { data: 'Wallets', op: 'update', match: { playerId: 'cmd.playerId', currency: CUR(UP_TO) }, if: `${COST(UP_TO)} > 0`,
    set: { amount: `old.amount - ${COST(UP_TO)}` }, emits: [{ event: 'CurrencyChanged', map: { playerId: 'cmd.playerId', currency: 'row.currency', amount: 'row.amount', previous: 'old.amount' } }] },
  { data: 'Structures', op: 'update', match: { entityId: 'cmd.entityId' }, let: { to: UP_TO }, set: { structureId: 'to' },
    emits: [{ event: 'StructureUpgraded', map: { entityId: 'cmd.entityId', to: 'to', skill: "''", rank: '0' } }] }
], `not exists(Structures[cmd.entityId]) or ${HAVE(UP_TO)} < ${COST(UP_TO)} or default(${UP_TO}, '') == ''`);
const SID = 'Structures[cmd.entityId].structureId';
effect('SellStructure', [
  { data: 'Wallets', op: 'upsert', match: { playerId: 'cmd.playerId', currency: CUR(SID) }, let: { refund: `default(StructureDefs[${SID}].refund, 0)` },
    set: { amount: 'default(old.amount, 0) + refund' }, emits: [{ event: 'CurrencyChanged', map: { playerId: 'cmd.playerId', currency: 'row.currency', amount: 'row.amount', previous: 'default(old.amount, 0)' }, if: 'refund > 0' }] },
  { data: 'Structures', op: 'remove', match: { entityId: 'cmd.entityId' }, emits: [{ event: 'StructureSold', map: { entityId: 'cmd.entityId', refund: `default(StructureDefs[old.structureId].refund, 0)` } }] }
], 'not exists(Structures[cmd.entityId])');
react('building', { id: 'spawn', on: 'StructurePlaced', if: { reads: ['StructureDefs'], test: "default(StructureDefs[event.structureId].entityDef, '') != ''" }, send: 'SpawnEntity',
  map: { defId: 'StructureDefs[event.structureId].entityDef', entityId: 'event.entityId', owner: 'Structures[event.entityId].owner', at: 'Structures[event.entityId].at' } });
react('building', { id: 'sold', on: 'StructureSold', send: 'DespawnEntity', map: { entityId: 'event.entityId' } });

/* ---- waves ---- */
effect('StartWave', [{ data: 'WaveState', op: 'upsert', match: {},
  let: { n: 'default(cmd.wave, default(old.wave, 0) + 1)' },
  set: { wave: 'n', alive: "count(repeatEach(default(WaveDefs[n].groups, []), 'defId', 'count'))", nextAt: "''" },
  emits: [{ event: 'WaveStarted', map: { wave: 'row.wave', calledEarlyBy: "default(cmd.calledEarlyBy, '')", secondsEarly: 'default(cmd.secondsEarly, 0)' } }] }]);
react('waves', { id: 'spawn', on: 'WaveStarted', forEach: "repeatEach(default(WaveDefs[event.wave].groups, []), 'defId', 'count')", send: 'SpawnEntity', map: { defId: 'item', owner: "'wave#' + event.wave" } });
effect('ReduceWave', [{ data: 'WaveState', op: 'update', match: {}, if: 'old.alive > 0', set: { alive: 'old.alive - 1' }, emits: [{ event: 'WaveCleared', map: { wave: 'row.wave' }, if: 'row.alive <= 0' }] }]);
react('waves', { id: 'down', on: 'Died', if: { reads: ['EntityRegistry', 'WaveState'], test: "default(EntityRegistry[event.entityId].owner, '') == 'wave#' + WaveState.wave" }, send: 'ReduceWave', map: { entityId: 'event.entityId' } });

/* ---- the farm day ---- */
effect('RequestSleep', [{ data: 'Calendar', op: 'upsert', match: {}, if: 'not default(old.asleep, false)', set: { asleep: 'true' },
  emits: [{ event: 'DayEnded', map: { day: 'default(old.day, 1)' } }] }]);
effect('SkipTo', [{ data: 'Calendar', op: 'upsert', match: {}, set: { day: 'default(cmd.day, default(old.day, 1))', timeOfDay: 'default(cmd.timeOfDay, 6)', asleep: 'false' },
  emits: [{ event: 'DayStarted', map: { day: 'row.day' }, if: 'row.day != default(old.day, 0)' }] }]);
react('calendar', { id: 'next-day', on: 'DayEnded', sends: [
  { send: 'EndScope', set: { scope: 'day', reason: 'slept' } },
  { send: 'StartScope', set: { scope: 'day' }, map: { id: "'day ' + (event.day + 1)" } },
  { send: 'SkipTo', map: { day: 'event.day + 1' }, set: { timeOfDay: 6 } }
] });

/* ---- roles and objectives ---- */
effect('AssignRoles', [{ data: 'Roles', op: 'upsert', forEach: 'Players.playerId', match: { playerId: 'item' },
  let: { pool: "shuffle(repeatEach(RoleDefs, 'roleId', 'count'))" },
  set: { roleId: "default(pool[index], default(GameRules.defaultRole, 'crew'))" },
  emits: [{ event: 'RoleAssigned', map: { playerId: 'item', roleId: 'row.roleId' } }] }]);
effect('AssignObjectives', [{ data: 'ObjectiveState', op: 'upsert',
  forEach: "pairs(if(cmd.playerId == 'all', Players.playerId, [cmd.playerId]), whereHas(ObjectiveDefs, 'lists', cmd.listId).objectiveId)",
  match: { playerId: 'item[0]', objectiveId: 'item[1]' },
  set: { count: '0', done: 'false', fake: "default(RoleDefs[default(Roles[item[0]].roleId, '-')].fakeObjectives, false)" },
  emits: [{ event: 'ObjectiveUpdated', map: { objectiveId: 'item[1]', count: '0', playerId: 'item[0]' } }] }]);

/* ---- content triggers: dialogue runs its own; abilities and items are scoped ---- */
const trig = sys('triggers');
const dlg = trig.contentTriggers.find((t) => t.data === 'DialogueDefs');
if (dlg) { trig.contentTriggers = trig.contentTriggers.filter((t) => t !== dlg); sys('dialogue').contentTriggers = [dlg]; }
const abil = trig.contentTriggers.find((t) => t.data === 'AbilityDefs');
abil.scope = { abilityId: 'abilityId', entityId: 'entityId' };
abil.line = 'A granted ability\'s triggers run for the entity that has it (row is the GrantedAbilities row: level). v1.0: an event that names another ability or entity does not fire it.';
const item = trig.contentTriggers.find((t) => t.data === 'ItemDefs');
item.when = 'has(Players.playerId, row.containerId) or has(Players.entityId, row.containerId)';
item.line = 'An item\'s triggers run while a player or their character carries it (row is the slot, plus containerId). v1.0: an item in a chest or machine does nothing.';
const eff = trig.contentTriggers.find((t) => t.data === 'EffectDefs');
eff.scope = { target: 'target' };
maySend('triggers', ['RemoveEffect', 'AddTally', 'AwardPoints', 'GrantUnlock', 'StartTimer', 'SetFlag', 'MoveCard', 'ExhaustCard', 'DespawnEntity', 'RemoveItem', 'SpendCurrency', 'SetMoveResource'].filter((id) => a.commands.some((c) => c.id === id)));

/* ---- win rules: tally target, lives out, overtime ---- */
const tied = "count(where(Scores, 'points', default(top(Scores, 'points').points, 0))) > 1";
const wt = strat('win-timer');
wt.params = [
  ...wt.params.filter((p) => !['tied', 'overtime', 'overtimeSeconds'].includes(p.id)),
  { id: 'tied', kind: 'expression', default: tied, line: 'When the end is a tie (default: two or more share the top score).' },
  { id: 'overtime', kind: 'value', default: 'no', line: 'yes: a tie goes to overtime, and the next score wins; no: a tie is a draw.' },
  { id: 'overtimeSeconds', kind: 'value', default: 0, line: 'How long overtime lasts (0: until someone scores).' }
];
delete wt.link;
wt.links = [
  { on: 'TimerExpired', if: 'event.name == $timer and not ($tied)', expr: { winner: '$winner' }, set: { reason: 'time' }, send: 'DeclareOutcome', copy: false },
  { on: 'TimerExpired', if: "event.name == $timer and ($tied) and $overtime != 'yes'", set: { winner: '', reason: 'draw' }, send: 'DeclareOutcome', copy: false },
  { on: 'TimerExpired', if: "event.name == $timer and ($tied) and $overtime == 'yes'", send: 'StartTimer', expr: { seconds: "if($overtimeSeconds > 0, $overtimeSeconds, 1000000)" }, set: { name: 'overtime' }, copy: false },
  { on: 'ScoreChanged', if: "exists(Timers['overtime'])", expr: { winner: 'event.who' }, set: { reason: 'overtime' }, send: 'DeclareOutcome', copy: false }
];
wt.line = (wt.line || '').replace(/ v1\.0:.*$/, '') + ' v1.0: a tie is a draw, or goes to overtime where the next score wins.';
const newStrat = (s) => { const i = a.strategies.findIndex((x) => x.id === s.id); if (i < 0) a.strategies.push(s); else a.strategies[i] = s; };
const winWhen = wt.when;
newStrat({ id: 'win-tally-target', name: 'First to a tally', implements: 'winrule', when: winWhen, line: 'Whoever first takes a tally to a target wins (laps, kills, lines, flags).',
  params: [{ id: 'tally', kind: 'value', line: 'The tally\'s name.' }, { id: 'target', kind: 'expression', line: 'The value that wins.' }],
  link: { on: 'TallyChanged', if: 'event.name == $tally and event.value >= $target and default(event.previous, 0) < $target', expr: { winner: 'event.for' }, set: { reason: 'tally target' }, send: 'DeclareOutcome', copy: false } });
newStrat({ id: 'win-lives-out', name: 'Out of lives', implements: 'winrule', when: winWhen, line: 'A pool running out of lives loses (a tower defence\'s hearts, a shared continue count).',
  params: [{ id: 'side', kind: 'value', default: 'players', line: 'Who loses when the pool runs out (default players).' }, { id: 'winner', kind: 'value', default: '', line: 'Who wins then (optional).' }],
  link: { on: 'LivesOut', set: { loser: '$side', winner: '$winner', reason: 'out of lives' }, send: 'DeclareOutcome', copy: false } });
const win = a.modules.find((m) => (m.id === 'win' || m.id === 'outcome')) ;
void win;

/* ---- the written frame, effects, scenarios ---- */
const lf = a.linkFormat;
const addText = (k, t) => {
  if (typeof lf[k] === 'string') lf[k] = lf[k].replace(/ v1\.0:.*$/s, '') + ' ' + t;
  else if (lf[k] && typeof lf[k] === 'object') lf[k]._v10 = t;
  else lf[k] = t;
};
addText('frame', 'v1.0: a wait moves time from timer to timer, so a timer that ends partway through changes the rest of the wait. Timers run on game time (scaled; stopped by a pause) or real time (clock: real), and one with every starts again when it ends. A win condition that holds sends DeclareOutcome with its reason. ScopeEnded clears rows by the data\'s holder field; a row with its own scope lives for that scope; a balance whose currency is kept across the scope stays.');
addText('effects', 'v1.0: a step with forEach runs once per item (item and index). op forget removes every row one entity or player holds from all data kept per that kind (keyedBy, value). Data[key] matches the data\'s declared key fields in order; nextId(prefix) makes ids that are never reused.');
addText('scenarios', 'v1.0: a step can be { "send": "Command", "fields": { ... } }: the command is handled as player input would send it, refuse first. Triggers written in content are checked like links.');
addText('reactions', 'v1.0: a link or reaction may send once per item of a list: forEach is an expression, and item is each entry. Entries of sends inherit the link\'s copy.');

fs.writeFileSync(file, JSON.stringify(a, null, 2) + '\n');
console.log('v1.0 written:', a.commands.length, 'commands,', a.commands.filter((c) => c.effect).length, 'with effects,', a.events.length, 'events,', a.data.length, 'data,', a.systems.filter((s) => (s.reacts || []).length).length, 'systems with reactions');
