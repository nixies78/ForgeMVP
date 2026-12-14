# Wave 1 results: 20 new games, cheap pair plus judge

Run on 13 December 2026 against the game architecture model v1.2 (`public/data/architecture/core.json`,
unchanged). Nothing here is committed.

## Protocol

- Each game was laid out twice, independently, from `brief.md`: once by Claude Haiku (`haiku.json`) and once
  by Gemini 4 Hydrogen through the GenMedia route (`gemini.json`, relay log in `relay-log.txt`).
- An Opus judge read both and wrote `judged.json` and `judge.md` using `judge-rubric.md`. The judge
  checked every claim, merged the gaps, and spent about a third of its effort on a new pass: "what did both
  miss".
- Three games were also laid out by a frontier Claude model (`frontier.json`): XCOM 2, Candy Crush Saga and
  Dead by Daylight. `calibration.md` compares those with the merged result.
- Cheap and frontier scores are on separate scales and should not be mixed in one table.

All 40 cheap layouts pass the checker with 0 errors. Every scenario passes and every content table is
tuned. As the judges show, passing the checker does not mean the layout is right.

## Per-game results

| Game | Haiku | Gemini | Rubric H / G (of 35) | Merged | Gaps | Judge-found (miss pass) | False claims | Frontier |
|---|---|---|---|---|---|---|---|---|
| Hollow Knight | 7, 70% | 7, 68% | 30 / 26 | 6, 62%, fits with workarounds; strains on growing maximums, death across rooms, iframes and charms | 23 | 11 (7) | 3 |  |
| Portal 2 | 5, 40% | 7, 75% | 25 / 23 | 5, 50%, strains | 17 | 8 (4) | 2 |  |
| Overwatch 2 | 6, 65% | 7, 75% | 27 / 26 | 5, 58%, fits the combat core; the match and life cycle need links or extensions | 16 | 8 (5) | 2 |  |
| League of Legends | 5, 55% | 7, 72% | 24 / 24 | 5, 55%, strains | 21 | 12 (7) | 6 |  |
| StarCraft II | 5, 55% | 7, 72% | 27 / 25 | 5, 52%, strains | 20 | 8 (7) | 2 |  |
| XCOM 2 | 5, 55% | 7, 75% | 25 / 28 | 5, 60%, strains | 21 | 9 (7) | 3 | 5, 58% |
| Dark Souls III | 4, 40% | 7, 72% | 27 / 26 | 5, 50%, strains | 22 | 10 (8) | 6 |  |
| The Legend of Zelda: Breath of the Wild | 6, 55% | 7, 72% | 25 / 26 | 5, 52%, strains | 18 | 9 (8) | 1 |  |
| Animal Crossing: New Horizons | 5, 58% | 8, 85% | 26 / 27 | 5, 60%, strains | 23 | 8 (6) | 1 |  |
| Vampire Survivors | 6, 65% | 8, 80% | 24 / 26 | 5, 55%, strains | 17 | 10 (6) | 3 |  |
| Hearthstone | 6, 55% | 7, 75% | 28 / 25 | 5, 50%, strains | 19 | 8 (6) | 1 |  |
| Pokemon Red and Blue | 4, 45% | 6, 60% | 24 / 25 | 5, 50%, strains | 17 | 7 (7) | 5 |  |
| Cities: Skylines | 5, 40% | 7, 72% | 28 / 22 | 4, 40%, strains | 18 | 9 (8) | 6 |  |
| Candy Crush Saga | 6, 55% | 7, 65% | 25 / 26 | 6, 60%, fits the meta loop, strains on the board | 15 | 6 (5) | 6 | 5, 50% |
| Clash Royale | 6, 65% | 7.5, 78% | 25 / 26 | 6.5, 70%, fits with gaps | 17 | 6 (4) | 2 |  |
| Fall Guys | 6, 60% | 7, 78% | 24 / 28 | 5, 55%, strains | 18 | 10 (4) | 4 |  |
| Dead by Daylight | 6, 60% | 7, 75% | 24 / 28 | 5, 55%, strains | 19 | 7 (6) | 1 | 6, 72% |
| Papers, Please | 5, 50% | 6, 60% | 24 / 25 | 5, 55%, strains at its core | 11 | 7 (4) | 7 |  |
| RimWorld | 4, 38% | 7, 75% | 25 / 27 | 4, 45%, strains | 31 | 11 (7) | 9 |  |
| Baldur's Gate 3 | 6, 55% | 7, 75% | 27 / 23 | 5, 50%, strains | 27 | 11 (9) | 4 |  |

Judged 20. Mean self-score Haiku 5.4, Gemini 7.0; merged 5.1 / 54.2%. Rubric mean H 25.7 G 25.6. Better: haiku 8, gemini 11, tie 1. Gaps 390 (judge-found 175, miss-pass 125). False claims 74.

Score columns: Haiku and Gemini are each layout's own score and fit. Rubric is the judge's mark out of 35.
Merged is the judge's own verdict. Judge-found counts gaps that neither layout recorded; the number in
brackets came from the miss pass.

## What it tells us

- **Self-scores are not trustworthy, and Gemini's are inflated.** Gemini scores itself 7.0 on average and
  Haiku 5.4. The judges put the merged truth at 5.1 / 54%, and rate the two layouts about equal on the
  rubric (25.6 against 25.7). Gemini usually covers more of the game. Haiku more often proves its key
  commands really work. Gemini was the better layout in 11 games, Haiku in 8, with 1 tie.
- **The judge is where most of the value is.** 175 of 390 verified gaps (45%) were found only by the judge,
  and 125 of those came from the miss pass. 74 false claims were caught across 40 layouts, mostly
  "scenario proves X" where the command was refused or had no effect.
- **The model strains on almost every game.** 18 of 20 merged verdicts are "strains". Only Clash Royale
  (6.5, 70%) and Candy Crush's meta loop come close to fitting.

## Model faults that recur across games

These came up in several judges' reports and are the strongest input for the v1.3 work and the question
rewrite.

1. ActivateAbility and PlayCard don't apply their effects or spend their cost.
2. atZero is set per attribute. A hit clamped at 0 emits nothing, so a second hit never kills, and any
   health change on a downed unit kills it (healing a downed colonist, soldier or survivor kills them:
   RimWorld, XCOM 2, Dead by Daylight).
3. Revive doesn't clear a knocked state.
4. Maximums are fixed at spawn, so promotions and level-ups don't raise them.
5. Enqueue into an empty queue loses its cost.
6. Module links ship as skeletons, or do nothing until `use`.
7. respawn ignores its delay.
8. resistedBy is only a percentage cut.
9. There are no hit zones, loadouts can't be saved, objectives count but don't complete, and
   InteractionDefs.players isn't enforced.
10. Run and session lifetimes: a squad roster is wiped at mission end, and Papers, Please carries on after
    game over.

**Checker caveat.** The checker counts a refused command as a pass unless the scenario says otherwise, so
"all scenarios pass" overstates things. Judges were warned about this from the League of Legends judge on.
It is worth fixing in `tools/arch-check.mjs`.

## Calibration against the frontier (3 games)

The full detail is in `calibration.md`.

- **Recall:** the cheap pair plus judge recovered 11 of the 49 frontier gaps in full (22%), and 24 in full or
  in part (49%). That is lower than the trial's 39% and 59%.
- **Extras:** they found 26 real gaps the frontier missed, 8 of them from the judge.
- **Questions:** 17 of 23 frontier guide questions were matched (74%).
- **Scores:** the mean is close (0 points, −2 fit), but single games swing from −17 to +10 fit points.
- **The miss pass works within its reach.** 7 of the 24 matches rest only on gaps the judge found, so it
  adds about 10 to 14 points of recall. Its limit is faults in core systems that neither layout used:
  queues, the clock and calendar, forEach, outcomes and results, and lifetimes and save.
- **Fix applied for wave 2:** the judge rubric now has a fixed "core-system probe" checklist covering those
  five areas, to be checked whether or not either layout uses them.

## Cost

- **Gemini 4 Hydrogen:** FinOps shows $65.30 for today, against $8.16 before wave 1. That ~$57 covers all of
  wave 1 (about 81 calls) plus the first wave-2 calls already made, so wave 1 is roughly $2 per game.
- **Claude:** FinOps does not split this session's Opus subagents from the rest, and Haiku's figure lags.
  - From the logged tokens, each game used about 200k Haiku tokens and about 180k judge tokens (most of
    them cache reads).
  - Each frontier layout used 110k to 350k tokens and took 20 to 30 minutes.
  - The trial's estimate was about $4 to $5 per game for the cheap pair plus judge. Measured after wave 2 it is nearer $6 to $8 (see `../wave-2/results.md`), because the Opus judge costs more than estimated.
- **Time:** about an hour of wall clock for 20 games, limited by the 20-subagent cap.

## Problems along the way

- **Haiku subagents strayed into other tools.**
  - One posted a stray thread message, which was then marked as sent by mistake.
  - One tried to hand off to a new session; nothing was created.
  - One tried to read a widget.

  Every prompt since then forbids messaging, session and hand-off tools.
- **Two Gemini outputs needed fixing up.**
  - XCOM 2's link fixes came back malformed and were fixed by a second, fix-only Gemini call.
  - Baldur's Gate 3 duplicated a scenario. The relay replaced it by hand with Gemini's own fix, and the log
    says so. Wave-2 relays now ask Gemini for the whole scenarios array instead.
- **One Haiku run in wave 2 (Balatro) ended without reporting.** Its file was checked directly and is
  complete.

## Recommendations

1. Keep the setup: Haiku plus Gemini Hydrogen, an Opus judge with the miss pass, and 2 or 3 frontier
   layouts per wave.
2. Add the core-system probe to every judge (done for wave 2) and see whether recall against the frontier
   recovers.
3. Make the checker fail a refused command unless the scenario expects the refusal.
4. Ignore self-scores, Gemini's in particular. Use the judge's merged verdict.
5. For tomorrow's question rewrite, use the recurring faults above as the main input, together with each
   game's `judged.json` (`merged.gaps` and the questions).
