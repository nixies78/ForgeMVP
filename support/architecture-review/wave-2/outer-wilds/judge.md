# Outer Wilds: judge's verdict (wave 2)

**Better layout: Gemini, 27/35 (Haiku 20/35).** I re-ran both. Each has 0 errors, all 6 scenarios pass and every table is tuned.

**Why Gemini wins.** It lays out the real game:
- a supernova that kills
- oxygen that drains on a timer and refills in tree zones
- Nomai text that writes saved WorldFlags and a saved Ship Log objective
- jetpack fuel in `Motion.resources`
- the warp core → Vessel → Eye ending
- permadeath once the loop is off

Its best find is real: WorldFlags is server-only, so the Ship Log screen cannot read it.

Where Haiku falls short:
- It turns the ending into a mystery-module guess at an invented "Eye door".
- It leaves out oxygen, fuel, the Ship Log and the Ash Twin Project.
- It picks a third-person view.
- Two of its gaps are false: fuel already has a home, and `world` already takes `["run","save"]`.

**Disagreements.**
- **The ending:** a guess (Haiku) or reaching the Eye (Gemini). Gemini is right.
- **Loop scope:** Haiku respawns the player each loop; Gemini respawns nothing. Haiku is right.
- **Score:** 6/55% (Haiku) against 7/72% (Gemini).

**What both missed.** Both loops break in loop 2, and the model hides it:
- A reset wipes every placed entity, and nothing restores the level, so Haiku's Nomai wall is gone for good (H-P3).
- Kill and ApplyEffect act on vanished entities when the registry is empty. That lets Gemini's broken loop pass (G-P4).
- An outcome does not stop the loop: the round still restarts after a win (H-P2).
- The mystery Secret is never redrawn (H-P1).
- A boost press takes fractional fuel below zero (G-P5).
- `ScopeStarted.epoch` is always 0.

Gemini also leaves the supernova timer running at the Eye, so the player loses there.

These gaps from the layouts hold up: the ship commands have no effect, and the model has no orbits, gravity wells, timed world events, quantum observation or Signalscope.

**Merged: 6/10, 60% fit, strains.** The loop skeleton, the kept knowledge and the permadeath fit with no extensions. The reset and outcome rules need fixing, and the solar system is engine work.

**Counts.**
- 15 verified gaps; I found 6 (3 in the miss pass, 3 in the core-system probe).
- 4 false claims and 7 partly true.
