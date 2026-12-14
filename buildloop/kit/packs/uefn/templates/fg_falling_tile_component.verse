# fg_falling_tile_component - a floor tile that shakes, then drops away, when a player stands on it (uefn-pack 0.1.0).
# Put it on a tile prefab with a mesh_component (one 512 x 512 Fortnite floor tile by default). The tile is back at the
# start of every round. Pairs with the game manager's LastStanding rule (falling below OutBelowHeight is out).

using { /Verse.org/Simulation }
using { /Verse.org/SceneGraph }
using { /Verse.org/SpatialMath }

fg_falling_tile_component<public> := class<final_super>(component):
    # Half the tile's width in cm (a 512 tile is 256), a little less so edges are fair.
    @editable
    HalfSize:float = 240.0
    # How far above the tile's origin a standing player's position can be (the pawn origin may be its centre). CHECK on
    # first play: if tiles never fall, raise it; if they fall when players are near, lower it.
    @editable
    StandHeight:float = 260.0
    @editable
    WarnSeconds:float = 0.7
    @editable
    ShakeCentimetres:float = 6.0
    @editable
    CheckSeconds:float = 0.1

    OnSimulate<override>()<suspends>:void =
        var Manager:?fg_game_manager_component = false
        loop:
            if (M := fg_FindGameManager[Entity]):
                set Manager = option{M}
                break
            Sleep(0.5)
        if (M := Manager?):
            Home := Entity.GetTransform()
            loop:
                Restore(Home)
                if (not M.IsRunning[]):
                    M.RoundStartedEvent.Await()
                race:
                    FallWhenStoodOn(M, Home)
                    M.RoundEndedEvent.Await()

    FallWhenStoodOn(M:fg_game_manager_component, Home:transform)<suspends>:void =
        loop:
            Sleep(CheckSeconds)
            if (SomeoneOnTop(M)?):
                break
        Shake(Home)
        if (Mesh := Entity.GetComponent[mesh_component]):
            Mesh.Disable()
        Sleep(Inf)   # stays gone until the round ends

    SomeoneOnTop(M:fg_game_manager_component):logic =
        for (P : M.GetPlayers(), not M.IsOut[P], O := fg_OffsetFrom[P, Entity], Abs(O.Forward) <= HalfSize, Abs(O.Left) <= HalfSize, O.Up >= 0.0, O.Up <= StandHeight):
            return true
        false

    Shake(Home:transform)<suspends>:void =
        var T:float = 0.0
        var Side:float = 1.0
        loop:
            if (T >= WarnSeconds):
                break
            Entity.SetGlobalTransform(transform{Translation := vector3{Forward := Home.Translation.Forward, Left := Home.Translation.Left + Side * ShakeCentimetres, Up := Home.Translation.Up}, Rotation := Home.Rotation, Scale := Home.Scale})
            set Side = -Side
            Sleep(0.05)
            set T += 0.05
        Entity.SetGlobalTransform(Home)

    Restore(Home:transform):void =
        Entity.SetGlobalTransform(Home)
        if (Mesh := Entity.GetComponent[mesh_component]):
            Mesh.Enable()
