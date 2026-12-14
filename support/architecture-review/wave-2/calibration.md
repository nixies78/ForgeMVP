# Wave 2 calibration: cheap pair plus judge (with core-system probe) against frontier layouts

Three wave-2 games were also laid out by a frontier Claude model (`<game>/frontier.json`). This compares the
frontier's `review` with the merged result in `<game>/judged.json` (Haiku plus Gemini, merged by an Opus
judge that ran the "what did both miss" pass and, new in wave 2, the fixed core-system probe at the end of
`judge-rubric.md`). F numbers are the frontier's `review.gaps` in order; M numbers are `merged.gaps` in order.

Matching standard as in `../wave-1/calibration.md`: **FULL** when one merged gap, or two together, name the same
fault; **PARTIAL** when they overlap but cover only part of it or a neighbouring fault; **MISS** otherwise.
"Judge-only" marks a match that rests on a gap whose `foundBy` is only `judge`; "probe" marks a gap the judge's
`coreProbe` / `coreSystemProbe` record says came from the probe.

## GTA V

Frontier: 16 gaps, 5/10, 60%, strains. Merged: 20 gaps, 5/10, 58%, strains. Miss pass found 4, probe 3 (M2, M9, M15).

| F | Frontier gap | Match |
|---|---|---|
| F1 | Vehicles not modelled: no driver for an explosion; no ownership; VehicleState and Loadouts unsaveable | FULL (M1 + M4) |
| F2 | LeaveSquad upserts one respawn timer per squad: two deaths, one replacement | MISS |
| F3 | Uncontrolled protagonist's saved rows cleared at scope end after SwitchControl | PARTIAL (M5, judge-only: scope end wipes round rows, not this case) |
| F4 | LostSight/Perceived never update Awareness; death does not clear it | PARTIAL (M10: perception not simulated, events given by hand) |
| F5 | TrackDefs read as one row: with two tracks a race never finishes | MISS |
| F6 | After one outcome no win test runs again: a second mission's fail cannot be shown | FULL (M2, judge-only, probe; the revive-before-test detail is not named) |
| F7 | Missions have no table; EndScope drops the scope id; no checkpoint restore; SaveNow not modelled | PARTIAL (M5, judge-only) |
| F8 | A link on Purchased runs before the shop delivers: equip-on-buy equips a gun not yet owned | MISS |
| F9 | Ammo paid in full then clamped at max; purchase cannot be refused on a maximum | MISS |
| F10 | AbilityDefs.effects never applied; no duration or drain for the special meter | MISS |
| F11 | Hit has no location (no headshots); combat never emits Hit | MISS |
| F12 | RequestSleep always skips to 06:00; no continuous clock, a timer link ticks it | PARTIAL (M15, judge-only, probe: the clock half) |
| F13 | Settings: no 30-player option, no P2P host, no per-character Online save, no hospital respawn | PARTIAL (M18: player count only) |
| F14 | Groups.ranks carries the heist cut; lockout reaction turned off for a replayable finale | PARTIAL (M8, judge-only: the lockout half) |
| F15 | Protagonist ids used as player keys for wallets and inventories; SwitchControl cannot be refused | FULL (M7, judge-only) |
| F16 | Unreal: voice, cloud saves, backend partial; one time dilation; APlayerState follows the controller | PARTIAL (M20) |

Result: 3 full, 7 partial, 6 miss. 6 of the 10 matches are judge-only (F3, F6, F7, F12, F14, F15).

Extras: M3 spawning.respawn fires on every Died at once (judge), M6 Revive of the downed emits no Revived
(gemini + judge), M9 no real-time cooldown across sessions (judge, probe), M11 no ambient population, M12 no
magazine or reload, M13 no movement-profile change, M14 no streamed-world module, M16 untestable clear-level
condition, M17 a fixed reward still needs PickOffer, M19 no stock market. 10 extras, 3 from the judge.

Questions: 3 of 7 matched (drive cars, police that chase, switch characters), 2 partly (missions, but not
started by going to a place; online co-op jobs, but not a shared world beside the story). Missing: one open
city to roam; what happens on death or arrest. The merged set adds crowds and traffic, and splitting the money.

Scores: frontier 5, 60%; merged 5, 58%. Same score and verdict, -2 fit.

## Overcooked! 2

Frontier: 14 gaps, 6/10, 70%, strains. Merged: 18 gaps, 5/10, 55%, strains. Miss pass found 6, probe 3 (the
record does not say which; it names M4, M6, M9, M15 and M16 as "recorded").

| F | Frontier gap | Match |
|---|---|---|
| F1 | Links on one event each read the last one's state: put-down then pick-up takes the item back; no if/else | MISS |
| F2 | No object literals for TransferItems; RemoveItem + AddItem not a transaction (refusal does not stop it) | PARTIAL (M14: the transaction half) |
| F3 | No hand capacity; SetItemState matches itemId, state per stack; raw merges into chopped; states become ids | FULL (M12 + M13; one-item hands not named) |
| F4 | RunMachines neither takes inputs nor places the output | FULL (M1) |
| F5 | Containers cannot nest or move (pots carried, plates of ingredients); cooking cannot grow per ingredient | MISS |
| F6 | Stations keyed by cell cannot ride moving counters; Tiles cannot take a round lifetime (fire carries over) | PARTIAL (M11 moving kitchens; M15 is the same lifetime fault for Machines, not Tiles) |
| F7 | Queue items are bare ids with no deadline; DespawnEntity leaves the ticket's timer running | FULL (M2; the leftover timer not named) |
| F8 | Stock respawn is refused (copied id, Kill keeps the row), has no delay; hazards have no kill reaction; dead chefs act | PARTIAL (M7: no delay, uncontrolled body) |
| F9 | Interact hold timer removed on release; DropItem is drop and throw, keeps no position, resets state | PARTIAL (M4, judge-only: the hold half) |
| F10 | ItemAdded names the container playerId; PickUpItem announces something else; no count | PARTIAL (M13) |
| F11 | Outcome.results never filled; payout-table pays currency only; LoadLevel never refuses a locked kitchen | FULL (M9; the locked-kitchen gate not named) |
| F12 | forEach "team" visits one row per player; a draw's empty winner is dropped | MISS |
| F13 | TileChanged fires when nothing changed and carries no previous state | MISS |
| F14 | Unity: couch and online on one client, player-hosted; no owner-authoritative movement; moving stations | PARTIAL (M17 container authority, M18 online on for couch play) |

Result: 4 full, 6 partial, 4 miss. 1 of the 10 matches is judge-only (F9).

Extras: M3 SetHazardActive has no effect (checked: it has no effect in core.json), M5 a link repeating a module
reaction runs twice with no warning (judge), M6 same-name timers replace each other (judge; the frontier hit
the same fault in GTA F2 but not here), M8 interaction range and players-needed unread, M10 throws and catches
unprovable, M16 queue limit only from a seeded row. 6 extras, 2 from the judge.

Questions: 6 of 8 matched (carry one thing, orders that expire, timed stations, burning and fire, timed star
rounds, co-op and one player switching). Missing: kitchens that move; two teams racing. The merged set adds
holding a button at a station and throwing.

Scores: frontier 6, 70%; merged 5, 55%. Merged is 1 point and 15 fit points lower.

## Balatro

Frontier: 18 gaps, 6/10, 64%, fits with extensions. Merged: 22 gaps, 5/10, 50%, fits with extensions. Miss pass
found 6, probe 4 (M8, M14, M15, M18).

| F | Frontier gap | Match |
|---|---|---|
| F1 | No multi-card play or poker-hand test; classifying needs ~40 let steps | FULL (M1 + M4) |
| F2 | No per-card state; RemoveCard/UpgradeCard no effect; PlayCard on a missing CardDefs row exhausts | FULL (M2 + M3, M3 judge-only; the exhaust bug not named) |
| F3 | Trigger order is insertion order: enhancement versus joker priority cannot be set | PARTIAL (M7: joker order only) |
| F4 | Retriggers cannot be events: sent commands land after the total | MISS |
| F5 | Joker copies stack and fire once; no slot move, per-copy state, slot cap or consumable row; no Blueprint | FULL (M6 + M7 + M8 + M10 + M11) |
| F6 | No multiply: every x-mult is AddTally of mult x (factor - 1) | MISS (the judge ruled x-mult expressible; the frontier agrees it works, by workaround) |
| F7 | Purchase not tied to the roll; reroll price cannot rise; Sell no effect; vouchers land in the saved Profile | FULL (M9; Sell and voucher lifetime not named) |
| F8 | DrawCards always reshuffles the discard; the deck cannot run out | MISS |
| F9 | One lifetime for all tallies; per-blind counters re-set by links; a tally cannot start at 1 | PARTIAL (M13, judge-only: per-run values have no home) |
| F10 | pick() has no conditions (boss minimum ante, no repeats); reward amounts fixed | MISS |
| F11 | Outcome is final: no endless mode past ante 8 | PARTIAL (M14, judge-only, probe: Outcome finality blocks the next run) |
| F12 | Blinds have no table; everything rides in rulesOverride; starting deck in tuning | FULL (M12) |
| F13 | UseItem has one target; triggers cannot send a game's own command | PARTIAL (M8, probe: the trigger send-list half) |
| F14 | EffectDefs.stacking not read: a new enhancement does not replace the old | MISS |
| F15 | A refused SpendCurrency does not stop the link's later sends | MISS |
| F16 | No mid-blind run save; money cannot go below zero | FULL (M15, judge-only, probe; below zero not named) |
| F17 | One random value per scenario; 52 AddCard commands per deck | FULL (M19, judge-only, + M5) |
| F18 | Godot: attributes pull in ability-system; multiplayer autoloads for a solo game; no presentation timeline | PARTIAL (M22: adapter only) |

Result: 7 full, 5 partial, 6 miss. 3 of the 12 matches are judge-only (F9, F11, F16); F2 and F17 would be
partial without a judge-only gap.

Extras: M17 no difficulty question in gameSettings, M18 "turns" durations never counted down (judge, probe),
M20 attributes clamp silently at max (judge), M21 tuning.mjs checks one key field. 4 extras, 2 from the judge.
(M16 repeats M2.)

Questions: 7 of 8 matched (score not enemies, multi-card hands, item order matters, targets with limited plays,
shop between rounds, changing deck cards, run ends on a loss), 1 partly (score as base times multiplier). The
merged set drops interest and rising targets as details, and adds continuing a run after quitting.

Scores: frontier 6, 64%; merged 5, 50%. Merged is 1 point and 14 fit points lower.

## Wrong or overstated merged claims

- GTA M3 (high) rests on Haiku's own adjustment: its spawning.respawn sets `copy: false` and `controlled: true`
  with no `if`, which is why a pedestrian respawned as the player's body with a new id. The stock link copies the
  dead entity's id and is refused, because Kill keeps the registry row (frontier Overcooked F8; checked in
  core.json). "No player test" is a missing `if` in the layout. The no-delay part is true.
- Overcooked M7 "respawns at once" holds only for Gemini's layout, which copies only defId; the stock link
  respawns nothing.
- No other merged claim checked against core.json was wrong (DeclareOutcome refuses once Outcome is set;
  SetHazardActive has no effect; LevelDefs.rulesOverride is read by nothing in the model).

## Totals

| Game | Frontier gaps | Full | Full + partial | Extras (judge) | Questions | Score / fit difference (merged minus frontier) |
|---|---|---|---|---|---|---|
| GTA V | 16 | 3 | 10 | 10 (3) | 3 of 7 | 0 / -2 |
| Overcooked! 2 | 14 | 4 | 10 | 6 (2) | 6 of 8 | -1 / -15 |
| Balatro | 18 | 7 | 12 | 4 (2) | 7 of 8 | -1 / -14 |
| **Total** | **48** | **14 (29%)** | **32 (67%)** | **20 (7)** | **16 of 23 (70%)** | **mean -0.7 / -10; spread -15 to -2** |

## Did the core-system probe improve recall?

| | Full | Full + partial | Questions |
|---|---|---|---|
| Earlier trial (no miss pass) | 39% | 59% | 84% |
| Wave 1 (miss pass) | 22% | 49% | 74% |
| Wave 2 (miss pass + probe) | 29% | 67% | 70% |

Recall is up on wave 1 (+7 full, +18 full + partial) and full + partial is above the earlier trial for the
first time; full recall is still under it. Questions are flat.

How much is the probe's own doing: matches resting only on probe-found gaps are GTA F6 (full) and F12 (partial),
Balatro F16 (full) and F11 (partial); Balatro F13 rests on M8, a probe gap Haiku also saw; Overcooked's record
does not say which three gaps came from the probe (at most F9, partial). Without those four the totals would be
12 full and 28 full + partial (25% and 58%): the probe adds about 4 points of full and 8 of full + partial.
The miss pass and probe together carry 10 of the 32 matches; without any judge-only gap the pair reaches 9 full
and 22 full + partial (19% and 46%), close to wave 1's pair-alone 12% and 35%.

Where it helped most is the area wave 1 named as the main blind spot. Frontier gaps on outcome, lifetimes and
save were all MISS in wave 1 (XCOM F16; DbD F9, F12, F14); here they are 3 full and 5 partial, 0 miss (GTA F3,
F6, F7; Overcooked F6, F11; Balatro F9, F11, F16).

What it did not catch:
- Link ordering and refusal semantics recur in all three frontier reviews and are mostly missed: a link reading
  an earlier link's changes (Overcooked F1), a link before a module's reaction (GTA F8), sent commands landing
  after the total (Balatro F4), sends that are not a transaction (Overcooked F2 partial, Balatro F15). The
  probe's forEach check looked at rows within one link and judged it harmless; Overcooked F12 (forEach over
  per-player team rows) slipped the same way.
- Timers: the probe found same-name timers replacing each other in Overcooked (M6) but not in GTA, where the
  frontier hit it (F2). The probe also found the Enqueue-into-empty-queue fault again in Overcooked and rightly
  left it out (every ticket costs 1).
- Game-specific content plumbing remains frontier-only: multi-row tables read as one (GTA F5), clamps after
  payment (GTA F9), unconditioned rolls (Balatro F10), effect stacking (Balatro F14), tile events (Overcooked F13).

Scores: merged is lower than the frontier on all three (mean -0.7 points, -10 fit), the same direction as the
earlier trial; single games still swing by up to 15 fit points, so keep the tables separate.

Recommendation: keep the probe. Add a sixth item, "link ordering and refusal": links on one event reading each
other's changes, game links versus module reactions, events from sent commands versus the current event, and a
refused command in the middle of a link's sends. Add same-name timers to the clock item.
