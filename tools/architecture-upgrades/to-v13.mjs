// v1.2 -> v1.3: the faults that came up again and again when 40 more games were laid out on v1.2 (two waves, each game
// laid out twice and judged), plus the ones the round-2 re-runs logged. One outcome per scope (a round, raid, mission
// or season can be decided again), queues that keep each item's cost and carry overflow, skill checks that can be
// rolled again, maximums that can change after spawn, a knocked-down state that works, multi-day skips and effects that
// tick, kills credited to whoever used the item, ability and card effects that apply, research and vehicles that do
// something, rewards for the party only, saves that hold something, dialogue choices with conditions. The checker side
// (scope-aware outcomes, save snapshots, kept entities, new warnings) is in check.js. Idempotent; run after to-v12.
import fs from 'node:fs';

const file = new URL('../../public/data/architecture/core.json', import.meta.url);
const a = JSON.parse(fs.readFileSync(file, 'utf8'));
if (!/^1\.(2|3)\.0-draft$/.test(a.version)) throw new Error(`run to-v12 first (this model is ${a.version})`);
const find = (k, id) => { const x = a[k].find((y) => y.id === id); if (!x) throw new Error(`no ${k} ${id}`); return x; };
const cmd = (id) => find('commands', id);
const data = (id) => find('data', id);
const sys = (id) => find('systems', id);
const strat = (id) => find('strategies', id);
const addField = (list, f) => { const name = f.split(' ')[0]; const i = list.findIndex((x) => x.split(' ')[0] === name); if (i < 0) list.push(f); else list[i] = f; };
const fields = (id, list) => list.forEach((f) => addField(data(id).fields, f));
const payload = (id, list) => list.forEach((f) => addField(cmd(id).payload, f));
const evPayload = (id, list) => list.forEach((f) => addField(find('events', id).payload, f));
const upsert = (k, item) => { const i = a[k].findIndex((x) => x.id === item.id); if (i < 0) a[k].push(item); else a[k][i] = item; return item; };
const add = (sid, key, ids) => { const s = sys(sid); s[key] = [...new Set([...(s[key] || []), ...ids])]; };
const maySend = (sid, ids) => {
  const s = sys(sid);
  const have = new Set((s.sends || []).map((x) => (typeof x === 'string' ? x : x.id)));
  s.sends = [...(s.sends || []), ...ids.filter((id) => !have.has(id)).map((id) => ({ id, optional: true }))];
};
const react = (sid, r) => {
  const s = sys(sid);
  s.reacts = (s.reacts || []).filter((x) => x.id !== r.id);
  s.reacts.push({ copy: false, ...r });
  add(sid, 'listens', [r.on]);
  maySend(sid, r.sends ? r.sends.map((x) => x.send) : [r.send]);
};
const reaction = (sid, id) => { const r = (sys(sid).reacts || []).find((x) => x.id === id); if (!r) throw new Error(`no reaction ${sid}.${id}`); return r; };
const line = (id, text) => { const c = cmd(id); c.line = `${(c.line || '').replace(/\s*v1\.3:.*$/, '')} v1.3: ${text}`.trim(); };
const ev = (id, pl, extra = {}) => { const had = a.events.find((x) => x.id === id); if (!had) return upsert('events', { id, payload: pl, ...extra }); pl.forEach((f) => addField(had.payload, f)); return had; };
const NOW = 'default(ClockState.now, 0)';

a.version = '1.3.0-draft';
a._note = a._note.replace(/DRAFT v\d+\.\d+ \([0-9-]+\)/, 'DRAFT v1.3 (2026-12-13)');

/* ================================================================ 1. one outcome per scope, not per match */
// A second round, raid, mission or season can be decided. DeclareOutcome names the scope it decides (empty: the
// game's GameRules.outcomeScope, or the whole match); it is refused only when that scope already has an outcome for
// the same "for". Outcome rows live as long as their scope, so a new round can be won again.
fields('GameRules', ['outcomeScope (the scope a win rule decides: round, encounter, instance, run; empty: the whole match. v1.3)']);
fields('Outcome', [
  'scope (the scope this outcome decides: round, encounter, instance, run, day; empty: the whole match)',
  'for (who it was decided for when several are decided at once: an instance, a party, an attacker; empty: everyone)',
  'players (who it pays and rewards: the party, the raid; empty: every player)']);
data('Outcome').key = ['scope', 'for'];
payload('DeclareOutcome', [
  'scope (empty: GameRules.outcomeScope, or the whole match)',
  'for (empty: everyone)',
  'players (who it pays: a party or crew; empty: every player)']);
const SCOPE = "default(cmd.scope, default(GameRules.outcomeScope, ''))";
Object.assign(cmd('DeclareOutcome'), {
  refuse: `count(where(where(Outcome, 'scope', ${SCOPE}), 'for', default(cmd.for, ''))) > 0`,
  effect: [{
    data: 'Outcome', op: 'upsert', match: { scope: SCOPE, for: "default(cmd.for, '')" },
    set: { winner: "default(cmd.winner, '')", loser: "default(cmd.loser, '')", reason: "default(cmd.reason, '')", players: 'default(cmd.players, [])' },
    emits: [{ event: 'OutcomeReached', map: { winner: 'row.winner', loser: 'row.loser', reason: 'row.reason', scope: 'row.scope', for: 'row.for', players: 'row.players' } }]
  }]
});
line('DeclareOutcome', 'decides one scope (cmd.scope, else GameRules.outcomeScope, else the match) and is refused only while that scope already has an outcome for the same "for"; its rows go when the scope ends, so the next round, raid or mission can be decided.');
evPayload('OutcomeReached', ['scope (empty: the whole match)', 'for', 'players (who it pays; empty: every player)']);
// The payout rules pay only the outcome's players when it names them (the party, not the whole hub).
['payout-table', 'payout-formula'].forEach((id) => {
  const s = strat(id);
  s.link = { ...s.link, if: "count(default(event.players, [])) == 0 or has(event.players, row.playerId)" };
});

/* ================================================================ 2. queues keep each item's cost and carry overflow */
fields('Queues', ['costs (each item\'s cost, in the same order as items. v1.3)']);
fields('QueueProgress', ['finished (true from the moment the head is done until it is taken off; progress then holds the overflow)']);
Object.assign(cmd('Enqueue'), {
  refuse: 'default(Queues[cmd.holder][cmd.queue].limit, 0) > 0 and count(default(Queues[cmd.holder][cmd.queue].items, [])) >= Queues[cmd.holder][cmd.queue].limit',
  effect: [
    { data: 'Queues', op: 'upsert', match: { holder: 'cmd.holder', queue: 'cmd.queue' },
      set: {
        items: 'if(default(cmd.front, false), concat([cmd.defId], default(old.items, [])), append(default(old.items, []), cmd.defId))',
        costs: 'if(default(cmd.front, false), concat([default(cmd.cost, 1)], default(old.costs, [])), append(default(old.costs, []), default(cmd.cost, 1)))',
        limit: 'default(old.limit, 0)' },
      emits: [{ event: 'QueueChanged', map: { holder: 'cmd.holder', queue: 'cmd.queue', items: 'row.items' } }] },
    // prev is the queue row just written: the new item is the head when it is alone or went to the front.
    { data: 'QueueProgress', op: 'upsert', match: { holder: 'cmd.holder', queue: 'cmd.queue' },
      if: 'count(prev.items) == 1 or default(cmd.front, false)',
      set: { progress: 'if(default(cmd.front, false), 0, default(old.progress, 0))', cost: 'default(cmd.cost, 1)', finished: 'false' } }]
});
line('Enqueue', 'every item keeps its own cost (Queues.costs); the first item into an empty queue records its cost (it used to be lost, so a 54-point build finished on one point). Progress left over from the last item counts towards it.');
delete cmd('AdvanceQueue').refuse;
Object.assign(cmd('AdvanceQueue'), {
  effect: [{
    data: 'QueueProgress', op: 'upsert', match: { holder: 'cmd.holder', queue: 'cmd.queue' },
    if: 'count(default(Queues[cmd.holder][cmd.queue].items, [])) > 0',
    let: { cost: "max(0.000001, if(default(cmd.cost, '') != '', cmd.cost, default(old.cost, default(first(default(Queues[cmd.holder][cmd.queue].costs, [])), 1))))",
      p: 'max(0, default(old.progress, 0) + default(cmd.amount, 1))', done: 'not default(old.finished, false) and p >= cost' },
    set: { progress: 'if(done, p - cost, p)', cost: 'cost', finished: 'default(old.finished, false) or done' },
    emits: [{ event: 'QueueItemDone', map: { holder: 'cmd.holder', queue: 'cmd.queue', defId: 'first(Queues[cmd.holder][cmd.queue].items)' }, if: 'done' }]
  }]
});
line('AdvanceQueue', 'a negative amount takes progress back (a kicked generator) but never below 0; progress past the cost is kept (overflow), and the head completes once only, however many advances come before it is taken off. The queue system then takes it off and starts the next item, which completes at once if the overflow already covers it (offline catch-up finishes several items).');
Object.assign(cmd('PopQueue'), {
  effect: [
    { data: 'Queues', op: 'update', match: { holder: 'cmd.holder', queue: 'cmd.queue' },
      set: { items: 'drop(old.items, 1)', costs: 'drop(default(old.costs, []), 1)' },
      emits: [{ event: 'QueueChanged', map: { holder: 'cmd.holder', queue: 'cmd.queue', items: 'row.items' } }] },
    { data: 'QueueProgress', op: 'update', match: { holder: 'cmd.holder', queue: 'cmd.queue' },
      let: { has: 'count(default(prev.items, [])) > 0', c: 'max(0.000001, if(count(default(prev.costs, [])) > 0, first(prev.costs), default(old.cost, 1)))',
        p: 'default(old.progress, 0)', done: 'has and p >= c' },
      set: { progress: 'if(done, p - c, if(has, p, 0))', cost: 'c', finished: 'done' },
      emits: [{ event: 'QueueItemDone', map: { holder: 'cmd.holder', queue: 'cmd.queue', defId: 'first(prev.items)' }, if: 'done' }] }]
});
line('PopQueue', 'takes the head off with its cost; the next item starts with its own cost and the overflow, and is announced done at once when the overflow covers it.');
Object.assign(cmd('CancelQueued'), {
  effect: [
    { data: 'Queues', op: 'update', match: { holder: 'cmd.holder', queue: 'cmd.queue' },
      set: { items: 'concat(take(old.items, default(cmd.index, 0)), drop(old.items, default(cmd.index, 0) + 1))',
        costs: 'concat(take(default(old.costs, []), default(cmd.index, 0)), drop(default(old.costs, []), default(cmd.index, 0) + 1))' },
      emits: [{ event: 'QueueChanged', map: { holder: 'cmd.holder', queue: 'cmd.queue', items: 'row.items' } }] },
    { data: 'QueueProgress', op: 'update', match: { holder: 'cmd.holder', queue: 'cmd.queue' }, if: 'default(cmd.index, 0) == 0 and count(default(Queues[cmd.holder][cmd.queue].items, [])) > 0',
      set: { progress: '0', cost: 'default(first(default(Queues[cmd.holder][cmd.queue].costs, [])), 1)', finished: 'false' } },
    { data: 'QueueProgress', op: 'remove', match: { holder: 'cmd.holder', queue: 'cmd.queue' }, if: 'default(cmd.index, 0) == 0 and count(default(Queues[cmd.holder][cmd.queue].items, [])) == 0' }]
});

/* ================================================================ 3. skill checks that can be rolled again */
fields('CheckDefs', ['repeat (true: rolled as often as it comes up: a guard\'s detection roll, an attack, a scheme; the once-only and retry rules do not apply. v1.3)']);
fields('CheckState', ['subject (who or what the last roll was about: a guard, a target)']);
payload('RollCheck', ['subject (who or what this roll is about: a guard, a target; empty: none)']);
{
  const c = cmd('RollCheck');
  const old = c.refuse.replace(/^not exists\(CheckDefs\[cmd\.checkId\]\) or /, '');
  if (!old.includes('.repeat, false)')) c.refuse = `not exists(CheckDefs[cmd.checkId]) or (not default(CheckDefs[cmd.checkId].repeat, false) and (${old}))`;
  c.effect[0].set.subject = "default(cmd.subject, '')";
  c.effect[0].emits[0].map.subject = "default(cmd.subject, '')";
  line('RollCheck', 'a check with repeat is rolled every time it comes up (detection, attacks, schemes); CheckState keeps the last roll and its subject.');
}
evPayload('CheckRolled', ['subject']);

/* ================================================================ 4. maximums that change after spawn */
upsert('commands', {
  id: 'ChangeMaximum',
  payload: ['entityId', 'attribute', 'by (raise or lower the maximum by this)', 'to (or set it to this)', 'fill (true: the current value moves by the same amount, as a Heart Container fills the new heart)', 'source', 'byWho (who caused it)'],
  line: 'v1.3: changes one entity\'s own maximum for an attribute: a level-up, a Heart Container, a +health item, ageing. The current value is kept within it (or moves with it when fill is true).',
  refuse: "default(cmd.entityId, '') == '' or default(cmd.attribute, '') == ''",
  effect: [{
    data: 'AttributeState', op: 'upsert', match: { entityId: 'cmd.entityId', attribute: 'cmd.attribute' },
    let: { was: 'default(old.current, default(AttributeDefs[cmd.attribute].default, 0))', top: 'default(old.max, default(AttributeDefs[cmd.attribute].max, 0))',
      next: "max(0, if(default(cmd.to, '') != '', cmd.to, top + default(cmd.by, 0)))",
      cur: 'if(default(cmd.fill, false), min(next, was + max(0, next - top)), min(next, was))' },
    set: { base: 'default(old.base, was)', max: 'next', current: 'cur' },
    emits: [
      { event: 'MaximumChanged', map: { entityId: 'cmd.entityId', attribute: 'cmd.attribute', from: 'top', to: 'next', source: "default(cmd.source, '')" } },
      { event: 'AttributeChanged', map: { entityId: 'cmd.entityId', attribute: 'cmd.attribute', from: 'was', to: 'row.current', source: "default(cmd.source, '')", by: "default(cmd.byWho, default(cmd.source, ''))", change: 'row.current - was' }, if: 'row.current != was' }]
  }]
});
ev('MaximumChanged', ['entityId', 'attribute', 'from', 'to', 'source'], { tags: ['hud'] });
add('attributes', 'handles', ['ChangeMaximum']);
add('attributes', 'emits', ['MaximumChanged']);
fields('EffectDefs', ['changes (current | max: what the attribute change acts on; max raises or lowers the entity\'s own maximum, as a +health item or a curse does; empty: current. v1.3)']);
// An effect that changes a maximum goes through ChangeMaximum (and back again when it reverts).
{
  const ae = cmd('ApplyEffect');
  const main = ae.effect.find((st) => st.data === 'AttributeState' && st.op === 'upsert');
  // a ticking effect (poison, a burn) changes the attribute on each tick, not when it is applied
  main.if = "default(attr, '') != '' and default(EffectDefs[cmd.effectId].changes, 'current') != 'max' and not default(EffectDefs[cmd.effectId].tick, false)";
}
react('attributes', { id: 'effect-max', on: 'EffectApplied', if: { reads: ['EffectDefs'], test: "default(EffectDefs[event.effectId].changes, '') == 'max' and default(EffectDefs[event.effectId].attribute, '') != ''" },
  send: 'ChangeMaximum', map: { entityId: 'event.target', attribute: 'EffectDefs[event.effectId].attribute', by: "if(default(EffectDefs[event.effectId].attributeChange, 'add') == 'subtract', 0 - default(event.magnitude, default(EffectDefs[event.effectId].amount, 0)), default(event.magnitude, default(EffectDefs[event.effectId].amount, 0)))", fill: 'true', source: 'event.effectId' } });
react('attributes', { id: 'effect-max-end', on: 'EffectRemoved', if: { reads: ['EffectDefs'], test: "default(EffectDefs[event.effectId].changes, '') == 'max' and default(EffectDefs[event.effectId].reverts, false) and default(EffectDefs[event.effectId].attribute, '') != ''" },
  send: 'ChangeMaximum', map: { entityId: 'event.target', attribute: 'EffectDefs[event.effectId].attribute', by: "if(default(EffectDefs[event.effectId].attributeChange, 'add') == 'subtract', default(EffectDefs[event.effectId].amount, 0), 0 - default(EffectDefs[event.effectId].amount, 0))", source: 'event.effectId' } });

/* ================================================================ 5. knocked down, revived, killed */
const ATZERO = "default(AttributeDefs[event.attribute].atZero, if(event.attribute == 'health', 'kill', 'none'))";
Object.assign(reaction('attributes', 'zero-health'), {
  if: { reads: ['LifeState'], test: `event.to <= 0 and ((event.from > 0 and ${ATZERO} == 'kill') or (${ATZERO} == 'down' and default(LifeState[event.entityId].downed, false) and default(event.change, event.to - event.from) < 0))` },
  map: { entityId: 'event.entityId', cause: 'event.attribute', by: "default(event.by, default(event.source, ''))" }
});
Object.assign(reaction('attributes', 'zero-knock'), { map: { entityId: 'event.entityId', by: "default(event.by, default(event.source, ''))" } });
evPayload('AttributeChanged', [
  'by (the player or character responsible: whoever used the item, cast the spell or set the trap; empty: the source. v1.3)',
  'change (what was asked for: negative for a hit, even one held at the floor. v1.3)']);
{
  // A hit on a knocked body at 0 is still announced (change < 0), so it kills; healing a knocked body does not.
  const ae = cmd('ApplyEffect');
  payload('ApplyEffect', ['by (who is responsible: the player or character behind an item, trap, bomb or spell; empty: source. v1.3)']);
  const main = ae.effect.find((st) => st.data === 'AttributeState' && st.op === 'upsert');
  main.emits = [{ event: 'AttributeChanged', map: { entityId: 'cmd.target', attribute: 'attr', from: 'was', to: 'row.current', source: "default(cmd.source, '')", by: "default(cmd.by, default(cmd.source, ''))", change: 'raw - was' },
    if: "row.current != was or (raw < was and default(AttributeDefs[attr].atZero, '') == 'down')" }];
  const soakStep = ae.effect.find((st) => st.data === 'AttributeState' && st.op === 'update' && st.let && st.let.soak);
  soakStep.emits[0].map.by = "default(cmd.by, default(cmd.source, ''))";
  ae.effect.find((st) => st.data === 'ActiveEffects' && st.op === 'upsert').set.by = "default(cmd.by, default(cmd.source, ''))";
  fields('ActiveEffects', ['by (who is responsible for it)', 'turnsLeft (for an effect that lasts turns)']);
  line('ApplyEffect', 'by names who is responsible (whoever used the item or cast the spell), and a kill is credited to them; an effect with changes: max raises or lowers the maximum instead; turns effects count down each turn and every effects tick on a timer.');
}
{
  const c = cmd('ChangeAttribute');
  payload('ChangeAttribute', ['byWho (who is responsible; empty: source. v1.3)']);
  const st = c.effect[0];
  st.emits = [{ event: 'AttributeChanged', map: { entityId: 'cmd.entityId', attribute: 'cmd.attribute', from: 'was', to: 'row.current', source: "default(cmd.source, '')", by: "default(cmd.byWho, default(cmd.source, ''))", change: 'raw - was' },
    if: "row.current != was or (raw < was and default(AttributeDefs[cmd.attribute].atZero, '') == 'down')" }];
}
Object.assign(cmd('Revive'), {
  effect: [{ data: 'LifeState', op: 'upsert', match: { entityId: 'cmd.entityId' }, if: 'exists(old.entityId)',
    set: { alive: 'true', downed: 'false' },
    emits: [{ event: 'Revived', map: { entityId: 'cmd.entityId', health: "default(cmd.health, '')" }, if: 'old.alive == false or default(old.downed, false)' }] }]
});
line('Revive', 'also stands up a knocked (downed) entity: Revived is announced, the Downed tag comes off and health comes back as asked.');
cmd('Kill').refuse = "default(cmd.entityId, '') == '' or (exists(LifeState[cmd.entityId]) and LifeState[cmd.entityId].alive == false) or (count(EntityRegistry) > 0 and not exists(EntityRegistry[cmd.entityId]))";
// A spawned entity with attributes is alive from the start, so "every player dead" rules do not fire at spawn.
{
  const sp = cmd('SpawnEntity');
  sp.effect = sp.effect.filter((st) => st.data !== 'LifeState');
  sp.effect.push({ data: 'LifeState', op: 'upsert', match: { entityId: 'prev.entityId' }, if: 'count(keys(default(EntityDefs[cmd.defId].startAttributes, []))) > 0 and not exists(old.entityId)', set: { alive: 'true', downed: 'false' } });
  payload('SpawnEntity', ['scope (how long this entity lives: match, run, saved; empty: EntityRegistry\'s own lifetime, round. v1.3)']);
  sp.effect[0].set.scope = "default(cmd.scope, '')";
  line('SpawnEntity', 'an entity with attributes starts with a LifeState row (alive); scope keeps an entity past the end of a round (a village, the protagonist, a bloodstain). A player\'s entity that holds saved data is kept anyway.');
}
fields('EntityRegistry', ['scope (how long this entity lives; empty: round. v1.3)']);

/* ================================================================ 6. time: multi-day skips, ticking effects, the wall clock, timer names */
cmd('AdvanceTime').effect[0].emits = [
  { event: 'TimeAdvanced', map: { minutes: 'cmd.minutes', timeOfDay: 'row.timeOfDay', day: 'row.day', reason: "default(cmd.reason, '')" } },
  { event: 'DayStarted', forEach: 'range(default(old.day, 1) + 1, row.day)', map: { day: 'item' }, if: 'over > 0' }];
line('AdvanceTime', 'a skip of several days announces DayStarted once for each day, so crops, upkeep and resets happen every day.');
fields('EffectDefs', [
  'turns (how many turns a turns effect lasts; it counts down at the end of the holder\'s turn; empty: until something removes it. v1.3)',
  'tick (true: the attribute change happens again each turn, or every "every" seconds: poison, burn, regeneration. v1.3)',
  'every (seconds between ticks for a timed effect that ticks. v1.3)']);
{
  const ae = cmd('ApplyEffect');
  const row = ae.effect.find((st) => st.data === 'ActiveEffects' && st.op === 'upsert');
  row.set.turnsLeft = "if(default(EffectDefs[cmd.effectId].duration, '') == 'turns' and default(EffectDefs[cmd.effectId].turns, '') != '', EffectDefs[cmd.effectId].turns, default(old.turnsLeft, ''))";
  // the repeating tick timer for a timed effect that ticks
  ae.effect = ae.effect.filter((st) => !(st.data === 'Timers' && st.match && st.match.name === "'tick:' + cmd.effectId"));
  const evt = ae.effect.findIndex((st) => st.data === 'Timers'); // before the end timer, so the last tick lands before it ends
  ae.effect.splice(evt, 0, { data: 'Timers', op: 'upsert', match: { name: "'tick:' + cmd.effectId", for: 'cmd.target' },
    if: "default(EffectDefs[cmd.effectId].tick, false) and default(EffectDefs[cmd.effectId].every, 0) > 0 and default(EffectDefs[cmd.effectId].duration, 'seconds') != 'instant'",
    set: { endsAt: `${NOW} + EffectDefs[cmd.effectId].every`, data: 'cmd.effectId', paused: 'false', clock: "'game'", every: 'EffectDefs[cmd.effectId].every', scope: "''" } });
}
{
  const re = cmd('RemoveEffect');
  re.effect = re.effect.filter((st) => !(st.data === 'Timers'));
  re.effect.push({ data: 'Timers', op: 'remove', match: { name: "'tick:' + cmd.effectId", for: 'cmd.target' } });
  re.effect.push({ data: 'Timers', op: 'remove', match: { name: "'effect:' + cmd.effectId", for: 'cmd.target' } });
  re.line = 'v1.2: undoes the change of an effect with reverts. v1.3: stops its tick and end timers.';
}
upsert('commands', {
  id: 'TickEffects', payload: ['holder (a player: the effects on them and on what they own; empty: every effect)'],
  line: 'v1.3: one turn passes for the effects on a holder: each turns effect counts down (and goes at 0), and each effect with tick changes its attribute again. Sent by the attributes system at the end of a turn.',
  effect: [{ data: 'ActiveEffects', op: 'update',
    forEach: "if(default(cmd.holder, '') == '', default(ActiveEffects, []), whereIn(ActiveEffects, 'target', concat([cmd.holder], default(Players[cmd.holder].entityId, []), where(EntityRegistry, 'owner', cmd.holder).entityId)))",
    match: { effectId: 'item.effectId', target: 'item.target' },
    let: { turns: "default(EffectDefs[item.effectId].duration, '') == 'turns' and default(EffectDefs[item.effectId].turns, '') != ''" },
    set: { turnsLeft: "if(turns, default(old.turnsLeft, EffectDefs[item.effectId].turns) - 1, default(old.turnsLeft, ''))" },
    emits: [{ event: 'EffectTicked', map: { effectId: 'item.effectId', target: 'item.target', source: "default(item.source, '')", by: "default(item.by, default(item.source, ''))", magnitude: "default(item.magnitude, '')", turnsLeft: 'row.turnsLeft' } }] }]
});
ev('EffectTicked', ['effectId', 'target', 'source', 'by', 'magnitude', 'turnsLeft (what is left for a turns effect)']);
add('attributes', 'handles', ['TickEffects']);
add('attributes', 'emits', ['EffectTicked']);
const TICK_BY = "if(default(EffectDefs[event.effectId].attributeChange, 'add') == 'subtract', 0 - default(event.magnitude, default(EffectDefs[event.effectId].amount, 0)), default(event.magnitude, default(EffectDefs[event.effectId].amount, 0)))";
react('attributes', { id: 'turn-effects', on: 'TurnEnded', if: { reads: ['ActiveEffects'], test: 'count(ActiveEffects) > 0' }, send: 'TickEffects', map: { holder: "default(event.playerId, '')" } });
react('attributes', { id: 'tick-change', on: 'EffectTicked', if: { reads: ['EffectDefs'], test: "default(EffectDefs[event.effectId].tick, false) and default(EffectDefs[event.effectId].attribute, '') != ''" },
  send: 'ChangeAttribute', map: { entityId: 'event.target', attribute: 'EffectDefs[event.effectId].attribute', by: TICK_BY, source: 'event.effectId', byWho: 'event.by' } });
react('attributes', { id: 'turns-over', on: 'EffectTicked', if: { reads: [], test: "event.turnsLeft != '' and event.turnsLeft <= 0" }, send: 'RemoveEffect', map: { effectId: 'event.effectId', target: 'event.target' } });
react('attributes', { id: 'tick-timer', on: 'TimerExpired', if: { reads: ['ActiveEffects'], test: "startsWith(event.name, 'tick:') and exists(ActiveEffects[event.data][event.for]) and default(EffectDefs[event.data].attribute, '') != ''" },
  send: 'ChangeAttribute', map: { entityId: 'event.for', attribute: 'EffectDefs[event.data].attribute',
    by: "if(default(EffectDefs[event.data].attributeChange, 'add') == 'subtract', 0 - default(ActiveEffects[event.data][event.for].magnitude, default(EffectDefs[event.data].amount, 0)), default(ActiveEffects[event.data][event.for].magnitude, default(EffectDefs[event.data].amount, 0)))",
    source: 'event.data', byWho: "default(ActiveEffects[event.data][event.for].by, '')" } });
// The wall clock: real-world seconds, given by the device or server each session, so time away is never negative.
fields('ClockState', ['wallNow (real-world time in seconds, from the machine or server clock; carries on across sessions, unlike realNow. A wait moves it too. v1.3)']);
upsert('commands', { id: 'SetWallClock', payload: ['seconds (the real-world time now)'], line: 'v1.3: the game is told the real-world time at the start of a session (and whenever it likes); offline time and real-world resets read it.',
  effect: [{ data: 'ClockState', op: 'upsert', match: {}, set: { wallNow: 'cmd.seconds' } }] });
add('clock', 'handles', ['SetWallClock']);
const WALL = 'default(ClockState.wallNow, default(ClockState.realNow, 0))';
{
  const ps = cmd('PlayerSeen');
  ps.effect[0].set.lastSeen = WALL;
  ps.effect[0].emits[0].map.seconds = `max(0, ${WALL} - default(old.lastSeen, ${WALL}))`;
  line('PlayerSeen', 'time away is measured on the wall clock (ClockState.wallNow), which carries on across sessions, and is never negative.');
  const sr = cmd('StartResets');
  sr.effect[0].set.endsAt = `${WALL} + item.everySeconds - if(default(item.atSecond, '') != '', (${WALL} - item.atSecond) % item.everySeconds, 0)`;
  sr.effect[0].set.clock = "if(exists(ClockState.wallNow), 'wall', 'real')";
  fields('ResetDefs', ['atSecond (a moment the reset happens, in wall-clock seconds: resets then fall on that time of day, such as 5:00 AM. v1.3)']);
  line('StartResets', 'resets run on the wall clock when the game has one, and fall at ResetDefs.atSecond (5:00 AM) rather than a day after the session began.');
}
fields('Timers', ['clock (game: scaled and paused with the game; real: real time since the match began; wall: the real-world clock, ClockState.wallNow, for resets and timers that run while the game is closed)']);
// A timer is one per name and holder: two "for" values keep two timers; the same name with no holder is one timer.
cmd('StartTimer').effect[0].set.endsAt = "if(cmd.clock == 'real', default(ClockState.realNow, 0), if(cmd.clock == 'wall', default(ClockState.wallNow, default(ClockState.realNow, 0)), default(ClockState.now, 0))) + cmd.seconds";
line('StartTimer', 'clock may be wall (the real-world clock). A timer is one per name and holder ("for"): give each its own holder to run two of the same name.');

/* ================================================================ 7. ending a scope keeps what outlives it */
// (check.js) An entity that holds saved data, or was spawned with a longer scope, is kept when a round ends, with all
// its rows. Players' controlled characters follow EntityRegistry's per-holder lifetime (lifetimeBy) as before.

/* ================================================================ 8. kills by items are credited to whoever used them */
Object.assign(reaction('inventory', 'use-effect'), {
  map: { effectId: 'ItemDefs[event.itemId].useEffect', target: "if(default(event.target, '') != '', event.target, default(Players[event.containerId].entityId, event.containerId))", source: 'event.itemId', by: 'default(Players[event.containerId].entityId, event.containerId)' }
});
evPayload('Died', ['by (who is credited: the character or player behind the hit, the item or the spell)']);

/* ================================================================ 9. ability and card effects apply; research and vehicles work */
// Only for abilities that say so: most real-time games apply an ability's effects when its hit lands (a game link on Hit
// with the damage worked out), and applying them at activation as well would count them twice.
react('abilities', { id: 'apply-effects', on: 'AbilityActivated', if: { reads: ['AbilityDefs'], test: "default(AbilityDefs[event.abilityId].appliesOn, '') == 'activate' and count(default(AbilityDefs[event.abilityId].effects, [])) > 0" },
  forEach: 'default(AbilityDefs[event.abilityId].effects, [])', send: 'ApplyEffect',
  map: { effectId: 'default(item.effectId, item)', target: "if(default(item.target, '') == 'self' or default(event.target, '') == '', event.entityId, event.target)", source: 'event.abilityId', by: 'event.entityId', magnitude: "default(item.magnitude, '')" } });
cmd('ActivateAbility').line = `${cmd('ActivateAbility').line.replace(/ v1\.3:.*$/, '')} v1.3: an ability with appliesOn activate has its AbilityDefs.effects applied by the abilities system (each to the target, or the user for "self" or no target).`;
fields('AbilityDefs', [
  'effects (effect ids, or { effectId, target: self, magnitude }. v1.3)',
  'appliesOn (activate: the abilities system applies its effects as soon as it activates: a heal, a buff, a tab-target spell, a card-like skill | hit: the game applies them when the hit lands, with the damage it works out; empty: hit. v1.3)']);
// Only when the game says so (GameRules.cardsResolve): card games laid out before v1.3 pay and resolve in their own links.
fields('GameRules', ['cardsResolve (true: playing a card pays its cost from cardCost and applies CardDefs.effects; empty: the game\'s own links do. v1.3)']);
react('cards', { id: 'pay', on: 'CardPlayed', if: { reads: ['GameRules', 'CardDefs'], test: "default(GameRules.cardsResolve, false) and default(GameRules.cardCost, '') != '' and default(CardDefs[event.cardId].cost, 0) > 0 and exists(AttributeState[default(Players[event.playerId].entityId, event.playerId)][GameRules.cardCost])" },
  send: 'ChangeAttribute', map: { entityId: 'default(Players[event.playerId].entityId, event.playerId)', attribute: 'GameRules.cardCost', by: '0 - CardDefs[event.cardId].cost', source: 'event.cardId' } });
react('cards', { id: 'pay-currency', on: 'CardPlayed', if: { reads: ['GameRules', 'CardDefs'], test: "default(GameRules.cardsResolve, false) and default(GameRules.cardCost, '') != '' and default(CardDefs[event.cardId].cost, 0) > 0 and not exists(AttributeState[default(Players[event.playerId].entityId, event.playerId)][GameRules.cardCost])" },
  send: 'SpendCurrency', map: { playerId: 'event.playerId', currency: 'GameRules.cardCost', amount: 'CardDefs[event.cardId].cost' } });
react('cards', { id: 'card-effects', on: 'CardPlayed', if: { reads: ['CardDefs', 'GameRules'], test: 'default(GameRules.cardsResolve, false) and count(default(CardDefs[event.cardId].effects, [])) > 0' },
  forEach: 'default(CardDefs[event.cardId].effects, [])', send: 'ApplyEffect',
  map: { effectId: 'default(item.effectId, item)', target: "if(default(item.target, '') == 'self' or default(event.target, '') == '', default(Players[event.playerId].entityId, event.playerId), event.target)", source: 'event.cardId', by: 'default(Players[event.playerId].entityId, event.playerId)', magnitude: "default(item.magnitude, '')" } });
cmd('PlayCard').line = `${cmd('PlayCard').line.replace(/ v1\.3:.*$/, '')} v1.3: with GameRules.cardsResolve the cards system pays the cost (from the attribute or currency GameRules.cardCost names) and applies CardDefs.effects.`;
// research: a team works through TechDefs one at a time.
fields('ResearchState', ['team', 'queue (techs waiting)', 'current (being researched)', 'progress', 'done (finished techs)']);
data('ResearchState').key = ['team'];
fields('TechDefs', ['requires (techs that must be done first)', 'cost (points it takes)', 'unlocks (unlock ids granted when it is done)']);
payload('QueueResearch', ['team', 'techId']);
payload('FeedResearch', ['team', 'amount (research points: science per turn, beakers, items fed)', 'items']);
Object.assign(cmd('QueueResearch'), {
  refuse: "not exists(TechDefs[cmd.techId]) or has(default(ResearchState[cmd.team].done, []), cmd.techId) or cmd.techId == default(ResearchState[cmd.team].current, '') or has(default(ResearchState[cmd.team].queue, []), cmd.techId) or count(without(default(TechDefs[cmd.techId].requires, []), concat(default(ResearchState[cmd.team].done, []), default(ResearchState[cmd.team].queue, []), [default(ResearchState[cmd.team].current, '')]))) > 0",
  effect: [{ data: 'ResearchState', op: 'upsert', match: { team: 'cmd.team' },
    let: { busy: "default(old.current, '') != ''" },
    set: { current: 'if(busy, old.current, cmd.techId)', queue: 'if(busy, append(default(old.queue, []), cmd.techId), default(old.queue, []))', progress: 'default(old.progress, 0)', done: 'default(old.done, [])' },
    emits: [{ event: 'ResearchQueued', map: { team: 'cmd.team', techId: 'cmd.techId', current: 'row.current' } }] }]
});
cmd('QueueResearch').line = 'v1.3: puts a tech in the team\'s research (refused if unknown, done, already queued, or its requirements are neither done nor queued). The first one starts at once.';
Object.assign(cmd('FeedResearch'), {
  refuse: "default(cmd.amount, 0) < 0",
  effect: [{ data: 'ResearchState', op: 'update', match: { team: 'cmd.team' }, if: "default(old.current, '') != ''",
    let: { cost: 'max(1, default(TechDefs[old.current].cost, 1))', p: 'default(old.progress, 0) + default(cmd.amount, 0)', done: 'p >= cost' },
    set: { progress: 'if(done, p - cost, p)', current: "if(done, default(first(default(old.queue, [])), ''), old.current)", queue: 'if(done, drop(default(old.queue, []), 1), default(old.queue, []))', done: 'if(done, append(default(old.done, []), old.current), default(old.done, []))' },
    emits: [{ event: 'ResearchCompleted', map: { team: 'cmd.team', techId: 'old.current' }, if: 'done' }] }]
});
cmd('FeedResearch').line = 'v1.3: adds research points to the current tech; when they reach its cost it is done (ResearchCompleted), the next queued tech starts and the overflow carries over.';
ev('ResearchQueued', ['team', 'techId', 'current'], { tags: ['menu'] });
add('research', 'emits', ['ResearchQueued', 'ResearchCompleted']);
react('research', { id: 'unlocks', on: 'ResearchCompleted', if: { reads: ['TechDefs'], test: 'count(default(TechDefs[event.techId].unlocks, [])) > 0' },
  forEach: 'default(TechDefs[event.techId].unlocks, [])', send: 'GrantUnlock', map: { playerId: 'event.team', unlockId: 'item', for: 'event.team' } });
// vehicles: who is aboard, and the crew dies with the vehicle.
fields('VehicleState', ['entityId', 'driver (a player)', 'passengers (players)', 'seats (how many may board; empty: no limit)']);
fields('VehicleDefs', ['seats (driver included)']);
Object.assign(cmd('EnterVehicle'), {
  refuse: "(count(EntityRegistry) > 0 and not exists(EntityRegistry[cmd.entityId])) or count(where(VehicleState, 'driver', cmd.playerId)) > 0 or count(whereHas(VehicleState, 'passengers', cmd.playerId)) > 0 or (default(VehicleDefs[EntityRegistry[cmd.entityId].defId].seats, 0) > 0 and (if(default(VehicleState[cmd.entityId].driver, '') != '', 1, 0) + count(default(VehicleState[cmd.entityId].passengers, []))) >= VehicleDefs[EntityRegistry[cmd.entityId].defId].seats)",
  effect: [{ data: 'VehicleState', op: 'upsert', match: { entityId: 'cmd.entityId' },
    let: { drives: "default(old.driver, '') == ''" },
    set: { driver: 'if(drives, cmd.playerId, old.driver)', passengers: 'if(drives, default(old.passengers, []), append(default(old.passengers, []), cmd.playerId))' },
    emits: [{ event: 'VehicleEntered', map: { playerId: 'cmd.playerId', entityId: 'cmd.entityId', seat: "if(drives, 'driver', 'passenger')" } }] }]
});
Object.assign(cmd('ExitVehicle'), {
  effect: [{ data: 'VehicleState', op: 'update', forEach: "concat(where(VehicleState, 'driver', cmd.playerId).entityId, whereHas(VehicleState, 'passengers', cmd.playerId).entityId)",
    match: { entityId: 'item' },
    set: { driver: "if(old.driver == cmd.playerId, '', old.driver)", passengers: 'removeFrom(default(old.passengers, []), cmd.playerId)' },
    emits: [{ event: 'VehicleExited', map: { playerId: 'cmd.playerId', entityId: 'item' } }] }]
});
ev('VehicleEntered', ['playerId', 'entityId', 'seat (driver | passenger)']);
ev('VehicleExited', ['playerId', 'entityId']);
add('vehicles', 'emits', ['VehicleEntered', 'VehicleExited']);
add('vehicles', 'reads', ['EntityRegistry', 'VehicleDefs', 'Players']);
react('vehicles', { id: 'crew-lost', on: 'Died', if: { reads: ['VehicleState'], test: 'exists(VehicleState[event.entityId])' },
  forEach: "concat(if(default(VehicleState[event.entityId].driver, '') != '', [VehicleState[event.entityId].driver], []), default(VehicleState[event.entityId].passengers, []))",
  send: 'Kill', map: { entityId: 'default(Players[item].entityId, item)', cause: "'vehicle'", by: 'event.by' } });
cmd('EnterVehicle').line = 'v1.3: boards a vehicle: the first aboard drives, the rest ride (refused when full or already aboard). Everyone aboard dies with it.';

/* ================================================================ 10. rewards for the party; lockouts opt in */
{
  const c = cmd('AssignObjectives');
  const st = c.effect[0];
  st.forEach = "pairs(if(cmd.playerId == 'all', Players.playerId, [cmd.playerId]), without(whereHas(ObjectiveDefs, 'lists', cmd.listId).objectiveId, where(whereHas(ObjectiveDefs, 'lists', cmd.listId), 'perPlayer', false).objectiveId))";
  c.effect = [st, { data: 'ObjectiveState', op: 'upsert', forEach: "where(whereHas(ObjectiveDefs, 'lists', cmd.listId), 'perPlayer', false).objectiveId",
    match: { playerId: "''", objectiveId: 'item' }, set: { count: '0', done: 'false', fake: 'false' },
    emits: [{ event: 'ObjectiveUpdated', map: { objectiveId: 'item', count: '0', playerId: "''" } }] }];
  c.line = 'v1.3: an objective with perPlayer false is dealt once, shared (playerId empty), so one completion counts for everyone.';
}
// Progress on a shared objective goes to the shared row, whoever made it (once AssignObjectives has dealt that row;
// a game that never deals objectives keeps the row of whoever is named). The event still names who made the progress.
const WHO = "if(default(ObjectiveDefs[cmd.objectiveId].perPlayer, true) == false and exists(ObjectiveState[''][cmd.objectiveId]), '', default(cmd.playerId, ''))";
['AdvanceObjective', 'CompleteObjective'].forEach((id) => {
  const st = cmd(id).effect[0];
  st.match.playerId = WHO;
  st.emits.forEach((e) => { if (e.map.playerId) e.map.playerId = "if(row.playerId == '', default(cmd.playerId, ''), row.playerId)"; });
  line(id, 'an objective with perPlayer false keeps one shared row: progress from any player goes to it.');
});
fields('Instances', ['lockout (true: clearing it locks its players out of that level until the weekly reset, as MMO raids do; empty: no lockout. v1.3)']);
payload('CreateInstance', ['lockout (true: clearing it locks its players out until the weekly reset)']);
cmd('CreateInstance').effect[0].set.lockout = 'default(cmd.lockout, false)';
reaction('instances', 'lockout').if.test = "default(event.instanceId, '') != '' and exists(Instances[event.instanceId]) and default(Instances[event.instanceId].lockout, false)";

/* ================================================================ 11. (check.js) warnings for duplicate link ids and links that repeat a reaction */

/* ================================================================ 12. saves hold something */
// SaveWorld takes a snapshot of the data kept between sessions (or of everything, for a checkpoint) into WorldSave;
// LoadWorld puts it back. The dry run does the copying (op snapshot and restore in check.js).
fields('WorldSave', ['snapshot (the saved rows, by data: what LoadWorld puts back)', 'what (saved: the data kept between sessions | all: a checkpoint of everything that is not content)']);
data('WorldSave').key = ['slot'];
payload('SaveWorld', ['slot (empty: auto)', 'what (saved | all; empty: saved)']);
payload('LoadWorld', ['slot (empty: auto)']);
Object.assign(cmd('SaveWorld'), {
  line: 'v1.3: saves the data kept between sessions (what: all saves a full checkpoint) into a slot; LoadWorld puts it back.',
  effect: [{ op: 'snapshot', data: 'WorldSave', slot: "default(cmd.slot, 'auto')", what: "default(cmd.what, 'saved')", emits: [{ event: 'Saved', map: { playerId: "''" } }] }]
});
Object.assign(cmd('LoadWorld'), {
  line: 'v1.3: puts back what a slot holds (refused when the slot is empty): data it saved are replaced by the saved rows.',
  refuse: "not exists(WorldSave[default(cmd.slot, 'auto')])",
  effect: [{ op: 'restore', data: 'WorldSave', slot: "default(cmd.slot, 'auto')", emits: [{ event: 'WorldLoaded', map: { slot: "default(cmd.slot, 'auto')", version: "''" } }] }]
});
Object.assign(cmd('SaveNow'), {
  line: 'v1.3: an autosave: the same as SaveWorld into the auto slot.',
  effect: [{ op: 'snapshot', data: 'WorldSave', slot: "'auto'", what: "'saved'", emits: [{ event: 'Saved', map: { playerId: "default(cmd.playerId, '')" } }] }]
});
upsert('commands', { id: 'DeleteSave', payload: ['slot (empty: auto)'], line: 'v1.3: deletes a save (permadeath, Ironman and Honour modes delete the save on a wipe).',
  effect: [{ data: 'WorldSave', op: 'remove', match: { slot: "default(cmd.slot, 'auto')" } }] });
add('save', 'handles', ['DeleteSave']);
add('save', 'emits', ['Saved', 'WorldLoaded']);
// Systems whose data a campaign needs to save can now be saved.
['clock', 'players', 'squads', 'zones', 'turns', 'win', 'timeline'].forEach((id) => { const s = a.systems.find((x) => x.id === id); if (s) add(id, 'implements', ['serializable']); });

/* ================================================================ dialogue: conditions, once-only choices, checks that branch */
{
  const c = cmd('ChooseLine');
  const CH = 'first(where(default(DialogueDefs[Conversations[cmd.playerId].nodeId].choices, []), \'choiceId\', cmd.choice))';
  c.refuse = `not exists(Conversations[cmd.playerId]) or count(where(default(DialogueDefs[Conversations[cmd.playerId].nodeId].choices, []), 'choiceId', cmd.choice)) == 0 or not holds(default(${CH}.if, 'true')) or (default(${CH}.once, false) and has(default(Conversations[cmd.playerId].chosen, []), cmd.choice))`;
  const st = c.effect[0];
  st.set = { nodeId: "if(default(ch.checkId, '') != '' and (default(ch.pass, '') != '' or default(ch.fail, '') != ''), old.nodeId, default(ch.next, ''))",
    history: 'append(default(old.history, []), cmd.choice)', chosen: 'addTo(default(old.chosen, []), cmd.choice)',
    waiting: "if(default(ch.checkId, '') != '' and (default(ch.pass, '') != '' or default(ch.fail, '') != ''), cmd.choice, '')" };
  st.emits = st.emits.map((e) => (e.event === 'DialogueLine' ? { ...e, if: "row.nodeId != '' and row.waiting == ''" } : e.event === 'DialogueEnded' ? { ...e, if: "row.nodeId == '' and row.waiting == ''" } : e));
  c.line = 'v1.2: picks one of the current line\'s choices. v1.3: refused when the choice\'s if does not hold or a once choice was already picked; a choice with a check and pass/fail lines waits for the roll and goes to the line for the result.';
}
fields('Conversations', ['chosen (choices already picked, for once-only choices)', 'waiting (the choice whose check is being rolled)']);
fields('DialogueDefs', ['choices (the lines the player may pick: [{ choiceId, next, if (an expression over WorldFlags and the rest: the choice is refused when it does not hold), once (true: only once), setsFlag, value, checkId, pass, fail (the next line when the check passes or fails), minutes }])']);
upsert('commands', { id: 'GoToLine', payload: ['playerId', 'nodeId (empty: the conversation ends)'], line: 'v1.3: moves a conversation to a line (after a check, or from a game link).',
  refuse: 'not exists(Conversations[cmd.playerId])',
  effect: [{ data: 'Conversations', op: 'update', match: { playerId: 'cmd.playerId' }, set: { nodeId: "default(cmd.nodeId, '')", waiting: "''", history: "append(default(old.history, []), default(cmd.nodeId, ''))" },
    emits: [{ event: 'DialogueLine', map: { playerId: 'cmd.playerId', nodeId: 'row.nodeId' }, if: "row.nodeId != ''" }, { event: 'DialogueEnded', map: { playerId: 'cmd.playerId', nodeId: 'old.nodeId' }, if: "row.nodeId == ''" }] }] });
add('dialogue', 'handles', ['GoToLine']);
add('dialogue', 'reads', ['CheckDefs']);
react('dialogue', { id: 'check-branch', on: 'CheckRolled', if: { reads: ['Conversations'], test: "default(Conversations[event.playerId].waiting, '') != ''" },
  send: 'GoToLine', map: { playerId: 'event.playerId',
    nodeId: "if(event.passed, default(first(where(default(DialogueDefs[Conversations[event.playerId].nodeId].choices, []), 'choiceId', Conversations[event.playerId].waiting)).pass, ''), default(first(where(default(DialogueDefs[Conversations[event.playerId].nodeId].choices, []), 'choiceId', Conversations[event.playerId].waiting)).fail, ''))" } });

/* ================================================================ effect tags: overlapping effects and a shared tag */
reaction('tags', 'effect-tags-end').if = { reads: ['EffectDefs', 'ActiveEffects'],
  test: "count(default(EffectDefs[event.effectId].grantsTags, [])) > 0 and count(whereHas(whereIn(EffectDefs, 'effectId', where(ActiveEffects, 'target', event.target).effectId), 'grantsTags', item)) == 0" };

/* ================================================================ AI can take its own turn */
maySend('ai', ['EndTurn', 'Enqueue', 'PlaceStructure', 'PlayCard', 'QueueResearch', 'DriveIntent', 'ChooseAction', 'Purchase', 'MoveUnit']
  .filter((id) => a.commands.some((c) => c.id === id)));
sys('ai').purpose = `${(sys('ai').purpose || '').replace(/ v1\.3:.*$/, '')} v1.3: an AI player may take a whole turn as a player would: build, queue, research, play a card, drive and end its turn.`;

/* ================================================================ check and write */
const ids = (k) => new Set(a[k].map((x) => x.id));
const cmds = ids('commands');
a.systems.forEach((s) => (s.handles || []).forEach((h) => { if (!cmds.has(h)) throw new Error(`${s.id} handles ${h}, which does not exist`); }));
fs.writeFileSync(file, `${JSON.stringify(a, null, 2)}\n`);
console.log(`core.json is now ${a.version}: ${a.modules.length} modules, ${a.systems.length} systems, ${a.commands.length} commands, ${a.events.length} events, ${a.data.length} data.`);
