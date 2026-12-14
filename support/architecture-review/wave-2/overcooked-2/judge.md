# Overcooked! 2: judge's review (wave 2)

**Better layout: Haiku, narrowly (25 vs 24 of 35).** Both are clean: 0 errors, all scenarios pass, all tables tuned, 0 extensions.

**Gemini** covers more of the game: levels, chopping, cooking, burning, fire, serving any ticket, plates, throwing, respawn and stars. But several passing scenarios prove less than they claim:
- The "burnt dish" is the raw onions.
- The fire is a `SetHazardActive` that does nothing.
- Two serves return only one plate.
- The respawned chef is not the player's.

Both `start-burn-timer` links run. The repeat is harmless, but only the second copy stops endless cooking. Its 7/10 "fits" is too high.

**Haiku** covers less: no burning, plates, throwing, levels or solo. Its own `RunMachines` link repeats the production tick, so the "7 s" pot cooks in 3.5 s and makes two soups from two tomatoes. Its `RecordBest` always records 0. But its gap list is deeper and mostly right, and its 6/10 "strains" is close.

## Top disagreements
- **Dish value:** Haiku says it has no field. False: `ItemDefs.sellPrice` holds it.
- **Levels:** Haiku says they don't fit a scores-only save. False: Gemini uses them.
- **Payout thresholds:** Gemini says they can only read global tuning. False: any expression works.
- **Serving:** Haiku serves only the head ticket. Gemini serves any ticket, which is right.

## What both missed
- Releasing a hold loses chop progress.
- A link that repeats a module reaction runs twice, with no checker warning.
- Same-name timers silently replace each other.
- `spawning.respawn` ignores its delay and never hands over the new body.
- `payout-table` never records the grade and pays stars on every replay.
- Recipes ignore raw or chopped state.
- A pot is announced as `playerId`.
- `Machines` outlive `Inventories` across levels.
- A zero-star level counts as a win in both layouts.

## Merged verdict: 5/10, 55%, strains
The loop needs no extensions, only workarounds in the game file:
- Production neither takes inputs nor places outputs, and never stops.
- Fires cannot be recorded.
- Orders never expire.
- Throws and moving kitchens are engine physics the dry run cannot prove.

18 verified gaps: 9 with the judge (6 from the miss pass, 3 from the core-system probe). 4 false claims caught (3 Haiku, 1 Gemini), plus 4 Gemini scenarios that pass without their key command taking effect.
