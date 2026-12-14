# Genre-pattern pass on the original ten games (2026-12-13)

The owner's goal: a guide that asks a beginner the design questions needed to produce a really good game design
document and technical spec for pretty much any game. The ten original games (Tetris, Celeste, Hades, Slay the
Spire, Stardew Valley, Factorio, Among Us, Rocket League, Kingdom Rush, Phasmophobia) are already laid out on model
v1.1. A second thread is laying out ten new games and records a `review.genrePattern` in each
(see `new-games-brief.md`). This pass gives the original ten the same genre pattern, plus a closer look at which
questions are unique to the game and which are shared, so all twenty can be compiled into one question breakdown.

## Read first
1. `public/data/architecture/tests/<id>.json`: your game. Read `modules`, `strategies`, `ruleSettings`, `needs`,
   `tags`, `extensions`, `content` (table names and a few rows), `review` (gaps, recommendations) and `tuningGaps`.
2. `public/data/architecture/core.json` (v1.1.0-draft): look up `modules`, `strategies`, `presets` and the rule
   settings your game uses, so every id you name is real.
3. `new-games-brief.md` section "Add these fields" > `genrePattern`: copy that format exactly.

## Write exactly one file: `support/architecture-review/genre-patterns/<id>.json`
Do not edit any other file. In particular do not edit the game file, `core.json`, the checker or the pages.
Never commit or push.

```json
{
  "id": "<game id>",
  "name": "<game name>",
  "pass": "genre-pattern",
  "basedOn": "public/data/architecture/tests/<id>.json (model v1.1)",
  "laidOutBy": { "model": "<exact model id>", "via": "<how it was run>" },
  "genrePattern": {
    "genre": "a few words",
    "signatureMechanics": ["3-6 mechanics that define the genre"],
    "modulesThatMatter": ["module and strategy ids from core.json that carry them, e.g. \"turns\", \"cards\", \"economy\""],
    "questionsThatWouldPickThis": ["4-8 plain-language beginner questions whose answers select these modules, strategies and settings"],
    "missingSettings": ["settings this genre needs that the model has no place for"]
  },
  "questions": [
    {
      "q": "plain-language question a beginner can answer",
      "answers": ["2-5 example answers, one of them this game's"],
      "thisGame": "this game's answer",
      "kind": "core | module | genre | unique",
      "picks": ["module / strategy / ruleSetting ids this answer switches on or sets, from core.json"],
      "feedsSpec": true,
      "specSection": "which part of the technical spec it fills, e.g. 'Systems: movement', 'Networking', 'Save data', 'Content tables', 'Tuning'",
      "dependsOn": "the earlier question (by its q text) that must be answered first, or null"
    }
  ],
  "uniqueToThisGame": ["questions or settings that probably only this game (or a narrow family) needs, and why"],
  "sharedWith": ["other games of the twenty this game shares most questions with, and which ones"],
  "notes": "anything the compiler should know, max 3 sentences"
}
```

`questions`: 10-16 entries. Kinds:
- `core`: every game needs it (players, camera/view, win/lose, session length, platform...).
- `module`: its answer switches a model module on or off.
- `genre`: it only makes sense once a genre family is chosen (deckbuilders, factory games...).
- `unique`: only this game or a very narrow family needs it.

Write the questions for a beginner who has never written a design doc: no jargon, no engine words, one idea per
question. A question feeds the spec (`feedsSpec: true`) when its answer changes systems, data, networking, saving,
content tables or tuning; questions that only change look and feel do not (art comes later). Order the list the way
a guide would ask it: core first, then module, then genre, then unique, each after what it depends on.

Every id in `modulesThatMatter` and `picks` must exist in `core.json` (`modules`, `strategies`, or a rule setting).
Check with node before you finish, for example:
`node -e "const c=require('./public/data/architecture/core.json'); ..."`. Name anything without an id in
`missingSettings` instead.

## Outside models
Where your instructions name an outside model, that model writes the content: build it a prompt that contains this
brief's file format and a condensed digest of the game file (modules, strategies, ruleSettings, extensions, review
gaps, content table names) and the list of real module and strategy ids, send it through the Hodor connector's GenMedia
text tool, and save its answer. Your own job is only to make the JSON valid and to replace ids that do not exist in
core.json with the nearest real id (or move them to `missingSettings`); list each such correction in `notes`. Set
`laidOutBy.model` to the outside model, `via` to "GenMedia via Hodor, checked by a Claude subagent".

## Reply
Under 120 words: the genre, the two most useful guide questions, the unique questions, and any id you had to fix.
