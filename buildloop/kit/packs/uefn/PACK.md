# UEFN engine pack (uefn-pack 0.2.1)

Instructions for an AI agent that builds a Forge game in **Unreal Editor for Fortnite (UEFN)**, written in **Verse on
Scene Graph**, not with Fortnite's creative devices. Read this file first, then `API.md` (what the Verse API really
offers, with how sure we are of each line), then the game's `GDD.md` and `TECH-SPEC.md`.

Checked against Epic's documentation and the Fortnite 44.00 release notes (5 December 2026) on 14 December 2026.

**0.2.1 (30 Dec 2026):** problems are reported one at a time, with what broke, why it took so long and where the fix goes.

**0.2.0 (14 Dec 2026):** the first build's compile fixes are in the templates; new templates for courses (checkpoint,
hazard, mover, gate) and the Finish win rule; production stages (level art, UI, audio and effects, self-test) with a
quality gate; and the UEFN editor's own AI tools, which let you play-test, see and dress the game yourself (section 9).
A production build is judged against the game's `QUALITY-GATE.md`, not against "it compiles".
Scene Graph is still marked **Beta**, and Epic changes it every release: when this pack and the compiler disagree, the
compiler wins. Report the disagreement with `report_problem` (stage, the error text, what you changed, `what_detail: "will-not-build"`,
`fix_where: "build-instructions"`), one report for each disagreement, because that is
how this pack gets fixed.

## 1. Why Verse and Scene Graph

Devices are Fortnite's prebuilt boxes (trigger, timer, score manager...). Forge builds on Verse and Scene Graph instead,
because that is the path Epic is joining up with Unreal Engine 6, and because code can be reviewed, versioned and
regenerated where a device wired in the editor cannot. Forge's architecture model (`core.json`) already says where each
part of a game lives in UEFN; `TECH-SPEC.md` lists them for this game.

## 2. The few things that are not Verse

Some things an island cannot do from Verse today. These, and only these, may be placed in the editor:

| Allowed | Why |
|---|---|
| **Island Settings** (always present) | Player count, respawn, teams, round settings. Set them to what the GDD says. |
| **Player Spawner** devices | Players appear at spawn pads. Verse can move a player after they spawn, but not spawn them. |
| **One Verse device of our own, `fg_bootstrap_device`** | It is our code, not a Fortnite device. It starts the game: it reaches the playspace (players) and the scene, which a Scene Graph component cannot yet do on its own. |
| **Third Person Controls** or **Side Scroller Controls** | Only if the game uses a Scene Graph camera (44.00 known issue: interaction distance still follows the Fortnite camera). |

Anything else (a timer, a trigger, a score manager, an item granter, an end game device) is built in Verse. If you are
sure something cannot be done without a device, stop, call `report_problem` with what you tried, and ask the person
before placing it. Never add one silently.

Ending the session for everyone needs the End Game device, so jam-scope games **loop rounds** inside the island instead
(round over, show the result, short pause, next round). Say so in the GDD notes if the design assumed an end screen.

## 3. How the code is laid out

Forge's rules (from `core.json`), translated for UEFN:

- **One owner per piece of data.** The **game manager** component owns match state (round, timer, scores) and is the
  rules authority. It lives on one entity, `GameManager`, placed once.
- **Commands and events.** Other components ask the game manager to change things through its methods (a *command*; a
  method that can refuse is `<decides>` or returns `logic`), and learn what happened from its `event`s. Components do
  not reach into each other's fields.
- **Content is data.** Points, speeds, times and counts are `@editable` fields on components (or constants in one
  `fg_tuning.verse`), with the GDD's numbers as defaults. No magic numbers in logic.
- **Presentation never owns data.** The HUD (`fg_hud`) only shows what the game manager tells it to.
- **Naming:** everything Forge makes starts `fg_` (files, classes, prefabs, entities use `FG_` or PascalCase names that
  follow Verse identifier rules: `Coin_01` yes, `Coin-01` no, since 44.00).

Folder layout inside the UEFN project's Verse folder (Content/ in Verse Explorer):

```
fg_bootstrap_device.verse     the one Verse device: OnBegin hands the playspace to the game manager
fg_game_manager.verse         component: rounds, timer, scores, win rule, the message bus
fg_hud.verse                  plain class: per-player text on screen (UI imports live only here)
fg_<thing>_component.verse    one file per gameplay component (pickup, hazard, mover, ...)
fg_util.verse                 small helpers (finding the game manager, position maths)
```

Starting points for each are in `templates/`. Copy them, rename the `fg_` stem only if the GDD needs it, and change the
defaults to the GDD's numbers.

## 4. The rules that save hours

1. **Never import both SpatialMath modules in one file.** `/Verse.org/SpatialMath` (new; use it for Scene Graph
   transforms) and `/UnrealEngine.com/Temporary/SpatialMath` (deprecated in 44.00, still needed by UI `vector2` and by
   older `fort_character` calls) define the same names. Keep UI in `fg_hud.verse` with the old module; keep everything
   else on the new one. Convert positions by field (see `API.md`, "Positions").
2. **Components need `<final_super>`:** `fg_x_component<public> := class<final_super>(component):`.
3. **Game logic starts in `OnSimulate<override>()<suspends>:void`** or from the bootstrap device. Component code also
   runs in edit mode, so anything that should only happen in a game waits for the game manager's start.
4. **Yield once before using the scene in OnBegin** (`Sleep(0.0)`): `GetSimulationEntity[]` can be empty on the first
   frame.
5. **Spawn a prefab by making an instance** (`fg_coin_prefab{}`), then `SimEntity.AddEntities(array{Instance})`, then
   `Instance.SetGlobalTransform(...)`. Passing the prefab class itself is a type error.
6. **A component stays on the entity it was made for.** Construct it with `Entity := ThatEntity` and add it to that
   entity only (44.00 logs an error otherwise and will block it later).
7. **Failable calls go in `if`.** `GetComponent[...]`, `GetSimulationEntity[]`, `GetFortCharacter[]`, map lookups.
8. **No `first` on a generator** (fails since 44.00). Use `for` and take what you need.
9. **Prefer `Await()` loops** for events (`loop: X := Event.Await()`), spawned with `spawn{ ... }` from OnSimulate.
10. **Every `CHECK` in `API.md` is a guess.** The first time you use one, compile, and if it is wrong, fix it and report
    it (`report_problem`, `stage: "gameplay"`, the compiler message as `error`, the working form as `fix`,
    `what_detail: "will-not-build"`, `why_slow: "guessing"`).

## 5. Stages (use these names in `log_stage`)

A jam build stops after `ui`/`polish`. A production build (the kit has a `QUALITY-GATE.md`) goes through all of them,
over several sessions if needed.

| Stage | Done when |
|---|---|
| `setup` | Project opened, Scene Graph on (Project Settings > Beta Access > Scene Graph Tools if it is not), the kit files read, the editor tools listed (section 9). |
| `blockout` | The play area exists in greybox: floors, paths, spawn pads, markers, the `GameManager` entity, prefabs for repeated things. For a course: the jump test done first (LEVEL-DESIGN.md). |
| `gameplay` | Every rule in the GDD's core loop works in a play session you ran yourself. Verse compiles with no errors. |
| `level-art` | Every surface a player can see is dressed with real assets (ASSETS.md); no grey left; screenshots taken. |
| `ui` | The front end and HUD in UI-AND-LOBBY.md (or the GDD's screens for a jam) work, with screenshots. |
| `audio-fx` | Every sound and effect in AUDIO-FX.md plays on its event. |
| `polish` | Lighting, tuning, readability; the look checked against ART-DIRECTION.md. |
| `self-test` | Every line of QUALITY-GATE.md you can check yourself is ticked with proof. |
| `test` | A session with real people (the person launches it; ask them). |
| `publish` | Only if the person asks. |

You can run and see the game yourself through the UEFN editor's tools (section 9): build Verse, start a session, play
with simulated input, read the Verse output and take screenshots and recordings. Ask the person only for what needs a
human: a test with several people, a purchase, a sign-in, a device outside section 2, or a choice the spec leaves open.

## 6. Building from the documents

- `GDD.md` says what the game is. `TECH-SPEC.md` says how it is built and is the one to follow when they differ on
  structure. The GDD's device list (if it has one) is from Forge's older device planner: treat each device there as a
  description of a job, and do that job in Verse as the tech spec says.
- Lines marked **best guess** in the GDD were defaults the creator did not pick. Build them, but mention them in
  `finish_run`'s summary so the creator can change them.
- Keep the scope the GDD gives. A jam game is one arena and one loop: finish that before adding anything.
- If something in the GDD cannot be built in UEFN (the architecture says "Not supported"), build the nearest thing and
  report it as a problem with `cause: "engine limit"` and `fix_where: "design-document"`.

## 7. Several sessions

A production build takes more than one session. Keep `PROGRESS.md` in the project folder: the stage you are in, what
is done (with proof files), what is next, what you are stuck on. Update it at the end of each stage and before you stop.
The next session reads it after AGENTS.md and carries on; it does not start again.

## 8. Finishing

Call `finish_run` with the outcome and a short summary, and give the person the feedback link. Leave a
`BUILD-NOTES.md` in the project folder: what was built, every allowed device you placed and why, what is left, and every
API line from `API.md` you found wrong. A reviewer reads it next (see `REVIEW.md`).

## 9. The UEFN editor's AI tools

The UEFN editor exposes its own tools to you through the `uefn` MCP server (`mcp__uefn__list_toolsets`,
`describe_toolsets`, `describe_tools`, `call_tool`). Verified on a 44.00 editor on 14 Dec 2026. **Before calling a
tool the first time, read its schema with `describe_tools`** (full name `Toolset.Tool`; pass the toolset and the tool
separately to `call_tool`): most of the first build's failed calls were wrong parameter names.

| Job | Toolset (tool) |
| --- | --- |
| Verse source: read, edit, build | `SolarisEditor.VerseSourceEditorSubsystem` |
| Scene Graph: entities, components, prefabs | `EntityEditor.SceneGraphEditorSubsystem` (to show a mesh, add the component class generated for that mesh asset, found with ListComponentClasses; a bare `mesh_component` has no mesh) |
| Place assets, playsets, devices | `EditorToolset.LevelToolset` (AddToSceneFromAsset; AddToSceneFromClass is refused for some classes), `EditorToolset.ActorToolset` |
| Find assets | First the shared asset library: `find_asset` on the forge-build-reporter server (checked paths with zones, genres and size). Then `SemanticSearchToolset.SemanticSearchToolset` (Search: an empty classFilter finds playsets; SoundWave is filtered out), `EditorToolset.AssetToolset`; add what you place with `add_library_asset` |
| Fab | `EmporiumToolset.FabLibraryToolset` (search; install free or owned `uefn`, `glb`, `fbx`; never buy) |
| Make meshes | `geometry_toolset.geometry_ops.GeometryTools`, `EditorToolset.StaticMeshToolset` |
| Materials | `EditorToolset.MaterialToolset`, `EditorToolset.MaterialInstanceToolset` |
| Effects | `NiagaraToolsets.*` |
| Sound | `MetaSoundToolset.MetaSoundAuthoringToolset`, `EditorToolset.SoundWaveToolset` |
| UI | `UMGEditor.WidgetBlueprintEditorSubsystem`, `VerseFieldsToolset.VerseFieldsToolset`, `MVVMToolset.MVVMToolset`, `WidgetAnimationToolset.WidgetAnimationToolset` |
| Play-test | `ValkyrieFortniteToolset.SessionToolset` (StartSession, StartGame, PushChanges, GetVerseOutput, GetClientLogEntries, GetGameState), `InputToolset.InputToolset` (ApplyInput), `FortGameplayToolset.FortPlayerToolset` |
| See it | `SceneCaptureToolset.SceneCaptureToolset` (CaptureGameViewport with UI, CaptureEditorViewport, RecordViewport to MP4), `SemanticSearchToolset.RenderToolset` |
| Budgets | `ValkyrieFortniteToolset.MemoryCalculationToolset`, `ValkyrieEditor.ValkyrieProjectSize` |
| Allowed devices' settings | `CreativeDeviceTools.CreativeDeviceSubsystem`; a Verse device's `@editable` fields are on its Script object (ObjectToolset) |
| Anything else | `editor_toolset.toolsets.python_scripting.PythonScriptingTools` (execute_python; call_tool from Python chains calls) |

Report a tool that fails in a way its schema does not explain with `report_problem` (stage, the tool name, the error,
what worked instead, and `what_detail`: `command-wrong`, `did-not-stick` when it said yes and the game did not change, `too-slow` or
`access-refused`): the next pack version learns from it.
