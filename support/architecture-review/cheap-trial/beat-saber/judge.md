# Beat Saber: judge's verdict (cheap-model trial)

**Better layout: Gemini (29/35) over Haiku (27/35).** I re-ran the checker and tuning tool on both files. Both have 0 errors and 0 extensions, and every scenario passes (Haiku 7/7, Gemini 5/5). Both have every content table tuned (Haiku 2/2, Gemini 12/12).

Gemini covers much more of the game. Energy goes up on good cuts and down on mistakes. The multiplier drops one step on a mistake, as in the game. Walls are trigger volumes that keep draining energy while the head is inside. It also lays out Faster Song and No Fail, pause via a clock time scale, and personal bests. Haiku's file is clean and honest about its score, but it lays out a thinner game: energy never goes up, the multiplier falls straight to x1, and a wall is a single Collided charge. Gemini's 7/10 "fits" is generous: Beat Saber's scoring is mostly swing, and the model cannot express it.

## Top disagreements
- **Fit:** Haiku 6/60% "strains", Gemini 7/75% "fits". I land at **6/10, 65%, strains**.
- **Walls:** Haiku says the model has no contact start or end. That is false: space has TriggerEntered and TriggerExited, and Gemini uses them. Haiku's other wall point stands: nothing in the model reads the chart's wall entries.
- **Preset:** Haiku picked party_minigames and Gemini picked puzzle_mystery. Neither fits, because there is no rhythm preset.

## Verified gaps (11, two with judge input)
High: cuts are scored on timing only (JudgeHit has no accuracy or swing input), and the saber colour/hand is never checked against the note (Haiku works around this by putting the colour in the lane string).
Medium: nothing in the model judges chart walls; hold, arc and chain notes are never swept or released; Unity homes and roles assume a networked game even for solo play; DifficultyDefs has no number fields, so modifier values are hardcoded in links.
Low: the Unity camera maps to Cinemachine rather than a VR rig, and the time port uses Time rather than the audio clock; the engine decides which note a swing hit; there is no rhythm preset; note jump speed and wall size have no content fields; scenario waits drift slightly under a non-integer time scale.

## What both missed
- SweepNotes only sweeps `kind: note`, so a hold note can never be missed, and no command judges its release.
- The presets list has no rhythm or music game, so the guide has no starting point for this genre.

No claim was outright false. Four were only partly true: Haiku's on walls and on note matching, Gemini's on note jump speed and wall size, and on float drift.

**Merged: 6/10, 65% fit, strains.** Two mechanics need extensions: swing scoring and hold release.
