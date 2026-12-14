# Architecture: where we are (2026-12-13)

**v0.2 to v1.0 are built and tested.** v0.2 was the first build:
- Model: `public/data/architecture/core.json`.
- Checker: `public/js/architecture/check.js`, plus the CLI `node tools/arch-check.mjs --all`.
- Map with the instances table: `public/architecture.html`.
- Ten game tests: `public/data/architecture/tests/` (brief in `game-test-brief.md`).
- Results page: `public/architecture-tests.html`.
- `npm test` passes.

**Next up: the build feedback loop.** See `support/build-feedback-loop.md`. The model upgrade scripts (v0.3 to v1.1) are in `tools/architecture-upgrades/`.

**Guide questions v2 built (2026-12-14, not committed).** The breakdown's questions are now data: `public/data/architecture/questions.json` (60 questions, 23 genre packs, 23 spec settings for the settings the waves found missing), resolved by `public/js/architecture/questions.js` into settings, modules, strategies, spec settings, starting numbers and design-document and spec sections. The fit test `node tools/questions-fit.mjs --write` answers as each of the 61 laid-out games (basic and shape answers written by hand in `question-answers.json`): the game's own pack is in the top three for all 61 and first for 55; 98% of layout modules and 99% of catalogue settings are reachable. Try it on `public/architecture-questions.html`. Tests: `tests/questions.test.mjs` (in npm test). Details: `support/architecture-review/questions-v2.md`.

**v2 questions in the live guide (2026-12-14, not committed).** The scope page now opens with "How big is this project?" and its depth decides how many questions follow: each question has a `tier` in questions.json (0 sketch, 1 standard, 2 full, 3 production); anything deeper than the project keeps its default as a best guess. The route (`public/js/route/v2-route.js`) asks: describe, players, age (not for light purposes), the basics and shape questions, the three closest genre packs, the closest Fortnite setup for that pack (`PACK_SETUPS`), then the pack and systems questions, the setup's own team and rules pages, and the feel questions. A game jam answers about 12 pages, a production about 54. `settleRoute` fills the old route fields (session, structure, extras, progress, mode, win and respawns on the rules page) so the game type and the rules page work as before; the document gains Kind of game, The basics, The shape, Systems, Design rules and What it is built from; the design record download gains an `architecture` block. Without the architecture data the old route runs. Describe your game now answers the questions too: a game named in the words that is one of the 61 laid out by hand (`question-answers.json`, `knownGame`) gives its own answers and pack, and one AI call (`server/describe-answers.mjs`, POST /api/describe-answers, needs the AI key) answers what the words say. Each guess shows ticked with a "From your description" tag and stays a guess until the creator picks. Tests: `tests/route-v2.test.mjs`, `tests/describe-step.test.mjs`.

**v1.3 built (2026-12-13, not committed).** The twelve recurring faults from waves 1 and 2 are fixed, plus the logged v1.3 items. Fixed: one outcome per scope; queue costs and overflow; repeat checks; changing maximums; knocked players; per-turn and ticking effects; the wall clock; working research, vehicles and saves; shared objectives; and new layout warnings. Upgrade: `tools/architecture-upgrades/to-v13.mjs` (after to-v12). Tests: `tests/architecture-v13.test.mjs`, and npm test now runs the v1.2 tests too. Re-check: 93 of 107 layouts unchanged; the 14 that changed recorded the old faults or relied on behaviour that is now opt-in. Details and the v1.4 list: `support/architecture-review/v1.3-results.md`.

**v1.2 built and re-run (2026-12-13, not committed).** Upgrade: `tools/architecture-upgrades/to-v12.mjs` (run after to-v11; idempotent). It adds a `gameSettings` catalogue (view, camera, platform, input, session, save, world, time, players; games give `settings`), ten new capabilities, 13 new modules (timeline, frames with net-rollback, checks, needs, queues, formations, instances, resets, market, groups, voxels, safezone, knocked), win-last-team, working racing and dialogue, settle reactions for turn rounds, 18 fixes to v1.1 faults and new expression functions. UEFN homes and roles now use Verse and Scene Graph. Tests: `tests/architecture-v12.test.mjs`. The v1.1 model and results are in `support/architecture-review/v1.1-results/`. Results: all 19 Claude layouts pass with 0 errors; the original ten average 8.6 (93% fit); the nine round-2 games Claude laid out went from 5.7 to 7.1 (61% to 76% fit), extensions from 115 to 61. Astra's Civilization VI and Gemini's The Sims 4 re-runs wait on Hodor approvals (relay preparation in the session scratchpad). The v1.3 to-do list is in `public/data/architecture/tests/summary.json` findings and `support/architecture-review/round-2-results.md`.

**v1.1 results (2026-12-11).** All ten games pass with 0 errors and 56 of 56 scenarios. Every game is fully tuned with 0 problems. Average score went from 8.2 to 8.6 and average fit from 89.9% to 92.5%. Six games now score 9: Among Us, Hades, Kingdom Rush, Phasmophobia, Slay the Spire and Tetris. Tuning gaps fell from 98 to 61. 1,095 commands were sent, 234 of them from scenarios and 51 refused on purpose. The v1.2 to-do list is in `public/data/architecture/tests/summary.json`:
- effects that half work, such as PlayCard not spending its cost, free Purchase prices and an empty GenerateRunMap;
- cell layers;
- triggers without a `match`, and target and range checks;
- order bugs, such as the Tetris double spawn and Hades' reset wiping the new chamber;
- resource costs and maximums;
- checker gaps, such as misspelled tuning keys and field shapes.

**v1.1 was built (2026-12-11).** The model, checker and tests were changed for the six v1.0 findings and the tuning pass's gaps. Model changes are in the scratchpad script to-v11.mjs, run after to-v10. The v1.0 model and results are kept in `support/architecture-review/v1.0-results/`. 117 of 150 commands now have effects (95 in v1.0). New:
- **Effects for the remaining inputs:** Interact (held or instant), UseItem, Purchase, StartTurns and EndTurn, ActOnCell, ApplyArea, Craft, TransferItems, UpgradeSkill, PickUpItem, SetItemState, ChooseNext, GenerateRunMap, ChooseNode, DisconnectNetwork, ApplyForce and SetWeather.
- **Triggers:** ability triggers are scoped by the holder, with an optional `match`; item triggers are scoped to the container an event names; triggers may send more commands.
- **Order:** win conditions are tested at the end of the frame (and before a ScopeEnded), so revives come first; reactions can be `late` (after the rules); one rule setting can read another.
- **Damage:** chance, rolled ranges, crits, resist percent and absorbing attributes; per-entity maximums; timed effects that end; Kill carries `by`; AttributeState is keyed by entity then attribute.
- **Spawning:** spawns get their start tags, attributes and abilities.
- **Refuses** for PickOffer, PlayCard cost, ActivateAbility blockedBy, UpgradeStructure, PlaceStructure footprints and materials, MoveOnGrid after the outcome, and MoveAction while Frozen; `expect` can name a refused send; expectState uses keys.
- **Genre cores:** Tetris hold, kicks, O not turning, bag, lock delay, drop distance and T-spins; held actions; machines, crops and weather on the clock; squads that respawn and disband; encounter groups that advance; sleep that waits for every player; win-timer ties.
- **New fields for the tuning gaps;** `tuning` maps on GameRules, EntityDefs and StructureDefs.
- **New expression functions:** roll, chance, hasItems, after, footprintAt and corners; the scenario's random reaches command effects.

**Real numbers: the tuning pass on v1.0 (same day).** Each game file now has `tuning` (real rows for every content table: 2,553 rows across the ten games), `tuningNote` (where the numbers come from) and `tuningGaps` (98 settings no table can hold). They are checked by `tuningProblems` in `public/js/architecture/explorer.js`, also available as `node tools/arch-tuning.mjs <id> | --all`, and shown on `public/architecture-explorer.html`, where each enemy, unit and tower shows its health, speed and damage at a glance. The model was not changed and no game was re-scored. Gaps for v1.1, in order of how many games hit them:
- **Health has one maximum for everyone:** AttributeDefs.max caps the juggernaut (Kingdom Rush) and big monsters (Stardew). Each entity type needs its own maximum.
- **Damage maths:** min-max ranges, crits, multipliers and multi-hit counts; armour, block and resistances absorbing damage first; Strength, Weak and Vulnerable (Kingdom Rush, Hades, Slay the Spire, Stardew, Factorio).
- **How long a timed effect lasts** has no number (only a duration kind), and neither does splash radius or chance effects.
- **What belongs to which level:** WaveDefs, PathDefs and RoomDefs have no level key (Kingdom Rush, Celeste).
- **Prices in more than one currency or material** (Stardew buildings, Factorio research packs), quality multipliers, and drop and rarity odds.
- **Per-game tuning the model has no table for:** meeting and vision timers (Among Us), machine and mining speeds and pollution (Factorio), DAS/ARR and scoring tables (Tetris), demolition (Rocket League), spring and block timings (Celeste).


**v0.3 is built and re-tested (same day).** The model was changed for the ten v0.2 findings, and all ten agents re-laid out their games:
- Average score went from 4.7 to 5.9.
- Seven of ten games now "fit with extensions"; Factorio, Rocket League and Among Us still strain.
- Extensions went from 333 to 276.
- The v0.2 model and results are kept in `support/architecture-review/v0.2-results/`.
- Each game file keeps its v0.2 score under `previous`.

**v0.6 is built and re-tested (same day).** The model was changed for the eight v0.5 findings, and all ten agents re-laid out their games:
- Extensions went from 162 to 114. Slay the Spire went from 21 to 2, Kingdom Rush from 14 to 4, Hades from 8 to 4.
- Average fit went from 74% to 79%, but the average score only from 7.2 to 7.3 (Kingdom Rush rose to 8). Agents held scores because much of each game now lives in link chains the checker cannot fully check, and the genre-defining parts of Among Us, Factorio and Stardew are still extensions.
- 178 links, none with a condition in plain words. No game has a checker error. Among Us still strains.
- New in the model:
  - richer links (`use`, structured `if`, `set`, `map`, `expr`, `forEach`, `order`; `linkFormat` in core.json);
  - fuller payloads;
  - a tallies module with saved bests;
  - payout rules;
  - grant, upgrade and remove offers, a shop that sells cards and unlocks, ranked building skills;
  - encounters, a run map and chunked procgen;
  - lifespans, MoveToLocation (replaces MovePlayerTo), Teleport and SetAiGoal;
  - reveals, a director (system `pacing`), and batch TransferItems.
- Checker: it validates link fields, notes conditions in plain words and unordered links on one event, and refuses two things of the same kind with the same name. That last check came from a real bug: two systems called director.
- The v0.5 model, results and findings are kept in `support/architecture-review/v0.5-results/`.
- `npm test` passes.

**v1.0 is built and re-tested (2026-12-11).** The model was changed for the v0.9 findings, and all ten agents re-laid out their games:
- Average score 8.1 to 8.2: Kingdom Rush joins Among Us at 9 ("fits"); the rest score 8. Average fit 88.2% to 89.9%. Extensions stay at 41 (Hades, Among Us and Kingdom Rush need none). 274 links.
- 50 scenarios, all passing, playing 961 events (653 on v0.9). 122 commands came straight from scenarios as player input, and 30 were refused on purpose. Commands that stop a scenario fell from 7 to 5.
- New in the model and checker:
  - scenario steps that send a command (`{ send, fields }`), refuse first;
  - effects for the genre cores: ApplyEffect changes attributes and zero health kills; the grid moves, rotates, drops, locks, clears and spawns on a gravity timer; MoveAction spends resources; building places, upgrades and sells with costs; waves spawn and count down; sleeping ends the day scope; AssignRoles and AssignObjectives deal; offers pick by weight and grant; encounters and squads spawn;
  - data name their `key` and `holder`; `keptBy` keeps currencies across scopes; `forget` removes an entity's rows; `nextId` makes ids from a counter;
  - waits step from timer to timer; timers on game or real time, repeating with `every`, with their own `scope`;
  - content triggers checked like links and scoped (abilities, items, effects); dialogue runs its own sends; `copy` reaches `sends` entries; link `forEach` over a list;
  - win conditions send DeclareOutcome with a reason; win-timer ties go to a draw or overtime; new win-tally-target and win-lives-out; "nothing reacts" notes count links and reactions;
  - new functions nextId, pick, shuffle, repeatEach, keys, values, without, whereHas, pairs and the grid's shift, rotate, overlaps, outside, dropDistance, fullLines, clearLines; `''` is empty.
- The v0.9 model, results and findings are kept in `support/architecture-review/v0.9-results/`.
- `npm test` passes (44 files; 166 architecture tests).

The v1.1 to-do list is in `tests/summary.json`. It includes faults the agents found in v1.0 itself:
- effects for the inputs that remain: Interact, UseItem, Purchase, EndTurn and StartTurns, ActOnCell, Craft, TransferItems, UpgradeSkill, PickUpItem, ChooseNext, ApplyArea;
- triggers scoped by holder with an optional match (boons that react to the attack they modify), item triggers scoped to the user, and more commands triggers may send;
- an order for reactions against links and rules (the grid's next spawn after the clear's rules; revives before the lose test), `by` on zero-health, 0-0 ties, overtime timers kept across the round, the second encounter group, sleep waiting for every player;
- missing refuses: PickOffer off the offer, PlayCard cost, ActivateAbility blockedBy, UpgradeStructure upgradesTo, footprints, grid input after the outcome; `expect` that can list a refused send;
- declared keys in expectState, `for` on CancelTimer and PauseTimer, forget across saved data and scope resets, start values on spawn, AssignRoles shuffled over players;
- the genre cores' remaining parts: block absorbing damage, held actions, machines and crops on the clock, Tetris hold, lock delay, kicks and spins.

**v0.9 is built and re-tested (2026-12-11).** The model was changed for the v0.8 findings, and all ten agents re-laid out their games:
- Average score 8.0 to 8.1 (Among Us up to 9, "fits"; the rest at 8). Average fit 86.5% to 88.2%, up in every game but Hades (92%, unchanged). Extensions 44 to 41 (Factorio 9 to 6).
- Links 309 to 263, as 42 links now send several commands. All 50 scenarios pass, playing 653 events (434 in v0.8). Between them they use 42 waits, and their chains include 40 commands sent by content triggers, 15 by reactions and 26 by rule links. Only 7 commands are still "not modelled" in any scenario, down from 29. Every game passes the checker with 0 errors.
- New in the model and checker:
  - effects for 41 more commands (80 in all): time scales, pause, move resources, teleport, tally timers, dialogue, offers, reveals, encounters (with JoinEncounter and MarkDefeated), squads, lanes, phases (PhaseDefs), votes (ResolveVote), card piles, ActivateAbility, and more;
  - system reactions (`reacts`, in link shape; `reactionsOff` in a game): the clock's scale-back, voting resolving, encounters counting their members;
  - triggers written in content run for whoever holds them (the triggers system's `contentTriggers`: EffectDefs, AbilityDefs, ItemDefs, CardDefs, DialogueDefs);
  - DeclareOutcome, and win rules (final level, first to, waves, board full, objectives, timer, last standing, vote) that bring their own link, with settings that have defaults; win-any brings the links of the rules it lists;
  - links with `sends`: several commands, all worked out from the state as it was;
  - game time (`ClockState.now`) and `{ "wait": seconds }` scenario steps that end timers;
  - OutcomeReached ahead of a waiting ScopeEnded; scope data cleared at the end of the frame; per-holder lifetimes; ScopeEnded `for` clears one holder;
  - SpawnEntity `controlled`, GrantUnlock `for` with WorldUnlocks;
  - computed set keys, `prev` and emits with `forEach` in effects; new functions append, removeOne, take, drop, concat, first, mostCommon, countOf, whereIn, top;
  - the map shows reactions and content triggers; the results page shows reactions, multi-command links and who sent each command.
- The v0.8 model, results and findings are kept in `support/architecture-review/v0.8-results/`.
- `npm test` passes (44 files; 157 architecture tests).

The v1.0 to-do list (done) was:
- scenarios that can start from a command, run through its refuse and effect (six games asked for this);
- check content triggers like links; scope ability and item triggers; dialogue sends without the triggers module; sends entries inherit `copy`;
- time: a wait stepped from timer to timer (today one scale covers the whole wait), game or real time per timer, timed scales that cannot freeze the clock, the grid on the clock;
- data that names its key and holder field (PickOffer is always refused; ActiveEffects never clear by holder), kept currencies honoured by scope clearing, entity data cleared with its entity, ids from a counter, SpawnEntity refusing a duplicate;
- '' treated as empty by default() and exists() (Factorio's network, Kingdom Rush's lanes); SetRecipe reading WorldUnlocks; CallVote's eligible without ghosts; RevealTo storing the value; PickOffer granting; StartEncounter spawning its group;
- win conditions through DeclareOutcome with a reason; rules for a tally target, lives out and overtime; "nothing reacts" notes counting reactions;
- the genre cores: ApplyEffect to AttributeState and Kill at zero health, LockPiece and ClearCells, movement, build, upgrade and sell, StartWave, the farm day, AssignRoles and AssignObjectives.

**v0.8 is built and re-tested (2026-12-11).** The model was changed for the v0.7 findings, and all ten agents re-laid out their games, then updated their scenarios after fixes the run found:
- Every game scores 8 (average 7.8 to 8.0; Celeste and Rocket League up from 7). Average fit 84% to 86.5%. Extensions 61 to 44 (Celeste 13 to 4, Among Us 5 to 0, Rocket League 17 to 13).
- 309 links. 49 scenarios, all run as whole chains (434 events) and all check the final state; every game passes the checker with 0 errors.
- New in the model and checker:
  - command effects: 39 commands say the data they change, when they are refused and the events they announce (`effect`, `refuse`; `linkFormat.effects`), validated by the model check;
  - a written frame (`linkFormat.frame`): each given event is its own frame, links then rule links, commands applied at once, events queued, ScopeEnded clears that scope's data, win conditions tested after each event;
  - rules as links: points-formula, payout-formula and payout-table run in the dry run; formulas and win conditions are expressions; links and rules can have `let`; `copy` is reported;
  - scenarios: `expectEvents`, `expectState`, `chain`; data a sample leaves out reads as empty; commands with no effect are listed as not modelled;
  - new functions default, where, addTo, removeFrom, hasAll; new commands RecordBest, RankUpAbility, ResetCooldown, MoveCard; new events DeviceReading, Manifested, CardMoved, AbilityGranted, AbilityRanked; TeleportLinks; tally keys on commands and events; the three v0.7 link bugs fixed.
- Fixed during the run, from the agents' findings: the event queue order, scope resets, refuse tested without an effect, tile layers, affinity todayCount, ZoneChanged only on change, RecordBest (with lower-is-better), expectState reading missing data as empty.
- The v0.7 model, results and findings are kept in `support/architecture-review/v0.7-results/`.
- `npm test` passes (44 files; 147 architecture tests).

The v0.9 to-do list (done) was:
- effects for the commands that still stop chains: ApplyEffect to attributes, SetMoveResource, SetTimeScale, Teleport, timers that pause and expire, AdvancePhase, offers, encounters, squads, lanes, voting, cards;
- systems that react in the dry run (reactions in the shape of links) and link templates for the common win rules;
- one link that sends several commands under one condition, reading the state as it was;
- OutcomeReached before ScopeEnded, and the reset honouring per-holder lifetimes;
- spawning sets Players.entityId; unlocks per team or force; a join or nested where.

**v0.7 is built and re-tested (2026-12-10).** The model was changed for the v0.6 findings, and all ten agents re-laid out their games:
- Average score went from 7.3 to 7.8 (eight games at 8; Celeste and Rocket League at 7). Average fit went from 79% to 84%.
- Extensions went from 114 to 61. Among Us went from 26 to 5 and from "strains" to "fits with extensions"; Factorio from 18 to 7, Stardew Valley from 18 to 8; Hades and Kingdom Rush need none.
- 233 links. Every game passes the checker with 0 errors and has 5 scenarios; all 50 pass.
- New in the model: a checked expression language for links (`public/js/architecture/expr.js`: row lookups, count, sum, min, max, floor, if, random, exists, hasTag and more), a frame model, scenarios played by a dry run, before values on change events, encounter pools and groups, difficulty, squads, weather, research, fixtures and interaction phases, text chat, and many smaller payload fixes (see the v0.7 section of `game-test-brief.md`).
- Fixed after the run: `exists()` counted a field of a missing row as present; the communication module now needs `text-input`; `arch-check --write` stores scenario results.
- The v0.6 model, results and findings are kept in `support/architecture-review/v0.6-results/`.
- `npm test` passes (44 files).

The v0.8 to-do list (done) was:
- a dry run that applies each command to the scenario state, feeds caused events back into links, and runs a reference handler for each system;
- one written order inside a frame (rules, then links by order, each command applied before the next link reads);
- parse and check expression-shaped settings (points formula, payout formula, win "when");
- an owner on entities and a player-to-controlled-entity row;
- model link bugs found by scenarios: building.remove-destroyed fires on every death, tilemap.harvest fills no item fields, bulk.connect-placed sends no network id; make the copy of same-named event fields opt-in or reported;
- tally key on tally commands and events, a filtered count, ApplyEffect amount, ability levels, LevelDefs tags;
- per game: card piles (Slay the Spire), device readings as events (Phasmophobia), linked vents and dead players not voting (Among Us), research that gates recipes and pollution per chunk (Factorio), kickoff and assists (Rocket League), held pickups and moving blocks (Celeste), fishing and the shipping bin (Stardew).

The v0.7 to-do list (done) was:
- row lookups in link expressions (Table[key].field), count, floor, a conditional, random and 'in', a defined forEach row, and a checker that checks fields;
- a frame model for links, events that carry before and after values, and a dry run of a game's links against sample events;
- encounters drawn from weighted pools by act, biome or depth, multi-wave encounters, a difficulty module;
- delivering startLoadout, dialogue that can send commands, a chunk requester, a leave-room command, shop requirements, saved non-restocking stock, extra tally keys, layered time scales;
- open movement rules, damage types, per-player zone credit, Kill naming its killer, squads and rally points, trigger-volume events, a director that takes commands;
- the social core: votes with skip and ties, per-player tasks, hold-to-fix, breakable world state, text chat;
- weather, harvest and area tile effects, selling, recipes, daily resets, research and pollution.

**v0.5 is built and re-tested (same day).** The model was changed for the eight v0.4 findings, and all ten agents re-laid out their games:
- Average score went from 6.7 to 7.2, and average fit from 66% to 74%. Hades, Slay the Spire and Tetris reached 8.
- Extensions went from 218 to 162. The games turned on 82 links between them; Hades went from 23 extensions to 8.
- Nine of ten games fit; only Among Us still strains. No game has a checker error.
- New in the model:
  - links: a core system that runs the game file's "on this event, send that command", and modules offer the usual ones;
  - games can tag the model's own data, commands and events;
  - a triggers module, slotted offers, items in the world;
  - fallbacks that list what they turn off, and server-only room occupancy;
  - tallies and event order;
  - bulk networks that own what they move;
  - frame-stamped input and a physics-body port;
  - relationships kept per pair, AI timetables, and locations.
- Checker fix: the event-order check now counts systems that hear an event by its tag (Tetris found it).
- The v0.4 model, results and findings are kept in `support/architecture-review/v0.4-results/`.
- `npm test` passes.

**The v0.5 to-do list (done in v0.6):**
- richer links: constants, field maps, simple expressions, fan-out to every player, an order, and conditions on a module's link;
- payloads that carry what the next system needs: the target cell, whether an item is used up, the blocker, how a piece locked, open movement actions;
- tallies as their own module, saved, with best values and timers;
- a rule that fills the outcome's grade and payout;
- offers, shops and upgrades: slot per entry, remove offers, shop prices in a currency, buying unlocks, ranked skills;
- encounters without waves, a node-map walk, chunked or ongoing generation, starting decks;
- lifespans for spawned things, moving non-players between locations, an AI goal command;
- controlled reveals of hidden data, a director for a hidden antagonist, and batch commands for bulk.

**v0.4 is built and re-tested (same day).** The model was changed for the nine v0.3 findings, and all ten agents re-laid out their games:
- Average score went from 5.9 to 6.7; eight games went up and Tetris held at 7.
- Nine of ten games now "fit with extensions"; only Among Us still strains.
- Extensions went from 276 to 218. No game has a checker error.
- The checker no longer asks a game to pick a rule for a contract that is only used optionally (a false "settles" warning four agents hit).
- The v0.3 model, results and findings are kept in `support/architecture-review/v0.3-results/`. Each game file keeps v0.3 under `previous` and v0.2 under `history`.
- `npm test` passes.

**The v0.4 to-do list (done in v0.5):**
- glue rules a game file declares (on event X, send command Y) so model systems connect;
- letting a game tag the model's data and commands, plus more presentation roles (a board view);
- triggers on item and effect definitions, slotted offers, a world-item bridge;
- fallbacks that say what they turn off, and hidden zone data;
- a level holder, score ordering, per-player scores beside team scores, bounties;
- bulk networks that own what they move (belt lanes, inserters);
- frame-stamped input and physics prediction (and a pawn port that is not the character);
- pair-keyed data, AI timetables and several level states at once.

**The v0.3 to-do list (done in v0.4):**
- screens reading by category;
- configurable rules (win-any parameters, score rule seeing state);
- scopes per entity or player, with ordered resets;
- an offers/rewards module;
- turn-based AI;
- held inputs and richer Motion;
- a bulk simulation path;
- capability fallbacks;
- lanes, zones and tile maps.

**v0.2 result (for reference):** average 4.7/10; nine of ten games "strain". The cross-game findings in `tests/summary.json` are the to-do list for v0.3:
- scopes, with reset declared per piece of data;
- a world save;
- a motion/physical-state module;
- open subscriptions instead of closed lists;
- command replies and transfers;
- group visibility;
- prediction and lockstep network models;
- thicker grid, cards, production, building and levels modules;
- engine mapping fixes;
- checker blind spots.

The original plan follows, for reference.

## What the owner asked for
- "Any game" is hard. A game may use 1% of the system, as long as it can be tailored. The system is a core plus modules.
- At the top of the map, a list of what gets instanced and where its data sits.
- A check that this maps onto Unreal's gameplay framework, Unity and Godot (and UEFN).
- 10 diverse games, each checked by its own agent, with a results page showing each game's name, type, score and a review of its technical layout.

## Plan
1. Rebuild `core.json` as v0.2, marked as a draft. It is a core plus modules.
   - Rules:
     1. One owner writes; everyone else reads.
     2. Commands go to owners; events report facts.
     3. Content is data.
     4. Ports declare their capabilities, and a design they can't support is refused.
     5. State declares its lifetime and authority.
     6. Layers: presentation only sends intents.
     7. Events are processed in phases.
     8. A game uses only the modules it needs.
   - Tick phases: input, commands, abilities, effects, simulation, triggers, rules, outcome, persistence, presentation.
   - Core:
     - director, flow (rounds/continuous/turns/runs), clock, bus (queued, with epochs);
     - entities (registry + pools), tags;
     - attributes + effects + cues, abilities (GAS-like);
     - content, rules, random, players, space (move + trigger events), blackboard, save, authority.
   - Presentation: controller, hud, menus (send intents), audio, feedback, camera.
   - Modules (each has requires, systems, data, commands, events, content, strategies and ports):
     - vitals, combat, inventory, pickups, hazards, interaction, economy, shop;
     - ai, perception, objectives, scoring, win, teams, spawning, levels, progression;
     - dialogue, racing, vehicles, building, production, waves, turns, cards;
     - grid, roles, voting, communication, procgen, calendar.
   - Data carries its lifetime, authority (server/replicated/owner/local) and what it is keyed by (game/player/entity).
2. An engine role map per instanced thing, for UE, Unity, Godot and UEFN. Mark it as Forge's mapping, to be checked against current docs.
   - UE: GameMode, GameState, PlayerState/Controller, Pawn/Character, ActorComponent, Subsystem, DataAsset/DataTable, USaveGame, GAS.
   - Unity: GameObject/MonoBehaviour, ScriptableObject, DOTS; no GAS.
   - Godot: Autoload, Node scenes, Resource, signals.
   - UEFN: Verse device, Scene Graph components, persistable weak_map.
3. Checkers:
   - Model checker v0.2. Every runtime value has a write path. Saved data has a serializable owner. Round and match data has an owner that resets it. Each command has exactly one handler. Presentation reads only non-server data. Module requires form a closed set. The target has the capabilities the game needs.
   - Per-game instance checker: `public/js/architecture/instance.js` and the CLI `tools/arch-check.mjs`.
4. Map page: an "Instances" table at the top with system, how many (one per game, player or entity), data owned, lifetime, authority, and its home in UE, Unity, Godot and UEFN.
5. 10 agents, one game each. Each writes `public/data/architecture/tests/<id>.json` (the instance plus a review: score, fitPercent, verdict, strengths, gaps, recommendations), runs the checker, and reports gaps honestly.

   | Game | Target |
   |---|---|
   | Tetris | Godot |
   | Celeste | Unity |
   | Hades | UE |
   | Slay the Spire | Unity |
   | Stardew Valley | Godot |
   | Factorio | UE |
   | Among Us | UEFN |
   | Rocket League | UE |
   | Kingdom Rush | UEFN |
   | Phasmophobia | UE |

6. `public/architecture-tests.html`: game, type, engine, score, % of the system used, verdict, review and checker results. Link it from the map.
7. Update the tests for v0.2, run `npm test`, then check both pages in the browser.

Inputs: `README.md` (review synthesis), `gas-mapping.md`, and the six model critiques in this folder.
