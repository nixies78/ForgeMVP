# Game test brief: does Forge's architecture generate this game?

## v1.3 notes (read before laying out a game on v1.3)

The model is 1.3.0-draft. Some behaviour now has to be asked for. State it in the layout, or the dry run will not do it:
- `AbilityDefs.appliesOn: 'activate'` applies an ability's effects on activation. The default is on hit, through your links.
- `GameRules.cardsResolve: true` makes PlayCard pay and apply its effects.
- `CreateInstance.lockout: true` locks players out of a cleared level until the reset.
- `GameRules.outcomeScope` gives one outcome per round or leg, not per game. DeclareOutcome takes `scope`, `for` and `players`.
- `CheckDefs.repeat` lets a check roll again. `EffectDefs.changes: 'max'` changes a maximum. `turns`, `tick` and `every` give per-turn and ticking effects.
- `perPlayer: false` objectives are one shared row (playerId empty) once AssignObjectives deals them.
- Queues keep each item's cost; don't add links to feed costs by hand.
- SaveWorld and LoadWorld really save and restore.

New warnings to clear: duplicate link ids; a link that repeats a core reaction (set `repeats: true` if you mean it); a scenario step that is refused without `expect: [{ send, refused: true }]`.
Details: `support/architecture-review/v1.3-results.md`.

## Re-run on v1.2
The model is now **v1.2**. It answers the round-2 findings (ten very different games: rhythm, fighting, MMO, 4X,
narrative RPG, life sim, voxel sandbox, kart racing, battle royale, team sports) in
`support/architecture-review/round-2-results.md` and the guide question breakdown in
`support/architecture-review/question-breakdown.md`. The v1.1 model and every game's v1.1 result are kept in
`support/architecture-review/v1.1-results/`. The upgrade is `tools/architecture-upgrades/to-v12.mjs`. The sections
below still apply unless this one changes them.

**What changed:**

- **Game settings.** core.json has a `gameSettings` catalogue: `view`, `camera`, `platform`, `input`, `session`, `save`,
  `world`, `time` and `players`. Give your game's in a new top-level `"settings"` object, one option id each (a list
  where more than one fits, such as `"platform": ["pc", "console"]`). The checker refuses an unknown option, notes a core
  setting you leave out, and checks each option's `needs` against your engine (a VR view needs `vr-tracking`, a
  server save needs `cloud-saves`).
- **New capabilities:** vr-tracking, audio-sync, fixed-step, rollback, voxel-world, chunk-streaming,
  persistent-backend, massive-scale, touch-input, motion-input.
- **New modules** (each with its own system, data, commands and events; read them in core.json):
  - **timeline:** a song clock, ChartDefs of notes, JudgeHit against timing windows (`judge`), SweepNotes for misses.
  - **frames:** MoveDefs with startup, active and recovery frames; StartMove (cancels only after connecting), StepFrames,
    ResolveHit (hit, counter, blocked, parried), RecordInput and `matchMotion` for motion inputs; the `net-rollback` netmodel.
  - **checks:** CheckDefs and RollCheck (dice plus a skill against a difficulty; white checks retry once the skill has
    risen, red checks are once only). Dialogue choices can name a `checkId`.
  - **needs:** NeedDefs that decay, AdvertDefs that satisfy them, ChooseAction (utility AI with `bestFor`).
  - **queues:** Enqueue, CancelQueued, AdvanceQueue and QueueItemDone, for build queues and action queues.
  - **formations:** FormationDefs, SetTactics, AssignPositions (each AI member gets its slot as a goal).
  - **instances:** private copies of a level (CreateInstance, EnterInstance) with weekly Lockouts.
  - **resets:** daily and weekly resets on the real clock, and OfflineTimePassed when a player comes back.
  - **market:** PostListing, BuyListing, SendMail and TakeMail between players.
  - **groups:** parties, guilds and squads (CreateGroup, JoinGroup, LeaveGroup, SetGroupRank).
  - **voxels:** a block world per chunk: PlaceBlock, BreakBlock, block updates (falling blocks built in; BlockDefs.triggers
    for the rest). Chunks stay procgen's, which now handles LoadChunk and UnloadChunk.
  - **safezone:** ZonePhaseDefs, StartZonePhase and ZoneTick, which reports OutsideZone.
- **Also new:**
  - **Knocked down:** AttributeDefs.atZero `down` knocks first (Knock, tag Downed) and kills if already knocked.
  - **win-last-team:** the last team with anyone standing wins, without stand-in entities.
  - **Racing works:** PassCheckpoint counts checkpoints in order, laps and places; win-race and points-race have links.
  - **Dialogue works:** ChooseLine picks an offered choice; choices name `next`, `setsFlag`, `value`, `checkId` and
    `minutes`; SetWorldFlag keeps saved WorldFlags (the blackboard's SetFlag and Flags are unchanged). AdvanceTime moves
    the calendar for narrative time.
  - **Turns:** StartTurns takes `mode: 'simultaneous'`. When a round comes round, EndTurn announces RoundSettling, and the
    next round starts only after everything else has run (a `settle` reaction). Per-turn upkeep links can listen to
    RoundSettling.
  - **Fog:** RevealCells keeps what each player sees now and has ever seen.
  - **ChangeAttribute** sets or changes one attribute directly. **SetAiGoal** has an effect. **SwitchControl** moves a player
    to another body.
- **Fixes to v1.1:**
  - ActivateAbility is refused without AbilityDefs.costAttribute's cost, and spends it.
  - EffectDefs.grantsTags are added and removed with the effect; an effect with `reverts` is undone by RemoveEffect.
  - Item triggers fire for the last item of a stack.
  - win-tally-target: two at the target at once is a draw.
  - SetTimeScale with seconds of 0 or less is refused (empty seconds still lasts until changed, as a pause layer does).
  - `footprintAt` and `shift` keep z; Tiles is keyed by map, layer and cell.
  - DropItem puts the item into WorldItems (by itemId or slot). TransferItems is refused when a source lacks the item.
    SpawnPickup rolls its loot table by weight.
  - DespawnEntity `keep: 'saved'` keeps saved rows (a logout); tags, abilities and life state can be saved.
  - Encounters are kept per instance copy (EncounterState.instanceId).
  - Revive takes `health` (a number, or `max`). Kill is refused for an entity the registry does not have.
    MoveAction `released` ends the action. SubmitGuess is refused after the outcome. A Purchase price may be
    `{ amount, currency }`.
  - Dry run: the event cap is `maxEvents` on a scenario (default 300, at most 3000); a zero-second timer started as a
    wait ends now fires.
- **New expression functions:** clamp, dot, bestFor, sortBy, indexOf, bottom, whereAtLeast, whereAtMost, distance,
  nearest, within, neighbours (4, 8, 6, 26, hex), chunkOf, hexDistance, cellsWithin, beatTime, judge, dice, matchMotion,
  mapAdd, canMove. `cellText` takes any number of coordinates.
- **UEFN:** homes and roles now use Verse and Scene Graph (entities and components), not devices. Write UEFN layouts that
  way; where only a device can do something today, say so in the gaps.

**What to do:** the same as every round, plus:

1. Re-lay out your game on v1.2, and add `"settings"`.
2. Round-2 games: most of your extensions now have a model equivalent, often with the same name (the checker reports
   "reuses a name the model already has"). Replace each with the model's module and drop the extension. Keep an
   extension only where the model still cannot do it, and say why in its `line`.
3. Fix every scenario the new behaviour changed (`node tools/arch-check.mjs public/data/architecture/tests/<id>.json`).
   Where a scenario recorded a v1.1 fault that v1.2 fixes, make it prove the fix. Never run `--all`.
4. Keep `tuning` complete: `node tools/arch-tuning.mjs <id>` must report 0 problems, with every content table tuned.
5. Before changing `review`: append the current `previous` to the end of `history` (if there is one), then set
   `"previous"` to the current review as `{ modelVersion: "1.1.0-draft", score, fitPercent, verdict, extensions }`.
   Then update `review` for v1.2: score, fitPercent, verdict, summary, `fixed` (what v1.2 fixed for your game),
   strengths, scenariosProve, gaps (faults in v1.2 itself, naming the scenario that shows each) and recommendations
   (for v1.3). Keep `review.genrePattern` and update its `missingSettings` against the new catalogue.
6. Finish with `node tools/arch-check.mjs public/data/architecture/tests/<id>.json --write`.

## Re-run on v1.1 (earlier round)
The model is now **v1.1**. It answers the v1.0 findings in `public/data/architecture/tests/summary.json` and the gaps
the tuning pass found (`tuningGaps` in your file). The v1.0 results are kept in `support/architecture-review/v1.0-results/`.
The sections below still apply unless this one changes them.

**What changed:**

- **Inputs that had no effect now have one.** Most of these used to stop a scenario:
  - **Interact:** pressed completes at once, or after InteractionDefs.holdSeconds. A timer named `interact` runs for the player, released cancels it, and CompleteInteraction announces InteractionCompleted.
  - **UseItem:** refused without the item; spends one when consumedOnUse; the inventory applies ItemDefs.useEffect to the target, or to the player's character.
  - **Purchase:** refused without the price (ShopDefs.currency, default gold) or ShopDefs.materials; the shop delivers ShopDefs.sells by ShopDefs.kind (item, card, unlock, ability).
  - **StartTurns and EndTurn:** EndTurn is refused unless it is your turn; it passes to the next player, and the turn number rises when play comes round.
  - **ActOnCell** announces CellActed with the tile and its state; **ApplyArea** sets every cell of the shape.
  - **Craft:** RecipeDefs.inputs and outputs as `[{ itemId, count }]`; refused without the inputs.
  - **TransferItems:** `moves: [{ from, to, itemId, count }]`.
  - **UpgradeSkill** adds a rank to Structures.skillRanks.
  - **PickUpItem** puts the world item in the container and despawns it; with holdUntil it is held instead.
  - **SetItemState**, **ApplyForce** (records lastForce), **SetWeather**, **DisconnectNetwork**.
  - **ChooseNext:** only an offered choice; it loads that level.
  - **GenerateRunMap and ChooseNode:** ChooseNode is refused unless an edge `{ from, to }` leads from the current node.
- **Triggers:**
  - **Ability triggers** are scoped by the holder entity only. A passive now reacts to any action its holder makes (an attack it modifies). To fire only for its own ability, give the trigger `"match": "event.abilityId == def.abilityId"`. `match` is an expression over event, row, holder and def.
  - **Item triggers:** an event that names a container (ItemUsed) fires only the items in that container.
  - The triggers system may now also send AddTag, RemoveTag, Teleport, SetFixture, SetZoneProperty, SetLives, GrantCurrency, SpendCurrency, StartTimer, SpawnEntity, DespawnEntity, Kill and Revive.
- **Order:**
  - **Win conditions are tested once a frame's commands have run** (and before a ScopeEnded is handled), so a revive on Died comes before the lose test. An outcome can therefore come after events it used to precede. Re-check `expectEvents` order.
  - **Late reactions:** a reaction with `late: true` runs after the picked rules' links. The grid spawns the next piece after a clear's score and win rules (`grid.next-after-clear`).
- **Health and damage:**
  - **zero-health** sends Kill with `by` (AttributeChanged now carries `source`). AttributeDefs.atZero decides which attributes kill (default: health).
  - **ApplyEffect** works through these steps, in order:
    1. `chance`: an effect that fails its chance is refused.
    2. A rolled amount, from `amount` to `amountMax` (the scenario's `random` decides).
    3. `critChance` and `critMultiplier`.
    4. `resistedBy`: an attribute on the target that cuts the change by that many percent.
    5. `absorbedBy`: an attribute that soaks the hit first (Block).
    6. The result is clamped by the entity's own maximum (AttributeState.max).
  - An effect with `seconds` ends when they run out (attributes.effect-ends sends RemoveEffect).
  - AttributeState is keyed by entityId then attribute: `AttributeState[e]['health'].current`.
- **Spawned entities** get EntityDefs.startTags, startAttributes and startAbilities, with **maxAttributes** as their own maximum.
- **Refuses:**
  - PickOffer refuses a choice that was not offered.
  - PlayCard refuses a card dearer than GameRules.cardCost: an attribute such as Energy on the player's character, or a currency.
  - ActivateAbility refuses while the entity has a tag in AbilityDefs.blockedBy.
  - UpgradeStructure refuses a `to` off the upgradesTo list.
  - PlaceStructure checks every cell of StructureDefs.footprint (cells, or a size such as '3x3') and StructureDefs.materials.
  - MoveOnGrid refuses input while paused or after the outcome.
  - MoveAction is refused while the entity is tagged Frozen or Stunned.
  - A scenario's `expect` entry may say `"refused": true`.
- **Keys and entities:**
  - expectState uses declared keys.
  - CancelTimer and PauseTimer take `for`.
  - forget reaches saved data too, and a scope reset that removes an entity takes its rows with it.
  - Command effects use the scenario's `random` (AssignRoles, MakeOffer, rolls).
- **Genre cores:**
  - **Tetris:**
    - MoveOnGrid `hold` swaps the piece once per lock.
    - PieceDefs.rotates false (O) does not turn.
    - A rotation that does not fit tries a step left, right and up.
    - GridDefs.lockDelayMs starts a `lock` timer instead of locking at once.
    - PieceLocked carries the hard drop's distance and `spin: 'T'` (a rotation last, and 3 of the centre's corners filled).
    - The next queue refills with a shuffled bag.
  - **Held actions:** MovementDefs.actions[action] names its `resource` and `drainPerSecond`. A held MoveAction with `seconds` drains it.
  - **Machines:** a timer named `machines` (data: seconds) sends RunMachines. Each machine moves on by seconds / RecipeDefs.seconds, times StructureDefs.tuning.craftSpeed.
  - **Crops:** on DayStarted, watered crop tiles grow a day (Tiles.age), are ready at TileDefs.growth, and dry out.
  - **Weather:** rolls each day from WeatherDefs kinds by weight.
  - **Squads:** a dead member leaves the squad and is replaced after SquadDefs.respawnSeconds. DisbandSquad despawns the members.
  - **Encounters:** a cleared group spawns the next one, and the last group clears the encounter.
  - **The farm day** ends when every player is in bed.
  - **win-timer:** 0-0 is a tie, a side that wins by lasting is never tied, and the overtime timer lives for the match.
  - **StartWave** uses the wave for the loaded level (WaveDefs.levelId).
- **New fields for the tuning gaps:**
  - EntityDefs.maxAttributes and tuning; GameRules.tuning and cardCost.
  - StructureDefs.materials and tuning; ShopDefs.currency, kind and materials.
  - EffectDefs: seconds, amountMax, critChance, critMultiplier, absorbedBy, resistedBy, chance and radius.
  - WaveDefs.levelId and PathDefs.levelId; ItemDefs.qualities; LootTables entries with chance, min and max.
  - Use `tuning` maps for the long tail of named numbers (meeting timers, DAS and ARR, machine speeds) rather than listing them as gaps.

**What to do:** the same as every round, plus:

1. Re-lay out your game on v1.1.
2. Fix every scenario the new behaviour changed. Your file currently has dry-run errors where it does; run `node tools/arch-check.mjs public/data/architecture/tests/<id>.json` to see them. Where a scenario recorded a v1.0 fault that v1.1 fixes, make it prove the fix.
3. Move inputs your scenarios handed in as events to the real command, where it now has an effect.
4. Move your `tuningGaps` into the new fields and `tuning` maps where they fit. Keep `tuning` complete: `node tools/arch-tuning.mjs <id>` must report 0 problems, with every content table tuned. Remove the gaps the new fields answer.
5. Before changing `review`: append the current `previous` (the v0.9 result) to the end of `history`, then set `"previous"` to the current review as `{ modelVersion: "1.0.0-draft", score, fitPercent, verdict, extensions }`. Then update `review` for v1.1: score, fitPercent, verdict, summary, `fixed` (what v1.1 fixed for your game), strengths, scenariosProve, gaps (faults in v1.1 itself, naming the scenario that shows each) and recommendations (for v1.2).

## Add real numbers: the tuning pass on v1.0 (still applies: keep `tuning` complete and checked)
This pass does not change the model and does not re-score the game. It adds the **real numbers** a designer would set,
so the owner can check each plan on the game plans explorer (`public/architecture-explorer.html`): every enemy's
health, damage and speed, every item's price, every card's cost, every wave's make-up, and so on. The sections below
still describe the model; read them for what each table means.

**What to add to your game's file** (`public/data/architecture/tests/<id>.json`), and nothing else:

- `tuning`: `{ "<TableId>": [rows], ... }`. One list of rows per content table.
  - **Every table in your `content` list gets rows.** Give the game's whole roster as its `content` text names it:
    every enemy, unit, tower tier, item, card, relic, crop, wave, level, role, piece... For a big roster, at least
    the rows the content text names, and enough to show the range (weakest to strongest, cheap to expensive).
  - **A row uses only its table's settings** (the field names in core.json `data`, without the bracketed notes),
    and gives the table's key (its `key`, or its first field) once per row.
  - Tables your rows point to are tuned too, so every reference resolves:
    - **health and other stats:** `EntityDefs.startAttributes` `{ "health": 20 }`; every attribute named there has
      an `AttributeDefs` row (attribute, min, max, default).
    - **speed:** `EntityDefs.movementProfile` names a `MovementDefs` row with `speed` (say the unit in `tuningNote`).
    - **damage:** `EntityDefs.startAbilities` names `AbilityDefs` rows (with `cooldown` in seconds, or `cost` for
      cards); their `effects` name `EffectDefs` rows. A hit is `{ "attribute": "health", "attributeChange":
      "subtract", "amount": 10, "duration": "instant" }`; damage over time uses `"duration": "seconds"` with the amount
      per second. Heals use `"add"`.
    - towers and buildings: `StructureDefs.entityDef` names the EntityDefs row that is its body (its attack is that
      body's startAbilities); squads: `SquadDefs.member` names an EntityDefs row.
  - Where a scenario's `state` already has a row with the same key (for example the orc's bounty), use the same values.
    **Do not change scenarios, links, modules, the review, the score or anything else in the file.**
- `tuningNote`: one or two sentences: where the numbers come from (the real game's values where you know them well,
  otherwise designed to fit it; say which) and the units (seconds, metres or tiles per second, gold).
  Do not present a guess as the real game's published value.
- `tuningGaps`: a list of strings: settings the game needs that no table has a field for (for example "enemy armour
  that reduces physical damage only"). Do not invent fields to hold them; list them here instead. An empty list if
  none.

**Check it:**

- `node tools/arch-tuning.mjs <id>` must say 0 problems and every content table tuned. Read its "at a glance" lines:
  each enemy, unit and tower should show the health, speed and damage you meant.
- `node tools/arch-check.mjs public/data/architecture/tests/<id>.json` must still report 0 errors.
- **Do not run `--all` with either tool** (other agents are editing the other games at the same time), and do not
  edit any other file.


## Re-run on v1.0 (earlier round)
The model is now **v1.0**. It answers the v0.9 findings in `public/data/architecture/tests/summary.json`. The v0.9 results are kept in `support/architecture-review/v0.9-results/`. The v0.9 section below still applies unless this one changes it. Read `linkFormat.frame`, `linkFormat.effects`, `linkFormat.reactions` and `linkFormat.scenarios` in core.json.

**The big change: scenarios can start from a command, and each genre's core verb now has an effect.**

- **A scenario step can send a command:** `{ "send": "PlayCard", "fields": { ... } }`. It is handled as player input would be: its refuse test first, then its effect, then everything the events cause. A refused command is recorded with `refused: true` and changes nothing. Start scenarios from the player's input (PickOffer, PlayCard, CastVote, MoveOnGrid, PlaceStructure, ActOnCell...) instead of the event one step below it, so the refuse tests are proved. The checker reports a step that sends a command that does not exist, or a field the command does not carry. The results page labels these sends "(from the scenario)".
- **The genre cores have effects (95 commands in all):**
  - **Attributes:** EffectDefs has `attribute`, `attributeChange` (add | subtract | set) and `amount`. ApplyEffect changes AttributeState, clamped by AttributeDefs min and max, and announces AttributeChanged. An effect whose duration is `instant` leaves no ActiveEffects row. The attributes system reacts: health falling to 0 or below sends Kill (`attributes.zero-health`).
  - **The grid:** cells are `'x,y'` strings with y = 0 the top row. GridState.activePiece is the falling piece's cells; PieceDefs (new content) gives each piece's spawn cells. MoveOnGrid moves, rotates (about the first cell), soft drops and hard drops, and announces PieceMoved (with `blocked`). LockPiece, ClearCells (`lines`) and SpawnPiece (BoardFull when the spawn overlaps) have effects. Grid reactions: a timer named `gravity` moves the piece down; a blocked gravity move or a hard drop locks it; a lock clears full lines and spawns the next piece. Start gravity with StartTimer `{ name: 'gravity', seconds, every }`.
  - **Movement:** MoveEntity `{ to }` sets Motion.position and announces EntityMoved. MoveAction spends one of a resource the entity has for that action (a dash, boost) and is refused at 0; it sets moveState and announces MoveStateChanged. Physics stays in the engine.
  - **Building:** PlaceStructure checks the cost (StructureDefs.cost in StructureDefs.currency, default gold) and that the spot is free, inserts Structures with an id from the counter, spends, and the building system spawns its entityDef. UpgradeStructure (to `to`, or the first of upgradesTo) and SellStructure (refund, then the structure's entity despawns) work the same way.
  - **Waves:** StartWave sets WaveState (wave, alive = the number of enemies in WaveDefs.groups); the waves system spawns each group's `defId` `count` times with owner `wave#<n>`, counts their deaths (new ReduceWave) and announces WaveCleared at 0.
  - **The farm day:** RequestSleep ends the day: the calendar sends EndScope day, StartScope day and SkipTo the next day, in that order, so day data is cleared before DayStarted runs.
  - **Roles and objectives:** AssignRoles deals RoleDefs counts at random to Players (the rest get GameRules.defaultRole). AssignObjectives `{ playerId or 'all', listId }` gives each player the ObjectiveDefs whose `lists` hold the list id; a role with RoleDefs.fakeObjectives gets them as fake.
  - **Offers:** MakeOffer picks entries by `weight` (using the scenario's `random`). PickOffer finds the offer by its id and announces OfferPicked with the entry's `kind` and `amount`; the offers system grants it (kind item, card, currency, unlock, ability or effect).
  - **Encounters and squads spawn:** StartEncounter's reaction spawns the first of EncounterDefs.groups (each entry a defId), and the next group when one is cleared. FormSquad records its squadDef; the squads system spawns SquadDefs.member `size` times and the new JoinSquad adds each one.
  - Smaller fixes: CallVote's empty eligible leaves out players whose character is dead; RevealTo stores `value` (new field) and `mode`; SetRecipe also reads WorldUnlocks for 'game' and the owner's team.
- **Data name their key and holder.** `key` lists the fields `Data[k1][k2]` matches, in order; `holder` is whose rows they are. Offers: key offerId, holder playerId. ActiveEffects: key effectId then target, holder target. Wallets: key playerId then currency. Timers: key name then for. Data that declare none use their first field, as before. Scope clearing and `for` use the holder field.
- **Kept currencies, entity data and ids.**
  - CurrencyDefs.keptAcross names the scopes a balance survives (`none`, `run`, `round`; `saved` survives every scope). A wallet row stays when its currency is kept across the scope that ended.
  - DespawnEntity forgets the entity: every row kept per entity that it holds goes with it (effects, items lying in the world, structures, motion). A new effect op does this: `{ "op": "forget", "keyedBy": "entity", "value": "cmd.entityId" }`.
  - `nextId('prefix')` makes ids from a counter that are never reused (SpawnEntity, MakeOffer, CallVote, FormSquad, PlaceStructure use it). SpawnEntity refuses an id that is already taken.
- **Time is stepped from timer to timer.** A wait stops at each timer that ends, handles it (and everything it causes), then goes on, so a slow motion that runs out halfway changes the rest of the wait. Timers have `clock` (game, the default: scaled and stopped by a pause; real: wall time), `every` (starts again when it ends) and `scope` (one timer's own lifetime). A timed SetTimeScale now ends on real time, and its timer lives for the match, so a freeze always ends and a room reset does not strand it. ClockState has `realNow`.
- **Content triggers are checked and scoped.**
  - Every trigger in your scenarios' content is checked like a link: its event, its commands, the fields it sets and reads, and that the system running it may send each command (rule `triggers`).
  - Ability triggers fire only when the event names the same ability and entity (or names none). Item triggers fire only while a player or their character carries the item, not in a chest. Effect triggers fire only for events about their target (or naming none).
  - Dialogue runs DialogueDefs.sends itself; the triggers module is no longer needed for them.
- **Links and reactions:** `forEach` may be an expression that gives a list; `item` is each entry (and `row`, when the entry is a row). Entries of `sends` inherit the link's `copy`, so `copy: false` on a trigger or reaction reaches every command.
- **Win rules:**
  - Conditions in win-conditions now send DeclareOutcome, with the condition's `reason` (or "<side> win condition").
  - win-timer has `tied` (an expression; default two or more share the top score), `overtime` ('yes' or 'no', the default) and `overtimeSeconds`. A tie is a draw, or goes to overtime, where the next ScoreChanged wins.
  - New: win-tally-target `{ tally, target }` (the first `for` to take the tally to the target wins) and win-lives-out `{ side, winner }` (LivesOut loses).
  - "In this game nothing reacts to X" notes now leave out events your links, reactions or rules wait for.
- **New functions:** `nextId`, `pick(list, 'weightField', n)`, `shuffle(list)`, `repeatEach(Data, 'valueField', 'countField')`, `keys(map)`, `values(map)`, `without(list, other)`, `whereHas(Data, 'listField', value)`, `pairs(a, b)` (read `item[0]`, `item[1]`), and the grid's `shift`, `rotate`, `overlaps`, `outside`, `dropDistance`, `fullLines`, `clearLines`. `default()` and `exists()` treat `''` as empty.
- **A step in an effect may have `forEach`** (an expression giving a list): it runs once per item, with `item` and `index`.

**For this re-run:**
1. Read your file.
2. Append its current `previous` (the v0.8 result) to the end of `history`.
3. Set `"previous"` to its current review as `{ modelVersion: "0.9.0-draft", score, fitPercent, verdict, extensions }`, where `extensions` is the number of extensions it has now.
4. Lay the game out again on v1.0:
   - First make the checker pass. Many v0.9 scenarios fail now, because chains run further (effects you stood in for now happen), keys changed, and `''` is empty. Fix them honestly; don't weaken what a scenario tests. Where a scenario recorded a v0.9 fault on purpose, rewrite it to prove the fix.
   - Then use what v1.0 offers: start scenarios from commands, use the genre core effects and reactions in place of links and extensions that stood in for them, the new win rules, scoped triggers, real-time and repeating timers. Drop extensions v1.0 covers.
   - Then make your 3 to 5 scenarios test whole chains with `expectEvents` and `expectState`, with as few "not modelled" commands as you can. At least two should start from a command the player sends, and at least one should show a refuse.
5. Run `node tools/arch-check.mjs public/data/architecture/tests/<id>.json --write` until it shows 0 errors.
6. Fill `review.fixed` with what v1.0 fixed for your game. Score honestly: say what the chains now prove, which commands are still not modelled and whether they matter, any fault you find in v1.0 itself (with a short repro), and what you'd change next.

## Re-run on v0.9 (earlier round)
The model is now **v0.9**. It answers the v0.8 findings in `public/data/architecture/tests/summary.json`. The v0.8 results are kept in `support/architecture-review/v0.8-results/`. The v0.8 section below still applies unless this one changes it.

**The big change: almost every chain now runs to the end.** In v0.8, 29 commands still stopped chains as "not modelled". v0.9 gives most of them effects, adds the behaviour systems always have, and runs the triggers written in content. Read `linkFormat.frame`, `linkFormat.effects`, `linkFormat.reactions` and `linkFormat.scenarios` in core.json.

- **About 40 more commands have effects (80 in all).**
  - Time and motion: SetTimeScale, PauseTimer, SetMoveResource, Teleport.
  - Tally timers: StartTallyTimer, StopTallyTimer, using game time.
  - Dialogue: StartDialogue.
  - Offers: MakeOffer takes the first entries of the pool, in order; PickOffer.
  - Reveals: RevealTo, HideFrom.
  - Encounters: StartEncounter, plus new JoinEncounter and MarkDefeated.
  - Squads: FormSquad, DisbandSquad.
  - Lanes: FollowLane, StopLane.
  - Phases: AdvancePhase, with a `to` field or the next phase in the new PhaseDefs.
  - Votes: CallVote, CastVote, plus a new ResolveVote.
  - Card piles: AddCard, DrawCards (reshuffles the discard when the draw pile runs short), PlayCard, ExhaustCard, DiscardHand, MoveCard, ShuffleDeck.
  - ActivateAbility: refused when the ability is not granted or is cooling down.
  - Odds and ends: EquipWeapon, SpawnPiece, RevealClue, SubmitGuess, HoldDirector, SetSightRadius, RemoveStructure, SetRecipe, ConnectNetwork, SpawnPickup.

  Still not modelled includes MoveEntity, ApplyForce, PlaceOnGrid, UseItem, Purchase, Craft, ChooseNext, GenerateRunMap, PickUpItem, ApplyArea and AssignObjectives. The full list is every command on the map whose panel says "Not modelled".
- **Game time and waits.** ClockState has `now`. A scenario event may be `{ "wait": seconds }`. It moves game time on by seconds times the time scales, and every unpaused timer that ends announces TimerExpired, earliest first. Use it instead of handing in a fake TimerExpired. StartTimer's `endsAt` is now `now + seconds`. Cooldowns, reveals and tally timers use `now` too.
- **System reactions** (`reacts` on a system, in link shape). They always run when the system is on:
  - the clock puts a timed SetTimeScale back;
  - voting resolves a vote when everyone eligible has voted, or when a timer named `vote` ends;
  - encounters add an entity they own (SpawnEntity `owner` = the encounter id) to its living members, and clear the encounter on the last death (EncounterCleared).

  They run after your links and before your rules' links. Turn one off with `"reactionsOff": ["voting.all-voted"]` if your game does it differently, and say why. Don't write links that duplicate them.
- **Triggers written in content run** when the triggers module is on (the triggers system's `contentTriggers`). Put triggers in your sample content as `[{ "on", "if", "send", "set", "map" }]`; their expressions see `event`, `row` (the holder's row), `holder` and `def`. Where they live:
  - EffectDefs.triggers: run for each ActiveEffects row (holder = target);
  - AbilityDefs.triggers: run for each GrantedAbilities row (holder = entityId);
  - ItemDefs.triggers: run for each inventory slot that holds the item (holder = containerId);
  - CardDefs.triggers: run on events that name the card (holder = playerId);
  - DialogueDefs.sends: run on DialogueLine for that node.

  This is how relics, powers, passives, ability effects and dialogue side effects run without one game link per item. Prefer them to links that test the item id.
- **Win rules send DeclareOutcome.** A new command, DeclareOutcome `{ winner, loser, reason }`, sets Outcome and announces OutcomeReached. It is refused once an outcome is set, so the first rule met decides. These rules now bring their own link, with settings that have defaults:
  - win-final-level `{ finalLevel, side }`
  - win-first-to `{ target }` (default GameRules.scoreToWin)
  - win-waves `{ lastWave, side }`
  - win-board-full `{ side }`
  - win-objectives `{ side }`
  - win-timer `{ timer, winner }`
  - win-last-standing `{ left }`
  - win-vote `{ when, winner, loser }`

  win-any brings the links of the rules it lists. win-conditions still works for anything else. Remove links you wrote to stand in for these rules.
- **One link can send several commands: `"sends": [{ "send", "set", "map", "expr", "copy" }]`.** `on`, `if`, `let` and `forEach` are shared. Every field of every command is worked out from the state as it was when the link fired, and then the commands are handled in order. Use it where two links on one event test the same condition and the first one's effect used to change what the second one saw (a pad that grants boost and then turns off).
- **Outcome and scope order.**
  - OutcomeReached goes ahead of any ScopeEnded waiting in the queue.
  - A ScopeEnded clears its data when the frame ends (or just before the same scope starts again in that frame), so every link in the frame still reads it.
  - A ScopeEnded with `for` clears only that holder's rows.
  - Data whose lifetime depends on its holder (your file's `lifetimes: { "AttributeState": { "default": "round", "player": "run" } }`) is cleared by the holder's own scope. A holder is a player when its key is in Players.playerId or Players.entityId, and a team when it is in Teams.teamId.
- **Ownership and shared unlocks.** SpawnEntity `controlled: true` sets the owner's Players.entityId. GrantUnlock `for` (a team id or 'game') writes the new WorldUnlocks instead of the player's Profile. Unlocked then carries the team in `playerId`.
- **Effects can do more:**
  - a set key may be computed: `"resources[cmd.resource]"` sets one key inside a map field, and `"[pile]"` sets the field the expression names;
  - `prev` is the row the step before wrote;
  - an emit with `"forEach": "<list expression>"` announces once per `item`.
- **New functions:** `append(list, x)` (keeps repeats), `removeOne(list, x)`, `take(list, n)`, `drop(list, n)`, `concat(a, b, ..)`, `first(list)`, `mostCommon(list)` (null when the top is tied), `countOf(list, x)`, `whereIn(Data, 'field', list)` (a join: the rows whose field is in the list) and `top(Data, 'field')` (the row with the highest field).
- **`exact: true` counts reactions, triggers and rule links too**, because they all send commands in the chain. The results page labels each of those sends with who sent it.

**For this re-run:**
1. Read your file.
2. Append its current `previous` (the v0.7 result) to the end of `history`.
3. Set `"previous"` to its current review as `{ modelVersion: "0.8.0-draft", score, fitPercent, verdict, extensions }`, where `extensions` is the number of extensions it has now.
4. Lay the game out again on v0.9:
   - First make the checker pass. Chains now run further, so some v0.8 scenarios fail on counts or on links that now see changed state. Fix them honestly; don't weaken what a scenario tests.
   - Then replace stand-in links with what v0.9 offers: win rules with settings, `sends`, content triggers, reactions and waits. Drop extensions v0.9 covers.
   - Then make your 3 to 5 scenarios test whole chains with `expectEvents` and `expectState`, with as few "not modelled" commands as you can. At least one should use a `wait`, and one should run a content trigger or a reaction if your game has them.
5. Run `node tools/arch-check.mjs public/data/architecture/tests/<id>.json --write` until it shows 0 errors.
6. Fill `review.fixed` with what v0.9 fixed for your game. Score honestly: say what the chains now prove, which commands are still not modelled and whether they matter, and what you'd change next.

## Re-run on v0.8 (earlier round, kept for reference)
The model is now **v0.8**. It answers the v0.7 findings in `public/data/architecture/tests/summary.json`. The v0.7 results are kept in `support/architecture-review/v0.7-results/`. The v0.7 section below still applies unless this one changes it.

**The big change: the dry run follows the whole chain.** Read `linkFormat.frame`, `linkFormat.effects` and `linkFormat.scenarios` in core.json.
- **Commands now have effects.** About 40 of the usual commands (AddTally, SetTally, AddTag, RemoveTag, GrantCurrency, SpendCurrency, SetFlag, SetLives, LoseLife, AwardPoints, StartTimer, CancelTimer, Kill, Revive, SpawnEntity, DespawnEntity, StartScope, EndScope, AddItem, RemoveItem, GrantAbility, RankUpAbility, ResetCooldown, ApplyEffect, RemoveEffect, SetZoneProperty, SetVolumeActive, GrantUnlock, GrantXP, SetTile, SetTileState, CompleteLevel, LoadLevel, CompleteObjective, AdvanceObjective, AdjustAffinity, SetFixture, MoveToLocation) carry an `effect`. It says which data the command changes and which events it announces. Some also carry `refuse` (SpendCurrency without the money, Kill on the dead, RemoveItem without the item, SetRecipe without the unlocks). Click a command on the map to see its effect.
- **The frame, written down** (`linkFormat.frame`). One event at a time, first in, first out:
  1. Your links on the event run, by order, then file order.
  2. Then the links of the rules you picked (points by formula, payouts) run.
  3. Each command is handled at once: its effect changes the data before the next link reads it. A refused command changes nothing.
  4. The events it announces join the end of the queue.
  5. After the event, the win conditions are tested; the first one met announces OutcomeReached once.

  A chain stops after 200 events, and that counts as a loop error.
- **Scenarios now play the whole chain.** Your scenario's events go in, links fire, effects change the state and announce events, and those fire more links. New in a scenario:
  - `"expectEvents": [{ "id", "payload" }]`: events that must happen, in order (a subsequence).
  - `"expectState": ["Lives.left == 0", "Wallets['p1']['gold'].amount == 15"]`: expressions that must be true at the end.
  - `"chain": false`: the old v0.7 behaviour, your links only. Use it only when you have a reason, and say why.
  - Data the model has but your sample leaves out reads as empty, instead of failing.
  - A command with no effect is still recorded, as "not modelled", and the chain goes on. The results page lists them for each scenario. Say in your review which of yours matter.
  - `expect` with `exact: true` now counts every command in the chain, so v0.7 scenarios will need their counts updated. Prefer `expectEvents` and `expectState`, which test what happened, not just what was asked.
- **Rules are links now, and formulas are expressions.**
  - `points-formula` takes `on` (the event that scores), `who`, `points`, an optional `if`, and optional `let` steps: `{ "n": "event.count / GridDefs.width", "L": "..." }`. The dry run runs it.
  - `payout-formula` takes `currency`, `amount` and optional `let`. It runs once per player on OutcomeReached; `row` is the player.
  - `payout-table` takes `currency` and `grades: [{ "grade", "when", "payout" }]`, first match wins.
  - `win-conditions` and `win-roles` take `conditions: [{ "side", "result": "win" | "lose", "reads", "when" }]`, and **`when` must be an expression**. Plain English is now an error. OutcomeReached carries `loser` as well as `winner`.
- **Links can have `let`** (named steps computed in order, before `if`, `map` and `expr`) **and `copy`.** Fields you leave empty are still copied from the same-named event field, but the dry run now reports what it copied. `"copy": false` turns copying off; a list copies only those fields.
- **New functions:** `default(x, d)`, `where(Data, 'field', value)` (a filtered set of rows, for example `count(where(Blocking, 'holder', event.entityId))`), `addTo(list, x)`, `removeFrom(list, x)`, `hasAll(list, items)`.
- **Your extensions can carry effects too**, in the same shape. Then the dry run runs them as well. The checker validates every effect: its data, fields, events and expressions.

**Fixed after the first v0.8 run (from your findings).** Update your scenarios for these:
- **Each event a scenario gives is now its own frame.** It and everything it causes are handled before the next given event, so a timer that "runs out later" can be the next given event.
- **A ScopeEnded clears the data that lives for that scope** (its `lifetime` in core.json, or your file's `lifetimes`), after the links on ScopeEnded have read it.
- A command's `refuse` is tested even when it has no effect (SetRecipe's research check now runs).
- SetTile and SetTileState take `layer`, matched when given; with no layer, they still change the first tile at the cell.
- AdjustAffinity raises `todayCount`, and SetZoneProperty announces ZoneChanged only when the value changes.
- A new command, **RecordBest** `{ for, name, key }`, compares the tally with TallyBests, writes a new best and announces NewBest. Send it when your game settles a best; tallies no longer pretend to.
- `expectState` reads data your sample leaves out as empty, like links do.
- Effect steps may have `let`, `if` and `any`.

Other changes, from the v0.7 findings:
- Tally commands and events carry `key` (AddTally, SetTally, StartTallyTimer, StopTallyTimer, TallyChanged, NewBest).
- Died carries `cause`. Players has `entityId`, the character a player controls, and EntityRegistry already has `owner`: use those instead of naming tricks.
- Fixed model links:
  - `building.remove-destroyed` only fires for structures.
  - `tilemap.harvest` fills its item fields.
  - `bulk.connect-placed` leaves networkId empty, meaning "join the one next to it".
- ApplyEffect and EffectApplied carry `magnitude`. GrantedAbilities has `level`, and there are new RankUpAbility, ResetCooldown, AbilityGranted and AbilityRanked.
- LevelDefs has `tags`. DifficultyChanged carries `level` and `modifiers`. CompleteObjective has `playerId`.
- Cards: AddCard has `pile`, MoveCard moves a card between piles (CardMoved), and CardDefs has `type`, `target` and `flags`.
- New events DeviceReading (from items) and Manifested (from AI). New content data TeleportLinks for vents, linked doors and fast travel.
- CallVote has `eligible`. Landed has `safe`. PickUpItem has `holdUntil`, and WorldItems has `heldBy`. RecipeDefs `requires` is enforced by SetRecipe's refuse. Scores is keyed by `who`.

**For this re-run:**
1. Read your file.
2. Append its current `previous` (the v0.6 result) to the end of `history`.
3. Set `"previous"` to its current review as `{ modelVersion: "0.7.0-draft", score, fitPercent, verdict, extensions }`, where `extensions` is the number of extensions it has now.
4. Lay the game out again on v0.8:
   - First make the checker pass. Rewrite win conditions and formulas as expressions, and update scenarios for the chained dry run.
   - Then drop extensions v0.8 covers. Give the ones you keep effects where you can, so the chain runs through them.
   - Then make your 3 to 5 scenarios test whole chains, from the first event to the final state, with `expectEvents` and `expectState`. Your scoring and win chain should be one of them.
5. Run `node tools/arch-check.mjs public/data/architecture/tests/<id>.json --write` until it shows 0 errors; scenario results are now stored too.
6. Fill `review.fixed` with what v0.8 fixed for your game. Score honestly: say what the chained scenarios prove and what they still don't (commands that are not modelled, systems with no effect).

## Re-run on v0.7 (earlier round, kept for reference)
The model is now **v0.7**. It answers the v0.6 findings in `public/data/architecture/tests/summary.json`. The v0.6 results are kept in `support/architecture-review/v0.6-results/`. The earlier changes below still apply.

**The big change: link expressions are now a real, checked language** (`public/js/architecture/expr.js`; also `linkFormat.expressions` in core.json).
- **What an expression can read:**
  - `event.<field>`
  - `row.<field>`, when the link has `forEach`
  - `Data.<field>`, for data with one row
  - `Data[key].<field>`, the row whose first field is key; `Data[k1][k2]` narrows by the second field, for example `Tallies[event.playerId]['level'].value`
- **Operators:** `+ - * / %`, `== != < <= > >=`, `and or not`, `x in [list]`.
- **Functions** (nothing else): `count sum min max floor ceil round abs if(c,a,b) random() has(list,x) exists(x) startsWith(text,prefix) hasTag(entityId,'Tag')`.
- **What the checker does with them:**
  - It parses every `if.test`, `map` and `expr`, and refuses one that doesn't parse. Plain English such as "x has tag y" or "is a player" is now an error.
  - It checks every field read: the event's payload, the data's `fields`, the forEach row.
  - So fix your links: use `hasTag(...)`, `exists(...)`, `Data[key].field`, and real field names. If a field you need isn't in the data, that's a real gap: say so in `gaps`, or add the field in an extension.
- **Frame model** (`linkFormat.frame`): links run in the triggers phase, and the commands they send are handled at once, before the next phase. So scoring and win in the same frame see a link's effect.
- **Dry run.** Add `"scenarios"` to your file: `[{ "name", "state": { "<Data>": [rows] }, "events": [{ "id", "payload" }], "expect": [{ "send", "fields" }], "exact": true|false }]`.
  - The checker plays the events through your links and checks the expected commands come out in order. A failing scenario is an error. Data rows are plain objects; a row's first field is its key.
  - **Write 3 to 5 scenarios that test your most important link chains** (for example: a leak costs lives and pays nothing; a T-spin line clear scores the right points; a meeting opens and freezes everyone). The results page shows them.
- **Before and after values:** TallyChanged, ScoreChanged and CurrencyChanged carry `previous`, and NewBest carries `previousBest`. TimerExpired carries `for` and `data`, which StartTimer can attach.

Other changes:
- **Encounters** are drawn from EncounterPools (by depth and tags) and can have several groups in turn (EncounterGroupCleared). A new `difficulty` module covers heat, ascension and pact: Difficulty, SetModifier, DifficultyDefs.
- **Delivery:**
  - Entities hand out `startLoadout` on spawn.
  - Dialogue can send any command tagged `dialogue` (items, currency, encounters, offers, affinity, cards, unlocks, flags).
  - procgen watches players and generates chunks ahead, and GenDefs has ore resources.
  - Levels have ExitLevel and LevelExited.
  - ShopDefs has `requires`, and stock that never restocks is saved.
  - Tallies and TallyBests have an extra `key` (a chapter, a level).
  - The clock's time scale is named layers (SetTimeScale takes a `layer`), kept for the match.
- **Open rules:**
  - A movement profile can name any movement rule, including your own extension strategy, plus free `tuning` numbers.
  - A new effect rule, `calc-damage-types`; EffectDefs has `damageType`.
  - `points-zone` can credit the last toucher (Motion.lastTouchedBy). Kill has `by`.
  - A new `squads` module (rally points, respawn after a delay).
  - Volumes are replicated and announce VolumeChanged.
  - The director (`pacing`) reads the Secret and takes HoldDirector and SetDirectorPhase.
- **The social core:**
  - Votes have skip and tie rules (GameRules.vote), and VoteResolved carries `tied`, `skipped` and `counts`.
  - Objectives can be dealt as per-player lists (AssignObjectives, AdvanceObjective, fake tasks).
  - Interact has pressed, held and released, and InteractionDefs has holdSeconds and players needed. There are Fixtures that break and get repaired (SetFixture, FixtureChanged), and InteractionCompleted.
  - Communication has text chat (SendChat, ChatLog) and needs the new `text-input` capability, which UEFN lacks: name a fallback.
- **World:**
  - A new `weather` module, which AI can read.
  - The tilemap has ActOnCell and CellActed (the `tilemap.harvest` link), ApplyArea, and TileDefs `harvest` and `area`.
  - The shop has Sell. Production has Craft for hand recipes.
  - Relationships reset their daily counts at the end of a scope and can decay.
  - A new `research` module (QueueResearch, FeedResearch, ResearchCompleted).
  - Networks have `emissions`.

**For this re-run:**
1. Read your file.
2. Append its current `previous` (the v0.5 result) to the end of `history`.
3. Set `"previous"` to its current review as `{ modelVersion: "0.6.0-draft", score, fitPercent, verdict, extensions }`, where `extensions` is the number of extensions it has now.
4. Lay the game out again on v0.7:
   - First make the checker pass with the new expression checks.
   - Then drop extensions v0.7 covers.
   - Then add 3 to 5 scenarios.
   - Set `review.fixed` to what v0.7 fixed.
5. Score honestly against v0.7. Scenarios that pass are evidence that your links work; say in the review what they prove and what they don't.

## Re-run on v0.6 (earlier round, kept for reference)
The model is now **v0.6**. It answers the v0.5 findings in `public/data/architecture/tests/summary.json`. The v0.5 results are kept in `support/architecture-review/v0.5-results/`. The v0.5, v0.4 and v0.3 changes below still apply.

What's new in v0.6:
- **Richer links.** `core.json` has a `linkFormat` describing every part. A link may now have:
  - `"use": "<module link id>"`: start from a module's link and adjust it with the other fields;
  - `"if": { "reads": [data ids], "test": "Lives.left > 0" }`: a condition the checker can see. A plain string still works, but the checker notes it cannot check it;
  - `"set": { "<command field>": value }`: fixed values;
  - `"map": { "<command field>": "event.<field>" | "<Data>.<field>" }`;
  - `"expr": { "<command field>": "Lives.left + 1" }`: simple arithmetic (+ - * / min max);
  - `"forEach": "player" | "team" | "<data id>"`: send once per player, team or matching row;
  - `"order": <number>`: lower runs first among links on the same event.

  The checker refuses a field the command doesn't have, an event field the event doesn't carry, and data that doesn't exist. Replace free text in your links with these parts wherever you can.
- **Payloads carry more.**
  - UseItem and ItemUsed carry `target` (a cell or an entity); ItemUsed says if the item was `consumed`; ItemDefs has `consumedOnUse`.
  - StopLane carries `blocker`.
  - PieceLocked carries `how`, `dropDistance` and `spin`.
  - MoveAction's `action` is any action named in the movement profile's `actions` (boost, powerslide...).
  - SetItemState works on an item in the world too.
  - StartWave and WaveStarted carry `calledEarlyBy` and `secondsEarly`.
  - OutcomeReached carries per-player `results` (grade, payout). Died carries `defId`.
- **Tallies are their own module (`tallies`).** It owns Tallies (with timers) and TallyBests (saved best values), with AddTally, SetTally, StartTallyTimer, StopTallyTimer, TallyChanged and NewBest. Scoring no longer owns tallies. If you used tallies on v0.5, turn on `tallies`.
- **Payout rules.** A new contract, `payoutrule`, with two rules:
  - `payout-table`: settings `{ reads, grades }`;
  - `payout-formula`: settings `{ reads, formula }`.

  Win uses one, when the game picks it, to fill each player's grade and payout.
- **Offers, shops, upgrades.**
  - RewardPools entries have a `kind`: grant, upgrade or remove. The slot is per entry. Offers can remove effects, items and cards, and can upgrade cards.
  - The shop sells items, cards, abilities, removals and permanent unlocks, priced in a named currency. Its stock restocks per round, per run or never. The shop no longer requires inventory.
  - Building has ranked skills (UpgradeSkill) and the events StructureUpgraded and StructureSold.
- **Encounters and generated worlds.**
  - New `encounters` module: StartEncounter, EncounterDefs and EncounterCleared, with no waves needed. Links: `encounters.clear-level` and `levels.start-encounter`.
  - New `runmap` module: a generated node map, with GenerateRunMap, ChooseNode, NodeChosen and RunMap.
  - procgen no longer needs procedural geometry (declare that in `needs` if you build meshes). It can generate chunk by chunk (GenerateChunk, Chunks, the new key `chunk`), and may place tiles.
  - EntityDefs has `startLoadout` and `lifespan`.
- **Moving things.**
  - Entities with a lifespan despawn on their own.
  - **MovePlayerTo is now MoveToLocation** (any entity), with a LocationChanged event; AI may send it.
  - Motion has Teleport (a kickoff reset without respawning).
  - AI has SetAiGoal.
  - Paths can be shared per goal (flow fields).
  - The link `spawning.respawn` uses GameRules.respawnSeconds.
- **Reveals, director, batches.**
  - New `reveals` module: RevealTo and HideFrom write Reveals, which only that player sees, for example a summary of who is in each room.
  - New `director` module (its system is `pacing`; the core `director` is a different thing): it paces a hidden antagonist or the enemies, sending SetAiGoal, StartWave and SetZoneProperty.
  - TransferItems is a batch command (a list of moves).
  - The link `bulk.connect-placed` connects placed structures to a network.

**For this re-run:**
1. Read your file.
2. Append its current `previous` (the v0.4 result) to the end of `history`.
3. Set `"previous"` to its current review as `{ modelVersion: "0.5.0-draft", score, fitPercent, verdict, extensions }`, where `extensions` is the number of extensions it has now.
4. Lay the game out again on v0.6:
   - Fix anything the v0.6 checker now refuses (tallies, MovePlayerTo, names that clash with new model items such as EncounterDefs or ChunkGenerated).
   - Drop extensions v0.6 covers, and turn free-text link conditions and values into `if`/`set`/`map`/`expr`.
   - Set `review.fixed` to what v0.6 fixed.
5. Score honestly against v0.6.

## Re-run on v0.5 (earlier round, kept for reference)
The model is now **v0.5**. It answers the v0.4 findings in `public/data/architecture/tests/summary.json`. The v0.4 results are kept in `support/architecture-review/v0.4-results/`. The v0.4 and v0.3 changes below still apply.

What's new in v0.5:
- **Links: the glue between systems.** A new core system, `links`, runs the links the game file declares. Add a top-level `"links"` array. Each entry is either:
  - the id of a link a module offers (each module's `links` in `core.json`), for example `"waves.clear-level"`, `"lanes.leak-life"`, `"lanes.leak-despawn"`, `"levels.open-scope"`, `"levels.close-scope"`, `"levels.offer-on-complete"`, `"vitals.death-costs-life"`, `"hazards.kill"`, `"economy.bounty"`, `"economy.payout"`, `"progression.payout-xp"`, `"zones.enter-effect"`, `"zones.leave-effect"`, `"tilemap.use-tool"`, `"building.remove-destroyed"`; or
  - your own `{ "id", "on": "<event>", "send": "<command>", "if": "text", "reads": [data ids] }`.

  The checker refuses a link that names something missing or comes from a module that is off, refuses one whose command nothing handles, and warns when nothing announces its event. Use a link instead of an extension system whose only job is "on X, send Y".
- **Lanes no longer take lives on their own.** Turn on `lanes.leak-life` if a leak should cost lives. EntityDefs has `bounty` and `livesCost`.
- **One-touch death.** `vitals` no longer needs `attributes`. A `Kill` command kills, and the `hazards.kill` link turns a hazard into a death.
- **Tag the model's data.** The top-level `"tags": { "data": { "<id>": ["hud"] }, "commands": { "<id>": ["choice"] }, "events": { ... } }` adds tags to the model's own items, so the model's HUD and menus show and send them. Tagging server-only data for the HUD is still refused.
  - New presentation roles: `board` (a view that draws a board or map) and `world-view` (instanced world rendering). A presentation extension with one of these roles no longer collides with the HUD.
- **Triggers (`triggers` module).** ItemDefs, EffectDefs, CardDefs and AbilityDefs have `triggers` (on event, if, send command). The triggers system hears events tagged `trigger` and acts for whoever holds the thing: relics, powers, perks.
  - AbilityDefs has `spawns` and `targets` (a filter), and abilities may send SpawnEntity.
- **Offers have slots.** RewardPools entries carry rarity and a `slot`, and can draw `from` the player's own items, abilities or effects. OfferSlots (per player, per run) records what fills each slot, so a new attack boon replaces the old one.
- **Items in the world.** Inventory has DropItem and PickUpItem, and owns WorldItems (an item's state while it lies in the world).
- **Fallbacks say what they turn off.** Write `"fallbacks": { "<capability>": { "to": "what happens instead", "disables": [command or system ids] } }`. A plain string still works but now gets a warning. The checker lists each thing turned off.
- **Hidden room data.** Who is in each zone (ZoneOccupancy) is server-only; ZoneState keeps only the properties. Win re-checks when a player leaves.
- **Tallies and event order.**
  - Scoring owns Tallies: named counters per player, team or game (lines, level, goals, saves), with AddTally and SetTally. Grid can read a tally for its speed. GridDefs has `speedFrom`, `rotation` and `sequence`.
  - There is a new score rule, `points-zone` (a team scores when the tracked thing enters its zone; needs `zones`).
  - The top-level `"eventOrder": { "<event>": [system ids] }` says which system reacts first. Each system named must listen to that event.
- **Bulk networks own what they move.** Networks have `lanes` and an `inserter` kind. Bulk moves items into and out of containers with TransferItems and only reads Inventories. `bulk` requires `inventory`.
  - PlaceStructure has `facing`. StructureDefs has a footprint check and a cost in currency or items.
- **Physics.** Every input-tagged command carries `frame`. There is a new port, `physics-body` (a pawn moved by forces), beside `character`, and motion may use either. `net-predicted` takes `{ "predicts": [data ids] }` in `ruleSettings`.
- **People and places.**
  - New `relationships` module: Affinity, kept per pair (a new key, `pair`), with AdjustAffinity and AffinityChanged.
  - Dialogue picks the highest-priority line whose conditions hold, and can read Affinity.
  - AiDefs has a `schedule` (a daily timetable read from the calendar).
  - LevelState is kept per `location` (a new key), so players can be in different places. LoadLevel has a location, and MovePlayerTo moves a player between locations.

**For this re-run:**
1. Read your file.
2. Append its current `previous` (the v0.3 result) to the end of `history`.
3. Set `"previous"` to its current review as `{ modelVersion: "0.4.0-draft", score, fitPercent, verdict, extensions }`, where `extensions` is the number of extensions it has now.
4. Lay the game out again on v0.5:
   - Drop extensions v0.5 covers. An extension that clashes with a new model name (for example `relationships` or `Affinity`) must be removed or renamed.
   - Turn on the links your game needs.
   - Set `review.fixed` to what v0.5 fixed.
5. Score honestly against v0.5. A link you turn on is not an extension.

## Re-run on v0.4 (earlier round, kept for reference)
The model is now **v0.4**. It answers the v0.3 findings in `public/data/architecture/tests/summary.json`. The v0.3 results are kept in `support/architecture-review/v0.3-results/`. The v0.3 changes below still apply.

What's new in v0.4:
- **Screens read by category.** Data carries `tags`. The HUD has `readsAny: ["hud"]` and menus have `readsAny: ["menu"]`, so they read any data with those tags, including your extension data. Tag your data instead of adding a screen system. A screen reading server-only data is still an error.
- **Rule settings.** Some rules take settings, listed in each strategy's `params`. Give them in a top-level `"ruleSettings": { "<rule id>": { ... } }`:
  - `win-any` takes `{ "rules": [win rule ids] }`; list the combined rules in `strategies` too.
  - `win-conditions` and `win-roles` take `{ "conditions": [ { "side", "reads": [data ids], "when": "text" } ] }`.
  - `points-formula` takes `{ "formula": "text", "reads": [data ids] }`.
  - The checker validates all of these.
- **Lifetimes per entity or player.**
  - There is a new lifetime, `entity`: the data ends when its entity despawns.
  - A `lifetimes` value can be an object, for example `{ "AttributeState": { "default": "entity", "player": "run" } }`.
  - Scopes can be for one player or entity (StartScope `for`).
  - The top-level `"settleOrder": { "<scope>": [system ids] }` lists systems that do their end-of-scope work, in order, before the reset (the `settles` contract).
  - EntityDefs has `dataLifetime` and `movementProfile`.
- **Offers and rewards (`offers` module).** MakeOffer draws choices from RewardPools; PickOffer grants the pick (an item, currency, card, ability, effect or unlock). Levels can roll doors from a pool. Content tables are open: an extension `data` with lifetime `content` and no owner is owned by the content system automatically.
- **AI only decides.** `ai` needs no movement or navmesh and can choose an intent per turn (IntentChosen). There is a new `pathfinding` module (navmesh) and a new `lanes` module (fixed paths, LaneEnded, which can LoseLife). Turns include entities and can start mid-run (StartTurns).
- **Input and movement.**
  - MoveAction has a phase: pressed, held or released.
  - Motion has rotation, angularVelocity, resources (dashes, stamina, boost) and timers. SetMoveResource changes a resource. Motion can be saved.
  - Each entity definition picks a movement profile, and each profile names its own movement rule.
  - The clock has SetTimeScale (hit-stop, slow motion) and PauseTimer.
  - ReportPhrase is tagged `input`.
- **Bulk simulation (`bulk` module).** It owns Networks (belts, pipes, power) stepped off the bus, and production reads them. Machines are replicated. AI and Motion can be saved.
- **Fallbacks.** The top-level `"fallbacks": { "<capability>": "what the game does instead" }` turns an engine refusal into a warning. Server-only data on an entity now has a safer home in each engine.
- **Places.**
  - `zones` (rooms with properties, ZoneEntered and ZoneLeft). Hazards can remove an effect when you leave.
  - `tilemap` (a persistent tile map with tile state).
  - Inventory slots have per-item state, a selected slot (SelectSlot) and SetItemState. AddItem, RemoveItem and UseItem take a containerId.
  - `mystery` (a hidden answer: RevealClue, SubmitGuess, GuessJudged).
  - Vitals owns game or team `Lives` (LoseLife, SetLives, LivesOut).
  - Progression has GrantXP. Outcome has grade and payout.

**For this re-run:**
1. Read your file.
2. Append its current `previous` (the v0.2 result) to a top-level `"history"` array.
3. Set `"previous"` to its current review as `{ modelVersion: "0.3.0-draft", score, fitPercent, verdict, extensions }`, where `extensions` is the number of extensions it has now.
4. Lay the game out again on v0.4:
   - Drop extensions v0.4 covers.
   - Set `review.fixed` to what v0.4 fixed.
5. Score honestly against v0.4.

## Re-run on v0.3 (earlier round, kept for reference)
The model is now **v0.3**. It was changed to answer the ten v0.2 reviews; the full v0.2 results are kept in `support/architecture-review/v0.2-results/`.

What's new in v0.3:
- **Scopes.** Lifetimes now include `run`, `day`, `round` and `encounter`. Flow handles StartScope and EndScope. Resettable is `reset(scope)`, and a reset clears only that scope's data. A game can move any data item to its own scope with `lifetimes`. Currencies can be kept across runs per currency (CurrencyDefs.keptAcross).
- **World save.** Entities and random are serializable. `save` owns WorldSave (SaveWorld, LoadWorld) and saves at every event tagged `savepoint`.
- **Movement module (`motion`).** It owns Motion (position, velocity, state). It handles MoveEntity, MoveAction and ApplyForce. Its swappable movement rules are move-character, move-platformer, move-physics and move-steps. The table is MovementDefs. AI and vehicles require it.
- **Open categories.** Events and commands carry `tags`.
  - A system with `hears: [tag]` reacts to every event with that tag. A system with `sendsAny: [tag]` may send every command with that tag.
  - Objectives and scoring hear `progress`. Win hears `outcome`, save hears `savepoint`, HUD hears `hud`, audio and feedback hear `cue`, and menus hear `menu`. Controls send `input`; menus send `choice`.
  - Give your extension events and commands tags so they plug in, instead of adding copies of screens.
  - An extension system can say `"replaces": "<model system id>"` to take that system's place. A presentation extension with the same role as an active model screen that doesn't use `replaces` gets a warning.
- **Optional reads.** `readsIf` lists data a system reads only if the game has it.
- **Command replies and transfers.** A refused command comes back as CommandRefused, emitted by the bus. Inventory is now "Inventory and containers", keyed by entity (players, chests, machines), with TransferItems as one atomic step.
- **Visibility and vision.** Authority `group` means seen by a group, such as a team, a role, or the living. The Roles module uses it. A new `vision` module (Line of sight) owns Visibility per player. A new `speech` module (Voice commands) handles ReportPhrase and emits PhraseHeard.
- **Network models.** The `netmodel` contract has three rules: net-authoritative, net-predicted (needs `prediction`) and net-lockstep (needs `lockstep`). The checker refuses a rule the engine can't do.
- **Thicker modules.**
  - Grid ticks, with SpawnPiece, LockPiece, PieceLocked, BoardFull and the win-board-full rule.
  - Cards has DeckList (per run), Decks (per encounter), exhaust, discard hand, upgrade and remove.
  - Production pulls from containers and pushes to them.
  - Building has plots, upgrades and selling, and places structures as entities.
  - Levels offers choices (ChooseNext, ChoicesOffered) and can be reset.
  - Effects can last for a number of turns. The effect rule sees source and target. Abilities can be revoked.
  - New win rules: win-any (combine rules) and win-roles.
  - Calendar has a day loop (RequestSleep, DayEnded) that closes the day scope.
  - Hazards no longer require stats.
- **Engine mapping.** Local saves are now "yes" on every engine, with a separate `cloud-saves` capability. New capabilities: `prediction`, `lockstep`, `per-player-vision`, `speech-recognition` and `world-pointer`.

**For a re-run:**
1. Read your existing `public/data/architecture/tests/<id>.json` (the v0.2 layout).
2. Move its old review into a top-level `"previous"`, holding `modelVersion` ("0.2.0-draft"), `score`, `fitPercent`, `verdict` and `extensions` (the number of extensions it had).
3. Lay the game out again on v0.3:
   - Drop extensions v0.3 now covers.
   - Keep the ones it still doesn't cover.
   - Add `review.fixed`, a list of what v0.3 fixed for this game.
4. Score honestly: if v0.3 didn't help, say so. The rest of the format is unchanged.

You are testing a draft, engine-neutral game architecture by laying out one real, well-known game on it. This is
a test of the architecture, not a sales pitch. Gaps you find honestly are the most useful result. Do not bend
the game to fit, and do not stretch a module to mean something it doesn't.

## Read first
- `public/data/architecture/core.json` is the model:
  - rules and phases;
  - a core every game has, plus modules a game switches on (with `requires` and `needs`, which are capabilities);
  - systems (owns, reads, handles, sends, emits, listens, uses, implements, ticks, when);
  - swappable rules (`strategies`);
  - data (lifetime, authority, keyedBy);
  - commands and events;
  - ports, plus `capabilities`, `roles` and `homes` per engine (ue, unity, godot, uefn).
- `public/js/architecture/check.js` holds the rules the checker applies. `checkInstance` and `applyInstance` show how a game file is read.
- `support/architecture-review/README.md` is the earlier review of v0.1, for context.

## Write exactly one file: `public/data/architecture/tests/<id>.json`
Do not edit any other file: not the model, not the checker, not the page.

```json
{
  "id": "tetris",
  "name": "Tetris",
  "type": "Puzzle: falling blocks",
  "preset": "puzzle_mystery",
  "engine": "godot",
  "players": "1",
  "summary": "One sentence on the game as built here.",
  "modules": ["grid", "scoring", "win", "levels"],
  "strategies": ["grid-lines", "points-lines", "win-timer"],
  "lifetimes": { "Profile": "saved" },
  "needs": ["two-d"],
  "content": [ { "table": "GridDefs", "rows": "The 7 tetrominoes and their rotations; a 10x20 board" } ],
  "mapping": [ { "concept": "Falling piece", "to": "GridState.activePiece (grid)", "how": "MoveOnGrid left/right/rotate/drop from Controls" } ],
  "extensions": [
    { "kind": "system", "id": "gravity", "name": "Gravity", "layer": "systems", "pattern": "Timer step", "instance": "game",
      "role": "rules-authority", "phase": "simulation", "ticks": true, "owns": ["DropSpeed"], "handles": [], "listens": ["CellsCleared"],
      "sends": ["MoveOnGrid"], "emits": [], "reads": ["GameRules"], "uses": ["clock"], "implements": ["resettable"],
      "purpose": "Drops the active piece one row every N ms; speeds up per level.", "why": "The model has no auto-step for a grid." },
    { "kind": "data", "id": "DropSpeed", "lifetime": "round", "authority": "replicated", "keyedBy": "game", "fields": ["msPerRow"], "why": "..." }
  ],
  "engineLayout": [ { "thing": "Grid system + GridState", "home": "Board.tscn node with a Grid script; GridState as properties on it" } ],
  "review": {
    "score": 8,
    "fitPercent": 85,
    "verdict": "fits with extensions",
    "summary": "Two or three sentences of technical review.",
    "strengths": ["..."],
    "gaps": ["..."],
    "recommendations": ["Concrete change to the model, naming the module, system or rule."]
  }
}
```

Field notes:
- `preset` is the closest game type in `presets`. Give `modules` explicitly; requirements are brought in automatically.
- `strategies`: pick one rule for each contract the active systems use (scorerule, winrule, teamrule, spawnrule, gridrule, turnrule, effectcalc).
- `lifetimes` overrides a data item's lifetime for this game, for example Inventories kept between sessions. If the owner can't be saved or reset, the checker will tell you. That is a real finding.
- `needs` lists extra capabilities only this game requires (`two-d`, `many-entities`, `physics-ball`, ...).
- `extensions` are what the model lacks for this game. Kinds: `system`, `data`, `command`, `event`, `interface`, `strategy`.
  - Extensions must obey the same rules: one owner, commands to one handler, round data resettable, saved data serializable, presentation sends only commands.
  - Module systems may use only the core services (clock, random, rules, content) plus ports and contracts directly. Anything else goes through commands or events.
  - Put game-specific content in content tables, not extensions. A new kind of table is a `data` extension with lifetime `content`, but then it needs an owner: use an extension system or note it as a gap.
- `mapping`: 6–15 rows covering the game's core mechanics: concept, then where it lives in the model, then how.
- `engineLayout`: 5–10 rows saying where the instanced things and their data would actually sit in the target engine. Use `roles` and `homes` in the model as the starting point, and correct them where you know better.
- `review`:
  - `score` is 0–10: how well the architecture generates this game.
  - `fitPercent` is your estimate of how much of the game's mechanics the model expresses without extensions.
  - `verdict` is one of: "fits", "fits with extensions", "strains", "does not fit".
  - Be specific in `gaps` and `recommendations`; name modules, systems, rules and data. Include engine-mapping problems you notice (roles, homes or capabilities that are wrong for your engine).

## Check it
Run `node tools/arch-check.mjs public/data/architecture/tests/<id>.json --write` from `C:\VibeCoding\ForgeMVP`. This stores the checker's result in your file.

Fix errors that are your own instance mistakes, such as a wrong name or a missing handler in your extension. If an error or warning reflects a real limit of the model or the engine, leave it and say so in `gaps`. Run the check again after every edit; the last run must be `--write`.

## Reply
In under 150 words: the score, the verdict, the three most important gaps, and the checker's final counts.
