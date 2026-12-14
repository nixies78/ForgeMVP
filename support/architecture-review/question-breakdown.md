# The guide's questions, worked out from twenty games (2026-12-13)

**Goal.** A beginner answers plain questions; the answers pick modules, strategies and settings on the game
architecture model (v1.1) and fill a game design document and a technical spec good enough to build from. This
document works out which questions those are, which every game needs, which only some do, and in what order to ask
them.

**Sources.** Twenty games laid out on model v1.1:
- The original ten (`public/data/architecture/tests/`), each given a genre pattern and 15-16 tagged questions in
  `support/architecture-review/genre-patterns/<id>.json` (brief: `genre-patterns-brief.md`). GPT-6 Astra wrote
  Factorio and Among Us, Gemini 4 Carbon wrote Stardew Valley and Kingdom Rush, Claude wrote the other six.
- The ten new round-2 games (`new-games-brief.md`), each with `review.genrePattern` in its game file. Astra laid
  out Civilization VI, Gemini 4 Carbon The Sims 4, Claude the other eight.

| Round | Game | Genre | Engine | Score | Fit |
|---|---|---|---|---|---|
| 2 | Fortnite Battle Royale | battle royale | UEFN | 6 | 70% |
| 2 | EA FC-style football | team sports sim | Unity | 6.5 | 68% |
| 2 | Mario Kart-style racer | arcade kart racing | UEFN | 6 | 64% |
| 2 | World of Warcraft | MMORPG | UE | 6 | 62% |
| 2 | Beat Saber | VR rhythm | Unity | 6 | 60% |
| 2 | Minecraft | voxel survival sandbox | Godot | 5 | 60% |
| 2 | Street Fighter 6 | 1v1 fighting | UE | 5 | 55% |
| 2 | The Sims 4 | life sim | Godot | 6 | 55% |
| 2 | Disco Elysium | narrative RPG | Godot | 5 | 50% |
| 2 | Civilization VI | turn-based 4X | Unity | 4 | 25% |
| 1 | the original ten (after ten rounds) | | | 8.6 avg | 92.5% |

The new ten average about 5.6 and 57% fit on their first pass, against 8.6 and 92.5% for the original ten after ten
rounds. That gap is the point of the exercise: it shows where the model and the questions stop.

---

## 1. What the twenty games say

1. **About ten questions are truly shared.** Every game needed players and online, view, how you win and lose,
   session length, what is kept between sessions, platform and input, and how the player moves. These are the core.
2. **The biggest branch is "how does time move?"** Real-time, turns, beat-locked to music, frame-locked rounds,
   or a calendar. That single answer changes the simulation loop, networking model and tuning more than any other.
3. **The second biggest is "what is the world made of?"** A board or grid, a chain of rooms or levels, a track,
   one open map, an editable tile or voxel world, a persistent shared world. This picks `grid`, `levels`,
   `tilemap`, `procgen`, `zones`, `racing`, and the save and streaming needs.
4. **Module questions are reusable across genres.** "Is there money and somewhere to spend it?" appears, almost
   word for word, in Hades, Slay the Spire, Kingdom Rush, Phasmophobia, Stardew Valley and WoW. One well-worded
   question per module covers most of the twenty.
5. **"Unique" questions are mostly feel numbers, not design choices.** Tetris lock delay, Celeste coyote time,
   Street Fighter frame data, Beat Saber timing windows, Rocket League's zero-second rule. A beginner can't answer
   "how many milliseconds?" but can answer "forgiving or strict?". The guide should ask for the feel and fill the
   numbers from a genre default table.
6. **The model is missing a handful of settings that many genres need** (section 7). Camera, save policy,
   session length and platform came up in nearly every file with no place to go.

---

## 2. The order a beginner is guided through

```
Stage A  Core (everyone, ~10 questions)            -> preset, online, win, save, platform, motion
Stage B  Shape (3 branching questions)              -> time model, world shape, main activity
Stage C  Family pick (shown only what Stage B allows) -> one genre pack, or "mix"
Stage D  Module questions (only for modules still open after A-C)
Stage E  Genre pack questions (4-8, from the chosen family)
Stage F  Feel questions (forgiving / strict, short / long, generous / tight) -> tuning defaults
Stage G  Review: show the systems list and the spec outline, let the beginner switch things on or off
```

Rules for every question:
- One idea per question, no engine words, 2-5 answers with a short example game next to each answer.
- Every answer has a default ("Most games like yours do X"), so a beginner can skip.
- A question is skipped when an earlier answer already decides it (each question names what it `dependsOn`).
- Questions that feed the spec are asked before questions that only change look and feel (art comes later).
- The guide never asks for a number a beginner can't know; it asks for a feel and reads numbers from the
  genre pack's defaults table, which the build loop will refine from real builds.

---

## 3. Stage A: core questions every game needs

| # | Question | Example answers | Picks | Feeds spec |
|---|---|---|---|---|
| A1 | How many people play at once, and are they in the same room or online? | just me / 2 on one screen / 2-8 online / 50-100 online / thousands in one world | `online`, net strategy (later), `teams` (later) | Networking |
| A2 | Do they play together, against each other, or some of each? | together / against / teams / secret sides | `teams`, `roles` | Systems: teams |
| A3 | How do you look at the game: from the side, from above, over the shoulder, through the character's eyes, in VR? | side (Celeste) / above (Factorio) / over the shoulder (Fortnite) / first person (Phasmophobia) / VR (Beat Saber) | view (missing setting, see 7), `motion` | Camera, Platform |
| A4 | What do you play it on, and with what? | PC with mouse / controller / phone touch / VR hands | platform (missing setting) | Platform, Input |
| A5 | How long is one sitting, from starting to a natural stopping point? | 2-5 min round / 20 min match / 30-60 min run / a day that never ends | session length (missing setting), `win-timer` | Game flow, Tuning |
| A6 | How do you win, and how do you lose? Or is there no winning? | last one standing / most points / reach the end / survive / no win, it's a sandbox | `win` and its strategy (`win-any`, `win-last-standing`, `win-tally-target`, `win-final-level`, `win-roles`, `win-objectives`, `win-timer`) | Systems: win and lose |
| A7 | What happens when you fail: start over, go back a bit, lose a life, or nothing? | start over (Tetris, Hades) / checkpoint (Celeste) / lose a life / knocked down, a friend can revive (Fortnite) | `spawning` (`spawn-checkpoint`, `spawn-fixed`), `vitals`, `win-lives-out` | Systems: respawn |
| A8 | What is kept when you stop playing? | nothing / high scores / unlocks and upgrades / the whole world | `progression`, `tallies`, save policy (missing) | Save data |
| A9 | What does the player mostly do with their hands? | move and jump / aim and shoot / place and build / choose cards or options / talk / drive | `motion` + move strategy, `combat`, `building`, `cards`, `dialogue`, `vehicles` | Systems: movement, Input |
| A10 | Does the game give points or keep count of things? | score / ranking / just win or lose | `scoring`, `tallies`, `points-formula` | Systems: scoring |

Every one of these feeds the spec. A1, A3, A4, A5 and A8 have no setting in the model yet (section 7).

---

## 4. Stage B: the three shape questions (the main branches)

**B1. How does time move?** This is the biggest fork.

| Answer | Example games | Picks | Spec consequence |
|---|---|---|---|
| Continuously, in real time | Celeste, Hades, Rocket League, Fortnite | default sim loop | fixed tick, prediction online |
| In turns | Slay the Spire, Civilization VI | `turns` + turn strategy | turn order, simultaneous or hot-seat |
| Locked to music | Beat Saber | (extension today: song clock) | audio clock, latency calibration |
| Frame by frame, where fractions of a second decide | Street Fighter 6 | (extension today: frame sim) | fixed frame rate, rollback online |
| On a calendar of days and seasons | Stardew Valley, The Sims 4, Disco Elysium (time moves with talk) | `calendar`, `weather` | day/night, schedules, overnight jobs |
| On a real-world clock that keeps going offline | WoW (resets), Minecraft servers | (missing) | persistence, daily/weekly resets |

**B2. What is the world made of?**

| Answer | Example games | Picks |
|---|---|---|
| A board of squares or hexes | Tetris, Civilization VI | `grid` (+ `grid-lines`), hex is missing |
| A chain of rooms or levels | Celeste, Hades, Slay the Spire | `levels`, `runmap` (branching map) |
| A track or set of lanes | Mario Kart, Kingdom Rush | `racing`, `lanes` |
| One arena or map per match | Rocket League, Among Us, Fortnite | `space`, `zones` |
| A world the player reshapes | Stardew, Factorio, Minecraft | `tilemap`, `building`, `procgen` |
| One shared world that never resets | WoW, Minecraft servers | `online` + persistence (missing) |

**B3. What is the main activity?** (pick one, optionally a second)
fight / race / score a goal / solve or deduce / build or automate / grow and manage / talk and choose / survive /
play to music. Combined with B1 and B2 this narrows the genre families to two or three, shown as cards with an
example game each.

---

## 5. Stage D: module questions (ask only for modules still open)

One question per module, reused across genres. The game column shows which of the twenty games switched it on.

| Module | Question | Games (of 20) |
|---|---|---|
| `combat` | Does the player fight, and is it fast and live or slow and planned? | 8 |
| `ai`, `pathfinding` | Are there characters the computer controls? Do they chase, wander, or follow routes? | 13, 8 |
| `perception` | Do enemies notice players by seeing or hearing them? | 4 |
| `director` | Does the danger come in waves of calm and attack, decided by the game? | 1 |
| `attributes`, `vitals` | Do players have health, energy, hunger or fear that goes up and down? | 10, 12 |
| `abilities` | Do characters have special powers with waits between uses? | 5 |
| `inventory`, `pickups` | Do players carry things? Are there things lying around to pick up? | 12, 3 |
| `economy`, `shop` | Is there money, and somewhere to spend it? | 10, 7 |
| `production`, `bulk`, `research` | Do players turn ingredients into products? Unlock new inventions over time? | 5, 1, 1 |
| `building` | Can players place buildings or blocks where they choose? | 7 |
| `progression` | Does the player grow stronger or unlock things over many sessions? | 11 |
| `offers` | Does the player pick one reward from a few on offer? | 5 |
| `cards` | Does the player act by playing cards from a hand? | 1 |
| `dialogue`, `relationships` | Are there characters to talk to? Do they remember you and grow closer? | 6, 6 |
| `objectives` | Are there tasks or quests that tell the player what to do next? | 8 |
| `communication`, `speech` | Do players chat, and does the game hear their voice? | 3, 1 |
| `roles`, `reveals`, `voting` | Are some players secretly on another side? Do players vote? | 1, 3, 2 |
| `mystery` | Is there a secret to work out and name? | 2 |
| `vision` | Can players only see part of the map? | 2 |
| `difficulty` | Can the player choose how hard it is, and what does harder change? | 6 |
| `waves`, `encounters`, `spawning` | Do enemies come in groups, one after another? | 1, 3, 11 |
| `hazards` | Are there things in the world that hurt on touch? | 4 |
| `vehicles` | Do players drive or ride something? | 1 |
| `calendar`, `weather` | Do days and seasons pass? Does the weather change? | 5, 2 |
| `triggers` | Do items or powers react on their own when something happens? | 12 |

---

## 6. Stage E: genre packs

Each pack is shown only when B1-B3 point to it. Questions are the genre's own (from the twenty files), followed by
the feel questions that set its tuning defaults. "Missing" lists what the pack needs from the model.

| Pack (example) | Genre questions | Feel questions -> defaults | Missing in model |
|---|---|---|---|
| Falling-block puzzle (Tetris) | What happens when a row fills? What shapes come, in what order? Can you see next / hold one? How do points work when rows clear? | How long before a landed piece sticks? How fast does it speed up? | lock delay and resets, wall kicks, spin detection, ranked high-score table |
| Precision platformer (Celeste) | What special moves, and how many before landing? Where do you come back after dying? What objects push or carry you? | How forgiving is jumping? | jump-feel numbers, moving solids, one-sided hazards, camera rule |
| Action roguelike (Hades) | Pick a reward after each room? Can rewards change how attacks work? What's kept after a run? Can you make it harder for more reward? | How long is a run? | door rewards, offer filters, revive rules, per-weapon tuning |
| Deckbuilder (Slay the Spire) | How does the deck change? What limits cards per turn? Draw and reshuffle? Kinds of rooms on the map? See enemy intent? | How punishing is a run? | spending card cost, pile rules, starting deck counts, intent display |
| Farming / life sim (Stardew, Sims) | How do crops grow day to day? What stops working all night? How do you sell? Do characters run their own lives? Needs that drain? | How long is a day? | crop stages, shipping bin, villager schedules, need decay curves, utility autonomy, careers, life stages |
| Factory / automation (Factorio) | How do ingredients become products? How do supplies travel? What if power runs short? | How big should the factory get? | belts and transport, power networks, footprints and rotation, seeds and chunks |
| Social deduction (Among Us) | Who knows who's on the other side? How are tasks assigned? What can the hidden side do? What starts a meeting, how does a vote decide? | How long is discussion? | chat channels by phase, task deal counts, ghost movement, enforced ranges |
| Physics sports (Rocket League, FC) | Teams and how filled? Real physics or set speeds? How do you score? Tie at full time? Switch between your players? Referee and restarts? | How long is a match? | vehicle moves, kickoff slots, touch and assist record, formations, control switching, tie-break ladder |
| Tower defence (Kingdom Rush) | Where can towers go? Why different towers for different enemies? Call the next wave early? Soldiers that hold the road? | How hard are waves? | fixed build plots, wave stagger, rally points, branching upgrades, splash and chain damage |
| Co-op horror (Phasmophobia) | What clues, found how? What decides when the monster attacks? What can players do to survive? Does it hear your voice? | How scary / long? | readings computed from the secret, distance function, director thresholds, weighted random |
| Rhythm (Beat Saber) | Follow music? Hand-authored charts? Judged on timing, motion or both? Combo multiplier? Fail mid-song? Modifiers? | How strict is timing? | BPM and tempo map, latency calibration, timing windows, multiplier ladder |
| 4X strategy (Civ VI) | Empire over many turns? Cities working tiles? Separate tech and culture trees? Private map knowledge? Several victory paths? Simultaneous or hot-seat turns? | How long is a game (turns)? | hex wrapping, movement domains, yields, policy slots, diplomacy, religion. Fit 25%: this pack needs its own model work |
| Narrative RPG (Disco Elysium) | Mostly conversation? Visible skill rolls? Retry a failed check? Time moves only when you talk? Lose without fighting? | How harsh are checks? | dice formula, difficulty ladder, retry policy, narrative calendar, condition language |
| Battle royale (Fortnite) | How many per match, team size? Shrinking zone? Start with nothing? Knocked or out? Bring a teammate back? Choose where to land? Build mid-fight? | How long is a match? | storm phases, down-but-not-out, reboot, loot density, weapon stats, build pieces |
| Kart racing (Mario Kart) | Race or arena? Laps and shortcuts? Catch-up pickups? Items to throw? Build your vehicle? Cup of races? Reward for driving well? | How strong is catch-up? | lap and checkpoint rule, race position, points per place, grid order, drift charge |
| Voxel sandbox (Minecraft) | Dig and build with any block? Endless world? Eat to live? Blocks react to neighbours? Danger at night? Tools wear out? | How far can you see? | 3D block grid, view distance, block updates, light, mining hardness and tiers |
| Fighting (SF6) | One on one? Wind-up and recovery you can punish? Motion inputs? Combos with scaling? Block, parry, counter? Meter? Rounds? Online where lag ruins it? | How fast and how hard to input? | frame data, cancel rules, guard levels, input buffer, rollback window |
| MMO (WoW) | World keeps going offline? Players per world? Private dungeon copies? Trade when offline? Threat? Global cooldown and cast times? Guilds? Daily and weekly resets? | How grindy? | persistence and sharding, instances and lockouts, real-world resets, auction and mail, threat rules, loot rules |

---

## 7. What the model needs before the questions can land (v1.2 candidates)

Recurring missing settings, ranked by how many of the twenty asked for them:

1. **View and camera** (nearly all): side, top-down, third person, first person, VR; follow, room-locked, fixed.
2. **Session and save policy** (nearly all): session length, when to save, what persists, world lifetime.
3. **Platform and input** (most): devices, input method, performance budget.
4. **Time model** (8+): turns are there, but beat clocks, frame-locked sims, narrative time and real-world resets
   are extensions today.
5. **Timing and feel numbers** (Tetris, Celeste, SF6, Beat Saber, Kart): buffers, windows, delays; a generic
   "timing window" setting would cover all of them.
6. **Distance and range** (Phasmophobia, Among Us, Kingdom Rush, WoW): no distance function in rules.
7. **Weighted random and loot tables** (Fortnite, Phasmophobia, Kart catch-up, Hades offers).
8. **Schedules** (Stardew, Sims, WoW, Fortnite storm): recurring timed events by day or phase.
9. **Persistence at scale** (WoW, Minecraft): sharding, chunk streaming, instance copies.
10. **Tie-break and match-structure ladders** (FC, Rocket League, SF6, Kart): overtime, shootout, best-of rounds.

These fit the parked v1.2 list in `public/data/architecture/tests/summary.json`; adding 1-3 lets the core
questions A1-A10 all land on real settings.

---

## 8. Which questions feed the technical spec

All of stage A, all of stage B, and every module and genre question feed the spec. Only look-and-feel questions
(mood, art style, palette, names) do not. The spec sections they fill:

| Spec section | Filled by |
|---|---|
| Networking | A1, A2, B1 (turns vs real time vs frames), module `online` strategy, genre packs for MMO, fighting, BR |
| Platform, input, camera | A3, A4, A9 |
| Game flow and phases | A5, A6, B1, genre tie-break questions |
| Systems list | B3, every stage D question |
| Content tables | stage D and E (what kinds of enemies, cards, towers, crops, tracks...) |
| Save data | A7, A8, B2 (persistent world), progression questions |
| Tuning | stage F feel questions, read through each pack's defaults table |
| Engine layout | the engine choice plus the systems list, using the model's `homes` per engine |

---

## 9. Next steps

**2026-12-14:** step 2 and step 3 are done as the v2 question set; see `questions-v2.md`. Step 1 was done in v1.2 (`gameSettings`).

1. Add the three missing core settings (view and camera, session and save, platform and input) to the model, so
   stage A lands on real settings. Asks before touching `core.json`.
2. Turn this document into data: a `questions.json` with each question's id, wording, answers, defaults, `picks`
   and `dependsOn`, and a genre-pack file with each pack's questions and feel defaults.
3. Re-run the twenty games through those questions as a test: answer as each game, check the picked modules and
   strategies match its laid-out file.
4. Then the Unreal build-out: what a good UE spec looks like for each pack, and the per-engine instruction packs.
