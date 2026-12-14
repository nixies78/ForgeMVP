# Wave 2: where it stopped (13 Dec 2026, about 17:05 GMT)

Paused at a safe point because the laptop was going offline. Nothing is committed.

## Done
- **Haiku layouts:** all 20 games (`<id>/haiku.json`). Each has 0 errors and all its scenarios pass.
- **Gemini layouts:** all 20 games (`<id>/gemini.json`, one line per game in `relay-log.txt`). Each has 0 errors and all its scenarios pass.
- **Frontier layouts:** all 3 (`gta-5`, `overcooked-2` and `balatro`, in `<id>/frontier.json`).
- **Judges:** 5 of 20 finished, each with `judged.json` and `judge.md`: super-mario-odyssey, doom-eternal,
  counter-strike-2, gta-5 and witcher-3.

## Left to do
1. **Run the judges for the other 15 games.** These judges were stopped part-way and left no files, so each
   one starts from scratch:
   - crusader-kings-3, football-manager, undertale, monster-hunter-world, sea-of-thieves
   - genshin-impact, overcooked-2, it-takes-two, balatro, hitman-3
   - wordle, pokemon-go, clash-of-clans, outer-wilds, kerbal-space-program

   Use the same prompt as the wave-1 judges, with these changes:
   - Point them at `judge-rubric.md`, which now includes the core-system probe.
   - Include the note that the checker counts a refused command as a pass.
   - Include the rule against using messaging, session or hand-off tools.
   - Tell them never to open `frontier.json`.
   - For overcooked-2, add that `gemini.json` has two links with the id `start-burn-timer`, which came from a
     relay merge.
2. **Calibrate.** Compare `frontier.json` with `judged.json` for gta-5, overcooked-2 and balatro, the same way
   as `../wave-1/calibration.md`, and check whether the core-system probe improved recall.
3. **Write up.** Aggregate with the scratch script (`agg.js <wave-dir>`; it is easy to rewrite if the scratch
   folder is gone), then write `results.md` and report back.

Every completion is logged in `usage-log.txt`.

**Done 13 Dec ~21:00 GMT:** all 20 judges, calibration.md and results.md are complete. This note is kept for the record.
