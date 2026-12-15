# fg_gate_component - a barrier that is solid between rounds and opens when a round starts (uefn-pack 0.2.0, not compiled).
# The start gate of a course or race: players wait behind it through the countdown. Put it on the entity with the gate's
# mesh. It hides the mesh (and its collision) on RoundStartedEvent and shows it again on RoundEndedEvent.

using { /Verse.org/Simulation }
using { /Verse.org/SceneGraph }

fg_gate_component<public> := class<final_super>(component):
    OnSimulate<override>()<suspends>:void =
        var Manager:?fg_game_manager_component = false
        loop:
            if (M := fg_FindGameManager[Entity]):
                set Manager = option{M}
                break
            Sleep(0.5)
        if (M := Manager?):
            Close()
            loop:
                M.RoundStartedEvent.Await()
                Open()
                M.RoundEndedEvent.Await()
                Close()

    Open():void =
        for (C : Entity.GetComponents(), Mesh := mesh_component[C]):   # 44.00: entity has no FindComponents (Bellreach build)
            Mesh.Disable()

    Close():void =
        for (C : Entity.GetComponents(), Mesh := mesh_component[C]):
            Mesh.Enable()
