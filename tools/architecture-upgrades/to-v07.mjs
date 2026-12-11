// Turns core.json v0.6 into v0.7. Run once.
import fs from 'node:fs';
const P = new URL('../../public/data/architecture/core.json', import.meta.url);
const a = JSON.parse(fs.readFileSync(P, 'utf8'));
if (a.version !== '0.6.0-draft') throw new Error(`expected v0.6, found ${a.version}`);
const S = (id) => { const s = a.systems.find((x) => x.id === id); if (!s) throw new Error(id); return s; };
const D = (id) => { const d = a.data.find((x) => x.id === id); if (!d) throw new Error(id); return d; };
const M = (id) => { const m = a.modules.find((x) => x.id === id); if (!m) throw new Error(id); return m; };
const C = (id) => { const c = a.commands.find((x) => x.id === id); if (!c) throw new Error(id); return c; };
const E = (id) => { const e = a.events.find((x) => x.id === id); if (!e) throw new Error(id); return e; };
const arr = (o, k) => (o[k] ||= []);
const add = (o, k, ...xs) => { const l = arr(o, k); xs.forEach((x) => { if (!l.some((y) => (y.id || y) === (x.id || x))) l.push(x); }); };
const sys = (s) => a.systems.splice(a.systems.findIndex((x) => x.layer === 'presentation'), 0, s);
const mod = (before, m) => a.modules.splice(a.modules.findIndex((x) => x.id === before), 0, m);
const cmd = (id, payload, extra = {}) => a.commands.push({ id, payload, ...extra });
const ev = (id, payload, tags) => a.events.push({ id, payload, ...(tags ? { tags } : {}) });
const data = (d) => a.data.push(d);
const content = (d) => { data({ lifetime: 'content', authority: 'replicated', keyedBy: 'game', ...d }); add(S('content'), 'owns', d.id); };
const link = (m, id, on, send, line, extra = {}) => add(M(m), 'links', { id: `${m}.${id}`, on, send, line, ...extra });
const field = (d, ...fs) => { D(d).fields = [...D(d).fields, ...fs]; };

a.version = '0.7.0-draft';
a._note = a._note.replace('DRAFT v0.6', 'DRAFT v0.7');

/* ---------- 1. the expression language, the frame model, scenarios ---------- */
a.linkFormat._note = 'The shape of one link in a game file. The checker parses every expression and checks every field it reads; a game\'s scenarios play sample events through its links (a dry run).';
a.linkFormat.expressions = {
  line: 'One small language for if.test, map and expr. No loops, no assignment: an expression always finishes.',
  reads: ['event.<field>: a field of the event that fired the link', 'row.<field>: the current row when the link has forEach', 'Data.<field>: a piece of data with one row', 'Data[key].<field>: the row whose first field is key; Data[k1][k2] narrows by the second field (Tallies[playerId][\'level\'].value)'],
  operators: ['+ - * / %', '== != < <= > >=', 'and or not', 'x in [list]'],
  functions: ['count(x)', 'sum(x)', 'min(..)', 'max(..)', 'floor(x)', 'ceil(x)', 'round(x)', 'abs(x)', 'if(cond, a, b)', 'random()', 'has(list, x)', 'exists(x)', 'startsWith(text, prefix)', 'hasTag(entityId, \'Tag\')']
};
a.linkFormat.frame = 'Links run in the triggers phase of the frame the event happens in. The commands they send are handled at once, before the next phase, so a rule in a later phase (scoring, win) already sees their effect in the same frame. Links on one event run in their order, then file order.';
a.linkFormat.scenarios = 'A game file may carry "scenarios": [{ "name", "state": { "<Data>": [rows] }, "events": [{ "id", "payload" }], "expect": [{ "send", "fields" }], "exact" }]. The checker plays the events through the links and checks the expected commands come out, in order.';
// Events carry the value before as well as after, so a link can work out the change.
E('TallyChanged').payload = ['for', 'name', 'value', 'previous'];
E('NewBest').payload = ['for', 'name', 'best', 'previousBest'];
E('ScoreChanged').payload = ['who', 'points', 'previous'];
E('CurrencyChanged').payload = ['playerId', 'currency', 'amount', 'previous'];
E('TimerExpired').payload = ['name', 'for (the entity or player it was started for)', 'data (whatever the starter attached)'];
C('StartTimer').payload = ['name', 'seconds', 'for', 'data'];

/* ---------- 2. encounters drawn from pools; multi-wave; difficulty ---------- */
const en = S('encounters');
add(en, 'reads', 'EncounterPools');
add(en, 'readsIf', 'Difficulty');
add(en, 'uses', 'random');
en.purpose = 'Starts an encounter: a named one, or one drawn from a pool weighted by the run\'s act, biome, depth and difficulty, without repeating recent ones. An encounter has one or more groups that come in turn (the second when the first is cleared), and says when it is cleared or lost.';
C('StartEncounter').payload = ['encounterId or poolId', 'depth'];
D('EncounterDefs').fields = ['encounterId', 'groups (one or more, in turn: entity defs)', 'kind (normal | elite | boss | event)', 'tags (act, biome)', 'rewardPool'];
content({ id: 'EncounterPools', fields: ['poolId', 'entries (encounterId, weight, minDepth, maxDepth, tags)', 'noRepeat'] });
add(D('EncounterState'), 'fields', 'group');
ev('EncounterGroupCleared', ['encounterId', 'group'], ['progress', 'trigger']);
add(en, 'emits', 'EncounterGroupCleared');
mod('waves', { id: 'difficulty', name: 'Difficulty', group: 'Rules', requires: [], needs: [], line: 'A difficulty players choose before a run (heat, ascension, pact): modifiers that change numbers, encounters and rewards.' });
sys({ id: 'difficulty', name: 'Difficulty', layer: 'systems', pattern: 'Modifier set', instance: 'game', role: 'rules-authority', phase: 'commands', when: ['difficulty'],
  purpose: 'The modifiers chosen for this run, each with a rank, and the total. Other rules read it: encounter pools, enemy numbers through effects, rewards through the payout rule.',
  owns: ['Difficulty'], reads: ['DifficultyDefs'], handles: ['SetModifier'], emits: ['DifficultyChanged'], implements: ['resettable', 'serializable'] });
data({ id: 'Difficulty', lifetime: 'run', authority: 'replicated', keyedBy: 'game', fields: ['level', 'modifiers (id, rank)', 'total'], tags: ['hud', 'menu'] });
content({ id: 'DifficultyDefs', fields: ['modifierId', 'ranks', 'costPerRank', 'effect (an effect on enemies, an encounter tag, a rule change)'] });
cmd('SetModifier', ['modifierId', 'rank'], { tags: ['choice'] });
ev('DifficultyChanged', ['total'], ['menu', 'trigger']);

/* ---------- 3. things nothing delivered ---------- */
const ent = S('entities');
add(ent, 'sends', { id: 'AddItem', optional: true }, { id: 'AddCard', optional: true }, { id: 'GrantAbility', optional: true }, { id: 'ApplyEffect', optional: true });
ent.purpose += ' On spawn it hands out the start loadout in the entity\'s definition (items, cards, abilities, effects).';
const dl = S('dialogue');
dl.sends = [{ id: 'SetFlag', optional: true }];
dl.sendsAny = ['dialogue'];
dl.purpose += ' A line or choice can send commands written in the dialogue table (give an item, start a fight, change affinity).';
field('DialogueDefs', 'sends (commands a line or choice sends, with fields)');
['AddItem', 'RemoveItem', 'GrantCurrency', 'SpendCurrency', 'StartEncounter', 'MakeOffer', 'ApplyEffect', 'AddCard', 'RemoveCard', 'AdjustAffinity', 'GrantUnlock', 'SetFlag'].forEach((c) => { const x = a.commands.find((y) => y.id === c); if (x) add(x, 'tags', 'dialogue'); });
const pg = S('procgen');
pg.ticks = true;
add(pg, 'readsIf', 'Motion', 'EntityRegistry');
pg.purpose += ' In a chunked world it watches where players are and generates the chunks near them before they arrive.';
field('GenDefs', 'chunkSize', 'generateAhead (chunks around each player)', 'resources (ore and amounts per tile type)');
const lv = S('levels');
add(lv, 'handles', 'ExitLevel');
add(lv, 'emits', 'LevelExited');
cmd('ExitLevel', ['playerId', 'by (door or route id)'], { tags: ['choice'] });
ev('LevelExited', ['playerId', 'levelId', 'by'], ['progress', 'trigger']);
field('ShopDefs', 'requires (unlocks or other offers bought first)');
D('ShopStock').lifetimeBy = { restock: 'round', never: 'saved' };
add(S('shop'), 'implements', 'serializable');
D('Tallies').fields = ['for (a player, a team or the game)', 'name', 'key (an extra key: a chapter, a level)', 'value', 'previous', 'timerStartedAt'];
D('TallyBests').fields = ['for', 'name', 'key', 'best', 'lowerIsBetter'];
const ck = S('clock');
D('ClockState').fields = ['scales (named layers: assist, freeze, slow-mo; multiplied together)', 'paused'];
D('ClockState').lifetime = 'match';
C('SetTimeScale').payload = ['layer', 'scale', 'seconds (empty: until changed)'];
ck.purpose = 'Named timers stored as end times, so they survive a reconnect, that can pause, and the game\'s time scale made of named layers multiplied together (assist speed stays while a dash freeze comes and goes).';

/* ---------- 4. open rules: movement, damage types, credit, killers, squads, volumes, director ---------- */
D('MovementDefs').fields = D('MovementDefs').fields.map((f) => (f.startsWith('rule') ? 'rule (any movement rule, the model\'s or a game\'s own extension rule)' : f));
field('MovementDefs', 'tuning (any named numbers the rule reads: torque, boostDrain, airControl)');
a.strategies.push({ id: 'calc-damage-types', name: 'Damage types and resistances', implements: 'effectcalc', when: ['attributes'], params: [{ id: 'types', kind: 'text', line: 'Damage types (physical, magic, true) and which attribute resists each (armor, magicResist).' }], line: 'Damage effects carry a type; the target\'s resistance to that type reduces it.' });
field('EffectDefs', 'damageType');
const pz = a.strategies.find((s) => s.id === 'points-zone');
pz.params = [...pz.params, { id: 'credit', kind: 'text', line: 'Who gets the goal: the team, or the last player to touch the tracked thing (also counted in a tally).' }];
field('Motion', 'lastTouchedBy');
C('Kill').payload = ['entityId', 'cause', 'by'];
mod('combat', { id: 'squads', name: 'Squads', group: 'Characters', requires: ['ai'], needs: [], line: 'Groups of units that belong to something (a barracks, a player), hold a rally point and come back after a delay.' });
sys({ id: 'squads', name: 'Squads', layer: 'systems', pattern: 'Group owner', instance: 'game', role: 'rules-authority', phase: 'rules', when: ['squads'],
  purpose: 'Keeps each squad\'s members, owner and rally point, sends members to the rally point, and replaces a member who dies after the squad\'s respawn delay.',
  owns: ['Squads'], reads: ['SquadDefs'], handles: ['FormSquad', 'SetRallyPoint', 'DisbandSquad'], listens: ['Died'], sends: ['SpawnEntity', 'SetAiGoal', 'StartTimer'], emits: ['SquadChanged'], implements: ['resettable'] });
data({ id: 'Squads', lifetime: 'entity', authority: 'replicated', keyedBy: 'entity', fields: ['squadId', 'owner', 'members', 'rallyPoint', 'pending respawns'], tags: ['hud'] });
content({ id: 'SquadDefs', fields: ['squadDef', 'member entity def', 'size', 'respawnSeconds', 'rallyRange'] });
cmd('FormSquad', ['owner', 'squadDef']);
cmd('SetRallyPoint', ['squadId', 'at'], { tags: ['input'] });
cmd('DisbandSquad', ['squadId']);
ev('SquadChanged', ['squadId'], ['hud']);
add(a.systems.find((s) => s.id === 'squads'), 'listens', 'TimerExpired');
const sp = S('space');
add(sp, 'emits', 'VolumeChanged');
ev('VolumeChanged', ['volumeId', 'active'], ['cue', 'hud', 'trigger']);
D('Volumes').authority = 'replicated';
const pc = S('pacing');
add(pc, 'handles', 'HoldDirector', 'SetDirectorPhase');
add(pc, 'readsIf', 'Secret');
cmd('HoldDirector', ['seconds', 'reason (a crucifix, a smudge)']);
cmd('SetDirectorPhase', ['phase']);
pc.purpose += ' It can read the hidden answer (a ghost type changes how it hunts) and can be held off for a while (a crucifix).';

/* ---------- 5. the social core: votes, tasks, hold-to-use, fixtures, text chat ---------- */
const vo = S('voting');
vo.purpose = 'Opens a vote, collects one vote per player (skipping allowed if the rules say), and resolves it when everyone has voted or the timer runs out, by the tie rule: no result, a random pick, or a revote.';
field('GameRules', 'vote (skip allowed, tie rule: none | random | revote, anonymous)');
E('VoteResolved').payload = ['voteId', 'result', 'tied', 'skipped', 'counts'];
const ob = S('objectives');
add(ob, 'handles', 'AssignObjectives', 'AdvanceObjective');
add(ob, 'uses', 'random');
ob.purpose = 'Goals from the objective table, for everyone or as a list per player (dealt at the start, some shared), each counting the events it cares about or advanced directly, until it is done. A total across all players can drive a win.';
D('ObjectiveState').keyedBy = 'player';
D('ObjectiveState').fields = ['playerId (empty when shared)', 'objectiveId', 'count', 'done', 'fake (a task shown but not counted)'];
cmd('AssignObjectives', ['playerId or all', 'listId']);
cmd('AdvanceObjective', ['playerId', 'objectiveId', 'amount']);
field('ObjectiveDefs', 'lists (sets dealt to players: short, long, common)', 'total (counts towards a team total)');
const it = S('interaction');
C('Interact').payload = ['playerId', 'entityId', 'phase (pressed | held | released)', 'frame'];
add(it, 'owns', 'Fixtures');
add(it, 'handles', 'SetFixture');
add(it, 'emits', 'InteractionCompleted', 'FixtureChanged');
add(it, 'reads', 'InteractionDefs');
it.ticks = true;
it.purpose = 'Things a player can use, open or carry; using something can take holding the button for a time (cancelled by letting go or moving away). Fixtures in the world can be broken and repaired (lights, doors, reactors), alone or by several players at once.';
content({ id: 'InteractionDefs', fields: ['defId', 'holdSeconds', 'players needed at once', 'range', 'result (a command it sends when done)'] });
data({ id: 'Fixtures', lifetime: 'round', authority: 'replicated', keyedBy: 'entity', fields: ['entityId', 'state (working | broken | open | closed)', 'progress', 'brokenBy'], tags: ['hud'] });
cmd('SetFixture', ['entityId', 'state', 'by']);
ev('InteractionCompleted', ['playerId', 'entityId', 'defId'], ['progress', 'trigger']);
ev('FixtureChanged', ['entityId', 'state'], ['progress', 'cue', 'hud', 'trigger']);
add(it, 'sendsAny', 'interaction');
['AdvanceObjective', 'SetFixture', 'AddItem', 'StartDialogue'].forEach((c) => { const x = a.commands.find((y) => y.id === c); if (x) add(x, 'tags', 'interaction'); });
const cm = S('communication');
add(cm, 'handles', 'SendChat');
add(cm, 'emits', 'ChatSent');
add(cm, 'owns', 'ChatLog');
cmd('SendChat', ['playerId', 'channel', 'text'], { tags: ['input'] });
ev('ChatSent', ['playerId', 'channel', 'text'], ['hud']);
data({ id: 'ChatLog', lifetime: 'round', authority: 'group', keyedBy: 'game', fields: ['channel', 'lines (playerId, text, at)'], tags: ['hud'] });
a.capabilities.push({ id: 'text-input', name: 'Typing free text', ue: 'yes', unity: 'yes', godot: 'yes', uefn: 'no' });
add(cm, 'implements', 'resettable');

/* ---------- 6. world simulation: weather, tile actions, selling, crafting, daily reset, research ---------- */
mod('calendar', { id: 'weather', name: 'Weather', group: 'World', requires: ['calendar'], needs: [], line: 'Today\'s weather and tomorrow\'s forecast, rolled by season.' });
sys({ id: 'weather', name: 'Weather', layer: 'systems', pattern: 'Daily roll', instance: 'game', role: 'match-state', phase: 'simulation', when: ['weather'],
  purpose: 'Rolls the weather for each day from the weather table by season (and forced days, such as a festival), and says when it changes.',
  owns: ['Weather'], reads: ['WeatherDefs', 'Calendar'], handles: ['SetWeather'], listens: ['DayStarted'], emits: ['WeatherChanged'], uses: ['random'], implements: ['serializable'] });
data({ id: 'Weather', lifetime: 'match', authority: 'replicated', keyedBy: 'game', fields: ['today', 'tomorrow', 'location (when it differs by place)'], tags: ['hud'] });
content({ id: 'WeatherDefs', fields: ['season', 'kinds and weights', 'forcedDays'] });
cmd('SetWeather', ['kind', 'day']);
ev('WeatherChanged', ['today', 'tomorrow'], ['hud', 'trigger']);
add(S('ai'), 'readsIf', 'Weather');
const tm = S('tilemap');
add(tm, 'handles', 'ActOnCell');
add(tm, 'emits', 'CellActed');
add(tm, 'handles', 'ApplyArea');
cmd('ActOnCell', ['playerId', 'map', 'cell', 'frame'], { tags: ['input'] });
cmd('ApplyArea', ['map', 'center', 'shape (cells around it)', 'state']);
ev('CellActed', ['playerId', 'map', 'cell', 'tileId', 'state'], ['progress', 'trigger']);
D('TileDefs').fields = ['tileId', 'layer', 'walkable', 'states', 'growth', 'harvest (what acting on it yields, and the state after)', 'area (cells an item placed here affects: a sprinkler)'];
link('tilemap', 'harvest', 'CellActed', 'AddItem', 'Acting on a ready crop gives its harvest.', { if: { reads: ['TileDefs'], test: "exists(TileDefs[event.tileId].harvest)" } });
const sh = S('shop');
add(sh, 'handles', 'Sell');
add(sh, 'emits', 'Sold');
cmd('Sell', ['playerId', 'containerId', 'slot', 'count'], { tags: ['choice'] });
ev('Sold', ['playerId', 'itemId', 'count', 'amount'], ['progress']);
add(sh, 'sends', { id: 'RemoveItem', optional: true }, { id: 'GrantCurrency', optional: true });
field('ItemDefs', 'sellPrice');
const pr = S('production');
add(pr, 'handles', 'Craft');
cmd('Craft', ['containerId', 'recipeId', 'count'], { tags: ['choice'] });
field('RecipeDefs', 'where (machine | hand | a station)', 'requires (unlocks)');
pr.purpose += ' Recipes marked for the hand can be crafted straight from a player\'s inventory.';
const rl = S('relationships');
add(rl, 'listens', 'ScopeEnded');
add(rl, 'implements', 'resettable');
rl.purpose += ' Daily and weekly counts clear when the day or week scope ends; a value can decay when untouched.';
field('RelationshipDefs', 'weeklyLimit', 'decay (per day untouched)', 'birthday');
mod('progression', { id: 'research', name: 'Research', group: 'Rules', requires: [], needs: [], line: 'A tech tree a team works through over time, spending items or points, unlocking recipes and abilities.' });
sys({ id: 'research', name: 'Research', layer: 'systems', pattern: 'Queue over time', instance: 'game', role: 'rules-authority', phase: 'simulation', ticks: true, when: ['research'],
  purpose: 'Each team\'s research queue: the current technology takes its cost (items fed in by labs, or points) over time; finishing unlocks what it names.',
  owns: ['ResearchState'], reads: ['TechDefs'], handles: ['QueueResearch', 'FeedResearch'], sends: [{ id: 'GrantUnlock', optional: true }], emits: ['ResearchCompleted'], implements: ['resettable', 'serializable'] });
data({ id: 'ResearchState', lifetime: 'match', authority: 'replicated', keyedBy: 'game', fields: ['team', 'queue', 'current', 'progress', 'done'], tags: ['menu', 'hud'] });
content({ id: 'TechDefs', fields: ['techId', 'requires', 'cost (items or points)', 'seconds', 'unlocks'] });
cmd('QueueResearch', ['team', 'techId'], { tags: ['choice'] });
cmd('FeedResearch', ['team', 'items']);
ev('ResearchCompleted', ['team', 'techId'], ['progress', 'menu', 'trigger']);
add(S('bulk'), 'sends', { id: 'FeedResearch', optional: true });
field('Networks', 'emissions (pollution and the like, spread to chunks)');
['sim_tycoon'].forEach((p) => a.presets.find((x) => x.id === p).modules.push('research'));

fs.writeFileSync(P, `${JSON.stringify(a, null, 2)}\n`);
console.log('v0.7 written:', a.systems.length, 'systems,', a.modules.length, 'modules,', a.data.length, 'data,', a.commands.length, 'commands,', a.events.length, 'events');
// after the run: every input command got a frame (SetRallyPoint, SendChat)
