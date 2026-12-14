# Overwatch 2: judge's verdict (wave 1)

**Better layout: Haiku, narrowly (27/35 against Gemini's 26/35).** Both files pass the checker with 0 errors: Haiku's 8 scenarios pass and its 11 tables are tuned; Gemini's 6 scenarios pass and its 16 tables are tuned.

**Haiku** covers less but gets it right. The control point is a real chain: per-team presence tallies feed a capture timer, which feeds a rounds tally, which feeds win-tally-target. The respawn delay, the shield soak and ammo paid as a cost attribute are all shown. A role-capped hero pick is built as an extension, which is justified, although its HeroDefs table was not needed: the role already sits in the startTags. One of its gaps is false: PauseTimer does keep a timer's remaining time. It has no payload and no crowd control.

**Gemini** is broader and uses no extensions: payload through lanes, a stun, Nano Boost, passives through content triggers, overtime and XP. But its payload arrives because the scenario sends StopLane by hand, Control capture is a hand-sent SetTally, and one scenario puts Soldier's own Visor buff on the enemy. It also calls layered health a strength, which is false: resistedBy reads the armour value as a percent, never drains it, and also cuts shield damage.

## Top disagreements
- **Armour and shield layering:** Haiku says the model cannot do it, Gemini says it does it natively. Haiku is right: only one attribute can soak a hit.
- **Payload:** Haiku says it cannot be expressed. Gemini shows stop and resume work, and only speed by pusher count and rollback are missing. Gemini is closer.
- **Contested capture:** Haiku says progress is lost. That is false, since a paused timer keeps its time. Gemini's overtime fuse gap is only partly true, because links can build it.
- **Save setting:** "server" (Gemini) is correct, not "scores".

## What both missed (replayed in scratch copies)
- **Dead heroes stay active.** Kill only marks the hero dead. In the replay, the corpse kept the point contested for 66 seconds and could still fire and charge its ultimate. It also stays in the registry next to its respawned copy.
- **Ultimate is lost on death.** Ultimate charge is stored on the entity, and a respawn creates a new one, so 60% becomes 0. Gemini saw the same loss for a hero swap.
- **Maximums are fixed at spawn.** No command can raise a hero's maximum, so perks and overhealth cannot be expressed.
- **Damage and crit are rolled twice** in ApplyEffect, once for the shield and once for health. The dry run's single random value hides this.
- **Zone occupancy is never updated in the dry run**, so links that test occupancy are proven only against seeded data.
- In-match perks (Overwatch 2's hero levels) were laid out by neither.

## Merged verdict
**5/10, 58% fit.** The hero kit fits. The match and life cycle do not: role-locked picks and swaps, layered armour, ultimate surviving death, recharging charges, payload speed, hit location and lag compensation.

There are 16 verified gaps. 8 involve the judge, and 4 of those were found by the judge alone. The second pass found 5 of the gaps. Two false claims were caught.
