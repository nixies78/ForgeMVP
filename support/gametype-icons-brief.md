# Game type icons: brief for the Reel Image Forge

For the image tool in `C:VibeCodingMassIconGeneration`. The guided flow in ForgeMVP needs a picture on every
**game type card**. These are the cards on step 2, "Which one exactly?", shown after a category is picked. The
picture goes in the card's top-right corner, like the category and answer icons from the last round
(`choice-icons-handoff/`), so it shows at about 64-80 px.

**Make all 97, including the ones the site doesn't show yet.** Only 23 are shown with dev mode off.
The other 74 are drafts, visible in dev mode, and will be shown as they're researched. Every game
type should already have its picture when that happens.

## What to make: 97 icons

| Set | Count | File name |
|---|---|---|
| Game types | 97 | `t-<gameTypeKey>.webp` |

The key is the game type's own key in ForgeMVP `public/data/uefn_device_logic.json` (`game_types`), for example
`t-combat_elimination_deathmatch`. Use it exactly: the site finds the file from it. The list below is copied from
that file (2026-12-04). If the tool builds its source from the data, read the keys from
there, and stop if one in this list is missing.

## How to draw them

- **The same style and kit as the choice icons.** Flat logos in three colours (dark `#3B1F5C`, main `#C8102E`,
  light `#F4EDE4`). Transparent 512 × 512 WebP plus the three alpha masks (`.mask-dark`, `.mask-main`,
  `.mask-light`), so `reel-icon.css` / `reel-icon.js` can recolour them.
- **Simple enough to read at 64 px.** One clear subject, a bold silhouette and few small details.
- **No words, letters or numbers. No money:** no coins, banknotes, V-Bucks or gold bars; Tycoon-type games show gems
  or crates. **No real brands, characters or logos, and no Fortnite characters.** Use the round game pawns the other
  sets use for players.
- **Each picture shows what makes that game type different from its neighbours.** The cards in one category sit
  side by side: Elimination, Team Elimination, Zone Wars and Box Fights must not all be "a pawn with a gun". Find
  the thing that sets each one apart (a shrinking ring, a build-box, two team flags) and use the description below.
- **Don't reuse the category icon.** The category screen already shows it. A game type can share its category's
  feel, but not its picture.
- **"Just give me the basics"** (10 of them, one per category, keys ending `_custom`): one shared motif
  across all 10, such as an open starter toolbox or a blank build plate with a few devices on it. Put a small
  sign of the category on it (a sword for Combat, a gem for Tycoon, a flag for Racing), so each one still reads as
  its own category.
- **The randomiser's game-type icons** (`public/concepts/_media/randomiser/game-types/`) cover only 4 of these by
  name: Zone Wars, Tycoon, Escape Room and Infection. Draw those 4 fresh too, so the set matches. Use the old ones
  only as a reference.

## Workflow

1. Add the 97 items to a new source file, `data/gametypes.source.json`, in the same shape as
   `choices.source.json`. Each item gets:
   - `id` (`t-<key>`)
   - `key`
   - `category`
   - `label`
   - `status`
   - a written `subject` (the picture brief) that follows the rules above.

   Show them in a new **Game types** reel, grouped by category.
2. **Before generating everything, make a sample** and show it to the owner: the 10 Combat game types (they're the
   hardest to tell apart) and the 10 "Just give me the basics". Generating costs money, so wait for their go-ahead
   before doing the rest.
3. Export the set as a handoff folder in ForgeMVP, `gametype-icons-handoff/`, laid out like
   `choice-icons-handoff/`:
   - `HANDOFF.md`
   - `demo.html`, with the icons on mock game type cards
   - `reel-icon.css` and `reel-icon.js`
   - `_media/gametype-icons/icons.json`
   - `_media/gametype-icons/types/t-<key>.webp`, plus its three masks

   In `icons.json`, give each item its `key`, `category`, `label`, `status` and its paths
   (`/concepts/_media/gametype-icons/types/...`).

## The list

### undefined (10)

| File | Game type | Shown | Description |
|---|---|---|---|
| `t-combat_elimination_deathmatch` | Elimination / Deathmatch | yes | Classic combat where players fight until a win condition (last one/team standing, or score target) is met. |
| `t-combat_team_elimination` | Team Elimination | yes | Squad vs. squad combat — teams fight until one side is wiped or hits the score target. |
| `t-combat_zone_wars` | Zone Wars | yes | Squad-based build-and-fight game inside a rapidly shrinking zone, usually with preset loadouts and building materials. |
| `t-combat_box_fights` | Box Fights | yes | Fast, close-quarters build fights in a small enclosed arena, usually 1v1 to 4v4, best-of-series. |
| `t-combat_battle_royale` | Battle Royale | draft (dev mode) | Large-scale last-one-standing: drop in, loot up, and outlive everyone inside a shrinking zone. |
| `t-combat_objective_shooter` | Objective Shooter | draft (dev mode) | Combat built around objectives — capture points, escort payloads, or plant/defuse — not just eliminations. |
| `t-combat_hero_class_arena` | Hero / Class Arena | draft (dev mode) | Pick a hero or class with distinct abilities and fight in arena battles. |
| `t-combat_melee_fighting_arena` | Melee / Fighting Arena | draft (dev mode) | Close-quarters melee duels and brawls — no guns, all footwork and timing. |
| `t-combat_pve_combat` | PvE Combat | draft (dev mode) | Fight AI enemies co-operatively instead of other players. |
| `t-combat_custom` | Just give me the basics | yes | Skip the specifics — start with the essential Combat devices and shape the rest yourself as you build. |

### undefined (10)

| File | Game type | Shown | Description |
|---|---|---|---|
| `t-survival_horror_chase` | Horror Chase | yes | Atmosphere-driven survival: a hunting threat stalks players while they try to escape or hold out. |
| `t-survival_horror_wave_horde_survival` | Wave / Horde Survival | draft (dev mode) | Hold out against escalating waves of enemies for as long as you can. |
| `t-survival_horror_open_world_survival` | Open-World Survival | draft (dev mode) | Manage hunger, resources and threats across a persistent open map. |
| `t-survival_horror_survival_crafting` | Survival Crafting | draft (dev mode) | Gather resources, craft gear and build shelter to survive the world. |
| `t-survival_horror_extraction` | Extraction | draft (dev mode) | Get in, grab valuable loot, and get out alive — losing means losing what you carried. |
| `t-survival_horror_zombie_infection_survival` | Zombie / Infection Survival | draft (dev mode) | Survive zombie hordes — or an infection that turns fallen players into the threat. |
| `t-survival_horror_asymmetric_hunter` | Asymmetric Hunter vs Survivors | draft (dev mode) | One empowered hunter stalks a team of weaker survivors with their own objectives. |
| `t-survival_horror_disaster_survival` | Disaster Survival | draft (dev mode) | Survive scripted disasters — floods, fires, collapses — as the map turns against you. |
| `t-survival_horror_stealth_escape` | Stealth Escape | draft (dev mode) | Slip past guards and detection to escape without being caught. |
| `t-survival_horror_custom` | Just give me the basics | yes | Skip the specifics — start with the essential Survival & Horror devices and shape the rest yourself as you build. |

### undefined (10)

| File | Game type | Shown | Description |
|---|---|---|---|
| `t-adventure_action_rpg` | Action RPG | yes | Exploration-driven experience with quests, NPCs, progression, and often combat and an economy. |
| `t-adventure_rpg_story_adventure` | Story Adventure | draft (dev mode) | A guided narrative journey through set pieces, characters and scripted moments. |
| `t-adventure_rpg_open_world_questing` | Open-World Questing | draft (dev mode) | A free-roam world dotted with quests players tackle in their own order. |
| `t-adventure_rpg_dungeon_crawler` | Dungeon Crawler | draft (dev mode) | Descend room by room through enemies and loot toward a boss. |
| `t-adventure_rpg_roguelike` | Roguelike / Run-Based | draft (dev mode) | Short runs that end in death — each attempt earns progress toward stronger future runs. |
| `t-adventure_rpg_coop_campaign` | Co-op Campaign | draft (dev mode) | A campaign built for a squad to play through together, start to finish. |
| `t-adventure_rpg_exploration_scavenger` | Exploration / Scavenger Hunt | draft (dev mode) | Explore to find hidden items, secrets or collectibles scattered across the map. |
| `t-adventure_rpg_boss_rush` | Boss Rush | draft (dev mode) | Back-to-back boss fights with escalating difficulty and minimal filler. |
| `t-adventure_rpg_combat_gauntlet` | Combat Gauntlet | draft (dev mode) | A linear sequence of combat arenas — clear one to unlock the next. |
| `t-adventure_rpg_custom` | Just give me the basics | yes | Skip the specifics — start with the essential Adventure & RPG devices and shape the rest yourself as you build. |

### undefined (9)

| File | Game type | Shown | Description |
|---|---|---|---|
| `t-social_roleplay_social_hangout` | Social Hangout | draft (dev mode) | A relaxed space built for chatting, emoting and hanging out with friends. |
| `t-social_roleplay_life_town_roleplay` | Life / Town Roleplay | draft (dev mode) | Live a fictional daily life in a shared town — homes, jobs and neighbours. |
| `t-social_roleplay_job_career_roleplay` | Job / Career Roleplay | draft (dev mode) | Play out a profession — police, medic, chef — with tasks that sell the fantasy. |
| `t-social_roleplay_character_roleplay` | Character Roleplay | draft (dev mode) | Take on a persona and improvise stories with other players in a themed setting. |
| `t-social_roleplay_avatar_dressup` | Avatar / Dress-Up | draft (dev mode) | Style, pose and show off looks — expression is the gameplay. |
| `t-social_roleplay_build_decorate_sandbox` | Build & Decorate Sandbox | draft (dev mode) | Claim a space and make it yours — building and decorating as the core activity. |
| `t-social_roleplay_virtual_venue` | Virtual Venue / Event | draft (dev mode) | A stage for shows, screenings and live events with an audience. |
| `t-social_roleplay_community_hub` | Community Hub | draft (dev mode) | A persistent home base for a community — notice boards, hangout zones and portals. |
| `t-social_roleplay_custom` | Just give me the basics | yes | Skip the specifics — start with the essential Social & Roleplay devices and shape the rest yourself as you build. |

### undefined (10)

| File | Game type | Shown | Description |
|---|---|---|---|
| `t-sim_tycoon_tycoon` | Tycoon | yes | Players build/expand a personal base by earning and spending currency, usually racing to a goal or highest total. |
| `t-sim_tycoon_incremental_clicker` | Incremental / Clicker | draft (dev mode) | Tap, earn, upgrade, repeat — numbers that grow satisfyingly out of control. |
| `t-sim_tycoon_idle_game` | Idle Game | draft (dev mode) | Systems that keep earning while players are away — checking in is the loop. |
| `t-sim_tycoon_business_shopkeeper` | Business / Shopkeeper | draft (dev mode) | Run a shop: stock it, serve customers and reinvest the profits. |
| `t-sim_tycoon_farming_life_sim` | Farming / Life Sim | draft (dev mode) | Plant, tend, harvest and slowly upgrade a homestead. |
| `t-sim_tycoon_management_automation` | Management / Automation | draft (dev mode) | Design systems that run themselves — conveyor logic, production chains, optimisation. |
| `t-sim_tycoon_vehicle_simulator` | Vehicle Simulator | draft (dev mode) | Drive, collect and upgrade vehicles as the core progression. |
| `t-sim_tycoon_pet_creature_collector` | Pet / Creature Collector | draft (dev mode) | Hatch, collect and upgrade pets or creatures — collection is the goal. |
| `t-sim_tycoon_trading_economy_sandbox` | Trading / Economy Sandbox | draft (dev mode) | A player-driven economy of gathering, trading and profit. |
| `t-sim_tycoon_custom` | Just give me the basics | yes | Skip the specifics — start with the essential Simulation & Tycoon devices and shape the rest yourself as you build. |

### undefined (9)

| File | Game type | Shown | Description |
|---|---|---|---|
| `t-platforming_parkour` | Parkour | yes | A pure time-trial obstacle course — precision jumps, no hazards, fastest run wins. |
| `t-platforming_deathrun_obby` | Deathrun / Obby | yes | A hazard-filled obstacle course — traps eliminate the careless, and surviving to the end is the win. |
| `t-platforming_precision_platformer` | Precision Platformer | draft (dev mode) | Tight, demanding jumps where a single mistimed input costs the run. |
| `t-platforming_runner` | Runner | draft (dev mode) | Constant forward motion — dodge, jump and slide through an onrushing course. |
| `t-platforming_tower_climb` | Tower Climb | draft (dev mode) | Ascend a vertical course where falling means losing progress. |
| `t-platforming_movement_race` | Movement Race | draft (dev mode) | Head-to-head footraces through a traversal course. |
| `t-platforming_stunt_trick_course` | Stunt / Trick Course | draft (dev mode) | Chain stylish moves and stunts for points, not just completion. |
| `t-platforming_physics_ragdoll_course` | Physics / Ragdoll Course | draft (dev mode) | Wobbly physics chaos — the comedy of losing control is the point. |
| `t-platforming_custom` | Just give me the basics | yes | Skip the specifics — start with the essential Platforming & Movement devices and shape the rest yourself as you build. |

### undefined (9)

| File | Game type | Shown | Description |
|---|---|---|---|
| `t-puzzle_escape_room` | Escape Room | yes | Solve chained puzzles, clues and locks to escape a themed space before time runs out. |
| `t-puzzle_mystery_logic_puzzle` | Logic Puzzle | draft (dev mode) | Self-contained brain-teasers — sequences, deductions and aha moments. |
| `t-puzzle_mystery_cooperative_puzzle` | Cooperative Puzzle | draft (dev mode) | Puzzles that need two or more players acting in sync to solve. |
| `t-puzzle_mystery_physics_puzzle` | Physics Puzzle | draft (dev mode) | Move, stack and trigger objects — the physics engine is the puzzle. |
| `t-puzzle_mystery_investigation_detective` | Investigation / Detective | draft (dev mode) | Gather evidence, interview suspects and name the culprit. |
| `t-puzzle_mystery_hidden_object_search` | Hidden Object / Search | draft (dev mode) | Find cleverly hidden items scattered through a detailed scene. |
| `t-puzzle_mystery_puzzle_platformer` | Puzzle Platformer | draft (dev mode) | Traversal challenges where the route itself is the puzzle. |
| `t-puzzle_mystery_code_pattern_puzzle` | Code / Pattern Puzzle | draft (dev mode) | Crack codes, ciphers and patterns to progress. |
| `t-puzzle_mystery_custom` | Just give me the basics | yes | Skip the specifics — start with the essential Puzzle & Mystery devices and shape the rest yourself as you build. |

### undefined (10)

| File | Game type | Shown | Description |
|---|---|---|---|
| `t-party_prop_hunt` | Prop Hunt / Hide-and-Seek | yes | Asymmetric hide-and-seek: hiders disguise as props, seekers hunt them down before time runs out. |
| `t-party_minigames_minigame_collection` | Minigame Collection | draft (dev mode) | A rotating set of quick minigames — variety keeps the lobby laughing. |
| `t-party_minigames_social_deduction` | Social Deduction | draft (dev mode) | Hidden roles, accusations and votes — find the impostor before they win. |
| `t-party_minigames_tag` | Tag | draft (dev mode) | It chases everyone else — simple rules, instant fun. |
| `t-party_minigames_infection` | Infection | draft (dev mode) | Tagged players join the infected team until no survivors remain. |
| `t-party_minigames_elimination_party_game` | Elimination Party Game | draft (dev mode) | Each quick round knocks players out until one remains. |
| `t-party_minigames_trivia_quiz` | Trivia / Quiz | draft (dev mode) | Answer questions to score, survive or advance. |
| `t-party_minigames_drawing_guessing` | Drawing / Guessing | draft (dev mode) | One player draws or performs, everyone else races to guess. |
| `t-party_minigames_music_rhythm` | Music / Rhythm | draft (dev mode) | Hit the beat — timing-based play set to music. |
| `t-party_minigames_custom` | Just give me the basics | yes | Skip the specifics — start with the essential Party & Minigames devices and shape the rest yourself as you build. |

### undefined (10)

| File | Game type | Shown | Description |
|---|---|---|---|
| `t-sports_circuit_racing` | Circuit Racing | yes | Vehicle or on-foot race around a track, scored by lap time or finishing position. |
| `t-sports_time_trial` | Time Trial | yes | Race the clock, not the pack — solo runs on a course where the fastest time tops the board. |
| `t-sports_racing_stunt_racing` | Stunt Racing | draft (dev mode) | Races scored on style — jumps, flips and near-misses count. |
| `t-sports_racing_kart_combat_racing` | Kart / Combat Racing | draft (dev mode) | Racing with pickups and sabotage — first place is always under attack. |
| `t-sports_racing_team_sports` | Team Sports | draft (dev mode) | Team vs. team ball or goal sports with positions and set plays. |
| `t-sports_racing_individual_sports` | Individual Sports | draft (dev mode) | Solo athletic competition — golf, bowling, target sports and more. |
| `t-sports_racing_arena_fantasy_sports` | Arena / Fantasy Sports | draft (dev mode) | Invented sports with their own rules, arenas and physics. |
| `t-sports_racing_vehicle_trials` | Vehicle Trials | draft (dev mode) | Technical vehicle courses that punish sloppy control. |
| `t-sports_racing_flight_boat_racing` | Flight / Boat Racing | draft (dev mode) | Racing in the air or on water — different physics, same finish line. |
| `t-sports_racing_custom` | Just give me the basics | yes | Skip the specifics — start with the essential Sports & Racing devices and shape the rest yourself as you build. |

### undefined (10)

| File | Game type | Shown | Description |
|---|---|---|---|
| `t-strategy_defense_tower_defense` | Tower Defense | draft (dev mode) | Place defenses along enemy paths and survive escalating waves. |
| `t-strategy_defense_base_defense` | Base Defense | draft (dev mode) | Fortify and defend a base against attacks from players or AI. |
| `t-strategy_defense_real_time_strategy` | Real-Time Strategy | draft (dev mode) | Gather, build and command in real time to out-produce and out-fight. |
| `t-strategy_defense_tactical_turn_based` | Tactical / Turn-Based | draft (dev mode) | Deliberate, turn-by-turn positioning where planning beats reflexes. |
| `t-strategy_defense_territory_control` | Territory Control | draft (dev mode) | Capture and hold zones — the map itself is the scoreboard. |
| `t-strategy_defense_moba_lane_strategy` | MOBA / Lane Strategy | draft (dev mode) | Lanes, minions and objectives — push toward the enemy core as a team. |
| `t-strategy_defense_auto_battler` | Auto Battler | draft (dev mode) | Draft and position units, then watch the fight resolve itself. |
| `t-strategy_defense_board_card_strategy` | Board / Card Strategy | draft (dev mode) | Board-game or card-game strategy rebuilt as an island. |
| `t-strategy_defense_resource_war_base_building` | Resource War / Base Building | draft (dev mode) | Gather resources, build up, and crush the other bases. |
| `t-strategy_defense_custom` | Just give me the basics | yes | Skip the specifics — start with the essential Strategy & Defense devices and shape the rest yourself as you build. |
