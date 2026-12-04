# Question images: what to generate

Every question the guided flow asks, so each one can get an image beside it. Taken from
`public/data/uefn_device_logic.json` (2026-12-04). Only 13 of the 97 game types have questions so far; the
other 84 are drafts and go straight past this step.

**28 questions in all.** 8 of them are shared by two game types (the same question, word for word), so 28 images
cover all 36 question screens. The **ID** is the question's own key in the data (`qId`), which makes a natural file
name, e.g. `q-team_mode.webp`.

> Thumbnail rules worth carrying over: no money of any kind. The four Tycoon questions talk about "currency":
> show it as the flavour's product, gems, crates or upgrades, never coins, banknotes or V-Bucks.

## Combat

| # | ID | Question | Answers | Asked in |
|---|---|---|---|---|
| 1 | `team_mode` | Free-for-all, or team-based? | Free-for-all · Team-based | Elimination / Deathmatch |
| 2 | `loadout` | Do players start with a fixed loadout, or scavenge weapons from the map? | Fixed loadout · Scavenge from the map | Elimination / Deathmatch, Team Elimination |
| 3 | `respawns` | Do eliminated players respawn, or are they out for the round? | Respawns allowed · Out for the round | Elimination / Deathmatch, Team Elimination |
| 4 | `zone` | Fixed map boundary, or a shrinking storm/zone? | Fixed boundary · Shrinking zone/storm | Elimination / Deathmatch, Team Elimination |
| 5 | `squad_size` | What squad size - solos, duos, or full squads? | Solos · Duos · Full squads | Zone Wars |
| 6 | `reboot` | Allow teammates to be revived/rebooted after elimination? | Yes · No | Zone Wars |
| 7 | `rounds` | Single round decider, or best-of-series? | Single round · Best-of-series | Zone Wars |
| 8 | `size` | What team size - 1v1, 2v2, or larger squads? | 1v1 · 2v2 · Larger squads | Box Fights |
| 9 | `materials` | Infinite building materials, or a limited supply per round? | Infinite · Limited | Box Fights |

## Horror and puzzles

| # | ID | Question | Answers | Asked in |
|---|---|---|---|---|
| 10 | `puzzles` | Does the experience include locked-door puzzles/clues (escape-room style)? | Yes, puzzles · No puzzles | Horror Chase |
| 11 | `narrative` | Does it need narrative dialogue/clues delivered to the player? | Yes · No | Horror Chase, Escape Room |
| 12 | `chaser` | Is there a monster/chaser NPC that hunts the player? | Yes · No, puzzles/atmosphere only | Escape Room |

## Adventure

| # | ID | Question | Answers | Asked in |
|---|---|---|---|---|
| 13 | `combat` | Does the adventure include combat encounters? | Yes · No, exploration/story only | Action RPG |
| 14 | `economy` | Does the world include shops/economy for gear or upgrades? | Yes · No | Action RPG |
| 15 | `gating` | Are areas/dungeons gated behind keys, quests, or progression? | Yes · No, open world | Action RPG |
| 16 | `persistence` | Should player progress persist across play sessions (save/load)? | Yes · No, single-session only | Action RPG |

## Tycoon

| # | ID | Question | Answers | Asked in |
|---|---|---|---|---|
| 17 | `currency_source` | How do players earn currency - idle generation, collecting resources, or combat? | Idle generation over time · Collecting resources · Combat / eliminations | Tycoon |
| 18 | `shop` | How do players spend currency - a Vending Machine style shop, or custom upgrade buttons? | Vending Machine shop · Custom upgrade buttons | Tycoon |
| 19 | `base_expansion` | Do upgrades physically expand/change the player's base (walls dropping, new rooms revealed)? | Yes, base changes physically · No, only stat/loadout upgrades | Tycoon |
| 20 | `win_condition` | Win by reaching a currency goal first, or highest currency when time runs out? | First to reach a goal · Highest total at time limit | Tycoon |

## Platforming

| # | ID | Question | Answers | Asked in |
|---|---|---|---|---|
| 21 | `traversal` | Any special traversal mechanics (rails, boosters, teleport resets)? | No, just jumping · Grind rails / vines · Boost pads / launchers · Teleport back to checkpoint on fail | Parkour, Deathrun / Obby |

## Party (Prop Hunt / Hide-and-Seek)

| # | ID | Question | Answers | Asked in |
|---|---|---|---|---|
| 22 | `hide_time` | Give hiders a head-start to hide before seekers are released? | Yes, head-start · No, release together | Prop Hunt / Hide-and-Seek |
| 23 | `seeker_weapon` | Do seekers get a weapon/ability to eliminate hiders, or must they melee/interact? | Give seekers a weapon · Melee/interact only | Prop Hunt / Hide-and-Seek |
| 24 | `instructions` | Show on-screen round instructions/reminders? | Yes · No | Prop Hunt / Hide-and-Seek |

## Racing

| # | ID | Question | Answers | Asked in |
|---|---|---|---|---|
| 25 | `vehicle_type` | Vehicle-based race, or on-foot race? | Vehicle-based · On-foot | Circuit Racing, Time Trial |
| 26 | `boosts` | Include speed boosts or hazards along the track? | Yes, boosts · Yes, hazards · No, clean track | Circuit Racing, Time Trial |
| 27 | `fuel` | Does the vehicle need fuel management? | Yes · No | Circuit Racing, Time Trial |
| 28 | `format` | Fixed number of laps, or point-to-point race? | Fixed laps · Point-to-point | Circuit Racing |

## The order each game type asks them

| Game type | Questions, in order |
|---|---|
| Elimination / Deathmatch | `team_mode`, `loadout`, `respawns`, `zone` |
| Team Elimination | `loadout`, `respawns`, `zone` |
| Zone Wars | `squad_size`, `reboot`, `rounds` |
| Box Fights | `size`, `materials` |
| Horror Chase | `puzzles`, `narrative` |
| Escape Room | `narrative`, `chaser` |
| Action RPG | `combat`, `economy`, `gating`, `persistence` |
| Tycoon | `currency_source`, `shop`, `base_expansion`, `win_condition` |
| Parkour | `traversal` |
| Deathrun / Obby | `traversal` |
| Prop Hunt / Hide-and-Seek | `hide_time`, `seeker_weapon`, `instructions` |
| Circuit Racing | `vehicle_type`, `boosts`, `fuel`, `format` |
| Time Trial | `vehicle_type`, `boosts`, `fuel` |

## Not questions, but on the same path

These screens come before or after the questions and could take an image too:

- **Ready to make a game?** (start)
- **Pick a category:** 10 categories: combat, survival horror, adventure and RPG, social and roleplay, sim and
  tycoon, platforming, puzzle and mystery, party and minigames, sports and racing, strategy and defence
- **Which one exactly?** (pick the game type)
- **Here's how a … usually plays** (the game type's shape)
- **Now pick a brand template to build with.**
- **A few things are still to choose** (sign-off), then the design document itself
