# Wave 2 results: 20 more games, cheap pair plus judge with the core-system probe

Run on 13 December 2026 against the game architecture model v1.2 (`core.json` unchanged). The run paused
at 17:05 while the laptop was offline and resumed at 20:06. Nothing here is committed.

## Protocol

This wave used the same setup as wave 1 (see `../wave-1/results.md`):

- Haiku and Gemini 4 Hydrogen each laid out every game independently.
- An Opus judge merged each pair, including a "what did both miss" pass.
- Three games also got a frontier Claude layout: GTA V, Overcooked! 2 and Balatro.

There was one change. After wave 1's calibration, the judge rubric gained a **core-system probe**: a fixed
check of five areas whether or not either layout used them:

1. queues;
2. clock and calendar;
3. forEach and snapshot reads;
4. outcome and results;
5. lifetimes and save.

All 40 cheap layouts pass the checker with 0 errors. Every scenario passes and every table is tuned.

## Per-game results

| Game | Haiku | Gemini | Rubric H / G (of 35) | Merged | Gaps | Judge-found (miss pass) | False claims | Frontier |
|---|---|---|---|---|---|---|---|---|
| Super Mario Odyssey | 6, 60% | 8, 82% | 24 / 25 | 6, 62%, strains | 12 | 9 (5) | 3 |  |
| Doom Eternal | 6, 55% | 7, 78% | 25 / 27 | 6, 60%, strains | 17 | 10 (5) | 2 |  |
| Counter-Strike 2 | 5, 45% | 7, 75% | 24 / 26 | 6, 60%, strains | 15 | 10 (7) | 3 |  |
| Grand Theft Auto V | 6, 65% | 7, 78% | 24 / 26 | 5, 58%, strains | 20 | 11 (4) | 7 | 5, 60% |
| The Witcher 3: Wild Hunt | 6, 60% | 7, 75% | 26 / 24 | 5, 55%, strains | 26 | 11 (5) | 2 |  |
| Crusader Kings III | 6, 55% | 7, 68% | 26 / 27 | 4, 45%, strains | 20 | 10 (5) | 0 |  |
| Football Manager | 5, 50% | 7, 68% | 27 / 23 | 4, 45%, strains | 17 | 10 (4) | 1 |  |
| Undertale | 6, 55% | 7, 75% | 24 / 27 | 6, 60%, fits with workarounds | 14 | 10 (7) | 1 |  |
| Monster Hunter: World | 6, 62% | 7, 75% | 25 / 27 | 6, 64%, strains | 20 | 10 (6) | 2 |  |
| Sea of Thieves | 5, 50% | 7.5, 78% | 26 / 25 | 5, 55%, strains | 17 | 9 (5) | 4 |  |
| Genshin Impact | 6, 55% | 8, 82% | 28 / 26 | 5, 55%, strains | 20 | 11 (4) | 1 |  |
| Overcooked! 2 | 6, 60% | 7, 78% | 25 / 24 | 5, 55%, strains | 18 | 9 (6) | 4 | 6, 70% |
| It Takes Two | 5, 50% | 7, 75% | 25 / 27 | 5, 55%, strains | 16 | 9 (6) | 1 |  |
| Balatro | 6, 45% | 6, 62% | 25 / 26 | 5, 50%, fits with extensions | 22 | 12 (6) | 3 | 6, 64% |
| Hitman 3 | 5, 55% | 7, 75% | 28 / 26 | 5, 55%, strains | 20 | 9 (6) | 2 |  |
| Wordle | 6, 60% | 6, 60% | 26 / 27 | 5, 50%, strains | 16 | 6 (3) | 0 |  |
| Pokemon GO | 4, 45% | 6, 65% | 24 / 25 | 5, 50%, strains | 14 | 6 (4) | 4 |  |
| Clash of Clans | 5, 55% | 7, 75% | 24 / 27 | 4, 45%, strains | 23 | 16 (12) | 5 |  |
| Outer Wilds | 6, 55% | 7, 72% | 20 / 27 | 6, 60%, strains | 15 | 6 (3) | 4 |  |
| Kerbal Space Program | 4, 38% | 7, 65% | 22 / 24 | 4, 40%, strains | 19 | 13 (8) | 4 |  |

Judged 20. Mean self-score Haiku 5.5, Gemini 7.0; merged 5.1 / 54.0%. Rubric mean H 24.9 G 25.8. Better: haiku 6, gemini 14, tie 0. Gaps 361 (judge-found 197, miss-pass 111). False claims 53.

Judge-found counts gaps that neither layout recorded. The number in brackets is what the judge stored as its
miss-pass count. Most judges also counted core-system probe findings in that number; `usage-log.txt` has the
split for each game.

## What it tells us

Wave 2 lands almost exactly where wave 1 did.

- **The scores match wave 1.**
  - Merged scores: 5.1 / 54% here, against 5.1 / 54% in wave 1.
  - 18 of 20 games "strain". Undertale fits with workarounds; Balatro fits with extensions.
  - Self-scores again flatter the model: Gemini rates itself 7.0 and Haiku 5.5.
- **Gemini is the better layout in 14 of 20 games, Haiku in 6.**
  - Gemini nearly always covers more of the real game.
  - Haiku won when Gemini's passing scenarios proved nothing: Witcher 3, Hitman 3, Overcooked 2, Sea of
    Thieves, Genshin Impact and Football Manager.
  - Gemini's own score was the least honest line on its rubric in most games.
- **The judge finds more than in wave 1.** 197 of 361 verified gaps (55%) were found only by the judge,
  against 45% in wave 1. 53 false claims were caught.

## Model faults that recur across games

Wave 1's list still holds. The core-system probe made these show up in many games at once. They are the
strongest candidates for v1.3.

1. **There is one Outcome per match.** A second round, raid, mission or season can never be decided.
   Seen in Counter-Strike 2, Hitman 3, Football Manager, Monster Hunter, Undertale, Pokemon GO, Clash of Clans,
   GTA V and Genshin Impact.
2. **Enqueue into an empty queue drops the cost.** Later items inherit the previous item's cost, and progress
   past the cost is lost. Seen in Crusader Kings III, Football Manager, Clash of Clans and Pokemon GO, and
   confirmed in Overcooked 2.
3. **A skill check rolls only once per player and check, ever.** Seen in Crusader Kings III, Football
   Manager, Hitman 3 and Pokemon GO.
4. **Maximums are fixed at spawn.** Seen in Doom Eternal, Witcher 3, Crusader Kings III, Undertale and
   Genshin Impact.
5. **Knocked-down units are broken.** Revive doesn't clear the knocked state, a heal kills a knocked unit, and
   a hit clamped at 0 can't kill. Seen in Sea of Thieves, Monster Hunter, GTA V and Doom Eternal.
6. **Time misbehaves.**
   - A multi-day skip announces only one new day: Crusader Kings III, Football Manager, Sea of Thieves.
   - Effects that last for turns, and burns, never tick: Witcher 3, Balatro, Undertale, Super Mario Odyssey.
   - Real time restarts each match, so offline time can come out negative: Genshin Impact, Clash of Clans.
   - Two timers with the same name silently replace each other: Overcooked 2.
7. **Ending a scope wipes too much.** Ending a round or level deletes saved villages (Clash of Clans), the
   protagonist (GTA V), Lives (Undertale) or the whole level (Outer Wilds).
8. **Kills by items are credited to the item, not to whoever used it.** A bomb, poison, trap or repair names
   the item as the source: Witcher 3, Hitman 3, Monster Hunter, Sea of Thieves.
9. **Ability and module effects are never applied.** AbilityDefs.effects, the research module and the
   vehicles module do nothing: Witcher 3, Kerbal, Pokemon GO, GTA V.
10. **Rewards and objectives go to every player** in the world rather than the party or crew, and the
    instances lockout is on by default: Monster Hunter, Sea of Thieves, Pokemon GO, Genshin Impact.
11. **A game link that repeats a module reaction runs twice, with no warning:** Witcher 3, Overcooked 2,
    Clash of Clans. Duplicate link ids aren't flagged either.
12. **SaveWorld and LoadWorld have no effect, and several tables can't be saved.** Seen in It Takes Two,
    Wordle, Crusader Kings III, Football Manager and Kerbal.

**Checker.** The checker counts a refused command as a pass, which again let several scenarios "prove"
things that never happened. Haiku's Football Manager wage and transfer scenarios pass only because the
command was refused. Gemini's Sea of Thieves revive passes although the revive has no effect.

## Calibration against the frontier (3 games)

The full detail is in `calibration.md`.

- **Recall:** 14 of 48 frontier gaps were recovered in full (29%), and 32 in full or in part (67%). That is up
  from wave 1's 22% and 49%. Full and partial together is now above the trial's 59%.
- **Extras:** 20 real gaps the frontier missed, 7 of them from the judge.
- **Questions:** 16 of 23 frontier questions were matched (70%).
- **Scores:** the merged score averages 0.7 points and 10 fit points below the frontier.
- **The probe helped, modestly.** About 4 points of full recall and 8 of full plus partial rest only on
  probe-found gaps. Wave 1's blind spot (outcome, lifetimes and save) went from all misses to 3 full,
  5 partial and 0 misses.
- **What it still misses:** link ordering and refusal rules.
- **One merged claim is overstated:** GTA M3's respawn fault comes from Haiku's own edit to the link, not
  from the model.

## Cost (measured where FinOps can split it)

FinOps for today (13 December), which includes the trial, both waves and this session's own work:

| Model | Cost | Used for |
|---|---|---|
| Gemini 4 Hydrogen | $82.25 | Gemini layouts |
| Claude Haiku | $20.33 | Haiku layouts |
| Claude Sonnet 5.5 | $11.75 | the Gemini relays |
| Claude Opus | $258.44 | judges, frontiers, calibration, orchestration |

Taking off the trial's figures before wave 1 gives these costs per game for the 40 wave games:

| Step | Per game |
|---|---|
| Gemini layout | about $1.85 |
| Haiku layout | about $0.45 |
| Relay | about $0.30 |
| Opus judge (estimate) | about $4 to $5 |

So the cheap pipeline costs roughly **$6 to $8 per game**. That is more than the $4 to $5 estimated after
the trial, because Opus judging is the bulk of it. Each frontier layout costs about as much as two judges.

## Problems along the way

- **The pause.** The run stopped at 17:05 for travel, and the 15 judges running at that point were stopped
  and re-run from scratch. That cost about 15 partial judge runs, and no results were lost.
- **Relay merges.**
  - Overcooked's `gemini.json` has two links with the same id. The judge found that both copies run and the
    second is needed.
  - Kerbal's part 2 duplicated a link that has no id. The relay fixed it by asking Gemini for the whole links
    array.
- **No stray tool calls.** No subagent touched messaging or session tools this wave.

## Recommendations

1. Keep the setup: Haiku plus Gemini, an Opus judge with the miss pass and the core-system probe, and 2 or 3
   frontier layouts per wave.
2. Add a sixth probe item, link ordering and refusals, and add same-name timers to the clock item.
3. Fix the checker so that a refused command fails unless the scenario expects the refusal. Also have it warn
   on duplicate link ids and on links that repeat a module reaction.
4. For the question rewrite, the 12 recurring faults above plus wave 1's list cover most of what both waves
   found. Each game's `judged.json` has the merged gaps and questions.
5. To cut cost, try a Sonnet judge on a few games against the Opus judge. The judge is about two thirds of
   the cost of each game.
