# Vampire Survivors: wave 1 judgement

**Better layout: Gemini (26/35), ahead of Haiku (24/35).** Merged verdict: **5/10, 55% fit, strains**, with no extensions in either file.

## Why Gemini wins
Gemini's six scenarios run as real chains, with waits, refusals and state checks. They prove auto-fire on a repeating timer, the cooldown refusal, a rank-up, revive at half health, the shop refusing a purchase when gold runs short, and the 30-minute timer win. Every gap it claims holds up when checked. Two of them are deep: ability triggers can't react to the holder's own kills, and offers have no rank-up reaction.

Its score of 8/80 "fits" is too generous, though. It also says timers pause during level-ups, but nothing in the file pauses them. It has no contact damage and no chase. Waves only advance when cleared, and the player is never spawned.

Haiku covers more of the moment-to-moment feel: nearest-enemy aim, contact damage with an invulnerability tag, chase, a pause on level-up, and waves on a timer. But its scenarios are hollow in places:
- Both auto-fire scenarios pass while ActivateAbility is refused.
- Its gem pickup command is refused.
- Nothing ever fills the lives pool, so the run can't be lost.
- "The last wave is not sent again" actually expects the Reaper wave to be sent again.

Three of Haiku's gaps are false: flat XP, no stage pick, and waves stopping at six.

## Top disagreements
- **Wave pacing:** on a timer (Haiku) or on clear (Gemini). Time is right for this game.
- **The win:** clear the Reaper's wave (Haiku) or survive 1800 s (Gemini). Gemini is right.
- **Level-up pause:** Haiku built it; Gemini only claims it.
- **XP curve:** Haiku calls it a model gap; Gemini shows a tally and a link already do it.

## What both missed (checked with throwaway scenarios)
- **Weapon rank and survivor stats change nothing.** A whip ranked up 7 times, with Might set, still deals 10 damage and keeps its 1.35 s timer.
- **Starting weapons never fire.** `startAbilities` emits no AbilityGranted, so the auto-fire timer never starts.
- **MakeOffer ignores `requires` and `unique`.** It can't stop offering maxed weapons, cap the weapon slots, or set up evolutions.
- **A held weapon offered again is silently swallowed.** GrantAbility keeps the old level and emits nothing.
- **A lives pool that was never set swallows a death.** No LivesOut is sent, and GameRules.lives is read by nothing.
- **Pickups have no position and no touch path in the model.** PickUpItem refuses them.
- **Enemy stats are copied once at spawn.** Nothing scales them by time or Curse.
- **Kill credit can go to the projectile.** Died.by names the bolt when the bolt is the effect's source.

Both layouts also missed local co-op.

## Merged score
5/10, 55%. The run shell fits well: timers, offers, lives and revive, the timer win, gold kept across runs, the shop and best records. The genre's core does not fit yet: scaling, starting kit, offer eligibility, spawn placement, pickups and the magnet, plus Godot crowds.
