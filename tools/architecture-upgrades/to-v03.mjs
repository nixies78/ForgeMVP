// Turns core.json v0.2 into v0.3, one finding at a time. Run once.
import fs from 'node:fs';
const P = new URL('../../public/data/architecture/core.json', import.meta.url);
const a = JSON.parse(fs.readFileSync(P, 'utf8'));
const S = (id) => { const s = a.systems.find((x) => x.id === id); if (!s) throw new Error(id); return s; };
const D = (id) => { const d = a.data.find((x) => x.id === id); if (!d) throw new Error(id); return d; };
const M = (id) => a.modules.find((x) => x.id === id);
const C = (id) => a.commands.find((x) => x.id === id);
const E = (id) => a.events.find((x) => x.id === id);
const add = (arr, ...xs) => xs.forEach((x) => { if (!arr.includes(x)) arr.push(x); });
const drop = (arr, x) => { const i = arr.indexOf(x); if (i >= 0) arr.splice(i, 1); };
const sys = (s) => { a.systems.splice(a.systems.findIndex((x) => x.layer === 'presentation'), 0, s); };
const cmd = (id, payload, extra = {}) => a.commands.push({ id, payload, ...extra });
const ev = (id, payload, tags) => a.events.push({ id, payload, ...(tags ? { tags } : {}) });
const data = (d) => a.data.push(d);

a.version = '0.3.0-draft';
a._note = a._note.replace('DRAFT v0.2', 'DRAFT v0.3').replace('(per-game lifetimes, extra systems, extra rules)', '(per-game lifetimes and scopes, extra systems, extra rules, events and commands that plug into open categories)');

/* ---------- rules ---------- */
a.rules.find((r) => r.id === 'state').text = 'Every piece of state says how long it lives (content, match, a scope the game defines such as run, day, encounter or round, or saved) and who sees it (server, everyone, a group, its owner, or this screen). A reset clears only the data of the scope that ended.';
a.rules.find((r) => r.id === 'messages').text = 'Commands ask the one owner to change something, and a refused command says so. Events report what already happened, to any number of listeners. Systems never call each other.';
a.rules.push({ id: 'open', text: 'Screens, scoring, objectives, win and saving react to categories of events and commands, not fixed lists, so a game\'s own additions plug in without copies.' });

/* ---------- 1. scopes: lifetimes the game nests, reset per piece of data ---------- */
a.lifetimes = [
  { id: 'content', line: 'Written by designers, read by the game. Never changes while playing.' },
  { id: 'match', line: 'Lives for the whole session or match.' },
  { id: 'run', scope: true, line: 'Reset when a run ends (a roguelike run, a campaign attempt).' },
  { id: 'day', scope: true, line: 'Reset when a day ends (life sims, survival).' },
  { id: 'round', scope: true, line: 'Reset at the start of every round, level attempt or room attempt.' },
  { id: 'encounter', scope: true, line: 'Reset when a fight or encounter ends, inside a run or round.' },
  { id: 'saved', line: 'Kept between sessions.' }
];
a.authorities.splice(2, 0, { id: 'group', line: 'The authority writes it; only a group sees it (a team, a role, the living or the dead).' });
S('flow').purpose = 'Lobby, intro, playing, results, in the mode the flow table names (rounds, continuous, turns, runs), and the nested scopes the game uses (run, day, encounter, round). Ending a scope resets only the data of that scope.';
add(S('flow').handles, 'StartScope', 'EndScope');
add(S('flow').emits, 'ScopeStarted', 'ScopeEnded');
D('FlowDef').fields = ['mode (rounds | continuous | turns | runs)', 'scopes in use, outermost first (run, day, round, encounter)', 'phases', 'roundsToPlay'];
cmd('StartScope', ['scope', 'id']);
cmd('EndScope', ['scope', 'reason']);
ev('ScopeStarted', ['scope', 'id', 'epoch']);
ev('ScopeEnded', ['scope', 'id', 'reason'], ['savepoint']);
a.interfaces.find((i) => i.id === 'resettable').methods = ['reset(scope)'];
a.interfaces.find((i) => i.id === 'resettable').line = 'Clears its data of the scope that ended, and only that.';
D('CurrencyDefs').fields = ['currency', 'start', 'max', 'keptAcross (run | saved | none): a currency lost on death and one kept forever can share one wallet'];

/* ---------- 2. world save ---------- */
add(S('entities').implements, 'serializable');
S('random').implements = ['serializable'];
const save = S('save');
save.purpose = 'The one system that talks to storage. At save points it asks every serializable owner for its saved data: per player (profiles) and for the world (placed things, the map, the seed), each with a version number so old saves can be upgraded.';
add(save.owns, 'WorldSave');
add(save.handles, 'SaveWorld', 'LoadWorld');
add(save.emits, 'WorldLoaded');
save.listens = [];
save.hears = ['savepoint'];
data({ id: 'WorldSave', lifetime: 'saved', authority: 'server', keyedBy: 'game', fields: ['slot', 'version', 'seed', 'updatedAt'] });
cmd('SaveWorld', ['slot']);
cmd('LoadWorld', ['slot']);
ev('WorldLoaded', ['slot', 'version']);
E('MatchEnded').tags = ['savepoint'];

/* ---------- 3. movement and physical state ---------- */
a.modules.splice(a.modules.findIndex((m) => m.id === 'attributes'), 0,
  { id: 'motion', name: 'Movement', group: 'Characters', requires: ['space'], needs: [], line: 'How bodies move: walking, jumping, dashing, climbing, forces, with the feel set in tables and a swappable movement rule. Owns position and velocity, so they can be predicted and replayed.' });
drop(S('space').handles, 'MoveEntity');
S('space').purpose = 'Trigger volumes and contacts: turns overlaps and collisions into events. The engine does the physics; this is the one place that hears it.';
sys({ id: 'motion', name: 'Movement', layer: 'systems', pattern: 'Strategy + state per entity', instance: 'game', role: 'component', phase: 'simulation', ticks: true, when: ['motion'],
  purpose: 'Moves bodies by the movement rule and the movement table (speed, jump, dash, coyote time, input buffer, stamina). Owns each body\'s position, velocity and movement state, so they can be snapshotted, predicted and rolled back.',
  owns: ['Motion'], reads: ['MovementDefs', 'Tags'], handles: ['MoveEntity', 'MoveAction', 'ApplyForce'], emits: ['Landed', 'MoveStateChanged'], uses: ['movementrule', 'character'], implements: ['resettable'] });
data({ id: 'Motion', lifetime: 'round', authority: 'replicated', keyedBy: 'entity', fields: ['entityId', 'position', 'velocity', 'grounded', 'moveState', 'frame'] });
data({ id: 'MovementDefs', lifetime: 'content', authority: 'replicated', keyedBy: 'game', fields: ['profileId', 'speed', 'accel', 'jump', 'dash', 'coyoteMs', 'bufferMs', 'stamina'] });
add(S('content').owns, 'MovementDefs');
cmd('MoveAction', ['entityId', 'action (jump | dash | climb | crouch)', 'frame'], { tags: ['input'] });
cmd('ApplyForce', ['entityId', 'force']);
C('MoveEntity').payload = ['entityId', 'direction or target', 'frame'];
ev('Landed', ['entityId', 'speed'], ['cue']);
ev('MoveStateChanged', ['entityId', 'from', 'to'], ['cue']);
a.interfaces.splice(2, 0, { id: 'movementrule', name: 'Movement rule', methods: ['step(motion, intent, dt)'], line: 'How a body moves each step.' });
a.strategies.splice(1, 0,
  { id: 'move-character', name: 'Walk and jump', implements: 'movementrule', when: ['motion'], line: 'Ground movement with a jump; the engine\'s character movement underneath.' },
  { id: 'move-platformer', name: 'Precision platformer', implements: 'movementrule', when: ['motion'], line: 'Coyote time, input buffering, dash and climb, at a fixed step.' },
  { id: 'move-physics', name: 'Physics body', implements: 'movementrule', when: ['motion'], line: 'Forces and impulses on a physics body (cars, balls, crates).' },
  { id: 'move-steps', name: 'Tile steps', implements: 'movementrule', when: ['motion'], line: 'One tile per step, on a grid or a path.' });
M('ai').requires = ['space', 'motion'];
M('vehicles').requires = ['motion'];

/* ---------- 4. open categories instead of closed lists ---------- */
const hearMap = { objectives: 'progress', scoring: 'progress', win: 'outcome', hud: 'hud', audio: 'cue', feedback: 'cue', menus: 'menu', camera: 'camera' };
Object.entries(hearMap).forEach(([sid, tag]) => {
  const s = S(sid);
  (s.listens || []).forEach((e) => { const x = E(e); x.tags = x.tags || []; add(x.tags, tag); });
  s.listens = [];
  s.hears = [tag];
});
['ScoreChanged', 'Died', 'ObjectiveCompleted'].forEach((e) => add(E(e).tags, 'progress'));
const intents = (sid, tag) => {
  const s = S(sid);
  s.sends = (s.sends || []).filter((c) => {
    const id = typeof c === 'string' ? c : c.id;
    const optional = typeof c !== 'string' && c.optional;
    if (optional) { const x = C(id); x.tags = x.tags || []; add(x.tags, tag); return false; }
    return true;
  });
  s.sendsAny = [tag];
};
intents('controller', 'input');
intents('menus', 'choice');
['MoveEntity'].forEach((c) => add(C(c).tags = C(c).tags || [], 'input'));

/* ---------- 5. command replies and transfers ---------- */
S('bus').emits = ['CommandRefused'];
S('bus').purpose += ' A command the owner refuses comes back as CommandRefused with the request id, so the sender knows.';
ev('CommandRefused', ['command', 'requestId', 'by', 'reason'], ['hud', 'menu']);
['SpendCurrency', 'Purchase', 'PlaceStructure', 'AddItem', 'ActivateAbility', 'PlayCard'].forEach((c) => { C(c).reply = true; });
const inv = S('inventory');
inv.name = 'Inventory and containers';
inv.purpose = 'Items held by any entity: a player\'s bag, a chest, a machine\'s input and output. Moving items between two containers is one step that either fully happens or is refused.';
add(inv.handles, 'TransferItems');
add(inv.emits, 'ItemsTransferred');
D('Inventories').keyedBy = 'entity';
D('Inventories').fields = ['containerId (a player, chest or machine entity)', 'slots (itemId, count)', 'filter'];
M('inventory').name = 'Inventory and containers';
M('inventory').line = 'Items held by players, chests and machines, in slots and stacks, with transfers between them.';
cmd('TransferItems', ['from', 'to', 'itemId', 'count'], { reply: true });
ev('ItemsTransferred', ['from', 'to', 'itemId', 'count'], ['progress']);

/* ---------- 6. visibility groups, per-player vision, speech ---------- */
D('Roles').authority = 'group';
D('Votes').fields = ['voteId', 'options', 'ballots (sealed until resolved)', 'endsAt'];
a.modules.splice(a.modules.findIndex((m) => m.id === 'attributes'), 0,
  { id: 'vision', name: 'Line of sight', group: 'Characters', requires: ['space'], needs: ['per-player-vision'], line: 'What each player can see: sight radius, walls, darkness, fog of war.' });
sys({ id: 'vision', name: 'Line of sight', layer: 'systems', pattern: 'Sensor per player', instance: 'game', role: 'service', phase: 'simulation', ticks: true, when: ['vision'],
  purpose: 'Works out which entities each player can see (radius, walls, lights, tags such as hidden), and limits what is sent to them.',
  owns: ['Visibility'], reads: ['Tags', 'GameRules'], handles: ['SetSightRadius'], uses: ['world'], implements: ['resettable'] });
data({ id: 'Visibility', lifetime: 'round', authority: 'owner', keyedBy: 'player', fields: ['playerId', 'radius', 'visibleEntities'] });
cmd('SetSightRadius', ['playerId', 'radius']);
add(S('hud').reads, 'Visibility');
a.modules.splice(a.modules.findIndex((m) => m.id === 'dialogue'), 0,
  { id: 'speech', name: 'Voice commands', group: 'People', requires: ['communication'], needs: ['speech-recognition'], line: 'Phrases players say out loud, recognised and passed to the game.' });
sys({ id: 'speech', name: 'Voice commands', layer: 'systems', pattern: 'Recogniser', instance: 'game', role: 'service', phase: 'input', when: ['speech'],
  purpose: 'Takes phrases a player\'s machine recognised from the phrase table, checks them, and announces them. The recognising happens on the player\'s machine, so the server treats it as a claim.',
  owns: ['Phrases'], reads: ['PhraseDefs', 'Channels'], handles: ['ReportPhrase'], emits: ['PhraseHeard'], uses: ['session'], implements: ['resettable'] });
data({ id: 'Phrases', lifetime: 'round', authority: 'server', keyedBy: 'player', fields: ['playerId', 'phraseId', 'at', 'loudness'] });
data({ id: 'PhraseDefs', lifetime: 'content', authority: 'replicated', keyedBy: 'game', fields: ['phraseId', 'variants', 'meaning'] });
add(S('content').owns, 'PhraseDefs');
cmd('ReportPhrase', ['playerId', 'phraseId', 'confidence']);
ev('PhraseHeard', ['playerId', 'phraseId'], ['progress']);
add(S('perception').listens, 'PhraseHeard');

/* ---------- 7. network models ---------- */
a.interfaces.push({ id: 'netmodel', name: 'Network model', methods: ['sync(state, inputs)'], line: 'How machines agree: the server decides, clients predict and roll back, or everyone simulates the same inputs.' });
S('sync').uses = ['network', 'netmodel'];
S('sync').purpose = 'Decides what each machine receives from each piece of data\'s authority mark, and how machines agree, by the network model.';
a.strategies.push(
  { id: 'net-authoritative', name: 'Server decides', implements: 'netmodel', when: ['online'], line: 'The server runs the game; clients send commands and see results.' },
  { id: 'net-predicted', name: 'Predict and roll back', implements: 'netmodel', when: ['online'], needs: ['prediction'], line: 'Clients run their own movement ahead and correct from the server (fast physics games).' },
  { id: 'net-lockstep', name: 'Deterministic lockstep', implements: 'netmodel', when: ['online'], needs: ['lockstep'], line: 'Every machine runs the same simulation from the same inputs (huge simulations).' });

/* ---------- 8. thicker modules ---------- */
const grid = S('grid');
grid.ticks = true;
grid.purpose = 'The board: cells, the active piece and what comes next. Pieces spawn, step down on their own at the board\'s speed, lock after a delay, and the grid rule settles the board.';
add(grid.handles, 'SpawnPiece', 'LockPiece');
add(grid.emits, 'PieceLocked', 'BoardFull');
add(grid.uses, 'random');
D('GridState').fields = ['cells', 'activePiece', 'next', 'hold', 'stepAt', 'lockAt'];
D('GridState').timed = true;
D('GridDefs').fields = ['width', 'height', 'pieces', 'stepMs by level', 'lockDelayMs'];
C('MoveOnGrid').payload = ['piece', 'move (left | right | rotate cw | rotate ccw | soft drop | hard drop | hold)'];
cmd('SpawnPiece', ['pieceId']);
cmd('LockPiece', []);
ev('PieceLocked', ['cells'], ['progress', 'cue']);
ev('BoardFull', [], ['outcome']);
a.strategies.push({ id: 'win-board-full', name: 'Lose when the board fills', implements: 'winrule', when: ['grid'], line: 'Game over when a new piece cannot spawn.' });

const cards = S('cards');
cards.purpose = 'Each player\'s deck for the run, and the piles in a fight: draw, hand, discard, exhaust. Playing a card checks its cost (an attribute such as energy) and applies its effects.';
add(cards.owns, 'DeckList');
add(cards.handles, 'ExhaustCard', 'DiscardHand', 'UpgradeCard', 'RemoveCard');
add(cards.listens, 'TurnEnded');
data({ id: 'DeckList', lifetime: 'run', authority: 'owner', keyedBy: 'player', fields: ['playerId', 'cards (cardId, upgraded)'] });
D('Decks').lifetime = 'encounter';
D('Decks').fields = ['playerId', 'draw', 'hand', 'discard', 'exhaust'];
D('CardDefs').fields = ['cardId', 'cost', 'effects', 'rarity', 'exhausts', 'upgradesTo', 'retain'];
cmd('ExhaustCard', ['playerId', 'cardId']);
cmd('DiscardHand', ['playerId']);
cmd('UpgradeCard', ['playerId', 'cardId']);
cmd('RemoveCard', ['playerId', 'cardId']);

const prod = S('production');
prod.purpose = 'Machines with a recipe pull inputs from their input container, work over time, and push outputs to their output container, so belts and arms can move items on.';
add(prod.reads, 'Inventories');
prod.sends = ['TransferItems', 'RemoveItem', 'AddItem'];
M('production').requires = ['building', 'inventory'];

const build = S('building');
build.purpose = 'Places, upgrades and sells structures, on free ground or on fixed plots. Each structure is an entity, so it can have stats, abilities and containers.';
add(build.owns, 'Plots');
add(build.handles, 'UpgradeStructure', 'SellStructure');
build.sends = ['SpawnEntity', 'DespawnEntity', { id: 'SpendCurrency', optional: true }, { id: 'GrantCurrency', optional: true }];
add(build.implements, 'resettable');
D('StructureDefs').fields = ['structureId', 'footprint', 'cost', 'entityDef', 'upgradesTo (one or a choice)', 'refund'];
data({ id: 'Plots', lifetime: 'round', authority: 'replicated', keyedBy: 'entity', fields: ['plotId', 'structure', 'tier'] });
cmd('UpgradeStructure', ['playerId', 'entityId', 'to'], { reply: true, tags: ['choice'] });
cmd('SellStructure', ['playerId', 'entityId'], { tags: ['choice'] });
M('building').needs = ['runtime-spawn', 'world-pointer'];

const lv = S('levels');
lv.purpose = 'Which level or area is loaded, which are done, and what comes next: a fixed next level, or a choice of doors with their rewards.';
add(lv.handles, 'ChooseNext');
add(lv.emits, 'ChoicesOffered');
add(lv.implements, 'resettable');
D('LevelDefs').fields = ['levelId', 'map', 'next (one, or choices with rewards)', 'rulesOverride'];
D('LevelState').fields = ['levelId', 'completed', 'offered'];
cmd('ChooseNext', ['playerId', 'choice'], { tags: ['choice'] });
ev('ChoicesOffered', ['choices'], ['menu']);

const at = S('attributes');
add(at.listens ||= [], 'TurnEnded');
at.purpose += ' Effects can last seconds, turns or forever.';
D('EffectDefs').fields = ['effectId', 'duration (instant | seconds | turns | forever)', 'modifiers', 'grantsTags', 'stacking', 'cue'];
a.interfaces.find((i) => i.id === 'effectcalc').methods = ['apply(effect, source, target)'];
a.interfaces.find((i) => i.id === 'effectcalc').line = 'Works out how an effect changes attributes, seeing both the source and the target (strength, weakness, block absorbs first).';
const ab = S('abilities');
add(ab.handles, 'RevokeAbility');
D('AbilityDefs').fields = ['abilityId', 'cost', 'cooldown', 'blockedBy', 'effects', 'tags', 'modifiedBy (tags that change its effects)'];
cmd('RevokeAbility', ['entityId', 'abilityId']);
E('Hit').payload = ['source', 'target', 'weaponId', 'abilityId'];

const win = S('win');
add(win.reads, 'Roles', 'Players');
a.strategies.push(
  { id: 'win-any', name: 'Any of several rules', implements: 'winrule', when: ['win'], line: 'Combine rules: the first that is met decides (tasks done, or impostors outnumber crew).' },
  { id: 'win-roles', name: 'Side conditions', implements: 'winrule', when: ['roles'], line: 'Each side wins when its own condition holds.' });
D('ObjectiveDefs').fields = ['objectiveId', 'counts (event, target)', 'required', 'perPlayer', 'reward'];
D('ObjectiveState').fields = ['objectiveId', 'playerId (when per player)', 'count', 'done'];

const cal = S('calendar');
add(cal.handles, 'RequestSleep');
add(cal.emits, 'DayEnded');
cal.sends = ['StartScope', 'EndScope'];
cal.purpose = 'Time of day, days and seasons. When every player has gone to sleep (or time runs out) the day ends: a day scope closes, saving happens, and a new day starts.';
D('Calendar').fields = ['day', 'season', 'timeOfDay', 'asleep'];
cmd('RequestSleep', ['playerId'], { tags: ['input'] });
ev('DayEnded', ['day'], ['savepoint', 'hud']);
add(S('waves').listens ||= [], 'EntityDespawned');
add(S('shop').listens ||= [], 'ScopeStarted');

/* ---------- 9. engine mapping ---------- */
const cap = (id) => a.capabilities.find((c) => c.id === id);
Object.assign(cap('saved-per-player'), { name: 'Saved data per player (local save file)', ue: 'yes', unity: 'yes', godot: 'yes', uefn: 'yes' });
a.capabilities.push(
  { id: 'cloud-saves', name: 'Saves kept online across devices', ue: 'partial', unity: 'partial', godot: 'build', uefn: 'yes' },
  { id: 'prediction', name: 'Client prediction and rollback', ue: 'partial', unity: 'partial', godot: 'build', uefn: 'no' },
  { id: 'lockstep', name: 'Deterministic lockstep simulation', ue: 'build', unity: 'build', godot: 'build', uefn: 'no' },
  { id: 'per-player-vision', name: 'Different view of the world per player (fog of war)', ue: 'partial', unity: 'partial', godot: 'partial', uefn: 'no' },
  { id: 'speech-recognition', name: 'Recognising spoken phrases', ue: 'partial', unity: 'partial', godot: 'build', uefn: 'no' },
  { id: 'world-pointer', name: 'Pointing at places in the world (mouse or touch)', ue: 'yes', unity: 'yes', godot: 'yes', uefn: 'partial' });
a.homes.splice(2, 0, { match: { authority: 'group' }, ue: 'Replicated with a custom relevancy or condition per group', unity: 'NetworkVariable with per-client visibility', godot: 'Synchronizer with a visibility filter per peer', uefn: 'Server-side map, shown only through each player\'s UI' });

fs.writeFileSync(P, `${JSON.stringify(a, null, 2)}\n`);
console.log('v0.3 written:', a.systems.length, 'systems,', a.modules.length, 'modules,', a.data.length, 'data,', a.commands.length, 'commands,', a.events.length, 'events');
