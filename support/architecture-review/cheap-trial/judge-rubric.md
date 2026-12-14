# Judge rubric: compare two cheap layouts of one game and merge them (cheap-model trial, 2026-12-13)

You are the judge. Two cheap models laid out the same game, independently, on Forge's game architecture model v1.2,
following `support/architecture-review/cheap-trial/brief.md`. Your job: check both against the real model, score
them on a fixed rubric, merge what is right in each into one verified review, and record where they disagree.

**Do not open any other layout of this game** (`public/data/architecture/tests/<id>.json`, anything for this game
under `support/architecture-review/v1.1-results/` or `genre-patterns/`). The trial compares your merged result with
that file afterwards; reading it would spoil the comparison.

## Inputs
- `support/architecture-review/cheap-trial/<id>/haiku.json` and `gemini.json` (either may be missing or broken; judge
  what exists and say so).
- The model: `public/data/architecture/core.json` (v1.2), `public/js/architecture/check.js`, `expr.js`.
- Run `node tools/arch-check.mjs <file>` (never `--write`, never `--all`) and
  `node support/architecture-review/cheap-trial/tools/tuning.mjs <file>` on each layout yourself. Do not trust the
  file's stored `checker` block.

## Verify every claim
For each gap, each extension and each "the model cannot do X" claim in either file, look it up in core.json /
check.js and mark it:
- **true**: a real limit or fault of v1.2 (say what in the model shows it).
- **false**: the model can already do it (name the module, command, strategy, link or setting that does).
- **partly**: say which part holds.
Also look for things both layouts missed: signature mechanics of the game that neither drives, and real gaps you can
see while checking (mark these as `judgeFound`).

## Rubric (score each layout 1-5 per line; total out of 35)
1. **Valid**: checker errors, scenarios passing, tuning complete (5 = 0 errors, all pass, all tuned).
2. **Coverage**: the game's signature mechanics are laid out and driven by scenarios.
3. **Model use**: uses modules/strategies/settings the model has instead of extensions; extension count is justified.
4. **Gap accuracy**: share of its gaps and "cannot" claims that are true.
5. **Gap depth**: finds the important real limits (not just cosmetic ones), each tied to a scenario or mechanic.
6. **Settings and guide questions**: settings correct for the game; genrePattern questions would really pick the
   right modules for a beginner.
7. **Honest score**: its score/fit matches what the checker and the verified gaps show.

## Write two files in `support/architecture-review/cheap-trial/<id>/`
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
