# fg_pickup_component - a thing players collect for points, then it comes back (uefn-pack 0.2.0).
# Put it on a prefab with a mesh_component (for example fg_coin_prefab). It asks the game manager for the points
# (a command that can be refused: outside a round, or by a player who is out).
#
# Two ways to notice the player:
#   UseOverlapEvent = false (default): every CheckSeconds, any player within PickupRadius collects it. Only DOC'd or
#     long-standing calls, so it should compile first time.
#   UseOverlapEvent = true: mesh_component.EntityEnteredEvent (DOC), cheaper. What arrives for a player is CHECK; if
#     nothing ever scores, Print the payload, switch back, and report it.

using { /Verse.org/Simulation }
using { /Verse.org/SceneGraph }
using { /Verse.org/SpatialMath }
using { /UnrealEngine.com/Temporary/Diagnostics }

fg_pickup_component<public> := class<final_super>(component):
    @editable
    Points:int = 1
    @editable
    RespawnSeconds:float = 4.0
    @editable
    PickupRadius:float = 160.0
    @editable
    CheckSeconds:float = 0.1
    @editable
    UseOverlapEvent:logic = false
    # Spin while available, in degrees per second (0 for none).
    @editable
    SpinDegreesPerSecond:float = 120.0

    var Available:logic = true
    var Yaw:float = 0.0

    OnSimulate<override>()<suspends>:void =
        var Manager:?fg_game_manager_component = false
        loop:
            if (M := fg_FindGameManager[Entity]):
                set Manager = option{M}
                break
            Sleep(0.5)
        if (M := Manager?):
            Start := Entity.GetTransform()
            race:
                Spin(Start)
                Watch(M)

    Watch(M:fg_game_manager_component)<suspends>:void =
        if (UseOverlapEvent?):
            WatchOverlap(M)
        else:
            WatchDistance(M)

    WatchDistance(M:fg_game_manager_component)<suspends>:void =
        loop:
            Sleep(CheckSeconds)
            if (Available?, M.IsRunning[]):
                var Taker:?player = false
                for (P : M.GetPlayers(), not Taker?, Offset := fg_OffsetFrom[P, Entity], fg_Length(Offset) <= PickupRadius):
                    set Taker = option{P}
                if (P := Taker?):
                    Scored := M.AddScore(P, Points)
                    if (Scored?):
                        Collected()

    WatchOverlap(M:fg_game_manager_component)<suspends>:void =
        if (Mesh := Entity.GetComponent[mesh_component]):
            loop:
                Hit := Mesh.EntityEnteredEvent.Await()
                if (Available?, M.IsRunning[], P := player[Hit]):
                    Scored := M.AddScore(P, Points)
                    if (Scored?):
                        Collected()
        else:
            Print("fg_pickup_component: no mesh_component on this entity, so no overlap events. Using distance.")
            WatchDistance(M)

    Collected()<suspends>:void =
        set Available = false
        if (Mesh := Entity.GetComponent[mesh_component]):
            Mesh.Disable()
        spawn{ ComeBack() }

    ComeBack()<suspends>:void =
        Sleep(RespawnSeconds)
        set Available = true
        if (Mesh := Entity.GetComponent[mesh_component]):
            Mesh.Enable()

    Spin(Start:transform)<suspends>:void =
        if (SpinDegreesPerSecond <= 0.0):
            Sleep(Inf)
        loop:
            Sleep(0.05)
            set Yaw += SpinDegreesPerSecond * 0.05
            if (Yaw >= 360.0):
                set Yaw -= 360.0
            Entity.SetGlobalTransform(transform{Translation := Start.Translation, Rotation := MakeRotationFromYawPitchRollDegrees(Yaw, 0.0, 0.0), Scale := Start.Scale})
