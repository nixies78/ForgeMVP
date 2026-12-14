# Fall Guys: judge's verdict (wave 1)

**Better layout: Gemini (28/35 against Haiku's 24/35).**

Both pass my checker run: 0 errors, every scenario passes, every table tuned, no extensions.

Gemini covers much more of the show: race respawn, survival, team goals, crown grab, parties and shop. It also found the deepest real fault: the level scope has no name, so nothing resets between rounds. When a named round scope does end, eliminations are wiped, because they are stored per bean.

But several of its scenarios only look right:
- The team round ends the whole show and pays a Crown to "blue".
- The last-standing final pays the Crown to bean "b1", and the winner gets the loser payout.
- Respawn goes to the literal word "checkpoint".

Yet it scores the fit at 7 and 78%.

Haiku is narrower. Falls eliminate even in races, it pays points by place, and it has no team rounds or crown. Its round-1 scenario passes but hides the end of the show: a spawned bean has no "alive" row, so the first elimination ends the show. Its gaps are good. It also makes two false claims: no points-per-knockout rule, and stuns cannot be a model state.

## Top disagreements
- **Fit:** Haiku 6 and 60%, Gemini 7 and 78%. Mine: 5 and 55%.
- **Keeping eliminated players out:** Haiku's way works only because its scopes never clear. Gemini says the fix costs round-prop cleanup. In fact per-holder lifetimes keep both (probe t3).
- **Stun:** Haiku builds it on Knock, which leaves `downed` set, so a second knock is refused (probe A). A timed effect that grants Stunned is the model's way.

## What both missed
- **Ordering:** LevelLoaded links run before the previous round clears, so a round timer started there is wiped at once.
- **Win rules are match-only:** a team round cannot use one to knock out its losers.
- **Session:** nothing eliminates a player who quits mid-show.
- **Dry-run limits:** physics, same-frame finishes and random round picks cannot be proven.
- **Consequences:** last-standing fires on the first death, and payouts go to bean or team ids.

## Merged result
**5/10, 55%, strains, 0 extensions needed.** Qualifying, carrying players between rounds and team-round losers all need hand-written links. The round boundary is fragile, and the winner has the wrong id. Merged review: 18 verified gaps.
