# fg_hud - one line of text per player, top centre (uefn-pack 0.1.0).
# UI needs the OLD SpatialMath module (vector2), so this file imports it and nothing here imports /Verse.org/SpatialMath.
# Presentation only: the game manager decides what each player sees.

using { /Verse.org/Simulation }
using { /Fortnite.com/UI }
using { /UnrealEngine.com/Temporary/UI }
using { /UnrealEngine.com/Temporary/SpatialMath }

fg_Text<localizes>(S:string):message = "{S}"

fg_hud<public> := class:
    var Lines:[player]text_block = map{}

    Show<public>(Player:player, Text:string):void =
        if (Existing := Lines[Player]):
            Existing.SetText(fg_Text(Text))
        else if (PlayerUI := GetPlayerUI[Player]):
            Block := text_block{DefaultText := fg_Text(Text)}
            Canvas := canvas:
                Slots := array:
                    canvas_slot:
                        Anchors := anchors{Minimum := vector2{X := 0.5, Y := 0.06}, Maximum := vector2{X := 0.5, Y := 0.06}}
                        Alignment := vector2{X := 0.5, Y := 0.0}
                        SizeToContent := true
                        Widget := Block
            PlayerUI.AddWidget(Canvas)
            if (set Lines[Player] = Block) {}

    Forget<public>(Player:player):void =
        set Lines = RemovePlayer(Lines, Player)

RemovePlayer(Lines:[player]text_block, Who:player):[player]text_block =
    var Kept:[player]text_block = map{}
    for (P -> B : Lines, P <> Who):
        if (set Kept[P] = B) {}
    Kept
