# Papers, Please: wave 1 judgement

**Better layout: Gemini, narrowly (25/35 vs Haiku 24/35).** Both have 0 errors, 6/6 scenarios passing and every table tuned.

**Gemini** lays out the real game: a 300-second shift timer, approve, deny or detain, two free citations then fines, rent, food and heat in the right order, four family members, medicine, EZIC flags, arrest for debt and 31 days. Every scenario really takes effect. But 9 of its 12 extensions rebuild what mystery already does. DayRuleDefs is never read, so the verdict is just the authored `valid` flag.

**Haiku** uses the model better (mystery, queues, dialogue clue flags, one extension) and names the central gap more sharply. But its scope commands use `for: "game"`, so the encounter never clears: entrant 1b inherits 1a's answer and clues. Its scenario 2 passes only because of this. It invents a three-reprimand dismissal and says the bulletin never changes. Its quota and household-members gaps are false.

## Top disagreements
- **Inspection:** mystery (Haiku) or a custom system (Gemini). Mystery is right; neither derives the verdict.
- **Mistakes:** reprimands and dismissal (Haiku, invented) or citations and fines (Gemini, as in the game).
- **Time:** the right setting is `["calendar", "realtime"]`. Gemini's claim that it cannot be set is false.

## What both missed (shown by replay)
- **The run does not stop at game over.** After a loss the next day starts: the timer, arrivals and a new encounter run, and the death is announced after that.
- **A wrong scope `for` clears nothing**, and the checker does not warn.
- **SubmitGuess is never refused.** With no case open it is judged wrong; repeat decisions are each paid.
- **There is no debt.** An unpaid fine is refused and vanishes, and links get no event for the refusal.
- **Per-day saves cannot be proved:** SaveWorld and LoadWorld do nothing in the dry run.

Expressions can already derive a verdict (scratch rewrite); the model lacks a rules table and a command to take it.

## Merged verdict
**5/10, 55% fit: strains at its core.** The shell around the booth fits well. Papers checked against a bulletin that changes daily needs two extensions or a v1.3 change to mystery. 11 verified gaps, 5 of them found only by the judge (4 in the miss pass). 7 false claims, plus Haiku's wrong "clears the secret" link text.
