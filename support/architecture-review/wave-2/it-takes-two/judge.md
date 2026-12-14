# It Takes Two: judge's review (wave 2)

**Better layout: Gemini (27/35) over Haiku (25/35).** Both have 0 errors, all scenarios passing (6 and 5), every table tuned and 0 extensions.

**Why Gemini wins.** It drives the signature mechanics, and the key commands really take effect:
- Nail-and-hammer and sap-and-match combos, through tags and content triggers.
- A held co-op lever.
- A partner revive timer and a wipe when both die.
- A two-phase boss as encounter groups.
- A minigame and saved story flags.

Its faults: 7/10 and "fits" is too high, its "partner-anchored" respawn is only a revive in place, and it never models checkpoints.

**Haiku's strengths and faults.** Haiku is thin but honest (5/10), and it found the sharpest faults:
- Interaction ignores how many players are needed.
- Objectives never complete on their own.
- The stock respawn does not respawn.
- Checkpoints exist only in racing.

But two of its scenarios prove less than their names say: the respawn is refused, and the plate opens on one press. It skips combos, vehicles, minigames and dialogue. One claim is false: that the co-op win needs a "pair" team.

## Top disagreements
- **Fit:** Haiku says 5/10, Gemini says 7/10. I settle on 5/10 and 55%.
- **Checkpoints:** Haiku is right that there is no level checkpoint. Gemini's revive built from links is the better workaround.
- **Two-player lever:** Gemini's lever still opens with the presses two minutes apart (replayed).

## What both missed (replayed or read in core.json)
- **A reload loses its encounter:** the stock `levels.start-encounter` runs before the old round is cleared, so the encounter state is wiped (high).
- **`RevokeAbility` does nothing,** so chapter tools cannot be taken away.
- **Interactions cannot be limited to Cody or May,** and `Interact` is never refused.
- **Two deaths in one frame wipe twice.**
- **A boss always restarts at phase 1.**
- **`SaveWorld` and `LoadWorld` have no effect.**
- **The respawn link is refused,** and racing checkpoints silently ignore out-of-order passes.

**Claims:** 1 false, 6 partly true.

## Merged verdict
**5/10, 55% fit, strains.** The chapter frame, combos, death and wipe, and boss phases fit with no extensions.

It strains on:
- **The co-op core:** interactions, checkpoint respawn, hits from abilities, tool swaps.
- **Opaque systems:** vehicles and save have no effects.
- **No data at all:** launches, grapple swings, size changes, set pieces.

All 16 gaps: `judged.json`.
