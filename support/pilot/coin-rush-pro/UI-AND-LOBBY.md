# Coin Rush: Sky Temple — UI and the lobby (the front end)

Part of the spec. Where `GDD.md` section 4 (Screens) differs, this file wins.

## What a front end is on a Fortnite island

Fortnite has no custom menu before a player joins: the island page and matchmaking are Fortnite's. So the front end is
**inside the island**:

1. **Join** → the player spawns on a pad in the lobby courtyard, facing the spire and the bell.
2. **Title screen** (a widget over the live view of the course) → **Play** closes it; **How to play** shows three
   panels; **Best time** shows the player's saved best.
3. **Lobby** → players wait in the courtyard; the HUD counts down to the next run and shows their best.
4. **Run** → countdown at the gate, the race, the podium, back to the lobby. Rounds loop.

A player joining during a run sees the title screen, then waits in the lobby for the next run.

## Widgets to build

Build each as a UMG Widget Blueprint (`UMGEditor.WidgetBlueprintEditorSubsystem`), styled per ART-DIRECTION.md (panel
#3A2538 at 80%, text #FFF1E6, gold #FFD93D for the main button and highlights; a chunky rounded font that matches the
temple; no thin fonts). Drive them from Verse through **Verse fields** on the widget (`VerseFieldsToolset`: add a field,
bind the widget property to it) so the Verse code sets numbers and text and the widget only shows them.

CHECK: creating a UMG widget from Verse and setting its Verse fields has not been done in a Forge build yet. Try it on
the HUD first. If it cannot be made to work in reasonable time, build the same layouts with Verse UI (`canvas`,
`text_block`, `button_loud`, `button_regular` in a `fg_ui_*.verse` file, old SpatialMath only there, like `fg_hud`),
report it (stage "ui", cause "engine limit"), and carry on. Either way the layouts below are the spec.

| Widget | When | Contents | Verse fields |
| --- | --- | --- | --- |
| `WBP_FG_Title` | on join, and from a "Menu" key if there is one | the game logo (text styled big, gold, with a bell icon if one can be made), **Play** (default focus), **How to play**, **Best time**, a small version line | `BestTime` (text), `ShowHowTo` (bool) |
| `WBP_FG_HowTo` | from the title | three panels with icons: "Run and jump to the bell", "Fall or get hit? You are back at your flag", "Coins on the risky lines break ties" | none |
| `WBP_FG_HUD` | always during a run | top centre: time left (big); top left: checkpoint pips (5 dots, filled as reached); top right: coins with a coin icon; under the time when finished: "1st — 2:31.4"; small: best time | `TimeLeft`, `Checkpoint`, `CheckpointCount`, `Coins`, `Place`, `FinishTime`, `BestTime` |
| `WBP_FG_Countdown` | the gate countdown | huge "3", "2", "1", "GO!" in the centre, with a scale-and-fade widget animation (`WidgetAnimationToolset`) | `Count` |
| `WBP_FG_Toast` | events | a short message that slides in and fades: "Checkpoint 3!", "Back to checkpoint", "New best!" | `Message`, `Kind` (success/warning) |
| `WBP_FG_Results` | the podium (ResultSeconds) | the player's place, time and coins large; "New best!" if it is; the top three places with times (no names unless a Verse API for display names exists: CHECK); "Next run in N" | `Place`, `Time`, `Coins`, `IsBest`, `Top3` (text), `NextIn` |
| `WBP_FG_LobbyBoard` | in the lobby | "Next run in N", your best time, runs and finishes (from the saved record) | `NextIn`, `BestTime`, `Runs`, `Finishes` |

The game manager already has every number these need (`RunSeconds`, `CheckpointOf`, `ScoreOf`, `PlaceOf`,
`FinishTimeOf`, `BestOf`, events for each change). Write one `fg_ui_component` (or class) that subscribes to the game
manager's events and updates the widgets for each player. `fg_hud` stays as a fallback line during development; hide
it when the UMG HUD works.

## Lobby in the world

- The best-times board is a widget shown to each player while they are in the lobby (above), plus an in-world stone
  board as decoration.
- The "How to play" mural: three big stone signs (text on a material or a widget component if Scene Graph has one in
  44.00: CHECK the new SceneGraph UI module from the 44.00 notes).

## Rules

- Nothing to read during a run except the time, the pips and toasts of three words or fewer.
- Everything readable on a phone-sized screen (big text; test with a capture at 1280 x 720).
- Every screen gets a screenshot in the quality gate (`CaptureGameViewport` with UI).
