# Genshin Impact: judge's review (wave 2)

Judge: Claude. Both layouts have 0 checker errors, pass all 6 scenarios and tune every table.

## Which layout was better
**Haiku, narrowly (28 against 26 out of 35).** Gemini covers more of the game: offline resin, the daily reset, stamina, auto-switch on death, the full domain lifecycle, cooking and dialogue. It also saves the right data and found the deepest single fault. But it scores the model 8/10 and 82%, which the evidence does not support. Its gacha extension was not needed for hard pity and ignores its own `count`. Its reactions are proved with hand-applied auras and an injected Hit. Its win rules let the first domain clear decide the whole game. Haiku is smaller but honest (6/10, 55%). It uses no extensions and drives reactions from real ability casts. It misses offline resin and saves only Tallies.

## Top disagreements
- **Gacha:** Haiku built hard pity from offers, a tally and a pool switch, so no extension is needed. Soft pity, auto-grant and the 50/50 are real gaps.
- **Score:** 6/55 against 8/82. Merged: **5/10, 55%, strains**.
- **Win and lose:** `Outcome` is one per match, so Gemini's design locks after the first domain.

## What both missed (shown with throwaway probes)
- **Saved characters reset on respawn.** SpawnEntity overwrites saved stats with start values (15000 max HP became 10000).
- **Maximums are fixed at spawn.** No command changes `AttributeState.max`, so levels and ascension cannot raise HP.
- **Real time breaks on restart.** `realNow` restarts each match but `lastSeen` is saved. Offline time came out as -49880 seconds.
- **ObjectiveState has one lifetime.** Daily commissions and saved story quests cannot share it.
- **Domains report once.** A second clear gives no LevelCompleted and no outcome.
- **SwitchControl accepts an enemy,** a dead teammate, or another player's character.
- **Smaller faults:** resets cannot be pinned to 04:00. Ability cost check and payment are separate steps. The replay never produces Hit.

Gemini's instance fault is worse than it said. A second copy of the same domain never clears, so that player gets no lockout and no reward.

## Merged result
20 verified gaps, 8 of them found only by the judge. Real extensions needed: a reaction table, a soft-pity draw and artifact stat rolls. The rest are fixes to v1.2.
