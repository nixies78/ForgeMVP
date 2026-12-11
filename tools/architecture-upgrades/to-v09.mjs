// v0.8 -> v0.9: effects for the commands that stopped chains, system reactions, content triggers, win rules that
// send DeclareOutcome, multi-send links, waits, outcome order and per-holder lifetimes. Idempotent.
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
const newData = (d) => { const i = a.data.findIndex((x) => x.id === d.id); if (i < 0) a.data.push(d); else a.data[i] = d; };
const handles = (sid, ids) => { const s = sys(sid); s.handles = [...new Set([...(s.handles || []), ...ids])]; };
const emits = (sid, ids) => { const s = sys(sid); s.emits = [...new Set([...(s.emits || []), ...ids])]; };
const owns = (sid, ids) => { const s = sys(sid); s.owns = [...new Set([...(s.owns || []), ...ids])]; };

a.version = '0.9.0-draft';
a._note = a._note.replace(/DRAFT v0\.\d+ \([0-9-]+\)/, 'DRAFT v0.9 (2026-12-11)');
const NOW = 'default(ClockState.now, 0)';

/* ---- payloads, data, commands and events v0.9 adds ---- */
addField(data('ClockState').fields, 'now (seconds of game time since the match began; a scenario\'s wait moves it, scaled by the time scales)');
addField(cmd('SpawnEntity').payload, 'controlled (true when the owner player controls it: Players.entityId is set)');
addField(cmd('GrantUnlock').payload, 'for (empty: this player; a team id or \'game\': everyone on it shares the unlock)');
addField(cmd('AdvancePhase').payload, 'to (empty: the next phase in PhaseDefs)');
newData({ id: 'WorldUnlocks', lifetime: 'match', authority: 'server', keyedBy: 'game', fields: ['for (a team id or \'game\')', 'unlocks'], line: 'Unlocks shared by a team, a force or the whole game (research in a factory game, a door everyone opened).' });
newData({ id: 'PhaseDefs', lifetime: 'content', authority: 'server', keyedBy: 'game', fields: ['phase', 'next', 'seconds (empty: until something advances it)'], line: 'The phases of a match in order (lobby, play, meeting, results), read by AdvancePhase.' });
owns('progression', ['WorldUnlocks']);
owns('content', ['PhaseDefs']);
newCmd({ id: 'DeclareOutcome', payload: ['winner', 'loser', 'reason'], line: 'Sent by a win rule (or a game link) when the game is decided. Refused once an outcome is set, so the first rule met decides.' });
newCmd({ id: 'ResolveVote', payload: ['voteId'], line: 'Counts the ballots and announces the result. The voting system sends it when everyone eligible has voted or the vote timer ends.' });
newCmd({ id: 'JoinEncounter', payload: ['encounterId', 'entityId'], line: 'Adds a spawned entity to an encounter\'s living members. The encounters system sends it when an entity owned by an encounter spawns.' });
newCmd({ id: 'MarkDefeated', payload: ['entityId'], line: 'Takes a dead entity out of the open encounter; the last one clears it. The encounters system sends it on Died.' });
newEv({ id: 'VoteCast', payload: ['voteId', 'playerId'] });
newEv({ id: 'WeaponEquipped', payload: ['playerId', 'weaponId'] });
newEv({ id: 'Teleported', payload: ['entityId', 'at'] });
newEv({ id: 'TimeScaled', payload: ['layer', 'scale'] });
newEv({ id: 'SquadDisbanded', payload: ['squadId'] });
handles('win', ['DeclareOutcome']);
handles('voting', ['ResolveVote']);
handles('encounters', ['JoinEncounter', 'MarkDefeated']);
emits('voting', ['VoteCast']);
emits('combat', ['WeaponEquipped']);
emits('motion', ['Teleported']);
emits('clock', ['TimeScaled']);
emits('squads', ['SquadDisbanded']);

/* ---- command effects ---- */
const E = (id, effect, refuse) => { const c = cmd(id); c.effect = effect; if (refuse) c.refuse = refuse; };
E('StartTimer', [{ data: 'Timers', op: 'upsert', match: { name: 'cmd.name' }, set: { endsAt: `${NOW} + cmd.seconds`, for: 'cmd.for', data: 'cmd.data', paused: 'false' } }]);
// Time: one named scale per layer; with seconds, a timer named scale:<layer> puts it back (the clock reacts).
E('SetTimeScale', [
  { data: 'ClockState', op: 'upsert', match: {}, set: { 'scales[cmd.layer]': 'cmd.scale' }, emits: [{ event: 'TimeScaled', map: { layer: 'cmd.layer', scale: 'cmd.scale' } }] },
  { data: 'Timers', op: 'upsert', match: { name: "'scale:' + cmd.layer" }, if: "default(cmd.seconds, 0) > 0", set: { endsAt: `${NOW} + cmd.seconds`, for: "''", data: 'cmd.layer', paused: 'false' } }
]);
E('PauseTimer', [{ data: 'Timers', op: 'update', match: { name: 'cmd.name' }, set: { paused: 'cmd.paused' } }]);
// Motion.
E('SetMoveResource', [{ data: 'Motion', op: 'upsert', match: { entityId: 'cmd.entityId' }, set: { 'resources[cmd.resource]': 'cmd.value' } }]);
E('Teleport', [{ data: 'Motion', op: 'upsert', match: { entityId: 'cmd.entityId' }, set: { position: 'cmd.at', velocity: 'if(cmd.resetVelocity, [0, 0, 0], old.velocity)' }, emits: [{ event: 'Teleported', map: { entityId: 'cmd.entityId', at: 'cmd.at' } }] }]);
// Tallies that count time.
E('StartTallyTimer', [{ data: 'Tallies', op: 'upsert', match: { for: 'cmd.for', name: 'cmd.name', key: 'cmd.key' }, set: { timerStartedAt: NOW } }]);
E('StopTallyTimer', [{ data: 'Tallies', op: 'update', match: { for: 'cmd.for', name: 'cmd.name', key: 'cmd.key' }, if: 'exists(old.timerStartedAt)', set: { previous: 'default(old.value, 0)', value: `${NOW} - old.timerStartedAt`, timerStartedAt: 'null' }, emits: [{ event: 'TallyChanged', map: { for: 'cmd.for', name: 'cmd.name', key: 'cmd.key', value: 'row.value', previous: 'row.previous' } }] }]);
// Dialogue: the node's "sends" run through the triggers system's content table.
E('StartDialogue', [{ data: 'Conversations', op: 'upsert', match: { playerId: 'cmd.playerId' }, set: { nodeId: 'cmd.nodeId', history: 'append(default(old.history, []), cmd.nodeId)' }, emits: [{ event: 'DialogueLine', map: { playerId: 'cmd.playerId', nodeId: 'cmd.nodeId' } }] }]);
// Offers: the first entries of the pool, in order (the dry run has no shuffle).
E('MakeOffer', [{ data: 'Offers', op: 'insert', let: { pool: 'RewardPools[cmd.poolId]' }, set: { playerId: 'cmd.playerId', offerId: "cmd.poolId + '#' + (count(Offers) + 1)", choices: 'take(default(pool.entries, []), default(cmd.count, default(pool.count, 3)))', picked: "''" }, emits: [{ event: 'OfferMade', map: { playerId: 'cmd.playerId', offerId: 'row.offerId', choices: 'row.choices' } }] }]);
E('PickOffer', [{ data: 'Offers', op: 'update', match: { offerId: 'cmd.offerId' }, set: { picked: 'cmd.choice' }, emits: [{ event: 'OfferPicked', map: { playerId: 'cmd.playerId', offerId: 'cmd.offerId', reward: 'cmd.choice' } }] }],
  "not exists(Offers[cmd.offerId]) or default(Offers[cmd.offerId].picked, '') != ''");
// Reveals.
E('RevealTo', [{ data: 'Reveals', op: 'upsert', match: { playerId: 'cmd.playerId', what: 'cmd.what' }, set: { value: 'cmd.summary', until: `if(default(cmd.seconds, 0) > 0, ${NOW} + cmd.seconds, null)` }, emits: [{ event: 'Revealed', map: { playerId: 'cmd.playerId', what: 'cmd.what' } }] }]);
E('HideFrom', [{ data: 'Reveals', op: 'remove', match: { playerId: 'cmd.playerId', what: 'cmd.what' }, any: ['what'] }]);
// Encounters: members join when an entity the encounter owns spawns, and leave when they die.
E('StartEncounter', [{ data: 'EncounterState', op: 'upsert', match: { encounterId: 'default(cmd.encounterId, cmd.poolId)' }, set: { alive: '[]', cleared: 'false', group: '1' }, emits: [{ event: 'EncounterStarted', map: { encounterId: 'row.encounterId' } }] }]);
E('JoinEncounter', [{ data: 'EncounterState', op: 'update', match: { encounterId: 'cmd.encounterId' }, set: { alive: 'addTo(old.alive, cmd.entityId)' } }]);
E('MarkDefeated', [{ data: 'EncounterState', op: 'update', match: { cleared: 'false' }, if: 'has(old.alive, cmd.entityId)', set: { alive: 'removeFrom(old.alive, cmd.entityId)', cleared: 'count(removeFrom(old.alive, cmd.entityId)) == 0' }, emits: [{ event: 'EncounterCleared', map: { encounterId: 'row.encounterId' }, if: 'row.cleared' }] }]);
// Squads.
E('FormSquad', [{ data: 'Squads', op: 'insert', set: { squadId: "cmd.squadDef + '#' + (count(Squads) + 1)", owner: 'cmd.owner', members: '[]', rallyPoint: 'null' }, emits: [{ event: 'SquadChanged', map: { squadId: 'row.squadId' } }] }]);
E('DisbandSquad', [{ data: 'Squads', op: 'remove', match: { squadId: 'cmd.squadId' }, emits: [{ event: 'SquadDisbanded', map: { squadId: 'cmd.squadId' } }] }]);
// Lanes.
E('FollowLane', [{ data: 'LaneProgress', op: 'upsert', match: { entityId: 'cmd.entityId' }, set: { pathId: 'cmd.pathId', distance: 'default(old.distance, 0)', blockedBy: "''" } }]);
E('StopLane', [{ data: 'LaneProgress', op: 'update', match: { entityId: 'cmd.entityId' }, set: { blockedBy: "if(cmd.reason == 'arrived', '', cmd.blocker)" }, emits: [{ event: 'LaneEnded', map: { entityId: 'cmd.entityId', pathId: 'old.pathId' }, if: "cmd.reason == 'arrived'" }] }]);
// Phases.
E('AdvancePhase', [{ data: 'MatchState', op: 'upsert', match: {}, let: { to: "default(cmd.to, default(PhaseDefs[old.phase].next, ''))" }, if: "to != ''", set: { phase: 'to', startedAt: NOW }, emits: [{ event: 'PhaseChanged', map: { from: 'old.phase', to: 'row.phase' } }] }]);
// Votes: one open vote at a time. The voting system resolves it when everyone eligible has voted.
E('CallVote', [{ data: 'Votes', op: 'insert', set: { voteId: "'vote#' + (count(Votes) + 1)", options: '[]', ballots: '[]', eligible: 'if(count(cmd.eligible) > 0, cmd.eligible, Players.playerId)' }, emits: [{ event: 'VoteStarted', map: { voteId: 'row.voteId', topic: 'cmd.topic' } }] }],
  'count(Votes) > 0');
E('CastVote', [{ data: 'Votes', op: 'update', match: {}, in: 'ballots', entry: { playerId: 'cmd.playerId' }, set: { option: 'cmd.option' } },
  { op: 'none', emits: [{ event: 'VoteCast', map: { voteId: 'Votes.voteId', playerId: 'cmd.playerId' } }] }],
  'count(Votes) == 0 or (count(Votes.eligible) > 0 and not has(Votes.eligible, cmd.playerId))');
// CastVote's first step adds the ballot: an update on an "in" list adds the entry when it is new? No: use upsert.
cmd('CastVote').effect[0].op = 'upsert';
E('ResolveVote', [
  { op: 'none', let: { picks: 'default(Votes[cmd.voteId].ballots.option, [])', result: 'mostCommon(picks)' }, emits: [{ event: 'VoteResolved', map: { voteId: 'cmd.voteId', result: "default(result, '')", tied: 'count(picks) > 0 and result == null', skipped: "result == 'skip' or count(picks) == 0", counts: 'count(picks)' } }] },
  { data: 'Votes', op: 'remove', match: { voteId: 'cmd.voteId' } }
], 'not exists(Votes[cmd.voteId])');
// Cards: piles are lists of card ids; the top of the draw pile is its first entry.
E('AddCard', [
  { data: 'DeckList', op: 'upsert', match: { playerId: 'cmd.playerId' }, if: "default(cmd.pile, 'deck') == 'deck'", set: { cards: 'append(default(old.cards, []), cmd.cardId)' } },
  { data: 'Decks', op: 'upsert', match: { playerId: 'cmd.playerId' }, let: { pile: "default(cmd.pile, 'deck')" }, if: "pile != 'deck'", set: { '[pile]': 'append(default(old[pile], []), cmd.cardId)' } },
  { op: 'none', emits: [{ event: 'CardMoved', map: { playerId: 'cmd.playerId', cardId: 'cmd.cardId', from: "''", to: "default(cmd.pile, 'deck')" } }] }
]);
E('ShuffleDeck', [{ data: 'Decks', op: 'upsert', match: { playerId: 'cmd.playerId' }, set: { draw: 'concat(default(old.draw, []), default(old.discard, []))', discard: '[]' } }]);
E('DrawCards', [{ data: 'Decks', op: 'update', match: { playerId: 'cmd.playerId' },
  let: { short: 'count(old.draw) < default(cmd.count, 1)', pile: 'if(short, concat(old.draw, old.discard), old.draw)', n: 'min(default(cmd.count, 1), count(pile))' },
  set: { hand: 'concat(old.hand, take(pile, n))', draw: 'drop(pile, n)', discard: 'if(short, [], old.discard)' },
  emits: [{ event: 'CardDrawn', forEach: 'take(pile, n)', map: { playerId: 'cmd.playerId', cardId: 'item' } }] }]);
E('PlayCard', [{ data: 'Decks', op: 'update', match: { playerId: 'cmd.playerId' },
  let: { def: 'CardDefs[cmd.cardId]', goes: "if(def.type == 'power', 'none', if(def.exhausts or has(def.flags, 'exhaust'), 'exhaust', 'discard'))" },
  set: { hand: 'removeOne(old.hand, cmd.cardId)', discard: "if(goes == 'discard', append(old.discard, cmd.cardId), old.discard)", exhaust: "if(goes == 'exhaust', append(default(old.exhaust, []), cmd.cardId), old.exhaust)" },
  emits: [{ event: 'CardPlayed', map: { playerId: 'cmd.playerId', cardId: 'cmd.cardId', target: 'cmd.target' } }] }],
  'not has(Decks[cmd.playerId].hand, cmd.cardId)');
E('ExhaustCard', [{ data: 'Decks', op: 'update', match: { playerId: 'cmd.playerId' }, if: 'has(old.hand, cmd.cardId)', set: { hand: 'removeOne(old.hand, cmd.cardId)', exhaust: 'append(default(old.exhaust, []), cmd.cardId)' }, emits: [{ event: 'CardMoved', map: { playerId: 'cmd.playerId', cardId: 'cmd.cardId', from: "'hand'", to: "'exhaust'" } }] }]);
E('DiscardHand', [{ data: 'Decks', op: 'update', match: { playerId: 'cmd.playerId' }, set: { discard: 'concat(old.discard, old.hand)', hand: '[]' } }]);
E('MoveCard', [{ data: 'Decks', op: 'update', match: { playerId: 'cmd.playerId' }, if: 'has(old[cmd.from], cmd.cardId)',
  set: { '[cmd.from]': 'removeOne(old[cmd.from], cmd.cardId)', '[cmd.to]': "if(cmd.position == 'top', concat([cmd.cardId], default(old[cmd.to], [])), append(default(old[cmd.to], []), cmd.cardId))" },
  emits: [{ event: 'CardMoved', map: { playerId: 'cmd.playerId', cardId: 'cmd.cardId', from: 'cmd.from', to: 'cmd.to' } }] }]);
// Abilities: refused when not granted or cooling down. What an ability does is written in its triggers.
E('ActivateAbility', [{ data: 'GrantedAbilities', op: 'update', match: { entityId: 'cmd.entityId', abilityId: 'cmd.abilityId' }, set: { cooldownEndsAt: `${NOW} + default(AbilityDefs[cmd.abilityId].cooldown, 0)` }, emits: [{ event: 'AbilityActivated', map: { entityId: 'cmd.entityId', abilityId: 'cmd.abilityId', target: 'cmd.target' } }] }],
  `not exists(GrantedAbilities[cmd.entityId][cmd.abilityId]) or default(GrantedAbilities[cmd.entityId][cmd.abilityId].cooldownEndsAt, 0) > ${NOW}`);
E('ResetCooldown', [{ data: 'GrantedAbilities', op: 'update', match: { entityId: 'cmd.entityId', abilityId: 'cmd.abilityId' }, set: { cooldownEndsAt: `${NOW} + default(cmd.seconds, 0)` } }]);
// Loadouts, the grid, mysteries, pacing, sight, structures, machines, networks, pickups.
E('EquipWeapon', [{ data: 'Loadouts', op: 'upsert', match: { playerId: 'cmd.playerId' }, set: { equipped: 'cmd.weaponId' }, emits: [{ event: 'WeaponEquipped', map: { playerId: 'cmd.playerId', weaponId: 'cmd.weaponId' }, if: 'old.equipped != cmd.weaponId' }] }]);
E('SpawnPiece', [{ data: 'GridState', op: 'upsert', match: {}, set: { activePiece: 'default(cmd.pieceId, first(old.next))', next: 'if(exists(cmd.pieceId), old.next, drop(old.next, 1))' } }]);
E('RevealClue', [{ data: 'Secret', op: 'upsert', match: {}, set: { revealed: 'addTo(default(old.revealed, []), cmd.clueId)' }, emits: [{ event: 'ClueRevealed', map: { clueId: 'cmd.clueId' }, if: 'not has(old.revealed, cmd.clueId)' }] }]);
E('SubmitGuess', [{ data: 'Guesses', op: 'upsert', match: { playerId: 'cmd.playerId' }, set: { guess: 'cmd.answerId' }, emits: [{ event: 'GuessJudged', map: { playerId: 'cmd.playerId', right: 'cmd.answerId == Secret.answer' } }] }]);
E('HoldDirector', [{ data: 'DirectorState', op: 'upsert', match: {}, set: { phase: "'relax'", nextAt: `${NOW} + default(cmd.seconds, 0)` }, emits: [{ event: 'IntensityChanged', map: { phase: "'relax'" }, if: "old.phase != 'relax'" }] }]);
E('SetSightRadius', [{ data: 'Visibility', op: 'upsert', match: { playerId: 'cmd.playerId' }, set: { radius: 'cmd.radius' } }]);
E('RemoveStructure', [{ data: 'Structures', op: 'remove', match: { entityId: 'cmd.entityId' }, emits: [{ event: 'StructureRemoved', map: { entityId: 'cmd.entityId' } }] }]);
E('SetRecipe', [{ data: 'Machines', op: 'upsert', match: { entityId: 'cmd.entityId' }, set: { recipe: 'cmd.recipeId', progress: 'if(old.recipe == cmd.recipeId, old.progress, 0)' } }], cmd('SetRecipe').refuse);
E('ConnectNetwork', [{ data: 'Networks', op: 'upsert', match: { networkId: "default(cmd.networkId, default(first(Networks.networkId), 'net#1'))" }, set: { members: 'addTo(default(old.members, []), cmd.entityId)' }, emits: [{ event: 'NetworkChanged', map: { networkId: 'row.networkId', satisfaction: 'row.satisfaction' } }] }]);
E('SpawnPickup', [{ data: 'PickupState', op: 'insert', set: { entityId: "'pickup#' + (count(PickupState) + 1)", itemId: 'first(LootTables[cmd.tableId].entries.itemId)', count: '1' } }]);
// Ownership and shared unlocks.
const spawn = cmd('SpawnEntity').effect;
spawn.length = 1;
spawn.push({ data: 'Players', op: 'update', match: { playerId: 'cmd.owner' }, if: 'cmd.controlled', set: { entityId: 'prev.entityId' } });
const unlock = cmd('GrantUnlock');
unlock.effect = [
  { data: 'Profile', op: 'upsert', match: { playerId: 'cmd.playerId' }, if: "default(cmd.for, '') == ''", set: { unlocks: 'addTo(old.unlocks, cmd.unlockId)' }, emits: [{ event: 'Unlocked', map: { playerId: 'cmd.playerId', unlockId: 'cmd.unlockId' }, if: 'not has(old.unlocks, cmd.unlockId)' }] },
  { data: 'WorldUnlocks', op: 'upsert', match: { for: 'cmd.for' }, if: "default(cmd.for, '') != ''", set: { unlocks: 'addTo(old.unlocks, cmd.unlockId)' }, emits: [{ event: 'Unlocked', map: { playerId: 'cmd.for', unlockId: 'cmd.unlockId' }, if: 'not has(old.unlocks, cmd.unlockId)' }] }
];
// The outcome: the first rule (or link) to send it decides.
E('DeclareOutcome', [{ data: 'Outcome', op: 'upsert', match: {}, set: { winner: "default(cmd.winner, '')", loser: "default(cmd.loser, '')", reason: "default(cmd.reason, '')" }, emits: [{ event: 'OutcomeReached', map: { winner: 'row.winner', loser: 'row.loser', reason: 'row.reason' } }] }],
  'count(Outcome) > 0');

/* ---- system reactions: behaviour a system always has, written as links ---- */
const R = (sid, reacts) => {
  const s = sys(sid);
  s.reacts = reacts.map((r) => ({ ...r, copy: r.copy ?? false }));
  s.listens = [...new Set([...(s.listens || []), ...reacts.map((r) => r.on)])];
  s.sends = [...(s.sends || [])];
  reacts.forEach((r) => { if (!s.sends.some((x) => (x.id || x) === r.send) && !(s.handles || []).includes(r.send)) s.sends.push({ id: r.send, optional: true }); });
};
R('clock', [{ id: 'scale-back', on: 'TimerExpired', if: { reads: [], test: "startsWith(event.name, 'scale:')" }, send: 'SetTimeScale', map: { layer: 'event.data' }, set: { scale: 1 } }]);
R('voting', [
  { id: 'all-voted', on: 'VoteCast', if: { reads: ['Votes'], test: 'count(Votes[event.voteId].ballots) >= count(Votes[event.voteId].eligible)' }, send: 'ResolveVote', map: { voteId: 'event.voteId' } },
  { id: 'time-up', on: 'TimerExpired', if: { reads: ['Votes'], test: "event.name == 'vote' and count(Votes) > 0" }, send: 'ResolveVote', map: { voteId: 'Votes.voteId' } }
]);
R('encounters', [
  { id: 'join', on: 'EntitySpawned', if: { reads: ['EncounterState'], test: 'exists(EncounterState[event.owner])' }, send: 'JoinEncounter', map: { encounterId: 'event.owner', entityId: 'event.entityId' } },
  { id: 'defeated', on: 'Died', if: { reads: ['EncounterState'], test: "count(where(EncounterState, 'cleared', false)) > 0" }, send: 'MarkDefeated', map: { entityId: 'event.entityId' } }
]);

/* ---- content triggers: where the triggers system finds them and who holds them ---- */
sys('triggers').contentTriggers = [
  { data: 'EffectDefs', field: 'triggers', key: 'effectId', heldIn: 'ActiveEffects', holder: 'target', line: 'An active effect\'s triggers run for its target (row is the ActiveEffects row: stacks, magnitude).' },
  { data: 'AbilityDefs', field: 'triggers', key: 'abilityId', heldIn: 'GrantedAbilities', holder: 'entityId', line: 'A granted ability\'s triggers run for the entity that has it (row is the GrantedAbilities row: level).' },
  { data: 'ItemDefs', field: 'triggers', key: 'itemId', heldIn: 'Inventories', list: 'slots', holder: 'containerId', line: 'An item\'s triggers run for each container that holds it (row is the slot, plus containerId).' },
  { data: 'CardDefs', field: 'triggers', key: 'cardId', named: 'cardId', holder: 'playerId', line: 'A card\'s triggers run on events that name it (CardPlayed, CardDrawn, CardMoved), for that player.' },
  { data: 'DialogueDefs', field: 'sends', key: 'nodeId', named: 'nodeId', holder: 'playerId', on: 'DialogueLine', line: 'A dialogue line\'s sends run when the line is shown (DialogueLine), for that player.' }
];
sys('triggers').readsIf = [...new Set([...(sys('triggers').readsIf || []), 'ActiveEffects', 'DialogueDefs'])];

/* ---- win rules that send DeclareOutcome ---- */
const W = (id, params, link) => { const s = strat(id); s.params = params; s.link = { ...link, send: 'DeclareOutcome', copy: false }; };
W('win-final-level', [{ id: 'finalLevel', kind: 'value', line: 'The level id that ends the game when completed.' }, { id: 'side', kind: 'value', default: 'players', line: 'Who wins (default players).' }],
  { on: 'LevelCompleted', if: 'event.levelId == $finalLevel', set: { winner: '$side', reason: 'final level' } });
W('win-first-to', [{ id: 'target', kind: 'expression', default: 'GameRules.scoreToWin', line: 'The score that wins: an expression (default GameRules.scoreToWin).' }],
  { on: 'ScoreChanged', if: 'event.points >= $target', expr: { winner: 'event.who' }, set: { reason: 'first to the score' } });
W('win-waves', [{ id: 'lastWave', kind: 'expression', default: 'count(WaveDefs)', line: 'The wave that wins when cleared (default the number of waves).' }, { id: 'side', kind: 'value', default: 'players', line: 'Who wins.' }],
  { on: 'WaveCleared', if: 'event.wave >= $lastWave', set: { winner: '$side', reason: 'every wave cleared' } });
W('win-board-full', [{ id: 'side', kind: 'value', default: 'player', line: 'Who loses.' }],
  { on: 'BoardFull', set: { loser: '$side', reason: 'board full' } });
W('win-objectives', [{ id: 'side', kind: 'value', default: 'crew', line: 'Who wins when every real objective is done.' }],
  { on: 'ObjectiveCompleted', if: "count(where(where(ObjectiveState, 'done', true), 'fake', true)) == 0 and count(where(ObjectiveState, 'done', true)) + count(where(ObjectiveState, 'fake', true)) >= count(ObjectiveState)", set: { winner: '$side', reason: 'objectives done' } });
W('win-timer', [{ id: 'timer', kind: 'value', default: 'round', line: 'The timer whose end decides (default round).' }, { id: 'winner', kind: 'expression', default: "default(top(Scores, 'points').who, '')", line: 'Who wins when it ends: an expression (default the highest score; a side such as \'survivors\' to win by lasting).' }],
  { on: 'TimerExpired', if: 'event.name == $timer', expr: { winner: '$winner' }, set: { reason: 'time' } });
W('win-last-standing', [{ id: 'left', kind: 'expression', default: "where(LifeState, 'alive', true)", line: 'The rows still in it (default LifeState rows that are alive).' }],
  { on: 'Died', if: 'count($left) <= 1', expr: { winner: "default(first($left.entityId), '')" }, set: { reason: 'last standing' } });
W('win-vote', [{ id: 'when', kind: 'expression', line: 'When a vote result ends the game: an expression over the VoteResolved event and data.' }, { id: 'winner', kind: 'value', line: 'Who wins.' }, { id: 'loser', kind: 'value', default: '', line: 'Who loses (optional).' }],
  { on: 'VoteResolved', if: '$when', set: { winner: '$winner', loser: '$loser', reason: 'vote' } });
// win-any now brings the links of the rules it combines.
strat('win-any').line = 'Combine win rules named in the game file; each brings its own link, and the first to send DeclareOutcome decides.';

/* ---- the format, written down ---- */
const lf = a.linkFormat;
const addLf = (f) => { const i = lf.fields.findIndex((x) => x.id === f.id); if (i < 0) lf.fields.push(f); else lf.fields[i] = f; };
addLf({ id: 'sends', line: 'v0.9: several commands under one condition: [{ "send", "set", "map", "expr", "copy" }]. Every field of every command is computed from the state as it was when the link fired, then the commands are handled in order.' });
lf.expressions.functions = [...new Set([...lf.expressions.functions, 'append(list, x)', 'removeOne(list, x)', 'take(list, n)', 'drop(list, n)', 'concat(a, b, ..)', 'first(list)', 'mostCommon(list)', 'countOf(list, x)', "whereIn(Data, 'field', list)", "top(Data, 'field')"])];
lf.frame = 'Each event a scenario gives is its own frame: it and everything it causes are handled before the next given event. A given { "wait": seconds } is a frame too: game time moves on by seconds times the time scales, and every unpaused timer that ends announces TimerExpired. Inside a frame, one event at a time, first in first out. For each event: (1) the game\'s links waiting for it run, lowest order first, then file order; (2) then the reactions of the game\'s systems (a vote resolving when everyone has voted, an encounter counting its dead) and the triggers written in content that someone holds (an effect\'s, an ability\'s, an item\'s, a card\'s); (3) then the links of the rules the game picked (points by formula, payouts, win rules); (4) each command is handled at once, as it is sent: its effect changes the data before the next link reads it, and a refused command changes nothing; (5) the events a command announces join the end of the queue, except OutcomeReached, which goes ahead of any ScopeEnded still waiting; (6) after each event the win conditions are tested, and the first one met announces OutcomeReached once; (7) a ScopeEnded clears the data that lives for that scope when the frame ends (or just before that scope starts again in the same frame), so everything in the frame still reads it; data whose lifetime depends on its holder (a player\'s, a team\'s) is cleared by its holder\'s scope. A chain stops after 200 events, which is reported as a loop.';
lf.effects = 'A command may carry "effect": a list of steps { data, op: upsert | update | insert | remove | none, match: { field: expression }, set: { field: expression }, in, entry, dropIf, any, let, if, emits: [{ event, map, if, forEach }] }, and "refuse": an expression that, when true, refuses it. Expressions see cmd (the command), old (the row before; empty when new), row (the row after) and prev (the row the step before wrote). With "in", the step works on a list inside the matched row (an inventory\'s slots), finding the entry by "entry". A command with no effect is handled outside the dry run: the dry run records it as not modelled and goes on. A step may have "let" (named steps, which see cmd and old), "if" (skip the step when false) and "any" (match fields that match every row when the command leaves them empty). v0.9: a set key may be computed: "field[expression]" sets one key inside a map field (Motion.resources[cmd.resource]), and "[expression]" sets the field the expression names (a card pile). An emit with "forEach": an expression giving a list announces the event once per item, which its map reads as item. Game extensions may carry effects too.';
lf.reactions = 'v0.9: a system may carry "reacts": links it always has, in the same shape (on, if, send, map, set, expr, let). They run after the game\'s links and before the rules\' links. A game turns one off with "reactionsOff": ["<system>.<id>"]. The triggers system carries "contentTriggers": where triggers are written in content (EffectDefs, AbilityDefs, ItemDefs, CardDefs, DialogueDefs) and who holds them; each trigger is { on, if, send, set, map } and its expressions see event, row (the holder\'s row), holder and def.';
lf.scenarios = 'A game file may carry "scenarios": [{ "name", "state": { "<Data>": [rows] }, "events": [{ "id", "payload" } or { "wait": seconds }], "expect": [{ "send", "fields" }], "exact", "expectEvents": [{ "id", "payload" }], "expectState": ["expression that must be true at the end"], "chain": true }]. The checker plays the events through the frame above: links, reactions, triggers and rules send commands, effects change the state and announce events, and those run links in turn. expect matches the commands sent in order (a subsequence, or all of them with exact); expectEvents matches the events handled; expectState is tested on the final state. "chain": false plays only the events given, through the links (the v0.7 dry run).';

fs.writeFileSync(file, `${JSON.stringify(a, null, 2)}\n`);
const withEffect = a.commands.filter((c) => c.effect).length;
console.log(`v0.9: ${a.commands.length} commands (${withEffect} with effects), ${a.events.length} events, ${a.data.length} data, ${a.systems.filter((s) => s.reacts).length} systems with reactions`);
