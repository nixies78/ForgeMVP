# Super Mario Odyssey: judge's note (wave 2)

**Better layout: Gemini, narrowly (25 to 24 out of 35).**

Both check clean: 0 errors, 6/6 scenarios pass, all tables tuned, no extensions.

**Gemini** covers much more of the game. Its scenarios cover capture and uncapture, single and multi-moons, gold and regional coins, Crazy Cap shops, the coin penalty and revive on death, checkpoints, hint NPCs, kingdom travel, the Bowser fight, cooldowns and move resources, and they assert refusals and end state. But it rates v1.2 at 8/10 "fits", and that is too high. Two of its scenarios work only because their starting state contains things the model never produces: HazardTriggered is injected, and LevelState.offered is written by hand. Its overheal gap is false, because EffectDefs.absorbedBy already does the Life-Up Heart. And it sets health max to 6, so Mario revives with 6 hearts instead of 3.

**Haiku** is smaller and more honest: 6/10, "strains". Two of its passes are hollow: the lava scenario has no effect table and never announces its hazard, and the respawn scenario's Revive changes nothing. Its claim that per-body moves are missing is false: EntityDefs.movementProfile does it.

## Top disagreements
- **Fit:** 6/60 vs 8/82. Haiku is closer.
- **Release:** Haiku releases on the host's death; Gemini has a voluntary uncapture. The game needs both, and the model gives neither.
- **Lifetimes:** Gemini calls per-holder lifetimes a strength for kingdom travel. They are not (see below).

## What both missed
- **Capturing breaks lifetimes (high).** "Player" lifetimes follow Players.entityId. If Mario leaves a kingdom while capturing, his rows are deleted and the Goomba comes with him (probe T1).
- **Possession is only a pointer.** The AI keeps chasing after capture (T6), control stays on a dead host (T2), and links that find "the player's character" hit the enemy.
- **Kingdom travel can't be driven (high).** Nothing writes LevelState.offered, so ChooseNext refuses every kingdom (T7).
- **Hazards and damage over time:** hazards never fire on entry (T4), and a timed burn hits once (H1).
- **Moons and saving:** the same moon counts twice (T5). `world: save` saves nothing extra, so kingdom progress and the win are lost on quit.

## Merged verdict
**6/10, 62% fit, strains.** The collecting and coin loop fits. Possession, the game's signature, and kingdom travel do not. 12 verified gaps (3 high); one extension really needed: a borrowed-body relation that lifetimes respect.
