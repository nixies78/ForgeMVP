// v1.2 of the game architecture model: the faults the round-2 games found, the new modules and the game settings.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dryRun, applyCommand, checkInstance } from '../public/js/architecture/check.js';
import { evaluate, parse } from '../public/js/architecture/expr.js';

const arch = JSON.parse(fs.readFileSync(new URL('../public/data/architecture/core.json', import.meta.url), 'utf8'));
const game = (modules, more = {}) => ({ id: 't', name: 'T', engine: 'godot', modules, ...more });
const run = (modules, state, events, more = {}) => dryRun(arch, game(modules, more), { state, events });
const cmd = (send, fields) => ({ send, fields });
const refusedOf = (res) => res.sent.filter((s) => s.link === 'scenario' && s.refused).map((s) => s.send);
const ex = (text, state = {}, vars = {}) => evaluate(parse(text), { state, vars });

test('v1.2: the model is 1.2 and lists its game settings', () => {
  assert.match(arch.version, /^1\.[2-9]\.0-draft$/); // v1.3 keeps everything v1.2 tests
  const ids = arch.gameSettings.map((s) => s.id);
  ['view', 'camera', 'platform', 'input', 'session', 'save', 'world', 'time', 'players'].forEach((id) => assert.ok(ids.includes(id), id));
  arch.gameSettings.forEach((s) => s.options.forEach((o) => (o.needs || []).forEach((c) => assert.ok(arch.capabilities.some((x) => x.id === c), `${s.id}.${o.id} needs ${c}`))));
});

test('v1.2: settings are checked: unknown options are errors, a VR view needs an engine that can do VR', () => {
  const ok = checkInstance(arch, game(['tallies'], { settings: { view: 'side', platform: 'pc', session: 'minutes', save: 'scores', time: 'realtime' } }));
  assert.deepEqual(ok.errors.filter((e) => e.rule === 'settings'), []);
  assert.equal(ok.notes.filter((n) => n.rule === 'settings').length, 0);
  const bad = checkInstance(arch, game(['tallies'], { settings: { view: 'sideways', colour: 'red' } }));
  assert.equal(bad.errors.filter((e) => e.rule === 'settings').length, 2);
  const vr = checkInstance(arch, { ...game(['tallies']), engine: 'uefn', settings: { view: 'vr' } });
  assert.ok(vr.errors.some((e) => /VR/i.test(e.text)), JSON.stringify(vr.errors.map((e) => e.text)));
});

test('v1.2: new functions: clamp, distance, hex distance, neighbours in 3D, dice, judge, beat time, motion inputs, best advert', () => {
  assert.equal(ex('clamp(12, 0, 10)'), 10);
  assert.equal(ex("distance('0,0', '3,4')"), 5);
  assert.equal(ex("hexDistance('0,0', '2,-1')"), 2);
  assert.equal(ex("count(neighbours('0,0,0', '6'))"), 6);
  assert.equal(ex("chunkOf('17,3,-1', 16)"), '1,0,-1');
  assert.deepEqual(ex("shift(['1,2,3'], 0, -1)"), ['1,1,3']);
  assert.equal(ex('beatTime(4, 120, 0.1)'), 2.1);
  assert.equal(ex('judge(0.04, W)', {}, { W: [{ grade: 'perfect', within: 0.02 }, { grade: 'good', within: 0.06 }] }), 'good');
  assert.equal(ex('judge(0.2, W)', {}, { W: [{ grade: 'perfect', within: 0.02 }] }), 'miss');
  const d = ex('dice(2, 6)');
  assert.ok(d >= 2 && d <= 12);
  assert.equal(ex("matchMotion(H, ['2', '3', '6', 'P'], 15)", {}, { H: [[1, '2', ''], [3, '3', ''], [5, '6', ''], [6, '', 'P']] }), true);
  assert.equal(ex("bestFor(A, 'satisfies', W).advertId", {}, { A: [{ advertId: 'fridge', satisfies: { hunger: 40 } }, { advertId: 'tv', satisfies: { fun: 30 } }], W: { hunger: 0.9, fun: 0.2 } }), 'fridge');
});

test('v1.2 fix: an ability is refused without the attribute that pays for it, and its cost is spent', () => {
  const state = { AbilityDefs: [{ abilityId: 'fireball', cost: 30, costAttribute: 'mana' }], GrantedAbilities: [{ entityId: 'mage', abilityId: 'fireball' }],
    AttributeState: [{ entityId: 'mage', attribute: 'mana', current: 50, max: 100 }] };
  const res = run(['abilities'], state, [cmd('ActivateAbility', { entityId: 'mage', abilityId: 'fireball' }), { wait: 60 }, cmd('ActivateAbility', { entityId: 'mage', abilityId: 'fireball' })]);
  assert.deepEqual(res.problems, []);
  assert.deepEqual(refusedOf(res), ['ActivateAbility'], 'the second cast finds 20 mana');
  assert.equal(res.state.AttributeState.find((r) => r.attribute === 'mana').current, 20);
});

test('v1.2 fix: an effect grants its tags while it lasts, and a reverting effect is undone when removed', () => {
  const state = { EffectDefs: [{ effectId: 'coat', attribute: 'warmth', amount: 3, reverts: true, grantsTags: ['Warm'] }], AttributeState: [{ entityId: 'p', attribute: 'warmth', current: 1 }] };
  const res = run(['attributes', 'tags'], state, [cmd('ApplyEffect', { effectId: 'coat', target: 'p' }), cmd('RemoveEffect', { effectId: 'coat', target: 'p' })]);
  assert.deepEqual(res.problems, []);
  const sent = res.sent.map((s) => s.send);
  assert.ok(sent.includes('AddTag') && sent.includes('RemoveTag'), sent.join(','));
  assert.equal(res.state.AttributeState.find((r) => r.attribute === 'warmth').current, 1, 'warmth went 1, 4, then back to 1');
});

test('v1.2 fix: two players reaching the target at once is a draw, not a win for whoever is counted first', () => {
  const inst = game(['tallies'], { strategies: ['win-tally-target'], ruleSettings: { 'win-tally-target': { tally: 'rounds', target: 2 } } });
  const res = dryRun(arch, inst, { state: { Tallies: [{ for: 'p1', name: 'rounds', value: 1 }, { for: 'p2', name: 'rounds', value: 2 }] },
    events: [cmd('AddTally', { for: 'p1', name: 'rounds', amount: 1 })] });
  const out = res.sent.find((s) => s.send === 'DeclareOutcome');
  assert.ok(out, JSON.stringify(res.problems));
  assert.equal(out.fields.winner, '');
  assert.equal(out.fields.reason, 'draw');
});

test('v1.2 fix: a dropped item goes into the world, and a transfer of what the source lacks is refused', () => {
  const state = { Inventories: [{ containerId: 'p1', slots: [{ itemId: 'gem', count: 1 }] }, { containerId: 'chest', slots: [] }] };
  const res = run(['inventory'], state, [cmd('TransferItems', { moves: [{ from: 'p1', to: 'chest', itemId: 'gem', count: 2 }] }), cmd('DropItem', { containerId: 'p1', slot: 0 })]);
  assert.deepEqual(res.problems, []);
  assert.deepEqual(refusedOf(res), ['TransferItems']);
  assert.deepEqual(res.state.Inventories.find((i) => i.containerId === 'p1').slots, []);
  assert.equal(res.state.WorldItems[0].itemId, 'gem');
  assert.ok(res.events.some((e) => e.id === 'ItemDropped' && e.payload.itemId === 'gem'));
});

test('v1.2 fix: two parties in two copies of a dungeon never clear each other\'s boss', () => {
  const st = { EncounterState: [{ encounterId: 'boss', instanceId: 'a', alive: ['b1'], cleared: false }, { encounterId: 'boss', instanceId: 'b', alive: ['b2'], cleared: false }] };
  const r = applyCommand(arch, st, 'MarkDefeated', { entityId: 'b2' });
  assert.equal(r.refused, undefined);
  const a = st.EncounterState.find((e) => e.instanceId === 'a');
  const b = st.EncounterState.find((e) => e.instanceId === 'b');
  assert.deepEqual([a.alive, a.cleared], [['b1'], false]);
  assert.equal(b.cleared, true);
});

test('v1.2 fix: racing counts checkpoints in order, finishes in place order, and the first wins', () => {
  const inst = game(['racing'], { strategies: ['win-race'] });
  const laps = (p) => [0, 1, 2, 0, 1, 2, 0].slice(1).map((c) => cmd('PassCheckpoint', { playerId: p, checkpoint: c }));
  const res = dryRun(arch, inst, { state: { TrackDefs: [{ checkpoints: 3, laps: 2 }] },
    events: [cmd('PassCheckpoint', { playerId: 'p2', checkpoint: 2 }), ...laps('p1'), ...laps('p2')] });
  assert.deepEqual(res.problems, []);
  const rs = (p) => res.state.RaceState.find((r) => r.playerId === p);
  assert.deepEqual([rs('p1').lap, rs('p1').place, rs('p2').place], [2, 1, 2], 'p2\'s skipped checkpoint did not count');
  const out = res.sent.find((s) => s.send === 'DeclareOutcome');
  assert.equal(out.fields.winner, 'p1');
});

test('v1.2: a dialogue choice moves the conversation, sets a saved flag and rolls a check; a red check is once only', () => {
  const state = { Players: [{ playerId: 'p1', entityId: 'cop' }], Conversations: [{ playerId: 'p1', nodeId: 'door' }],
    DialogueDefs: [{ nodeId: 'door', choices: [{ choiceId: 'kick', next: 'inside', setsFlag: 'door-kicked', checkId: 'kick-door', minutes: 5 }] }, { nodeId: 'inside' }],
    CheckDefs: [{ checkId: 'kick-door', skill: 'physique', difficulty: 100, kind: 'red' }], AttributeState: [{ entityId: 'cop', attribute: 'physique', current: 2 }] };
  const res = run(['dialogue', 'checks', 'calendar'], state, [cmd('ChooseLine', { playerId: 'p1', choice: 'kick' }), cmd('RollCheck', { playerId: 'p1', checkId: 'kick-door' }), cmd('ChooseLine', { playerId: 'p1', choice: 'nope' })]);
  assert.deepEqual(res.problems, []);
  assert.equal(res.state.Conversations[0].nodeId, 'inside');
  assert.equal(res.state.WorldFlags[0].value, true);
  assert.equal(res.state.CheckState[0].passed, false);
  assert.deepEqual(refusedOf(res), ['RollCheck', 'ChooseLine'], 'the red check was rolled by the choice already; nope is not offered');
  assert.ok(res.sent.some((s) => s.send === 'AdvanceTime'));
});

test('v1.2: turn rounds settle: the next round starts only after everything the last turn set off has run', () => {
  const res = run(['turns'], { Players: [{ playerId: 'p1' }, { playerId: 'p2' }] }, [cmd('StartTurns', {}), cmd('EndTurn', { playerId: 'p1' }), cmd('EndTurn', { playerId: 'p2' })]);
  assert.deepEqual(res.problems, []);
  const ids = res.events.map((e) => e.id);
  assert.ok(ids.indexOf('RoundSettling') < ids.lastIndexOf('TurnStarted'));
  assert.deepEqual([res.state.TurnState[0].current, res.state.TurnState[0].turnNumber], ['p1', 2]);
  const sim = run(['turns'], { Players: [{ playerId: 'p1' }, { playerId: 'p2' }] }, [cmd('StartTurns', { mode: 'simultaneous' }), cmd('EndTurn', { playerId: 'p2' }), cmd('EndTurn', { playerId: 'p2' }), cmd('EndTurn', { playerId: 'p1' })]);
  assert.deepEqual(refusedOf(sim), ['EndTurn'], 'p2 may not end twice in one round');
  assert.equal(sim.state.TurnState[0].turnNumber, 2);
});

test('v1.2: a music timeline judges hits by their timing window and sweeps missed notes', () => {
  const state = { ClockState: [{ now: 0 }], ChartDefs: [{ chartId: 'c', bpm: 120, offset: 0, notes: [{ noteId: 'n1', beat: 2, dir: 'down', kind: 'note' }, { noteId: 'n2', beat: 4, kind: 'note' }],
    windows: [{ grade: 'perfect', within: 0.03 }, { grade: 'good', within: 0.1 }], points: { perfect: 115, good: 100 } }] };
  const res = run(['timeline'], state, [cmd('StartTimeline', { chartId: 'c' }), cmd('JudgeHit', { playerId: 'p1', noteId: 'n1', time: 1.05, dir: 'down' }), cmd('JudgeHit', { playerId: 'p1', noteId: 'n1', time: 1.0 }), { wait: 3 }]);
  assert.deepEqual(res.problems, []);
  const grade = (n) => res.state.NoteState.find((r) => r.noteId === n).grade;
  assert.equal(grade('n1'), 'good');
  assert.equal(grade('n2'), 'miss');
  assert.deepEqual(refusedOf(res), ['JudgeHit'], 'a note is judged once');
});

test('v1.2: frame-timed moves: startup, active, recovery; blocked, counter hits; cancels only after connecting', () => {
  const state = { MoveDefs: [{ moveId: 'jab', startup: 4, active: 2, recovery: 7, hitStun: 12, blockStun: 9, guard: 'mid', cancelsInto: ['fireball'] }, { moveId: 'fireball', startup: 13, active: 1, recovery: 30, hitStun: 20 }] };
  const res = run(['frames'], state, [
    cmd('StartMove', { entityId: 'ryu', moveId: 'jab', frame: 0 }), cmd('StartMove', { entityId: 'ryu', moveId: 'fireball', frame: 1 }),
    cmd('RecordInput', { entityId: 'ken', frame: 2, dir: '4' }), cmd('StepFrames', { frame: 4 }), cmd('ResolveHit', { attacker: 'ryu', defender: 'ken', frame: 4 }),
    cmd('StartMove', { entityId: 'ryu', moveId: 'fireball', frame: 5 })]);
  assert.deepEqual(res.problems, []);
  assert.deepEqual(refusedOf(res), ['StartMove'], 'no cancel before the jab connects');
  const hit = res.events.find((e) => e.id === 'HitResolved');
  assert.equal(hit.payload.result, 'blocked');
  assert.equal(res.state.FighterState.find((f) => f.entityId === 'ken').phase, 'blockstun');
  assert.equal(res.state.FighterState.find((f) => f.entityId === 'ryu').moveId, 'fireball');
  const st2 = { ...JSON.parse(JSON.stringify(state)), FighterState: [{ entityId: 'ryu', moveId: 'jab', phase: 'active', phaseEndsAt: 6 }, { entityId: 'ken', moveId: 'fireball', phase: 'startup', phaseEndsAt: 9 }] };
  applyCommand(arch, st2, 'ResolveHit', { attacker: 'ryu', defender: 'ken', frame: 5 });
  assert.equal(st2.FighterState.find((f) => f.entityId === 'ken').phaseEndsAt, 5 + 12 + 2, 'a counter hit adds 2 frames of stun');
});

test('v1.2: needs decay, a character picks the advert that helps most, and the queue does it', () => {
  const state = { NeedDefs: [{ needId: 'hunger', decayPerHour: 10, max: 100 }, { needId: 'fun', decayPerHour: 5, max: 100 }],
    NeedState: [{ entityId: 'sim', needId: 'hunger', current: 60 }, { entityId: 'sim', needId: 'fun', current: 90 }],
    AdvertDefs: [{ advertId: 'fridge', action: 'eat', satisfies: { hunger: 50 }, minutes: 30 }, { advertId: 'tv', action: 'watch', satisfies: { fun: 60 }, minutes: 60 }] };
  const res = run(['needs', 'queues'], state, [cmd('DecayNeeds', { hours: 2 }), cmd('ChooseAction', { entityId: 'sim' }), cmd('AdvanceQueue', { holder: 'sim', queue: 'actions', amount: 30 })]);
  assert.deepEqual(res.problems, []);
  assert.equal(res.events.find((e) => e.id === 'ActionChosen').payload.advertId, 'fridge');
  assert.equal(res.state.NeedState.find((n) => n.needId === 'hunger').current, 90, '60 - 20 + 50');
  assert.deepEqual(res.state.Queues[0].items, []);
});

test('v1.2: voxels: breaking a block under sand lets the sand fall; bedrock cannot be broken', () => {
  const state = { BlockDefs: [{ blockId: 'sand', hardness: 0.5, falls: true }, { blockId: 'dirt', hardness: 0.5 }, { blockId: 'bedrock', hardness: -1 }],
    Voxels: [{ cell: '0,0,0', blockId: 'bedrock' }, { cell: '0,1,0', blockId: 'dirt' }, { cell: '0,2,0', blockId: 'sand' }] };
  const res = run(['voxels', 'procgen'], state, [cmd('BreakBlock', { cell: '0,0,0' }), cmd('BreakBlock', { cell: '0,1,0' }), cmd('RunBlockUpdates', { tick: 1 })]);
  assert.deepEqual(res.problems, []);
  assert.deepEqual(refusedOf(res), ['BreakBlock']);
  const at = (c) => (res.state.Voxels.find((v) => v.cell === c) || {}).blockId;
  assert.deepEqual([at('0,1,0'), at('0,2,0')], ['sand', 'air']);
});

test('v1.2: player trading: a listing is held, bought, and both sides are paid by mail', () => {
  const state = { Inventories: [{ containerId: 'sel', slots: [{ itemId: 'ore', count: 5 }] }, { containerId: 'buy', slots: [] }],
    Wallets: [{ playerId: 'buy', currency: 'gold', amount: 100 }, { playerId: 'sel', currency: 'gold', amount: 0 }] };
  const res = run(['market'], state, [cmd('PostListing', { seller: 'sel', itemId: 'ore', count: 5, price: 40 }), cmd('BuyListing', { buyer: 'buy', listingId: 'lot#1' }),
    cmd('TakeMail', { playerId: 'buy', mailId: 'mail#1' }), cmd('TakeMail', { playerId: 'sel', mailId: 'mail#2' })]);
  assert.deepEqual(res.problems, []);
  assert.deepEqual(refusedOf(res), []);
  const gold = (p) => res.state.Wallets.find((w) => w.playerId === p).amount;
  assert.deepEqual([gold('buy'), gold('sel')], [60, 40]);
  assert.deepEqual(res.state.Inventories.find((i) => i.containerId === 'buy').slots, [{ itemId: 'ore', count: 5 }]);
});

test('v1.2: health at zero knocks down first when the attribute says so, and kills a knocked player', () => {
  const state = { AttributeDefs: [{ attribute: 'health', atZero: 'down', max: 100 }], AttributeState: [{ entityId: 'p', attribute: 'health', current: 10, max: 100 }], LifeState: [{ entityId: 'p', alive: true }] };
  const res = run(['vitals', 'attributes', 'tags'], state, [cmd('ChangeAttribute', { entityId: 'p', attribute: 'health', by: -10 }), cmd('ChangeAttribute', { entityId: 'p', attribute: 'health', to: 5 }), cmd('ChangeAttribute', { entityId: 'p', attribute: 'health', by: -5 })]);
  assert.deepEqual(res.problems, []);
  const sent = res.sent.filter((s) => s.link !== 'scenario').map((s) => s.send);
  assert.ok(sent.includes('Knock') && sent.includes('Kill'), sent.join(','));
  assert.equal(res.state.LifeState[0].alive, false);
});

test('v1.2: the shrinking zone reports who is outside it', () => {
  const state = { ClockState: [{ now: 0 }], ZonePhaseDefs: [{ phase: 1, waitSeconds: 0, shrinkSeconds: 10, toRadius: 50, damagePerSecond: 2 }] };
  const res = run(['safezone', 'space'], state, [cmd('StartZonePhase', { phase: 1, center: '0,0' }), cmd('ZoneTick', { positions: [{ entityId: 'in', at: '10,0' }, { entityId: 'out', at: '300,0' }] })]);
  assert.deepEqual(res.problems, []);
  assert.deepEqual(res.events.filter((e) => e.id === 'OutsideZone').map((e) => e.payload.entityId), ['out']);
});

test('v1.2: points-race pays each finisher\'s place from its table into a tally', () => {
  const inst = game(['racing', 'tallies'], { strategies: ['points-race'] });
  const res = dryRun(arch, inst, { state: { TrackDefs: [{ checkpoints: 1, laps: 1 }], RaceState: [{ playerId: 'p1', lap: 0, checkpoint: 0, place: 1 }] },
    events: [cmd('PassCheckpoint', { playerId: 'p2', checkpoint: 0 })] });
  assert.deepEqual(res.problems, []);
  const pay = res.sent.find((s) => s.send === 'AddTally');
  assert.deepEqual([pay.fields.for, pay.fields.name, pay.fields.amount], ['p2', 'points', 12], 'second place pays 12');
});
