# fg_util - small helpers shared by Forge components (uefn-pack 0.1.0). New SpatialMath only.

using { /Verse.org/Simulation }
using { /Verse.org/SceneGraph }
using { /Verse.org/SpatialMath }
using { /Fortnite.com/Characters }

# The one game manager in the running scene. Fails until it exists.
fg_FindGameManager<public>(From:entity)<transacts><decides>:fg_game_manager_component =
    Sim := From.GetSimulationEntity[]
    var Found:?fg_game_manager_component = false
    for (Holder : Sim.FindDescendantEntitiesWithComponent(fg_game_manager_component), M := Holder.GetComponent[fg_game_manager_component]):
        set Found = option{M}
    Found?

# Where a player's character is, in NEW axes. Reads the old vector3 field by field so this file never imports the old
# module. CHECK: if 44.00's fort_character already returns the new type, compile will say X is unknown: then use
# Char.GetTransform().Translation directly and report it.
fg_PlayerPosition<public>(Player:player)<transacts><decides>:vector3 =
    Char := Player.GetFortCharacter[]
    Old := Char.GetTransform().Translation
    vector3{Forward := Old.X, Left := -Old.Y, Up := Old.Z}

# The player's position relative to an entity (player minus entity), in NEW axes.
fg_OffsetFrom<public>(Player:player, Target:entity)<transacts><decides>:vector3 =
    P := fg_PlayerPosition[Player]
    T := Target.GetTransform().Translation
    vector3{Forward := P.Forward - T.Forward, Left := P.Left - T.Left, Up := P.Up - T.Up}

fg_Length<public>(V:vector3):float = Sqrt(V.Forward * V.Forward + V.Left * V.Left + V.Up * V.Up)

# All entities carrying a marker of this kind (start spots, a gallery...).
fg_Markers<public>(From:entity, Kind:string)<transacts>:[]entity =
    if (Sim := From.GetSimulationEntity[]):
        for (Holder : Sim.FindDescendantEntitiesWithComponent(fg_marker_component), M := Holder.GetComponent[fg_marker_component], M.Kind = Kind):
            Holder
    else:
        array{}
