# Bellreach — quality gate

Part of the spec. **The build is done when every line below is ticked with its proof.** Proof goes in `proof/`
(PNG screenshots, MP4 recordings, .txt log extracts); each stage's `log_stage` summary names its proof files. A line
that cannot be met stays unticked, with the reason in BUILD-NOTES.md and a `report_problem`.

Check it yourself: SessionToolset (StartSession, StartGame, PushChanges, GetVerseOutput, GetClientLogEntries,
GetGameState), InputToolset.ApplyInput to climb, FortPlayerToolset.GetLocalPlayerState for your position,
SceneCaptureToolset (CaptureGameViewport with UI, RecordViewport). Ask Ed only for the test with people.

## 1. It builds and runs

- [ ] Verse builds with no errors (extract).
- [ ] A session starts in open mode: no rounds, your run timer starts on join (extract).
- [ ] No Verse runtime errors over a full climb (extract).
- [ ] Only the allowed devices are placed (list them).

## 2. The climb plays as designed (LEVEL-DESIGN.md)

- [ ] Jump test measured and written in BUILD-NOTES.md; test strip removed.
- [ ] You climbed from the plaza to the bell in one session with ApplyInput: `proof/full-climb.mp4`, time noted
      (target for your best: 5-20 minutes).
- [ ] No blind jumps: a screenshot from each of ten hard take-offs shows the landing (`proof/jump-01.png` ...).
- [ ] The catch rule: you stepped off the outside at ten places spread over the zones; for each, where you landed and
      how much height you lost (table in BUILD-NOTES.md). At least 7 of 10 landed on the tower, not in the clouds.
- [ ] The cloud sea returns you to your last banner (or the start before banner 1) facing up the climb (extract and a
      short clip).
- [ ] Banners count once and in order; leaving and rejoining puts you back at your last banner (screenshots).
- [ ] Moving balloons and the crane jib carry a standing player, or the fallback was applied (note which).
- [ ] Crumbling tiles and steam vents work in their rhythms (clip).
- [ ] The bell finishes the climb: time recorded, summit terrace, the restart pad starts a new run from the bottom.
- [ ] Records saved between sessions: best height, best time, finishes (screenshot of Your records after a rejoin).

## 3. It looks like the spec (ART-DIRECTION.md)

Player-view screenshots, each with one line in BUILD-NOTES.md comparing it to ART-DIRECTION.md:

- [ ] `proof/look-plaza.png` (on joining: the tower and the bell in view)
- [ ] `proof/look-zone1.png` ... `proof/look-zone6.png` (each zone, looking up the climb)
- [ ] `proof/look-banner1.png` ... `proof/look-banner5.png` (the bell visible from each banner)
- [ ] `proof/look-halfway-down.png` (from the Crane Yard, looking down)
- [ ] `proof/look-summit.png` (from the summit terrace, looking down the whole tower)
- [ ] No grey or untextured surface in any screenshot; the climbing line clean and lit; the bell the only gold glow.

## 4. Front end and UI (UI-AND-LOBBY.md)

- [ ] Title screen on join; Climb, Carry on, Start from the bottom, How to play, Your records all work (screenshots).
- [ ] HUD: height meter with zones, your height, best tick, run time (screenshot).
- [ ] Toasts: banner, new best height, back at banner (screenshots).
- [ ] Summit screen (screenshot).
- [ ] Readable at 1280 x 720.

## 5. Sound and effects (AUDIO-FX.md)

- [ ] Every event plays its sound and effect (extract; visible in `full-climb.mp4`).
- [ ] Each zone's ambience plays and wind grows with height (extract, or Ed's ear in the test).

## 6. Budgets and housekeeping

- [ ] Memory under the publishing budget with 15% spare (MemoryCalculationToolset figures).
- [ ] Project size within limits (ValkyrieProjectSize).
- [ ] Unused playset pieces and test geometry deleted.
- [ ] BUILD-NOTES.md: what was built, every asset with its library path, every device and why, what is left, every
      pack or API correction. PROGRESS.md up to date.

## 7. With people (Ed)

- [ ] Ed played with at least one other person: both climbing at once, no pushing, banners and resume work for both
      (PLAYTEST.md).
- [ ] The fresh-session review (`REVIEW.md`): no score below 6 of 10, no open blocking defect.

## 8. Against the benchmarks (JUDGE-AGAINST.md)

- [ ] Before handing over, score the build yourself on the seven lines from your screenshots and recording, and say
      where it falls short. Then Ed scores it: 3 or more on every line passes the pilot; 4 or more is the goal.
