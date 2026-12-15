# fg_bootstrap_device - the one Verse device a Forge build places (uefn-pack 0.2.0).
# It exists because a Scene Graph component has no documented way to reach the playspace (the players).
# Place it once in the level. It finds the game manager entity and hands it the playspace; nothing else.

using { /Verse.org/Simulation }
using { /Verse.org/SceneGraph }
using { /Fortnite.com/Devices }
using { /UnrealEngine.com/Temporary/Diagnostics }

fg_bootstrap_device<public> := class(creative_device):

    OnBegin<override>()<suspends>:void =
        # GetSimulationEntity[] can be empty on the first frame (forum report), so yield and retry.
        loop:
            Sleep(0.0)
            if (Sim := GetSimulationEntity[]):
                var Started:logic = false
                for (Holder : Sim.FindDescendantEntitiesWithComponent(fg_game_manager_component), Manager := Holder.GetComponent[fg_game_manager_component]):
                    if (not Started?):
                        Manager.Start(GetPlayspace())
                        set Started = true
                if (Started?):
                    break
                Print("fg_bootstrap_device: no entity with fg_game_manager_component yet; place the GameManager entity.")
            Sleep(1.0)
