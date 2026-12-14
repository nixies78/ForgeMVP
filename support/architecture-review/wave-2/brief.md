# Wave 2 brief: lay out one game fresh on model v1.2 (2026-12-13)

You are laying out one well-known game on Forge's game architecture model **v1.2**, from scratch, as one JSON file.
The point of this test is to find where the model fits the game and where it does not. Be honest: a low score
with precise gaps is more useful than a polite high one. You make every design decision, every score and all
review text yourself.

## Read first
1. `support/architecture-review/game-test-brief.md`: the full brief. Read the section "Re-run on v1.2" (at the top),
   then "Read first", "Write exactly one file", "Check it" (at the end). The sections "Re-run on v0.6" to
   "Re-run on v1.1" and the tuning pass describe links, reactions, content triggers, scenarios, waits, `send` steps,
   `expect`/`expectState` and the `tuning` block. They are written as changes to an existing file; for you they
   describe what a complete file contains.
2. `public/data/architecture/core.json` (v1.2.0-draft): the model. Read `gameSettings`, `presets`, `modules`,
   `systems`, `data`, `commands`, `events`, `strategies`, `linkFormat`, `ports`, `capabilities`, `roles`, `homes`.
3. `public/js/architecture/check.js` (and `expr.js`): how a game file is read, checked and its scenarios replayed.
4. Two existing game files as templates: `public/data/architecture/tests/hades.json` and `tetris.json`.
   Copy their structure, not their content.

**Do not open any other layout of your own game**: nothing else in `support/architecture-review/wave-2/<id>/` (another model may be writing a layout of the same game there), and any file for it in `public/data/architecture/tests/`, `v1.1-results/` or `genre-patterns/` if one exists. This wave compares independent layouts; reading one would spoil it.

## Write exactly one file
The path is given in your task. Do not edit any other file. Never commit or push. Do not run `--all` with any tool.

The file has everything a v1.2 game file has: id, name, type, preset, engine, players, summary, `settings` (one
option id per gameSettings key, a list where more than one fits), modules, strategies, ruleSettings, lifetimes,
needs, tags, links, scenarios (at least 5, covering the genre-defining mechanics, each passing), content, mapping,
extensions, engineLayout, review, checker (written by `--write`), tuning (every content table tuned), tuningNote
and tuningGaps. No `previous` or `history`.

Add:
- `"round": "wave-2"`
- `"laidOutBy": { "model": "<model name>", "via": "<how it was run>" }` (given in your task).
- In `review`: score (0-10), fitPercent, verdict, summary, strengths, scenariosProve, gaps (faults or missing
  features in v1.2 itself, each naming the scenario or mechanic that shows it; include engine-mapping problems),
  recommendations (for v1.3), extensions (the number of extensions), and `genrePattern`:
  - `genre`: the genre in a few words.
  - `signatureMechanics`: the 3-6 mechanics that define the genre.
  - `modulesThatMatter`: the modules and strategies that carry those mechanics.
  - `questionsThatWouldPickThis`: 4-8 plain-language questions a game-design guide could ask a beginner whose
    answers would select these modules, strategies and settings.
  - `missingSettings`: settings this genre needs that the gameSettings catalogue has no place for.

Use an extension only where the model really cannot express a mechanic; before writing one, look for a module,
strategy, command effect or link that already does it. Score the fit of v1.2, not your effort.

## Check it
- `node tools/arch-check.mjs <your file> ` until 0 errors and every scenario passes; the last run must add `--write`.
- `node support/architecture-review/wave-2/tools/tuning.mjs <your file>` must report 0 problems and every
  content table tuned.
- Fix your own mistakes. Where an error or a refused scenario is a real limit of the model, keep it out of the
  scenario (or use an extension) and record it in `gaps`, naming the scenario or mechanic that shows it.
