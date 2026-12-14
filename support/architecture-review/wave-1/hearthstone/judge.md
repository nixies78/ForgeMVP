# Hearthstone: judge's verdict (wave 1)

**Better layout: Haiku (28/35) over Gemini (25/35).** Merged score **5/10, fit 50%, strains.**

Both valid: 0 errors, all scenarios pass (Haiku 10, Gemini 5), all tuned, 0 extensions.

## Why Haiku wins
Every Haiku gap is true or partly true, and it found the deepest command faults:
- PlayCard checks the cost but never spends it.
- Targets are never checked, so Taunt can't be enforced.
- There is no board cap.
- win-last-standing names an entity as the winner.

Its 6/55 "strains" matches the replays. Its weak points:
- Discover picks from a pre-seeded offer, and every pick is also added to DeckList.
- The Coin gives no mana because its target is empty.
- A mutual kill makes p1 lose.
- Its platforms wrongly include console and web.

Gemini covered more (rope, armour, gold, quests, shop) and rightly switched off offers.grant-card, but its scenarios overclaim:
- The daily reset clears nothing, because ObjectiveState is saved.
- Fatigue fires alongside a recycled draw.
- Divine Shield stops attacks but not spells.

One gap is false (timers firing during waits). Its 7/75 "fits" is too high.

## Top disagreements
- **Divine Shield and fatigue:** both are partly expressible. The shield works only against attacks. Fatigue works only on the turn draw.
- **Discover:** Gemini is right. The reaction has to be switched off.
- **Mutual kill:** Gemini's draw condition is right.

## What both missed (scratch replays)
- **Buffs can't raise maximum health.** Only SpawnEntity sets max, so +2 health is silently clamped away.
- **The deck recycles.** Played cards go to discard and DrawCards puts them back in the draw pile, so a used Fireball comes back instead of fatigue.
- **The deck is never shuffled.** ShuffleDeck only concatenates the piles.
- **No trigger can cancel a command.** So a spell passes Divine Shield, and Counterspell can't be written.
- **Quest lifetimes are per table.** Daily and weekly quests can't each have their own reset.
- **Spell damage is credited to a card or player id**, not the hero.

## Merged
19 verified gaps: 8 involve the judge, 6 of them from the miss pass. 1 false claim.

Real extensions: target rules (Taunt/Stealth), board slots, interrupting triggers, matchmaking. The rest are v1.3 command fixes: PlayCard spending, max-raising buffs, no-reshuffle decks, a real shuffle, a hand limit, a pile on offer grants.
