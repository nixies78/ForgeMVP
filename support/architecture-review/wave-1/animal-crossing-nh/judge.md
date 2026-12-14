# Animal Crossing: New Horizons: wave 1 judgement

**Better layout: Gemini, narrowly (27/35 against Haiku's 26/35).** Both have 0 errors, every scenario passes and every content table is tuned. Gemini's 1 warning is the Godot hidden-info port on ChatLog.

**Gemini** laid out the game New Horizons really is, with no extensions:
- a real-clock daily reset
- DIY crafting that feeds a Nook Miles objective and its payout
- museum donations into shared unlocks
- the shop and a house upgrade
- fruit and stamina
- visits with mail

Several of its gaps are deep and true: shop stock is never counted, Craft ignores recipe unlocks, and pockets have no size limit. But it missed seasons completely. Its "5:00 AM reset" really fires 24 hours after the session starts. Its mail scenario creates 1000 bells and 5 nuggets out of nothing, and it did not notice. Scoring 8/10 and "fits" is too high.

**Haiku** was the more accurate reviewer: every gap it lists is true (seasons never change, Sell does nothing, gift limits are not enforced, a multi-day jump gives one DayStarted). But its main day loop, where the day ends when every player sleeps, belongs to Stardew Valley, not New Horizons. It also leaves out crafting, the museum and Nook Miles, and its turnip-market extension is never driven by a link or scenario.

## Top disagreements
- **How the day ends:** Haiku has players sleep, Gemini has a 5 AM real-clock reset. Gemini matches the game, but the model cannot anchor the reset to a clock hour.
- **Fit:** Haiku says 5/58%, Gemini 8/85%. My verdict is 5/60%, "strains".
- **Gift tastes:** Gemini calls this a model gap. Haiku shows a link already does it, so it is a low convenience gap only.

## What both missed (each shown with a throwaway scenario)
- **No wall-clock time.** Offline time uses `realNow`, which restarts every session, while `lastSeen` is saved. After a relaunch the time away comes out negative and the calendar moves backwards.
- **Mail creates items and money.** `SendMail` takes nothing from the sender.
- **Friendship never moves up a level.** `Affinity.level` is never set, and `todayCount` never clears.
- **Time of day does not move in a dry run.** Waiting does not advance it, so time-of-day behaviour cannot be proven.
- **Two kinds of "day" are never linked.** The calendar's `day` scope and the resets' `daily` scope are separate.
- **Placed furniture is not respawned when a save loads.**

## Merged verdict: 5/10, 60%, strains
v1.2 handles the island's everyday actions well. It strains on time, which is what defines this genre: there is no clock hour or date, seasons never change, and catch-up after time away is broken. The economy is only half there: Sell does nothing, stock is never counted, mail creates money and pockets have no limit.

I verified 23 gaps: 7 found only by the judge, 6 of them in the miss pass. Of the claims I checked, 1 was false (Godot `homes.location`) and 9 were only partly true.
