# fg_teleport - moves a player's character (uefn-pack 0.2.0).
# fort_character.TeleportTo takes the OLD SpatialMath types (44.00 notes say the new ones are accepted too: CHECK),
# so it lives in its own file and takes plain numbers in the NEW axes (Forward, Left, Up) from the caller.

using { /Verse.org/Simulation }
using { /Fortnite.com/Characters }
using { /UnrealEngine.com/Temporary/SpatialMath }

# Forward = old X, Left = old -Y, Up = old Z (Epic's SpatialMath page).
fg_TeleportPlayer<public>(Player:player, Forward:float, Left:float, Up:float, YawDegrees:float)<transacts><decides>:void =
    Char := Player.GetFortCharacter[]
    Char.TeleportTo[vector3{X := Forward, Y := -Left, Z := Up}, MakeRotationFromYawPitchRollDegrees(YawDegrees, 0.0, 0.0)]
