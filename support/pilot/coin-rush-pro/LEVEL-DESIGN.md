# Coin Rush: Sky Temple — level design

Part of the spec. Where `GDD.md` section 5 differs, this file wins.

## Units and the jump test (do this first)

Fortnite grid: 1 tile = 512 cm. World axes in Verse: Forward, Left, Up (cm). The course runs along **+Forward** and
climbs. Distances below assume Fortnite's default run and jump; **measure them before building the course**:

1. At the side of the level (outside the course, deleted at the end), build a **jump test strip**: five gaps of 256,
   320, 384, 448 and 512 cm between flat platforms; ledges 128, 192, 256 and 320 cm high to climb.
2. Play-test it yourself (SessionToolset + InputToolset: run, jump, hold forward) and record which gaps clear running,
   and which ledges you can jump or mantle onto. Write the numbers in `BUILD-NOTES.md` and `report_problem` them
   (stage "blockout", cause "measure") if they differ from below.
3. Use the measured numbers. Below, **easy gap** = comfortably cleared (expected about 320 cm), **hard gap** = needs a
   run-up and a good jump (expected about 448 cm), **step** = a ledge you can jump onto without mantling.

Never use a gap within 10% of the measured maximum. "Hard but fair."

## The whole island, top view (not to scale)

```
                                           [BELL + finish]  Up ~ +3200
                                                 |
                                       (3) SUN SPIRE  CP5
                                                 |
        (2) SPINNING COURTYARD  CP3 ---- CP4 ----+
                 |
        (1) BROKEN STEPS  CP1 ---- CP2
                 |
   [LOBBY COURTYARD] -> [START GATE + 8 start markers]   Up 0 (course base, floating)
        spawn pads, best-time board        |
                                   [PODIUM TERRACE] (gallery markers), beside the bell, looks back over the course
   far below: the cloud sea (Up about -3000)
```

The course base floats at Up 0 for simplicity; the cloud sea sits about 3000 cm below. `RespawnBelowHeight` on the game
manager = 1500 cm below the lowest platform of the section (one value: -1500 if the start is the lowest point).

## Lobby courtyard (front end; see UI-AND-LOBBY.md)

- A jungle temple courtyard playset (ASSETS.md) on its own floating rock, about 3 x 3 tiles, beside the start.
- 8 Player Spawner pads in a ring, facing the course, so the first thing a player sees on joining is the spire and the
  bell across the gap.
- 8 `lobby` markers on the pads' positions.
- A stone wall with the **best-times board** (UI-AND-LOBBY.md) and a **How to play** mural made of three big signs:
  "Run", "Ring the bell", "Fall? Back to your flag".
- A short bridge to the start terrace.

## Start terrace and gate

- A 2 x 1 tile terrace; 8 `start` markers in one row (spacing 200 cm), facing +Forward (StartYawDegrees from the
  level's real facing).
- The **start gate**: a temple archway with a barrier mesh across it on an entity with `fg_gate_component` (solid
  through the countdown, open on GO).
- Beyond the gate, the first platform is wide (1 tile) and easy.

## (1) Broken Steps — teach jumping (about 40-50 s for a good run)

Teaches: jumping gaps, then timing on crumbling ledges. Ends at CP2.

1. **Stepping stones**: 5 floating stone slabs (about 384 x 384 cm), easy gaps, rising one step each. Two coins on
   slightly smaller side slabs off the main line.
2. **The broken stair**: the jungle temple stair kit piece climbing 4 steps, with one missing section (easy gap).
3. **CP1** on a wide landing (1 x 1 tile) with a checkpoint arch. Bell visible.
4. **Crumbling ledges**: a row of 6 cracked ledges (`fg_crumble_ledge_prefab`), easy gaps; each shakes 0.5 s then drops
   for 3 s. A safe slower route of fixed stones runs to the side with no coins; the crumbling line has 3 coins.
5. **The long jump**: one hard gap to a wide platform. A miss falls back to CP1.
6. **CP2** on the courtyard's outer edge.

## (2) Spinning Courtyard — teach timing (about 50-60 s)

Teaches: reading rhythms. Ends at CP4.

1. **Moving platforms**: three floating slabs crossing a 2-tile gap in sequence, `fg_moving_platform_prefab`
   (Slide, MoveLeft 600, PeriodSeconds 4.0, Phase 0 / 0.33 / 0.66). Measure in the test whether a moving slab carries
   the player (fg_mover_component CHECK); if it does not, slow them to 6.0 s and widen them.
2. **The courtyard**: a round temple courtyard 2 tiles across, with **two sweepers** (`fg_sweeper_prefab`): one at
   90 deg/s clockwise, one at 120 deg/s the other way, arms at knee height (jump over) and head height (duck between).
   Coins near each hub (risky).
3. **CP3** on a raised dais at the far side of the courtyard.
4. **Spike lanes**: a 1-tile-wide walkway with spike strips (`fg_spike_strip_prefab`) across it every 400 cm, leaving
   jumpable gaps; one spike strip on a Slide mover (Period 3.0) that shuttles.
5. **CP4** at the foot of the Sun Spire.

## (3) Sun Spire — the climb (about 50-60 s)

Teaches nothing new: combines jumps and timing, rising toward the bell. Ends at the finish.

1. **The spiral**: ledges climbing around the spire (jungle temple walls and stairs), one step each, 8 ledges.
2. **Swinging logs**: three `fg_swing_log_prefab` across the spiral path (Swing, SwingDegrees 60, PeriodSeconds 3.5,
   phases staggered). Two coins under the logs.
3. **CP5** on a balcony two-thirds up. The cloud sea and the whole course visible below (screenshot spot).
4. **Final jumps**: three hard-but-fair jumps between pillars, the last one onto the bell platform.
5. **The bell**: a big golden bell under a small shrine roof, with the finish checkpoint entity
   (`fg_checkpoint_prefab`, IsFinish true) around it. Finishing moves the player to the podium terrace.

## Podium terrace (gallery)

- A terrace beside and slightly below the bell, 8 `gallery` markers, looking back over the course so finished players
  watch the others.
- Dressed with gold (the gold bar piles) and banners.

## Coins

- 20 coins in total: Broken Steps 6, Spinning Courtyard 7, Sun Spire 7. Every coin is on a riskier line than the main
  path (a narrower slab, near a sweeper hub, under a log). None sits on the main line.

## Checkpoint rules

- Each checkpoint entity: Index 1-5 in order; box half sizes cover the landing (about 300 x 300 x 300); YawDegrees faces
  the next part of the course.
- From every checkpoint the next obstacle and the bell are in view.

## Run time targets

| | Good run | First-time run |
| --- | --- | --- |
| Broken Steps | 40-50 s | 70-90 s |
| Spinning Courtyard | 50-60 s | 80-100 s |
| Sun Spire | 50-60 s | 80-100 s |
| Whole course | 2:20-2:50 | 4:00-4:50 |

The round is 300 s. If the agent's own best run in the self-test is over 3:30, the course is too long or too hard:
shorten it before polish.
