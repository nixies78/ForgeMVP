# Judge rubric: compare two cheap layouts of one game and merge them (wave 2, 2026-12-13)

You are the judge. Two cheap models laid out the same game, independently, on Forge's game architecture model v1.2,
following `support/architecture-review/wave-2/brief.md`. Your job: check both against the real model, score
them on a fixed rubric, merge what is right in each into one verified review, and record where they disagree.

**Do not open any other layout of this game**: only `haiku.json` and `gemini.json` in its wave-2 folder. A `frontier.json` may appear there for calibration; never open it. Do not open any file for this game in `public/data/architecture/tests/`, `v1.1-results/` or `genre-patterns/`.

## Inputs
- `support/architecture-review/wave-2/<id>/haiku.json` and `gemini.json` (either may be missing or broken; judge
  what exists and say so).
- The model: `public/data/architecture/core.json` (v1.2), `public/js/architecture/check.js`, `expr.js`.
- Run `node tools/arch-check.mjs <file>` (never `--write`, never `--all`) and
  `node support/architecture-review/wave-2/tools/tuning.mjs <file>` on each layout yourself. Do not trust the
  file's stored `checker` block.

## Verify every claim
For each gap, each extension and each "the model cannot do X" claim in either file, look it up in core.json /
check.js and mark it:
- **true**: a real limit or fault of v1.2 (say what in the model shows it).
- **false**: the model can already do it (name the module, command, strategy, link or setting that does).
- **partly**: say which part holds.
Also look for things both layouts missed: signature mechanics of the game that neither drives, and real gaps you can
see while checking (mark these as `judgeFound`).

## Second pass: what did both miss (required, about a third of your effort)
After verifying the claims, hunt for the deep gaps cheap layouts tend to miss. For each of these, look at how the game needs it, read the relevant command effects, reactions and settle order in core.json and check.js, and where useful write a small throwaway scenario (copy a layout to a scratch file outside the repo, never into wave-2) and replay it with the checker:
- **Ordering**: do links, reactions and triggers fire in the order the game needs (for example a turn starting before an encounter has spawned)?
- **Values fixed at spawn**: maximums, loadouts, stats that should change later but are copied once.
- **Clamps and refusals**: a command that silently swallows a change (spends a point, clamps it away) or should refuse and does not.
- **Fields that name the wrong thing**: a `by`, `source` or id that names the item instead of the actor, or a player id where a character is needed.
- **Save and session rules**: what must survive a quit, what must be deleted (permadeath, suspend saves), what is not serializable.
- **Dry-run limits**: mechanics the checker cannot prove (randomness, critical rolls, timing).
Record every real one as a merged gap with foundBy ["judge"] and say in `shownBy` how you showed it. Also list in judged.json `missPass`: { "checked": [the six areas above, each with one line on what you found or "nothing"], "found": n }.

## Rubric (score each layout 1-5 per line; total out of 35)
1. **Valid**: checker errors, scenarios passing, tuning complete (5 = 0 errors, all pass, all tuned).
2. **Coverage**: the game's signature mechanics are laid out and driven by scenarios.
3. **Model use**: uses modules/strategies/settings the model has instead of extensions; extension count is justified.
4. **Gap accuracy**: share of its gaps and "cannot" claims that are true.
5. **Gap depth**: finds the important real limits (not just cosmetic ones), each tied to a scenario or mechanic.
6. **Settings and guide questions**: settings correct for the game; genrePattern questions would really pick the
   right modules for a beginner.
7. **Honest score**: its score/fit matches what the checker and the verified gaps show.

## Write two files in `support/architecture-review/wave-2/<id>/`
1. `judged.json`:
```
{
  "id": "<id>", "judge": "Claude Opus (Claude Code subagent)",
  "inputs": { "haiku": { checker counts, tuning, score, fit, extensions }, "gemini": { same } },
  "rubric": { "haiku": { "valid": n, "coverage": n, "modelUse": n, "gapAccuracy": n, "gapDepth": n,
                         "settingsQuestions": n, "honestScore": n, "total": n, "note": "..." }, "gemini": { ... } },
  "better": "haiku" | "gemini" | "tie", "betterWhy": "...",
  "claims": [ { "from": "haiku"|"gemini"|"both", "kind": "gap"|"extension"|"cannot", "text": "...",
                "verdict": "true"|"false"|"partly", "evidence": "..." } ],
  "merged": {
    "score": n, "fitPercent": n, "verdict": "...", "summary": "...",
    "settings": { ... },
    "gaps": [ { "text": "...", "foundBy": ["haiku","gemini","judge"], "severity": "high"|"medium"|"low",
                "shownBy": "scenario or mechanic" } ],
    "extensionsNeeded": [ "mechanic the model really cannot express" ],
    "recommendations": [ "..." ],
    "genrePattern": { "genre", "signatureMechanics", "modulesThatMatter", "questionsThatWouldPickThis",
                      "missingSettings" }
  },
  "disagreements": [ { "topic": "...", "haiku": "...", "gemini": "...", "resolved": "..." } ]
}
```
   `merged.gaps` holds only true or partly-true gaps, deduplicated. `merged.score`/`fitPercent` are your own verdict
   on how well v1.2 fits this game, using everything both layouts showed.
2. `judge.md`: under 400 words for a person: which layout was better and why, the top disagreements, what both
   missed, and your merged score.

Do not edit any other file. Never commit or push.

## Core-system probe (added after wave 1 calibration)

Wave 1's judges found real faults in what the two layouts used, but missed faults in core systems neither
layout touched. As part of the miss pass, for this game, write a throwaway scenario (scratch folder, never in
the repo) or read core.json closely for each of these, whether or not either layout uses it, and record any
fault as a gap with `foundBy: ["judge"]`:

1. Queues: Enqueue into an empty queue, cost carried to the next item, overflow, parallel heads.
2. Clock and calendar: turn-based cooldowns and durations, multi-day AdvanceTime, real time across sessions.
3. forEach and snapshot reads: do later rows see earlier rows' commands?
4. Outcome and results: per-player results, mission versus campaign outcome, win/lose test ordering.
5. Lifetimes and save: dataLifetime, what survives a level or session end, Ironman-style saves.

Only record a fault that matters to this game.
