# Round 2: ten new games on model v1.1 (2026-12-13)

Ten games picked to be unlike the first ten and each other, each laid out fresh on v1.1 by its own agent
(brief: `new-games-brief.md`). Files are in `public/data/architecture/tests/<id>.json` with `round: 2`,
`laidOutBy` and `review.genrePattern`. Every file passes `arch-check` with 0 errors and every scenario passing, and
`arch-tuning` reports 0 problems. Re-checked by the orchestrator, not just taken from the agents' reports.
`core.json` was not changed.

| Game | Genre | Engine | Laid out by | Score | Fit | Extensions | Scenarios |
|---|---|---|---|---|---|---|---|
| EA FC style football | Team sports | Unity | Claude Opus 5.5 | 6.5 | 68% | 20 | 7 |
| Fortnite Battle Royale | Battle royale | UEFN | Claude Opus 5.5 | 6 | 70% | 0 | 6 |
| Kart racer (Mario Kart style) | Racing with items | UEFN | Claude Opus 5.5 | 6 | 64% | 12 | 7 |
| World of Warcraft | MMO | UE | Claude Opus 5.5 | 6 | 62% | 20 | 6 |
| Beat Saber | VR rhythm | Unity | Claude Opus 5.5 | 6 | 60% | 13 | 6 |
| The Sims 4 | Life sim | Godot | Gemini 4 Carbon | 6 | 55% | 32 | 6 |
| Minecraft | Voxel sandbox | Godot | Claude Opus 5.5 | 5 | 60% | 6 | 6 |
| Street Fighter 6 | Fighting | UE | Claude Opus 5.5 | 5 | 55% | 10 | 7 |
| Disco Elysium | Narrative RPG | Godot | Claude Opus 5.5 | 5 | 50% | 20 | 6 |
| Civilization VI | 4X turn-based | Unity | GPT-6 Astra | 4 | 25% | 47 | 7 |
| **Average** | | | | **5.55** | **56.9%** | **180** | **64** |

**Against the v1.1 baseline** (first ten games: 8.6 average, 92.5% fit): the new games average 3 points and 36 fit
points lower. Every one strains or only just fits with extensions. The model fits the games it was tuned on; it
does not yet generalise.

**Model diversity caveats.** Civilization VI went to GPT-6 Astra via GenMedia -> OpenRouter, with a condensed model
(command effects paraphrased), which likely pushed it toward extensions; Astra was also the harshest reviewer of v0.1.
The Sims 4 went to Gemini 4 Carbon, which received the full files as PDFs. Both relays list their edits in
`laidOutBy.harnessEdits`. A Claude layout of the same game would be needed for a like-for-like comparison.

## What every genre lacks (candidates for v1.2)

Grouped by how many of the ten hit it.

1. **Time models beyond the frame clock** (Beat Saber, Street Fighter, Disco Elysium, Civilization, WoW):
   a music/beat clock with BPM changes; a fixed-step deterministic frame clock with rollback; narrative time that
   moves with choices; simultaneous or strictly settled turns (Civ's next turn opens before settlement ends);
   real-world time (daily and weekly resets, offline progress).
2. **Space and sorting in expressions** (Kart, Minecraft, Football, Fortnite, Civ): ranking and sort, argmin/nearest,
   neighbours, radius, columns, 3D footprints (footprintAt drops z), line of sight and fog of war per player.
3. **Character state machines** (Street Fighter, Fortnite, Sims): move phases (startup/active/recovery), hit
   results (block/parry/counter), knocked/revive, interruptible action queues.
4. **Authored sequences and judged input** (Beat Saber, Street Fighter, Disco): note charts and timelines,
   input-sequence recognition, inputs judged against timing windows, dialogue graphs whose conditions are evaluated,
   dice skill checks.
5. **AI that is more than a goal** (Football, Sims, Civ): formation/tactics team AI, utility AI scoring objects'
   advertised needs, AI leaders; SetAiGoal currently has no effect.
6. **World scale and persistence** (Minecraft, WoW, Fortnite): voxel storage and chunk streaming, block simulation,
   instance copies with their own scope and lockouts, a realm/shard layer, player-to-player exchange,
   shrinking zones, 100-player scale.
7. **Control and teams** (Football, Fortnite): switching control between bodies; team-level win rules without
   stand-in entities.

## Faults the new games found in v1.1 itself

- ActivateAbility ignores AbilityDefs.cost (Street Fighter).
- ApplyEffect ignores grantsTags; RemoveEffect does not undo an attribute change (Kart, Disco).
- Item triggers do not fire when the last item of a stack is used (Kart, Minecraft).
- win-tally-target draw at match point goes to whichever player is counted first (Street Fighter).
- SetTimeScale with 0 seconds freezes the game for good (Street Fighter).
- footprintAt drops z; Tiles has no declared key (Minecraft).
- No command drops an item into the world; RunMachines moves no items (Minecraft, Fortnite).
- TransferItems hands out items the source no longer has; SpawnPickup always gives the first loot entry (Fortnite).
- Despawn deletes saved rows (logout loses the character); tags, abilities and life state cannot be saved (WoW).
- Instance copies share encounter state (WoW).
- The racing module's system handles nothing; win-race and points-race bring no link (Kart).
- ChooseLine has no effect and DialogueDefs.conditions is free text (Disco).
- Dry run: the event cap is 300 per scenario, not 200 per chain as documented; a zero-second timer started as a
  wait ends fires a wait late (Football).

## Guide questions

Each file's `review.genrePattern.questionsThatWouldPickThis` holds 4-8 beginner questions. The compiled question set
across all twenty games is in `question-breakdown.md`.

## Re-run on v1.2 (2026-12-13)

v1.2 (`tools/architecture-upgrades/to-v12.mjs`) answers the gaps above: game settings, 13 new modules and 18 fixes. Every game
was re-laid out on it with one agent each; every Claude layout has 0 errors and passes every scenario.

| Game | Laid out by | v1.1 | v1.2 | Extensions |
|---|---|---|---|---|
| Beat Saber | Claude | 6, 60% | 7, 80% | 13 → 5 |
| Street Fighter 6 | Claude | 5, 55% | 7, 76% | 10 → 1 |
| World of Warcraft | Claude | 6, 62% | 7, 78% | 20 → 0 |
| Civilization VI | Claude | 6, 62% | 7, 70% | 14 → 12 |
| Disco Elysium | Claude | 5, 50% | 7, 72% | 20 → 14 |
| Minecraft | Claude | 5, 60% | 7, 76% | 6 → 4 |
| Mario Kart 8 | Claude | 6, 64% | 7, 71% | 12 → 11 |
| Fortnite BR | Claude | 6, 70% | 7, 80% | 0 → 0 |
| EA Sports FC | Claude | 6.5, 68% | 7.5, 78% | 20 → 14 |
| Civilization VI | GPT-6 Astra | 4, 25% | 5, 45% | 47 → 40 |
| The Sims 4 | Gemini 4 Carbon | 6, 55% | 8, 78% | 32 → 20 |

The nine Claude layouts average 7.1 (was 5.7) and 76% fit (was 61%). The original ten average 8.6 and 93% fit (was 8.6 and
92.5%). Astra re-ran Civilization VI in three calls (layout and two fix rounds) once Hodor approvals were set to automatic.

Claude's own Civilization VI layout on v1.1 scored 6, 62% against Astra's 4, 25%: Astra called combat, founding cities,
production and the science and score victories impossible, where the model could already express them.

The faults the re-runs found in v1.2 are the v1.3 list in `public/data/architecture/tests/summary.json` (findings).
