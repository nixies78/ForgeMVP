// v1.1 -> v1.2: the round-2 games (rhythm, fighting, MMO, 4X, narrative, life sim, voxel sandbox, kart racing, battle
// royale, team sports) and the faults they found in v1.1. Adds game settings (view, platform and input, session, save,
// world lifetime, time model), new modules (music timeline, frame-timed moves, skill checks and world flags, needs and
// utility AI, queues, formations and control switching, instance copies, real-world resets, player trading, groups,
// voxel world, shrinking safe zone, knocked state), a racing module that works, settle links for turn settlement, and
// fixes. UEFN homes and roles move to Verse and Scene Graph instead of devices. Idempotent; run after to-v11.
import fs from 'node:fs';

const file = new URL('../../public/data/architecture/core.json', import.meta.url);
const a = JSON.parse(fs.readFileSync(file, 'utf8'));
const find = (k, id) => { const x = a[k].find((y) => y.id === id); if (!x) throw new Error(`no ${k} ${id}`); return x; };
const cmd = (id) => find('commands', id);
const data = (id) => find('data', id);
const sys = (id) => find('systems', id);
const strat = (id) => find('strategies', id);
const addField = (list, f) => { const name = f.split(' ')[0]; const i = list.findIndex((x) => x.split(' ')[0] === name); if (i < 0) list.push(f); else list[i] = f; };
const upsert = (k, item) => { const i = a[k].findIndex((x) => x.id === item.id); if (i < 0) a[k].push(item); else a[k][i] = item; return item; };
const handles = (sid, ids) => { const s = sys(sid); s.handles = [...new Set([...(s.handles || []), ...ids])]; };
const emits = (sid, ids) => { const s = sys(sid); s.emits = [...new Set([...(s.emits || []), ...ids])]; };
const listens = (sid, ids) => { const s = sys(sid); s.listens = [...new Set([...(s.listens || []), ...ids])]; };
const owns = (sid, ids) => { const s = sys(sid); s.owns = [...new Set([...(s.owns || []), ...ids])]; };
const reads = (sid, ids) => { const s = sys(sid); s.reads = [...new Set([...(s.reads || []), ...ids])]; };
const implementsOf = (sid, ids) => { const s = sys(sid); s.implements = [...new Set([...(s.implements || []), ...ids])]; };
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
const note = (id, text) => { const c = cmd(id); c.line = `${(c.line || '').replace(/ v1\.2:.*$/, '')} v1.2: ${text}`.trim(); };
const ev = (id, payload, extra = {}) => {
  const had = a.events.find((x) => x.id === id);
  if (!had) return upsert('events', { id, payload, ...extra });
  payload.forEach((f) => addField(had.payload, f));
  return had;
};
// A data or command that v1.1 already has is changed field by field, never replaced by accident.
const AGAIN = a.version === '1.2.0-draft'; // a second run replaces its own items
const fresh = (k, id) => AGAIN || !a[k].some((x) => x.id === id);
const made = () => {};
const command = (c, change = false) => { if (!change && !fresh('commands', c.id)) throw new Error(`v1.1 already has the command ${c.id}`); made('commands', c.id); return upsert('commands', c); };
const dat = (d, change = false) => { if (!change && !fresh('data', d.id)) throw new Error(`v1.1 already has the data ${d.id}`); made('data', d.id); return upsert('data', d); };
const NOW = 'default(ClockState.now, 0)';

a.version = '1.2.0-draft';
a._note = a._note.replace(/DRAFT v\d+\.\d+ \([0-9-]+\)/, 'DRAFT v1.2 (2026-12-13)');

/* ================================================================ capabilities */
const cap = (c) => upsert('capabilities', c);
cap({ id: 'vr-tracking', name: 'VR headset and tracked hands', ue: 'yes', unity: 'yes', godot: 'partial', uefn: 'no' });
cap({ id: 'audio-sync', name: 'Gameplay locked to the music clock', ue: 'partial', unity: 'yes', godot: 'partial', uefn: 'partial' });
cap({ id: 'fixed-step', name: 'Fixed-step deterministic simulation', ue: 'partial', unity: 'partial', godot: 'partial', uefn: 'no' });
cap({ id: 'rollback', name: 'Rollback netcode (resimulate on late input)', ue: 'partial', unity: 'partial', godot: 'build', uefn: 'no' });
cap({ id: 'voxel-world', name: 'Editable voxel world', ue: 'build', unity: 'build', godot: 'build', uefn: 'no' });
cap({ id: 'chunk-streaming', name: 'World streamed in chunks', ue: 'yes', unity: 'partial', godot: 'build', uefn: 'no' });
cap({ id: 'persistent-backend', name: 'Persistent server world and database', ue: 'build', unity: 'build', godot: 'build', uefn: 'partial' });
cap({ id: 'massive-scale', name: '100+ players in one match', ue: 'partial', unity: 'partial', godot: 'build', uefn: 'yes' });
cap({ id: 'touch-input', name: 'Touch screen input', ue: 'yes', unity: 'yes', godot: 'yes', uefn: 'yes' });
cap({ id: 'motion-input', name: 'Motion controllers and gestures', ue: 'yes', unity: 'yes', godot: 'partial', uefn: 'no' });

/* ================================================================ game settings (the guide's core questions) */
a.gameSettings = [
  { id: 'view', name: 'View', core: true, question: 'How do you look at the game?', options: [
    { id: 'side', name: 'From the side (2D or 2.5D)', needs: [] },
    { id: 'top-down', name: 'From above', needs: [] },
    { id: 'isometric', name: 'Isometric', needs: [] },
    { id: 'third-person', name: 'Over the shoulder', needs: [] },
    { id: 'first-person', name: 'Through the character\'s eyes', needs: [] },
    { id: 'vr', name: 'In VR', needs: ['vr-tracking'] },
    { id: 'fixed-screen', name: 'One fixed screen or board', needs: [] }] },
  { id: 'camera', name: 'Camera', question: 'What does the camera do?', options: [
    { id: 'follow', name: 'Follows the player' }, { id: 'room', name: 'Locked to a room or screen' }, { id: 'fixed', name: 'Fixed' },
    { id: 'free', name: 'Moved by the player (strategy camera)' }, { id: 'split', name: 'Split screen' }, { id: 'head', name: 'The headset is the camera' }] },
  { id: 'platform', name: 'Platform', core: true, question: 'What do you play it on?', options: [
    { id: 'pc', name: 'PC' }, { id: 'console', name: 'Console' }, { id: 'mobile', name: 'Phone or tablet', needs: ['touch-input'] },
    { id: 'vr', name: 'VR headset', needs: ['vr-tracking'] }, { id: 'web', name: 'Browser' }] },
  { id: 'input', name: 'Input', question: 'What do players hold?', options: [
    { id: 'mouse-keyboard', name: 'Mouse and keyboard' }, { id: 'gamepad', name: 'Controller' }, { id: 'touch', name: 'Touch', needs: ['touch-input'] },
    { id: 'motion', name: 'Motion controllers', needs: ['motion-input'] }, { id: 'fight-stick', name: 'Arcade stick' }] },
  { id: 'session', name: 'Session length', core: true, question: 'How long is one sitting?', options: [
    { id: 'minutes', name: 'A few minutes (a round, a song, a puzzle)' }, { id: 'match', name: 'A 10-30 minute match' },
    { id: 'run', name: 'A 30-60 minute run' }, { id: 'open', name: 'Open-ended (play as long as you like)' }] },
  { id: 'save', name: 'Saving', core: true, question: 'When is the game saved?', options: [
    { id: 'none', name: 'Nothing is saved' }, { id: 'scores', name: 'Only scores and unlocks', modules: ['tallies'] },
    { id: 'checkpoint', name: 'At checkpoints', modules: ['levels'] }, { id: 'anytime', name: 'Any time, or autosave' },
    { id: 'end-of-day', name: 'At the end of each day', modules: ['calendar'] }, { id: 'server', name: 'On the server, all the time', needs: ['cloud-saves'] }] },
  { id: 'world', name: 'World lifetime', question: 'How long does the world last?', options: [
    { id: 'match', name: 'One match or round' }, { id: 'run', name: 'One run, then it starts over' }, { id: 'save', name: 'As long as the save file' },
    { id: 'shared', name: 'One shared world that keeps going', needs: ['persistent-backend'], modules: ['online'] }] },
  { id: 'time', name: 'Time model', core: true, question: 'How does time move?', options: [
    { id: 'realtime', name: 'Continuously, in real time' }, { id: 'turns', name: 'In turns', modules: ['turns'] },
    { id: 'music', name: 'Locked to music', modules: ['timeline'], needs: ['audio-sync'] },
    { id: 'frames', name: 'Frame by frame (fighting games)', modules: ['frames'], needs: ['fixed-step'] },
    { id: 'calendar', name: 'On a calendar of days', modules: ['calendar'] },
    { id: 'narrative', name: 'Only when you act or talk', modules: ['calendar'] },
    { id: 'real-world', name: 'On the real-world clock, also while offline', modules: ['resets'] }] },
  { id: 'players', name: 'Players', question: 'How many play at once, and where?', options: [
    { id: 'solo', name: 'Just me' }, { id: 'couch', name: 'Together on one screen' }, { id: 'online-small', name: '2-16 online', modules: ['online'] },
    { id: 'online-large', name: '50-100 online', modules: ['online'], needs: ['massive-scale'] },
    { id: 'massive', name: 'Thousands in one world', modules: ['online'], needs: ['persistent-backend'] }] }
];

/* ================================================================ lifetimes and keys */
if (!a.lifetimes.some((l) => l.id === 'instance')) a.lifetimes.splice(a.lifetimes.findIndex((l) => l.id === 'entity'), 0, { id: 'instance', name: 'Instance copy', scope: true, line: 'v1.2: lives as long as one copy of a level or dungeon (a party\'s own copy); rows carry instanceId.' });
if (!a.lifetimes.some((l) => l.id === 'daily')) a.lifetimes.splice(a.lifetimes.findIndex((l) => l.id === 'saved'), 0,
  { id: 'daily', name: 'Real day', scope: true, line: 'v1.2: cleared by the daily reset (the real-world clock).' },
  { id: 'weekly', name: 'Real week', scope: true, line: 'v1.2: cleared by the weekly reset.' });

/* ================================================================ fixes to v1.1 */
// Abilities spend their cost from an attribute (mana, Drive, stamina) and are refused without it.
addField(data('AbilityDefs').fields, 'costAttribute (the attribute cost is paid from: mana, drive, energy; empty: cost is not checked here)');
command({ id: 'ChangeAttribute', payload: ['entityId', 'attribute', 'by (add this; negative spends)', 'to (or set it to this)', 'source'],
  line: 'v1.2: change one attribute directly, clamped by its maximum: pay an ability\'s cost, refill health on a revive, set a meter.',
  refuse: "default(cmd.by, 0) < 0 and default(AttributeState[cmd.entityId][cmd.attribute].current, 0) + cmd.by < 0",
  effect: [{ data: 'AttributeState', op: 'upsert', match: { entityId: 'cmd.entityId', attribute: 'cmd.attribute' },
    let: { was: 'default(old.current, default(AttributeDefs[cmd.attribute].default, 0))', top: 'default(old.max, default(AttributeDefs[cmd.attribute].max, 1000000000))',
      raw: "if(default(cmd.to, '') != '', cmd.to, was + default(cmd.by, 0))" },
    set: { base: 'default(old.base, was)', current: 'max(default(AttributeDefs[cmd.attribute].min, -1000000000), min(top, raw))' },
    emits: [{ event: 'AttributeChanged', map: { entityId: 'cmd.entityId', attribute: 'cmd.attribute', from: 'was', to: 'row.current', source: "default(cmd.source, '')" }, if: 'row.current != was' }] }] });
handles('attributes', ['ChangeAttribute']);
const aa = cmd('ActivateAbility');
aa.refuse = `(${aa.refuse.replace(/ or \(default\(AbilityDefs\[cmd\.abilityId\]\.costAttribute.*$/, '')}) or (default(AbilityDefs[cmd.abilityId].costAttribute, '') != '' and default(AttributeState[cmd.entityId][AbilityDefs[cmd.abilityId].costAttribute].current, 0) < default(AbilityDefs[cmd.abilityId].cost, 0))`.replace(/^\(\((.*)\)\) or/, '($1) or');
aa.effect[0].emits[0].map.cost = 'default(AbilityDefs[cmd.abilityId].cost, 0)';
addField(find('events', 'AbilityActivated').payload, 'cost');
note('ActivateAbility', 'refused when AbilityDefs.costAttribute holds less than cost; the attributes system then spends it (ChangeAttribute).');
react('attributes', { id: 'ability-cost', on: 'AbilityActivated', if: { reads: ['AbilityDefs'], test: "default(AbilityDefs[event.abilityId].costAttribute, '') != '' and default(event.cost, 0) > 0" },
  send: 'ChangeAttribute', map: { entityId: 'event.entityId', attribute: 'AbilityDefs[event.abilityId].costAttribute', by: '0 - event.cost', source: 'event.abilityId' } });

// Effects grant their tags while they last; RemoveEffect undoes a change made by an effect that reverts.
addField(data('EffectDefs').fields, 'reverts (true: the change is undone when the effect ends or is removed: clothing, auras, buffs)');
addField(data('AttributeState').fields, 'lastChange (the last effect change in numbers, for reverts)');
addField(data('ActiveEffects').fields, 'applied (what a reverting effect changed, undone when it goes)');
const ae = cmd('ApplyEffect');
const attrStep = ae.effect.find((st) => st.data === 'AttributeState' && st.op === 'upsert');
attrStep.set.lastChange = 'max(default(AttributeDefs[attr].min, -1000000000), min(top, raw)) - was';
ae.effect = ae.effect.filter((st) => !(st.data === 'ActiveEffects' && st.op === 'update' && st.set && st.set.applied));
ae.effect.splice(ae.effect.indexOf(attrStep) + 1, 0, { data: 'ActiveEffects', op: 'update', match: { effectId: 'cmd.effectId', target: 'cmd.target' },
  if: "default(EffectDefs[cmd.effectId].reverts, false) and default(EffectDefs[cmd.effectId].attribute, '') != ''", set: { applied: 'default(old.applied, 0) + default(prev.lastChange, 0)' } });
note('ApplyEffect', 'an effect with reverts records what it changed (ActiveEffects.applied); its grantsTags are added by the tags system.');
cmd('RemoveEffect').effect = [
  { data: 'AttributeState', op: 'update', match: { entityId: 'cmd.target', attribute: "default(EffectDefs[cmd.effectId].attribute, '')" },
    if: "default(EffectDefs[cmd.effectId].reverts, false) and default(ActiveEffects[cmd.effectId][cmd.target].applied, 0) != 0",
    let: { was: 'default(old.current, 0)' }, set: { current: 'was - ActiveEffects[cmd.effectId][cmd.target].applied' },
    emits: [{ event: 'AttributeChanged', map: { entityId: 'cmd.target', attribute: 'EffectDefs[cmd.effectId].attribute', from: 'was', to: 'row.current', source: 'cmd.effectId' } }] },
  { data: 'ActiveEffects', op: 'remove', match: { effectId: 'cmd.effectId', target: 'cmd.target' }, emits: [{ event: 'EffectRemoved', map: { effectId: 'cmd.effectId', target: 'cmd.target' }, if: 'exists(old.effectId)' }] }];
note('RemoveEffect', 'undoes the change of an effect with reverts.');
react('tags', { id: 'effect-tags', on: 'EffectApplied', if: { reads: ['EffectDefs'], test: 'count(default(EffectDefs[event.effectId].grantsTags, [])) > 0' },
  forEach: 'default(EffectDefs[event.effectId].grantsTags, [])', send: 'AddTag', map: { entityId: 'event.target', tag: 'item' } });
react('tags', { id: 'effect-tags-end', on: 'EffectRemoved', if: { reads: ['EffectDefs'], test: 'count(default(EffectDefs[event.effectId].grantsTags, [])) > 0' },
  forEach: 'default(EffectDefs[event.effectId].grantsTags, [])', send: 'RemoveTag', map: { entityId: 'event.target', tag: 'item' } });
reads('tags', ['EffectDefs']);

// Item triggers fire for the last item of a stack too.
const itemTrig = sys('triggers').contentTriggers.find((t) => t.data === 'ItemDefs');
itemTrig.orNamed = 'itemId';
itemTrig.line = `${itemTrig.line.replace(/ v1\.2:.*$/, '')} v1.2: an event that names the item (ItemUsed) fires its triggers even when that use spent the last one.`;
const abTrig = sys('triggers').contentTriggers.find((t) => t.data === 'AbilityDefs');
abTrig.noteNoMatch = ['AbilityActivated', 'EffectApplied', 'AttributeChanged', 'Died'];

// First to a tally: two holders at the target in one frame is a draw, not whoever is counted first.
strat('win-tally-target').link = { on: 'TallyChanged', if: 'event.name == $tally and event.value >= $target and default(event.previous, 0) < $target',
  let: { others: "count(whereAtLeast(where(Tallies, 'name', $tally), 'value', $target)) - 1" },
  expr: { winner: "if(others > 0, '', event.for)", reason: "if(others > 0, 'draw', 'tally target')" }, send: 'DeclareOutcome', copy: false };
strat('win-tally-target').line = 'Whoever first takes a tally to a target wins (laps, kills, lines, flags). v1.2: two at the target at once is a draw.';

// Seconds given as 0 or less would never end the scale: refused. Empty seconds still means until changed (a pause layer).
cmd('SetTimeScale').refuse = "default(cmd.seconds, '') != '' and cmd.seconds <= 0";
note('SetTimeScale', 'seconds of 0 or less is refused (it would never end); leave seconds empty for a scale that lasts until changed, such as a pause layer.');

// Tiles are looked up by map, layer and cell.
data('Tiles').key = ['map', 'layer', 'cell'];

// Dropping an item puts it into the world, where PickUpItem can find it.
const DROP_ITEM = "default(cmd.itemId, default(default(Inventories[cmd.containerId].slots, [])[default(cmd.slot, 0)].itemId, ''))";
command({ ...cmd('DropItem'), payload: ['containerId', 'itemId (or slot: the item in that slot)', 'count', 'slot', 'at', 'frame'],
  refuse: `${DROP_ITEM} == '' or sum(where(default(Inventories[cmd.containerId].slots, []), 'itemId', ${DROP_ITEM}).count) < default(cmd.count, 1)`,
  effect: [
    { data: 'Inventories', match: { containerId: 'cmd.containerId' }, in: 'slots', entry: { itemId: DROP_ITEM }, op: 'update', set: { count: 'old.count - default(cmd.count, 1)' }, dropIf: 'row.count <= 0' },
    { data: 'WorldItems', op: 'insert', let: { it: DROP_ITEM.replace(/Inventories\[cmd\.containerId\]\.slots/, 'Inventories[cmd.containerId].slots') }, set: { entityId: "nextId('item')", itemId: 'cmd.itemId', count: 'default(cmd.count, 1)', state: "''", heldBy: "''" },
      emits: [{ event: 'ItemDropped', map: { containerId: 'cmd.containerId', itemId: 'row.itemId', count: 'default(cmd.count, 1)', entityId: 'row.entityId', at: "default(cmd.at, '')" } }] }],
  line: 'v1.2: takes the items out of the container and puts them in the world (WorldItems), announced as ItemDropped; the engine shows the body.' }, true);
// The slot is gone by the time WorldItems is written, so the item is named on the command before the first step runs.
cmd('DropItem').effect[1].set.itemId = 'prev.itemId';
delete cmd('DropItem').effect[1].let;
ev('ItemDropped', ['containerId', 'itemId', 'count', 'entityId', 'at']);
emits('inventory', ['ItemDropped']);

// Transfers are refused when a source no longer holds what it gives.
cmd('TransferItems').refuse = 'not canMove(Inventories, default(cmd.moves, []))';
note('TransferItems', 'refused unless every source holds what it gives.');

// A pickup rolls its loot table by weight and chance.
cmd('SpawnPickup').effect = [{ data: 'PickupState', op: 'insert', let: { e: "first(pick(default(LootTables[cmd.tableId].entries, []), 'weight', 1))" },
  if: 'exists(e) and chance(default(e.chance, 1))',
  set: { entityId: "nextId('pickup')", itemId: 'e.itemId', count: 'roll(default(e.min, 1), default(e.max, default(e.min, 1)))' },
  emits: [{ event: 'PickupSpawned', map: { entityId: 'row.entityId', itemId: 'row.itemId', count: 'row.count', at: "default(cmd.at, '')" } }] }];
note('SpawnPickup', 'rolls one LootTables entry by weight (with its chance, min and max), not always the first.');
ev('PickupSpawned', ['entityId', 'itemId', 'count', 'at']);
emits('pickups', ['PickupSpawned']);

// A logout keeps saved rows; a kill or a despawn without keep forgets everything.
const de = cmd('DespawnEntity');
de.payload = ['entityId', 'keep (saved: keep the saved rows, as a logout does)'];
de.effect = de.effect.map((st) => (st.op === 'forget' ? { op: 'forget', keyedBy: 'entity', value: 'cmd.entityId', keepSaved: "default(cmd.keep, '') == 'saved'" } : st));
note('DespawnEntity', 'keep: "saved" leaves the entity\'s saved rows (a logout); the rest go.');
// Tags, abilities and life state can be saved (a character's buffs, spells and death in a saved world).
['tags', 'abilities', 'vitals'].forEach((id) => implementsOf(id, ['serializable']));

// Kill needs an entity that exists, when the registry is in use.
cmd('Kill').refuse = `(${cmd('Kill').refuse}) or default(cmd.entityId, '') == '' or (count(EntityRegistry) > 0 and not exists(EntityRegistry[cmd.entityId]))`.replace(/^\(\((.*)\)\) or default/, '($1) or default');

// Releasing an action ends it.
const ma = cmd('MoveAction');
ma.effect = ma.effect.filter((st) => !(st.if || '').includes("== 'released'"));
ma.effect.push({ data: 'Motion', op: 'update', match: { entityId: 'cmd.entityId' }, if: "default(cmd.phase, '') == 'released' and old.moveState == cmd.action",
  set: { moveState: "''" }, emits: [{ event: 'MoveStateChanged', map: { entityId: 'cmd.entityId', from: 'old.moveState', to: "''" } }] });
note('MoveAction', 'released ends the action it names (moveState back to none).');

// Revive brings health back.
const rv = cmd('Revive');
rv.payload = ['entityId', 'health (what health comes back as: a number, or max; empty: health is left to the game)'];
rv.effect[0].emits[0].map.health = "default(cmd.health, '')";
addField(find('events', 'Revived').payload, 'health');
react('attributes', { id: 'revive-health', on: 'Revived', if: { reads: [], test: "default(event.health, '') != ''" }, send: 'ChangeAttribute',
  map: { entityId: 'event.entityId', attribute: "'health'", to: "if(event.health == 'max', default(AttributeState[event.entityId]['health'].max, default(AttributeDefs['health'].max, 100)), event.health)", source: "'revive'" } });

// A guess after the outcome is refused.
cmd('SubmitGuess').refuse = 'count(Outcome) > 0';

// A Purchase whose price is { amount, currency } is not free.
const pu = cmd('Purchase');
pu.effect[0].if = "default(ShopDefs[cmd.offerId].price.amount, default(ShopDefs[cmd.offerId].price, 0)) > 0";
pu.effect[0].match.currency = "default(ShopDefs[cmd.offerId].price.currency, default(ShopDefs[cmd.offerId].currency, 'gold'))";
pu.effect[0].set.amount = 'old.amount - default(ShopDefs[cmd.offerId].price.amount, ShopDefs[cmd.offerId].price)';
pu.effect[0].emits[0].map.currency = "default(ShopDefs[cmd.offerId].price.currency, default(ShopDefs[cmd.offerId].currency, 'gold'))";
pu.refuse = "not exists(ShopDefs[cmd.offerId]) or default(Wallets[cmd.playerId][default(ShopDefs[cmd.offerId].price.currency, default(ShopDefs[cmd.offerId].currency, 'gold'))].amount, 0) < default(ShopDefs[cmd.offerId].price.amount, default(ShopDefs[cmd.offerId].price, 0)) or not hasItems(default(Inventories[cmd.playerId].slots, []), default(ShopDefs[cmd.offerId].materials, []))";
note('Purchase', 'a price written as { amount, currency } is charged too.');

// Instance copies: encounters are kept per copy.
addField(data('EncounterState').fields, 'instanceId (the copy of the level it belongs to; empty: the one shared world)');
data('EncounterState').key = ['encounterId', 'instanceId'];
const se = cmd('StartEncounter');
se.payload = [...new Set([...se.payload, 'instanceId'])];
se.effect[0].match.instanceId = "default(cmd.instanceId, '')";
se.effect[0].emits[0].map.instanceId = "default(row.instanceId, '')";
const je = cmd('JoinEncounter');
je.payload = [...new Set([...je.payload, 'instanceId'])];
je.effect[0].match.instanceId = "default(cmd.instanceId, '')";
je.effect[0].any = ['instanceId'];
const md = cmd('MarkDefeated');
md.effect[0].match = { encounterId: "default(first(whereHas(default(EncounterState, []), 'alive', cmd.entityId)).encounterId, '')", instanceId: "default(first(whereHas(default(EncounterState, []), 'alive', cmd.entityId)).instanceId, '')", cleared: 'false' };
md.effect[0].any = ['instanceId'];
['EncounterStarted', 'EncounterCleared', 'EncounterGroupCleared'].forEach((id) => addField(find('events', id).payload, 'instanceId'));
md.effect[0].emits.forEach((em) => { em.map.instanceId = "default(row.instanceId, '')"; });
note('MarkDefeated', 'finds the encounter (and its copy) the dead entity belongs to, so two parties in two copies never clear each other.');

// Dialogue: choosing a line moves the conversation, checks conditions written as expressions, and sets world flags.
dat({ id: 'WorldFlags', lifetime: 'saved', authority: 'server', keyedBy: 'game', key: ['flag'], fields: ['flag', 'value', 'setAt'], tags: ['save'],
  line: 'v1.2: facts the story remembers for the whole game (met the lieutenant, has the tie, knows the name).' });
addField(data('DialogueDefs').fields, 'choices (the lines the player may pick: [{ choiceId, next, if (an expression over WorldFlags and the rest), setsFlag, value, checkId, minutes }])');
addField(data('DialogueDefs').fields, 'minutes (how much the clock moves when this line is shown; narrative time)');
addField(data('DialogueDefs').fields, 'conditions (an expression: the line is only shown when it holds)');
owns('dialogue', ['WorldFlags']);
reads('dialogue', ['DialogueDefs']);
command({ ...cmd('ChooseLine'), payload: ['playerId', 'choice'],
  refuse: "not exists(Conversations[cmd.playerId]) or count(where(default(DialogueDefs[Conversations[cmd.playerId].nodeId].choices, []), 'choiceId', cmd.choice)) == 0",
  effect: [
    { data: 'Conversations', op: 'update', match: { playerId: 'cmd.playerId' },
      let: { ch: "first(where(default(DialogueDefs[old.nodeId].choices, []), 'choiceId', cmd.choice))" },
      set: { nodeId: "default(ch.next, '')", history: "append(default(old.history, []), cmd.choice)" },
      emits: [{ event: 'LineChosen', map: { playerId: 'cmd.playerId', nodeId: 'old.nodeId', choice: 'cmd.choice', flag: "default(ch.setsFlag, '')", checkId: "default(ch.checkId, '')", minutes: 'default(ch.minutes, 0)' } },
        { event: 'DialogueLine', map: { playerId: 'cmd.playerId', nodeId: 'row.nodeId' }, if: "row.nodeId != ''" },
        { event: 'DialogueEnded', map: { playerId: 'cmd.playerId', nodeId: 'old.nodeId' }, if: "row.nodeId == ''" }] }],
  line: 'v1.2: picks one of the current line\'s choices (refused if it is not offered): the conversation moves to its next line, and LineChosen carries the flag, check and minutes it names.' }, true);
// The flag write is its own command (SetWorldFlag) so the choice can decide the value; the dialogue system sends it on LineChosen.
command({ id: 'SetWorldFlag', payload: ['flag', 'value'], tags: ['dialogue'], effect: [{ data: 'WorldFlags', op: 'upsert', match: { flag: 'cmd.flag' },
  set: { value: "default(cmd.value, true)", setAt: NOW }, emits: [{ event: 'WorldFlagChanged', map: { flag: 'cmd.flag', value: 'row.value', previous: "default(old.value, '')" } }] }],
  line: 'v1.2: set a world flag that is saved with the game (true, a number or a word). The blackboard\'s SetFlag is for flags that last a round.' });
handles('dialogue', ['SetWorldFlag']);
ev('LineChosen', ['playerId', 'nodeId', 'choice', 'flag', 'checkId', 'minutes']);
ev('DialogueEnded', ['playerId', 'nodeId']);
ev('WorldFlagChanged', ['flag', 'value', 'previous']);
emits('dialogue', ['LineChosen', 'DialogueEnded', 'WorldFlagChanged']);
react('dialogue', { id: 'set-flag', on: 'LineChosen', if: { reads: [], test: "default(event.flag, '') != ''" }, send: 'SetWorldFlag',
  map: { flag: 'event.flag', value: "default(first(where(default(DialogueDefs[event.nodeId].choices, []), 'choiceId', event.choice)).value, true)" } });

// Narrative time: shown lines and chosen lines move the calendar by their minutes.
command({ id: 'AdvanceTime', payload: ['minutes', 'reason'], effect: [{ data: 'Calendar', op: 'upsert', match: {},
  let: { t: 'default(old.timeOfDay, 6) + default(cmd.minutes, 0) / 60', over: 'floor(t / 24)' },
  set: { timeOfDay: 't - over * 24', day: 'default(old.day, 1) + over' },
  emits: [{ event: 'TimeAdvanced', map: { minutes: 'cmd.minutes', timeOfDay: 'row.timeOfDay', day: 'row.day', reason: "default(cmd.reason, '')" } },
    { event: 'DayStarted', map: { day: 'row.day' }, if: 'over > 0' }] }],
  line: 'v1.2: narrative time: the clock moves only when something takes time (a line of dialogue, an action, a journey).' });
ev('TimeAdvanced', ['minutes', 'timeOfDay', 'day', 'reason']);
handles('calendar', ['AdvanceTime']);
emits('calendar', ['TimeAdvanced']);
react('dialogue', { id: 'line-time', on: 'LineChosen', if: { reads: [], test: 'default(event.minutes, 0) > 0' }, send: 'AdvanceTime', map: { minutes: 'event.minutes', reason: "'dialogue'" } });

/* ================================================================ skill checks */
upsert('modules', { id: 'checks', name: 'Skill checks', group: 'Rules', requires: ['attributes'], needs: [],
  line: 'v1.2: dice against a difficulty, with a skill added: retryable (white) or once only (red) checks, and passive checks that fire on their own.', links: [] });
dat({ id: 'CheckDefs', lifetime: 'content', authority: 'replicated', keyedBy: 'game', fields: ['checkId', 'skill (the attribute added to the roll)', 'difficulty', 'kind (white: retry once the skill rises | red: once only | passive: rolled for you)', 'dice (number of dice, default 2)', 'sides (default 6)', 'critOn (natural totals that always pass or fail: { pass: 12, fail: 2 })'] });
dat({ id: 'CheckState', lifetime: 'saved', authority: 'server', keyedBy: 'player', key: ['playerId', 'checkId'], fields: ['playerId', 'checkId', 'attempts', 'passed', 'skillAtLastTry', 'lastTotal'] });
command({ id: 'RollCheck', payload: ['playerId', 'checkId', 'entityId (whose skill; empty: the player\'s character)', 'bonus'], tags: ['choice'],
  refuse: "not exists(CheckDefs[cmd.checkId]) or default(CheckState[cmd.playerId][cmd.checkId].passed, false) or (default(CheckDefs[cmd.checkId].kind, 'white') == 'red' and default(CheckState[cmd.playerId][cmd.checkId].attempts, 0) > 0) or (default(CheckDefs[cmd.checkId].kind, 'white') == 'white' and default(CheckState[cmd.playerId][cmd.checkId].attempts, 0) > 0 and default(AttributeState[default(cmd.entityId, Players[cmd.playerId].entityId)][CheckDefs[cmd.checkId].skill].current, 0) <= default(CheckState[cmd.playerId][cmd.checkId].skillAtLastTry, 0))",
  effect: [{ data: 'CheckState', op: 'upsert', match: { playerId: 'cmd.playerId', checkId: 'cmd.checkId' },
    let: { def: 'CheckDefs[cmd.checkId]', who: 'default(cmd.entityId, Players[cmd.playerId].entityId)', skill: 'default(AttributeState[who][def.skill].current, 0)',
      natural: 'dice(default(def.dice, 2), default(def.sides, 6))', total: 'natural + skill + default(cmd.bonus, 0)',
      win: "if(natural >= default(def.critOn.pass, 1000), true, if(natural <= default(def.critOn.fail, -1), false, total >= def.difficulty))" },
    set: { attempts: 'default(old.attempts, 0) + 1', passed: 'win', skillAtLastTry: 'skill', lastTotal: 'total' },
    emits: [{ event: 'CheckRolled', map: { playerId: 'cmd.playerId', checkId: 'cmd.checkId', natural: 'natural', total: 'total', difficulty: 'def.difficulty', passed: 'win', kind: "default(def.kind, 'white')" } }] }],
  line: 'v1.2: rolls the dice (the scenario\'s random decides), adds the skill and any bonus, and compares with the difficulty. A red check is refused after one try; a white check is refused until the skill has risen since the last try.' });
ev('CheckRolled', ['playerId', 'checkId', 'natural', 'total', 'difficulty', 'passed', 'kind']);
upsert('systems', { id: 'checks', name: 'Skill checks', layer: 'systems', pattern: 'Dice resolver', instance: 'game', role: 'rules-authority', phase: 'rules', when: ['checks'],
  purpose: 'Rolls skill checks and remembers which were tried, passed or locked.', owns: ['CheckState'], reads: ['CheckDefs', 'AttributeState', 'Players'],
  handles: ['RollCheck'], emits: ['CheckRolled'], listens: [], uses: ['random'], implements: ['resettable', 'serializable'] });
react('checks', { id: 'line-check', on: 'LineChosen', if: { reads: [], test: "default(event.checkId, '') != ''" }, send: 'RollCheck', map: { playerId: 'event.playerId', checkId: 'event.checkId' } });

/* ================================================================ music timeline */
upsert('modules', { id: 'timeline', name: 'Music timeline', group: 'Time', requires: [], needs: ['audio-sync'],
  line: 'v1.2: a song clock in beats, authored charts of notes, and hits judged against timing windows.', links: [] });
dat({ id: 'ChartDefs', lifetime: 'content', authority: 'replicated', keyedBy: 'game', fields: ['chartId', 'songId', 'bpm', 'offset (seconds before beat 0)', 'difficulty', 'notes ([{ noteId, beat, lane, kind (note | bomb | wall | hold), dir, length }])', 'windows ([{ grade, within (seconds either side) }]; misses are outside the widest)', 'points (per grade: { perfect: 115, good: 100 })'] });
dat({ id: 'TimelineState', lifetime: 'round', authority: 'replicated', keyedBy: 'game', fields: ['chartId', 'bpm', 'offset', 'startedAt (game time at beat 0 minus offset)', 'paused', 'lastSwept'] });
dat({ id: 'NoteState', lifetime: 'round', authority: 'replicated', keyedBy: 'game', key: ['noteId'], fields: ['noteId', 'grade', 'delta', 'by'] });
command({ id: 'StartTimeline', payload: ['chartId', 'sweepSeconds (how often unplayed notes are swept as misses; default a quarter beat)'],
  effect: [{ data: 'TimelineState', op: 'upsert', match: {}, set: { chartId: 'cmd.chartId', bpm: 'default(ChartDefs[cmd.chartId].bpm, 120)', offset: 'default(ChartDefs[cmd.chartId].offset, 0)', startedAt: NOW, paused: 'false', lastSwept: '-1' },
    emits: [{ event: 'TimelineStarted', map: { chartId: 'cmd.chartId', bpm: 'row.bpm' } }] },
  { data: 'Timers', op: 'upsert', match: { name: "'timeline'", for: "''" }, let: { every: 'default(cmd.sweepSeconds, 15 / default(ChartDefs[cmd.chartId].bpm, 120))' },
    set: { endsAt: `${NOW} + every`, data: 'cmd.chartId', paused: 'false', clock: "'game'", every: 'every', scope: "''" } }],
  line: 'v1.2: starts the song clock; notes are due at beatTime(beat, bpm, offset) after it starts.' });
command({ id: 'JudgeHit', payload: ['playerId', 'noteId', 'time (seconds into the song; empty: now)', 'dir', 'lane', 'hand'], tags: ['input'],
  refuse: "not exists(TimelineState) or exists(NoteState[cmd.noteId]) or count(where(default(ChartDefs[TimelineState.chartId].notes, []), 'noteId', cmd.noteId)) == 0",
  effect: [{ data: 'NoteState', op: 'insert', let: { note: "first(where(ChartDefs[TimelineState.chartId].notes, 'noteId', cmd.noteId))",
    t: `if(default(cmd.time, '') != '', cmd.time, ${NOW} - TimelineState.startedAt)`, delta: 't - beatTime(note.beat, TimelineState.bpm, TimelineState.offset)',
    wrong: "(default(note.dir, '') != '' and default(note.dir, 'any') != 'any' and default(cmd.dir, '') != note.dir) or (default(note.lane, '') != '' and default(cmd.lane, '') != '' and cmd.lane != note.lane) or default(note.kind, 'note') == 'bomb'",
    grade: "if(wrong, 'bad', judge(delta, default(ChartDefs[TimelineState.chartId].windows, [])))" },
    set: { noteId: 'cmd.noteId', grade: 'grade', delta: 'delta', by: 'cmd.playerId' },
    emits: [{ event: 'NoteJudged', map: { playerId: 'cmd.playerId', noteId: 'cmd.noteId', grade: 'grade', delta: 'delta', points: "default(default(ChartDefs[TimelineState.chartId].points, [])[grade], 0)", kind: "default(note.kind, 'note')" } }] }],
  line: 'v1.2: judges a hit against the note\'s time: the grade of the timing window it falls in, or bad for the wrong direction, lane or a bomb.' });
command({ id: 'SweepNotes', payload: [], effect: [{ data: 'NoteState', op: 'insert',
  forEach: "where(default(ChartDefs[TimelineState.chartId].notes, []), 'kind', 'note')",
  if: "not exists(NoteState[item.noteId]) and default(ClockState.now, 0) - TimelineState.startedAt > beatTime(item.beat, TimelineState.bpm, TimelineState.offset) + max(0, default(ChartDefs[TimelineState.chartId].windows.within, 0))",
  set: { noteId: 'item.noteId', grade: "'miss'", delta: "''", by: "''" },
  emits: [{ event: 'NoteJudged', map: { playerId: "''", noteId: 'item.noteId', grade: "'miss'", delta: "''", points: '0', kind: "'note'" } }] }],
  line: 'v1.2: notes whose widest window has passed without a hit are judged miss (bombs and walls are not).' });
ev('TimelineStarted', ['chartId', 'bpm']);
ev('NoteJudged', ['playerId', 'noteId', 'grade', 'delta', 'points', 'kind']);
upsert('systems', { id: 'timeline', name: 'Music timeline', layer: 'systems', pattern: 'Song clock', instance: 'game', role: 'rules-authority', phase: 'simulation', when: ['timeline'],
  purpose: 'Keeps the song clock in beats, judges hits against the chart\'s timing windows and sweeps missed notes.', owns: ['TimelineState', 'NoteState'], reads: ['ChartDefs', 'ClockState'],
  handles: ['StartTimeline', 'JudgeHit', 'SweepNotes'], emits: ['TimelineStarted', 'NoteJudged'], listens: [], uses: ['clock'], implements: ['resettable'] });
react('timeline', { id: 'sweep', on: 'TimerExpired', if: { reads: [], test: "event.name == 'timeline'" }, send: 'SweepNotes' });

/* ================================================================ frame-timed moves */
upsert('modules', { id: 'frames', name: 'Frame-timed moves', group: 'Actions', requires: ['attributes'], needs: ['fixed-step'],
  line: 'v1.2: moves with startup, active and recovery frames; hits that land, are blocked, parried or counter; cancels; motion inputs read from an input history.', links: [] });
dat({ id: 'MoveDefs', lifetime: 'content', authority: 'replicated', keyedBy: 'game', fields: ['moveId', 'startup (frames)', 'active (frames)', 'recovery (frames)', 'input (the motion: [\'2\', \'3\', \'6\', \'LP\'])', 'inputFrames (window for the motion, default 15)', 'hitStun (frames)', 'blockStun (frames)', 'counterBonus (extra stun frames on a counter hit, default 2)', 'damageEffect (EffectDefs id on hit)', 'chipEffect (on block)', 'guard (high | mid | low | throw | unblockable)', 'cancelsInto (moves this one may cancel into once it has hit)', 'meterCost', 'meterGain', 'tags'] });
dat({ id: 'FighterState', lifetime: 'round', authority: 'replicated', keyedBy: 'entity', fields: ['entityId', 'moveId', 'phase (idle | startup | active | recovery | hitstun | blockstun)', 'phaseEndsAt (frame)', 'connected (the current move has hit or been blocked)', 'guarding (high | low | none)'] });
dat({ id: 'InputHistory', lifetime: 'round', authority: 'replicated', keyedBy: 'entity', fields: ['entityId', 'inputs ([frame, dir, button] for each, newest last, the last 30; matchMotion reads them)'] });
dat({ id: 'FrameState', lifetime: 'match', authority: 'replicated', keyedBy: 'game', fields: ['frame', 'rate (frames per second, default 60)'] });
command({ id: 'RecordInput', payload: ['entityId', 'frame', 'dir (numpad notation: 1-9)', 'button'], tags: ['input'],
  effect: [{ data: 'InputHistory', op: 'upsert', match: { entityId: 'cmd.entityId' }, set: { inputs: "drop(append(default(old.inputs, []), [cmd.frame, default(cmd.dir, ''), default(cmd.button, '')]), max(0, count(default(old.inputs, [])) + 1 - 30))" },
    emits: [{ event: 'InputRecorded', map: { entityId: 'cmd.entityId', frame: 'cmd.frame', dir: "default(cmd.dir, '')", button: "default(cmd.button, '')" } }] },
  { data: 'FighterState', op: 'upsert', match: { entityId: 'cmd.entityId' }, if: "default(cmd.dir, '') != ''", set: { guarding: "if(cmd.dir == '1', 'low', if(cmd.dir == '4', 'high', 'none'))", phase: "default(old.phase, 'idle')" } }],
  line: 'v1.2: keeps the last 30 inputs for motion reading (matchMotion), and holding back (4) or down-back (1) guards.' });
command({ id: 'StartMove', payload: ['entityId', 'moveId', 'frame'], tags: ['input'],
  refuse: "not exists(MoveDefs[cmd.moveId]) or (default(FighterState[cmd.entityId].phase, 'idle') != 'idle' and not (has(default(MoveDefs[FighterState[cmd.entityId].moveId].cancelsInto, []), cmd.moveId) and default(FighterState[cmd.entityId].connected, false) and FighterState[cmd.entityId].phase != 'hitstun' and FighterState[cmd.entityId].phase != 'blockstun')) or (default(MoveDefs[cmd.moveId].meterCost, 0) > 0 and default(AttributeState[cmd.entityId]['meter'].current, 0) < MoveDefs[cmd.moveId].meterCost)",
  effect: [{ data: 'FighterState', op: 'upsert', match: { entityId: 'cmd.entityId' }, set: { moveId: 'cmd.moveId', phase: "'startup'", phaseEndsAt: 'cmd.frame + default(MoveDefs[cmd.moveId].startup, 1)', connected: 'false' },
    emits: [{ event: 'MoveStarted', map: { entityId: 'cmd.entityId', moveId: 'cmd.moveId', frame: 'cmd.frame', cancelled: "default(old.moveId, '')", meterCost: 'default(MoveDefs[cmd.moveId].meterCost, 0)' } }] }],
  line: 'v1.2: refused while busy, unless the current move has connected and lists this one in cancelsInto; refused without the meter it costs.' });
command({ id: 'StepFrames', payload: ['frame'], effect: [
  { data: 'FrameState', op: 'upsert', match: {}, set: { frame: 'cmd.frame', rate: 'default(old.rate, 60)' } },
  { data: 'FighterState', op: 'update', forEach: "whereAtMost(default(FighterState, []), 'phaseEndsAt', cmd.frame)", match: { entityId: 'item.entityId' }, if: "default(old.phase, 'idle') != 'idle'",
    let: { m: 'MoveDefs[old.moveId]', next: "if(old.phase == 'startup', 'active', if(old.phase == 'active', 'recovery', 'idle'))", len: "if(next == 'active', default(m.active, 1), if(next == 'recovery', default(m.recovery, 1), 0))" },
    set: { phase: 'next', phaseEndsAt: "if(next == 'idle', '', old.phaseEndsAt + len)" },
    emits: [{ event: 'MovePhaseChanged', map: { entityId: 'item.entityId', moveId: 'old.moveId', from: 'old.phase', to: 'row.phase', frame: 'cmd.frame' } }] }],
  line: 'v1.2: moves every fighter whose phase has run out on to the next (startup, active, recovery, idle; stun back to idle).' });
command({ id: 'ResolveHit', payload: ['attacker', 'defender', 'frame'], refuse: "default(FighterState[cmd.attacker].phase, '') != 'active' or default(FighterState[cmd.attacker].connected, false)",
  effect: [
    { data: 'FighterState', op: 'upsert', match: { entityId: 'cmd.defender' },
      let: { m: 'MoveDefs[FighterState[cmd.attacker].moveId]', ph: "default(old.phase, 'idle')", g: "default(old.guarding, 'none')", guard: "default(m.guard, 'mid')",
        parried: "hasTag(cmd.defender, 'Parrying')",
        blocked: "not parried and ph == 'idle' and guard != 'throw' and guard != 'unblockable' and ((g == 'high' and guard != 'low') or (g == 'low' and guard != 'high'))",
        counter: "not parried and not blocked and (ph == 'startup' or ph == 'active' or ph == 'recovery')",
        result: "if(parried, 'parried', if(blocked, 'blocked', if(counter, 'counter', 'hit')))",
        stun: "if(parried, 0, if(blocked, default(m.blockStun, 0), default(m.hitStun, 0) + if(counter, default(m.counterBonus, 2), 0)))" },
      set: { phase: "if(stun > 0, if(blocked, 'blockstun', 'hitstun'), ph)", phaseEndsAt: 'if(stun > 0, cmd.frame + stun, old.phaseEndsAt)', moveId: "if(stun > 0, '', old.moveId)" },
      emits: [{ event: 'HitResolved', map: { attacker: 'cmd.attacker', defender: 'cmd.defender', moveId: 'FighterState[cmd.attacker].moveId', result: 'result', stun: 'stun', frame: 'cmd.frame',
        effect: "if(result == 'hit' or result == 'counter', default(m.damageEffect, ''), if(result == 'blocked', default(m.chipEffect, ''), ''))" } }] },
    { data: 'FighterState', op: 'update', match: { entityId: 'cmd.attacker' }, set: { connected: 'true' } }],
  line: 'v1.2: the engine reports that an active hitbox touched a hurtbox; the result is parried (defender tagged Parrying), blocked (guarding the right height while idle), counter (defender mid-move) or hit, with the stun from the move. A move connects once.' });
ev('InputRecorded', ['entityId', 'frame', 'dir', 'button']);
ev('MoveStarted', ['entityId', 'moveId', 'frame', 'cancelled', 'meterCost']);
ev('MovePhaseChanged', ['entityId', 'moveId', 'from', 'to', 'frame']);
ev('HitResolved', ['attacker', 'defender', 'moveId', 'result (hit | counter | blocked | parried)', 'stun', 'frame', 'effect']);
upsert('systems', { id: 'frames', name: 'Frame-timed moves', layer: 'systems', pattern: 'Frame state machine', instance: 'game', role: 'rules-authority', phase: 'abilities', when: ['frames'],
  purpose: 'Steps every fighter\'s move through startup, active and recovery frames, resolves hits, and keeps the input history.', owns: ['FighterState', 'InputHistory', 'FrameState'], reads: ['MoveDefs', 'AttributeState', 'Tags'],
  handles: ['RecordInput', 'StartMove', 'StepFrames', 'ResolveHit'], emits: ['InputRecorded', 'MoveStarted', 'MovePhaseChanged', 'HitResolved'], listens: [], uses: ['clock'], implements: ['resettable'] });
react('frames', { id: 'hit-effect', on: 'HitResolved', if: { reads: [], test: "default(event.effect, '') != ''" }, send: 'ApplyEffect', map: { effectId: 'event.effect', target: 'event.defender', source: 'event.attacker' } });
react('frames', { id: 'meter-cost', on: 'MoveStarted', if: { reads: [], test: 'default(event.meterCost, 0) > 0' }, send: 'ChangeAttribute', map: { entityId: 'event.entityId', attribute: "'meter'", by: '0 - event.meterCost', source: 'event.moveId' } });
upsert('strategies', { id: 'net-rollback', name: 'Rollback', implements: 'netmodel', when: ['online'], needs: ['rollback', 'fixed-step'], line: 'v1.2: every client simulates at once from inputs alone; a late input rolls the frames back and plays them again (fighting games).' });

/* ================================================================ needs and utility AI */
upsert('modules', { id: 'needs', name: 'Needs and autonomy', group: 'Characters', requires: ['ai'], needs: [],
  line: 'v1.2: needs that decay over time, objects that advertise what they satisfy, and characters that choose for themselves by scoring those adverts.', links: [] });
dat({ id: 'NeedDefs', lifetime: 'content', authority: 'replicated', keyedBy: 'game', fields: ['needId', 'decayPerHour', 'min', 'max', 'low (below this the need is urgent)', 'atZero (what reaching 0 does: none | fail | die)'] });
dat({ id: 'NeedState', lifetime: 'saved', authority: 'server', keyedBy: 'entity', key: ['entityId', 'needId'], fields: ['entityId', 'needId', 'current'] });
dat({ id: 'AdvertDefs', lifetime: 'content', authority: 'replicated', keyedBy: 'game', fields: ['advertId', 'defId (the object that offers it: fridge, bed, TV)', 'action', 'satisfies (per need, per use: { hunger: 40, fun: 5 })', 'minutes', 'requires (tags or skills the chooser needs)'] });
command({ id: 'DecayNeeds', payload: ['hours'], effect: [{ data: 'NeedState', op: 'update', forEach: 'default(NeedState, [])', match: { entityId: 'item.entityId', needId: 'item.needId' },
  let: { d: 'NeedDefs[item.needId]', now: 'max(default(d.min, 0), old.current - default(d.decayPerHour, 0) * default(cmd.hours, 1))' }, set: { current: 'now' },
  emits: [{ event: 'NeedChanged', map: { entityId: 'item.entityId', needId: 'item.needId', from: 'old.current', to: 'row.current', low: 'row.current < default(d.low, 0)' }, if: 'row.current != old.current' }] }],
  line: 'v1.2: every need falls by its decay rate times the hours that passed.' });
command({ id: 'SatisfyNeed', payload: ['entityId', 'needId', 'amount', 'source'], effect: [{ data: 'NeedState', op: 'upsert', match: { entityId: 'cmd.entityId', needId: 'cmd.needId' },
  let: { was: 'default(old.current, default(NeedDefs[cmd.needId].max, 100))' }, set: { current: 'clamp(was + cmd.amount, default(NeedDefs[cmd.needId].min, 0), default(NeedDefs[cmd.needId].max, 100))' },
  emits: [{ event: 'NeedChanged', map: { entityId: 'cmd.entityId', needId: 'cmd.needId', from: 'was', to: 'row.current', low: 'row.current < default(NeedDefs[cmd.needId].low, 0)' } }] }] });
command({ id: 'ChooseAction', payload: ['entityId', 'among (advert ids on offer here; empty: all)'], line: 'v1.2: utility AI: weighs each advert\'s satisfies by how empty each need is (1 - current / max) and announces the best (ActionChosen); a link or the queue does it.',
  effect: [{ op: 'none', let: {
    weights: "mapAdd(mapAdd(mapAdd(mapAdd(mapAdd(mapAdd([], 'hunger', 1 - default(NeedState[cmd.entityId]['hunger'].current, 100) / default(NeedDefs['hunger'].max, 100)), 'energy', 1 - default(NeedState[cmd.entityId]['energy'].current, 100) / default(NeedDefs['energy'].max, 100)), 'fun', 1 - default(NeedState[cmd.entityId]['fun'].current, 100) / default(NeedDefs['fun'].max, 100)), 'social', 1 - default(NeedState[cmd.entityId]['social'].current, 100) / default(NeedDefs['social'].max, 100)), 'hygiene', 1 - default(NeedState[cmd.entityId]['hygiene'].current, 100) / default(NeedDefs['hygiene'].max, 100)), 'bladder', 1 - default(NeedState[cmd.entityId]['bladder'].current, 100) / default(NeedDefs['bladder'].max, 100))",
    pool: "if(count(default(cmd.among, [])) > 0, whereIn(AdvertDefs, 'advertId', cmd.among), AdvertDefs)", best: "bestFor(pool, 'satisfies', weights)" },
    emits: [{ event: 'ActionChosen', map: { entityId: 'cmd.entityId', advertId: "default(best.advertId, '')", action: "default(best.action, '')", score: "dot(default(best.satisfies, []), weights)" }, if: 'exists(best)' }] }] });
// A game with other needs names them in GameRules.tuning.needs; the six above are the defaults.
ev('NeedChanged', ['entityId', 'needId', 'from', 'to', 'low']);
ev('ActionChosen', ['entityId', 'advertId', 'action', 'score']);
upsert('systems', { id: 'needs', name: 'Needs and autonomy', layer: 'systems', pattern: 'Utility AI', instance: 'game', role: 'rules-authority', phase: 'simulation', when: ['needs'],
  purpose: 'Decays needs over time and picks what a character does next by scoring object adverts against its needs.', owns: ['NeedState'], reads: ['NeedDefs', 'AdvertDefs'],
  handles: ['DecayNeeds', 'SatisfyNeed', 'ChooseAction'], emits: ['NeedChanged', 'ActionChosen'], listens: [], uses: ['clock'], implements: ['resettable', 'serializable'] });
react('needs', { id: 'decay', on: 'TimerExpired', if: { reads: [], test: "event.name == 'needs'" }, send: 'DecayNeeds', map: { hours: "if(default(event.data, '') != '', event.data, 1)" } });
react('needs', { id: 'satisfy', on: 'QueueItemDone', if: { reads: ['AdvertDefs'], test: "event.queue == 'actions' and exists(AdvertDefs[event.defId])" },
  forEach: 'keys(default(AdvertDefs[event.defId].satisfies, []))', send: 'SatisfyNeed', map: { entityId: 'event.holder', needId: 'item', amount: 'AdvertDefs[event.defId].satisfies[item]', source: 'event.defId' } });
react('needs', { id: 'time-advances', on: 'TimeAdvanced', if: { reads: [], test: 'default(event.minutes, 0) > 0' }, send: 'DecayNeeds', map: { hours: 'event.minutes / 60' } });

/* ================================================================ queues */
upsert('modules', { id: 'queues', name: 'Queues', group: 'Actions', requires: [], needs: [],
  line: 'v1.2: ordered queues of things to do or make (a city\'s production, a Sim\'s actions, a factory\'s orders): add, cancel, push to the front, and advance.', links: [] });
// Queue entries are definition ids; the head's progress is kept separately, so lists stay simple.
dat({ id: 'QueueProgress', lifetime: 'round', authority: 'replicated', keyedBy: 'entity', key: ['holder', 'queue'], fields: ['holder', 'queue', 'progress', 'cost'] });
dat({ id: 'Queues', lifetime: 'round', authority: 'replicated', keyedBy: 'entity', key: ['holder', 'queue'], fields: ['holder', 'queue', 'items (definition ids, the head first)', 'limit'] });
command({ id: 'Enqueue', payload: ['holder', 'queue', 'defId', 'cost (how much progress it takes)', 'front (true: do it next, before the rest)'], tags: ['choice'],
  refuse: "default(Queues[cmd.holder][cmd.queue].limit, 0) > 0 and count(default(Queues[cmd.holder][cmd.queue].items, [])) >= Queues[cmd.holder][cmd.queue].limit",
  effect: [{ data: 'Queues', op: 'upsert', match: { holder: 'cmd.holder', queue: 'cmd.queue' },
    set: { items: "if(default(cmd.front, false), concat([cmd.defId], default(old.items, [])), append(default(old.items, []), cmd.defId))", limit: 'default(old.limit, 0)' },
    emits: [{ event: 'QueueChanged', map: { holder: 'cmd.holder', queue: 'cmd.queue', items: 'row.items' } }] },
    { data: 'QueueProgress', op: 'upsert', match: { holder: 'cmd.holder', queue: 'cmd.queue' }, if: 'count(default(Queues[cmd.holder][cmd.queue].items, [])) == 0 or default(cmd.front, false)', set: { progress: '0', cost: 'default(cmd.cost, 1)' } }],
  line: 'v1.2: adds a definition to the holder\'s queue (front: next). The head\'s progress and cost are kept in QueueProgress.' });
command({ id: 'CancelQueued', payload: ['holder', 'queue', 'index (position in the queue, 0 is the head)'], tags: ['choice'],
  refuse: 'default(cmd.index, 0) >= count(default(Queues[cmd.holder][cmd.queue].items, []))',
  effect: [{ data: 'Queues', op: 'update', match: { holder: 'cmd.holder', queue: 'cmd.queue' },
    set: { items: 'concat(take(old.items, default(cmd.index, 0)), drop(old.items, default(cmd.index, 0) + 1))' },
    emits: [{ event: 'QueueChanged', map: { holder: 'cmd.holder', queue: 'cmd.queue', items: 'row.items' } }] },
  { data: 'QueueProgress', op: 'remove', match: { holder: 'cmd.holder', queue: 'cmd.queue' }, if: 'default(cmd.index, 0) == 0' }] });
command({ id: 'AdvanceQueue', payload: ['holder', 'queue', 'amount (progress added to the head: production, minutes)', 'cost (what the head takes; empty: QueueProgress.cost or 1)'],
  effect: [
    { data: 'QueueProgress', op: 'upsert', match: { holder: 'cmd.holder', queue: 'cmd.queue' }, if: 'count(default(Queues[cmd.holder][cmd.queue].items, [])) > 0',
      let: { cost: "if(default(cmd.cost, '') != '', cmd.cost, default(old.cost, 1))", p: 'default(old.progress, 0) + default(cmd.amount, 1)' },
      set: { progress: 'if(p >= cost, 0, p)', cost: 'cost' },
      emits: [{ event: 'QueueItemDone', map: { holder: 'cmd.holder', queue: 'cmd.queue', defId: 'first(Queues[cmd.holder][cmd.queue].items)' }, if: 'p >= cost' }] }],
  line: 'v1.2: adds progress to the head of a queue; when it reaches the cost, QueueItemDone is announced and the queue system takes the head off.' });
command({ id: 'PopQueue', payload: ['holder', 'queue'], effect: [{ data: 'Queues', op: 'update', match: { holder: 'cmd.holder', queue: 'cmd.queue' },
  set: { items: 'drop(old.items, 1)' }, emits: [{ event: 'QueueChanged', map: { holder: 'cmd.holder', queue: 'cmd.queue', items: 'row.items' } }] }] });
ev('QueueChanged', ['holder', 'queue', 'items']);
ev('QueueItemDone', ['holder', 'queue', 'defId']);
upsert('systems', { id: 'queues', name: 'Queues', layer: 'systems', pattern: 'Work queue', instance: 'game', role: 'rules-authority', phase: 'simulation', when: ['queues'],
  purpose: 'Keeps ordered queues of things to make or do, and moves the head along as progress comes in.', owns: ['Queues', 'QueueProgress'], reads: [],
  handles: ['Enqueue', 'CancelQueued', 'AdvanceQueue', 'PopQueue'], emits: ['QueueChanged', 'QueueItemDone'], listens: [], uses: [], implements: ['resettable', 'serializable'] });
react('queues', { id: 'pop', on: 'QueueItemDone', late: true, send: 'PopQueue', map: { holder: 'event.holder', queue: 'event.queue' } });
react('needs', { id: 'chosen', on: 'ActionChosen', if: { reads: [], test: "default(event.advertId, '') != ''" }, send: 'Enqueue', map: { holder: 'event.entityId', queue: "'actions'", defId: 'event.advertId', cost: "default(AdvertDefs[event.advertId].minutes, 30)" } });

/* ================================================================ formations and control */
upsert('modules', { id: 'formations', name: 'Formations and team AI', group: 'Characters', requires: ['ai', 'teams'], needs: [],
  line: 'v1.2: a team shape (formation slots relative to the ball or an anchor) and tactics; each AI member is given its slot as its goal.', links: [] });
dat({ id: 'FormationDefs', lifetime: 'content', authority: 'replicated', keyedBy: 'game', fields: ['formationId', 'slots ([{ role, x, y }]: offsets from the anchor, x forward)'] });
dat({ id: 'TeamTactics', lifetime: 'match', authority: 'replicated', keyedBy: 'player', key: ['teamId'], fields: ['teamId', 'formationId', 'members (entity ids in slot order)', 'mentality (defend | balanced | attack)', 'line (how far up the pitch: 0-1)'] });
command({ id: 'SetTactics', payload: ['teamId', 'formationId', 'members', 'mentality', 'line'], tags: ['choice'], effect: [{ data: 'TeamTactics', op: 'upsert', match: { teamId: 'cmd.teamId' },
  set: { formationId: "default(cmd.formationId, old.formationId)", members: 'default(cmd.members, default(old.members, []))', mentality: "default(cmd.mentality, default(old.mentality, 'balanced'))", line: 'default(cmd.line, default(old.line, 0.5))' },
  emits: [{ event: 'TacticsChanged', map: { teamId: 'cmd.teamId', formationId: 'row.formationId', mentality: 'row.mentality' } }] }] });
command({ id: 'AssignPositions', payload: ['teamId', 'anchor (x,y: the ball or the team\'s centre)', 'facing (1 or -1: which way is forward)'],
  effect: [{ op: 'none', forEach: 'default(TeamTactics[cmd.teamId].members, [])', let: { slot: "default(FormationDefs[TeamTactics[cmd.teamId].formationId].slots, [])[indexOf(TeamTactics[cmd.teamId].members, item)]" },
    emits: [{ event: 'PositionAssigned', map: { teamId: 'cmd.teamId', entityId: 'item', role: "default(slot.role, '')", x: 'default(slot.x, 0) * default(cmd.facing, 1)', y: 'default(slot.y, 0)', anchor: 'cmd.anchor' }, if: 'exists(slot)' }] }],
  line: 'v1.2: gives every member its formation slot around the anchor (PositionAssigned); the ai system turns each into a goal.' });
ev('TacticsChanged', ['teamId', 'formationId', 'mentality']);
ev('PositionAssigned', ['teamId', 'entityId', 'role', 'x', 'y', 'anchor']);
upsert('systems', { id: 'formations', name: 'Formations', layer: 'systems', pattern: 'Team AI', instance: 'game', role: 'rules-authority', phase: 'simulation', when: ['formations'],
  purpose: 'Holds each team\'s formation and tactics and hands each AI member its slot.', owns: ['TeamTactics'], reads: ['FormationDefs', 'Teams'],
  handles: ['SetTactics', 'AssignPositions'], emits: ['TacticsChanged', 'PositionAssigned'], listens: [], uses: [], implements: ['resettable'] });
// SetAiGoal now does something.
command({ ...cmd('SetAiGoal'), payload: ['entityId', 'group (or a whole group, which the AI system hands out)', 'goal', 'target', 'intent'], effect: [{ op: 'none', if: "default(cmd.entityId, '') == '' and default(cmd.group, '') != ''",
  emits: [{ event: 'AiGoalChanged', map: { entityId: "''", group: 'cmd.group', goal: 'cmd.goal', target: "default(cmd.target, '')", previous: "''" } }] }, { data: 'AiState', op: 'upsert', match: { entityId: 'cmd.entityId' }, if: "default(cmd.entityId, '') != ''",
  set: { goal: 'cmd.goal', target: "default(cmd.target, '')", intent: "default(cmd.intent, default(old.intent, ''))" },
  emits: [{ event: 'AiGoalChanged', map: { entityId: 'cmd.entityId', group: "''", goal: 'cmd.goal', target: "default(cmd.target, '')", previous: "default(old.goal, '')" } }] }],
  line: 'v1.2: sets the AI\'s goal and target; behaviour trees, state trees or steering read them.' }, true);
ev('AiGoalChanged', ['entityId', 'group', 'goal', 'target', 'previous']);
emits('ai', ['AiGoalChanged']);
react('ai', { id: 'slot-goal', on: 'PositionAssigned', send: 'SetAiGoal', map: { entityId: 'event.entityId', goal: "'hold-position'", target: "event.x + ',' + event.y", intent: 'event.role' } });
// Switching control between bodies belongs to the players system, which owns Players.
command({ id: 'SwitchControl', payload: ['playerId', 'entityId (empty: the teammate nearest the ball, by the link\'s choice)'], tags: ['input'],
  refuse: "count(where(Players, 'entityId', cmd.entityId)) > 0 and first(where(Players, 'entityId', cmd.entityId)).playerId != cmd.playerId",
  effect: [{ data: 'Players', op: 'update', match: { playerId: 'cmd.playerId' }, set: { entityId: 'cmd.entityId' },
    emits: [{ event: 'ControlSwitched', map: { playerId: 'cmd.playerId', from: "default(old.entityId, '')", to: 'cmd.entityId' } }] }],
  line: 'v1.2: the player now controls another body (football, squads). Refused when another player controls it.' });
ev('ControlSwitched', ['playerId', 'from', 'to']);
handles('players', ['SwitchControl']);
emits('players', ['ControlSwitched']);

/* ================================================================ instance copies, resets, trading, groups */
upsert('modules', { id: 'instances', name: 'Instance copies', group: 'World', requires: ['levels'], needs: [],
  line: 'v1.2: a private copy of a level or dungeon for a group, with its own encounters, difficulty and lockouts.', links: [] });
dat({ id: 'Instances', lifetime: 'match', authority: 'server', keyedBy: 'location', key: ['instanceId'], fields: ['instanceId', 'levelId', 'group', 'difficulty', 'players', 'createdAt'] });
dat({ id: 'Lockouts', lifetime: 'weekly', authority: 'server', keyedBy: 'player', key: ['playerId', 'levelId'], fields: ['playerId', 'levelId', 'difficulty', 'cleared'] });
command({ id: 'CreateInstance', payload: ['levelId', 'group', 'difficulty'], effect: [{ data: 'Instances', op: 'insert', set: { instanceId: "nextId('inst')", levelId: 'cmd.levelId', group: "default(cmd.group, '')", difficulty: "default(cmd.difficulty, 'normal')", players: '[]', createdAt: NOW },
  emits: [{ event: 'InstanceCreated', map: { instanceId: 'row.instanceId', levelId: 'cmd.levelId', group: 'row.group', difficulty: 'row.difficulty' } }] }] });
command({ id: 'EnterInstance', payload: ['playerId', 'instanceId'], refuse: "not exists(Instances[cmd.instanceId]) or default(Lockouts[cmd.playerId][Instances[cmd.instanceId].levelId].cleared, false)",
  effect: [{ data: 'Instances', op: 'update', match: { instanceId: 'cmd.instanceId' }, set: { players: 'addTo(old.players, cmd.playerId)' },
    emits: [{ event: 'InstanceEntered', map: { playerId: 'cmd.playerId', instanceId: 'cmd.instanceId', levelId: 'old.levelId' } }] }],
  line: 'v1.2: refused for a player locked out of that level this week.' });
command({ id: 'LockOut', payload: ['playerId', 'levelId', 'difficulty'], effect: [{ data: 'Lockouts', op: 'upsert', match: { playerId: 'cmd.playerId', levelId: 'cmd.levelId' }, set: { difficulty: "default(cmd.difficulty, 'normal')", cleared: 'true' } }] });
command({ id: 'CloseInstance', payload: ['instanceId'], effect: [{ data: 'Instances', op: 'remove', match: { instanceId: 'cmd.instanceId' }, emits: [{ event: 'InstanceClosed', map: { instanceId: 'cmd.instanceId' }, if: 'exists(old.instanceId)' }] }] });
ev('InstanceCreated', ['instanceId', 'levelId', 'group', 'difficulty']);
ev('InstanceEntered', ['playerId', 'instanceId', 'levelId']);
ev('InstanceClosed', ['instanceId']);
upsert('systems', { id: 'instances', name: 'Instances', layer: 'systems', pattern: 'Copy registry', instance: 'game', role: 'service', phase: 'rules', when: ['instances'],
  purpose: 'Creates private copies of levels for groups, lets players in, and keeps weekly lockouts.', owns: ['Instances', 'Lockouts'], reads: ['LevelDefs'],
  handles: ['CreateInstance', 'EnterInstance', 'LockOut', 'CloseInstance'], emits: ['InstanceCreated', 'InstanceEntered', 'InstanceClosed'], listens: [], uses: [], implements: ['resettable', 'serializable'] });
react('instances', { id: 'lockout', on: 'EncounterCleared', if: { reads: ['Instances'], test: "default(event.instanceId, '') != '' and exists(Instances[event.instanceId])" },
  forEach: 'Instances[event.instanceId].players', send: 'LockOut', map: { playerId: 'item', levelId: 'Instances[event.instanceId].levelId', difficulty: 'Instances[event.instanceId].difficulty' } });

upsert('modules', { id: 'resets', name: 'Real-world resets', group: 'Time', requires: [], needs: ['persistent-backend'],
  line: 'v1.2: daily and weekly resets on the real-world clock (quests, lockouts, shops), and time that passed while a player was away.', links: [] });
dat({ id: 'ResetDefs', lifetime: 'content', authority: 'server', keyedBy: 'game', fields: ['resetId', 'scope (daily | weekly)', 'everySeconds (86400 for a day)'] });
dat({ id: 'Presence', lifetime: 'saved', authority: 'server', keyedBy: 'player', fields: ['playerId', 'lastSeen (real time)', 'online'] });
command({ id: 'StartResets', payload: [], effect: [{ data: 'Timers', op: 'upsert', forEach: 'default(ResetDefs, [])', match: { name: "'reset:' + item.resetId", for: "''" },
  set: { endsAt: 'default(ClockState.realNow, 0) + item.everySeconds', data: 'item.scope', paused: 'false', clock: "'real'", every: 'item.everySeconds', scope: "'saved'" } }],
  line: 'v1.2: starts each reset\'s real-time timer; when it ends the resets system ends that scope (daily or weekly data is cleared).' });
command({ id: 'PlayerSeen', payload: ['playerId', 'online'], effect: [{ data: 'Presence', op: 'upsert', match: { playerId: 'cmd.playerId' }, set: { lastSeen: 'default(ClockState.realNow, 0)', online: 'cmd.online' },
  emits: [{ event: 'OfflineTimePassed', map: { playerId: 'cmd.playerId', seconds: 'default(ClockState.realNow, 0) - default(old.lastSeen, default(ClockState.realNow, 0))' }, if: 'cmd.online and not default(old.online, false) and exists(old.lastSeen)' }] }],
  line: 'v1.2: a player coming back online announces how long they were away (rested bonus, crops grown, energy refilled).' });
ev('OfflineTimePassed', ['playerId', 'seconds']);
upsert('systems', { id: 'resets', name: 'Resets', layer: 'systems', pattern: 'Scheduler', instance: 'game', role: 'service', phase: 'persistence', when: ['resets'],
  purpose: 'Runs daily and weekly resets on the real clock and works out time spent offline.', owns: ['Presence'], reads: ['ResetDefs'],
  handles: ['StartResets', 'PlayerSeen'], emits: ['OfflineTimePassed'], listens: [], uses: ['clock'], implements: ['serializable'] });
react('resets', { id: 'reset', on: 'TimerExpired', if: { reads: [], test: "startsWith(event.name, 'reset:')" }, sends: [{ send: 'EndScope', map: { scope: 'event.data', reason: "'reset'" } }, { send: 'StartScope', map: { scope: 'event.data', id: "event.name + '@' + default(ClockState.realNow, 0)" } }] });

upsert('modules', { id: 'market', name: 'Player trading', group: 'Things', requires: ['economy', 'inventory'], needs: ['persistent-backend'],
  line: 'v1.2: an auction house and mail between players: listings held in escrow, bought with currency, delivered by mail.', links: [
    { id: 'market.escrow', on: 'ListingPosted', send: 'TransferItems', line: 'The listed items move from the seller to escrow.' },
    { id: 'market.pay', on: 'ListingSold', send: 'SpendCurrency', line: 'The buyer pays.' }] });
dat({ id: 'Listings', lifetime: 'saved', authority: 'server', keyedBy: 'game', key: ['listingId'], fields: ['listingId', 'seller', 'itemId', 'count', 'price', 'currency', 'expiresAt'] });
dat({ id: 'Mail', lifetime: 'saved', authority: 'server', keyedBy: 'player', key: ['mailId'], fields: ['mailId', 'to', 'from', 'subject', 'itemId', 'count', 'currency', 'amount', 'taken'] });
command({ id: 'PostListing', payload: ['seller', 'itemId', 'count', 'price', 'currency', 'hours'], tags: ['choice'],
  refuse: "sum(where(default(Inventories[cmd.seller].slots, []), 'itemId', cmd.itemId).count) < default(cmd.count, 1)",
  effect: [{ data: 'Listings', op: 'insert', set: { listingId: "nextId('lot')", seller: 'cmd.seller', itemId: 'cmd.itemId', count: 'default(cmd.count, 1)', price: 'cmd.price', currency: "default(cmd.currency, 'gold')", expiresAt: 'default(ClockState.realNow, 0) + default(cmd.hours, 24) * 3600' },
    emits: [{ event: 'ListingPosted', map: { listingId: 'row.listingId', seller: 'cmd.seller', itemId: 'cmd.itemId', count: 'row.count', price: 'cmd.price', moves: "[]" } }] }] });
command({ id: 'BuyListing', payload: ['buyer', 'listingId'], tags: ['choice'], refuse: "not exists(Listings[cmd.listingId]) or default(Wallets[cmd.buyer][Listings[cmd.listingId].currency].amount, 0) < Listings[cmd.listingId].price or Listings[cmd.listingId].seller == cmd.buyer",
  effect: [{ data: 'Listings', op: 'remove', match: { listingId: 'cmd.listingId' }, emits: [{ event: 'ListingSold', map: { listingId: 'cmd.listingId', buyer: 'cmd.buyer', seller: 'old.seller', itemId: 'old.itemId', count: 'old.count', price: 'old.price', currency: 'old.currency' } }] }],
  line: 'v1.2: refused without the price; the market then charges the buyer and mails the items to the buyer and the money to the seller.' });
command({ id: 'SendMail', payload: ['to', 'from', 'subject', 'itemId', 'count', 'currency', 'amount'], effect: [{ data: 'Mail', op: 'insert', set: { mailId: "nextId('mail')", to: 'cmd.to', from: "default(cmd.from, '')", subject: "default(cmd.subject, '')", itemId: "default(cmd.itemId, '')", count: 'default(cmd.count, 0)', currency: "default(cmd.currency, '')", amount: 'default(cmd.amount, 0)', taken: 'false' },
  emits: [{ event: 'MailArrived', map: { mailId: 'row.mailId', to: 'cmd.to' } }] }] });
command({ id: 'TakeMail', payload: ['playerId', 'mailId'], refuse: "not exists(Mail[cmd.mailId]) or Mail[cmd.mailId].to != cmd.playerId or Mail[cmd.mailId].taken",
  effect: [{ data: 'Mail', op: 'update', match: { mailId: 'cmd.mailId' }, set: { taken: 'true' }, emits: [{ event: 'MailTaken', map: { playerId: 'cmd.playerId', mailId: 'cmd.mailId', itemId: 'old.itemId', count: 'old.count', currency: 'old.currency', amount: 'old.amount' } }] }] });
ev('ListingPosted', ['listingId', 'seller', 'itemId', 'count', 'price', 'moves']);
ev('ListingSold', ['listingId', 'buyer', 'seller', 'itemId', 'count', 'price', 'currency']);
ev('MailArrived', ['mailId', 'to']);
ev('MailTaken', ['playerId', 'mailId', 'itemId', 'count', 'currency', 'amount']);
upsert('systems', { id: 'market', name: 'Market and mail', layer: 'systems', pattern: 'Escrow', instance: 'game', role: 'service', phase: 'rules', when: ['market'],
  purpose: 'Holds listings and mail between players; every exchange is a listing, a payment and a letter, so nothing is lost if one step is refused.', owns: ['Listings', 'Mail'], reads: ['Inventories', 'Wallets'],
  handles: ['PostListing', 'BuyListing', 'SendMail', 'TakeMail'], emits: ['ListingPosted', 'ListingSold', 'MailArrived', 'MailTaken'], listens: [], uses: [], implements: ['serializable'] });
react('market', { id: 'escrow', on: 'ListingPosted', send: 'RemoveItem', map: { containerId: 'event.seller', itemId: 'event.itemId', count: 'event.count' } });
react('market', { id: 'deliver', on: 'ListingSold', sends: [
  { send: 'SpendCurrency', map: { playerId: 'event.buyer', currency: 'event.currency', amount: 'event.price' } },
  { send: 'SendMail', map: { to: 'event.buyer', from: "'market'", itemId: 'event.itemId', count: 'event.count' } },
  { send: 'SendMail', map: { to: 'event.seller', from: "'market'", currency: 'event.currency', amount: 'event.price' } }] });
react('market', { id: 'take-item', on: 'MailTaken', if: { reads: [], test: "default(event.itemId, '') != ''" }, send: 'AddItem', map: { containerId: 'event.playerId', itemId: 'event.itemId', count: 'event.count' } });
react('market', { id: 'take-money', on: 'MailTaken', if: { reads: [], test: 'default(event.amount, 0) > 0' }, send: 'GrantCurrency', map: { playerId: 'event.playerId', currency: 'event.currency', amount: 'event.amount' } });
find('modules', 'market').links = [];

upsert('modules', { id: 'groups', name: 'Parties and guilds', group: 'Social', requires: [], needs: [],
  line: 'v1.2: groups players form themselves (a party for a dungeon, a guild that lasts), with a leader, ranks and a size limit.', links: [] });
dat({ id: 'Groups', lifetime: 'match', lifetimeBy: {}, authority: 'replicated', keyedBy: 'game', key: ['groupId'], fields: ['groupId', 'kind (party | guild | squad)', 'leader', 'members', 'ranks ({ playerId: rank })', 'limit'] });
command({ id: 'CreateGroup', payload: ['kind', 'leader', 'limit', 'name'], effect: [{ data: 'Groups', op: 'insert', set: { groupId: "nextId(default(cmd.kind, 'party'))", kind: "default(cmd.kind, 'party')", leader: 'cmd.leader', members: '[cmd.leader]', ranks: '[]', limit: 'default(cmd.limit, 5)' },
  emits: [{ event: 'GroupChanged', map: { groupId: 'row.groupId', kind: 'row.kind', playerId: 'cmd.leader', change: "'created'" } }] }] });
command({ id: 'JoinGroup', payload: ['groupId', 'playerId'], refuse: "not exists(Groups[cmd.groupId]) or has(Groups[cmd.groupId].members, cmd.playerId) or count(Groups[cmd.groupId].members) >= Groups[cmd.groupId].limit",
  effect: [{ data: 'Groups', op: 'update', match: { groupId: 'cmd.groupId' }, set: { members: 'append(old.members, cmd.playerId)' }, emits: [{ event: 'GroupChanged', map: { groupId: 'cmd.groupId', kind: 'old.kind', playerId: 'cmd.playerId', change: "'joined'" } }] }] });
command({ id: 'LeaveGroup', payload: ['groupId', 'playerId'], refuse: 'not exists(Groups[cmd.groupId]) or not has(Groups[cmd.groupId].members, cmd.playerId)',
  effect: [{ data: 'Groups', op: 'update', match: { groupId: 'cmd.groupId' }, set: { members: 'removeFrom(old.members, cmd.playerId)', leader: 'if(old.leader == cmd.playerId, default(first(removeFrom(old.members, cmd.playerId)), \'\'), old.leader)' },
    emits: [{ event: 'GroupChanged', map: { groupId: 'cmd.groupId', kind: 'old.kind', playerId: 'cmd.playerId', change: "'left'" } }] }] });
command({ id: 'SetGroupRank', payload: ['groupId', 'playerId', 'rank', 'by'], refuse: 'not exists(Groups[cmd.groupId]) or Groups[cmd.groupId].leader != cmd.by',
  effect: [{ data: 'Groups', op: 'update', match: { groupId: 'cmd.groupId' }, set: { 'ranks[cmd.playerId]': 'cmd.rank' }, emits: [{ event: 'GroupChanged', map: { groupId: 'cmd.groupId', kind: 'old.kind', playerId: 'cmd.playerId', change: "'rank'" } }] }] });
ev('GroupChanged', ['groupId', 'kind', 'playerId', 'change']);
upsert('systems', { id: 'groups', name: 'Groups', layer: 'systems', pattern: 'Registry', instance: 'game', role: 'service', phase: 'rules', when: ['groups'],
  purpose: 'Parties, guilds and squads that players form, join and leave.', owns: ['Groups'], reads: [], handles: ['CreateGroup', 'JoinGroup', 'LeaveGroup', 'SetGroupRank'], emits: ['GroupChanged'], listens: [], uses: [], implements: ['resettable', 'serializable'] });

/* ================================================================ voxel world */
upsert('modules', { id: 'voxels', name: 'Voxel world', group: 'World', requires: ['procgen'], needs: ['voxel-world'],
  line: 'v1.2: a world of blocks in 3D cells, kept per chunk: break and place any block, blocks that react to their neighbours (falling, flowing, power), chunks loaded around players.', links: [] });
dat({ id: 'BlockDefs', lifetime: 'content', authority: 'replicated', keyedBy: 'game', fields: ['blockId', 'hardness (seconds to break by hand; -1: unbreakable)', 'tool (the tool kind that breaks it fast)', 'drops ([{ itemId, count }])', 'falls (true: drops when nothing is below)', 'flows (true: spreads into air beside and below)', 'power (signal strength it gives: redstone torch 15)', 'conducts', 'light', 'triggers (links run on BlockUpdated for this block)'] });
dat({ id: 'Voxels', lifetime: 'saved', authority: 'server', keyedBy: 'chunk', key: ['cell'], holder: 'chunk', fields: ['cell (x,y,z)', 'chunk', 'blockId', 'state'] });
addField(data('Chunks').fields, 'loaded');
addField(data('Chunks').fields, 'watchers (players near enough to keep it loaded)');
dat({ id: 'BlockUpdates', lifetime: 'round', authority: 'server', keyedBy: 'game', fields: ['cell', 'at (tick)'] });
command({ id: 'PlaceBlock', payload: ['cell', 'blockId', 'by', 'state'], tags: ['input'],
  refuse: "exists(Voxels[cmd.cell]) and default(Voxels[cmd.cell].blockId, 'air') != 'air' and not default(BlockDefs[Voxels[cmd.cell].blockId].flows, false)",
  effect: [{ data: 'Voxels', op: 'upsert', match: { cell: 'cmd.cell' }, set: { chunk: 'chunkOf(cmd.cell, 16)', blockId: 'cmd.blockId', state: "default(cmd.state, '')" },
    emits: [{ event: 'BlockChanged', map: { cell: 'cmd.cell', from: "default(old.blockId, 'air')", to: 'cmd.blockId', by: "default(cmd.by, '')" } }] }],
  line: 'v1.2: places a block in an empty (or liquid) cell.' });
command({ id: 'BreakBlock', payload: ['cell', 'by', 'tool'], tags: ['input'],
  refuse: "default(Voxels[cmd.cell].blockId, 'air') == 'air' or default(BlockDefs[Voxels[cmd.cell].blockId].hardness, 0) < 0",
  effect: [{ data: 'Voxels', op: 'update', match: { cell: 'cmd.cell' }, set: { blockId: "'air'", state: "''" },
    emits: [{ event: 'BlockChanged', map: { cell: 'cmd.cell', from: 'old.blockId', to: "'air'", by: "default(cmd.by, '')" } },
      { event: 'BlockBroken', map: { cell: 'cmd.cell', blockId: 'old.blockId', by: "default(cmd.by, '')", tool: "default(cmd.tool, '')" } }] }],
  line: 'v1.2: breaks a block (refused for air and unbreakable blocks); BlockBroken lets links drop its items.' });
command({ id: 'RunBlockUpdates', payload: ['tick'], effect: [
  { op: 'none', forEach: 'default(BlockUpdates.cell, [])', emits: [{ event: 'BlockUpdated', map: { cell: 'item', blockId: "default(Voxels[item].blockId, 'air')", below: "default(Voxels[shift([item], 0, -1)[0]].blockId, 'air')" } }] },
  { data: 'BlockUpdates', op: 'remove', match: {}, any: [] }],
  line: 'v1.2: announces BlockUpdated for every cell waiting for an update (the voxels system falls sand and the blocks\' own triggers do the rest), then clears the list.' });
command({ id: 'ScheduleBlockUpdates', payload: ['cells', 'at'], effect: [{ data: 'BlockUpdates', op: 'insert', forEach: 'default(cmd.cells, [])', if: "count(where(default(BlockUpdates, []), 'cell', item)) == 0", set: { cell: 'item', at: 'default(cmd.at, 0)' } }] });
command({ id: 'LoadChunk', payload: ['chunk', 'by'], effect: [{ data: 'Chunks', op: 'upsert', match: { chunk: 'cmd.chunk' }, set: { loaded: 'true', generated: 'default(old.generated, false)', watchers: "addTo(default(old.watchers, []), default(cmd.by, ''))" },
  emits: [{ event: 'ChunkLoaded', map: { chunk: 'cmd.chunk', fresh: 'not default(old.generated, false)' } }] }] });
command({ id: 'UnloadChunk', payload: ['chunk', 'by'], effect: [{ data: 'Chunks', op: 'update', match: { chunk: 'cmd.chunk' }, let: { left: "removeFrom(default(old.watchers, []), default(cmd.by, ''))" }, set: { watchers: 'left', loaded: 'count(left) > 0' },
  emits: [{ event: 'ChunkUnloaded', map: { chunk: 'cmd.chunk' }, if: 'count(left) == 0' }] }] });
ev('BlockChanged', ['cell', 'from', 'to', 'by']);
ev('BlockBroken', ['cell', 'blockId', 'by', 'tool']);
ev('BlockUpdated', ['cell', 'blockId', 'below']);
ev('ChunkLoaded', ['chunk', 'fresh']);
ev('ChunkUnloaded', ['chunk']);
handles('procgen', ['LoadChunk', 'UnloadChunk']);
emits('procgen', ['ChunkLoaded', 'ChunkUnloaded']);
upsert('systems', { id: 'voxels', name: 'Voxel world', layer: 'systems', pattern: 'Cellular world', instance: 'game', role: 'world-view', phase: 'simulation', when: ['voxels'],
  purpose: 'Keeps every block of the world per chunk, places and breaks them, and runs block updates so blocks react to their neighbours.', owns: ['Voxels', 'BlockUpdates'], reads: ['BlockDefs', 'Chunks'],
  handles: ['PlaceBlock', 'BreakBlock', 'RunBlockUpdates', 'ScheduleBlockUpdates'], emits: ['BlockChanged', 'BlockBroken', 'BlockUpdated'], listens: [], uses: ['clock'], implements: ['resettable', 'serializable'],
  contentTriggers: [{ data: 'BlockDefs', field: 'triggers', key: 'blockId', named: 'blockId', holder: 'cell', on: 'BlockUpdated', line: 'v1.2: a block\'s own rules run when it is updated (water flows, wire carries power), with the cell as holder.' }] });
react('voxels', { id: 'neighbours', on: 'BlockChanged', send: 'ScheduleBlockUpdates', map: { cells: "append(neighbours(event.cell, '6'), event.cell)" } });
react('voxels', { id: 'tick', on: 'TimerExpired', if: { reads: [], test: "event.name == 'blocks' and count(BlockUpdates) > 0" }, send: 'RunBlockUpdates' });
// Falling: a block that falls, with air below, moves down one cell.
react('voxels', { id: 'fall', on: 'BlockUpdated', if: { reads: ['BlockDefs'], test: "default(BlockDefs[event.blockId].falls, false) and default(event.below, 'air') == 'air'" },
  sends: [{ send: 'BreakBlock', map: { cell: 'event.cell', by: "'gravity'" } }, { send: 'PlaceBlock', map: { cell: "shift([event.cell], 0, -1)[0]", blockId: 'event.blockId', by: "'gravity'" } }] });

/* ================================================================ shrinking safe zone and knocked state */
upsert('modules', { id: 'safezone', name: 'Shrinking safe zone', group: 'World', requires: ['space'], needs: [],
  line: 'v1.2: a circle that waits, then shrinks in phases, hurting everyone outside it (battle royale storms, closing arenas).', links: [] });
dat({ id: 'ZonePhaseDefs', lifetime: 'content', authority: 'replicated', keyedBy: 'game', fields: ['phase', 'waitSeconds', 'shrinkSeconds', 'toRadius', 'damagePerSecond', 'effectId (applied each second outside)'] });
dat({ id: 'SafeZone', lifetime: 'round', authority: 'replicated', keyedBy: 'game', fields: ['phase', 'center (x,y)', 'fromRadius', 'toRadius', 'shrinkStartsAt', 'shrinkEndsAt'] });
command({ id: 'StartZonePhase', payload: ['phase', 'center'], effect: [{ data: 'SafeZone', op: 'upsert', match: {},
  let: { d: 'ZonePhaseDefs[cmd.phase]', r0: `if(exists(old.toRadius), old.toRadius, default(d.toRadius, 1000) * 2)` },
  set: { phase: 'cmd.phase', center: "default(cmd.center, default(old.center, '0,0'))", fromRadius: 'r0', toRadius: 'default(d.toRadius, r0)', shrinkStartsAt: `${NOW} + default(d.waitSeconds, 0)`, shrinkEndsAt: `${NOW} + default(d.waitSeconds, 0) + default(d.shrinkSeconds, 0)` },
  emits: [{ event: 'ZonePhaseStarted', map: { phase: 'cmd.phase', toRadius: 'row.toRadius', shrinkEndsAt: 'row.shrinkEndsAt' } }] },
  { data: 'Timers', op: 'upsert', match: { name: "'zone-phase'", for: "''" }, if: `exists(ZonePhaseDefs[cmd.phase + 1])`, set: { endsAt: 'prev.shrinkEndsAt', data: 'cmd.phase + 1', paused: 'false', clock: "'game'", every: '0', scope: "''" } }],
  line: 'v1.2: the zone waits, then shrinks from the last radius to this phase\'s radius; the next phase starts when it has shrunk.' });
command({ id: 'ZoneTick', payload: ['positions ([{ entityId, at }] from the engine)'], effect: [{ op: 'none',
  let: { z: 'SafeZone', t: `clamp((${NOW} - default(z.shrinkStartsAt, 0)) / max(0.001, default(z.shrinkEndsAt, 0) - default(z.shrinkStartsAt, 0)), 0, 1)`, r: 'default(z.fromRadius, 0) + (default(z.toRadius, 0) - default(z.fromRadius, 0)) * t' },
  forEach: 'default(cmd.positions, [])', if: 'exists(SafeZone)',
  emits: [{ event: 'OutsideZone', map: { entityId: 'item.entityId', distance: 'distance(item.at, default(z.center, \'0,0\')) - r', phase: 'default(z.phase, 0)', damage: 'default(ZonePhaseDefs[default(z.phase, 0)].damagePerSecond, 1)' }, if: "distance(item.at, default(z.center, '0,0')) > r" }] }],
  line: 'v1.2: once a second the engine hands in positions; everyone outside the current radius gets OutsideZone (its damage comes from the phase).' });
ev('ZonePhaseStarted', ['phase', 'toRadius', 'shrinkEndsAt']);
ev('OutsideZone', ['entityId', 'distance', 'phase', 'damage']);
upsert('systems', { id: 'safezone', name: 'Safe zone', layer: 'systems', pattern: 'Timed area', instance: 'game', role: 'rules-authority', phase: 'simulation', when: ['safezone'],
  purpose: 'Shrinks the safe area in phases and reports who is outside it.', owns: ['SafeZone'], reads: ['ZonePhaseDefs'], handles: ['StartZonePhase', 'ZoneTick'], emits: ['ZonePhaseStarted', 'OutsideZone'], listens: [], uses: ['clock'], implements: ['resettable'] });
react('safezone', { id: 'next-phase', on: 'TimerExpired', if: { reads: [], test: "event.name == 'zone-phase'" }, send: 'StartZonePhase', map: { phase: 'event.data' } });
react('safezone', { id: 'hurt', on: 'OutsideZone', if: { reads: ['ZonePhaseDefs'], test: "default(ZonePhaseDefs[event.phase].effectId, '') != ''" }, send: 'ApplyEffect', map: { effectId: 'ZonePhaseDefs[event.phase].effectId', target: 'event.entityId', source: "'zone'", magnitude: 'event.damage' } });

// Knocked down: health at zero knocks first when the attribute says so; Revive stands up; a knocked entity bleeds out.
command({ id: 'Knock', payload: ['entityId', 'by'], refuse: 'default(LifeState[cmd.entityId].downed, false) or (exists(LifeState[cmd.entityId]) and LifeState[cmd.entityId].alive == false)',
  effect: [{ data: 'LifeState', op: 'upsert', match: { entityId: 'cmd.entityId' }, set: { alive: 'true', downed: 'true' }, emits: [{ event: 'Knocked', map: { entityId: 'cmd.entityId', by: "default(cmd.by, '')" } }] }],
  line: 'v1.2: down but not out: a teammate can revive; a knocked entity is tagged Downed.' });
ev('Knocked', ['entityId', 'by']);
handles('vitals', ['Knock']);
emits('vitals', ['Knocked']);
const zh = sys('attributes').reacts.find((r) => r.id === 'zero-health');
zh.if.test = zh.if.test.replace("== 'kill'", "== 'kill' or (default(AttributeDefs[event.attribute].atZero, '') == 'down' and default(LifeState[event.entityId].downed, false))");
zh.if.reads = [...new Set([...(zh.if.reads || []), 'LifeState'])];
react('attributes', { id: 'zero-knock', on: 'AttributeChanged', if: { reads: ['LifeState'], test: "event.to <= 0 and event.from > 0 and default(AttributeDefs[event.attribute].atZero, '') == 'down' and not default(LifeState[event.entityId].downed, false)" },
  send: 'Knock', map: { entityId: 'event.entityId', by: 'event.source' } });
addField(data('AttributeDefs').fields, "atZero (kill | down | none: what reaching 0 does; down knocks first and kills if already knocked; empty: kill for health, none for the rest)");
react('tags', { id: 'downed', on: 'Knocked', send: 'AddTag', map: { entityId: 'event.entityId', tag: "'Downed'" } });
react('tags', { id: 'up', on: 'Revived', if: { reads: ['Tags'], test: "hasTag(event.entityId, 'Downed')" }, send: 'RemoveTag', map: { entityId: 'event.entityId', tag: "'Downed'" } });

/* ================================================================ racing that works */
dat({ ...data('RaceState'), key: ['playerId'], fields: ['playerId', 'lap', 'checkpoint', 'progress (laps * checkpoints + checkpoint: for ranking)', 'finishTime', 'place'] }, true);
if (a.data.some((d) => d.id === 'TrackDefs')) addField(data('TrackDefs').fields, 'checkpoints (how many, in order; 0 is the line)');
if (a.data.some((d) => d.id === 'TrackDefs')) addField(data('TrackDefs').fields, 'laps');
command({ id: 'PassCheckpoint', payload: ['playerId', 'checkpoint', 'time'], refuse: "exists(RaceState[cmd.playerId]) and default(RaceState[cmd.playerId].finishTime, '') != ''",
  effect: [{ data: 'RaceState', op: 'upsert', match: { playerId: 'cmd.playerId' },
    let: { n: 'max(1, default(TrackDefs.checkpoints, 1))', want: '(default(old.checkpoint, 0) + 1) % n', ok: 'cmd.checkpoint == want', lapUp: 'ok and want == 0', lap: 'default(old.lap, 0) + if(lapUp, 1, 0)', done: 'lapUp and lap >= default(TrackDefs.laps, 3)' },
    set: { lap: 'lap', checkpoint: 'if(ok, want, default(old.checkpoint, 0))', progress: 'lap * n + if(ok, want, default(old.checkpoint, 0))', finishTime: "if(done, default(cmd.time, default(ClockState.now, 0)), default(old.finishTime, ''))",
      place: "if(done, count(whereAtLeast(default(RaceState, []), 'place', 1)) + 1, default(old.place, ''))" },
    emits: [{ event: 'CheckpointPassed', map: { playerId: 'cmd.playerId', checkpoint: 'cmd.checkpoint', lap: 'row.lap' }, if: 'ok' },
      { event: 'LapCompleted', map: { playerId: 'cmd.playerId', lap: 'row.lap' }, if: 'lapUp and not done' },
      { event: 'RaceFinished', map: { playerId: 'cmd.playerId', place: 'row.place', time: 'row.finishTime' }, if: 'done' }] }],
  line: 'v1.2: only the next checkpoint in order counts (a shortcut that skips one does not); passing the line after the last one is a lap; the last lap finishes, in place order.' });
ev('LapCompleted', ['playerId', 'lap']);
addField(find('events', 'RaceFinished').payload, 'place');
addField(find('events', 'RaceFinished').payload, 'time');
handles('racing', ['PassCheckpoint']);
emits('racing', ['LapCompleted']);
reads('racing', ['TrackDefs']);
strat('win-race').link = { on: 'RaceFinished', if: 'event.place == 1', expr: { winner: 'event.playerId' }, set: { reason: 'first across the line' }, send: 'DeclareOutcome', copy: false };
strat('win-race').line = 'Finishing order decides. v1.2: the first to finish wins (place 1).';
strat('points-race').params = [{ id: 'table', kind: 'expression', default: '[15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]', line: 'Points for each place, first to last, as a list.' }, { id: 'tally', kind: 'value', default: 'points', line: 'The tally the points go to.' }];
strat('points-race').link = { on: 'RaceFinished', expr: { for: 'event.playerId', amount: 'default($table[event.place - 1], 0)' }, set: { name: '$tally' }, send: 'AddTally', copy: false };
strat('points-race').line = 'Points by finishing place. v1.2: each finisher\'s place pays the table\'s points into a tally.';

/* ================================================================ teams win, turns that settle */
upsert('strategies', { id: 'win-last-team', name: 'Last team standing', implements: 'winrule', when: ['teams', 'vitals'], line: 'v1.2: the last team with anyone alive (and not knocked) wins; no stand-in entities needed.',
  params: [{ id: 'alive', kind: 'expression', default: "whereIn(Players, 'entityId', where(where(LifeState, 'alive', true), 'downed', false).entityId)", line: 'The players still in it.' }],
  link: { on: 'Died', let: { left: "whereIn(Teams, 'playerId', $alive.playerId)" }, if: 'count(left) > 0 and count(where(left, \'teamId\', first(left).teamId)) == count(left)',
    expr: { winner: 'first(left).teamId' }, set: { reason: 'last team standing' }, send: 'DeclareOutcome', copy: false } });
const et = cmd('EndTurn');
addField(data('TurnState').fields, 'mode (alternate | simultaneous)');
addField(data('TurnState').fields, 'ended (players who have ended this round, in simultaneous mode)');
et.effect = [{ data: 'TurnState', op: 'update', match: {},
  let: { sim: "default(old.mode, 'alternate') == 'simultaneous'", next: 'after(old.order, cmd.playerId)', ended: 'addTo(default(old.ended, []), cmd.playerId)',
    wrap: 'if(sim, count(ended) >= count(old.order), next == first(old.order))' },
  set: { current: "if(sim, '', if(wrap, '', next))", ended: 'if(wrap, [], if(sim, ended, []))', turnNumber: 'old.turnNumber' },
  emits: [{ event: 'TurnEnded', map: { playerId: 'cmd.playerId' } },
    { event: 'TurnStarted', map: { playerId: 'next', turnNumber: 'old.turnNumber' }, if: 'not sim and not wrap' },
    { event: 'RoundSettling', map: { turnNumber: 'old.turnNumber' }, if: 'wrap' }] }];
et.refuse = "exists(TurnState) and default(TurnState.mode, 'alternate') != 'simultaneous' and default(TurnState.current, '') != '' and TurnState.current != cmd.playerId or (default(TurnState.mode, 'alternate') == 'simultaneous' and has(default(TurnState.ended, []), cmd.playerId))";
note('EndTurn', 'when play comes round (or every player has ended, in simultaneous mode) RoundSettling is announced instead of the next turn; the turns system opens the next round once everything that settles the round has run.');
command({ id: 'StartNextRound', payload: [], effect: [{ data: 'TurnState', op: 'update', match: {}, set: { turnNumber: 'old.turnNumber + 1', current: "if(default(old.mode, 'alternate') == 'simultaneous', '', first(old.order))", ended: '[]' },
  emits: [{ event: 'TurnStarted', map: { playerId: 'row.current', turnNumber: 'row.turnNumber' } }] }] });
const st = cmd('StartTurns');
st.payload = [...new Set([...st.payload, 'mode'])];
st.effect[0].set.mode = "default(cmd.mode, 'alternate')";
st.effect[0].set.ended = '[]';
ev('RoundSettling', ['turnNumber']);
handles('turns', ['StartNextRound']);
emits('turns', ['RoundSettling']);
react('turns', { id: 'next-round', on: 'RoundSettling', settle: true, send: 'StartNextRound' });

/* ================================================================ fog of war (per player) */
addField(data('Visibility').fields, 'seen (cells seen now)');
addField(data('Visibility').fields, 'explored (cells ever seen: remembered terrain)');
command({ id: 'RevealCells', payload: ['playerId', 'cells', 'keep (false: only remember them, as when a unit moves away)'], effect: [{ data: 'Visibility', op: 'upsert', match: { playerId: 'cmd.playerId' },
  set: { seen: 'if(default(cmd.keep, true), cmd.cells, [])', explored: 'concat(without(default(old.explored, []), cmd.cells), cmd.cells)' },
  emits: [{ event: 'CellsRevealed', map: { playerId: 'cmd.playerId', cells: 'without(cmd.cells, default(old.explored, []))' }, if: 'count(without(cmd.cells, default(old.explored, []))) > 0' }] }],
  line: 'v1.2: what a player sees now (from their units\' sight, e.g. cellsWithin(at, radius, \'hex\')) and what they have ever seen.' });
ev('CellsRevealed', ['playerId', 'cells']);
handles('vision', ['RevealCells']);
emits('vision', ['CellsRevealed']);

/* ================================================================ content owns the new definitions */
owns('content', ['CheckDefs', 'ChartDefs', 'MoveDefs', 'NeedDefs', 'AdvertDefs', 'FormationDefs', 'ResetDefs', 'BlockDefs', 'ZonePhaseDefs']);

/* ================================================================ UEFN: Verse and Scene Graph, not devices */
const uefnRole = { service: 'A Verse class on a Scene Graph entity placed once (a game-manager component)', 'rules-authority': 'A Scene Graph component written in Verse, on a game-manager entity (runs on the server)',
  'match-state': 'Fields on the game-manager component, shown through Verse UI', widget: 'Verse UI (canvas and widgets)', camera: 'Camera components on Scene Graph entities (camera devices only where no component exists yet)',
  cue: 'Scene Graph particle and sound components', definition: 'Verse classes and constants (editable component properties)', board: 'Scene Graph entities on a grid, or a Verse UI canvas', 'world-view': 'Scene Graph entities spawned from prefabs (limited counts)' };
a.roles.forEach((r) => { if (uefnRole[r.id]) r.uefn = uefnRole[r.id]; });
const uefnHome = (m) => JSON.stringify(m);
a.homes.forEach((h) => {
  const k = uefnHome(h.match);
  if (k === '{"lifetime":"content"}') h.uefn = 'Verse constants and classes, or editable component properties';
  if (k === '{"authority":"server","keyedBy":"game"}') h.uefn = 'Fields on the game-manager Scene Graph component (server)';
  if (k === '{"keyedBy":"game"}') h.uefn = 'Fields on the game-manager Scene Graph component, shown through Verse UI';
  if (k === '{"authority":"server","keyedBy":"player"}') h.uefn = 'weak_map(player, t) on the game-manager component';
});
delete a.uefnNote;
const UEFN_NOTE = ' v1.2: UEFN layouts use Verse and Scene Graph (entities and components) rather than devices, which are expected to be deprecated; Scene Graph lines up with UE6. Where only a device can do something today, a game says so in its gaps.';
if (!a._note.includes('Scene Graph lines up')) a._note += UEFN_NOTE;

// Every input command carries the frame it was made on.
a.commands.filter((c) => (c.tags || []).includes('input') && !c.payload.includes('frame')).forEach((c) => c.payload.push('frame'));

fs.writeFileSync(file, `${JSON.stringify(a, null, 2)}\n`);
console.log(`core.json -> ${a.version}: ${a.modules.length} modules, ${a.systems.length} systems, ${a.commands.length} commands, ${a.events.length} events, ${a.data.length} data, ${(a.gameSettings || []).length} settings`);
