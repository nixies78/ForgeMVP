# Candy Crush Saga: wave 1 judgement

**Better layout: Gemini, by a narrow margin (26/35 against Haiku's 25/35).** Both pass the checker with 0 errors and every content table tuned.

**Gemini** covers far more of the game, and every part of it starts from a real `LoadLevel`:
- moves per level and star thresholds from `LevelDefs.rulesOverride`
- colour objectives, the win, the next-level unlock and the best score
- five lives with a 30-minute real-clock regen timer and offline catch-up
- boosters and a Gold Bar shop

Its settings are right (real-world time, server save). It has three bugs that its scenarios don't catch:
- `SwapCandies` changes nothing on the board.
- The cascade multiplier is never raised.
- The colour is put in `CellsCleared.by`, so its jelly objectives can never count.

It also turned on the grid module, which brings only Tetris links, and added a `BoardCells` extension where tilemap would have done.

**Haiku** is tidier (it uses tilemap `Tiles`, with no data extension) and found the real `win-lives-out` pool fault. But every scenario starts from a hand-made state. In the real flow, `LevelLoaded` assigns objectives to p1 while clears advance a separate `''` row, so a level can never be won. Three of its "cannot" claims are false: colour objectives, per-level moves and reading the board for the swap.

## Top disagreements
- **Board data:** Haiku is right that `Tiles` already holds a colour per cell.
- **Moves limit:** Gemini's tally is better than Haiku's Lives pool. `win-lives-out` ends the level when any pool runs out.
- **Per-level moves, colour objectives, lives regen:** Haiku says these can't be done. Gemini shows they can.

## What both missed (second pass)
- **Ordering (high):** the move is spent and the loss is decided on the swap, before the engine sends the clear. A last move that completes the objectives loses. Shown in both layouts (scenarios H2, G1).
- **No game refusals on core commands:** you can start a level with 0 lives, a hammer on an empty cell is used up, and a life refill bought at full lives still costs gold (G6).
- **Stars paid again on every replay:** payout-table adds currency each time (G5b).
- **Stray objective rows:** `AdvanceObjective` creates a new row for an unassigned holder, which silently blocks `win-objectives` (H1).
- **`CellsCleared` has no "what was cleared" field.**
- **Dry-run limit:** win rules decide once per scenario, so a replay can't be proved.

A local "does this swap make a three" refusal *is* writable with `shift()`. Judge scenario H4 shows it. Full board scans, refill, cascades and special candies are not.

## Merged verdict
**Score 6/10, fit 60%: fits the meta loop, strains on the board.**
- **Gaps:** 15 verified. 6 were found by the judge, 5 of them in the second pass.
- **False claims caught:** 6, three from each layout.

The throwaway scenarios are in the judge's scratch folder, outside the repo.
