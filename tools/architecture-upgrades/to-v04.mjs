// Turns core.json v0.3 into v0.4, one finding at a time. Run once.
import fs from 'node:fs';
const P = new URL('../../public/data/architecture/core.json', import.meta.url);
const a = JSON.parse(fs.readFileSync(P, 'utf8'));
if (a.version !== '0.3.0-draft') throw new Error(`expected v0.3, found ${a.version}`);
const S = (id) => { const s = a.systems.find((x) => x.id === id); if (!s) throw new Error(id); return s; };
const D = (id) => { const d = a.data.find((x) => x.id === id); if (!d) throw new Error(id); return d; };
const M = (id) => { const m = a.modules.find((x) => x.id === id); if (!m) throw new Error(id); return m; };
const C = (id) => { const c = a.commands.find((x) => x.id === id); if (!c) throw new Error(id); return c; };
const E = (id) => { const e = a.events.find((x) => x.id === id); if (!e) throw new Error(id); return e; };
const arr = (o, k) => (o[k] ||= []);
const add = (o, k, ...xs) => { const l = arr(o, k); xs.forEach((x) => { if (!l.includes(x)) l.push(x); }); };
const tag = (o, ...ts) => add(o, 'tags', ...ts);
const sys = (s) => a.systems.splice(a.systems.findIndex((x) => x.layer === 'presentation'), 0, s);
const mod = (before, m) => a.modules.splice(a.modules.findIndex((x) => x.id === before), 0, m);
const cmd = (id, payload, extra = {}) => a.commands.push({ id, payload, ...extra });
const ev = (id, payload, tags) => a.events.push({ id, payload, ...(tags ? { tags } : {}) });
const data = (d) => a.data.push(d);
const content = (d) => { data({ lifetime: 'content', authority: 'replicated', keyedBy: 'game', ...d }); add(S('content'), 'owns', d.id); };

a.version = '0.4.0-draft';
a._note = a._note.replace('DRAFT v0.3', 'DRAFT v0.4');
a.rules.find((r) => r.id === 'open').text = 'Screens, scoring, objectives, win and saving react to categories of events, commands and data, not fixed lists, so a game\'s own additions plug in without copies.';
a.rules.push({ id: 'configurable', text: 'Swappable rules take settings from the game file (which rules to combine, a score formula, win conditions over named data), so a rule is data, not code.' });

/* ---------- 1. screens read by category ---------- */
const readTag = (sid, t) => { const s = S(sid); (s.reads || []).forEach((d) => tag(D(d), t)); s.reads = []; s.readsAny = [t]; };
readTag('hud', 'hud');
readTag('menus', 'menu');

/* ---------- 2. configurable rules ---------- */
const st = (id) => a.strategies.find((x) => x.id === id);
st('win-any').params = [{ id: 'rules', kind: 'rules', of: 'winrule', line: 'The win rules to combine; the first one met decides.' }];
st('win-any').line = 'Combine win rules named in the game file; the first one met decides.';
st('win-roles').params = [{ id: 'conditions', kind: 'conditions', line: 'One condition per side, over named data.' }];
a.strategies.push(
  { id: 'win-conditions', name: 'Conditions over data', implements: 'winrule', when: ['win'], params: [{ id: 'conditions', kind: 'conditions', line: 'Each condition names a side, the data it reads and when it is met (for example: lose when Lives.left is 0).' }], line: 'Win or lose when a condition over named data holds, written in the game file.' },
  { id: 'points-formula', name: 'Points by formula', implements: 'scorerule', when: ['scoring'], params: [{ id: 'formula', kind: 'text', line: 'For example: 100 * cleared^2 * level.' }, { id: 'reads', kind: 'data', line: 'Data the formula may read.' }], line: 'Points from a formula over the event and named data (lines times level).' });
a.interfaces.find((i) => i.id === 'scorerule').methods = ['pointsFor(event, state)'];
a.interfaces.find((i) => i.id === 'winrule').methods = ['check(state, settings)'];

/* ---------- 3. scopes per entity or player, and an order at scope end ---------- */
a.lifetimes.splice(a.lifetimes.findIndex((l) => l.id === 'saved'), 0, { id: 'entity', scope: true, line: 'Lives as long as its entity; cleared when it despawns.' });
C('StartScope').payload = ['scope', 'id', 'for (a player or entity; empty means everyone)'];
C('EndScope').payload = ['scope', 'reason', 'for (a player or entity; empty means everyone)'];
E('ScopeStarted').payload = ['scope', 'id', 'for', 'epoch'];
E('ScopeEnded').payload = ['scope', 'id', 'for', 'reason'];
S('flow').purpose = 'Lobby, intro, playing, results, in the mode the flow table names, and the nested scopes the game uses. A scope can be for everyone or for one player or entity. When a scope ends, the systems that settle it run first, in the order the flow table gives (grow crops, pay out, then reset, then save), and only then is that scope\'s data reset.';
D('FlowDef').fields = ['mode (rounds | continuous | turns | runs)', 'scopes in use, outermost first', 'settleOrder per scope (systems that run before the reset, in order)', 'phases', 'roundsToPlay'];
a.interfaces.push({ id: 'settles', name: 'Settles a scope', methods: ['settle(scope)'], line: 'Does its end-of-scope work (pay out, grow, tally) before the scope\'s data is reset.' });
add(S('flow'), 'uses', { id: 'settles', optional: true });
D('EntityDefs').fields = [...D('EntityDefs').fields, 'dataLifetime (how long its per-entity data lasts: entity, round, run...)', 'movementProfile'];

/* ---------- 4. offers and rewards; open content tables ---------- */
mod('objectives', { id: 'offers', name: 'Offers and rewards', group: 'Rules', requires: [], needs: [], line: 'Choices drawn from pools: doors with rewards, card rewards, upgrades to pick from. Picking grants the reward.' });
sys({ id: 'offers', name: 'Offers and rewards', layer: 'systems', pattern: 'Weighted draw', instance: 'game', role: 'rules-authority', phase: 'rules', when: ['offers'],
  purpose: 'Draws a set of choices from a reward pool (seeded, weighted, without repeats), shows them to a player, and grants the one picked: an item, currency, a card, an ability, an effect or an unlock.',
  owns: ['Offers'], reads: ['RewardPools'], handles: ['MakeOffer', 'PickOffer'],
  sends: [{ id: 'AddItem', optional: true }, { id: 'GrantCurrency', optional: true }, { id: 'AddCard', optional: true }, { id: 'GrantAbility', optional: true }, { id: 'ApplyEffect', optional: true }, { id: 'GrantUnlock', optional: true }],
  emits: ['OfferMade', 'OfferPicked'], uses: ['random'], implements: ['resettable'] });
data({ id: 'Offers', lifetime: 'round', authority: 'owner', keyedBy: 'player', fields: ['playerId', 'offerId', 'choices', 'picked'], tags: ['menu'] });
content({ id: 'RewardPools', fields: ['poolId', 'entries (reward, weight, requires)', 'count', 'unique'] });
cmd('MakeOffer', ['playerId', 'poolId', 'count']);
cmd('PickOffer', ['playerId', 'offerId', 'choice'], { tags: ['choice'] });
ev('OfferMade', ['playerId', 'offerId', 'choices'], ['menu']);
ev('OfferPicked', ['playerId', 'offerId', 'reward'], ['progress']);
add(S('levels'), 'sends', { id: 'MakeOffer', optional: true });
D('LevelDefs').fields = ['levelId', 'map', 'next (one, choices, or a pool to roll doors from)', 'rewardPool', 'rulesOverride'];

/* ---------- 5. AI that only decides; lanes and pathfinding as their own modules; turns with entities ---------- */
const ai = S('ai');
ai.purpose = 'Decides what computer-controlled entities do, using the AI table: on its own clock in real time, or once per turn in a turn-based game (choosing and showing an intent). It sends the same commands a player would.';
ai.sends = [{ id: 'MoveEntity', optional: true }, { id: 'ActivateAbility', optional: true }, { id: 'FindPath', optional: true }, { id: 'FollowLane', optional: true }];
ai.uses = ['random'];
add(ai, 'listens', 'TurnStarted');
add(ai, 'emits', 'IntentChosen');
add(ai, 'implements', 'serializable');
D('AiState').fields = ['entityId', 'goal', 'target', 'intent'];
ev('IntentChosen', ['entityId', 'intent'], ['hud']);
M('ai').requires = [];
M('ai').needs = [];
M('ai').line = 'Computer-controlled entities that decide and act, in real time or per turn.';
mod('perception', { id: 'pathfinding', name: 'Pathfinding', group: 'Characters', requires: ['ai', 'motion'], needs: ['navmesh'], line: 'Finding a way through the level for computer-controlled entities.' });
sys({ id: 'pathfinding', name: 'Pathfinding', layer: 'systems', pattern: 'Service per entity', instance: 'game', role: 'component', phase: 'simulation', ticks: true, when: ['pathfinding'],
  purpose: 'Finds a path through the level on request and steers the entity along it.',
  owns: ['Paths'], handles: ['FindPath'], sends: ['MoveEntity'], emits: ['PathEnded'], uses: ['navigation'], implements: ['resettable'] });
data({ id: 'Paths', lifetime: 'entity', authority: 'server', keyedBy: 'entity', fields: ['entityId', 'goal', 'points', 'index'] });
cmd('FindPath', ['entityId', 'goal']);
ev('PathEnded', ['entityId', 'reached'], []);
mod('procgen', { id: 'lanes', name: 'Lanes and paths', group: 'World', requires: ['motion'], needs: [], line: 'Fixed paths that things follow (tower-defence lanes, rails, patrol routes), with no pathfinding.' });
sys({ id: 'lanes', name: 'Lanes and paths', layer: 'systems', pattern: 'Path follower', instance: 'game', role: 'component', phase: 'simulation', ticks: true, when: ['lanes'],
  purpose: 'Moves entities along fixed paths from the path table and says when one reaches the end (a leak, a lap, the end of a patrol).',
  owns: ['LaneProgress'], reads: ['PathDefs'], handles: ['FollowLane', 'StopLane'], sends: ['MoveEntity'], emits: ['LaneEnded'], implements: ['resettable'] });
data({ id: 'LaneProgress', lifetime: 'entity', authority: 'replicated', keyedBy: 'entity', fields: ['entityId', 'pathId', 'distance', 'blockedBy'] });
content({ id: 'PathDefs', fields: ['pathId', 'points', 'branches', 'speedScale'] });
cmd('FollowLane', ['entityId', 'pathId']);
cmd('StopLane', ['entityId', 'reason (blocked, arrived)']);
ev('LaneEnded', ['entityId', 'pathId'], ['progress', 'outcome']);
const tu = S('turns');
tu.purpose = 'Whose turn it is among players and entities, and the order, by the turn rule. Turns can start with a round or mid-run when a fight starts.';
add(tu, 'handles', 'StartTurns');
tu.listens = ['RoundStarted', 'ScopeStarted'];
D('TurnState').fields = ['participants (players and entities)', 'order', 'current', 'turnNumber'];
cmd('StartTurns', ['participants']);
['survival_horror', 'adventure_rpg'].forEach((p) => a.presets.find((x) => x.id === p).modules.push('pathfinding'));
a.presets.find((x) => x.id === 'strategy_defense').modules.push('lanes');

/* ---------- 6. held inputs, richer movement, time scale ---------- */
C('MoveAction').payload = ['entityId', 'action (jump | dash | climb | grab | crouch)', 'phase (pressed | held | released)', 'frame'];
D('Motion').fields = ['entityId', 'position', 'rotation', 'velocity', 'angularVelocity', 'grounded', 'moveState', 'resources (dashes, stamina, boost)', 'timers (coyote, buffer)', 'frame'];
add(S('motion'), 'handles', 'SetMoveResource');
add(S('motion'), 'implements', 'serializable');
S('motion').purpose = 'Moves bodies by their movement profile: each entity definition names its profile and movement rule, so a car, a ball and a character can move differently in one game. Owns position, rotation, velocities, movement resources (dashes, stamina, boost) and timers, so they can be snapshotted, predicted, rolled back and saved.';
D('MovementDefs').fields = ['profileId', 'rule (move-character | move-platformer | move-physics | move-steps)', 'speed', 'accel', 'jump', 'dash', 'coyoteMs', 'bufferMs', 'stamina'];
cmd('SetMoveResource', ['entityId', 'resource', 'value']);
tag(C('ReportPhrase'), 'input');
const clock = S('clock');
add(clock, 'owns', 'ClockState');
add(clock, 'handles', 'SetTimeScale', 'PauseTimer');
clock.purpose = 'Named timers stored as end times, so they survive a reconnect, that can pause (a clock stopped after a goal), and the game\'s time scale (slow motion, hit-stop).';
data({ id: 'ClockState', lifetime: 'round', authority: 'replicated', keyedBy: 'game', fields: ['timeScale', 'scaleEndsAt', 'paused'], tags: ['hud'] });
cmd('SetTimeScale', ['scale', 'seconds']);
cmd('PauseTimer', ['name', 'paused']);

/* ---------- 7. bulk simulation ---------- */
mod('cards', { id: 'bulk', name: 'Bulk simulation', group: 'Things', requires: [], needs: ['many-entities'], line: 'Huge numbers of moving items, fluids and power in networks, stepped in bulk off the message bus.' });
sys({ id: 'bulk', name: 'Bulk simulation', layer: 'systems', pattern: 'Data-oriented step', instance: 'game', role: 'service', phase: 'simulation', ticks: true, when: ['bulk'],
  purpose: 'Steps belts, pipes, power and other networks in one pass per frame, moving items between containers directly instead of one command per move, and announces only summaries (a network starved, a belt full).',
  owns: ['Networks'], reads: ['NetworkDefs'], readsIf: ['Inventories'], handles: ['ConnectNetwork', 'DisconnectNetwork'], emits: ['NetworkChanged'], implements: ['serializable'] });
data({ id: 'Networks', lifetime: 'match', authority: 'replicated', keyedBy: 'game', fields: ['networkId', 'kind (belt | pipe | power | rail)', 'members', 'flow', 'satisfaction'], tags: ['hud'] });
content({ id: 'NetworkDefs', fields: ['kind', 'capacity', 'speed'] });
cmd('ConnectNetwork', ['entityId', 'networkId']);
cmd('DisconnectNetwork', ['entityId']);
ev('NetworkChanged', ['networkId', 'satisfaction'], ['hud']);
add(S('production'), 'readsIf', 'Networks');
D('Machines').authority = 'replicated';
tag(D('Machines'), 'hud');

/* ---------- 8. capability fallbacks; a safer home for server-only entity data ---------- */
a.homes.splice(a.homes.findIndex((h) => h.match.keyedBy === 'entity'), 0,
  { match: { authority: 'server', keyedBy: 'entity' }, ue: 'Server-only component (not replicated) or a server map keyed by actor', unity: 'Server-only component or dictionary (never a NetworkVariable)', godot: 'Authority-only node or dictionary (not synchronized)', uefn: 'Server-side map keyed by entity in Verse' });
a.capabilityKey.fallback = 'A game can name a fallback for a capability its engine lacks; the checker then warns instead of refusing.';

/* ---------- 9. places: zones, tile maps, item state, mysteries, lives ---------- */
mod('levels', { id: 'zones', name: 'Rooms and zones', group: 'World', requires: ['space'], needs: [], line: 'Named areas with properties (dark, safe, cold) and who is in them.' });
sys({ id: 'zones', name: 'Rooms and zones', layer: 'systems', pattern: 'Area registry', instance: 'game', role: 'match-state', phase: 'triggers', when: ['zones'],
  purpose: 'Which named area each entity is in, and each area\'s properties (lights off, safe room, cold). Entering and leaving are events, so effects can start and stop with the area.',
  owns: ['ZoneState'], reads: ['ZoneDefs'], handles: ['SetZoneProperty'], listens: ['TriggerEntered', 'TriggerExited'], emits: ['ZoneEntered', 'ZoneLeft', 'ZoneChanged'], implements: ['resettable'] });
data({ id: 'ZoneState', lifetime: 'round', authority: 'replicated', keyedBy: 'game', fields: ['zoneId', 'occupants', 'properties'], tags: ['hud'] });
content({ id: 'ZoneDefs', fields: ['zoneId', 'volume', 'properties', 'enterEffect', 'leaveEffect'] });
cmd('SetZoneProperty', ['zoneId', 'property', 'value']);
ev('ZoneEntered', ['zoneId', 'entityId'], ['progress']);
ev('ZoneLeft', ['zoneId', 'entityId'], ['progress']);
ev('ZoneChanged', ['zoneId', 'property', 'value'], ['cue']);
add(S('hazards'), 'listens', 'TriggerExited');
add(S('hazards'), 'sends', { id: 'RemoveEffect', optional: true });
mod('levels', { id: 'tilemap', name: 'Tile map', group: 'World', requires: [], needs: [], line: 'A persistent map of tiles with state (tilled, watered, built on), for farms, colonies and dungeons.' });
sys({ id: 'tilemap', name: 'Tile map', layer: 'systems', pattern: 'Layered grid', instance: 'game', role: 'match-state', phase: 'commands', when: ['tilemap'],
  purpose: 'Layers of tiles across the world, each with a type and state (tilled, watered, crop stage, ore). Unlike the board in the grid module it is big, persistent and edited by players.',
  owns: ['Tiles'], reads: ['TileDefs'], handles: ['SetTile', 'SetTileState'], emits: ['TileChanged'], implements: ['serializable', 'settles'] });
data({ id: 'Tiles', lifetime: 'match', authority: 'replicated', keyedBy: 'game', fields: ['map', 'layer', 'cell', 'tileId', 'state'] });
content({ id: 'TileDefs', fields: ['tileId', 'layer', 'walkable', 'states', 'growth'] });
cmd('SetTile', ['map', 'cell', 'tileId'], { tags: ['input'] });
cmd('SetTileState', ['map', 'cell', 'state']);
ev('TileChanged', ['map', 'cell', 'tileId', 'state'], ['progress']);
const inv = S('inventory');
add(inv, 'handles', 'SetItemState', 'SelectSlot');
D('Inventories').fields = ['containerId (a player, chest or machine entity)', 'slots (itemId, count, state: durability, charge, quality)', 'selected', 'filter'];
D('ItemDefs').fields = ['itemId', 'stack', 'useEffect', 'price', 'states', 'worldEntity (the entity it becomes when placed or dropped)'];
['AddItem', 'RemoveItem', 'UseItem'].forEach((c) => { const x = C(c); x.payload = x.payload.map((f) => (f === 'playerId' ? 'containerId' : f)); });
cmd('SetItemState', ['containerId', 'slot', 'state']);
cmd('SelectSlot', ['containerId', 'slot'], { tags: ['input'] });
mod('scoring', { id: 'mystery', name: 'Hidden answer', group: 'Rules', requires: [], needs: [], line: 'A secret drawn at the start (a ghost type, a culprit), clues that reveal it, and a guess that is judged.' });
sys({ id: 'mystery', name: 'Hidden answer', layer: 'systems', pattern: 'Secret + clues', instance: 'game', role: 'rules-authority', phase: 'rules', when: ['mystery'],
  purpose: 'Draws the secret from the mystery table when a scope starts, reveals clues when the game says they are found, and judges the players\' guess.',
  owns: ['Secret', 'Guesses'], reads: ['MysteryDefs'], handles: ['RevealClue', 'SubmitGuess'], listens: ['ScopeStarted'], emits: ['ClueRevealed', 'GuessJudged'], uses: ['random'], implements: ['resettable'] });
data({ id: 'Secret', lifetime: 'round', authority: 'server', keyedBy: 'game', fields: ['answer', 'clues', 'revealed'] });
data({ id: 'Guesses', lifetime: 'round', authority: 'replicated', keyedBy: 'player', fields: ['playerId', 'guess', 'notes'], tags: ['menu'] });
content({ id: 'MysteryDefs', fields: ['answerId', 'clues', 'behaviour'] });
cmd('RevealClue', ['clueId', 'by']);
cmd('SubmitGuess', ['playerId', 'answerId'], { tags: ['choice'] });
ev('ClueRevealed', ['clueId'], ['progress', 'hud']);
ev('GuessJudged', ['playerId', 'right'], ['outcome', 'progress']);
const vit = S('vitals');
add(vit, 'owns', 'Lives');
add(vit, 'handles', 'LoseLife', 'SetLives');
add(vit, 'emits', 'LivesOut');
data({ id: 'Lives', lifetime: 'round', authority: 'replicated', keyedBy: 'game', fields: ['pool (game or team)', 'left'], tags: ['hud'] });
cmd('LoseLife', ['pool', 'count']);
cmd('SetLives', ['pool', 'left']);
ev('LivesOut', ['pool'], ['outcome']);
add(S('lanes'), 'sends', { id: 'LoseLife', optional: true });
add(S('progression'), 'handles', 'GrantXP');
cmd('GrantXP', ['playerId', 'amount', 'reason']);
D('Outcome').fields = ['winner', 'reason', 'grade', 'payout'];

fs.writeFileSync(P, `${JSON.stringify(a, null, 2)}\n`);
console.log('v0.4 written:', a.systems.length, 'systems,', a.modules.length, 'modules,', a.data.length, 'data,', a.commands.length, 'commands,', a.events.length, 'events');
