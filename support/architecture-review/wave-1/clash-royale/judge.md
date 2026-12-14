# Clash Royale: judge's verdict (wave 1)

**Better layout: Gemini, narrowly (26/35 against Haiku's 25/35).**

Both files check clean when re-run: 0 errors, every scenario passes and every content table is tuned. Gemini's one
warning is Unity's partial cloud saves. In each scenario I checked that the key commands took effect, and they did.
Where a command was refused, the scenario expected that and a successful play followed.

**Why Gemini.** It drives more of the game through the model's own machinery. Card triggers spawn troops and buildings
and cast spells. Hits chain into damage, a Kill and a crown. The Dormant King Tower wakes when a princess tower falls
or when it takes damage, and a Zap stun blocks the king cannon until its timer ends. Trophies are saved tallies, and
the shop and clans are covered too. Its lifetimes match a game built on accounts.

Haiku's in-match loop is tighter and its gap list slightly more accurate. But it covers only the match, sets save to
"none", and writes links for card effects that the triggers module already handles.

**Top disagreements**
- **Card effects:** Haiku says PlayCard cannot apply them. CardDefs.triggers can. Haiku is right only that CardDefs.effects is read by nothing.
- **Elixir:** Haiku keeps it as a currency. That route needs CurrencyDefs.start and max, which no command reads. Gemini makes it an attribute, which clamps on its own, so Gemini's choice fits the model better.
- **Fit:** Haiku gave 6/65 and Gemini 7.5/78. Gemini's verdict says "fits with extensions" but it uses none.

**False claims caught: 2.** Haiku says the model does not document Scores keyed by team, but Scores.who is "a player
or team id". Gemini says there is no way to cut tower damage from spells, but EffectDefs.resistedBy does it. Gemini's
"swarm cards need repeated triggers" is mostly false too: one trigger with a forEach list spawned three units in my
replay.

**What both missed** (shown by replays in scratch files):
- **Tied overtime never ends.** win-timer starts the overtime timer, but nothing handles it running out, so the match stays undecided.
- **A spell kill can score a crown for nobody.** Kill.by is the player for a spell, and AwardPoints accepts an empty `who`. In Haiku's layout, a fireball that finishes a tower scores a crown for nobody.
- **Stats are fixed at spawn.** Only SpawnEntity sets an attribute's maximum, so card and king levels cannot reach troops or towers.
- **Crowns are not capped.** Princess plus king gives 4 crowns, not 3.
- Found while checking the claims: CurrencyDefs.start is never applied, and card type "power" silently removes a card from the cycle.

**Verified gaps: 17.** 6 involve the judge: 3 found only by me and 3 shared with a layout. 4 come from the miss pass.

**Merged score: 6.5/10, fit 70%, no extensions needed.** The in-match loop fits well. The real limits are deploy
zones, splash damage the dry run cannot resolve, untested AI, the overtime hang, and card levels and stats that are
fixed at spawn.
