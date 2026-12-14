# Crusader Kings III: judge's note (wave 2)

**Better layout: Gemini, narrowly (27 to 26 of 35).** Both check clean: 0 errors, every scenario passes, every
table tuned.

**Gemini** covers more of the game: a pausable real-time calendar, build and scheme queues, events with checks,
wars, titles and an end date. Its titles and wars extensions are justified, and all its gaps hold up. But it lists
many modules that no scenario uses, and it sets every lifetime to match in a save-anytime game. Its succession
scenario passes even though the second death hands the player the dead Robert. Its 7/10 is too generous.

**Haiku** is cleaner, with no extensions and a correctly adjusted vitals link. But time moves only through dialogue,
there are no wars, and titles are flags. Its succession breaks after one generation: when I replayed heir#1's death,
no new heir came and opinion still went to the dead "ruler". Three of its six gaps are only partly true.

## Top disagreements
- Score: Haiku 6/55, Gemini 7/68. Mine is 4/45.
- Titles: flags (Haiku) or an extension (Gemini). The model has no titles table, so the extension is right.
- Time: calendar alone (Haiku) or realtime plus calendar (Gemini). Gemini is right.

## What both missed (shown with throwaway replays)
- **Queues:** enqueuing into an empty queue drops the item's cost (a 3-day build finishes in 1). Later items keep the
  old cost, and extra progress is lost.
- **Checks:** a passed or red check is kept per player and refused for ever, so a second murder scheme cannot run.
- **Saving:** the player's current character, raised armies and the timers cannot be saved. The checker does not warn
  when a save-anytime game saves nothing.
- **Calendar:** a 3-day skip pays 1 day of income. There is no month or year.
- **Succession:** control can pass to a dead character, and the dead ruler's gold, queues and opinions do not pass
  to the heir.

## Merged verdict
**4/10, 45%, strains.** v1.2 handles the court layer. It cannot express titles, wars, kinship or a province map
without extensions, and the modules that do fit have faults in queues, checks, saving and succession. 20 verified
gaps, 10 found by the judge. No claim was false; 4 were partly true.
