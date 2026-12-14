# Portal 2: judge's verdict (wave 1)

**Better layout: Haiku, narrowly (25/35 against Gemini's 23/35).**

Both pass my own checker run: Haiku 0 errors, 7/7 scenarios, 6/6 tuned; Gemini 0 errors, 1 warning, 6/6 scenarios, 18/18 tuned.

Gemini covers far more of the game, but several mechanics only look as if they work:
- Ending a chamber deletes Chell's body and portal gun.
- Respawn goes to the literal word "checkpoint".
- Portals belong to the body, not the player, so they stop pairing after a death.
- The gel raises a "speed" that movement never reads.

It still scores the fit at 7 and 75%.

Haiku drives fewer mechanics, but each is real, its extension is minimal and its score honest. It finds the key co-op flaw: "players needed at once" is never enforced. It makes two false claims: that online co-op is a model gap (it chose to leave it out), and that nothing can mark which walls take a portal (tags plus a refusal do).

## Top disagreements
- **Fit:** Haiku 5 and 40%, Gemini 7 and 75%. I settle on 5 and 50%.
- **Carrying a cube:** Gemini is right. Picking up exists; putting down does not.
- **Chamber reset:** both are wrong. Haiku never resets; portals and flags leak into the next chamber (my scenario B). Gemini's reset also wipes the player (scenario A). Per-holder lifetimes fix it (A2).

## What both missed
- No command creates or moves a trigger volume at run time, for a placed portal or painted gel.
- Teleport drops the body inside the exit volume with no offset, so the engine sends it straight back. The dry run cannot show this.
- Entity data lasts one round by default, so ending a chamber deletes player bodies, with no checker warning.
- Effects cannot change movement speed.
- The save commands do nothing, so a mid-chamber save cannot be proven.
- Checkpoints have no data or command anywhere.

## Merged result
**5/10, 50% fit, "strains".** The frame fits (chambers, scopes, best times, zones, hazards, abilities). The portal itself does not: pairing, run-time volumes and turning momentum through the exit. Nor do co-op presses, checkpoints, carrying or beams.

There are 17 verified gaps. I found 6 alone: 2 while checking claims, 4 in the miss pass. I caught 2 false claims; 6 more were only partly true.
