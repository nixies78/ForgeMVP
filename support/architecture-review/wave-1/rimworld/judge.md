# RimWorld: wave 1 judgement

**Better layout: Gemini, narrowly (27/35 against Haiku's 25/35).** Both have 0 errors, every scenario passes and every table is tuned.

**Gemini** covered much more of the game, with no extensions: pause and speed, queued needs, power, crops, zones, raids with armour and downing, medicine, trade, the ship and colony loss. Every gap it lists is true or partly true. But its mapping claims three things the model does not do: bills consume ingredients (its stove cooks with no rice), raids are drawn from pools, and the director strikes. Its lose condition also fires while a colonist still lives. 7/10 and 75% is too high.

**Haiku** scored honestly (4/10, 38%) and found the deeper faults: the storyteller cannot strike, pools are never drawn, bills make goods from nothing. But three scenarios do not do what they say: the weather falls back to "sunny", "two meals into the stores" stores one, and the ship win starts from a research event the model never emits. Its eat link feeds colonists twice, the source of its one false gap.

## Top disagreements
- **Storyteller:** Haiku says it cannot be driven; Gemini maps it as working. Haiku is right.
- **Ingredients:** Haiku is right: nothing is consumed.
- **Research:** only Gemini noticed it does nothing.
- **Time:** Gemini's real time with pause matches the game.

## What both missed (each shown with a throwaway replay)
- **Heals kill.** Healing a downed colonist kills her unless a game link revives her first.
- **Lost output.** A machine that finishes two items delivers one.
- **New colonists count as dead.** Spawned entities get no LifeState row.
- **No seasons.** After 30 days it is still spring.
- **Clock and calendar unlinked.** Needs would decay twice.
- **Saves lose state.** Storyteller state, timers and an open raid are lost on load, and there is no commitment-save setting.
- **Wrong credit.** Medicine, not the doctor, is the source of a heal.

## Merged verdict: 4/10, 45%, strains
Every RimWorld block exists by name, but the storyteller, research, recipe inputs, power and seasons are hollow. Mood, work priorities, body parts, temperature, fire and hauling are missing.

I verified 31 gaps: 10 found only by the judge, 7 of them in the miss pass. I caught 9 false claims (6 Haiku, 3 Gemini).
