# League of Legends: wave 1 judgement

**Result: a tie, 24/35 each, for opposite reasons. Merged verdict: 5/10, 55% fit, strains.**

Both files run clean through the checker: 0 errors, every scenario passes and every content table is tuned (Haiku 11 scenarios and 14 tables, Gemini 6 and 19). Neither uses an extension.

**Haiku** lays out the timed loop best: the 65-second first wave, 30-second repeats, passive gold, and Dragon, Baron and camp timers. It also found the most important faults in the model: abilities do not apply their effects, and resistance is a straight percentage cut. But two of its passing scenarios prove nothing. The respawn `SpawnEntity` is refused and the scenario passes anyway. The boots' "move speed" uses `EffectDefs.modifiers`, which nothing in the model reads. Its minions also walk a path that does not exist (`wave#lane-minions`).

**Gemini** uses the model better: `Revive` on a timer for respawn (this works), squads for jungle camps, zones with tags for brush, voting for surrender, and a Dragon buff for the whole team. Its gap list is mostly accurate. But it calls the armour formula "clean", sends every minion down mid lane, gives both teams one fountain, and scores itself 7/10 with the verdict "fits with extensions" while using no extensions.

## Top disagreements
- **Armour and magic resist:** Haiku is right. The model takes a straight percentage off, so 100 armour means a tower takes no damage at all.
- **Respawn:** Gemini's timer plus `Revive` works. Haiku's timer plus `SpawnEntity` is refused, because a dead champion stays in the entity registry.
- **Team buffs:** Gemini is right. `Died.by` plus a loop over `Teams` does it, so Haiku's "cannot" is false.
- **Ability scaling:** both said it cannot be done. It can, with a link that works out the magnitude from attack damage and ability rank. What is missing is a content field for ratios and a cost that changes with rank.

## What both missed (second pass)
- Attribute maximums are set once at spawn and nothing raises them, so +health items and level-ups cannot grow a champion.
- `EffectDefs.modifiers` does nothing.
- Waves drop their lane and their side. `WaveState` holds one wave, so two teams' overlapping waves cannot be tracked.
- `RankUpAbility` has no cap, and inventories have no six-slot limit.
- Kill credit is the damage effect's `source` string, so damage from an item, ability or zone loses the killer.
- Recall cannot be an interaction, because interactions are looked up by the target's own type.
- The surrender vote defaults to both teams voting, allows one vote at a time and goes by simple majority.
- In the checker, an `expect` that does not mention `refused` also matches a refused command. That is how Haiku's respawn scenario "passes".

## Merged
There are 21 verified gaps. The judge found 7 that neither layout found, and the second pass turned up 7. Six claims were false. The high-severity gaps are: ability effects, the resist formula, fixed maximums, inert modifiers, no stat growth, respawn, lanes and sides on waves, and the checker passing refused commands. Ratios, attack speed, team buffs and cancelling a recall can already be done with game links.
