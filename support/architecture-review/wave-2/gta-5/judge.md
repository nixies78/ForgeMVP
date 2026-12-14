# GTA V (gta-5): judge's verdict, wave 2

**Better layout: Gemini, 26/35 to Haiku's 24/35.** Both run clean: 0 errors and every table tuned. Haiku passes 8 of 8 scenarios and Gemini 6 of 6.

Gemini runs more of GTA's loops with commands that really take effect:
- a wanted level per player, cleared by a timer that perception starts and cancels;
- armour and Michael's slow motion;
- an instanced heist with payout-formula;
- a downed state, shop, switching, dialogue flags and a race.

It found a real core fault: Revive of a downed player emits no Revived.

Two of Haiku's "passing" scenarios prove the wrong thing:
- In the crew scenario, JoinGroup is refused (wrong id).
- In the crime scenario, the dead pedestrian respawns as the player's body.

Haiku had the better save finding: Loadouts cannot be saved, which I verified.

**False claims caught (6):**
- Haiku: per-player wanted levels need copied links; the crew join works; the respawn waits.
- Gemini: pickups cannot use the dead entity's position; payout-formula cannot do per-player cuts; "fits with extensions" with 0 extensions.

## Top disagreements
- **Wanted level:** Haiku drops a star every 30 s regardless of sight. Gemini clears it on an out-of-sight timer, which is right for GTA.
- **Heists:** Gemini uses weekly lockouts, which GTA does not have. The model also applies them after the first room.
- **Score:** Haiku gave 6 and 65%, Gemini 7 and 78%. Both are too high.

## What both missed
Shown with throwaway replays:
- **One outcome per match.** A heist after a race cannot be decided or paid.
- **Respawn.** spawning.respawn fires on every death, at once, as a new entity.
- **Mission scope.** A mission that opens the round scope despawns the protagonist when it ends.
- **Shared wallet.** Protagonists share one wallet and inventory.
- **Lockouts and cooldowns.** Lockouts fire on the first encounter. No real-time cooldown survives a session.
- **Calendar.** It has no clock tick for a continuous day cycle.

## Merged
**5/10, 58% fit, strains, 20 verified gaps (7 found by the judge).** The rules layer fits with no extensions. What fails is what makes GTA GTA:
- driving is opaque;
- crowds and traffic have no module;
- the director and perception are not simulated;
- the open-session faults above break repeatable jobs.
