# Undertale: judge's review (wave 2)

**Better layout: Gemini (27/35) over Haiku (24/35).** Both have 0 checker errors, 6/6 scenarios passing and every table tuned.

Gemini drives more of the real loop with model parts and no extensions: ACT raises mercy until the monster is Spareable, then spare clears the fight. FIGHT kills pay gold and EXP. Shop, items, game over and the final level are covered, with real refusals.

Haiku is the only layout that spawns bullets as entities on lanes. But its second enemy turn spawns nothing, and its MERCY and save scenarios prove nothing: MarkDefeated is sent by hand, its checked flag is seeded in the starting state, and save has no effect. Its one extension (free-2D movement) is not needed, because move-character already covers top-down movement.

## Top disagreements
- **Movement:** Haiku's extension against Gemini's move-character with soul profiles. Gemini is right. Profiles cannot be swapped by command, but SwitchControl to a soul entity works.
- **Spare:** Haiku says spares cannot be counted (partly true). Gemini's link shows they can.
- **Endings:** Haiku says they cannot be a rule result. **False**: win-conditions gives each condition its own reason, over tallies and flags.
- **LOVE:** Haiku adds +1 per kill; Gemini stores EXP with no level-up. Neither matches the game.

## What both missed (shown with scratch replays)
- **Game over cannot reload (high).** Outcome is match-lived and Save/Load do nothing, so after a game over the real ending is refused.
- **Lives is round-lived and never re-seeded (high).** In Gemini's room-scoped layout, dying after the first room gives no game over.
- **Max HP is fixed at spawn (medium).** LV cannot raise it, and EXP has no thresholds.
- **No turn gating (medium).** FIGHT and ITEM still work during the enemy's turn.
- **Low:** a turn order built from the encounter is empty unless the link is marked settle. DEF is a percentage cut, not Undertale's flat subtraction. Effects that last a number of turns never count down.

## Merged verdict
**6/10, 60%: fits with workarounds.** The RPG spine fits: rooms, dialogue flags, encounters, turns, attributes, items, shop and spare. It fails on what makes Undertale itself: game over that reloads a save, memory that survives a reset, LV growth, and a bullet phase it cannot prove. 14 verified gaps; 7 found by the judge (3 in the core-system probe); 1 false claim caught.
