# Baldur's Gate 3: wave 1 judgement

**Better layout: Haiku (27/35 against Gemini's 23/35).** Both have 0 errors, all scenarios pass (7/7 and 6/6), all tables tuned, no extensions. In both, every key command took effect.

Gemini covered more of the game, but its proofs overclaim:
- A failed persuasion still reaches the "pass" node and pays approval.
- Its TPK scenario kills Tav before reviving him.
- Its lifetimes delete Tav at an encounter's end once control moves to Karlach.
- It scored 7/10 and "fits with extensions" with none.

Haiku found the deeper faults: turn-length effects never end, dialogue can't branch on a check, enemy turns never end, and Revive misses knocked bodies. Its weak spots:
- It used a game link where ability triggers already apply effects.
- Its party-wipe rule fires whenever `LifeState` has no row.
- It made three false claims, about damage types, long rests and a downed-party loss.

## Top disagreements
- **Dialogue branching:** Haiku is right. `next` is fixed before the roll, and `conditions`, `priority` and choice `if` are read by nothing.
- **Rests and damage types:** Gemini is right.
- **Score:** Haiku 6 (55%), Gemini 7 (75%).

## What both missed (scratch replays)
- **Healing a downed body kills it,** and the kill is credited to the healer. Haiku passes only because game links run before reactions.
- **Turns don't limit actions:** an enemy can use an ability on the player's turn.
- **Maximums are fixed at spawn,** so level-ups can't raise them.
- **Only the controlled body counts as the player's for lifetimes,** so a party member who isn't being controlled is not kept.
- **Starting turns on `EncounterStarted` runs before the enemies spawn;** only a settle link works.
- **Spawned entities get no `LifeState` row.**
- **Loadouts and checks are kept per player, not per character.**
- **No Honour Mode save rule.**
- **One random value drives every roll in a scenario.**

## Merged verdict
**5/10, 50% fit: strains.** The skeleton fits. The D&D core needs hand-made links or fails, and some rules have no place in the model at all: rolls against armour class, saving throws, advantage, initiative, concentration and death saves.

27 verified gaps: 11 involve the judge (9 from the miss pass). 4 false claims caught.
