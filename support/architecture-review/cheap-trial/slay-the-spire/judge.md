# Slay the Spire: judge's verdict (cheap-model trial)

**Better layout: Haiku (30/35) over Gemini (26/35).** I re-ran both through the checker and the tuning tool. Both
have 0 errors and 0 extensions, every scenario passes (Haiku 7, Gemini 6) and every content table is tuned
(15 and 21).

Gemini covers more of the game. Its scenarios include the Neow dialogue, powers and exhaust through content
triggers, potions, a Fairy in a Bottle revive, a shop purchase with a refusal, enemy intents set by SetAiGoal and
a scored boss win. But its review says the model does things it does not do. It calls PlayCard's energy spending
native, when its own `card-spend-energy` link does it. It says the run map is generated from a seed, when its
scenario writes the map into the starting state. It worked around these faults without recording them as gaps,
and it scores the fit 7/10, 78%, "fits".

Haiku drives less (no shop, potions, powers or multi-enemy fights), but it records the faults that matter:
- PlayCard does not pay the cost or apply the card's effects.
- GenerateRunMap builds nothing.
- UpgradeCard, RemoveCard, Sell and SetModifier do nothing.
- Module links ship without the values their commands need.

Its 6/10, 60%, "strains" matches the evidence.

## Top disagreements
1. **Does PlayCard spend energy?** Haiku says no; Gemini says yes. Haiku is right: core.json's PlayCard only
   moves the card between piles.
2. **Is the run map generated?** Haiku is right again: GenerateRunMap copies whatever nodes are already there.
3. **Multi-enemy turns:** Haiku says only one enemy can take turns, because StartTurns replaces the whole order.
   Gemini's single "world" turn that walks every enemy works, so this is only a low-severity gap.
4. **Upgrades:** the gap is UpgradeCard's missing effect. Keeping upgraded cards as separate rows linked by
   `upgradesTo` is how the model is designed.

## What both missed (judge-found)
- **ShuffleDeck never shuffles.** It and the reshuffle inside DrawCards only join lists, though expr.js has
  `shuffle()`. A deckbuilder's draw order is therefore never random.
- **`CardDefs.retain`, `ethereal` and `innate` are unused.** DiscardHand discards the whole hand.
- **There is no hand-size limit.**

## False claims caught
- Gemini: seeded run-map generation is false.
- Gemini: native PlayCard energy spending is only partly true (the refusal is native, the spending is not).
- Haiku: "event rooms are not modelled" is false. The dialogue module can carry them, and Gemini's Neow uses it.

## Merged verdict: 6/10, 58%, strains
The model owns the plumbing:
- piles and the energy refusal
- block soaking damage
- player-then-world turns with RoundSettling
- the kill and death chains
- relic, power and potion triggers
- rewards, the shop and the win rules

The parts that give the genre its identity are links the game file must write, or they are missing:
- paying for and resolving cards
- Strength, Vulnerable and Weak
- effects that last a number of turns
- shuffling
- map generation
- upgrades, card removal and ascension

The merged review has 20 verified gaps: 6 high, 6 medium, 8 low. No extension is truly needed.
