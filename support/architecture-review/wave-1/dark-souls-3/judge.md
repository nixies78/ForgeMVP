# Dark Souls III: wave 1 judgement

**Better layout: Haiku, narrowly (27/35 against Gemini's 26/35).** Both pass the checker cleanly: 0 errors, every scenario passes (Haiku 7/7, Gemini 6/6), every table tuned, no extensions.

Gemini covered more of the game: bloodstain drop and recovery, a fog-gate boss, a phantom summon, dialogue flags, a shop and the final win. But several of its headline proofs do not hold:
- The bonfire "reset" despawns enemies and nothing respawns them. Its own scenario expects the hollow to be gone.
- Its Embered "max-HP buff" only adds a tag.
- It says autosave is a missing setting, but `save: anytime` already covers it.
- Its 7/10 (72%) is too high.

Haiku found the faults in the combat core that hold up when checked: nothing turns a Hit into damage, `ActivateAbility` ignores `AbilityDefs.effects`, `TagDefs.blocks` is read by nothing, the bounty and clear-level links ship without maps, and stamina is kept in two places. Its weaknesses:
- Its parry scenario proves nothing. The overhead has no damage effect, so the player takes no damage with or without the parry.
- It listed dialogue, merchants and fog gates as unmodelled. They exist; it just didn't switch them on.

## Top disagreements
- **Invulnerability.** Haiku says it can't be expressed; Gemini says tags handle it. Both are partly right. A game link can check the tag, but the shipped frames hit and every other effect ignore it.
- **Bloodstain and reset.** The souls can be dropped and recovered through a saved tally. A bloodstain *entity* can't be: see below.
- **Score.** Haiku gave 4 (40%), Gemini 7 (72%).

## What both missed (shown in scratch replays)
- **Maximums are fixed at spawn.** No effect can raise max health, so Vigor levels, Embered and flask upgrades can't be built.
- **A bloodstain spawned on death is wiped by the round reset that the same death triggers.** It is also not saved across a quit.
- **A cleared boss comes back.** `StartEncounter` never refuses, so walking through the fog gate again spawns the boss again.
- **Link sends are not atomic.** A level-up link still grants the stat after its soul payment is refused.
- **The ability cost check is too strict.** It refuses an attack below the full stamina cost, while Dark Souls allows one at any positive stamina.
- **The bounty pays the wrong player.** It fires on the player's own death and pays 0 souls to an empty player id. `owner` names an encounter or the host rather than the killer's player.
- **Frames charges the wrong stat.** A move's cost is hard-wired to an attribute called `meter`, so it can't spend stamina.

## Merged verdict
**5/10, 50% fit: strains.** v1.2 holds the skeleton without extensions. But nearly every soulslike rule needs a hand-written link, and the bonfire respawn, a lasting bloodstain, levelling and once-only bosses fail when replayed.

22 verified gaps: 10 involve the judge (8 from the miss pass), and 6 false claims were caught.
