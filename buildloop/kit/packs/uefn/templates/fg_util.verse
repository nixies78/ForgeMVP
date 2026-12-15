# fg_util - small helpers shared by Forge components (uefn-pack 0.2.0). New SpatialMath only.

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

fg_Length<public>(V:vector3)<transacts>:float = Sqrt(V.Forward * V.Forward + V.Left * V.Left + V.Up * V.Up)

# All entities carrying a marker of this kind (start spots, a gallery...).
fg_Markers<public>(From:entity, Kind:string)<transacts>:[]entity =
    if (Sim := From.GetSimulationEntity[]):
        for (Holder : Sim.FindDescendantEntitiesWithComponent(fg_marker_component), M := Holder.GetComponent[fg_marker_component], M.Kind = Kind):
            Holder
    else:
        array{}

# Seconds to one decimal place, for the HUD ("42.3"). CHECK: Round[] on float is <decides>; int / int is a rational and
# Floor() of a rational is an int.
fg_FormatSeconds<public>(Seconds:float)<transacts>:string =
    if (Tenths := Round[Seconds * 10.0], Whole := Floor(Tenths / 10)):
        "{Whole}.{Tenths - Whole * 10}"
    else:
        "{Seconds}"

# 1 -> "1st", 2 -> "2nd", 11 -> "11th".
fg_Ordinal<public>(N:int)<transacts>:string =
    Tens := Mod[N, 100] or 0
    Ones := Mod[N, 10] or 0
    Suffix := if (Tens >= 11 and Tens <= 13) then "th" else if (Ones = 1) then "st" else if (Ones = 2) then "nd" else if (Ones = 3) then "rd" else "th"
    "{N}{Suffix}"

# The player is inside a box around the entity (world axes, half sizes in cm).
fg_InBox<public>(Player:player, Target:entity, HalfForward:float, HalfLeft:float, HalfUp:float)<transacts><decides>:void =
    O := fg_OffsetFrom[Player, Target]
    Abs(O.Forward) <= HalfForward
    Abs(O.Left) <= HalfLeft
    Abs(O.Up) <= HalfUp

# Seconds as a clock: "4:07" or "1:02:45". CHECK: Quotient[] and Mod[] on ints are <decides>.
fg_FormatClock<public>(Seconds:float)<transacts>:string =
    if (Total := Floor[Seconds], H := Quotient[Total, 3600], M := Mod[Quotient[Total, 60], 60], S := Mod[Total, 60]):
        Pad := if (S < 10) then "0" else ""
        if (H > 0):
            MPad := if (M < 10) then "0" else ""
            return "{H}:{MPad}{M}:{Pad}{S}"
        return "{M}:{Pad}{S}"
    "0:00"
