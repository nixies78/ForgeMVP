# Wave 1 calibration: cheap pair plus judge against frontier layouts

Three wave-1 games were also laid out by a frontier Claude model (`<game>/frontier.json`). This compares the
frontier's `review` with the merged result in `<game>/judged.json` (Haiku plus Gemini, merged by an Opus
judge that ran an explicit "what did both miss" pass). F numbers are the frontier's `review.gaps` in order;
M numbers are `merged.gaps` in order.

Matching standard (the same as `../cheap-trial/compare-notes.md`): **FULL** when one merged gap, or two
together, name the same fault; **PARTIAL** when they overlap but cover only part of it or a neighbouring
fault; **MISS** otherwise. "Judge-only" marks a match that rests on a gap whose `foundBy` is only `judge`.

## XCOM 2

Frontier: 17 gaps, 5/10, 58%, strains. Merged: 21 gaps, 5/10, 60%, strains. Miss pass found 7.

| F | Frontier gap | Match |
|---|---|---|
| F1 | Enqueue into an empty queue drops the cost | FULL (M5) |
| F2 | Finished head's cost carried to the next item; overflow lost; one head only | PARTIAL (M5 has the carried cost; not overflow or parallel builds) |
| F3 | Cooldowns and durations in turns impossible (ClockState never moves) | MISS |
| F4 | Overwatch cannot interrupt a move; fan-out shoots a trooper already dead | FULL (M8, judge-only; the second-shot detail is not named) |
| F5 | No hit chance, cover, flanking, height, crit or flat armour | FULL (M6 + M7) |
| F6 | One random number per scenario correlates every roll | FULL (M15, judge-only) |
| F7 | forEach re-evaluates rows after earlier rows' commands; differs from sends | MISS |
| F8 | Maxima fixed at spawn swallow promotions | PARTIAL (M13 "no per-rank stat table", not the clamp) |
| F9 | PickOffer, GrantXP, Loadouts go to the player's entity, not the soldier | PARTIAL (M13 covers GrantXP only) |
| F10 | Ability pays its cost before its follow-up command is refused | MISS |
| F11 | SpawnEntity's `at` goes to EntityRegistry, not Motion.position; owner wrong | MISS |
| F12 | atZero per attribute, not per entity type: aliens are knocked, not killed | MISS |
| F13 | RevealCells replaces the seen set; no height in sight | MISS |
| F14 | Multi-day AdvanceTime announces one DayStarted; Calendar and Clock unconnected | MISS |
| F15 | PlaceStructure cannot require a tile state; no under-construction; ApplyArea first row only | MISS |
| F16 | One Outcome for mission and campaign; lose test fires on evac; EndTurn before win test | MISS |
| F17 | No Ironman; CheckState saved by default; UGameInstance; vision warning | PARTIAL (M14 Ironman, M20 warning) |

Result: 4 full, 4 partial, 9 miss.

Extras (real faults the frontier did not record): M1 healing a knocked soldier kills him (judge), M2 Revive
emits nothing on a downed unit, M3 a second hit at 0 never kills, M4 the squad roster is cleared at mission
end; dataLifetime ignored (gemini + judge), M9 abilities do not apply AbilityDefs.effects, M10 no AP refill
or move cost, M11 ChooseNode does not send LoadLevel, M12 QueueResearch/FeedResearch have no effects,
M16 alien side is a fake player id, M17 TurnStarted fires before the pod spawns (judge), M18 SetWorldFlag only
handled by dialogue, M19 economy.payout ships without a map, M21 duplicated zero-health clause (judge).
13 extras, 4 from the judge (M1, M4, M17, M21).

Questions: 6 of 8 frontier questions matched in substance. Missing: soldiers growing stronger and choosing
skills; missions with their own objectives or turn limits. The merged set adds tile-map squad movement and
action points.

Scores: frontier 5, 58%; merged 5, 60%. Same score and verdict, +2 fit.

## Candy Crush Saga

Frontier: 15 gaps, 5/10, 50%, strains. Merged: 15 gaps, 6/10, 60%, "fits the meta loop, strains on the
board". Miss pass found 5.

| F | Frontier gap | Match |
|---|---|---|
| F1 | No match-3 board: no swap, run search, gravity, refill; extension must replace the tilemap | FULL (M1) |
| F2 | Expression language cannot walk a board (no filter/map, range, cell x/y) | MISS (M1 even says a swap refuse is "writable by hand") |
| F3 | A refuse cannot use let steps (8,400-character swap test) | MISS |
| F4 | No snapshot reads in effects; whereIn returns storage order | MISS |
| F5 | Win tests run before settle links; nothing settles after an outcome; no Sugar Crush | FULL (M2, judge-only: same fault seen from the lose side) |
| F6 | Win, then bonus, then grade: the win has to predict the bonus | MISS (M2's "board settled" point would help, but the ordering is not named) |
| F7 | LoadLevel has no refuse; quitting by closing the app costs no life | PARTIAL (M5, judge-only; LoadLevel only) |
| F8 | Purchase cannot be gated; no currency delivery; no real-money purchase | PARTIAL (M5 refill at full lives, M14 no real-money port) |
| F9 | Real time does not carry across sessions; offline refill impossible | MISS (M10 says regen works with the real clock; core.json defines realNow as seconds since the match began, so the frontier is right) |
| F10 | Lives not a player resource: no maximum, no lives-changed event, StartTimer upserts | MISS |
| F11 | RecordBest reads only tallies; payout-table pays the grade on every clear | FULL (M6, judge-only) |
| F12 | Fields that name the wrong thing; LevelDefs has no moves, goal, stars or layout | PARTIAL (M8 no level content, M9 CellsCleared has no "what") |
| F13 | Dry-run: one random number; refill odds, no-moves shuffle unprovable; maxEvents 600 | PARTIAL (M15, judge-only) |
| F14 | Unity homes wrong for a solo phone game; no board presentation system | FULL (M12 + M13) |
| F15 | Real-world time drags in resets and backend; no move-limited or async-social option | PARTIAL (M10 resets needs backend, M14 lives cannot be gifted) |

Result: 4 full, 5 partial, 6 miss.

Extras: M3 grid's falling-piece link spawns Tetris pieces on every CellsCleared, M4 win-lives-out reacts to any
pool, M7 AdvanceObjective upserts and a stray row blocks the win (judge), M11 shop.deliver-item hardcodes
count 1. 4 extras, 1 from the judge. One merged claim is wrong (M10, above).

Questions: 6 of 7 matched. Missing: special pieces from bigger matches (the cascade part of the refill
question is also not explicit). The merged set splits moves and goals into two questions.

Scores: frontier 5, 50%; merged 6, 60%. Merged is 1 point and 10 fit points higher.

## Dead by Daylight

Frontier: 17 gaps, 6/10, 72%, strains. Merged: 19 gaps, 5/10, 55%, strains. Miss pass found 6.

| F | Frontier gap | Match |
|---|---|---|
| F1 | Revive does not revive the knocked; a 0-health survivor can never be knocked again | FULL (M2) |
| F2 | Enqueue never records the head's cost | MISS (the merged layouts did not use queues) |
| F3 | AdvanceQueue has no floor: regression goes below 0 | MISS |
| F4 | queues.pop is late: a second AdvanceQueue lands on a finished head | MISS |
| F5 | Interaction too thin: one hold time for both sides, no refuse, release loses progress, players-at-once unread | FULL (M4 + M5 + M6 + M8; M4 and M8 judge-only) |
| F6 | No relation between entities: carry and hook occupant | FULL (M10) |
| F7 | ActivateAbility never checks targets or applies effects | PARTIAL (M9: effects only) |
| F8 | No per-timer rate for the Endgame Collapse | MISS |
| F9 | Results are per player but Outcome is one winner | MISS |
| F10 | Wallets ignore CurrencyDefs.max | MISS |
| F11 | Timed reveals never expire | MISS |
| F12 | Loadouts cannot be saved; startAbilities per character, not per player | MISS |
| F13 | Teams not modelled; Roles is Hidden roles | PARTIAL (M17: roles module only) |
| F14 | Disconnect takeover: nothing hands a body to the AI | MISS |
| F15 | Dry-run: one random value, Motion never moves, Hit injected | PARTIAL (M12, judge-only: injected events) |
| F16 | View differs by role; cloud-saves vs backend; "trial never saved" | PARTIAL (M17 view, M19 backend) |
| F17 | Duplicated zero-health clause; Knocked links run before the Downed tag | MISS |

Result: 3 full, 4 partial, 10 miss.

Extras: M1 any health change on a downed entity kills it (judge), M3 two players on one generator complete it
twice, a finished target can be completed again (judge), M7 no home for skill-check timing, M11 no terror
radius, M13 ApplyEffect with no target is not refused (judge), M14 aura visibility rule is the engine's,
M15 item charges cannot drain over a hold, M16 regenerated Bloodweb has no home, M18 no threshold action above
zero for hook stages. 9 extras, 3 from the judge.

Questions: 5 of 8 matched, 1 partly. Matched: stronger single side, tasks together while hunted, teammates
save the caught, countdown to get out, points that unlock perks. Partly: tasks done together by holding (but
not whether progress is kept). Missing: quick timing prompts, per-player results.

Scores: frontier 6, 72%; merged 5, 55%. Merged is 1 point and 17 fit points lower.

## Totals

| Game | Frontier gaps | Full | Full + partial | Extras (judge) | Questions | Score / fit difference (merged minus frontier) |
|---|---|---|---|---|---|---|
| XCOM 2 | 17 | 4 | 8 | 13 (4) | 6 of 8 | 0 / +2 |
| Candy Crush Saga | 15 | 4 | 9 | 4 (1) | 6 of 7 | +1 / +10 |
| Dead by Daylight | 17 | 3 | 7 | 9 (3) | 5 of 8 | -1 / -17 |
| **Total** | **49** | **11 (22%)** | **24 (49%)** | **26 (8)** | **17 of 23 (74%)** | **mean 0 / -2; spread -17 to +10** |

## Did the miss pass improve recall?

Earlier trial (`../cheap-trial/results.md`, no explicit miss pass): 19 full and 10 partial of 49, about
**39% full and 59% full + partial**, 26 of 31 questions (84%), about 30 extras, merged scores 1 point and 10
to 15 fit points under the frontier.

This wave, with the miss pass: **22% full, 49% full + partial**, 74% of questions, 26 extras.

So the headline recall is lower, not higher. But within this wave the judge's own findings carry a large share
of it: 7 of the 24 matched frontier gaps rest only on judge-found gaps (XCOM F4, F6; Candy F5, F7, F11, F13;
DbD F15), and DbD F5 is full only because of them. Without them the pair alone would reach about 6 full and
17 full + partial (12% and 35%). The miss pass therefore adds roughly 10 points of full recall and 14 points of
full + partial on these games; it does not make up for the gap to the earlier trial.

Why this wave scores lower against the frontier:

- The frontier layouts here are long (265 to 440 KB) and record faults in core plumbing the cheap layouts
  never exercised: queue edge cases in DbD (F2 to F4, even though the same Enqueue bug was found in XCOM),
  expression-language and forEach semantics (Candy F2 to F4, XCOM F7), clock and calendar (XCOM F3, F14;
  Candy F9). The miss pass checks the cheap layouts' own scenarios, so it cannot find faults in systems
  neither layout touched.
- Lifetimes, per-player results and save rules are still the main blind spot (XCOM F16; DbD F9, F12, F14).
- Two of the earlier trial's games (Beat Saber, Disco Elysium) had short frontier gap lists (10 and 11),
  which are easier to cover; here every game has 15 to 17. The matching standard was the same.

Scores stay unreliable in both directions: the mean is close, but single games swing by 10 to 17 fit points,
so the earlier advice holds: keep cheap-wave and frontier scores in separate tables.

Recommendation: keep the miss pass (it is where the most consequential extras came from: heal-kills-the-
downed, roster wiped at mission end, double-counted generators). To lift recall, give the judge a fixed
checklist of core systems to probe whether or not the layouts used them (queues, clock and calendar, forEach
and snapshot reads, Outcome and results, lifetimes and save), and keep 2 or 3 frontier layouts per wave.
