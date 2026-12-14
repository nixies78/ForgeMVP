# Pokemon Red and Blue: wave 1 judgement

**Better layout: Gemini, narrowly (25/35 against Haiku's 24/35).** Both pass the checker cleanly (0 errors, every scenario passes, every content table tuned).

**Why Gemini wins.** It covers much more of the game: the starter dialogue, tall grass, catching, a gym battle with PP and sleep, switching, the Pokemon Center, the Poke Mart, trading and evolution. None of its gaps is outright false. Haiku is tidier where it goes, but it never starts turns and never catches, switches, blacks out or trades. Three of its gaps are false: v1.2 can already compute damage from attack and defence (a link passes it to ApplyEffect as the damage amount), give each move its own PP (`costAttribute` is set per ability), and send a blacked-out player back to the centre.

**What holds Gemini back.** Several of its scenarios don't do what it says they prove:
- The Poke Ball doesn't trigger the catch. The scenario sends CatchCreature itself.
- EvolveCreature does nothing. The species never changes.
- It treats a blackout as a game loss. That rule also fires during a link trade.
- Catching a creature that is already in the party is accepted.

Haiku has its own bug: its move triggers have no `match`, so using Tackle also deals Bubble's damage.

## Top disagreements
- **Score:** Haiku gave 4/10 (45%), Gemini 6/10 (60%). My verdict is 5/10 (50%).
- **Blackout:** both got it wrong. Haiku says it can't be expressed; Gemini makes it a game over.
- **Type chart:** both say it is missing. It is partly expressible: give each species a resistance stat per type, where a negative value doubles damage (a scratch test confirmed this). What's really missing is a chart table and STAB (the bonus for a move matching its user's type).
- **Settings:** Haiku chose real time, Gemini turns. The game needs both. On players, Gemini was right to include link play.

## What both missed (7 gaps found by me)
1. A wild battle from a grass pool spawns nothing, and the started encounter is named after the pool rather than the creature drawn from it.
2. Turns opened when an encounter starts run before its creature spawns.
3. Max HP, species and owner are fixed when a creature spawns. So levelling up, evolving and catching have no home.
4. Reviving a creature that is hurt but still standing does nothing, so a centre heal skips it.
5. The killer recorded on a knockout is the attacking creature, so a bounty would go to the creature instead of the trainer.
6. Whether a creature is saved is fixed per data table or species, so a caught wild creature can't become saved.
7. A scenario has only one random value, so accuracy, critical hits and the catch roll can't be shown separately.

## Merged verdict
**5/10, fit 50%, strains.** The overworld fits well, and so does more of the battle maths than either layout thought. What's missing is the creature itself: no party roster, no way to change a creature's owner or species, no way to raise its maximums, and no speed-ordered turns. There are 17 verified gaps (10 from the layouts, 7 from my second pass) and 5 false claims.
