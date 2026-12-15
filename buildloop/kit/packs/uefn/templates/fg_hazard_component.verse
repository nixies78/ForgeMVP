# fg_hazard_component - touching this sends the player back to their last checkpoint (uefn-pack 0.2.0, not compiled yet).
# Put it on the same entity as the hazard's mesh (spikes, a sweeper arm, a lava strip). It follows the entity, so a hazard
# that fg_mover_component moves still hurts where it is. The game manager decides what a hit means (back to the
# checkpoint; out, for LastStanding games).

using { /Verse.org/Simulation }
using { /Verse.org/SceneGraph }
using { /Verse.org/SpatialMath }

fg_hazard_component<public> := class<final_super>(component):
    # Half the size of the box that hurts, in cm (world axes). Keep it a little smaller than the mesh so hits feel fair.
    @editable
    HalfForward:float = 150.0
    @editable
    HalfLeft:float = 150.0
    @editable
    HalfUp:float = 100.0
    @editable
    CheckSeconds:float = 0.05
    # After a hit the same player is safe for this long, so one touch is one hit.
    @editable
    GraceSeconds:float = 1.0

    HitEvent<public>:event(player) = event(player){}

    var Safe:[player]float = map{}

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
        var Clock:float = 0.0
        loop:
            Sleep(CheckSeconds)
            set Clock += CheckSeconds
            if (M.IsRunning[]):
                for (P : M.GetPlayers(), fg_InBox[P, Entity, HalfForward, HalfLeft, HalfUp], (Safe[P] or 0.0) <= Clock):
                    Hurt := M.Hit(P)
                    if (Hurt?):
                        if (set Safe[P] = Clock + GraceSeconds) {}
                        HitEvent.Signal(P)
