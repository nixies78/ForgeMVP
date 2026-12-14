# Cities: Skylines: wave-1 judgement

**Better layout: Haiku (28/35) over Gemini (22/35).** Both pass the checker with 0 errors (Haiku 7/7 scenarios, Gemini 5/5) and tune every table.

**Haiku** used no extensions, scored the model honestly (5/10, 40%), and tested `ConnectNetwork` itself. That found the deepest fault: a power plant joins whichever network is listed first, even a water one. But three of its proofs are hollow:
- Scenario 2's plant joins an untyped `net#1`, not a power network.
- In scenario 6 the link silently copies `for: 'game'`, so the unlock goes to the world, not the mayor.
- Its coverage link points at a map that does not exist, and no scenario places a station.

**Gemini** runs a wider loop (sim and budget ticks, tax, debt, milestones, districts). But:
- Its "demand-driven" growth is fake: demand is a constant 50, and any power member anywhere counts as served (a tile at 90,90 still develops).
- Four of its five extensions could be links plus tallies or flags.
- Nothing drives its traffic modules.
- Megalopolis ends an open sandbox.
- 7/10 and 72% is too high.

## Main disagreements
- **Growth without extensions?** Mostly yes, as Haiku shows. Only the tax-rate refusal needs a command.
- **Utilities:** Haiku is right that `ConnectNetwork` ignores network kind. Gemini avoided it by naming the network.
- **Milestones:** Gemini is right that one `forEach` link covers every threshold.

## What both missed (shown with throwaway replays)
- **`ApplyArea` has no layer.** Coverage wiped the zone on a cell, and zoning overwrote the ground tile.
- **Upgrades keep the old footprint and body.**
- **`PlaceStructure` ignores terrain.** A road on water is accepted.
- **Demolition cannot undo coverage.** The sold event carries only the id, after the row is gone.
- **Saves lose the simulation and milestones.** Timers and `WorldUnlocks` are not saved. After a reload Gemini pays the 20,000 grant again, and its setup link resets population to 0.
- **Not provable in a dry run:** waiting never rolls a calendar day, and nothing computes network supply against load.

## Merged verdict
**4/10, fit 40%, "strains".** v1.2 holds the bookkeeping, not the simulation: demand, utility reach, traffic, per-cell land value.

18 verified gaps:
- 9 found by the judge: 8 from the miss pass and 1 while checking claims.
- 6 false claims caught: 4 from Haiku, 2 from Gemini.
