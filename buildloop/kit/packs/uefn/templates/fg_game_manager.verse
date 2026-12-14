# fg_game_manager - the rules authority and shared match state (uefn-pack 0.1.0).
# Forge architecture: "rules-authority" and "match-state" roles. One per island, on an entity called GameManager.
# It owns rounds, the timer, scores and who is out. Other components send it commands (AddScore, MarkOut) and listen to
# its events (RoundStartedEvent, RoundEndedEvent, ScoreChangedEvent). Started by fg_bootstrap_device.

using { /Verse.org/Simulation }
using { /Verse.org/SceneGraph }
using { /Verse.org/SpatialMath }
using { /Fortnite.com/Playspaces }
using { /UnrealEngine.com/Temporary/Diagnostics }

fg_win_rule<public> := enum:
    Timer          # highest score when the time runs out
    Target         # first to TargetScore (or highest when the time runs out)
    LastStanding   # last player not out (or highest score when the time runs out)

fg_game_manager_component<public> := class<final_super>(component):
    @editable
    WinRule:fg_win_rule = fg_win_rule.Timer
    @editable
    RoundSeconds:int = 90
    @editable
    TargetScore:int = 20
    @editable
    MinPlayers:int = 1
    @editable
    CountdownSeconds:int = 3
    @editable
    ResultSeconds:float = 6.0
    # Below this height (cm, world Up) a player counts as out. Only used by LastStanding.
    @editable
    OutBelowHeight:float = -500.0

    RoundStartedEvent<public>:event() = event(){}
    RoundEndedEvent<public>:event() = event(){}
    ScoreChangedEvent<public>:event(player) = event(player){}
    PlayerOutEvent<public>:event(player) = event(player){}

    var MaybePlayspace:?fort_playspace = false
    var Scores:[player]int = map{}
    var Out:[player]logic = map{}
    var Running:logic = false
    var RoundNumber:int = 0
    var SecondsLeft:int = 0
    var Banner:string = ""
    WinNow:event() = event(){}
    HUD:fg_hud = fg_hud{}

    # ---- queries (anyone may read) ----

    IsRunning<public>()<transacts><decides>:void = Running?

    GetPlayers<public>():[]player =
        if (P := MaybePlayspace?) then P.GetPlayers() else array{}

    ScoreOf<public>(Player:player):int = Scores[Player] or 0

    IsOut<public>(Player:player)<transacts><decides>:void = Out[Player]?

    # ---- commands (the one owner changes its data; a refused command returns false) ----

    Start<public>(Playspace:fort_playspace):void =
        if (MaybePlayspace?):
            return   # already started
        set MaybePlayspace = option{Playspace}
        Playspace.PlayerRemovedEvent().Subscribe(OnPlayerRemoved)
        spawn{ RunRounds() }

    AddScore<public>(Player:player, Points:int):logic =
        if (not Running?):
            return false
        if (Out[Player]?):
            return false
        NewScore := ScoreOf(Player) + Points
        if (set Scores[Player] = NewScore) {}
        ScoreChangedEvent.Signal(Player)
        UpdateHud()
        if (WinRule = fg_win_rule.Target, NewScore >= TargetScore):
            WinNow.Signal()
        true

    MarkOut<public>(Player:player):logic =
        if (not Running?):
            return false
        if (Out[Player]?):
            return false
        if (set Out[Player] = true) {}
        PlayerOutEvent.Signal(Player)
        SendToGallery(Player)
        if (WinRule = fg_win_rule.LastStanding, StillIn().Length <= 1):
            WinNow.Signal()
        UpdateHud()
        true

    # ---- the round loop ----

    RunRounds()<suspends>:void =
        loop:
            WaitForPlayers()
            set Scores = map{}
            set Out = map{}
            set RoundNumber += 1
            PlacePlayersAtStart()
            Countdown()
            set Running = true
            RoundStartedEvent.Signal()
            race:
                TickClock()
                WinNow.Await()
                WatchFalls()
            set Running = false
            RoundEndedEvent.Signal()
            ShowResult()
            Sleep(ResultSeconds)

    WaitForPlayers()<suspends>:void =
        loop:
            if (GetPlayers().Length >= MinPlayers):
                break
            for (P : GetPlayers()):
                HUD.Show(P, "Waiting for players ({GetPlayers().Length}/{MinPlayers})")
            Sleep(1.0)

    Countdown()<suspends>:void =
        var N:int = CountdownSeconds
        loop:
            if (N <= 0):
                break
            for (P : GetPlayers()):
                HUD.Show(P, "Round {RoundNumber} starts in {N}")
            Sleep(1.0)
            set N -= 1

    TickClock()<suspends>:void =
        set SecondsLeft = RoundSeconds
        UpdateHud()
        loop:
            if (SecondsLeft <= 0):
                break
            Sleep(1.0)
            set SecondsLeft -= 1
            UpdateHud()

    # LastStanding only: a player whose character drops below OutBelowHeight is out. Never ends on its own.
    WatchFalls()<suspends>:void =
        if (WinRule <> fg_win_rule.LastStanding):
            Sleep(Inf)
        loop:
            Sleep(0.25)
            for (P : GetPlayers(), not Out[P]?, Pos := fg_PlayerPosition[P], Pos.Up < OutBelowHeight):
                MarkOut(P)

    StillIn():[]player =
        for (P : GetPlayers(), not Out[P]?):
            P

    # ---- placing players (uses fg_marker_component entities: Kind "start" and "gallery") ----

    PlacePlayersAtStart():void =
        Starts := fg_Markers(Entity, "start")
        if (Starts.Length = 0):
            return   # no start markers: players stay where they spawned
        for (Index -> P : GetPlayers(), Spot := Starts[Mod[Index, Starts.Length]]):
            T := Spot.GetTransform().Translation
            if (not fg_TeleportPlayer[P, T.Forward, T.Left, T.Up + 100.0, 0.0]):
                Print("fg_game_manager: could not move a player to the start")

    SendToGallery(Player:player):void =
        Galleries := fg_Markers(Entity, "gallery")
        if (Spot := Galleries[0]):
            T := Spot.GetTransform().Translation
            if (not fg_TeleportPlayer[Player, T.Forward, T.Left, T.Up + 100.0, 0.0]):
                Print("fg_game_manager: could not move a player to the gallery")

    # ---- what players see ----

    UpdateHud():void =
        for (P : GetPlayers()):
            Status := if (Out[P]?) then "  (out)" else ""
            Goal := if (WinRule = fg_win_rule.Target) then " / {TargetScore}" else ""
            HUD.Show(P, "Round {RoundNumber}    Time {SecondsLeft}    Score {ScoreOf(P)}{Goal}{Status}")

    ShowResult():void =
        Winners := WinnersOfRound()
        for (P : GetPlayers()):
            Won := if (Winners.Find[P]) then true else false
            Line := if (Won?) then "You win round {RoundNumber}!" else "Round {RoundNumber} over"
            HUD.Show(P, "{Line}    Your score {ScoreOf(P)}    Next round soon")

    WinnersOfRound():[]player =
        if (WinRule = fg_win_rule.LastStanding, Left := StillIn(), Left.Length = 1):
            return Left
        var Best:int = -1
        for (P : GetPlayers(), ScoreOf(P) > Best):
            set Best = ScoreOf(P)
        for (P : GetPlayers(), ScoreOf(P) = Best):
            P

    OnPlayerRemoved(Player:player):void =
        HUD.Forget(Player)
        if (Running?, WinRule = fg_win_rule.LastStanding, StillIn().Length <= 1):
            WinNow.Signal()
