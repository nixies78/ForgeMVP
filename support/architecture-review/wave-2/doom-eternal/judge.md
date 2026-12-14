# Doom Eternal: judge's verdict (wave 2)

**Better layout: Gemini (27/35) over Haiku (25/35).** Both have 0 errors, all 6 scenarios pass, and every table is tuned.

**Why Gemini.** It runs most of Doom's loop through real chains: per-weapon ammo, a stagger tag, glory kill, chainsaw, flame belch and ice bomb drops, dash charges, the meat hook, a two-wave arena from LoadLevel, the final level and upgrades. It also found deep faults: spawned pickups can't be collected, abilities can't check their target, and on UE, run state sits on actors that OpenLevel destroys. It loses marks for "fits, 78%" (too kind), a game over when extra lives run out (Doom returns you to the checkpoint), invented XP, and calling a no-tokens refusal a duplicate refusal.

Haiku is honest but thin: no mobility, lives or upgrades. Two scenarios inject the Died events they claim to prove. Its stagger design breaks on a clamp. Its claim that per-weapon ammo needs a new field is false (AbilityDefs.costAttribute already does it).

**Top disagreements**
- Stagger: Haiku's separate demonHealth with atZero down means a downed demon can't be shot dead. Gemini's Staggered tag works.
- Death: Haiku revives at the checkpoint; Gemini gives extra lives, then game over. Doom does extra lives, then the checkpoint, and the model can't restore a checkpoint.
- Pickups: a replay confirms Gemini is right. PickUpItem refuses a spawned pickup, so Haiku's pickup link never fires.

**What both missed (shown by replay)**
- An attribute's maximum is set only at spawn, and no command raises it. So max health, armour and ammo upgrades can't be expressed. Without maxAttributes, a pinky spawns with max 4000.
- atZero "down, then kill" can't fire when the floor is 0: the extra damage is clamped away and nothing is announced.
- Checkpoints restore nothing (arena, ammo, demons). There is no permadeath save rule for Ultra-Nightmare.
- Game links run before system reactions, so a chainsaw kill lands before its fuel is spent.
- A level scope that is opened but never closed leaks round data into the next level, with no checker warning.

**Merged verdict: 6/10, 60%, strains.** The combat arithmetic fits: costs, armour soak, status tags, drops by kill cause, waves and the final level. Several key mechanics don't: target-gated finishers, tiered chainsaw cost, collecting pickups, dash recharge, max-raising upgrades and checkpoint restore. The merged list has 17 verified gaps (4 high).
