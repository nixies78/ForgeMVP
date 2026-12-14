# New-game brief: lay out a brand-new game on the v1.1 model (round 2, 2026-12-13)

The first ten games (Tetris, Celeste, Hades, Slay the Spire, Stardew Valley, Factorio, Among Us, Rocket League,
Kingdom Rush, Phasmophobia) went through ten rounds and now score 8.6/10 on average with 92.5% fit. This round adds
ten very different games, laid out **fresh on v1.1**, to find where the model stops fitting. Be honest: a low score
with precise gaps is more useful than a polite high one.

## Read first
1. `support/architecture-review/game-test-brief.md`: the full brief. The sections "Read first", "Write exactly one
   file", "Check it" (at the end) define the file; the "Re-run on v0.6" to "Re-run on v1.1" sections describe links,
   reactions, content triggers, scenarios, waits, `send` steps, `expect`/`expectState` and the tuning pass. They are
   written as changes to an existing file; for you they describe what a complete file contains.
2. `public/data/architecture/core.json` (v1.1.0-draft): the model. Read `presets`, `modules`, `systems`, `data`,
   `commands`, `events`, `strategies`, `linkFormat`, `ports`, `capabilities`, `roles`, `homes`.
3. `public/js/architecture/check.js` (and `expr.js`): how a game file is read, checked and its scenarios replayed.
4. Two existing game files as templates, picking the closest in shape to yours, for example
   `public/data/architecture/tests/hades.json` and `tetris.json`. Copy their structure, not their content.

## Write exactly one file: `public/data/architecture/tests/<id>.json`
Do not edit any other file (not the model, the checker, the pages, `index.json` or another game). Do not run
`--all` with either tool: other agents are writing other games at the same time. Never commit or push.

The file has everything a v1.1 game file has: id, name, type, preset, engine, players, summary, modules, strategies,
ruleSettings, lifetimes, needs, tags, links, scenarios (at least 5, covering the genre-defining mechanics, each
passing), content, mapping, extensions, engineLayout, review, checker (written by `--write`), tuning (every content
table tuned), tuningNote and tuningGaps. There is no `previous` or `history` for a new game; leave them out.

Add these fields:
- `"round": 2`
- `"laidOutBy": { "model": "<exact model id>", "via": "<how it was run>" }` (for example
  `{ "model": "Claude", "via": "Claude Code subagent" }`).
- In `review`, besides score, fitPercent, verdict, summary, strengths, gaps, recommendations:
  - `extensions`: the number of extensions.
  - `genrePattern`: an object for the owner's later work on the guide's questions (matching settings to game types):
    - `genre`: the genre in a few words.
    - `signatureMechanics`: the 3-6 mechanics that define the genre.
    - `modulesThatMatter`: the modules and strategies that carry those mechanics.
    - `questionsThatWouldPickThis`: plain-language questions a game-design guide could ask a beginner whose answers
      would select these modules, strategies and settings (for example "Do players take turns or act at the same
      time?", "Does the world keep going while you are offline?"). 4-8 questions.
    - `missingSettings`: settings this genre needs that the model has no place for.

## Engine notes
- `ue`: Unreal Engine 5 (GAS, Mass, StateTree, Chaos, Iris/replication where they fit).
- `unity`: Unity 6 (ScriptableObjects, DOTS/Entities where crowds need it, Netcode for GameObjects/Entities).
- `godot`: Godot 4 (scenes, nodes, Resources, autoload singletons, MultiplayerSynchronizer).
- `uefn`: UEFN with **Verse and Scene Graph** (entities and components), **not devices**: devices are likely to be
  deprecated and Scene Graph lines up with UE6. Where only a device can do something today, say so in `gaps`.

## Check it
- `node tools/arch-check.mjs public/data/architecture/tests/<id>.json` until 0 errors and every scenario passes;
  the last run must add `--write`.
- `node tools/arch-tuning.mjs <id>` must report 0 problems and every content table tuned.
- Fix your own mistakes. Where an error or a refused scenario is a real limit of the model, keep it out of the
  scenario (or use an extension) and record it in `gaps`, naming the scenario or mechanic that shows it.

## Reply
Under 200 words: score, fit %, verdict, extensions, checker counts (errors, warnings, scenarios passed), the three
most important gaps, and the genre's two most useful guide questions.
