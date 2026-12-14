# Counter-Strike 2: judge's review (wave 2)

**Better layout: Gemini (26/35) over Haiku (24/35).** Both have 0 errors, all 6 scenarios passing, every table tuned and 0 extensions.

**Why Gemini wins.** It models rounds the way v1.2 intends: round wins go in a tally, each round ends with `EndScope round`, and the outcome is declared only when the score reaches 13. It drives damage with armour, held plants, cancelled defuses, and dropping and picking up items, and its settings are right. Its faults: there is no team check on the defuse (a T can defuse his own bomb), dead players keep their guns, and the loss bonus is flat.

**Haiku's strengths and faults.** Haiku has the only loss-streak economy and alone caught the half-time side swap. But it declares the outcome every round, and the outcome can only be set once, so round two is never decided (shown by replay). Its scenarios also skip the real mechanics: they send kills without damage and complete interactions without a hold.

## Top disagreements
- **How rounds end:** Haiku declares an outcome per round; Gemini uses scope plus tally. Gemini is right.
- **Fit:** Haiku says 5/10 and 45%; Gemini says 7/10 and 75%. I settle on 6/10 and 60%.
- **Loss bonus:** Gemini says the model cannot do it. That is false: Haiku built it.

## What both missed (checked by replay)
- **A dead defuser still defuses.** Death does not cancel the hold (high).
- **No command emits RoundStarted,** so the next round's timers and respawns never run.
- **Survivors lose bought armour at round end.**
- **The $16000 money cap is ignored** when money is granted.
- **Team and side are one field,** so a side swap moves the score with the side, not the team.
- **The last-team-standing rule cannot wait** while the bomb is planted.
- **Timers ending at the same moment fire in creation order,** so that decides whether the bomb or the defuse wins.

**Claims:** 3 were false and 8 partly true. Both missed `resistedBy` when they called armour impossible.

## Merged verdict
**6/10, 60% fit, strains.** The round frame fits with no extensions. It strains on two fronts:
- **Round-to-round state:** restarting the round, armour, the money cap and the side swap.
- **Gunplay:** no hit location, no armour penetration, no weapon on the kill event, and no lag compensation.

All 15 gaps: `judged.json`.
