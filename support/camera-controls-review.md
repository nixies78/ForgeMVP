# Camera and controls: for review

Built 2026-12-06 from Edward's request (via the hub). Everything here is **drafted** (`play-defaults.json`: source `drafted`, reviewed false), so the guide marks every camera and controls default **Best guess**. Tick or change each line.

## Where it sits in the flow

Game type → its questions → **Camera** (#/camera) → **Controls** (#/controls) → How it plays (now six cards) → brand / setting → tone → name → about you → document.

- After the questions, because the questions are about the game type, and the camera and controls follow from what kind of game it is.
- Before How it plays, because that page is where every answer about how the game plays is confirmed: the two new answers are cards there, so they can be changed at the end.
- Camera comes before Controls because the camera decides which controls make sense.
- **The game type narrows both** (added 2026-12-06, Edward: a tycoon should not be offered an auto-runner or drive or fly). Each type has a list of cameras and a list of controls that suit it (`allowedCameras`, `allowedControls` in `play-defaults.json`). The Controls page shows the controls that fit the camera **and** suit the type. A page with only one choice left is skipped (racing: Controls is always Drive or fly; a stunt course: both pages skipped). How it plays, links and the AI chat use the same lists, and refuse anything outside them.
- **No player character** is a camera choice (picked: with no character there is nothing to follow). It skips the Controls page and sets the controls to UI only.
- A design whose How it plays was already confirmed (a chat that settled the shape, a saved game) is not asked again: it gets the best guesses, shown on the document and on How it plays.

## Cameras

| OK? | Label | What the page says |
|---|---|---|
| [ ] | First person | Through the player's own eyes. Good for aiming and for scares. |
| [ ] | Over the shoulder | Just behind the player, the usual Fortnite view. You see your character and what's ahead. |
| [ ] | Top-down | Straight down from above. You see the whole room at once. |
| [ ] | Isometric | Down at an angle, like a model on a table. Good for tactics and building. |
| [ ] | Side-scroller | From the side. The player runs left and right and jumps. |
| [ ] | Fixed camera | The camera stays put while players move in front of it. Good for party games and quizzes. |
| [ ] | No player character | No one to walk around as. The game is the board, the buttons and the menus. |

## Controls

| OK? | Label | What the page says |
|---|---|---|
| [ ] | Move and look | WASD or a stick to move, the mouse or the other stick to look and aim. |
| [ ] | Click to move | Click or tap a spot and the character goes there. |
| [ ] | Left, right, jump | Left, right and jump, and nothing else. |
| [ ] | Auto-runner | The character runs on its own. Players steer, jump and slide to stay alive. |
| [ ] | Drive or fly | Players steer a car, a boat or a plane. |
| [ ] | UI only | Buttons and menus only. Nothing to walk around. |

## Which controls each camera offers

| OK? | Camera | Controls offered |
|---|---|---|
| [ ] | First person | Move and look, Auto-runner, Drive or fly |
| [ ] | Over the shoulder | Move and look, Click to move, Auto-runner, Drive or fly |
| [ ] | Top-down | Move and look, Click to move, Drive or fly, UI only |
| [ ] | Isometric | Move and look, Click to move, UI only |
| [ ] | Side-scroller | Left, right, jump, Auto-runner |
| [ ] | Fixed camera | Move and look, Click to move, UI only |
| [ ] | No player character | UI only (Controls page skipped) |

## Which cameras and controls suit each category

The starting rule for every type in the category; the types below marked **changed** have their own lists.

| OK? | Category | Cameras | Controls |
|---|---|---|---|
| [ ] | combat | First person, Over the shoulder, Top-down, Isometric | Move and look |
| [ ] | survival_horror | First person, Over the shoulder, Top-down, Isometric | Move and look |
| [ ] | adventure_rpg | First person, Over the shoulder, Top-down, Isometric | Move and look, Click to move |
| [ ] | social_roleplay | First person, Over the shoulder, Top-down, Isometric | Move and look, Click to move |
| [ ] | sim_tycoon | Over the shoulder, First person, Top-down, Isometric, No player character | Move and look, Click to move, UI only |
| [ ] | platforming | Over the shoulder, First person, Side-scroller | Move and look, Left, right, jump, Auto-runner |
| [ ] | puzzle_mystery | First person, Over the shoulder, Top-down, Isometric, Fixed camera | Move and look, Click to move, UI only |
| [ ] | party_minigames | Over the shoulder, First person, Top-down, Fixed camera, Side-scroller | Move and look, Left, right, jump, Auto-runner, Drive or fly, UI only |
| [ ] | sports_racing | Over the shoulder, First person | Drive or fly |
| [ ] | strategy_defense | Top-down, Isometric, Over the shoulder, First person, No player character | Click to move, Move and look, UI only |

## Per game type: what suits it, and the best guess

"Controls offered" is every control the type can end up with across its cameras; on the Controls page the list is narrowed again to what fits the camera picked. Best guess is what the guide starts on.

### combat

| OK? | Game type | Cameras | Controls offered | Best guess | Notes |
|---|---|---|---|---|---|
| [ ] | Elimination / Deathmatch `combat_elimination_deathmatch` | First person, Over the shoulder, Top-down, Isometric | Move and look | First person · Move and look | A classic shooter: aiming down your own sights. |
| [ ] | Team Elimination `combat_team_elimination` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |
| [ ] | Zone Wars `combat_zone_wars` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |
| [ ] | Box Fights `combat_box_fights` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |
| [ ] | Battle Royale `combat_battle_royale` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |
| [ ] | Objective Shooter `combat_objective_shooter` | First person, Over the shoulder, Top-down, Isometric | Move and look | First person · Move and look | Aim matters more than seeing your own character. |
| [ ] | Hero / Class Arena `combat_hero_class_arena` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |
| [ ] | Melee / Fighting Arena `combat_melee_fighting_arena` | First person, Over the shoulder, Side-scroller | Move and look, Left, right, jump | Over the shoulder · Move and look | **changed** A fighting game can be side-on, like a platform fighter. |
| [ ] | PvE Combat `combat_pve_combat` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |
| [ ] | Just give me the basics `combat_custom` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |

### survival_horror

| OK? | Game type | Cameras | Controls offered | Best guess | Notes |
|---|---|---|---|---|---|
| [ ] | Horror Chase `survival_horror_chase` | First person, Over the shoulder, Side-scroller | Move and look, Left, right, jump, Auto-runner | First person · Move and look | **changed** A chase can be a side-on escape or a runner. Seeing through your own eyes means not seeing what is behind you. |
| [ ] | Wave / Horde Survival `survival_horror_wave_horde_survival` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |
| [ ] | Open-World Survival `survival_horror_open_world_survival` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |
| [ ] | Survival Crafting `survival_horror_survival_crafting` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |
| [ ] | Extraction `survival_horror_extraction` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |
| [ ] | Zombie / Infection Survival `survival_horror_zombie_infection_survival` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |
| [ ] | Asymmetric Hunter vs Survivors `survival_horror_asymmetric_hunter` | First person, Over the shoulder | Move and look | Over the shoulder · Move and look | **changed** |
| [ ] | Disaster Survival `survival_horror_disaster_survival` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |
| [ ] | Stealth Escape `survival_horror_stealth_escape` | First person, Over the shoulder, Isometric, Side-scroller | Move and look, Left, right, jump | First person · Move and look | **changed** Hiding is tenser when you cannot see round corners. |
| [ ] | Just give me the basics `survival_horror_custom` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look |  |

### adventure_rpg

| OK? | Game type | Cameras | Controls offered | Best guess | Notes |
|---|---|---|---|---|---|
| [ ] | Action RPG `adventure_action_rpg` | First person, Over the shoulder, Top-down, Isometric | Move and look, Click to move | Over the shoulder · Move and look |  |
| [ ] | Story Adventure `adventure_rpg_story_adventure` | First person, Over the shoulder, Isometric, Side-scroller | Move and look, Click to move, Left, right, jump | Over the shoulder · Move and look | **changed** |
| [ ] | Open-World Questing `adventure_rpg_open_world_questing` | First person, Over the shoulder, Top-down, Isometric | Move and look, Click to move | Over the shoulder · Move and look |  |
| [ ] | Dungeon Crawler `adventure_rpg_dungeon_crawler` | Over the shoulder, Top-down, Isometric | Move and look, Click to move | Isometric · Click to move | **changed** Dungeon crawlers look down on the room and click to move. |
| [ ] | Roguelike / Run-Based `adventure_rpg_roguelike` | Over the shoulder, Top-down, Isometric, Side-scroller | Move and look, Click to move, Left, right, jump | Top-down · Move and look | **changed** Roguelikes come top-down, isometric or side-on. Run-based games show the whole room from above. |
| [ ] | Co-op Campaign `adventure_rpg_coop_campaign` | First person, Over the shoulder, Top-down, Isometric | Move and look, Click to move | Over the shoulder · Move and look |  |
| [ ] | Exploration / Scavenger Hunt `adventure_rpg_exploration_scavenger` | First person, Over the shoulder | Move and look | Over the shoulder · Move and look | **changed** |
| [ ] | Boss Rush `adventure_rpg_boss_rush` | First person, Over the shoulder, Top-down, Isometric | Move and look | Over the shoulder · Move and look | **changed** |
| [ ] | Combat Gauntlet `adventure_rpg_combat_gauntlet` | First person, Over the shoulder, Top-down, Isometric, Side-scroller | Move and look, Left, right, jump | Over the shoulder · Move and look | **changed** |
| [ ] | Just give me the basics `adventure_rpg_custom` | First person, Over the shoulder, Top-down, Isometric | Move and look, Click to move | Over the shoulder · Move and look |  |

### sim_tycoon

| OK? | Game type | Cameras | Controls offered | Best guess | Notes |
|---|---|---|---|---|---|
| [ ] | Tycoon `sim_tycoon_tycoon` | First person, Over the shoulder, Top-down, Isometric, No player character | Move and look, Click to move, UI only | Over the shoulder · Move and look |  |
| [ ] | Incremental / Clicker `sim_tycoon_incremental_clicker` | Over the shoulder, Top-down, Isometric, Fixed camera, No player character | Move and look, Click to move, UI only | No player character · UI only | **changed** The game is the numbers and the buttons. |
| [ ] | Idle Game `sim_tycoon_idle_game` | Over the shoulder, Top-down, Isometric, Fixed camera, No player character | Move and look, Click to move, UI only | No player character · UI only | **changed** The game runs itself; you play it through its menus. |
| [ ] | Business / Shopkeeper `sim_tycoon_business_shopkeeper` | First person, Over the shoulder, Top-down, Isometric, No player character | Move and look, Click to move, UI only | Over the shoulder · Move and look |  |
| [ ] | Farming / Life Sim `sim_tycoon_farming_life_sim` | First person, Over the shoulder, Top-down, Isometric, No player character | Move and look, Click to move, UI only | Over the shoulder · Move and look |  |
| [ ] | Management / Automation `sim_tycoon_management_automation` | Over the shoulder, Top-down, Isometric, No player character | Move and look, Click to move, UI only | Top-down · Click to move | **changed** Seeing the whole factory matters more than walking it. |
| [ ] | Vehicle Simulator `sim_tycoon_vehicle_simulator` | First person, Over the shoulder | Drive or fly | Over the shoulder · Drive or fly | **changed** The vehicle is the game. You spend the game at the wheel. |
| [ ] | Pet / Creature Collector `sim_tycoon_pet_creature_collector` | Over the shoulder, Top-down, Isometric | Move and look, Click to move, UI only | Over the shoulder · Move and look | **changed** |
| [ ] | Trading / Economy Sandbox `sim_tycoon_trading_economy_sandbox` | Over the shoulder, Top-down, Isometric, No player character | Move and look, Click to move, UI only | Top-down · Click to move | **changed** Trading is about seeing the whole market at once. |
| [ ] | Just give me the basics `sim_tycoon_custom` | First person, Over the shoulder, Top-down, Isometric, No player character | Move and look, Click to move, UI only | Over the shoulder · Move and look |  |

### platforming

| OK? | Game type | Cameras | Controls offered | Best guess | Notes |
|---|---|---|---|---|---|
| [ ] | Parkour `platforming_parkour` | First person, Over the shoulder, Side-scroller | Move and look, Left, right, jump, Auto-runner | Over the shoulder · Move and look |  |
| [ ] | Deathrun / Obby `platforming_deathrun_obby` | First person, Over the shoulder, Side-scroller | Move and look, Left, right, jump, Auto-runner | Over the shoulder · Move and look |  |
| [ ] | Precision Platformer `platforming_precision_platformer` | Over the shoulder, Side-scroller | Move and look, Left, right, jump | Side-scroller · Left, right, jump | **changed** Precise jumps are easiest to judge from the side. |
| [ ] | Runner `platforming_runner` | First person, Over the shoulder, Side-scroller | Auto-runner | Over the shoulder · Auto-runner | **changed** A runner runs on its own; that is the game. The character runs on its own; you steer and jump. |
| [ ] | Tower Climb `platforming_tower_climb` | Over the shoulder, Side-scroller | Move and look, Left, right, jump | Over the shoulder · Move and look | **changed** |
| [ ] | Movement Race `platforming_movement_race` | First person, Over the shoulder | Move and look | Over the shoulder · Move and look | **changed** |
| [ ] | Stunt / Trick Course `platforming_stunt_trick_course` | Over the shoulder | Move and look | Over the shoulder · Move and look | **changed** |
| [ ] | Physics / Ragdoll Course `platforming_physics_ragdoll_course` | Over the shoulder, Side-scroller | Move and look, Left, right, jump | Over the shoulder · Move and look | **changed** |
| [ ] | Just give me the basics `platforming_custom` | First person, Over the shoulder, Side-scroller | Move and look, Left, right, jump, Auto-runner | Over the shoulder · Move and look |  |

### puzzle_mystery

| OK? | Game type | Cameras | Controls offered | Best guess | Notes |
|---|---|---|---|---|---|
| [ ] | Escape Room `puzzle_escape_room` | First person, Over the shoulder, Fixed camera | Move and look, Click to move, UI only | First person · Move and look | **changed** Point-and-click escape rooms are a fixed view and clicks. |
| [ ] | Logic Puzzle `puzzle_mystery_logic_puzzle` | First person, Over the shoulder, Top-down, Isometric, No player character | Move and look, Click to move, UI only | First person · Move and look | **changed** |
| [ ] | Cooperative Puzzle `puzzle_mystery_cooperative_puzzle` | First person, Over the shoulder, Top-down, Isometric | Move and look, Click to move | Over the shoulder · Move and look | **changed** Players need to see each other to work together. |
| [ ] | Physics Puzzle `puzzle_mystery_physics_puzzle` | First person, Over the shoulder, Side-scroller | Move and look, Left, right, jump | Over the shoulder · Move and look | **changed** You need to see your character next to the objects. |
| [ ] | Investigation / Detective `puzzle_mystery_investigation_detective` | First person, Over the shoulder, Isometric | Move and look, Click to move | First person · Move and look | **changed** |
| [ ] | Hidden Object / Search `puzzle_mystery_hidden_object_search` | First person, Over the shoulder, Fixed camera, No player character | Move and look, Click to move, UI only | First person · Move and look | **changed** |
| [ ] | Puzzle Platformer `puzzle_mystery_puzzle_platformer` | Over the shoulder, Side-scroller | Move and look, Left, right, jump | Side-scroller · Left, right, jump | **changed** Puzzle platformers read best from the side. |
| [ ] | Code / Pattern Puzzle `puzzle_mystery_code_pattern_puzzle` | First person, Over the shoulder, Fixed camera, No player character | Move and look, UI only | First person · Move and look | **changed** |
| [ ] | Just give me the basics `puzzle_mystery_custom` | First person, Over the shoulder, Top-down, Isometric, Fixed camera | Move and look, Click to move, UI only | First person · Move and look |  |

### party_minigames

| OK? | Game type | Cameras | Controls offered | Best guess | Notes |
|---|---|---|---|---|---|
| [ ] | Prop Hunt / Hide-and-Seek `party_prop_hunt` | First person, Over the shoulder, Top-down, Side-scroller, Fixed camera | Move and look, Left, right, jump, Auto-runner, Drive or fly, UI only | Over the shoulder · Move and look |  |
| [ ] | Minigame Collection `party_minigames_minigame_collection` | First person, Over the shoulder, Top-down, Side-scroller, Fixed camera | Move and look, Left, right, jump, Auto-runner, Drive or fly, UI only | Over the shoulder · Move and look |  |
| [ ] | Social Deduction `party_minigames_social_deduction` | First person, Over the shoulder, Top-down | Move and look, Click to move | Over the shoulder · Move and look | **changed** |
| [ ] | Tag `party_minigames_tag` | First person, Over the shoulder | Move and look | Over the shoulder · Move and look | **changed** |
| [ ] | Infection `party_minigames_infection` | First person, Over the shoulder | Move and look | Over the shoulder · Move and look | **changed** |
| [ ] | Elimination Party Game `party_minigames_elimination_party_game` | Over the shoulder, Top-down, Side-scroller, Fixed camera | Move and look, Left, right, jump, Auto-runner | Over the shoulder · Move and look | **changed** |
| [ ] | Trivia / Quiz `party_minigames_trivia_quiz` | Over the shoulder, Fixed camera, No player character | Move and look, UI only | Fixed camera · UI only | **changed** Answer on screen, or stand on the answer you pick. Everyone looks at the same question and picks an answer. |
| [ ] | Drawing / Guessing `party_minigames_drawing_guessing` | Fixed camera, No player character | UI only | Fixed camera · UI only | **changed** Drawing and guessing happen on the screen, not in the world. |
| [ ] | Music / Rhythm `party_minigames_music_rhythm` | Over the shoulder, Fixed camera, No player character | Move and look, UI only | Fixed camera · UI only | **changed** Players watch the notes and press buttons in time. |
| [ ] | Just give me the basics `party_minigames_custom` | First person, Over the shoulder, Top-down, Side-scroller, Fixed camera | Move and look, Left, right, jump, Auto-runner, Drive or fly, UI only | Over the shoulder · Move and look |  |

### sports_racing

| OK? | Game type | Cameras | Controls offered | Best guess | Notes |
|---|---|---|---|---|---|
| [ ] | Circuit Racing `sports_circuit_racing` | First person, Over the shoulder | Drive or fly | Over the shoulder · Drive or fly |  |
| [ ] | Time Trial `sports_time_trial` | First person, Over the shoulder | Drive or fly | Over the shoulder · Drive or fly |  |
| [ ] | Stunt Racing `sports_racing_stunt_racing` | First person, Over the shoulder | Drive or fly | Over the shoulder · Drive or fly |  |
| [ ] | Kart / Combat Racing `sports_racing_kart_combat_racing` | First person, Over the shoulder | Drive or fly | Over the shoulder · Drive or fly |  |
| [ ] | Team Sports `sports_racing_team_sports` | Over the shoulder, Top-down | Move and look, Drive or fly | Over the shoulder · Move and look | **changed** On foot, or in cars, as in car football. You run with the ball, not drive. |
| [ ] | Individual Sports `sports_racing_individual_sports` | First person, Over the shoulder, Top-down | Move and look, Drive or fly | Over the shoulder · Move and look | **changed** You play as the athlete. |
| [ ] | Arena / Fantasy Sports `sports_racing_arena_fantasy_sports` | Over the shoulder, Top-down | Move and look, Drive or fly | Over the shoulder · Move and look | **changed** You play as the athlete. |
| [ ] | Vehicle Trials `sports_racing_vehicle_trials` | First person, Over the shoulder | Drive or fly | Over the shoulder · Drive or fly |  |
| [ ] | Flight / Boat Racing `sports_racing_flight_boat_racing` | First person, Over the shoulder | Drive or fly | Over the shoulder · Drive or fly |  |
| [ ] | Just give me the basics `sports_racing_custom` | First person, Over the shoulder, Top-down | Move and look, Drive or fly | Over the shoulder · Drive or fly | **changed** |

### social_roleplay

| OK? | Game type | Cameras | Controls offered | Best guess | Notes |
|---|---|---|---|---|---|
| [ ] | Social Hangout `social_roleplay_social_hangout` | First person, Over the shoulder, Top-down, Isometric | Move and look, Click to move | Over the shoulder · Move and look |  |
| [ ] | Life / Town Roleplay `social_roleplay_life_town_roleplay` | First person, Over the shoulder, Top-down | Move and look, Click to move, Drive or fly | Over the shoulder · Move and look | **changed** Driving round town is a big part of roleplay islands. |
| [ ] | Job / Career Roleplay `social_roleplay_job_career_roleplay` | First person, Over the shoulder, Top-down | Move and look, Click to move, Drive or fly | Over the shoulder · Move and look | **changed** Delivery and taxi jobs need a vehicle. |
| [ ] | Character Roleplay `social_roleplay_character_roleplay` | First person, Over the shoulder, Top-down, Isometric | Move and look, Click to move | Over the shoulder · Move and look |  |
| [ ] | Avatar / Dress-Up `social_roleplay_avatar_dressup` | Over the shoulder, Fixed camera | Move and look, UI only | Over the shoulder · Move and look | **changed** Dressing up is mostly menus in front of a mirror. |
| [ ] | Build & Decorate Sandbox `social_roleplay_build_decorate_sandbox` | First person, Over the shoulder, Top-down, Isometric | Move and look, Click to move | Over the shoulder · Move and look |  |
| [ ] | Virtual Venue / Event `social_roleplay_virtual_venue` | First person, Over the shoulder, Fixed camera | Move and look, UI only | Over the shoulder · Move and look | **changed** |
| [ ] | Community Hub `social_roleplay_community_hub` | First person, Over the shoulder | Move and look, Click to move | Over the shoulder · Move and look | **changed** |
| [ ] | Just give me the basics `social_roleplay_custom` | First person, Over the shoulder, Top-down, Isometric | Move and look, Click to move | Over the shoulder · Move and look |  |

### strategy_defense

| OK? | Game type | Cameras | Controls offered | Best guess | Notes |
|---|---|---|---|---|---|
| [ ] | Tower Defense `strategy_defense_tower_defense` | First person, Over the shoulder, Top-down, Isometric | Move and look, Click to move, UI only | Top-down · Click to move | **changed** Classic from above, or on foot among the towers. |
| [ ] | Base Defense `strategy_defense_base_defense` | First person, Over the shoulder, Top-down, Isometric | Move and look, Click to move | Over the shoulder · Move and look | **changed** You defend the base yourself, on foot. |
| [ ] | Real-Time Strategy `strategy_defense_real_time_strategy` | Top-down, Isometric | Click to move, UI only | Top-down · Click to move | **changed** |
| [ ] | Tactical / Turn-Based `strategy_defense_tactical_turn_based` | Top-down, Isometric | Click to move, UI only | Isometric · Click to move | **changed** Turn-based tactics look down on a grid and click to move. |
| [ ] | Territory Control `strategy_defense_territory_control` | First person, Over the shoulder, Top-down | Move and look, Click to move | Over the shoulder · Move and look | **changed** You take ground yourself, on foot. |
| [ ] | MOBA / Lane Strategy `strategy_defense_moba_lane_strategy` | Over the shoulder, Top-down, Isometric | Move and look, Click to move | Isometric · Click to move | **changed** MOBAs look down at an angle and click to move. |
| [ ] | Auto Battler `strategy_defense_auto_battler` | Top-down, Isometric, No player character | Click to move, UI only | Isometric · UI only | **changed** You set up the team; the fight plays itself. |
| [ ] | Board / Card Strategy `strategy_defense_board_card_strategy` | Top-down, Fixed camera, No player character | UI only | No player character · UI only | **changed** The game is the board and the cards. |
| [ ] | Resource War / Base Building `strategy_defense_resource_war_base_building` | Over the shoulder, Top-down, Isometric | Move and look, Click to move, UI only | Top-down · Click to move | **changed** |
| [ ] | Just give me the basics `strategy_defense_custom` | First person, Over the shoulder, Top-down, Isometric, No player character | Move and look, Click to move, UI only | Top-down · Click to move |  |

## Unsure about

- **Farming and life sims**: tractors would suggest Drive or fly, but I followed the tycoon rule (Move and look, Click to move, UI only). Add Drive or fly if farming should have vehicles.
- **Vehicle trials** (side-on, like a hill-climb game) would need Drive on a side-scroller camera, which the camera rules do not allow; it is over the shoulder or first person only.
- **Battle royale and other shooters**: vehicles exist, but the controls are Move and look only, so the Controls page is skipped for most combat types.
- **Trivia and music/rhythm** allow Over the shoulder with Move and look, for islands where players stand on the answer or the beat; drop it if they should be UI only.
- **Tower defense** allows First person, for defending among your own towers.
