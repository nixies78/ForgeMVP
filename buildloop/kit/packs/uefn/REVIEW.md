# Reviewing a Forge UEFN build (uefn-pack 0.2.0)

Run this in a **fresh** agent session in the game's project folder, after the build session has called `finish_run`.
Do not review your own build in the same session: a reviewer that remembers writing the code checks what it meant, not
what is there.

## What to read

1. `GDD.md` and `TECH-SPEC.md` (what was asked).
2. `BUILD-NOTES.md` (what the builder says it did).
3. Every `.verse` file the build wrote (in the project's Verse folder; skip `Assets.digest.verse`, it is generated).
4. `QUALITY-GATE.md`, `PROGRESS.md` and the `proof/` folder, if there are any (production builds).
5. `PLAYTEST.md` if the person filled it in (what actually happened in a play session). If there is none, say the review
   is from the code only.
6. The pack: `uefn-pack/PACK.md` and `uefn-pack/API.md`.

## What to judge

Score each from 0 to 10 and give the reasons in one or two lines each:

- **Design fit.** Go through the GDD's core loop, win rule, player count, round length and every number in the tech
  spec's tuning table. For each say built, partly built or missing, with the file and line that does it.
- **Architecture fit.** PACK.md section 3: one owner per piece of data (the game manager), commands that can refuse,
  events instead of components reaching into each other, numbers as `@editable` defaults from the GDD, the HUD only
  showing.
- **Engine approach.** Only the devices PACK.md section 2 allows (check `BUILD-NOTES.md` and any device mentioned in the
  code). No file imports both SpatialMath modules. Nothing experimental (API.md's list) in a build meant to publish.
- **Will it run.** Read for faults: failable calls outside `if`, loops with no `Sleep`, events awaited that are never
  signalled, round state not reset between rounds, players who join or leave mid-round, a win that can fire twice.
- **Playtest** (only with `PLAYTEST.md`): did the person's session match the GDD?
- **Production** (only when the kit has `QUALITY-GATE.md`): open every proof file it names (screenshots, recordings,
  log extracts in `proof/`). For each line say proved, claimed without proof, or not met. Look at the screenshots
  against `ART-DIRECTION.md` yourself: grey surfaces, unreadable traps, a missing bell, dark areas. A line ticked
  without proof counts as not met.

Then list:

- **Defects**, most serious first: file, line, what goes wrong, the fix.
- **Pack corrections**: every line in `API.md` or a template that the build proved wrong, with the working form. These
  are the most valuable part of the review.
- **Design document gaps**: things the builder had to guess because the GDD or tech spec did not say.

## Where it goes

Write `REVIEW-RESULT.md` in the project folder, ending with this block filled in, so the results can be collected:

```json
{
  "build_code": "FB-........",
  "game_id": "G-........",
  "pack": "uefn-0.2.0",
  "reviewer_model": "",
  "scores": { "design_fit": 0, "architecture_fit": 0, "engine_approach": 0, "will_it_run": 0, "playtest": null, "production": null },
  "defects": 0,
  "pack_corrections": 0,
  "gdd_gaps": 0
}
```

If the forge-build-reporter tools are connected, also call `report_problem` once for each pack correction, on the
build's own build code, with `stage: "review"`, `cause: "pack"` and the working form as `fix`. Do not call `start_run`
or `finish_run`: the review belongs to the build it reviews.
