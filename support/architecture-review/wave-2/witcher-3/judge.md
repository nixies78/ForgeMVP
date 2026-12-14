# The Witcher 3: judge's report (wave 2)

**Better layout: Haiku, 26/35 to Gemini's 24/35.** Both check clean on v1.2: 0 errors, 6/6 scenarios pass, all tables tuned, no extensions.

**Gemini** has wider, stricter scenarios: the contract loop with real loot, Quen and armour, oils, Axii as a red check, a shop, meditation, weather. But it made Geralt's death lose the campaign, where the game reloads a save. Its gaps: 2 true, 4 partly true, 1 false. "Fits" at 75% is too high.

**Haiku** finds the deeper, truer faults: Craft ignores a recipe's formula, weapons and open contracts cannot be saved, there is no death-reload rule, and ability effects are never applied. One gap is false: a silver weakness is a negative resistance, which already works. Three scenario titles overclaim:
- "Drops loot": no loot table, so nothing spawns.
- "Burn over seconds": Igni's burn lands once.
- "Takes thirty minutes": it takes sixty, because a link repeats a core reaction.

## Top disagreements
- **Fit:** 6/10 (Haiku) against 7/10 (Gemini). Resolved as "strains".
- **Death:** a reload link against losing the campaign. Haiku is right that the model lacks a reload rule.
- **Contracts:** hidden answer (Haiku) against objectives and encounters (Gemini). Gemini is closer to the game. The hidden-answer module holds one secret per game, so it cannot carry several contracts.

## What both missed (shown in throwaway scenarios)
- **Maximums are fixed at spawn.** A vitality buff at full health is clamped to nothing.
- **No damage over time.** Burning, bleeding and poison hit once.
- **Save breaks timed state.** Timed effects and cooldowns are saved, but their timers and clock are not, so Quen never ends after a scope reset and a cooldown is wrongly refused after a reload.
- **Winning ends contracts.** After the ending, every contract guess is refused.
- **Bomb kills credit the bomb**, not Geralt.
- **Two rolls per hit.** The shield soak and the damage roll separately. The dry run cannot show this.
- **Smaller:** the calendar ignores real-time waits; no warning for duplicate links.

## Merged verdict
**5/10, 55% fit, strains.** Combat, alchemy, quests, dialogue and shops fit well. Missing: character levels and skill slots, raising maximums, formula gating, ticking effects, timed state that survives a save, a death rule, combos and parries, and a mount.

26 verified gaps. 11 involve the judge, 8 found by the judge alone.
