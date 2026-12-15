# Bellreach — UI and the start plaza (the front end)

Part of the spec. Where `GDD.md` section 4 differs, this file wins.

## The front end on a Fortnite island

There is no menu before joining (Fortnite has none), so the front end is inside the island:

1. **Join** → spawn on the start plaza facing the tower, the bell glinting far above.
2. **Title screen** over the live view: the name, **Climb** (default focus; if the player has a saved banner it says
   **Carry on from banner N** and a smaller **Start from the bottom**), **How to play**, **Your records**.
3. **The climb**: the HUD only.
4. **The bell** → the summit screen (time, best time, best height), the summit terrace, a **Climb again** pad.

## Widgets

UMG Widget Blueprints styled per ART-DIRECTION.md (panels #3A2538 at 80%, text #FFF1E6, gold for highlights; a chunky
rounded font), driven from Verse through Verse fields. CHECK first that a UMG widget can be created from Verse and fed
through Verse fields; if not in reasonable time, build the same layouts with Verse UI (canvas, text_block,
button_loud) in its own file with the old SpatialMath, report it (stage "ui", cause "engine limit") and carry on.

| Widget | When | Contents | Verse fields |
| --- | --- | --- | --- |
| `WBP_FG_Title` | on join | logo text "BELLREACH" with a bell mark, Climb / Carry on from banner N, Start from the bottom, How to play, Your records | `HasResume`, `ResumeBanner` |
| `WBP_FG_HowTo` | from the title | "Climb to the bell", "Slip and you fall: there are no checkpoints", "Fall into the clouds and you're back at your last banner", "Leave any time: you carry on from your banner" | none |
| `WBP_FG_Records` | from the title | best height, best time, times reached the bell | `BestHeight`, `BestTime`, `Finishes` |
| `WBP_FG_HUD` | the climb | left edge: a **vertical height meter** (a bar from 0 to 600 m with a marker for you, a tick for your best, the six zone names along it); under it the height in metres; small: run time | `Height`, `BestHeight`, `RunTime`, `Zone` |
| `WBP_FG_Toast` | events | "Banner 3: Crane Yard", "New best height!", "Back at banner 2" | `Message`, `Kind` |
| `WBP_FG_Summit` | at the bell | "You rang the bell", time, best time, best height, "Climb again: step on the pad" | `Time`, `BestTime`, `IsBest` |

The game manager has every number: `AltitudeOf`, `HighestOf`, `BestAltitudeOf`, `RunSecondsOf`, `CheckpointOf`,
`FinishTimeOf`, `BestOf`, and events for banners, the finish and returns. Write one `fg_ui_component` that listens and
updates each player's widgets. The old `fg_hud` line stays as a fallback during development; hide it when the UMG HUD
works.

## Rules

- Nothing to read while climbing except the height meter and three-word toasts.
- Readable at 1280 x 720.
- "Carry on" and "Start from the bottom" call the game manager (resume is automatic on join; "Start from the bottom"
  calls `Restart`).
- Every screen gets a screenshot in the quality gate.
