# Hitman 3: judge's review (wave 2)

**Better layout: Haiku, narrowly (28/35 vs Gemini 26/35).** I re-ran both. Both have 0 errors, every scenario passes (Haiku 8/8, Gemini 6/6) and every content table is tuned.

Gemini laid out more of the real game: trespass zones, enforcers, disguises, KO, hiding bodies, lures, wiping evidence, a Silent Assassin formula and mastery XP. Its settings are right too. But its 7/10 at 75% is too high, two of its gaps are false (the Fixtures reset, and body stripping, which one link does), and its sabotage scenario sends the civilian's death by hand.

Haiku covers less and adds things Hitman 3 does not have: a mission clock, a time of day and a cash payout. But its gaps are accurate, and it found two real faults: `hazards.kill` kills the hazard itself, and objective counts are never applied. Its 5/55 is honest.

## Top disagreements
- **Disguise rule:** Haiku rolls a Skill check per sighting; Gemini uses tags, zone access and enforcers. Gemini is right; Skill checks only roll once (below).
- **Time and save:** Gemini is right: real time, save any time.
- **Rating:** Gemini is closer: being spotted, bodies found, non-target kills and recordings, not cash.

## What both missed (shown by replaying scratch scenarios)
- **Skill checks only roll once.** CheckState is saved, and RollCheck is refused after a pass, or after any try until the skill rises. After the first sighting no guard ever checks again, in any later mission either.
- **Item kills are credited to the item.** A lethal poison gives `Died.by = "lethalVial"`, so non-target penalties miss it. HazardTriggered does not say who set the hazard off.
- **Optional objectives block the win.** `win-objectives` ignores `ObjectiveDefs.required`.
- **A second mission cannot be won.** Outcome is match data and DeclareOutcome is refused once set. A campaign must change the lifetimes and end the round itself; Haiku's does not.
- Smaller: timers run on after the outcome, the rating name is never recorded, two outfits can be worn at once, and a mid-mission save cannot be tested.

Neither layout can play perception, suspicion, routines, noise or body carrying; the model lacks them.

## Merged verdict
**Score 5/10, fit 55%, strains.** The mission structure fits; the stealth core does not, and the parts that fit have the faults above. 20 verified gaps; I found or extended 9.
