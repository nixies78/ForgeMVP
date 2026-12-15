# Coin Rush: Sky Temple — sound and effects

Part of the spec. Every sound and effect is triggered from Verse by `fg_course_fx_component`, which listens to the
game manager's events (and the checkpoint, hazard and pickup components' events). No device triggers.

CHECK first: how Scene Graph plays a sound and a particle system in 44.00 (look for a sound component and a particle
system component in `/Verse.org/SceneGraph` with `VerseSourceEditorSubsystem` search or the 44.00 docs). If there is
no Scene Graph sound component, an **Audio Player device** may be needed for sound: that is a device outside PACK.md
section 2, so stop and ask Ed before placing it, with what you checked.

## Events, sounds and effects

| Moment (event) | Sound | Effect | Where |
| --- | --- | --- | --- |
| Countdown 3, 2, 1 (`CountdownEvent` N) | short wooden drum hit, rising pitch | gate runes pulse | at the gate |
| GO (`CountdownEvent` 0) | a gong or bright horn | the gate barrier dissolves (burst) | at the gate |
| Coin taken (pickup) | bright coin chime, pitch up a little for each coin in a row | `NS_FG_CoinSparkle` burst | the coin |
| Checkpoint (`CheckpointEvent`) | two-note rising chime | `NS_FG_CheckpointFlag` column of gold light | the checkpoint |
| Back to checkpoint (`RespawnedEvent`) | soft "whoomp" | `NS_Default_PropSpawn` burst | where the player reappears |
| Hazard hit (hazard `HitEvent`) | dull thud | small dust burst | the hazard |
| Crumbling ledge shakes | stone grinding | dust falling | the ledge |
| Finish (`FinishedEvent`) | the big bell ring | golden burst at the bell, confetti-like gold sparks | the bell |
| New best (when `BestOf` drops) | a short fanfare | a toast | the player |
| Round end (`RoundEndedEvent`) | the bell rings twice | none | the bell |

## Loops

| Loop | Where | Notes |
| --- | --- | --- |
| Music: warm, adventurous, mid tempo | everywhere, quieter in the lobby | a library loop if one exists; otherwise ask Ed |
| Wind high up | the whole course, louder on the Sun Spire | library ambience or a MetaSound (filtered noise) |
| Waterfalls | near each waterfall | library ambience |
| Sweeper and log whoosh | on each sweeper arm and log, in time with its movement | attach to the moving entity if Scene Graph sound allows |

## Making what the library lacks

- **MetaSounds** (`MetaSoundToolset.MetaSoundAuthoringToolset`): the coin chime (two sine tones with a fast decay), the
  checkpoint chime (rising two notes), the whoomp (filtered noise sweep). Name them `MS_FG_*`.
- **Niagara** (`NiagaraToolsets.NiagaraToolset_System`): `NS_FG_CoinSparkle`, `NS_FG_CheckpointFlag`, a waterfall if
  none fits. Keep particle counts low (memory and phones).

## Proof

The self-test recording (QUALITY-GATE.md) must show each effect once; `GetVerseOutput` must show each sound's trigger
line (`Print("fx: coin")` and so on, removed or kept quiet at the end).
