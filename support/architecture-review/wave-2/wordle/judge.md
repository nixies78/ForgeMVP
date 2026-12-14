# Wordle: judge's report (wave 2)

**Better layout: Gemini, by a hair: 27/35 to Haiku's 26/35.** Both check clean (0 errors, 5/5 pass, all tuned). Each lays out half the game.

**Haiku lays out the puzzle.** Its board extension checks the word list and the six-row limit, and colours each letter with a forEach over letter lists.
- Its repeated-letter shortcut gives EERIE a wrong yellow E. A two-pass step works in v1.2, so that is the layout's fault.
- It never runs a day. Outcome keeps its match lifetime, so a second puzzle is refused until restart. The Board is not saved, so quitting gives six fresh tries.

**Gemini lays out the day.** It has a real-world reset, daily lifetimes, saved stats, max streak and guess distribution. It found the deepest model gap: mystery never draws a new secret, so after a reset the day cannot be won.
- It wrongly decided colours cannot be expressed, so EvaluateGuess only appends a string.
- SubmitGuess accepts ZZZZZ.
- It claims SaveNow is proven, but SaveNow has no effect.

## Top disagreements
- **Colours:** Haiku is right; v1.2 can even do the exact repeated-letter rule.
- **Time:** resets (Gemini), not calendar.
- **Save:** anytime (Gemini); Wordle keeps the day's board.

## What both missed (shown in throwaway scenarios)
- **Resets are not at midnight.** They run 24 hours after StartResets (endsAt 91000, not 86400).
- **Daily data is never saved.** The checker requires serializable owners only for 'saved' data, and mystery is not serializable, so a quit loses the day's guesses and secret.
- **A reset can wipe saved stats.** If it fires before the Players row exists, saved per-player tallies count as daily and are deleted.
- **Letters are not tied to the word.** Word CRANE sent with letters TRACE wins, because expressions cannot split a string.
- **Missed days never break the streak.** A layout miss: a ScopeEnded link fixes it in v1.2.

## Merged verdict
**5/10, 50% fit, strains.** The puzzle core fits with about 5 extensions. Wordle's daily identity does not:
- no draw and no day-keyed answer
- no midnight anchor
- no save rule for daily data
- resets need a backend

16 verified gaps. 5 found by the judge alone (3 in the miss pass, 2 in the core-system probe). No claim was wholly false; 5 were partly true.
