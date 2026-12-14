# Hollow Knight: wave-1 judgement

**Better layout: Haiku (30/35) over Gemini (26/35).** Both pass the checker with 0 errors and every scenario passing
(8/8 and 6/6), and both have every content table tuned. Neither uses an extension.

**Why Haiku.** Its links model the game more faithfully:
- pogo is a link on Hit
- invulnerability frames are an effect that grants a tag for 1.4 s, checked by the thorns link
- a double jump is refused until the shop unlock grants it
- death revives the Knight and teleports it to the last bench

None of its gap claims is false. Four are only partly true. Its 7/70 "fits" is a little generous, and it hides
one real problem by giving a new Knight 9 masks from the start.

Gemini drives more mechanics: a Grubsong charm trigger, focus with a soul refusal, dash cooldown and charges, and
Sly's shop. But the layout has faults:
- it lists `encounters.clear-level` twice, so CompleteLevel is sent twice
- the shade spawns at the bench, not where the Knight died
- the revive leaves the Knight where it died
- kills pay no geo
- the Mothwing Cloak unlock grants no ability
- the Knight's abilities do not survive a quit

Two of its claims are false: "unlock-gated movement has no representation" and "spawning.respawn forces a new
entity". Its real finds: SetItemState has no refuse for a notch budget, and the Unity mappings assume netcode
and 3D.

## Top disagreements
- **Invulnerability frames:** Gemini says they are unmodelled. Haiku is right: the window works, and only a
  tag-based refusal of damage is missing.
- **Ability gating:** it works through ActivateAbility. Gemini is right only that a raw MoveAction bypasses it.
- **The shade:** Gemini's enemy shade is closer to the game than Haiku's dropped item, but both put it in the
  wrong place.

## What both missed (7 from the second pass, 3 more while checking)
- **Maximums are fixed at spawn.** Only SpawnEntity writes `AttributeState.max`, so mask shards and vessel
  fragments cannot grow it. A +1 mask clamps silently (scratch scenario).
- **Death in another room is not handled.** After the revive and teleport, the level is still the boss arena, its
  encounter is still open and the Radiance is still at 8/16 (scratch scenario). `spawn-checkpoint` is a label
  with no behaviour.
- **Leaving a room never ends its scope.** ExitLevel has no effect, so the old room's enemies carry over.
- **Shades:** Died has no position, and a second death leaves two recoverable shades.
- **Nail upgrades:** damage reads the engine's `Hit.weaponId`, not the equipped weapon.
- **Saves:** SaveNow, SaveWorld and LoadWorld do nothing, and there is no save deletion for Steel Soul.
- **Smaller ones:** enemies do not respawn when the Knight rests, the dry run has limits, and the checker gives no
  warning when a module link is used twice.

## Merged verdict
**6/10, 62% fit: fits with workarounds.** The core loop needs no extensions. It strains on maximums that grow,
death across rooms, invulnerability frames and the charm budget. 23 verified gaps (10 found by the judge); 3 false
claims caught.
