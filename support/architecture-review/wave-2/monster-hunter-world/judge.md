# Monster Hunter: World: judge's verdict

**Better layout: Gemini, 27/35 against Haiku's 25/35.** Both check clean (0 errors, all scenarios pass, all tables tuned, no extensions).

**Gemini** covers more of the real game: fainting and carting, the 3-faint pool, capture, carving, pouch crafting, the Smithy, sharpness and stamina. Its quest resets through a round scope, and its settings and guide questions fit. Its weaknesses:
- Armour uses absorbedBy, so the first hit uses all of it up.
- Part damage comes from a separately sent effect, not the weapon hit.
- A living monster can be carved without limit.
- Its gaps are only partly true. "Upgrade trees" and "carve to the pouch" are false: Craft and a pick() link do both.
- Its verdict says "fits with extensions" with none.

**Haiku's** gaps are more accurate and deeper: required objectives ignored, Loadouts unsaveable, Revive silent for a knocked hunter. But its layout breaks when chained:
- A real hunt can never be won: objectives are dealt per player, and the kill completes a shared row.
- A failed quest sets the best time to 0.
- Only one quest can run per match.
- It invents teammate revives.

## Top disagreements
- **Faint:** knock and teammate revive (Haiku) or faint and cart (Gemini). Gemini is right.
- **Parts:** entities (Haiku) or monster attributes (Gemini). Haiku's is the better base. Neither drives part damage from the hit or passes it to the body.
- **Hitzones:** Gemini says the matrix cannot be expressed. It can, with per-type effects and per-part resistances. The gap is that Hit carries no zone.

## What both missed (shown in scratch replays)
- AssignObjectives deals a shared objective to every player, so a shared completion never wins.
- Payout, XP and reward offers go to every connected player, even hub players not on the quest.
- The instances lockout locks hunters out of a map after one clear. Neither layout turned it off.
- Revive ignores its health field for a knocked entity, so the hunter is back at 0 health.
- Quest rank is stored but never read.
- Smaller faults: RecordBest records 0 mid-timer; shop and use-effect name the wrong ids.

## Merged score
**6/10, 64% fit, "strains".** The quest loop fits with no extensions. Hit zones, gear slots, weapon and monster states, and the faults above need model work. 20 gaps are verified.
