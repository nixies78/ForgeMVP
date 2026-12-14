# The guide's design questions, v2 (2026-12-14, not committed)

The questions from `question-breakdown.md` are now data that a program reads, rewritten with what the two 20-game waves
found. Each answer says what it switches on in the game architecture model (v1.3), and which settings the design
document and the tech spec must spell out. A fit test answers the questions as each of the 61 laid-out games and
compares the result with that game's layout.

## Files

| File | What it is |
|---|---|
| `public/data/architecture/questions.json` | The questions, the genre packs, the spec settings and the rules that work out the network model |
| `public/js/architecture/questions.js` | `resolve(answers)` returns the plan; also the next question, the pack ranking and a data check |
| `public/data/architecture/question-answers.json` | How someone describing each of the 61 games would answer the basic and shape questions (written by hand) |
| `tools/questions-fit.mjs` | The fit test; `--write` updates `questions-fit.md` |
| `tests/questions.test.mjs` | 13 tests, now part of `npm test` |
| `public/architecture-questions.html` | A page to try it: answer one question at a time, or load a game, and see the plan |

## How it is shaped

The order follows the breakdown's stages. A question is skipped when an earlier answer settles it, and anything left
unanswered takes the usual answer, so a beginner can stop at any point.

1. **The basics (17 questions):** players, sides, view, camera, platform, controls, session length, how it is won,
   what happens on a fail, saving, world lifetime, what carries over, difficulty and business model. Phone and VR
   games get one follow-up each.
2. **The shape (8 questions):** how time moves (and who moves when, and whether you can pause), what the world is
   made of, whether it is built by hand or by the game, what players mostly do, what they control and how they move.
3. **The kind of game:** the 23 genre packs are ranked from the basic and shape answers. The top three are shown with
   a "none of these" option. Each pack has its own 1 or 2 questions, a feel question that sets its starting numbers,
   and a list of what the model can't do yet for that kind of game.
4. **What is in it (35 questions):** one question per system, asked only when it is still open. Examples are enemies,
   health, powers, how attacks land, items, money, making things, building, growth, cards, characters, tasks, points,
   rounds and ties, ranked play, chat, vision, vehicles and days and weather.
5. **How it feels:** the pack's feel question, such as forgiving or strict, or short or long. These set the numbers,
   so a beginner is never asked for milliseconds.

The network model is never asked. It is worked out from the answers: rollback for fighting games, lockstep for huge
simulations and 1v1 army games, prediction for fast aiming, physics and vehicles, and the server running the game for
everything else.

## What changed from the breakdown

- **23 spec settings for what the waves found missing.** 364 "missing setting" notes from the 61 games boil down to
  these: failing, save strictness, difficulty, world shape, how levels are made, pause and speed, what the player
  controls, how hits land, match structure, ties, grouping, ranked play, business model, real-world clock, placement,
  crowd size, hidden information, equipment limits, enemy respawn, scaling with players, orientation, VR play space and
  location. Every one is answered by a question and names the games that asked for it. All 61 games get at least one.
  They go into the design document and the spec now. They are candidates for `core.json` gameSettings in v1.4; the
  model was not changed.
- **Failing became a core question.** It was the most-reported gap: drop your money where you fell, room restart,
  checkpoint, lives, knocked down and revived, out for the round, reload, or start the run again.
- **Shape questions grew.** World shape now covers a connected map you come back to, a hub that launches missions,
  provinces, a block world and scenes with different rules. "Made by hand or by the game" is its own question, with
  daily puzzles.
- **What the player controls** is new: one character, a party, a squad, an army, a team you switch through, a
  household, a dynasty, possession, a manager with no body, or pieces on a board.
- **Packs went from 18 to 23**, and every one of the 61 games belongs to exactly one.

## Results (`questions-fit.md`)

| Measure | Result |
|---|---|
| Games | 61 (21 round files, 40 wave games) |
| The game's own pack ranked first, from the basic and shape answers alone | 55 |
| The game's own pack in the top three shown | 61 |
| Modules picked, of each layout's | 98% |
| Picked modules that are in the layout | 90% |
| Strategies picked | 85% |
| Catalogue settings that land on the game's value | 99% |

**How to read it.** The pack ranking is the honest number, because it uses only hand-written answers. The module,
strategy and settings numbers fill the other questions with the best-matching answer. So they show that the questions
can express each game, not that a beginner would get there.

The six games whose pack comes second are real hybrids:
- Slay the Spire and Clash Royale: card game or roguelike, card game or RTS.
- Baldur's Gate 3 and Undertale: story RPG or action RPG.
- Hitman 3: stealth or puzzle.
- Papers, Please: puzzle or board puzzle.

Most of the strategy misses are `win-any` and `win-conditions`, which layouts use as catch-alls where the hand answers
name a specific rule.

## Not done yet

- **The live guide still asks the old route** (`public/js/route/`). This is the question set and engine, not the guide
  screens. Swapping it in changes the guide's flow for every user, so it is a separate step.
- **Packs ask 1 or 2 questions each.** The breakdown listed 4 to 8 per genre. The rest are still in each game's
  `genrePattern.questionsThatWouldPickThis`, and the build pilot will show which ones a GDD really needs.
- **Feel numbers are starting points, not measured.** The build loop is meant to refine them.
- **Spec settings into the model:** decide which ones become `gameSettings` in v1.4. Failing, save strictness,
  difficulty, world shape and match structure are the strongest candidates.
