# fg_game_manager - the rules authority and shared match state (uefn-pack 0.2.0).
# Forge architecture: "rules-authority" and "match-state" roles. One per island, on an entity called GameManager.
# It owns rounds, the timer, scores, checkpoints, finish order and who is out. Other components send it commands
# (AddScore, MarkOut, ReachCheckpoint, Finish, Hit) and listen to its events. Started by fg_bootstrap_device.
#
# 0.2.0: the 0.1 build's compile fixes (<transacts> on queries); the Finish win rule for courses and races (checkpoints,
# finish order, run times, a personal best saved between sessions); respawn at the last checkpoint below a height or on a
# hazard hit; an optional lobby between rounds; events for UI, sound and effects to listen to.
# OpenSession (climbs): no rounds; everyone climbs at their own pace, falls are real (no teleport) until a player drops
# below RespawnBelowHeight, then they go back to their last checkpoint ("zone banner"); height, best height, run time
# and a resume point are saved between sessions.
# Lines marked CHECK were not compiled in a build yet.

using { /Verse.org/Simulation }
using { /Verse.org/SceneGraph }
using { /Verse.org/SpatialMath }
using { /Fortnite.com/Playspaces }
using { /UnrealEngine.com/Temporary/Diagnostics }

fg_win_rule<public> := enum:
    Timer          # highest score when the time runs out
    Target         # first to TargetScore (or highest when the time runs out)
    LastStanding   # last player not out (or highest score when the time runs out)
    Finish         # first across the finish wins; the round ends when everyone has finished or the time runs out

# A player's record, kept between sessions (Verse persistence). CHECK: persistable class at module scope.
fg_saved_best<public> := class<final><persistable>:
    BestSeconds<public>:float = 0.0
    Runs<public>:int = 0
    Finishes<public>:int = 0
    BestAltitude<public>:float = 0.0
    # Where to put the player back when they rejoin an open session (their last checkpoint). Resume = false: none.
    Resume<public>:logic = false
    ResumeForward<public>:float = 0.0
    ResumeLeft<public>:float = 0.0
    ResumeUp<public>:float = 0.0
    ResumeYaw<public>:float = 0.0
    ResumeCheckpoint<public>:int = 0

var FgSavedBest:weak_map(player, fg_saved_best) = map{}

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
    # Every other rule: below this height a player goes back to their last checkpoint (or the start).
    @editable
    RespawnBelowHeight:float = -1500.0
    # Finish rule: how many checkpoints the course has (for the HUD: "Checkpoint 2/5").
    @editable
    CheckpointCount:int = 0
    # Which way players face at the start markers, in degrees (yaw).
    @editable
    StartYawDegrees:float = 0.0
    # Seconds in the lobby (fg_marker_component Kind "lobby") before each round. 0 skips the lobby.
    @editable
    LobbySeconds:int = 0
    # A climb: no rounds, no countdown, no round timer. Each player's run starts when they join (or restart).
    @editable
    OpenSession:logic = false
    # The height (cm, world Up) that counts as 0 m on the height meter.
    @editable
    GroundHeight:float = 0.0

    RoundStartedEvent<public>:event() = event(){}
    RoundEndedEvent<public>:event() = event(){}
    CountdownEvent<public>:event(int) = event(int){}
    ScoreChangedEvent<public>:event(player) = event(player){}
    PlayerOutEvent<public>:event(player) = event(player){}
    CheckpointEvent<public>:event(player) = event(player){}
    FinishedEvent<public>:event(player) = event(player){}
    RespawnedEvent<public>:event(player) = event(player){}

    var MaybePlayspace:?fort_playspace = false
    var Scores:[player]int = map{}
    var Out:[player]logic = map{}
    var Checkpoints:[player]int = map{}
    var CheckpointSpots:[player]vector3 = map{}
    var CheckpointYaws:[player]float = map{}
    var FinishTimes:[player]float = map{}
    var FinishOrder:[]player = array{}
    var Running:logic = false
    var RoundNumber:int = 0
    var SecondsLeft:int = 0
    var RoundStartTime:float = 0.0
    var RunStarts:[player]float = map{}
    var HighestUp:[player]float = map{}
    WinNow:event() = event(){}
    HUD:fg_hud = fg_hud{}

    # ---- queries (anyone may read) ----

    IsRunning<public>()<transacts><decides>:void = Running?

    GetPlayers<public>()<transacts>:[]player =
        if (P := MaybePlayspace?) then P.GetPlayers() else array{}

    ScoreOf<public>(Player:player)<transacts>:int = Scores[Player] or 0

    IsOut<public>(Player:player)<transacts><decides>:void = Out[Player]?

    CheckpointOf<public>(Player:player)<transacts>:int = Checkpoints[Player] or 0

    HasFinished<public>(Player:player)<transacts><decides>:void =
        FinishTimes[Player] >= 0.0

    # The place a player finished in (1 for first), or 0 if they have not finished.
    PlaceOf<public>(Player:player)<transacts>:int =
        var Place:int = 0
        for (Index -> P : FinishOrder, P = Player):
            set Place = Index + 1
        Place

    FinishTimeOf<public>(Player:player)<transacts>:float = FinishTimes[Player] or 0.0

    # Seconds since the round started (0 outside a round).
    RunSeconds<public>()<transacts>:float =
        if (Running?) then GetSimulationElapsedTime() - RoundStartTime else 0.0   # CHECK: GetSimulationElapsedTime

    # A player's own run time: since the round started, or in an open session since they joined or restarted.
    RunSecondsOf<public>(Player:player)<transacts>:float =
        if (OpenSession?, Started := RunStarts[Player]) then GetSimulationElapsedTime() - Started else RunSeconds()

    # Height above GroundHeight in metres, now and the best this session.
    AltitudeOf<public>(Player:player)<transacts>:float =
        if (Pos := fg_PlayerPosition[Player]) then Max(0.0, (Pos.Up - GroundHeight) / 100.0) else 0.0

    HighestOf<public>(Player:player)<transacts>:float = HighestUp[Player] or 0.0

    BestAltitudeOf<public>(Player:player)<transacts>:float =
        Saved := if (S := FgSavedBest[Player]) then S.BestAltitude else 0.0
        Max(Saved, HighestOf(Player))

    BestOf<public>(Player:player)<transacts>:float =
        if (Saved := FgSavedBest[Player]) then Saved.BestSeconds else 0.0

    # ---- commands (the one owner changes its data; a refused command returns false) ----

    Start<public>(Playspace:fort_playspace):void =
        if (MaybePlayspace?):
            return   # already started
        set MaybePlayspace = option{Playspace}
        Playspace.PlayerRemovedEvent().Subscribe(OnPlayerRemoved)
        if (OpenSession?):
            Playspace.PlayerAddedEvent().Subscribe(OnPlayerJoined)
            spawn{ RunOpen() }
        else:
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

    # A checkpoint reached: only a higher Index than the player's last one counts. Spot is where they come back to.
    ReachCheckpoint<public>(Player:player, Index:int, Spot:vector3, YawDegrees:float):logic =
        if (not Running?):
            return false
        if (Out[Player]? or HasFinished[Player]):
            return false
        if (Index <= CheckpointOf(Player)):
            return false
        if (set Checkpoints[Player] = Index) {}
        if (set CheckpointSpots[Player] = Spot) {}
        if (set CheckpointYaws[Player] = YawDegrees) {}
        if (OpenSession?):
            SaveResume(Player, Index, Spot, YawDegrees)
        CheckpointEvent.Signal(Player)
        UpdateHud()
        true

    # Crossing the finish. Records the time and place, updates the saved best, moves the player to the gallery.
    Finish<public>(Player:player):logic =
        if (not Running?):
            return false
        if (Out[Player]? or HasFinished[Player]):
            return false
        Time := RunSecondsOf(Player)
        if (set FinishTimes[Player] = Time) {}
        set FinishOrder += array{Player}
        SaveRun(Player, option{Time})
        if (OpenSession?):
            ClearResume(Player)
        FinishedEvent.Signal(Player)
        SendToGallery(Player)
        if (not OpenSession?, WinRule = fg_win_rule.Finish, FinishOrder.Length >= GetPlayers().Length):
            WinNow.Signal()
        UpdateHud()
        true

    # Open sessions: start a new run from the bottom (a restart pad at the top, or the title screen's "Climb again").
    Restart<public>(Player:player):logic =
        if (not OpenSession?):
            return false
        set Checkpoints = RemoveKey(Checkpoints, Player)
        set CheckpointSpots = RemoveKey(CheckpointSpots, Player)
        set FinishTimes = RemoveKey(FinishTimes, Player)
        set FinishOrder = for (P : FinishOrder, P <> Player):
            P
        if (set RunStarts[Player] = GetSimulationElapsedTime()) {}
        if (set Scores[Player] = 0) {}
        ClearResume(Player)
        PlaceAt(array{Player}, "start", StartYawDegrees)
        RespawnedEvent.Signal(Player)
        UpdateHud()
        true

    # A hazard touched the player. LastStanding: out. Every other rule: back to the last checkpoint.
    Hit<public>(Player:player):logic =
        if (not Running?):
            return false
        if (Out[Player]? or HasFinished[Player]):
            return false
        if (WinRule = fg_win_rule.LastStanding):
            return MarkOut(Player)
        SendToCheckpoint(Player)
        true

    SendToCheckpoint<public>(Player:player):void =
        if (Spot := CheckpointSpots[Player]):
            Yaw := CheckpointYaws[Player] or StartYawDegrees
            if (not fg_TeleportPlayer[Player, Spot.Forward, Spot.Left, Spot.Up + 100.0, Yaw]):
                Print("fg_game_manager: could not move a player to their checkpoint")
        else:
            PlaceAt(array{Player}, "start", StartYawDegrees)
        RespawnedEvent.Signal(Player)

    # ---- the open session (climbs) ----

    RunOpen()<suspends>:void =
        WaitForPlayers()
        set Running = true
        RoundStartedEvent.Signal()
        for (P : GetPlayers()):
            OnPlayerJoined(P)
        race:
            WatchFalls()
            loop:
                Sleep(0.5)
                UpdateHud()

    OnPlayerJoined(Player:player):void =
        if (not OpenSession?):
            return
        if (set RunStarts[Player] = GetSimulationElapsedTime()) {}
        spawn{ PlaceOnJoin(Player) }

    # Back at the saved resume point if there is one, else at the start. Waits for the character to exist.
    PlaceOnJoin(Player:player)<suspends>:void =
        Sleep(1.0)
        if (Saved := FgSavedBest[Player], Saved.Resume?):
            if (set Checkpoints[Player] = Saved.ResumeCheckpoint) {}
            Spot := vector3{Forward := Saved.ResumeForward, Left := Saved.ResumeLeft, Up := Saved.ResumeUp}
            if (set CheckpointSpots[Player] = Spot) {}
            if (set CheckpointYaws[Player] = Saved.ResumeYaw) {}
            if (not fg_TeleportPlayer[Player, Spot.Forward, Spot.Left, Spot.Up + 100.0, Saved.ResumeYaw]):
                Print("fg_game_manager: could not move a returning player to their resume point")
        else:
            PlaceAt(array{Player}, "start", StartYawDegrees)

    SaveResume(Player:player, Index:int, Spot:vector3, YawDegrees:float):void =
        Old := FgSavedBest[Player] or fg_saved_best{}
        if (set FgSavedBest[Player] = fg_saved_best{
                BestSeconds := Old.BestSeconds, Runs := Old.Runs, Finishes := Old.Finishes,
                BestAltitude := Max(Old.BestAltitude, HighestOf(Player)),
                Resume := true, ResumeForward := Spot.Forward, ResumeLeft := Spot.Left, ResumeUp := Spot.Up,
                ResumeYaw := YawDegrees, ResumeCheckpoint := Index}) {}

    ClearResume(Player:player):void =
        Old := FgSavedBest[Player] or fg_saved_best{}
        if (set FgSavedBest[Player] = fg_saved_best{
                BestSeconds := Old.BestSeconds, Runs := Old.Runs, Finishes := Old.Finishes,
                BestAltitude := Max(Old.BestAltitude, HighestOf(Player))}) {}

    # ---- the round loop ----

    RunRounds()<suspends>:void =
        loop:
            WaitForPlayers()
            Lobby()
            set Scores = map{}
            set Out = map{}
            set Checkpoints = map{}
            set CheckpointSpots = map{}
            set CheckpointYaws = map{}
            set FinishTimes = map{}
            set FinishOrder = array{}
            set RoundNumber += 1
            PlaceAt(GetPlayers(), "start", StartYawDegrees)
            Countdown()
            set RoundStartTime = GetSimulationElapsedTime()
            set Running = true
            RoundStartedEvent.Signal()
            race:
                TickClock()
                WinNow.Await()
                WatchFalls()
            set Running = false
            for (P : GetPlayers(), not HasFinished[P]):
                SaveRun(P, false)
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

    Lobby()<suspends>:void =
        if (LobbySeconds <= 0):
            return
        PlaceAt(GetPlayers(), "lobby", StartYawDegrees)
        var N:int = LobbySeconds
        loop:
            if (N <= 0):
                break
            for (P : GetPlayers()):
                Best := BestOf(P)
                BestLine := if (Best > 0.0) then "    Your best {fg_FormatSeconds(Best)} s" else ""
                HUD.Show(P, "Next run in {N}{BestLine}")
            Sleep(1.0)
            set N -= 1

    Countdown()<suspends>:void =
        var N:int = CountdownSeconds
        loop:
            if (N <= 0):
                break
            CountdownEvent.Signal(N)
            for (P : GetPlayers()):
                HUD.Show(P, "Round {RoundNumber} starts in {N}")
            Sleep(1.0)
            set N -= 1
        CountdownEvent.Signal(0)

    TickClock()<suspends>:void =
        set SecondsLeft = RoundSeconds
        UpdateHud()
        loop:
            if (SecondsLeft <= 0):
                break
            Sleep(1.0)
            set SecondsLeft -= 1
            UpdateHud()

    # LastStanding: below OutBelowHeight is out. Every other rule: below RespawnBelowHeight goes back to the checkpoint.
    # Never ends on its own.
    WatchFalls()<suspends>:void =
        loop:
            Sleep(0.25)
            for (P : GetPlayers(), not Out[P]?, not HasFinished[P], Pos := fg_PlayerPosition[P]):
                Height := (Pos.Up - GroundHeight) / 100.0
                if (Height > HighestOf(P)):
                    if (set HighestUp[P] = Height) {}
                if (WinRule = fg_win_rule.LastStanding):
                    if (Pos.Up < OutBelowHeight):
                        MarkOut(P)
                else if (Pos.Up < RespawnBelowHeight):
                    SendToCheckpoint(P)

    StillIn()<transacts>:[]player =
        for (P : GetPlayers(), not Out[P]?):
            P

    SaveRun(Player:player, Time:?float):void =
        Old := FgSavedBest[Player] or fg_saved_best{}
        var Best:float = Old.BestSeconds
        var Finishes:int = Old.Finishes
        if (T := Time?):
            set Finishes += 1
            if (Best <= 0.0 or T < Best):
                set Best = T
        if (set FgSavedBest[Player] = fg_saved_best{
                BestSeconds := Best, Runs := Old.Runs + 1, Finishes := Finishes,
                BestAltitude := Max(Old.BestAltitude, HighestOf(Player)),
                Resume := Old.Resume, ResumeForward := Old.ResumeForward, ResumeLeft := Old.ResumeLeft,
                ResumeUp := Old.ResumeUp, ResumeYaw := Old.ResumeYaw, ResumeCheckpoint := Old.ResumeCheckpoint}) {}

    # ---- placing players (fg_marker_component entities: Kind "start", "lobby" and "gallery") ----

    PlaceAt(Players:[]player, Kind:string, YawDegrees:float):void =
        Spots := fg_Markers(Entity, Kind)
        if (Spots.Length = 0):
            return   # no markers of this kind: players stay where they are
        for (Index -> P : Players, Spot := Spots[Mod[Index, Spots.Length]]):
            T := Spot.GetTransform().Translation
            if (not fg_TeleportPlayer[P, T.Forward, T.Left, T.Up + 100.0, YawDegrees]):
                Print("fg_game_manager: could not move a player to a {Kind} marker")

    SendToGallery(Player:player):void =
        PlaceAt(array{Player}, "gallery", StartYawDegrees)

    # ---- what players see (fg_hud; a UMG HUD reads the same queries) ----

    UpdateHud():void =
        for (P : GetPlayers()):
            HUD.Show(P, HudLine(P))

    HudLine(P:player)<transacts>:string =
        if (OpenSession?):
            if (Place := PlaceOf(P), Place > 0):
                return "You reached the top in {fg_FormatClock(FinishTimeOf(P))}    Best height {Floor[BestAltitudeOf(P)] or 0} m"
            return "Height {Floor[AltitudeOf(P)] or 0} m    Best {Floor[BestAltitudeOf(P)] or 0} m    Time {fg_FormatClock(RunSecondsOf(P))}"
        if (WinRule = fg_win_rule.Finish):
            Place := PlaceOf(P)
            if (Place > 0):
                return "Finished {fg_Ordinal(Place)} in {fg_FormatSeconds(FinishTimeOf(P))} s    Coins {ScoreOf(P)}"
            Of := if (CheckpointCount > 0) then "/{CheckpointCount}" else ""
            return "Time {SecondsLeft}    Checkpoint {CheckpointOf(P)}{Of}    Coins {ScoreOf(P)}"
        Status := if (Out[P]?) then "  (out)" else ""
        Goal := if (WinRule = fg_win_rule.Target) then " / {TargetScore}" else ""
        "Round {RoundNumber}    Time {SecondsLeft}    Score {ScoreOf(P)}{Goal}{Status}"

    ShowResult():void =
        Winners := WinnersOfRound()
        for (P : GetPlayers()):
            Won := if (Winners.Find[P]) then true else false
            Line := if (Won?) then "You win round {RoundNumber}!" else "Round {RoundNumber} over"
            Best := BestOf(P)
            Extra := if (WinRule = fg_win_rule.Finish, Best > 0.0) then "    Best {fg_FormatSeconds(Best)} s" else ""
            HUD.Show(P, "{Line}    Coins {ScoreOf(P)}{Extra}    Next round soon")

    WinnersOfRound()<transacts>:[]player =
        if (WinRule = fg_win_rule.LastStanding, Left := StillIn(), Left.Length = 1):
            return Left
        if (WinRule = fg_win_rule.Finish, First := FinishOrder[0]):
            return array{First}
        var Best:int = -1
        for (P : GetPlayers(), ScoreOf(P) > Best):
            set Best = ScoreOf(P)
        for (P : GetPlayers(), ScoreOf(P) = Best):
            P

    OnPlayerRemoved(Player:player):void =
        HUD.Forget(Player)
        if (OpenSession?):
            Old := FgSavedBest[Player] or fg_saved_best{}
            if (set FgSavedBest[Player] = fg_saved_best{
                    BestSeconds := Old.BestSeconds, Runs := Old.Runs, Finishes := Old.Finishes,
                    BestAltitude := Max(Old.BestAltitude, HighestOf(Player)),
                    Resume := Old.Resume, ResumeForward := Old.ResumeForward, ResumeLeft := Old.ResumeLeft,
                    ResumeUp := Old.ResumeUp, ResumeYaw := Old.ResumeYaw, ResumeCheckpoint := Old.ResumeCheckpoint}) {}
            set RunStarts = RemoveKey(RunStarts, Player)
            set HighestUp = RemoveKey(HighestUp, Player)
        if (Running?, WinRule = fg_win_rule.LastStanding, StillIn().Length <= 1):
            WinNow.Signal()
        if (Running?, WinRule = fg_win_rule.Finish, FinishOrder.Length >= GetPlayers().Length, GetPlayers().Length > 0):
            WinNow.Signal()

# A map without one player's entry (Verse maps have no remove). CHECK: a generic function over [player]t.
RemoveKey<public>(Map:[player]t, Who:player where t:type)<transacts>:[player]t =
    var Kept:[player]t = map{}
    for (P -> V : Map, P <> Who):
        if (set Kept[P] = V) {}
    Kept
