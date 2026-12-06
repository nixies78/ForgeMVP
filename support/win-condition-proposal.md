# Win condition: proposal

Written 2026-12-06 for Edward: "One of the things we don't have a question on is what the win condition is. Can you look through all of the options and suggest to me what we could have for a win condition? One of them would have to be no win, sort of goes on forever."

**Suggestion only. Nothing is built.** Tick or change the lines below, answer the questions at the end, and the page gets built from that.

## What exists today

- **One type asks.** Tycoon has a question "How does a player win?" with three answers: first to reach a goal, top total at the time limit, never ends. No other type asks how its game is won.
- **The document already has a Win / Lose row** (Rules of play, from the type's "core loop" outcomes). But only 13 of the 97 types have their own text. The other 84 get one fixed sentence for their whole category. For example, every combat type says "Meet the win condition — last standing or score target", and every social type says "No win state".
- **Losing** is covered the same way: a fixed Lose line per type or category ("Get eliminated", "Time runs out", "Fall and restart from a checkpoint"). Two combat types ask "What happens when a player is eliminated?" (respawn or out), and Zone Wars asks about reboots and rounds.
- So a creator cannot say how their game is won or ends today, except in Tycoon, and the document often guesses wrong (a Box Fights island played to a score still reads "best-of-series").

## 1. The choices

17 choices in 5 groups, laid out like the tone page (one page, labelled rows, a short line under the tile you point at).

**Beat the others**

| OK? | Label | What it means |
|---|---|---|
| [ ] | Last one standing | Be the last player or team still in. |
| [ ] | First to a score | First to reach a set number of points, eliminations or goals wins. |
| [ ] | Most points when time runs out | The clock decides: whoever is ahead at the end wins. |
| [ ] | Win the most rounds | Short rounds, best of a series. |
| [ ] | Take the objective | Capture, hold or destroy the target: a zone, a flag, the enemy base. |

**Get there**

| OK? | Label | What it means |
|---|---|---|
| [ ] | Reach the finish | First to the end of the course, or just reach it. |
| [ ] | Beat the clock | Set the fastest time. The board is the rival. |
| [ ] | Escape | Find the way out before time or the threat gets you. |

**Last it out**

| OK? | Label | What it means |
|---|---|---|
| [ ] | Survive to the end | Stay alive until the timer ends or the last wave falls. |
| [ ] | Defend it to the end | Keep a base, a core or a person standing until the end. |

**Finish the job**

| OK? | Label | What it means |
|---|---|---|
| [ ] | Complete every objective | Finish the quests, the story or the checklist. |
| [ ] | Beat the boss | Defeat the final boss. |
| [ ] | Solve it | Crack the last puzzle, or name the culprit. |
| [ ] | Collect everything | Find every hidden item, collectible or creature. |
| [ ] | Reach a target | Hit the money, the level or the size you set. |

**Something else**

| OK? | Label | What it means |
|---|---|---|
| [ ] | Each side wins its own way | Two sides with different goals: hiders survive, seekers find them all. |
| [ ] | No win, it goes on forever | No finish line. Play as long as you like; your best is the score to beat. |

Considered and left out (folded into the ones above): "most eliminations" (First to a score / Most points), "king of the hill" and "capture the flag" (Take the objective), "survive the waves" (Survive to the end), "max level" (Reach a target), "find the impostor" (Each side wins its own way).

## 2. Which win conditions suit each game type

The first one listed is the best guess. Each category has a starting list; a type marked **own list** differs from it. Labels as in section 1.

| OK? | Category | Suits (best guess first) |
|---|---|---|
| [ ] | combat | Last one standing, First to a score, Most points when time runs out, Win the most rounds, Take the objective |
| [ ] | survival_horror | Survive to the end, Escape, Defend it to the end, Complete every objective, Last one standing, No win, it goes on forever |
| [ ] | adventure_rpg | Complete every objective, Beat the boss, Collect everything, Survive to the end, No win, it goes on forever |
| [ ] | sim_tycoon | Reach a target, Most points when time runs out, Complete every objective, No win, it goes on forever |
| [ ] | platforming | Reach the finish, Beat the clock, Collect everything, Last one standing, No win, it goes on forever |
| [ ] | puzzle_mystery | Solve it, Escape, Complete every objective, Collect everything, Beat the clock |
| [ ] | party_minigames | Win the most rounds, Most points when time runs out, First to a score, Last one standing, Each side wins its own way |
| [ ] | sports_racing | Reach the finish, Beat the clock, Most points when time runs out, First to a score, Win the most rounds |
| [ ] | social_roleplay | No win, it goes on forever, Complete every objective, Reach a target, Collect everything |
| [ ] | strategy_defense | Defend it to the end, Take the objective, Last one standing, Survive to the end, Most points when time runs out |

### combat

| OK? | Game type | Best guess | Also suits | Notes |
|---|---|---|---|---|
| [ ] | Elimination / Deathmatch `combat_elimination_deathmatch` | Last one standing | First to a score, Most points when time runs out, Win the most rounds, Take the objective |  |
| [ ] | Team Elimination `combat_team_elimination` | Last one standing | First to a score, Most points when time runs out, Win the most rounds, Take the objective |  |
| [ ] | Zone Wars `combat_zone_wars` | Last one standing | Win the most rounds | **own list** |
| [ ] | Box Fights `combat_box_fights` | Win the most rounds | Last one standing, First to a score | **own list** Box fights are played as a best-of series. |
| [ ] | Battle Royale `combat_battle_royale` | Last one standing | (only this) | **own list** The genre is last one standing. |
| [ ] | Objective Shooter `combat_objective_shooter` | Take the objective | Most points when time runs out, Win the most rounds | **own list** |
| [ ] | Hero / Class Arena `combat_hero_class_arena` | Take the objective | First to a score, Win the most rounds | **own list** |
| [ ] | Melee / Fighting Arena `combat_melee_fighting_arena` | Last one standing | First to a score, Win the most rounds | **own list** |
| [ ] | PvE Combat `combat_pve_combat` | Complete every objective | Survive to the end, Beat the boss, Defend it to the end | **own list** Against the game, not each other. |
| [ ] | Just give me the basics `combat_custom` | Last one standing | First to a score, Most points when time runs out, Win the most rounds, Take the objective |  |

### survival_horror

| OK? | Game type | Best guess | Also suits | Notes |
|---|---|---|---|---|
| [ ] | Horror Chase `survival_horror_chase` | Escape | Survive to the end, Each side wins its own way | **own list** |
| [ ] | Wave / Horde Survival `survival_horror_wave_horde_survival` | Survive to the end | Defend it to the end, No win, it goes on forever | **own list** |
| [ ] | Open-World Survival `survival_horror_open_world_survival` | No win, it goes on forever | Survive to the end, Complete every objective | **own list** Usually no finish: you keep going. |
| [ ] | Survival Crafting `survival_horror_survival_crafting` | No win, it goes on forever | Survive to the end, Complete every objective, Beat the boss | **own list** |
| [ ] | Extraction `survival_horror_extraction` | Escape | Survive to the end | **own list** Get out with the loot. |
| [ ] | Zombie / Infection Survival `survival_horror_zombie_infection_survival` | Each side wins its own way | Survive to the end, Last one standing | **own list** Survivors and zombies win different ways. |
| [ ] | Asymmetric Hunter vs Survivors `survival_horror_asymmetric_hunter` | Each side wins its own way | Escape, Survive to the end | **own list** Hunter and survivors win different ways. |
| [ ] | Disaster Survival `survival_horror_disaster_survival` | Survive to the end | Last one standing | **own list** |
| [ ] | Stealth Escape `survival_horror_stealth_escape` | Escape | Complete every objective | **own list** |
| [ ] | Just give me the basics `survival_horror_custom` | Survive to the end | Escape, Defend it to the end, Complete every objective, Last one standing, No win, it goes on forever |  |

### adventure_rpg

| OK? | Game type | Best guess | Also suits | Notes |
|---|---|---|---|---|
| [ ] | Action RPG `adventure_action_rpg` | Complete every objective | Beat the boss, Reach a target, No win, it goes on forever | **own list** Reaching max level counts as a target. |
| [ ] | Story Adventure `adventure_rpg_story_adventure` | Complete every objective | Beat the boss | **own list** |
| [ ] | Open-World Questing `adventure_rpg_open_world_questing` | Complete every objective | Beat the boss, Collect everything, Survive to the end, No win, it goes on forever |  |
| [ ] | Dungeon Crawler `adventure_rpg_dungeon_crawler` | Beat the boss | Complete every objective, Escape | **own list** |
| [ ] | Roguelike / Run-Based `adventure_rpg_roguelike` | Beat the boss | Survive to the end, No win, it goes on forever | **own list** A run ends at the final boss, or goes on until you fall. |
| [ ] | Co-op Campaign `adventure_rpg_coop_campaign` | Complete every objective | Beat the boss | **own list** |
| [ ] | Exploration / Scavenger Hunt `adventure_rpg_exploration_scavenger` | Collect everything | Complete every objective, Beat the clock | **own list** |
| [ ] | Boss Rush `adventure_rpg_boss_rush` | Beat the boss | Beat the clock | **own list** |
| [ ] | Combat Gauntlet `adventure_rpg_combat_gauntlet` | Survive to the end | Beat the boss, Beat the clock | **own list** |
| [ ] | Just give me the basics `adventure_rpg_custom` | Complete every objective | Beat the boss, Collect everything, Survive to the end, No win, it goes on forever |  |

### sim_tycoon

| OK? | Game type | Best guess | Also suits | Notes |
|---|---|---|---|---|
| [ ] | Tycoon `sim_tycoon_tycoon` | Reach a target | Most points when time runs out, No win, it goes on forever | **own list** Replaces its existing "How does a player win?" question (goal, time limit, endless). |
| [ ] | Incremental / Clicker `sim_tycoon_incremental_clicker` | No win, it goes on forever | Reach a target | **own list** |
| [ ] | Idle Game `sim_tycoon_idle_game` | No win, it goes on forever | Reach a target | **own list** |
| [ ] | Business / Shopkeeper `sim_tycoon_business_shopkeeper` | Reach a target | Most points when time runs out, Complete every objective, No win, it goes on forever |  |
| [ ] | Farming / Life Sim `sim_tycoon_farming_life_sim` | No win, it goes on forever | Reach a target, Complete every objective | **own list** |
| [ ] | Management / Automation `sim_tycoon_management_automation` | Reach a target | Most points when time runs out, Complete every objective, No win, it goes on forever |  |
| [ ] | Vehicle Simulator `sim_tycoon_vehicle_simulator` | No win, it goes on forever | Complete every objective, Reach a target | **own list** |
| [ ] | Pet / Creature Collector `sim_tycoon_pet_creature_collector` | Collect everything | Reach a target, No win, it goes on forever | **own list** |
| [ ] | Trading / Economy Sandbox `sim_tycoon_trading_economy_sandbox` | No win, it goes on forever | Reach a target, Most points when time runs out | **own list** |
| [ ] | Just give me the basics `sim_tycoon_custom` | Reach a target | Most points when time runs out, Complete every objective, No win, it goes on forever |  |

### platforming

| OK? | Game type | Best guess | Also suits | Notes |
|---|---|---|---|---|
| [ ] | Parkour `platforming_parkour` | Beat the clock | Reach the finish, Collect everything | **own list** |
| [ ] | Deathrun / Obby `platforming_deathrun_obby` | Reach the finish | Beat the clock | **own list** |
| [ ] | Precision Platformer `platforming_precision_platformer` | Reach the finish | Beat the clock, Collect everything | **own list** |
| [ ] | Runner `platforming_runner` | No win, it goes on forever | Reach the finish, First to a score | **own list** The endless runner is the classic; the score is the distance. |
| [ ] | Tower Climb `platforming_tower_climb` | Reach the finish | Beat the clock | **own list** |
| [ ] | Movement Race `platforming_movement_race` | Reach the finish | Beat the clock | **own list** |
| [ ] | Stunt / Trick Course `platforming_stunt_trick_course` | First to a score | Most points when time runs out, Beat the clock | **own list** Points from tricks. |
| [ ] | Physics / Ragdoll Course `platforming_physics_ragdoll_course` | Reach the finish | Last one standing | **own list** |
| [ ] | Just give me the basics `platforming_custom` | Reach the finish | Beat the clock, Collect everything, Last one standing, No win, it goes on forever |  |

### puzzle_mystery

| OK? | Game type | Best guess | Also suits | Notes |
|---|---|---|---|---|
| [ ] | Escape Room `puzzle_escape_room` | Escape | Solve it | **own list** |
| [ ] | Logic Puzzle `puzzle_mystery_logic_puzzle` | Solve it | Beat the clock, No win, it goes on forever | **own list** |
| [ ] | Cooperative Puzzle `puzzle_mystery_cooperative_puzzle` | Solve it | Escape | **own list** |
| [ ] | Physics Puzzle `puzzle_mystery_physics_puzzle` | Solve it | Reach the finish | **own list** |
| [ ] | Investigation / Detective `puzzle_mystery_investigation_detective` | Solve it | Complete every objective | **own list** Name the culprit. |
| [ ] | Hidden Object / Search `puzzle_mystery_hidden_object_search` | Collect everything | Beat the clock | **own list** |
| [ ] | Puzzle Platformer `puzzle_mystery_puzzle_platformer` | Reach the finish | Solve it, Collect everything | **own list** |
| [ ] | Code / Pattern Puzzle `puzzle_mystery_code_pattern_puzzle` | Solve it | Beat the clock, No win, it goes on forever | **own list** |
| [ ] | Just give me the basics `puzzle_mystery_custom` | Solve it | Escape, Complete every objective, Collect everything, Beat the clock |  |

### party_minigames

| OK? | Game type | Best guess | Also suits | Notes |
|---|---|---|---|---|
| [ ] | Prop Hunt / Hide-and-Seek `party_prop_hunt` | Each side wins its own way | (only this) | **own list** Hiders survive, seekers find them all. |
| [ ] | Minigame Collection `party_minigames_minigame_collection` | Win the most rounds | Most points when time runs out, First to a score, Last one standing, Each side wins its own way |  |
| [ ] | Social Deduction `party_minigames_social_deduction` | Each side wins its own way | (only this) | **own list** Find the impostor, or stay hidden. |
| [ ] | Tag `party_minigames_tag` | Last one standing | Most points when time runs out, Each side wins its own way | **own list** |
| [ ] | Infection `party_minigames_infection` | Each side wins its own way | Last one standing | **own list** |
| [ ] | Elimination Party Game `party_minigames_elimination_party_game` | Last one standing | Win the most rounds | **own list** |
| [ ] | Trivia / Quiz `party_minigames_trivia_quiz` | Most points when time runs out | First to a score, Last one standing | **own list** |
| [ ] | Drawing / Guessing `party_minigames_drawing_guessing` | Most points when time runs out | First to a score | **own list** |
| [ ] | Music / Rhythm `party_minigames_music_rhythm` | Most points when time runs out | First to a score, No win, it goes on forever | **own list** |
| [ ] | Just give me the basics `party_minigames_custom` | Win the most rounds | Most points when time runs out, First to a score, Last one standing, Each side wins its own way |  |

### sports_racing

| OK? | Game type | Best guess | Also suits | Notes |
|---|---|---|---|---|
| [ ] | Circuit Racing `sports_circuit_racing` | Reach the finish | (only this) | **own list** |
| [ ] | Time Trial `sports_time_trial` | Beat the clock | (only this) | **own list** |
| [ ] | Stunt Racing `sports_racing_stunt_racing` | Reach the finish | First to a score | **own list** |
| [ ] | Kart / Combat Racing `sports_racing_kart_combat_racing` | Reach the finish | Last one standing | **own list** |
| [ ] | Team Sports `sports_racing_team_sports` | Most points when time runs out | First to a score | **own list** Most goals at full time, or first to a score. |
| [ ] | Individual Sports `sports_racing_individual_sports` | First to a score | Most points when time runs out, Beat the clock | **own list** |
| [ ] | Arena / Fantasy Sports `sports_racing_arena_fantasy_sports` | Most points when time runs out | First to a score, Take the objective | **own list** |
| [ ] | Vehicle Trials `sports_racing_vehicle_trials` | Beat the clock | Reach the finish | **own list** |
| [ ] | Flight / Boat Racing `sports_racing_flight_boat_racing` | Reach the finish | Beat the clock | **own list** |
| [ ] | Just give me the basics `sports_racing_custom` | Reach the finish | Beat the clock, Most points when time runs out, First to a score, Win the most rounds |  |

### social_roleplay

| OK? | Game type | Best guess | Also suits | Notes |
|---|---|---|---|---|
| [ ] | Social Hangout `social_roleplay_social_hangout` | No win, it goes on forever | (only this) | **own list** A place, not a match. |
| [ ] | Life / Town Roleplay `social_roleplay_life_town_roleplay` | No win, it goes on forever | Reach a target, Complete every objective | **own list** |
| [ ] | Job / Career Roleplay `social_roleplay_job_career_roleplay` | No win, it goes on forever | Reach a target, Complete every objective | **own list** |
| [ ] | Character Roleplay `social_roleplay_character_roleplay` | No win, it goes on forever | Complete every objective | **own list** |
| [ ] | Avatar / Dress-Up `social_roleplay_avatar_dressup` | No win, it goes on forever | Collect everything | **own list** |
| [ ] | Build & Decorate Sandbox `social_roleplay_build_decorate_sandbox` | No win, it goes on forever | (only this) | **own list** |
| [ ] | Virtual Venue / Event `social_roleplay_virtual_venue` | No win, it goes on forever | (only this) | **own list** |
| [ ] | Community Hub `social_roleplay_community_hub` | No win, it goes on forever | (only this) | **own list** |
| [ ] | Just give me the basics `social_roleplay_custom` | No win, it goes on forever | Complete every objective, Reach a target, Collect everything |  |

### strategy_defense

| OK? | Game type | Best guess | Also suits | Notes |
|---|---|---|---|---|
| [ ] | Tower Defense `strategy_defense_tower_defense` | Defend it to the end | Survive to the end, No win, it goes on forever | **own list** Endless waves are common. |
| [ ] | Base Defense `strategy_defense_base_defense` | Defend it to the end | Last one standing | **own list** |
| [ ] | Real-Time Strategy `strategy_defense_real_time_strategy` | Take the objective | Last one standing | **own list** Destroy their base. |
| [ ] | Tactical / Turn-Based `strategy_defense_tactical_turn_based` | Last one standing | Take the objective, Complete every objective | **own list** |
| [ ] | Territory Control `strategy_defense_territory_control` | Take the objective | Most points when time runs out | **own list** |
| [ ] | MOBA / Lane Strategy `strategy_defense_moba_lane_strategy` | Take the objective | (only this) | **own list** Destroy the enemy core. |
| [ ] | Auto Battler `strategy_defense_auto_battler` | Last one standing | Win the most rounds | **own list** |
| [ ] | Board / Card Strategy `strategy_defense_board_card_strategy` | First to a score | Last one standing, Reach a target | **own list** |
| [ ] | Resource War / Base Building `strategy_defense_resource_war_base_building` | Take the objective | Last one standing, Reach a target | **own list** |
| [ ] | Just give me the basics `strategy_defense_custom` | Defend it to the end | Take the objective, Last one standing, Survive to the end, Most points when time runs out |  |

## 3. Recommendation

**One question, one page, pick one.** Most games have one main way to win; a "main plus secondary" pick doubles the decisions for a small gain, and the cases that really have two (prop hunt, infection, asymmetric hunter) are covered by "Each side wins its own way". The document can still say how a game ends on top of that, from the pick (for example "Most points when time runs out: the match lasts the session length chosen").

**Where it goes: after Controls, before How it plays**, and How it plays gets a 7th card, "How you win", to change it later. Reasons: it follows from the kind of game and the questions, the same way camera and controls do; it should come before How it plays so the creator sees it confirmed with everything else about how the game plays; and it is not a tone or setting choice. With seven cards the row would sit 7 across on wide screens and wrap to 4 + 3 on smaller ones (to check when built).

**Best guess, like camera and controls.** Every type gets a best guess (section 2), marked Best guess until the creator picks. The page shows only the choices that suit the type; "No win, it goes on forever" is always shown, as Edward asked, even where it is not the usual (it would be a choice, not a best guess).

**How it works with the other answers**

- **One player** (players "On your own", or player count 1): hide Last one standing, Win the most rounds, Take the objective and Each side wins its own way. There is no one else to beat. A pick that no longer fits gives way to the best guess, as the controls do when the camera changes.
- **Together against the game** (co-op): hide Last one standing, Win the most rounds and Each side wins its own way.
- **A few against many**: Each side wins its own way becomes the best guess where the type allows it.
- **Session length "As long as you like"**: No win, it goes on forever becomes the best guess where allowed. The timed ones (Most points when time runs out, Survive to the end) use the session length for their clock in the document.
- **World "A course"**: Reach the finish and Beat the clock come first.
- **Tycoon's existing question** ("How does a player win?") is retired and its answers carry over: goal to Reach a target, time limit to Most points when time runs out, endless to No win. So nobody is asked twice, and saved games keep their answer.
- **Links and the AI chat** carry the pick and refuse ones that do not suit the type, as with camera and controls. The randomiser stays untouched.

**A separate "How can you lose" question: worth it, but later and small.** Losing changes which devices are needed (respawns, checkpoints, lives) more than winning does, and today it is a fixed line per category. Suggested, if wanted after this: "What happens when a player fails?" with Out until the next round, Respawn and carry on, Back to a checkpoint, Start the run again, You can't fail. It would replace the existing "What happens when a player is eliminated?" questions on two combat types. I would not put it on the same page as the win condition: one question a page is how the rest of the guide works.

## 4. Gaps noticed in the question set (not built)

- **84 of the 97 types have no questions at all** (the draft types). Only the 13 live types ask anything, and five of those ask just one or two.
- **Win and lose text** is one sentence per category for 84 types, as above. This proposal fixes the win side.
- **Failing** (respawns, lives, checkpoints) is asked by two combat types only. See the suggested "How can you lose" question.
- **Rounds and match length**: only Zone Wars asks about rounds; nothing else asks whether there are rounds, or how long a round is as against the whole session.
- **Teams**: team size or team mode is asked by two combat types only, though many types are team games.
- **Saving progress**: only Action RPG asks whether progress is saved, but tycoons, collectors, farming and roleplay islands live or die by it.
- **Joining mid-game**: nothing asks whether players can drop in partway, which matters most for "No win, it goes on forever" and social islands.
- **Enemies run by the game** (AI guards, creatures, waves): not asked; PvE types assume them.
- **Leaderboards** (a board to beat, as against a win): not asked, and they matter for Beat the clock, runners and score games.
