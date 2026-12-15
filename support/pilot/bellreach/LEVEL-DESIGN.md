# Bellreach — level design

Part of the spec. Where `GDD.md` section 5 differs, this file wins.

## Units and the jump test (do this first)

Fortnite grid: 1 tile = 512 cm. World axes in Verse: Forward, Left, Up (cm). The tower climbs along **+Up**, spiralling
so the climber faces new directions and the view keeps changing.

Before placing anything, build a **jump test strip** beside the level and measure, with your own play-test
(SessionToolset + InputToolset): running gaps of 256, 320, 384, 448, 512 cm; ledges of 128, 192, 256, 320 cm to jump
onto or mantle; a gap with a 128 cm drop and one with a 128 cm rise; landing on a 100 cm wide beam. Write the numbers
in BUILD-NOTES.md and `report_problem` them (stage "blockout", cause "measure"). Then:

- **easy** = cleared every time in the test; **hard** = cleared with a good run-up; never within 10% of the maximum.
- **no blind jumps**: from every take-off, the landing is on screen with the default camera.
- **next step lit**: the next ledge catches the sun or a small warm light; decoration stays off the climbing line.

## The shape: a tower with catches

```
   ~600 m  [SUMMIT: floating temple, the BELL, summit terrace, restart pad]
           (6) THE SKY TEMPLE        banner 5 at the bottom of the zone
   ~500 m  (5) BALLOON DRIFT         banner 4
   ~400 m  (4) CRANE YARD            banner 3
   ~300 m  (3) SHIPWRECK RIGGING     banner 2
   ~180 m  (2) TUMBLED VILLAGE       banner 1
   ~80 m   (1) SUNKEN TEMPLE
     0 m   [START PLAZA: spawn pads, title screen, the bell visible far above]
  -20 m    the cloud sea (falling in it = back to your last banner, or the start)
```

**The catch rule (most important design rule).** A fall should land the player on something lower in the same zone, or
on the top of the zone below, most of the time. Design each zone as a spiral around a core with **catch ledges**
(wide platforms) about every 30-40 m of height, so a slip costs 1-5 minutes, not everything. The cloud sea is for big
mistakes off the outside of the tower. Check it in the self-test by stepping off at ten places and noting where you
land (QUALITY-GATE.md).

Each zone is about 80-120 m of height, takes a skilled player about 1.5 minutes and a first-timer 5-10 minutes.

## The start plaza (front end; UI-AND-LOBBY.md)

- A round jungle temple courtyard at the foot of the tower, 16 spawn pads facing the tower, so the first view is the
  whole climb with the bell glinting at the top.
- The **height board**: a stone wall showing the player's best height and best time (widget, UI-AND-LOBBY.md).
- The first jumps begin at the plaza's edge: the first minute teaches jumping and mantling with no risk (falls land on
  the plaza).

## (1) Sunken Temple, 0-80 m — learn the moves

- Jungle temple ruins stacked into a spiral: stairs, broken walls, pillars to hop between, a waterfall to climb beside.
- Obstacle idea: plain jumps and mantles; a few narrow beams near the top.
- Catches: the plaza; two wide temple roofs.

## (2) Tumbled Village, 80-180 m — rooftops

- Medieval village houses stacked at angles, roof to roof, chimneys as stepping posts, a market cart on a beam.
- Obstacle idea: sloped roofs and **crumbling roof tiles** (fg_crumble_component: shake 0.5 s, drop, back in 5 s).
- **Banner 1** at the bottom of this zone (on a wide stone balcony).

## (3) Shipwreck Rigging, 180-300 m — climbing up a ship

- A pirate ship hull hangs nose-up in the sky; climb its decks, then the masts and rigging, then a second hull above.
- Obstacle idea: masts and yardarms as beams, hanging cargo nets and swinging cargo (Swing, slow, period 8-10 s).
- **Banner 2** on the first hull's deck.

## (4) Crane Yard, 300-400 m — steel

- Construction cranes and scaffolding towers, pipes, girders between them.
- Obstacle idea: long beam walks, ladder-like scaffolds, a slowly turning crane jib to ride (Spin, 10-12 s per turn),
  a few steam vents (fg_hazard_component) that send you back to banner 3, always visibly puffing in a rhythm.
- **Banner 3** at the foot of the first crane.

## (5) Balloon Drift, 400-500 m — moving platforms

- Hot-air balloons and blimps drifting in slow lines (Slide, MoveLeft or MoveForward 600-1000 cm, period 8-12 s).
- Obstacle idea: timing jumps from basket to basket; a blimp to run along. Measure in the test whether moving
  platforms carry a player; if not, make them slower and the baskets wider, or anchor them (sway only).
- **Banner 4** on a fixed balloon basket platform at the zone's foot.

## (6) The Sky Temple, 500-600 m — the summit

- Floating islands and sandstone temple pieces, the final spiral up the outside of a spire, the bell shrine at the top.
- Obstacle idea: everything learned, combined; the hardest (still fair) jumps; the bell in full view.
- **Banner 5** on the first floating island.
- **The bell** (fg_bell_prefab, IsFinish): touching the bell area finishes the climb and moves you to the summit
  terrace (gallery markers), where you can look down at the whole tower.
- **The restart pad** on the summit terrace (fg_checkpoint_component IsRestart): "Climb again" from the bottom.

## Banners

- Five banners (Index 1-5), each on a wide safe platform at a zone's foot, facing up the climb (YawDegrees).
- A banner is not a checkpoint for ordinary falls: it only matters if you fall into the cloud sea or leave and rejoin.
  Say so on the title screen's How to play.

## Time targets

| | Skilled | First climb |
| --- | --- | --- |
| Each zone | about 1.5 min | 5-10 min |
| Whole climb | 8-10 min | 30-60 min |

If your own best self-test climb is under 5 minutes, the tower is too easy or too short; over 20 minutes for you, too
hard. Fix before polish.
