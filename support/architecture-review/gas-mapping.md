# Forge architecture vs Unreal's Gameplay Ability System (GAS) - my own mapping

GAS pieces: AbilitySystemComponent (ASC, per actor), AttributeSet (numeric attributes, base+current),
GameplayEffect (data asset that modifies attributes: instant / duration / infinite, stacking, periodic,
grants tags), GameplayAbility (an action with cost, cooldown, tag requirements; activated, can be
predicted), AbilityTask (async steps inside an ability: wait input, wait montage, wait target),
GameplayTags (hierarchical names used for state, requirements, blocking, event routing),
GameplayCue (cosmetic reaction keyed by tag: VFX/SFX, never gameplay), GameplayEvent (tag + payload sent
to an ASC), prediction keys (client runs ahead, server confirms or rolls back).

| Forge item | GAS equivalent | Fit |
|---|---|---|
| health (HealthState, Damageable) | Health attribute + Damage meta-attribute, damage as a GameplayEffect | GAS generalises it: health is one attribute of many |
| economy Wallet | Gold attribute, or not GAS at all (economy usually lives outside GAS) | Partial |
| combat (weapon rows) | GameplayAbility per weapon/attack + GameplayEffect for damage | Forge's "row with damage/range/rate" is too thin for abilities with phases |
| hazards | GameplayEffect applied on overlap (periodic damage) | Good fit |
| pickups / power-ups | GameplayEffect (duration buff) + tag grant | Forge has no buffs/status at all - gap |
| progression unlocks | Granting abilities / effects / tags | Fits |
| feedback + audio listening to events | GameplayCues keyed by tag | Very close; cues are the same idea |
| bus events | GameplayEvents + tag-based delegates | Close, but GAS routes per actor (ASC), not one global bus |
| Strategies (score/win rules) | No GAS equivalent; game-mode logic | Outside GAS |
| flow / MatchState | GameMode/GameState, not GAS | Outside GAS |
| AgentState | StateTree / Behaviour Tree, not GAS (AI activates abilities) | Outside GAS |
| (missing) status effects, buffs, cooldowns, costs, stacking | GameplayEffect | Gap in Forge |
| (missing) tags / state flags (stunned, invisible, carrying flag) | GameplayTags | Gap in Forge |
| (missing) prediction | Prediction keys | Gap: Forge has no client/server notion |

Conclusion to test against the reviewers: the parts of Forge that are about *numbers on things changing*
(health, shields, stamina, ammo, speed, buffs, damage over time, hazards, power-ups, upgrades) are one
pattern in GAS: attributes changed by effects, gated by tags, shown by cues. Forge models them as separate
bespoke systems. Game-flow, scoring, win rules, teams, spawning, levels, save and AI are outside GAS in
Unreal too, so they stay as they are.
