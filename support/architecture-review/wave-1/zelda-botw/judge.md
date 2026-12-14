# Zelda: Breath of the Wild, wave 1 judgement

**Better layout: Gemini, narrowly (26/35 vs Haiku 25/35).** Both are valid and fully tuned.

**Gemini** drives more of the game: stamina exhaustion, breaking weapons, fairy revive, runes, shrines, tower, Blood Moon, shop and the Ganon win. Its settings are right. Against it: 7 extensions for chemistry that tags and effects mostly cover, a "heart container" that is only a 4 HP heal, and a 7/72 score that is too high.

**Haiku** handles elements the model's way (wet as an effect with a tag) and finds deeper limits: links cannot emit events, the effect radius cannot be replayed, and there is no per-object time. Against it:
- It wrongly says durability and Magnesis cannot be expressed.
- Its bounty pays nobody, and its thunder kill is credited to the string `event.weaponId`.
- Its settings are off (PC, checkpoint saves).

## Top disagreements
- **Durability:** Haiku says it is impossible; Gemini shows Hit links do it. Gemini is right, but a weapon picked up with AddItem has no state and breaks on its first hit (judge replay).
- **Chemistry:** Haiku uses no extensions, Gemini uses 7. The real gap is narrower: an element cannot be refused (igniting something wet) and cannot spread.

## What both missed (judge, 9 gaps)
- **Maximums are set only at spawn,** so Heart Containers and Stamina Vessels cannot exist.
- **Stamina never refills,** and pressing an action spends a whole point.
- **Dialogue trades are not checked.** ChooseLine ignores `choices[].if`, and a refused cost does not stop the reward: with 3 orbs the heart is still given.
- **Death cannot be stopped.** Died is sent before a fairy revive can run.
- **Progress is lost on quit.** With world "save", the map reveal, tower unlocks and finished shrines still reset, with no warning and no "death reloads the autosave" rule.
- **The bounty pays nobody.** Died.by names an entity while wallets are kept per player, and an empty GrantCurrency is not refused.
- **The checker accepts an expression in `set`.**
- **The dry run cannot test** radius, updraft range or crits.

## Merged verdict
**Score 5/10, fit 52%: strains.** The generic action-RPG layer fits. It strains on:
- upgrades of maximums
- stamina recovery
- durability start values
- elements that can be refused or spread
- cooking
- Stasis
- regional weather

In total there are 18 verified gaps.
