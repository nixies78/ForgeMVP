# Win condition: what was built and what to check (2026-12-06)

Built from `support/win-condition-proposal.md`, with the proposal's recommendations used for every open question.

## Decisions taken (change any of them and say so)
- One page, pick one, after Controls and before How it plays. How it plays gets a 7th card, "How you win".
- 17 choices in 5 groups, laid out like the tone page. "No win, it goes on forever" is always offered.
- Narrowed by players, session and world: one player and co-op hide the beat-the-others choices. "As long as you like" makes No win the best guess.
- Tycoon's "How does a player win?" question is retired. Old answers carry over: goal -> reach the target, time limit -> most points, endless -> no win. Saved games and links from before carry over the same way.
- The document's Rules table has a Win row (called "How it ends" for no win) with the choice's wording, plus a clock sentence for timed ones. The Lose row is hidden for no win.
- Each of the 97 types has a best guess and a list of what suits it (`public/data/library/win-conditions.json`, drafted, not reviewed).
- The AI chat is told the allowed wins and refuses one that does not suit the type.
- "What happens when a player fails?" is not built (a later question, as the proposal said).

## To check
- The per-type best guesses and lists are drafted. Skim the 97 rows in the proposal table against `win-conditions.json`.
- Seventeen icons (`choice-icons/shape/s-win-*`) were generated; look at them on the How it plays list.

## Pictures
See the image log in `support/look-review.md`.
