# fg_checkpoint_component - a checkpoint or the finish line of a course (uefn-pack 0.2.0, not compiled yet).
# Put it on an entity at the checkpoint (an arch, banner or pad from the asset list dresses it). When a player comes within
# the box around it, it tells the game manager: ReachCheckpoint (Index 1, 2, 3... in course order) or, with IsFinish,
# Finish, or with IsRestart a new run (open sessions). The game manager decides whether it counts (only a higher index than the player's last one does).
# The player comes back here facing YawDegrees after a fall or a hazard.

using { /Verse.org/Simulation }
using { /Verse.org/SceneGraph }
using { /Verse.org/SpatialMath }
using { /UnrealEngine.com/Temporary/Diagnostics }

fg_checkpoint_component<public> := class<final_super>(component):
    # 1 for the first checkpoint after the start, then 2, 3...
    @editable
    Index:int = 1
    @editable
    IsFinish:logic = false
    # Open sessions (climbs): a pad that starts a new run from the bottom (at the top, after the finish).
    @editable
    IsRestart:logic = false
    # Half the size of the box players must enter, in cm (Forward, Left, Up of the world, not of the entity).
    @editable
    HalfForward:float = 300.0
    @editable
    HalfLeft:float = 300.0
    @editable
    HalfUp:float = 300.0
    # Which way the player faces when they come back here (degrees, yaw).
    @editable
    YawDegrees:float = 0.0
    @editable
    CheckSeconds:float = 0.1

    # Signalled with the player each time this checkpoint counts (for a sound, an effect or the flag rising).
    ReachedEvent<public>:event(player) = event(player){}

    OnSimulate<override>()<suspends>:void =
        var Manager:?fg_game_manager_component = false
        loop:
            if (M := fg_FindGameManager[Entity]):
                set Manager = option{M}
                break
            Sleep(0.5)
        if (M := Manager?):
            Watch(M)

    Watch(M:fg_game_manager_component)<suspends>:void =
        loop:
            Sleep(CheckSeconds)
            if (M.IsRunning[]):
                for (P : M.GetPlayers(), fg_InBox[P, Entity, HalfForward, HalfLeft, HalfUp]):
                    Counted := if (IsRestart?) then M.Restart(P) else if (IsFinish?) then M.Finish(P) else M.ReachCheckpoint(P, Index, Entity.GetTransform().Translation, YawDegrees)
                    if (Counted?):
                        ReachedEvent.Signal(P)
