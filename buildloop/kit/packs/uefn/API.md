# Verse and Scene Graph API notes (uefn-pack 0.2.0)

What the API offers for a Forge build, and how sure we are of each line:

- **DOC**: read on Epic's reference pages or release notes on 14 December 2026 (sources at the end).
- **CHECK**: from older docs, forum reports or inference. Probably right, not confirmed for 44.00. Compile it before
  relying on it, and report it with `report_problem` if it is wrong (give the working form as the fix).

Reflected signatures on Epic's pages carry effect specifiers (`<transacts><predicts>...`); do not copy those into your
own overrides. Write overrides the way the tutorial does, shown below.

## Modules

| Path | For | |
|---|---|---|
| `/Verse.org/SceneGraph` | entity, component, transform_component, mesh_component, interactable_component, collision | DOC |
| `/Verse.org/SceneGraph/KeyframedMovement` | keyframed_movement_component, easing, playback modes | DOC (members CHECK) |
| `/Verse.org/SpatialMath` | `vector3{Left, Up, Forward}`, `rotation`, `transform{Translation, Rotation, Scale}` | DOC |
| `/UnrealEngine.com/Temporary/SpatialMath` | old `vector3{X,Y,Z}`, `vector2` for UI. Deprecated in 44.00, warnings from 45.00 | DOC |
| `/Verse.org/Simulation` | `Sleep`, `event`, `@editable`, `message`, `<localizes>` | CHECK (long-standing) |
| `/Fortnite.com/Devices` | `creative_device`, `OnBegin`, `GetPlayspace`, `GetSimulationEntity` | DOC |
| `/Fortnite.com/Playspaces` | `fort_playspace`: `GetPlayers()`, `PlayerAddedEvent()`, `PlayerRemovedEvent()` | DOC |
| `/Fortnite.com/Characters` | `fort_character`, `GetFortCharacter[]` | CHECK (long-standing) |
| `/Fortnite.com/UI`, `/UnrealEngine.com/Temporary/UI` | `GetPlayerUI[]`, `canvas`, `text_block` | CHECK (long-standing) |
| `/UnrealEngine.com/Temporary/Diagnostics` | `Print` | CHECK (long-standing) |

The tutorial "Creating your own component" once used `/UnrealEngine.com/Temporary/SceneGraph`; the reference pages use
`/Verse.org/SceneGraph`. Use `/Verse.org/SceneGraph`.

44.00 added a `UI` module under `/Verse.org/SceneGraph`. If the project has its own module called `UI`, references to it
become ambiguous (error 3588): give the full path.

## Components (DOC)

```verse
fg_spinner_component<public> := class<final_super>(component):
    @editable
    DegreesPerSecond:float = 90.0

    OnBeginSimulation<override>():void =
        (super:)OnBeginSimulation()

    OnSimulate<override>()<suspends>:void =
        loop:
            Sleep(0.0)
            # one frame of work
```

- `<final_super>` is required on a class that derives directly from `component`. One component per subclass family per
  entity (for example one `light_component`).
- Lifecycle, in order: `OnAddedToScene`, `OnBeginSimulation`, `OnSimulate` (suspends; cancelled first when the entity
  leaves), `OnEndSimulation`, `OnRemovingFromScene`. All take no arguments. `OnEndSimulation` runs only if
  `OnBeginSimulation` ran.
- `Entity` is the owning entity (set at construction, cannot change). `TickEvents.PrePhysics` / `TickEvents.PostPhysics`
  exist for per-tick work (members CHECK).
- `OnReceive(SceneEvent:scene_event):logic` gets scene events; return `true` to stop them travelling.
- `RemoveFromEntity()`, `IsInScene()`, `IsSimulating()`.
- Renaming or deleting a Verse component class turns entities using it into placeholders. Pick names once.
- Component code also runs in the editor (edit mode).

## Entities (DOC unless marked)

| Call | Notes |
|---|---|
| `Entity.GetComponent[fg_x_component]` | failable. |
| `Entity.GetComponents()` | all components. |
| `Entity.AddComponents(array{C})` | `C` must have been made with `Entity := Entity`. |
| `Entity.GetEntities()` | direct children only. |
| `Entity.AddEntities(array{Child})` | adds or re-parents. |
| `Entity.RemoveFromParent()` | takes it out of the scene; can be added back. |
| `Entity.GetParent[]` | failable. |
| `Entity.GetSimulationEntity[]` | the root of the running scene; failable. |
| `Entity.FindDescendantEntitiesWithComponent(fg_x_component)` | search below; iterate with `for`. |
| `Entity.FindDescendantEntitiesWithTag(fg_tag{})` | needs a tag class. |
| `Entity.GetTransform()` | the global transform (`/Verse.org/SpatialMath`). |
| `Entity.SetGlobalTransform(T)` | extension in `/Verse.org/SceneGraph`. Adds a transform_component if there is none. Refused if the entity follows an origin. |
| `Entity.SetLocalTransform(T)` | CHECK. |
| `Entity.SendUp(E)` / `Entity.SendDown(E)` | scene events up to parents / down to children. |
| `Entity.AddTag`, `RemoveTag`, `ContainsTag` | tags. |
| `Entity.FindOverlapHits()`, `Entity.FindSweepHits(Displacement, Transform, Volume)` | queries; hits have `TargetComponent` (its `.Entity`). |

An entity made in Verse gets **no** transform_component by itself; one placed in the editor does. Since 38.00 `agent`
and `player` are entities too (overloads on `agent` and `entity` together no longer compile).

## Prefabs and spawning (DOC)

Each prefab made in the editor becomes a class in the generated `Assets.digest.verse` (do not edit it). Spawn one:

```verse
if (Sim := GetSimulationEntity[]):            # in a creative_device; in a component: Entity.GetSimulationEntity[]
    Coin := fg_coin_prefab{}                  # an instance, not the class
    Sim.AddEntities(array{Coin})
    Coin.SetGlobalTransform(transform{Translation := Where, Rotation := IdentityRotation(), Scale := vector3{Left := 1.0, Up := 1.0, Forward := 1.0}})
```

Forum reports (CHECK): spawned prefabs can crash a session on Verse hot reload; keep prefab variables `?type` and set
them inside `OnBegin`/`OnSimulate`, not in field initialisers. If push-Verse-changes misbehaves after spawning, relaunch
the session instead.

## mesh_component (DOC)

`Visible:?logic`, `Collidable:?logic`, `Queryable:?logic` (turning it off also stops the two events),
`EntityEnteredEvent` and `EntityExitedEvent` (`listenable`, fire at the start of a tick when another entity starts or
stops overlapping), `Enable()`, `Disable()`, `IsEnabled()`. Depends on a transform_component.

How to set the option fields (CHECK): `set Mesh.Visible = option{false}`. What a player's character arrives as in
`EntityEnteredEvent` (CHECK): try `if (Agent := agent[Hit])`, then `if (Player := player[Hit])`; if neither works, use
the distance check in `templates/fg_util.verse` and report what the payload was (`Print` it).

## interactable_component (DOC)

`StartedEvent`, `SucceededEvent`, `CanceledEvent` (listenable, payload: the agent), `Enable()`, `Disable()`,
`CanInteract(Agent)`. Ready-made kinds: `basic_interactable_component`, `interactable_duration`,
`interactable_cooldown`, `interactable_cooldown_per_agent`, `interactable_success_limit`. Since 43.00 `OnStarted` runs
when a hold starts and `StartedEvent` fires once per hold.

## Movement

- Simple: a loop that calls `SetGlobalTransform` each frame (`Sleep(0.0)`), easing the position yourself.
- `keyframed_movement_component` (DOC that it exists; members CHECK): plays `keyframed_movement_delta`s with
  `oneshot_`, `loop_` or `pingpong_keyframed_movement_playback_mode`, in the pre-physics tick. Better for platforms
  that players stand on.

## Players and the playspace

- `creative_device.GetPlayspace()` (DOC) gives `fort_playspace`: `GetPlayers()`, `PlayerAddedEvent()`,
  `PlayerRemovedEvent()`, `GetParticipants()`, `GetTeamCollection()`.
- A Scene Graph component has no documented way to reach the playspace, so `fg_bootstrap_device` hands it to the game
  manager. That is the main reason the bootstrap device exists.
- `Player.GetFortCharacter[]` (CHECK): the character. On it: `GetTransform()`, `TeleportTo[Position, Rotation]`,
  `Damage(Amount)`, `SetHealth(Value)`, `EliminatedEvent()`, `IsActive[]`. 44.00 says `agent`, `fort_character` and
  `fort_vehicle` accept the new SpatialMath types and `agent.Respawn(transform)` exists (from the release notes'
  summary; CHECK).

## Positions

`/Verse.org/SpatialMath.vector3` has `Left`, `Up`, `Forward`. The old one has `X`, `Y`, `Z`. DOC: `Forward` was `X`,
`Left` was `-Y`, `Up` was `Z`. So:

```
new.Forward = old.X      new.Left = -old.Y      new.Up = old.Z
```

Read fields across, never import both modules in one file. Rotations: `IdentityRotation()`,
`MakeRotationFromYawPitchRollDegrees(Yaw, Pitch, Roll)` (DOC). Units are centimetres; one Fortnite grid tile is 512.

## UI (CHECK, long-standing)

```verse
using { /Fortnite.com/UI }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }   # vector2; do not also import /Verse.org/SpatialMath here

if (PlayerUI := GetPlayerUI[Player]):
    Block := text_block{DefaultText := Msg}
    PlayerUI.AddWidget(canvas{Slots := array{canvas_slot{
        Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.05}, Maximum := vector2{X := 0.5, Y := 0.05}},
        Alignment := vector2{X := 0.5, Y := 0.0}, SizeToContent := true, Widget := Block}}})
    Block.SetText(OtherMsg)
```

Text on screen is a `message`: `fg_Text<localizes>(S:string):message = "{S}"`.

## Experimental in 44.00 (do not use in a build that should publish)

Scene Graph Input, Navigation (`FindPath`; not publishable), Perception (sight, hearing, touch), Loot Pools, the
Field of View camera modifier, skeletal-mesh animation through Scene Graph. Cameras, camera modifiers and the health and
damage pipeline left Experimental in 44.00 (health pools now set in Verse: `GetHealthPools`, `AddHealthPool`...).

## Sources (read 14 December 2026)

- Scene Graph module reference: https://dev.epicgames.com/documentation/fortnite/verse-api/versedotorg/scenegraph
- component: https://dev.epicgames.com/documentation/en-us/fortnite/verse-api/versedotorg/scenegraph/component
- entity: https://dev.epicgames.com/documentation/en-us/fortnite/verse-api/versedotorg/scenegraph/entity
- SetGlobalTransform: https://dev.epicgames.com/documentation/en-us/fortnite/verse-api/versedotorg/scenegraph/setglobaltransform
- mesh_component: https://dev.epicgames.com/documentation/en-us/fortnite/verse-api/versedotorg/scenegraph/mesh_component
- interactable_component: https://dev.epicgames.com/documentation/en-us/fortnite/verse-api/versedotorg/scenegraph/interactable_component
- GetSimulationEntity (device): https://dev.epicgames.com/documentation/fortnite/verse-api/fortnitedotcom/devices/getsimulationentity
- Getting started in Scene Graph: https://dev.epicgames.com/documentation/fortnite/getting-started-in-scene-graph-in-fortnite
- Creating your own component: https://dev.epicgames.com/documentation/fortnite/creating-your-own-component-using-verse-in-unreal-editor-for-fortnite
- Sample tutorial 03 (device spawns a prefab): https://dev.epicgames.com/documentation/fortnite/sample-tutorial-03-flexible-gameplay-in-fortnite
- Scene Graph best practices: https://dev.epicgames.com/documentation/fortnite/scene-graph-best-practices-in-fortnite
- Release notes 44.00 (5 Dec 2026), 43.10, 43.00: https://dev.epicgames.com/documentation/fortnite/44-00-fortnite-ecosystem-updates-and-release-notes
- SpatialMath: https://dev.epicgames.com/documentation/en-us/fortnite/verse-api/versedotorg/spatialmath
- Playspaces: https://dev.epicgames.com/documentation/en-us/fortnite/verse-api/fortnitedotcom/playspaces

## Added in 0.2.0 (14 Dec 2026)

- COMPILED (first build): class methods used inside `if`/`for` conditions need an effect specifier: `GetPlayers`,
  `ScoreOf`, `StillIn` and `fg_Length` are `<transacts>`. `Sqrt` has `reads`, so `<computes>` fails.
- COMPILED: a `logic`-returning command with side effects (`M.AddScore(P, Points)?`) cannot sit inside an `if`
  condition (error 3512, no_rollback). Call it first, then `if (Scored?)`.
- COMPILED: a file that names `player` needs `using { /Verse.org/Simulation }` (fg_teleport lacked it).
- EDITOR (tool description, 44.00): to show a mesh on an entity, add the component class Verse generates for that mesh
  asset (named after the asset, for example `SM_FG_Coin`), not a bare `mesh_component`. CHECK that
  `GetComponent[mesh_component]` and `GetComponents()` filtered with `mesh_component[C]` find it. Compiled on 44.00 (Bellreach build): entity has no `FindComponents`; use `for (C : Entity.GetComponents(), Mesh := mesh_component[C])`.
- EDITOR: `AddToSceneFromClass` refuses the Player Spawner; `AddToSceneFromAsset` with
  `/CRD_PlayerSpawn/ItemDefinitions/PID_Device_PlayerSpawnPad` works. Our Verse device places from `_Verse.Forge-<name>`
  (the project's Verse path).
- CHECK: `GetSimulationElapsedTime()` (in /Verse.org/Simulation) for run times (fg_game_manager.RunSeconds).
- CHECK: persistence: a `class<final><persistable>` and a module-scope `var X:weak_map(player, t) = map{}` keep a
  player's best time between sessions (fg_game_manager's `fg_saved_best`). Persistence only works in a published or
  private-version session in some cases: if a launched session forgets, note it, do not fight it.
- CHECK: `Round[]` on float is failable; `int / int` is a rational and `Floor()` of a rational is an int
  (fg_FormatSeconds).
- CHECK: whether a mesh moved with `SetGlobalTransform` every 33 ms carries a standing player (fg_mover_component).
- CHECK: Scene Graph sound and particle components in 44.00 (AUDIO-FX.md); UMG widgets created from Verse with Verse
  fields (UI-AND-LOBBY.md); a Verse API for a player's display name (results screen).
