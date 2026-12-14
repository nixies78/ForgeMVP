## beat-saber
frontier 7/80% ext5, 10 gaps. merged 6/65%, 11 gaps. rubric haiku 27 gemini 29 (gemini better).
F1 swing scoring = J1 FULL; F2 hand/colour = J2 FULL; F3 timeline cannot stop/JudgeHit after fail = MISS; F4 early-ignore window = MISS; F5 no song table = MISS; F6 song clock not audio DSP = PARTIAL (J7 dspTime); F7 one tempo per chart = MISS; F8 walls/holds ignored = J3+J4 FULL; F9 modifiers/SetModifier no effect = J6 PARTIAL; F10 VR pose data = J7 PARTIAL (camera only).
=> 3 full + 3 partial of 10 (~45%). Extra real gaps not in frontier: J5 Unity homes assume networked match, J8 cut arbitration, J9 no rhythm preset, J10 NJS fields, J11 float drift.
Questions: 7 of 8 match in substance (missing: authored vs generated charts). Merged has 'things to avoid (bombs/walls)' extra.
## minecraft
frontier 7/76% ext4, 17 gaps. merged 6/64%, 20 gaps (3 judge-found). rubric haiku 27 gemini 29. 2 false claims of 25.
FULL: F1 GenerateChunk no effect (J3), F6 block update limits (J10), F8 no light (J1), F9 mining not mining/no tier (J2,J6), F15 spawn point (J14), F17 Godot mapping (J13).
PARTIAL: F4 chunk ids disagree (J19 chunk size 16), F7 fluids/one-command trigger (J10), F10 drops can't land in world (J16,J18), F13 RunMachines no items/fuel (J17 fuel).
MISS: F2 no block state change, F3 Voxels no dimension key, F5 Voxels server-only so client mesher can't read (Gemini hit it as an error and worked round it), F11 PlaceStructure no voxel check, F12 SelectSlot no effect, F14 RequestSleep no refuse, F16 no survival-sandbox preset.
=> 6 full + 4 partial of 17 (~47%). Extra real: hostile spawn rules (J4), abilities don't apply effects (J5), Craft ignores where (J7), no reach checks (J8), RunMachines float drift (J9), procgen doesn't follow players (J11), AI free text (J12), atZero no DoT (J20).
Questions: 7 of 8 match (missing: grid type, tool wear).
## disco-elysium
frontier 7/72% ext14, 11 gaps. merged 7/70%, 16 gaps (2 judge-found). rubric haiku 25 gemini 28 (gemini better). 2 false claims (gemini).
FULL: F1 ChooseLine/choice.if (J3+J5), F2 check can't branch (J6), F4 passive no trigger (J4), F8 mystery not serializable (J10), F10 StartDialogue conditions/priority (J3).
PARTIAL: F6 thought cabinet (J1/J7/J13), F9 objectives counts (J8), F11 skill cap/governing attribute (J14).
MISS: F3 situational modifiers, F5 DialogueDefs.minutes, F7 dry-run critical rolls.
=> 5 full + 3 partial of 11 (~59%). Extra real: Enqueue loses QueueProgress.cost (core bug, judge reproduced), one Conversations row, XP leads nowhere, EffectDefs one attribute, no equipment slots, shop delivery to player id, Godot networked homes.
Questions: 7 of 8 match (missing: mystery and how you give the answer).
## slay-the-spire
frontier 9/95% ext2, 11 gaps. merged 6/58% strains, 20 gaps (3 judge-found). rubric haiku 30 gemini 26 (haiku better). 3 false claims (2 gemini, 1 haiku).
FULL: F1 PlayCard doesn't pay (J1), F2 GenerateRunMap (J3), F4 Strength/Vulnerable no home (J5), F8 reshuffle not shuffled (J2, judge-found), F10 Upgrade/Remove/SetModifier (J6+J7; ExitLevel not named).
MISS: F3 SpawnEntity startLoadout, F5 max fixed at spawn, F6 Kill's by names the source, F7 would-die save chain, F9 StartTurns before spawns, F11 permadeath save.
=> 5 full of 11 (~45%). Extra real: turn effects never expire (J4), no intent weights (J8), no per-turn refill rule (J9), exhaust emits no CardMoved (J10), retain/ethereal/innate unused (J11), module links ship without maps (J12), multi-enemy turns (J13), registry lifetime (J15), hand limit, inventory capacity, constant prices.
Score: big split. Frontier says 9/95 fits (with 2 extensions); merged says 6/58 strains. Several merged high gaps (J4 expiry, J5 modifiers) are in frontier as "extension needed" rather than score-lowering.
Questions: 5 of 7 frontier questions matched (missing: turns vs simultaneous, carry-over between runs).
