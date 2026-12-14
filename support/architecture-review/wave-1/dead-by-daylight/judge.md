# Dead by Daylight: judge's verdict (wave 1)

**Better: Gemini, 28/35 to Haiku's 24/35.** Both: 0 errors, 6/6 scenarios, all tables tuned.

**Gemini** covered more of the trial and picked the right parts of the model:
- teams and win-conditions for the two public sides
- perks (Adrenaline, NOED) as triggers, and Exhaustion blocking Dead Hard
- the endgame: powered gates, exit area, collapse timer
- a real model bug: Revive on a downed survivor does nothing

Against it: hits, escapes and traps are injected, hooking is a bare tag, and its revive relies on link order. 7/10 "fits" is too high.

**Haiku** drove its scenarios with real commands, and it is right that an interaction can't be refused by the target's state. But it covers less (no unhook, healing, perks or collapse), uses the Hidden roles module for public sides, and wrongly calls perks unmodelled. Two faults replay: a teammate holding on a downed survivor adds a hook stage, and a hooked survivor still bleeds out.

## Top disagreements
- **Score:** Haiku 6/10 (60%), Gemini 7/10 (75%). I give 5/10 (55%).
- **Sides:** Haiku used hidden roles, Gemini teams. Teams are right.
- **Who wins:** Haiku makes one escape a survivor win. Gemini counts escapes, which is closer to the game, but neither gives each survivor their own result.
- **Hooking:** Haiku uses an interaction, Gemini a tag plus timer. Neither can carry a body; the model has no carry.

## What both missed (each replayed with the checker)
- **Healing a downed survivor kills them:** the death check's downed branch has no "health is zero" test.
- **Two survivors on one generator count as two generators**, and a finished generator can be repaired again.
- **A held repair is a timer set at the press:** letting go loses all progress, and nothing can speed it up or reverse it (toolbox, skill check, killer kick).
- **Hold times belong to the target, not the action:** hooking, healing and unhooking a survivor share one.
- **Nothing turns an attack into a Hit**, so the chase can't be proved without injecting hits. An effect with no target is accepted.

## Merged verdict
**5/10, 55% fit, strains.** The model handles the match shape, health states, hooks, endgame and perks. The survivors' core loop breaks: pick-up, healing, shared and interrupted repairs, carrying, skill checks and terror radius.

19 verified gaps, 6 of them found only by the judge (all in the miss pass). 1 false claim caught (Haiku's perks); 9 claims only partly true.
