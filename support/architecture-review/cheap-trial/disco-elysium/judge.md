# Disco Elysium: judge's verdict (cheap-model trial)

**Better layout: Gemini (28/35) over Haiku (25/35).** Both pass the checker with 0 errors and 0 extensions, and every
scenario passes (Haiku 10 of 10, Gemini 6 of 6). Every content table is tuned (14 of 14 and 19 of 19).

**Why Gemini wins.** It covers more of the game with what the model already has. The thought cabinet runs on `queues`,
advanced by `TimeAdvanced`, with a research penalty and an internalised bonus that revert. Clothing uses
`SetItemState` plus reverting effects, and copotypes and Kim use tallies and affinity. No scenario step is opaque.
Its best find is a real core.json bug: `Enqueue` only writes `QueueProgress.cost` when the queue is empty, but it
tests that after inserting the item. I removed `front: true` from its scenario 3: the thought then finished after one
15-minute line and the scenario failed. Gemini also loses points: it calls passive checks native when it sends them by
hand, lists a narrative clock as a missing setting although `time: narrative` exists, and has no scenario for losing.

**Why Haiku loses.** It put the signature thought cabinet on the inert `research` module, handed in
`ResearchCompleted`, and called the mechanic unmodellable. Its gap writing is still sharp and mostly true: voices
overwrite the one conversation, passive checks never fire, objectives never complete, and the hidden answer cannot be
saved.

## Top disagreements
- **Thought cabinet:** research (Haiku, "cannot") or queues (Gemini, works). Gemini is right.
- **Passive checks:** "not modelled" (Haiku) or "native" (Gemini). Nothing fires them. Gemini's `dice: 0` plus a send
  from the dialogue line works around that, but the model does not do it for you.
- **Fit:** Haiku gave 6/60, Gemini 8/85.

## What both missed (judge-found)
- **Locked checks can still be chosen.** `ChooseLine` does not test the check, so choosing a locked white or red
  check still spends the minutes and moves the conversation on. Both layouts' retry scenarios show the `AdvanceTime`
  before the refused `RollCheck`.
- **No pass/fail lines on a choice.** Both layouts had to write `CheckRolled` to `StartDialogue` links by hand.
- **Gemini's own scenario 2 shows the overwrite.** Its passive-check line replaces the Kim conversation, the same
  fault Haiku reported for voices.

## Merged verdict: 7/10, 70%, fits with strains
There are 16 verified gaps, 2 of them judge-found. Three are high:
- the `Enqueue` cost bug
- one conversation per player, so voices cannot speak over it
- dialogue conditions and `choice.if` are not enforced

Nothing else needs an extension. The one mechanic that does is a voice that speaks over an open conversation.

I checked 20 claims: 2 false (both Gemini), 5 partly true, and the rest true.
