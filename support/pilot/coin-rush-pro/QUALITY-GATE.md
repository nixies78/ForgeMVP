# Coin Rush: Sky Temple — quality gate

Part of the spec. **The build is done when every line below is ticked with its proof.** Not before. Proof goes in the
project folder under `proof/` (screenshots as PNG, recordings as MP4, log extracts as .txt), and each stage's
`log_stage` summary names the proof files. If a line cannot be met, leave it unticked, say why in BUILD-NOTES.md and
`report_problem` it; do not tick it.

You can check almost all of this yourself: start a play session (`ValkyrieFortniteToolset.SessionToolset.StartSession`,
`StartGame`), push changes (`PushChanges`), play with `InputToolset.ApplyInput`, read `GetVerseOutput`,
`GetClientLogEntries`, `GetGameState`, `FortPlayerToolset.GetLocalPlayerState`, and see it with
`SceneCaptureToolset.CaptureGameViewport` (includes UI) and `RecordViewport` (MP4). Ask Ed only for the two-player test.

## 1. It builds and runs

- [ ] Verse builds with no errors and no warnings you added (`GetVerseOutput` extract).
- [ ] A session starts; the log shows the game manager starting and the first lobby/countdown (extract).
- [ ] No Verse runtime errors in a full run (extract).
- [ ] Only the allowed devices are placed (Island Settings, 8 spawn pads, `fg_bootstrap_device`, anything Ed approved);
      list them from the level.

## 2. The level plays as designed (LEVEL-DESIGN.md)

- [ ] Jump test done; measured gap and ledge numbers in BUILD-NOTES.md; the test strip removed afterwards.
- [ ] You completed the whole course yourself in one session with `ApplyInput`, start to bell: recording
      `proof/full-run.mp4`, time noted. Target under 3:30 for your best run.
- [ ] Every checkpoint counts once, in order; falling sends you back to the last one facing the course (log lines and a
      short recording of one fall).
- [ ] Every hazard sends you back on touch, once per touch; every mover moves in its rhythm (recording).
- [ ] Moving platforms carry a standing player, or the fallback in LEVEL-DESIGN.md was applied (note which).
- [ ] Coins: all 20 collectable, each once per run, counted on the HUD (log lines).
- [ ] The finish: ringing the bell records place and time, moves you to the podium, ends the round when everyone has
      finished; the timer ends it otherwise.
- [ ] The next round starts by itself from the lobby (log lines).
- [ ] Best time saved: after a finish, a new session shows it in the lobby (screenshot).

## 3. It looks like the spec (ART-DIRECTION.md)

Screenshots from the player's view in a session (`CaptureGameViewport`), each compared against ART-DIRECTION.md's
rules in one line of BUILD-NOTES.md:

- [ ] `proof/look-lobby.png` (on joining, facing the course)
- [ ] `proof/look-start.png` (at the gate)
- [ ] `proof/look-cp1.png` ... `proof/look-cp5.png` (each checkpoint, facing the course: the bell in view)
- [ ] `proof/look-courtyard.png` (sweepers visible)
- [ ] `proof/look-spire.png` (from CP5 looking down over the course)
- [ ] `proof/look-bell.png` (the finish)
- [ ] No grey or untextured surface in any screenshot; traps red/orange; goals gold.
- [ ] Lighting is golden hour, bright, readable; no dark section.

## 4. The front end and UI (UI-AND-LOBBY.md)

- [ ] Title screen on join, Play works (screenshot before and after).
- [ ] How to play and Best time work (screenshots).
- [ ] HUD during a run: time, pips, coins (screenshot), finish line on the HUD (screenshot).
- [ ] Countdown 3-2-1-GO with its animation (recording or screenshots).
- [ ] Toasts: checkpoint, back to checkpoint (screenshots).
- [ ] Results: place, time, coins, top three, next run (screenshot).
- [ ] Lobby board (screenshot).
- [ ] Every screen readable at 1280 x 720.

## 5. Sound and effects (AUDIO-FX.md)

- [ ] Every event in AUDIO-FX.md plays its sound and effect (log lines; the effects visible in `full-run.mp4`).
- [ ] Music and wind loops play (log line or Ed's ear in the two-player test).

## 6. Budgets and housekeeping

- [ ] Memory: under the publishing budget with at least 15% to spare (`MemoryCalculationToolset` figures).
- [ ] Project size within limits (`ValkyrieProjectSize`).
- [ ] Unused playset pieces and test geometry deleted.
- [ ] BUILD-NOTES.md: what was built, every asset with its source, every allowed device and why, what is left, every
      pack or API correction.

## 7. With people (Ed)

- [ ] Ed launched it and played with at least one other person: places, podium and the next round work for two
      (PLAYTEST.md filled in).
- [ ] The fresh-session review (`REVIEW.md`) passed: no score below 6 out of 10, no open blocking defect.

## 8. Against the benchmarks (JUDGE-AGAINST.md)

- [ ] Ed scored the build on the seven lines in JUDGE-AGAINST.md: 3 or more on every line (a pilot pass); 4 or more is
      the goal. Before handing over, score it yourself from your screenshots and recording, and say where it falls short.

## Scoring the build

The build is **production-ready for a pilot** when sections 1-6 are all ticked and sections 7 and 8 are done. Any untick is a
defect to fix in the next session, not a footnote.
