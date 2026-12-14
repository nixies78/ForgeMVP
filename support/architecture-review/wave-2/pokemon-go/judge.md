# Pokemon GO: judge's verdict (wave 2)

**Better layout: Gemini, narrowly (25/35 against Haiku's 24/35).** Both have 0 errors, 6 of 6 scenarios passing and every table tuned.

Gemini drives more of the game through real commands: berries, raid moves with energy, the raid timeout, weather, the shop, real-clock resets and offline time. Its roster extension is justified. But its catch is broken without it noticing:
- **The catch locks.** After one catch, every later pokeball throw is refused forever: CheckState is saved per player and check.
- **Wrong creature.** CheckRolled has no target, so a throw at Magikarp caught Pikachu.
- **Raid side effects.** Raid rewards go to every trainer in the world, and the instances lockout bars raiders from all raids for a week.
- **No eggs.**

Haiku chose the right catch route (a chance on the ball's effect) and is the only layout with eggs. But its catch credits a player called "poke-ball", its raid hit does nothing, and its spawn tick, weather and resets are never driven. Its 4/45 is honest; Gemini's 6/65 is generous.

## Top disagreements
- **Catch route.** Haiku's effect chance is right; a skill check is wrong for a repeatable catch.
- **Creature storage.** Gemini is right that v1.2 has no collection of individual owned creatures.
- **Spin rewards.** Haiku says the model cannot give every item from a spin. That is false: a forEach link over a weighted pick grants them all.

## What both missed (each shown by a throwaway replay)
- **Eggs.** Enqueue into an empty queue drops its cost, so a 10 km egg hatches after 2 km.
- **Outcomes.** There is one Outcome per game, so a second raid can never be decided.
- **Checks.** A check has no target: CheckState and CheckRolled carry none.
- **Abilities.** Nothing applies AbilityDefs.effects.
- **Lifespan.** EntityDefs.lifespan is never applied, so wild creatures never despawn.
- **Lockout.** The instances lockout is on by default, which is wrong for repeatable raids.

Also true: there is no location source or AR view, the use-effect reaction names the item as the source, and spins have no cooldown gate.

## Merged score
**5/10, 50% fit, "strains".** The live-service shell fits. The game's own mechanics need fixes or are missing: location, AR, an owned collection, eggs, per-raid outcomes and catch credit.
