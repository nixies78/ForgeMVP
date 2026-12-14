# XCOM 2: judge's verdict (wave 1)

**Better layout: Gemini (28/35) over Haiku (25/35).** Merged score **5/10, fit 60%, strains.**

Both are valid (0 errors, all scenarios pass, all tables tuned, 0 extensions).

## Why Gemini wins
Gemini uses more of what the model already has:
- overwatch as an effect trigger on EntityMoved, and an AbilityDefs trigger for the stance
- an AP refill on TurnStarted
- evac, squad wipe and the Avatar doom clock through win-conditions

It also found the two deepest command bugs: Revive never sends Revived for a knocked unit, and Enqueue loses its cost.

Its weak points:
- Scenario 3 starts a knocked soldier at 1 health, which hides the at-zero fault.
- Armour drains away (absorbedBy).
- There is no Geoscape map.
- It scores 7/75 with the verdict "fits with extensions" but uses none.

Haiku is more honest, and it alone found the at-zero clamp, runmap and SetWorldFlag gaps. But two of its claims are false: that effect triggers can't see another unit's move, and that time can't list two models. Its save ("checkpoint") and session ("run") settings are also wrong.

## Top disagreements
- **Second hit on a knocked soldier:** Haiku is right. At 0 health the hit is clamped or refused.
- **Overwatch without a link:** Gemini is right.
- **Aliens killed at zero:** partly a gap; a Knocked→Kill link works around it.

## What both missed (scratch replays)
- **A heal kills a knocked soldier.** zero-health's downed clause fires on any change.
- **The squad roster is wiped after each mission.** Only the soldier named in Players keeps run data, and EntityDefs.dataLifetime is ignored.
- **Later queue items take the wrong cost.** PopQueue never resets it, so the next item inherits the previous one's.
- **Overwatch fires after a move ends**, not during it. The first TurnStarted fires before the pod spawns.
- **XP goes to the player**, not the soldier.
- **No Ironman save rule**, and SaveWorld has no effect, so the checker can't show what a save keeps.
- **One random value per scenario** drives every roll.

## Merged
21 verified gaps; 9 involve the judge, 7 of them from the miss pass. 3 false claims. Real extensions needed: an aim-vs-cover hit roll, an overwatch that interrupts a move, and a persistent roster of non-player soldiers. Most other high faults are core command bugs v1.3 can fix.
