# Kerbal Space Program: judge's report (wave 2)

**Better layout: Gemini, 24/35 to Haiku's 22/35.** Both check clean on v1.2: 0 errors, 6/6 scenarios pass, all tables tuned. Gemini has one warning, from a vehicles module it never uses.

**Gemini** drives far more of the game with commands that really change state: staging, fuel drain and refusal, atmosphere zones, heating, parachutes blocked in vacuum, crashes, tech nodes bought with science, facility tiers and EVA. Its faults:
- It makes finishing every contract a career win, but KSP's career never ends.
- Its "contract offers" only pick a cash bonus.
- "Timed reentry damage" is a single hit.
- Science goes into an attribute that never becomes currency.
- 7/10 and 65% is far too high.

**Haiku** is honest (4/10, 38%) and its gaps are mostly right. But three of its six scenarios only show a link sending a command that has no effect: staging, on-rails warp and research. It also built its tech tree on the research module, which does nothing. Its 22 extensions are all opaque.

## Top disagreements
- **Fit:** 4/10 against 7/10. Resolved at 4/10, 40%, "strains".
- **Tech tree:** research module (Haiku) against shop unlocks (Gemini). Gemini is right, but neither checks prerequisites.
- **Career win:** Haiku is right that there is none.

## What both missed (shown in throwaway scenarios)
- **Objectives never count.** Counts are not applied, and reaching the target does not complete the objective. Contracts also cannot fail.
- **Tech prerequisites are ignored.** Heavy Rocketry can be bought without General Rocketry.
- **Save does nothing.** Quicksave, quickload and revert flight cannot be laid out.
- **One fuel pool per vessel.** After decoupling, the next engine has no tank of its own, and mass never drops.
- **The calendar ignores warp.** 1000x warp moves the clock 100,000 s, but the day stays at day 1.
- **Ability effects and vehicles do nothing.** The parachute's effect is never applied, and crew are not tied to their vessel.
- **Both layouts lose craft in orbit.** Vessels in flight vanish when the flight round ends. This is a layout choice; a saved registry fixes it.

## Merged verdict
**4/10, 40% fit, "strains".** The career shell mostly fits: currencies, facilities, shop unlocks, fuel drain, hazards. The core of the game does not: bodies and orbits, the part graph, staging and on-rails warp all need extensions.
