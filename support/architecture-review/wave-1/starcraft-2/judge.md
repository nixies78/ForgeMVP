# StarCraft II: wave-1 judgement

**Better layout: Haiku, narrowly (27/35 against Gemini's 25/35).** Both have 0 errors, all 6 scenarios pass and all 14 content tables are tuned.

**Why Haiku.** Its scenarios run their chains the way the game would. Production advances on a real timer, and attacks start from `ActivateAbility`. Its gaps are accurate and go deep: armour is a percent cut, not flat; there are no power or tech requirements; `AbilityDefs.effects` are never applied; objectives never complete by themselves; `Enqueue` spends nothing. Its 5/55 matches what checking shows. Its weak points:
- Coverage is thin: no scenario for fog, supply or caster abilities.
- Its research link can never fire.
- The match is won by making each Nexus the player's "controlled body", which ends the game on the first Nexus lost.

Gemini covers more ground: fog, supply, Stimpack, Blink, Chrono Boost, cancelling a queue, and the right structure-elimination win. But:
- Nothing advances production over time.
- Chrono Boost is an instant +10 progress.
- Hits are injected as events instead of coming from attacks.
- Its selection extension never writes control groups.
- It rates the fit 7/72 while calling percent armour a strength (it set Stalker armour to 20).

**Top disagreements**
- **Armour.** Haiku is right: `resistedBy` is a percent cut.
- **Fog.** Haiku's "no per-unit sight" is false, and so is Gemini's "fits well". See the first item below.
- **Research.** Gemini is right: `QueueResearch` and `FeedResearch` have no effects.
- **Win rule.** Gemini's `win-conditions` over Structures matches SC2. `win-last-team` does not.
- **Saving.** Gemini's "none / anytime" is right. Haiku's "checkpoint" is not.

**What both missed** (shown by throwaway scenarios kept outside the repo)
1. `RevealCells` replaces `Visibility.seen`, so each unit's reveal wipes the others' sight, and expressions cannot union a list. Multi-unit fog of war is broken.
2. `Interact` keeps one timer per *player*, so a second worker starting to mine cancels the first.
3. `win-last-team` reads `Players.entityId`, one body per player. A player who still has a Gateway loses when their Nexus dies.
4. `ActivateAbility` ignores `AbilityDefs.targets` and the target's state. Harvesting an empty patch still pays.
5. Upgrades are fixed at spawn. `SetModifier` has no effect, and there is no player-wide modifier.
6. There is no match command log for replays. `RecordInput` is a 30-input fighting-game buffer.
7. The dry run cannot prove the real-time core: no reaction turns an attack into a hit, and there is no pathing, range, determinism or income rate.

I also found that `SetRallyPoint` has no effect, so units from a production building cannot be sent to a rally point.

**Merged verdict: 5/10, 52% fit, "strains".** v1.2 has the RTS skeleton: lockstep, footprints, queues, shields, energy abilities, explored terrain, and both the 1v1 and campaign win rules. It fails at the genre core:
- Production is not paid for and not gated by supply, tech or power.
- The research module does nothing.
- Fog of war breaks with more than one unit.
- Many workers cannot mine at once.
- There is no selection, control group, rally point or replay log.

In total there are 20 verified gaps: 8 with a judge part (1 found while checking claims, 7 from the miss pass) and 2 false claims caught.
