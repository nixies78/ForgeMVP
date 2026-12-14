// v1.3 of the game architecture model: the faults that came up again and again in the two 20-game waves on v1.2.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dryRun, checkInstance } from '../public/js/architecture/check.js';
import { evaluate, parse } from '../public/js/architecture/expr.js';

const arch = JSON.parse(fs.readFileSync(new URL('../public/data/architecture/core.json', import.meta.url), 'utf8'));
const game = (modules, more = {}) => ({ id: 't', name: 'T', engine: 'godot', modules, ...more });
const run = (modules, state, events, more = {}) => dryRun(arch, game(modules, more), { state, events });
const cmd = (send, fields) => ({ send, fields });
const refusedOf = (res) => res.sent.filter((s) => s.link === 'scenario' && s.refused).map((s) => s.send);
const count = (res, id) => res.events.filter((e) => e.id === id).length;
const rows = (res, id) => [].concat(res.state[id] || []);
const ex = (text, state = {}, vars = {}) => evaluate(parse(text), { state, vars });

test('v1.3: the model is 1.3; new functions range and holds; where finds rows that leave a field out', () => {
  assert.equal(arch.version, '1.3.0-draft');
  assert.deepEqual(ex('range(3, 5)'), [3, 4, 5]);
  assert.deepEqual(ex('range(5, 4)'), []);
  assert.equal(ex("holds('1 + 1 == 2')"), true);
  assert.equal(ex("holds(WorldFlags.metGuard)", { WorldFlags: [{ metGuard: false }] }), false);
  assert.equal(ex("holds('')"), true);
  assert.equal(ex("count(where(Outcome, 'scope', ''))", { Outcome: [{ winner: 'a' }, { scope: 'round', winner: 'b' }] }), 1);
});

test('v1.3: one outcome per scope: the next round can be won; the match is still decided once', () => {
  const rounds = [cmd('StartScope', { scope: 'round', id: 'r1' }), cmd('DeclareOutcome', { winner: 'ct' }), cmd('DeclareOutcome', { winner: 't' }),
    cmd('EndScope', { scope: 'round' }), cmd('StartScope', { scope: 'round', id: 'r2' }), cmd('DeclareOutcome', { winner: 't' })];
  const res = run(['win'], { GameRules: [{ outcomeScope: 'round' }] }, rounds);
  assert.equal(count(res, 'OutcomeReached'), 2, JSON.stringify(res.events.map((e) => e.id)));
  assert.deepEqual(refusedOf(res), ['DeclareOutcome'], 'the second outcome in round 1 is refused');
  assert.equal(res.events.filter((e) => e.id === 'OutcomeReached')[1].payload.winner, 't');
  const match = run(['win'], {}, [cmd('DeclareOutcome', { winner: 'a' }), cmd('DeclareOutcome', { winner: 'b' })]);
  assert.equal(count(match, 'OutcomeReached'), 1);
  // a season result beside the match results: its own scope
  const both = run(['win'], {}, [cmd('DeclareOutcome', { winner: 'a' }), cmd('DeclareOutcome', { winner: 'champions', scope: 'run' })]);
  assert.equal(count(both, 'OutcomeReached'), 2);
});

test('v1.3: the payout rules pay only the players an outcome names', () => {
  const inst = { strategies: ['payout-formula'], ruleSettings: { 'payout-formula': { amount: '100', currency: 'gold' } } };
  const state = { Players: [{ playerId: 'p1' }, { playerId: 'p2' }, { playerId: 'p3' }] };
  const res = run(['win', 'economy'], state, [cmd('DeclareOutcome', { winner: 'party', players: ['p1', 'p2'] })], inst);
  assert.deepEqual(res.sent.filter((s) => s.send === 'GrantCurrency').map((s) => s.fields.playerId), ['p1', 'p2']);
});

test('v1.3: queues keep each item\'s cost, carry overflow and complete each item once', () => {
  const q = (more) => ({ holder: 'city', queue: 'build', ...more });
  const one = run(['queues'], {}, [cmd('Enqueue', q({ defId: 'barracks', cost: 30 })), cmd('AdvanceQueue', q({ amount: 29 })), cmd('AdvanceQueue', q({ amount: 1 }))]);
  assert.equal(count(one, 'QueueItemDone'), 1);
  assert.equal(one.events.filter((e) => e.id === 'QueueItemDone')[0].payload.defId, 'barracks');
  assert.ok(one.sent.findIndex((s) => s.send === 'AdvanceQueue' && s.fields.amount === 29) < one.sent.findIndex((s) => s.send === 'PopQueue'), 'not done after 29 of 30');
  // three items costing 5, 50 and 10; 60 progress (offline catch-up) finishes the first two and leaves 5 towards the third
  const three = run(['queues'], {}, [cmd('Enqueue', q({ defId: 'a', cost: 5 })), cmd('Enqueue', q({ defId: 'b', cost: 50 })), cmd('Enqueue', q({ defId: 'c', cost: 10 })), cmd('AdvanceQueue', q({ amount: 60 }))]);
  assert.deepEqual(three.events.filter((e) => e.id === 'QueueItemDone').map((e) => e.payload.defId), ['a', 'b']);
  assert.deepEqual(rows(three, 'Queues')[0].items, ['c']);
  assert.deepEqual(rows(three, 'QueueProgress')[0], { holder: 'city', queue: 'build', progress: 5, cost: 10, finished: false });
  // a negative amount takes progress back, never below 0
  const back = run(['queues'], {}, [cmd('Enqueue', q({ defId: 'a', cost: 5 })), cmd('AdvanceQueue', q({ amount: 2 })), cmd('AdvanceQueue', q({ amount: -3 }))]);
  assert.equal(rows(back, 'QueueProgress')[0].progress, 0);
});

test('v1.3: two advances before the head is taken off complete it once (the second becomes overflow)', () => {
  const q = { holder: 'city', queue: 'build' };
  const inst = { links: [{ id: 'double', on: 'QueueChanged', if: { reads: [], test: 'count(event.items) == 2' }, sends: [{ send: 'AdvanceQueue', map: { holder: 'event.holder', queue: 'event.queue' }, set: { amount: 5 } }, { send: 'AdvanceQueue', map: { holder: 'event.holder', queue: 'event.queue' }, set: { amount: 5 } }] }] };
  const res = run(['queues'], {}, [cmd('Enqueue', { ...q, defId: 'a', cost: 5 }), cmd('Enqueue', { ...q, defId: 'b', cost: 8 })], inst);
  assert.deepEqual(res.events.filter((e) => e.id === 'QueueItemDone').map((e) => e.payload.defId), ['a'], 'a is done once; 5 overflow is short of b\'s 8');
  assert.equal(rows(res, 'QueueProgress')[0].progress, 5);
});

test('v1.3: a check with repeat is rolled again and again; one without is refused once passed', () => {
  const state = { CheckDefs: [{ checkId: 'spot', skill: 'perception', difficulty: 2, repeat: true }, { checkId: 'persuade', skill: 'charm', difficulty: 2 }], Players: [{ playerId: 'p1', entityId: 'agent' }] };
  const res = run(['checks', 'attributes'], state, [cmd('RollCheck', { playerId: 'p1', checkId: 'spot', subject: 'guard1' }), cmd('RollCheck', { playerId: 'p1', checkId: 'spot', subject: 'guard2' }),
    cmd('RollCheck', { playerId: 'p1', checkId: 'persuade' }), cmd('RollCheck', { playerId: 'p1', checkId: 'persuade' })]);
  assert.equal(count(res, 'CheckRolled'), 3);
  assert.deepEqual(refusedOf(res), ['RollCheck']);
  assert.equal(res.events.filter((e) => e.id === 'CheckRolled')[1].payload.subject, 'guard2');
});

test('v1.3: maximums change after spawn: a heart container fills the new heart; a +health item raises and reverts', () => {
  const state = { AttributeState: [{ entityId: 'knight', attribute: 'health', base: 5, current: 5, max: 5 }],
    EffectDefs: [{ effectId: 'ring', attribute: 'health', changes: 'max', amount: 2, duration: 'forever', reverts: true }] };
  const res = run(['attributes'], state, [cmd('ChangeMaximum', { entityId: 'knight', attribute: 'health', by: 1, fill: true })]);
  assert.deepEqual([rows(res, 'AttributeState')[0].current, rows(res, 'AttributeState')[0].max], [6, 6]);
  assert.equal(count(res, 'MaximumChanged'), 1);
  const ring = run(['attributes'], state, [cmd('ApplyEffect', { effectId: 'ring', target: 'knight', source: 'ring' })]);
  assert.deepEqual([rows(ring, 'AttributeState')[0].current, rows(ring, 'AttributeState')[0].max], [7, 7], 'the effect raises the maximum, not the current value only');
  const off = run(['attributes'], ring.state, [cmd('RemoveEffect', { effectId: 'ring', target: 'knight' })]);
  assert.deepEqual([rows(off, 'AttributeState')[0].current, rows(off, 'AttributeState')[0].max], [5, 5]);
  // lowering a maximum (ageing) brings the current value down with it
  const old = run(['attributes'], state, [cmd('ChangeMaximum', { entityId: 'knight', attribute: 'health', to: 3 })]);
  assert.deepEqual([rows(old, 'AttributeState')[0].current, rows(old, 'AttributeState')[0].max], [3, 3]);
});

test('v1.3: knocked down: a heal does not kill, a hit at 0 does, and a revive stands them up', () => {
  const base = { AttributeDefs: [{ attribute: 'health', min: 0, max: 100, atZero: 'down' }], AttributeState: [{ entityId: 'sv', attribute: 'health', current: 10, max: 100 }],
    EffectDefs: [{ effectId: 'hit', attribute: 'health', attributeChange: 'subtract', amount: 20, duration: 'instant' }, { effectId: 'heal', attribute: 'health', amount: 1, duration: 'instant' }],
    EntityRegistry: [{ entityId: 'sv', defId: 'survivor' }, { entityId: 'killer', defId: 'killer' }] };
  const knocked = run(['attributes'], base, [cmd('ApplyEffect', { effectId: 'hit', target: 'sv', source: 'killer' })]);
  assert.equal(count(knocked, 'Knocked'), 1);
  assert.equal(count(knocked, 'Died'), 0, 'the knocking hit does not kill');
  const healed = run(['attributes'], knocked.state, [cmd('ApplyEffect', { effectId: 'heal', target: 'sv', source: 'medkit' })]);
  assert.equal(count(healed, 'Died'), 0, 'healing a knocked survivor does not kill them');
  const finished = run(['attributes'], knocked.state, [cmd('ApplyEffect', { effectId: 'hit', target: 'sv', source: 'killer' })]);
  assert.equal(count(finished, 'Died'), 1, 'a hit on a knocked body at 0 kills');
  assert.equal(finished.events.find((e) => e.id === 'Died').payload.by, 'killer');
  const up = run(['attributes'], knocked.state, [cmd('Revive', { entityId: 'sv', health: 50 })]);
  assert.equal(count(up, 'Revived'), 1);
  assert.equal(rows(up, 'AttributeState')[0].current, 50);
  assert.ok(!(rows(up, 'Tags')[0] || { tags: [] }).tags.includes('Downed'));
  assert.equal(rows(up, 'LifeState')[0].downed, false);
});

test('v1.3: a spawned entity with attributes is alive from the start', () => {
  const state = { EntityDefs: [{ defId: 'hero', startAttributes: { health: 10 } }, { defId: 'arrow' }] };
  const res = run(['attributes'], state, [cmd('SpawnEntity', { defId: 'hero', entityId: 'tav' }), cmd('SpawnEntity', { defId: 'arrow', entityId: 'a1' })]);
  assert.deepEqual(rows(res, 'LifeState'), [{ entityId: 'tav', alive: true, downed: false }]);
});

test('v1.3: time: a three-day skip announces three days; a turns effect ticks and runs out; time away is never negative', () => {
  const skip = run(['calendar'], { Calendar: [{ day: 4, timeOfDay: 6 }] }, [cmd('AdvanceTime', { minutes: 3 * 24 * 60 })]);
  assert.deepEqual(skip.events.filter((e) => e.id === 'DayStarted').map((e) => e.payload.day), [5, 6, 7]);
  const state = { EffectDefs: [{ effectId: 'poison', attribute: 'health', attributeChange: 'subtract', amount: 3, duration: 'turns', turns: 2, tick: true }],
    AttributeState: [{ entityId: 'hero', attribute: 'health', current: 20, max: 20 }], Players: [{ playerId: 'p1', entityId: 'hero' }] };
  const res = run(['attributes', 'turns'], state, [cmd('ApplyEffect', { effectId: 'poison', target: 'hero', source: 'spider' }), { id: 'TurnEnded', payload: { playerId: 'p1' } }, { id: 'TurnEnded', payload: { playerId: 'p1' } }, { id: 'TurnEnded', payload: { playerId: 'p1' } }]);
  assert.equal(rows(res, 'AttributeState')[0].current, 14, 'two ticks of 3');
  assert.equal(rows(res, 'ActiveEffects').length, 0, 'gone after its two turns');
  const away = run(['resets'], { ClockState: [{ realNow: 30, wallNow: 1000 }], Presence: [{ playerId: 'p1', lastSeen: 400, online: false }] }, [cmd('PlayerSeen', { playerId: 'p1', online: true })]);
  assert.equal(away.events.find((e) => e.id === 'OfflineTimePassed').payload.seconds, 600);
  const legacy = run(['resets'], { ClockState: [{ realNow: 30 }], Presence: [{ playerId: 'p1', lastSeen: 50000, online: false }] }, [cmd('PlayerSeen', { playerId: 'p1', online: true })]);
  assert.equal(legacy.events.find((e) => e.id === 'OfflineTimePassed').payload.seconds, 0, 'a new session without a wall clock is never negative');
});

test('v1.3: a timed effect that ticks (a burn) changes health on a timer', () => {
  const state = { EffectDefs: [{ effectId: 'burn', attribute: 'health', attributeChange: 'subtract', amount: 2, duration: 'seconds', seconds: 3, tick: true, every: 1 }],
    AttributeState: [{ entityId: 'g', attribute: 'health', current: 20, max: 20 }], ClockState: [{ now: 0 }] };
  const res = run(['attributes'], state, [cmd('ApplyEffect', { effectId: 'burn', target: 'g', source: 'igni' }), { wait: 5 }]);
  assert.equal(rows(res, 'AttributeState')[0].current, 14, 'three ticks of 2, then it ends');
  assert.ok(!rows(res, 'Timers').some((t) => t.name.startsWith('tick:')), 'its tick timer stops when it ends');
});

test('v1.3: ending a round keeps a player\'s entity that holds saved data, and one spawned for the match', () => {
  const inst = { lifetimes: { Structures: 'saved' } };
  const state = { Players: [{ playerId: 'p1' }], EntityRegistry: [{ entityId: 'townhall', defId: 'th', owner: 'p1' }, { entityId: 'goblin', defId: 'gob' }, { entityId: 'chest', defId: 'chest' }], Structures: [{ entityId: 'townhall', level: 3 }, { entityId: 'chest', level: 1 }] };
  const res = run(['building'], state, [cmd('StartScope', { scope: 'round', id: 'raid' }), cmd('SpawnEntity', { defId: 'hero', entityId: 'hero', scope: 'match' }), cmd('EndScope', { scope: 'round' })], inst);
  assert.deepEqual(rows(res, 'EntityRegistry').map((r) => r.entityId).sort(), ['hero', 'townhall']);
  assert.deepEqual(rows(res, 'Structures'), [{ entityId: 'townhall', level: 3 }]);
});

test('v1.3: kills by an item are credited to whoever used it; ability and card effects apply; cards cost', () => {
  const state = { ItemDefs: [{ itemId: 'bomb', useEffect: 'boom' }], EffectDefs: [{ effectId: 'boom', attribute: 'health', attributeChange: 'subtract', amount: 50, duration: 'instant' }, { effectId: 'zap', attribute: 'health', attributeChange: 'subtract', amount: 4, duration: 'instant' }],
    Players: [{ playerId: 'p1', entityId: 'geralt' }], Inventories: [{ containerId: 'p1', slots: [{ itemId: 'bomb', count: 1 }] }],
    AttributeState: [{ entityId: 'drowner', attribute: 'health', current: 30, max: 30 }, { entityId: 'geralt', attribute: 'energy', current: 3, max: 3 }],
    EntityRegistry: [{ entityId: 'drowner', defId: 'drowner' }, { entityId: 'geralt', defId: 'witcher' }],
    AbilityDefs: [{ abilityId: 'sign', effects: ['zap'], appliesOn: 'activate' }, { abilityId: 'swing', effects: ['zap'] }], GrantedAbilities: [{ entityId: 'geralt', abilityId: 'sign' }, { entityId: 'geralt', abilityId: 'swing' }],
    CardDefs: [{ cardId: 'strike', cost: 1, effects: ['zap'] }], Decks: [{ playerId: 'p1', hand: ['strike'], discard: [], draw: [] }], GameRules: [{ cardCost: 'energy', cardsResolve: true }] };
  const bomb = run(['inventory', 'attributes'], state, [cmd('UseItem', { containerId: 'p1', itemId: 'bomb', target: 'drowner' })]);
  assert.equal(bomb.events.find((e) => e.id === 'Died').payload.by, 'geralt', JSON.stringify(bomb.events.filter((e) => e.id === 'Died')));
  const sign = run(['abilities', 'attributes'], state, [cmd('ActivateAbility', { entityId: 'geralt', abilityId: 'sign', target: 'drowner' })]);
  assert.equal(rows(sign, 'AttributeState').find((r) => r.entityId === 'drowner').current, 26);
  const swing = run(['abilities', 'attributes'], state, [cmd('ActivateAbility', { entityId: 'geralt', abilityId: 'swing', target: 'drowner' })]);
  assert.equal(rows(swing, 'AttributeState').find((r) => r.entityId === 'drowner').current, 30, 'a hit-based ability waits for its hit');
  const card = run(['cards', 'attributes'], state, [cmd('PlayCard', { playerId: 'p1', cardId: 'strike', target: 'drowner' })]);
  assert.equal(rows(card, 'AttributeState').find((r) => r.entityId === 'drowner').current, 26);
  assert.equal(rows(card, 'AttributeState').find((r) => r.entityId === 'geralt').current, 2, 'the card\'s cost is paid');
});

test('v1.3: research: queue a tech, feed points, it completes, unlocks, and the next starts with the overflow', () => {
  const state = { TechDefs: [{ techId: 'pottery', cost: 10, unlocks: ['granary'] }, { techId: 'writing', cost: 20, requires: ['pottery'] }, { techId: 'maths', cost: 5, requires: ['writing'] }] };
  const res = run(['research'], state, [cmd('QueueResearch', { team: 'rome', techId: 'maths' }), cmd('QueueResearch', { team: 'rome', techId: 'pottery' }), cmd('QueueResearch', { team: 'rome', techId: 'writing' }), cmd('FeedResearch', { team: 'rome', amount: 14 })]);
  assert.deepEqual(refusedOf(res), ['QueueResearch'], 'maths needs writing first');
  assert.deepEqual(res.events.filter((e) => e.id === 'ResearchCompleted').map((e) => e.payload.techId), ['pottery']);
  assert.deepEqual(rows(res, 'ResearchState')[0], { team: 'rome', current: 'writing', queue: [], progress: 4, done: ['pottery'] });
  assert.ok(res.sent.some((s) => s.send === 'GrantUnlock' && s.fields.unlockId === 'granary'));
});

test('v1.3: vehicles: the first aboard drives, a full one refuses, and the crew dies with it', () => {
  const state = { VehicleDefs: [{ vehicleId: 'sloop', seats: 2 }], EntityRegistry: [{ entityId: 'ship', defId: 'sloop' }, { entityId: 'jack', defId: 'pirate' }, { entityId: 'anne', defId: 'pirate' }],
    Players: [{ playerId: 'p1', entityId: 'jack' }, { playerId: 'p2', entityId: 'anne' }, { playerId: 'p3', entityId: 'bob' }] };
  const res = run(['vehicles', 'motion', 'attributes'], state, [cmd('EnterVehicle', { playerId: 'p1', entityId: 'ship' }), cmd('EnterVehicle', { playerId: 'p2', entityId: 'ship' }), cmd('EnterVehicle', { playerId: 'p3', entityId: 'ship' }), cmd('Kill', { entityId: 'ship', by: 'kraken' })]);
  assert.deepEqual(refusedOf(res), ['EnterVehicle']);
  assert.deepEqual(res.events.filter((e) => e.id === 'Died').map((e) => e.payload.entityId), ['ship', 'jack', 'anne']);
  const out = run(['vehicles', 'motion'], { VehicleState: [{ entityId: 'ship', driver: 'p1', passengers: ['p2'] }] }, [cmd('ExitVehicle', { playerId: 'p1' })]);
  assert.deepEqual(rows(out, 'VehicleState')[0], { entityId: 'ship', driver: '', passengers: ['p2'] });
});

test('v1.3: a shared objective is dealt once; an instance locks players out only when it says so', () => {
  const state = { Players: [{ playerId: 'p1' }, { playerId: 'p2' }], ObjectiveDefs: [{ objectiveId: 'slay', lists: ['hunt'], perPlayer: false }, { objectiveId: 'carve', lists: ['hunt'] }] };
  const res = run(['objectives'], state, [cmd('AssignObjectives', { playerId: 'all', listId: 'hunt' })]);
  assert.deepEqual(rows(res, 'ObjectiveState').map((r) => `${r.playerId}:${r.objectiveId}`).sort(), [':slay', 'p1:carve', 'p2:carve']);
  const done = run(['objectives'], res.state, [cmd('CompleteObjective', { objectiveId: 'slay', playerId: 'p2' })]);
  assert.deepEqual(rows(done, 'ObjectiveState').filter((r) => r.objectiveId === 'slay').map((r) => [r.playerId, r.done]), [['', true]], 'any player completes the shared one');
  const inst = { Instances: [{ instanceId: 'i1', levelId: 'forest', players: ['p1'] }, { instanceId: 'i2', levelId: 'raid', players: ['p1'], lockout: true }] };
  const free = run(['instances', 'levels', 'encounters'], inst, [{ id: 'EncounterCleared', payload: { encounterId: 'e', instanceId: 'i1' } }]);
  assert.equal(free.sent.filter((s) => s.send === 'LockOut').length, 0);
  const raid = run(['instances', 'levels', 'encounters'], inst, [{ id: 'EncounterCleared', payload: { encounterId: 'e', instanceId: 'i2' } }]);
  assert.equal(raid.sent.filter((s) => s.send === 'LockOut').length, 1);
});

test('v1.3: saves hold something: load puts back what was saved; all saves a checkpoint; a save can be deleted', () => {
  const inst = { lifetimes: { Wallets: 'saved' } };
  const state = { Wallets: [{ playerId: 'p1', currency: 'funds', amount: 100 }] };
  const res = run(['economy'], state, [cmd('SaveWorld', { slot: 'quick' }), cmd('SpendCurrency', { playerId: 'p1', currency: 'funds', amount: 60 }), cmd('LoadWorld', { slot: 'quick' })], inst);
  assert.equal(rows(res, 'Wallets')[0].amount, 100, 'quickload restores the funds');
  assert.equal(count(res, 'WorldLoaded'), 1);
  const cp = run(['attributes'], { AttributeState: [{ entityId: 'slayer', attribute: 'health', current: 100, max: 100 }] }, [cmd('SaveWorld', { slot: 'checkpoint', what: 'all' }), cmd('ChangeAttribute', { entityId: 'slayer', attribute: 'health', by: -70 }), cmd('LoadWorld', { slot: 'checkpoint' })]);
  assert.equal(rows(cp, 'AttributeState')[0].current, 100, 'a checkpoint restores round data too');
  const gone = run(['economy'], state, [cmd('SaveWorld', {}), cmd('DeleteSave', {}), cmd('LoadWorld', {})], inst);
  assert.deepEqual(refusedOf(gone), ['LoadWorld']);
});

test('v1.3: dialogue: a choice whose if fails is refused, a once choice goes once, and a check leads to its pass or fail line', () => {
  const state = { Conversations: [{ playerId: 'p1', nodeId: 'gate' }], WorldFlags: [{ hasPass: false }], Players: [{ playerId: 'p1', entityId: 'tav' }],
    CheckDefs: [{ checkId: 'persuade', skill: 'charisma', difficulty: 50 }], AttributeState: [{ entityId: 'tav', attribute: 'charisma', current: 0 }],
    DialogueDefs: [{ nodeId: 'gate', choices: [{ choiceId: 'show-pass', next: 'in', if: 'WorldFlags.hasPass' }, { choiceId: 'ask', next: 'gate', once: true }, { choiceId: 'talk', checkId: 'persuade', pass: 'in', fail: 'thrown-out' }] }, { nodeId: 'in' }, { nodeId: 'thrown-out' }] };
  const res = run(['dialogue', 'checks', 'attributes'], state, [cmd('ChooseLine', { playerId: 'p1', choice: 'show-pass' }), cmd('ChooseLine', { playerId: 'p1', choice: 'ask' }), cmd('ChooseLine', { playerId: 'p1', choice: 'ask' }), cmd('ChooseLine', { playerId: 'p1', choice: 'talk' })]);
  assert.deepEqual(refusedOf(res), ['ChooseLine', 'ChooseLine']);
  assert.equal(rows(res, 'Conversations')[0].nodeId, 'thrown-out', 'a failed check goes to the fail line');
});

test('v1.3: a tag two effects grant stays until the last one ends', () => {
  const state = { EffectDefs: [{ effectId: 'star', grantsTags: ['Invincible'], duration: 'seconds', seconds: 10 }, { effectId: 'shield', grantsTags: ['Invincible'], duration: 'seconds', seconds: 10 }] };
  const res = run(['attributes'], state, [cmd('ApplyEffect', { effectId: 'star', target: 'mario' }), cmd('ApplyEffect', { effectId: 'shield', target: 'mario' }), cmd('RemoveEffect', { effectId: 'star', target: 'mario' })]);
  assert.ok(rows(res, 'Tags')[0].tags.includes('Invincible'));
  const both = run(['attributes'], res.state, [cmd('RemoveEffect', { effectId: 'shield', target: 'mario' })]);
  assert.ok(!rows(both, 'Tags')[0].tags.includes('Invincible'));
});

test('v1.3: the checker warns about two links with one id, a link that repeats a reaction, and a refused step nobody expected', () => {
  const inst = game(['queues'], {
    links: [{ id: 'twice', on: 'QueueItemDone', send: 'PopQueue' }, { id: 'twice', on: 'QueueChanged', send: 'AdvanceQueue', set: { amount: 0 } }],
    scenarios: [{ name: 'cancel nothing', state: {}, events: [cmd('CancelQueued', { holder: 'c', queue: 'b', index: 0 })] },
      { name: 'cancel nothing, expected', state: {}, events: [cmd('CancelQueued', { holder: 'c', queue: 'b', index: 0 })], expect: [{ send: 'CancelQueued', refused: true }] }]
  });
  const r = checkInstance(arch, inst);
  const texts = r.warnings.map((w) => w.text);
  assert.ok(texts.some((t) => /2 links have the id twice/.test(t)), texts.join('\n'));
  assert.ok(texts.some((t) => /as the reaction queues\.pop already does/.test(t)), texts.join('\n'));
  assert.equal(texts.filter((t) => /is refused, so it does nothing/.test(t)).length, 1, 'only the scenario that does not expect it');
});

test('v1.3: AI players may take a whole turn', () => {
  const ai = arch.systems.find((s) => s.id === 'ai');
  const sends = new Set(ai.sends.map((x) => (typeof x === 'string' ? x : x.id)));
  ['EndTurn', 'Enqueue', 'QueueResearch'].forEach((c) => assert.ok(sends.has(c), c));
});
