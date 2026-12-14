# Balatro: judge's verdict (wave 2)

**Better layout: Gemini, narrowly (26 to 25 of 35).** Both have 0 errors, all scenarios passing and all tables tuned.

- **Gemini** uses more of the model: booster packs as offers, vouchers as unlocks, the difficulty module for stakes, and x3 mult as an effect with a computed magnitude. Its gap claims are mostly true. But the deck is empty at blind 2, so the layout breaks after the first blind. It also ignores card chips (a pair of aces scores 10 chips, not 32) and its best-hand record is always 0. A fit of 62% is too high.
- **Haiku** has the more correct loop: it re-deals the run deck and counts card chips. But it never refills the hand after a play, never visits the shop, and makes two false claims (x-mult and packs).

## Top disagreements
1. **x-mult:** Gemini is right; the magnitude can be computed.
2. **Deck re-deal:** no command does it, but Haiku's forEach link works.
3. **Packs and vouchers:** Gemini is right.
4. **Save:** Haiku is right ("anytime"); Balatro continues a run mid-blind.

## What both missed (shown with scratch scenarios or the model)
- **Cards cannot be removed or enhanced:** RemoveCard and UpgradeCard have no effect. Deck changes are core play.
- **Duplicate jokers** share one slot and fire once.
- **Scaling jokers:** triggers cannot set item state, and they read a stale copy of it.
- **Shop stock is ignored:** one joker was bought twice.
- **Vouchers:** per-run rule changes have no home.
- **Run results** are wiped when the run ends.
- **No run save rule:** nothing keeps a mid-run save until the run ends, and the RNG state is not saved.
- Low-severity: "turns" durations never count down, win tests are deferred in the dry run, and attributes clamp silently.

## Merged verdict
**5/10, 50% fit, fits with extensions.**
- **What fits:** the run shell (scopes, the blind chain, economy, shop, offers, jokers as triggers, win-any).
- **What does not:** the card layer (no rank, suit or per-copy state, no poker classifier, no multi-card play, no removing cards, no duplicate or ordered jokers).

22 gaps verified; I found 10 (6 in the miss pass, 4 in the core probe). 3 false claims caught.
