# Football Manager: judge's report (wave 2)

**Better layout: Haiku, 27/35 to Gemini's 23/35.** Both check clean: 0 errors, all scenarios pass, all tables tuned. Haiku: 7 scenarios, no extensions. Gemini: 5 scenarios, 18 extensions.

**Gemini** covers more: a bid, sign and release flow, a draw, training with a lasting +1, a press conference feeding board mood, goal zones on a match timer. But:
- Its scenarios hand in the goals, so ratings never decide a match.
- Wages are never paid and fixtures are never scheduled.
- Per-club tallies could replace much of its league extension.
- One false claim: each attribute has its own range, so 1-20 and 0-100 ratings mix freely.
- Its 7/10 is too high.

**Haiku** uses only the model, ties goals to finishing, makes no false claims, and finds a real fault: a check can be rolled once per player, ever. Weak spots:
- Two scenarios only prove a refusal.
- Its "weekly" wage is charged daily.
- Fitness sits on the club, not the players.

## Top disagreements
- **Match:** turns of possession (Haiku) or a real-time ball and zones (Gemini). Gemini is closer to the game, but neither is driven by ratings, and v1.2 has no such rule.
- **Transfers and table:** both overstate. Squad lists can move players and tallies can hold a table. Contracts, wages and dated fixtures are the real gaps.

## What both missed (shown in throwaway scenarios)
- A second season cannot end: the outcome is set once per session.
- Tactics, league points and injury timers cannot be saved.
- Injuries count game seconds, which the calendar never moves.
- A multi-day skip announces one day, so wages and training run once.
- The training queue loses an item's cost unless it goes in front, so a 3-day drill takes one day.
- An unpaid wage is silently skipped: no debt, nothing reacts.
- Every chance in a scenario uses one random value, so both sides score on the same draw.

## Merged verdict
**4/10, 45% fit, strains.** The hub fits: formations, calendar, budget, queues, objectives, dialogue and mood. The genre's pillars break: contracts, fixtures, multi-season careers, saving, calendar-length injuries, and a match engine driven by ratings.

17 verified gaps. 10 involve the judge; 8 were found by the judge alone (4 in the miss pass, 4 in the core-system probe). One false claim caught (Gemini, attribute ranges).
