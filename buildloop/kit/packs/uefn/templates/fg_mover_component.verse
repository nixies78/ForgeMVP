# fg_mover_component - moves its entity back and forth, spins it or swings it (uefn-pack 0.2.0, not compiled yet).
# Moving platforms, sweeper arms, pistons, swinging logs. Put it on the entity with the mesh; children move with it.
# CHECK: whether a mesh moved with SetGlobalTransform carries a standing player and pushes one it hits. If players slide
# off moving platforms in the play-test, report it (stage "gameplay", cause "engine limit") and keep platforms slow.

using { /Verse.org/Simulation }
using { /Verse.org/SceneGraph }
using { /Verse.org/SpatialMath }

fg_move_kind<public> := enum:
    Slide   # back and forth along (MoveForward, MoveLeft, MoveUp), easing at the ends
    Spin    # turns around the vertical axis at DegreesPerSecond
    Swing   # rocks around the vertical axis by +/- SwingDegrees (a sweeper that sweeps and comes back)

fg_mover_component<public> := class<final_super>(component):
    @editable
    Kind:fg_move_kind = fg_move_kind.Slide
    # Slide: how far the far end is from where the entity was placed, in cm (world axes).
    @editable
    MoveForward:float = 0.0
    @editable
    MoveLeft:float = 600.0
    @editable
    MoveUp:float = 0.0
    # Slide and Swing: seconds for one full there-and-back.
    @editable
    PeriodSeconds:float = 4.0
    # Spin: degrees per second (negative turns the other way).
    @editable
    DegreesPerSecond:float = 90.0
    # Swing: how far each way, in degrees.
    @editable
    SwingDegrees:float = 60.0
    # Start part-way through the cycle (0 to 1), so a row of movers do not move in step.
    @editable
    Phase:float = 0.0
    # Spin and Swing: the yaw it was placed at, in degrees (Spin and Swing set the whole rotation, as the 0.1 pickup did).
    @editable
    BaseYawDegrees:float = 0.0
    @editable
    StepSeconds:float = 0.033

    OnSimulate<override>()<suspends>:void =
        Start := Entity.GetTransform()
        var T:float = Phase * PeriodSeconds
        loop:
            Sleep(StepSeconds)
            set T += StepSeconds
            Entity.SetGlobalTransform(At(Start, T))

    At(Start:transform, T:float)<transacts>:transform =
        Wave := 0.5 - 0.5 * Cos(2.0 * PiFloat * T / Max(PeriodSeconds, 0.1))   # 0 -> 1 -> 0, eased
        if (Kind = fg_move_kind.Slide):
            P := Start.Translation
            return transform{Translation := vector3{Forward := P.Forward + MoveForward * Wave, Left := P.Left + MoveLeft * Wave, Up := P.Up + MoveUp * Wave}, Rotation := Start.Rotation, Scale := Start.Scale}
        Yaw := if (Kind = fg_move_kind.Spin) then DegreesPerSecond * T else SwingDegrees * (2.0 * Wave - 1.0)
        transform{Translation := Start.Translation, Rotation := MakeRotationFromYawPitchRollDegrees(BaseYawDegrees + Yaw, 0.0, 0.0), Scale := Start.Scale}
