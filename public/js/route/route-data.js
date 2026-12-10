// Ported from ForgeRouteLab (2026-12-07): the gameplay question route's data (verbs, setups, tick-list, structures, progress, bands, ages).
import RouteExamples from './route-examples.js';
import { RATINGS, AGE_ALIAS } from '../age-rating.js';
const RouteData = (function () {
// Route data: Level 1 verbs, Level 2 types (mapped to ForgeMVP ids), Level 3 lists. Plain text only.
  const VERBS = [
    { id: 'fight', label: 'Fight', line: 'Battle other players or enemies', doing: 'Fighting other players or enemies' },
    { id: 'explore', label: 'Explore and adventure', line: 'Travel, quests, dungeons, a story', doing: 'Exploring and going on an adventure' },
    { id: 'survive', label: 'Survive and escape', line: 'Stay alive against a threat', doing: 'Surviving a threat' },
    { id: 'solve', label: 'Solve and uncover', line: 'Puzzles, clues, mysteries', doing: 'Solving puzzles and uncovering clues' },
    { id: 'build', label: 'Build and manage', line: 'Earn, grow, run something', doing: 'Building, earning and managing' },
    { id: 'move', label: 'Race, jump and play sport', line: 'Courses, vehicles, sports', doing: 'Racing, jumping and playing sport' },
    { id: 'social', label: 'Hang out and roleplay', line: 'Socialise, play a role, create', doing: 'Hanging out and roleplaying' },
    { id: 'party', label: 'Play quick party rounds', line: 'Short, silly, replayable games', doing: 'Playing quick party rounds' },
    { id: 'plan', label: 'Plan and command', line: 'Towers, bases, tactics, strategy', doing: 'Planning and commanding' }
  ];

  const TICKS = [
    { id: 'combat', label: 'Fighting (combat)', line: 'Combat: players fight enemies or each other.' },
    { id: 'bosses', label: 'Boss fights', line: 'Boss fights: big enemies with their own tricks.' },
    { id: 'puzzles', label: 'Puzzles, or items that unlock doors and areas', line: 'Puzzles and locks: players solve puzzles or find items that open new doors and areas.' },
    { id: 'story', label: 'A story and characters', line: 'Story: there is a plot and characters the players meet.' },
    { id: 'economy', label: 'Earning, buying and upgrading', line: 'Economy: players earn something, spend it and get upgrades.' },
    { id: 'building', label: 'Building or crafting', line: 'Building and crafting: players make things.' },
    { id: 'stealth', label: 'Sneaking, hiding or scarce supplies', line: 'Sneaking and scarcity: hiding, staying quiet or making do with little.' },
    { id: 'jumps', label: 'Tricky jumps and timing', line: 'Platforming: tricky jumps and timing.' },
    { id: 'vehicles', label: 'Vehicles', line: 'Vehicles: players drive or ride something.' },
    { id: 'loot', label: 'Finding weapons, gear and pickups', line: 'Loot: players find weapons, gear and pickups.' },
    { id: 'collect', label: 'Collecting things (items, pets, secrets)', line: 'Collecting: players hunt for items, pets or secrets.' },
    { id: 'threat', label: 'A scary threat that hunts the players', line: 'A threat hunts the players.' },
    { id: 'saving', label: 'Saving progress between visits', line: 'Saving: progress is kept between visits.' }
  ];
  const TICKS_BY_VERB = {
    fight: ['loot', 'puzzles', 'economy', 'building', 'stealth', 'jumps', 'vehicles', 'story', 'collect', 'saving'],
    explore: ['combat', 'bosses', 'loot', 'puzzles', 'story', 'economy', 'building', 'stealth', 'jumps', 'vehicles', 'collect', 'threat', 'saving'],
    survive: ['combat', 'loot', 'puzzles', 'story', 'economy', 'building', 'stealth', 'jumps', 'vehicles', 'collect', 'threat', 'saving'],
    solve: ['combat', 'puzzles', 'story', 'economy', 'building', 'stealth', 'jumps', 'collect', 'threat', 'saving'],
    build: ['combat', 'puzzles', 'story', 'economy', 'building', 'stealth', 'vehicles', 'collect', 'saving'],
    move: ['combat', 'puzzles', 'story', 'economy', 'jumps', 'vehicles', 'collect', 'saving'],
    social: ['combat', 'puzzles', 'story', 'economy', 'building', 'vehicles', 'collect', 'saving'],
    party: ['combat', 'puzzles', 'economy', 'stealth', 'jumps', 'vehicles', 'collect'],
    plan: ['combat', 'bosses', 'puzzles', 'story', 'economy', 'building', 'collect', 'saving']
  };

  const STRUCTURES = [
    { id: 'matches', label: 'Short matches', line: 'players join, play a round or two, then start again' },
    { id: 'missions', label: 'Linked missions or levels', line: 'one mission or level after another' },
    { id: 'world', label: 'One big world to roam', line: 'players roam one big world at their own pace' },
    { id: 'base', label: 'A home base that grows', line: 'players keep coming back to one place that grows' }
  ];
  const STRUCT_LINE = {
    matches: 'Structure: short matches (players join, play a round or two, then start again).',
    missions: 'Structure: linked missions or levels, one after another.',
    world: 'Structure: one big world that players roam at their own pace.',
    base: 'Structure: one home base that players keep coming back to and that grows over time.'
  };

  // Nine choices. `from` = the earlier tick that switches it on (shown locked "already on").
  const PROGRESS = [
    { id: 'loot', label: 'Find weapons, gear and pickups along the way', line: 'Players find weapons, gear and pickups as they go (a shotgun in level 3, health and ammo on the floor).', from: 'loot', like: 'Doom, Halo, Borderlands' },
    { id: 'unlock', label: 'Unlock new levels or areas (keys or items you find open the way)', line: 'New levels or areas open up as players progress (for example with keys or items they find).', from: 'puzzles', like: 'Doom, Metroid, The Legend of Zelda' },
    { id: 'stronger', label: 'Get stronger or richer (upgrades, levels, new abilities)', line: 'Players get stronger or richer through upgrades, levels or new abilities.', from: 'economy', like: 'Diablo, Skyrim, Cookie Clicker' },
    { id: 'build', label: 'Build and grow something', line: 'Players build and grow something that stays.', from: 'building', like: 'Stardew Valley, Minecraft' },
    { id: 'collect', label: 'Collect or unlock things for their own sake (secrets, characters, cosmetics)', line: 'Players collect or unlock things for their own sake, such as secrets, characters or cosmetics.', from: 'collect', like: 'Pokemon, Overwatch, Fortnite' },
    { id: 'chapters', label: 'The story moves forward in chapters', line: 'The story moves forward in chapters as players progress.', like: 'The Last of Us, a visual novel' },
    { id: 'keep', label: 'Keep progress between visits (saving)', line: 'Progress is saved between visits.', from: 'saving', like: 'most big adventure games' },
    { id: 'random', label: 'Different each run (random)', line: 'Each run is different (random layout or rewards).', like: 'Hades, The Binding of Isaac' },
    { id: 'none', label: 'Nothing carries over: every game starts fresh', line: 'Nothing carries over: every game starts fresh.', like: 'Fall Guys, Counter-Strike' }
  ];

  const MODES = [
    { id: 'solo', label: 'Solo', line: 'Solo: one player.' },
    { id: 'coop', label: 'Co-op with friends', line: 'Co-op: players team up against the game' },
    { id: 'ffa', label: 'Everyone for themselves', line: 'Free-for-all: every player plays for themselves' },
    { id: 'teams', label: 'Teams', line: 'Teams' },
    { id: 'one', label: 'One against the rest', line: 'One against the rest: one player is the hunter, the monster or the boss' },
    { id: 'social', label: 'Everyone together, no sides', line: 'Everyone together with no sides' }
  ];
  const SIZES = [['2-4', '2 to 4 players'], ['5-8', '5 to 8 players'], ['9-16', '9 to 16 players'], ['17-32', '17 to 32 players'], ['33+', '33 or more players']];
  /* The age question asks for a target age rating (2026-12-10, age-rating.js): PEGI 3, 7, 12, 16 and 18. */
  const AGES = RATINGS.map((r) => [r.id, r.label]);
  const VISITS = [['10', 'Under 10 minutes', 10], ['30', '10 to 30 minutes', 30], ['60', '30 to 60 minutes', 60], ['120', 'More than an hour', 999]];
  const ROUNDLENS = [['2', '1 to 2 minutes', 2], ['5', '3 to 5 minutes', 5], ['10', '6 to 10 minutes', 10], ['20', '11 to 20 minutes', 20], ['45', 'About 30 to 45 minutes', 45]];
  const VERB_MODES = {
    fight: ['ffa', 'teams', 'coop', 'one', 'solo'],
    explore: ['solo', 'coop'],
    survive: ['solo', 'coop', 'one', 'ffa', 'teams'],
    solve: ['solo', 'coop', 'teams', 'ffa'],
    build: ['solo', 'coop', 'ffa'],
    move: ['solo', 'ffa', 'teams', 'coop'],
    social: ['social', 'coop', 'ffa', 'solo'],
    party: ['ffa', 'teams', 'coop', 'one'],
    plan: ['solo', 'coop', 'ffa', 'teams', 'one']
  };

  // t(id, label, setup, maps, options). n=NEW type. g=group heading. pre=ticks already on. mode/st/visit=suggested answers.
  function t(id, label, setup, maps, o) { return Object.assign({ id, label, setup, maps }, o || {}); }
  const TYPES = {
    fight: [
      t('f_ffa', 'Last one standing', 'Everyone fights everyone until one player is left, or someone hits a score.', ['combat_elimination_deathmatch'], { mode: 'ffa', st: 'matches', kw: 'deathmatch free for all shooter' }),
      t('f_team', 'Two teams, wipe the other side', 'Two teams fight until one team is out or reaches the score.', ['combat_team_elimination'], { mode: 'teams', st: 'matches', kw: 'team shooter 4v4 5v5 arena tactical buy phase counter strike valorant' }),
      t('f_obj', 'Teams fighting over an objective', 'Teams hold, capture or plant at a point on the map.', ['combat_objective_shooter'], { mode: 'teams', st: 'matches', kw: 'capture flag objective control point' }),
      t('f_br', 'Shrinking zone, one winner', 'A big map, a zone that closes in, and the last player or squad left wins.', ['combat_battle_royale'], { mode: 'ffa', st: 'matches', kw: 'battle royale shrinking zone' }),
      t('f_zw', 'Build-and-fight squads', 'Squads fight in a closing zone and can build cover.', ['combat_zone_wars'], { mode: 'teams', st: 'matches', kw: 'zone wars build squads' }),
      t('f_box', 'Build-fights, 1v1 and 2v2', 'Small fights where building walls and ramps is part of the duel.', ['combat_box_fights'], { mode: 'teams', st: 'matches', kw: 'box fight build fight 1v1 duel' }),
      t('f_hero', 'Hero or class arena', 'Players pick a hero or class with its own abilities, then fight in teams.', ['combat_hero_class_arena'], { mode: 'teams', st: 'matches', kw: 'hero class abilities overwatch moba' }),
      t('f_melee', 'Duels with swords, fists or tools', 'Close-up fighting, one on one or in a brawl.', ['combat_melee_fighting_arena'], { mode: 'ffa', st: 'matches', kw: 'melee sword fighting brawl duel' }),
      t('f_pve', 'Fight computer-controlled enemies', 'Players take on enemies controlled by the game, alone or together.', ['combat_pve_combat'], { mode: 'coop', st: 'missions', pre: ['loot'], kw: 'enemies pve monsters npc' }),
      t('f_coopshoot', 'Co-op shooter', 'A team of players shoot their way through enemy waves and bosses together.', ['combat_pve_combat'], { n: 1, mode: 'coop', st: 'missions', pre: ['bosses'], kw: 'co-op coop shooter team enemies campaign' }),
      t('f_boss', 'Boss rush', 'A string of boss fights, one after another.', ['adventure_rpg_boss_rush'], { g: 'Moved here from Adventure', mode: 'coop', st: 'missions', kw: 'boss rush bosses cuphead' }),
      t('f_gaunt', 'Combat gauntlet', 'Wave after wave of fights in a row, with no breaks.', ['adventure_rpg_combat_gauntlet'], { g: 'Moved here from Adventure', mode: 'solo', st: 'missions', kw: 'gauntlet challenge waves' })
    ],
    explore: [
      t('e_aa', 'Action adventure, items that open new areas', 'Explore a big world, fight, solve dungeon puzzles, and use items you find to reach new places (Zelda style).', ['adventure_action_rpg', 'adventure_rpg_story_adventure'], { n: 1, mode: 'solo', st: 'world', pre: ['combat', 'puzzles', 'story', 'saving'], kw: 'zelda ocarina link adventure dungeon overworld story sword items' }),
      t('e_dungeon_adv', 'Dungeon adventure with puzzle rooms and a boss', 'A set of self-contained dungeons: rooms with puzzles and fights, a key item, a boss at the end.', ['adventure_rpg_dungeon_crawler'], { n: 1, mode: 'solo', st: 'missions', pre: ['combat', 'puzzles', 'bosses'], kw: 'dungeon temple puzzle boss key zelda' }),
      t('e_story', 'A story with a clear end', 'Follow a plot through places and characters until it finishes.', ['adventure_rpg_story_adventure'], { mode: 'solo', st: 'missions', pre: ['story'], kw: 'story narrative plot quest chapters' }),
      t('e_quest', 'Open world with quests', 'A large world full of side quests and people to help.', ['adventure_rpg_open_world_questing'], { mode: 'solo', st: 'world', pre: ['story'], kw: 'open world quests skyrim side quests' }),
      t('e_rpg', 'Action RPG', 'Fight, loot, level up and buy gear as you go.', ['adventure_action_rpg'], { mode: 'solo', st: 'world', pre: ['combat', 'economy', 'loot'], kw: 'rpg level up loot gear' }),
      t('e_crawl', 'Dungeon crawler', 'Fight through rooms of enemies and loot.', ['adventure_rpg_dungeon_crawler'], { mode: 'coop', st: 'missions', pre: ['combat'], kw: 'dungeon crawler loot' }),
      t('e_rogue', 'Roguelike, a new run each time', 'Each attempt is a new layout; you get stronger until you fail.', ['adventure_rpg_roguelike'], { mode: 'solo', st: 'missions', pre: ['combat'], kw: 'roguelike run based random permadeath' }),
      t('e_campaign', 'Co-op campaign', 'A team plays through a set of missions together.', ['adventure_rpg_coop_campaign'], { mode: 'coop', st: 'missions', kw: 'co-op campaign missions' }),
      t('e_scav', 'Exploring and hunting for things', 'Roam a world to find hidden items, places or clues.', ['adventure_rpg_exploration_scavenger'], { mode: 'solo', st: 'world', pre: ['collect'], kw: 'exploration scavenger hunt find hidden treasure' })
    ],
    survive: [
      t('s_horror', 'Run and hide from a monster', 'Something hunts the players; they flee, hide and find a way out.', ['survival_horror_chase'], { mode: 'coop', st: 'missions', pre: ['threat', 'stealth'], kw: 'horror monster chase scary hide run' }),
      t('s_stealth', 'Sneak past guards and escape', 'Stay unseen, avoid patrols and reach the exit.', ['survival_horror_stealth_escape'], { mode: 'solo', st: 'missions', pre: ['stealth'], kw: 'stealth sneak guards escape prison' }),
      t('s_wave', 'Waves of enemies', 'Hold out against wave after wave that gets harder.', ['survival_horror_wave_horde_survival'], { mode: 'coop', st: 'matches', pre: ['combat'], kw: 'waves horde zombies hold out' }),
      t('s_open', 'Stay alive in an open world', 'Find food and gear, avoid dangers and last as long as possible.', ['survival_horror_open_world_survival'], { mode: 'solo', st: 'world', pre: ['collect'], kw: 'survival open world hunger' }),
      t('s_craft', 'Gather, craft and survive', 'Collect materials, craft tools and shelter, and stay alive.', ['survival_horror_survival_crafting'], { mode: 'solo', st: 'world', pre: ['building', 'collect'], kw: 'crafting gather materials minecraft survival' }),
      t('s_extract', 'Raid and extract', 'Go in for loot, fight or sneak, and get out alive to keep it.', ['survival_horror_extraction'], { mode: 'teams', st: 'matches', pre: ['combat', 'collect', 'loot'], kw: 'extraction loot raid tarkov' }),
      t('s_zombie', 'Zombies spread, survivors fight back', 'Infected players grow in number while survivors try to last.', ['survival_horror_zombie_infection_survival'], { mode: 'one', st: 'matches', pre: ['combat'], kw: 'zombie infection survivors' }),
      t('s_hunter', 'One hunter against the survivors', 'One strong hunter chases a group of weaker survivors.', ['survival_horror_asymmetric_hunter'], { mode: 'one', st: 'matches', pre: ['threat'], kw: 'hunter asymmetric survivors dead by daylight killer' }),
      t('s_disaster', 'Survive natural disasters', 'Floods, fires or storms hit; the last players standing win.', ['survival_horror_disaster_survival'], { mode: 'ffa', st: 'matches', kw: 'disaster survival flood fire tornado' }),
      t('s_tag', 'Tag, one chaser and everyone runs', 'One player chases; whoever is caught changes sides or is out.', ['party_minigames_tag'], { g: 'Moved here from Party', mode: 'ffa', st: 'matches', kw: 'tag chase catch' }),
      t('s_infect', 'Infection, caught players join the chasers', 'The chasers grow until nobody is left.', ['party_minigames_infection'], { g: 'Moved here from Party', mode: 'one', st: 'matches', kw: 'infection infected spread' })
    ],
    solve: [
      t('p_escape', 'Escape room', 'Players find clues and solve puzzles to get out before time runs out.', ['puzzle_escape_room'], { mode: 'coop', st: 'matches', pre: ['puzzles'], kw: 'escape room clues locked room school classroom' }),
      t('p_logic', 'Logic puzzles', 'Work out rules and patterns to open the next step.', ['puzzle_mystery_logic_puzzle'], { mode: 'solo', st: 'missions', pre: ['puzzles'], kw: 'logic puzzle riddle' }),
      t('p_coop', 'Puzzles that need two or more people', 'Each player sees or controls a different part and they have to talk.', ['puzzle_mystery_cooperative_puzzle'], { mode: 'coop', st: 'missions', pre: ['puzzles'], kw: 'cooperative puzzle together' }),
      t('p_phys', 'Physics puzzles', 'Move, push and stack things to get through.', ['puzzle_mystery_physics_puzzle'], { mode: 'solo', st: 'missions', pre: ['puzzles'], kw: 'physics puzzle' }),
      t('p_detect', 'Detective, find out what happened', 'Question people, find evidence and name the culprit.', ['puzzle_mystery_investigation_detective'], { mode: 'solo', st: 'missions', pre: ['story'], kw: 'detective investigation mystery culprit clues murder' }),
      t('p_hidden', 'Spot the hidden thing', 'Search a scene for hidden objects.', ['puzzle_mystery_hidden_object_search'], { mode: 'solo', st: 'missions', kw: 'hidden object search find' }),
      t('p_anom', 'Spot what is wrong (anomaly spotting)', 'Walk a place, notice what changed, and decide whether to go on or go back (Exit 8 style).', ['puzzle_mystery_hidden_object_search'], { n: 1, mode: 'solo', st: 'missions', pre: ['threat'], kw: 'anomaly exit 8 spot difference changed corridor' }),
      t('p_plat', 'Puzzle platformer', 'Jump and solve puzzles in the same level.', ['puzzle_mystery_puzzle_platformer'], { mode: 'solo', st: 'missions', pre: ['puzzles', 'jumps'], kw: 'puzzle platformer portal' }),
      t('p_code', 'Codes and patterns', 'Crack codes, match patterns or work out a combination.', ['puzzle_mystery_code_pattern_puzzle'], { mode: 'solo', st: 'missions', pre: ['puzzles'], kw: 'code pattern combination cipher' }),
      t('p_deduct', 'Social deduction, find the impostor', 'Some players secretly work against the rest and everyone argues about who.', ['party_minigames_social_deduction'], { g: 'Moved here from Party (also listed there)', mode: 'ffa', st: 'matches', kw: 'social deduction impostor among us werewolf mafia' })
    ],
    build: [
      t('b_tycoon', 'Tycoon', 'Earn, buy things that earn faster, and watch your plot grow.', ['sim_tycoon_tycoon'], { mode: 'solo', st: 'base', pre: ['economy', 'building', 'saving'], visit: '60', kw: 'tycoon plot earn upgrades' }),
      t('b_shop', 'Run a shop or business', 'Serve customers, stock the place and grow the business (pizza shop, cafe, store).', ['sim_tycoon_business_shopkeeper'], { mode: 'solo', st: 'base', pre: ['economy', 'building', 'saving'], visit: '60', kw: 'shop restaurant pizza cafe store customers business' }),
      t('b_click', 'Incremental clicker', 'Click or tap to earn, then buy things that earn for you.', ['sim_tycoon_incremental_clicker'], { mode: 'solo', st: 'base', pre: ['economy', 'saving'], kw: 'clicker incremental cookie' }),
      t('b_idle', 'Idle game', 'It keeps earning while you are away.', ['sim_tycoon_idle_game'], { mode: 'solo', st: 'base', pre: ['economy', 'saving'], kw: 'idle afk offline' }),
      t('b_farm', 'Farming or life sim', 'Plant, tend, harvest and settle into a daily routine.', ['sim_tycoon_farming_life_sim'], { mode: 'solo', st: 'base', pre: ['economy', 'saving', 'collect'], kw: 'farm farming life sim stardew' }),
      t('b_auto', 'Management and automation', 'Set up machines and workers so things run by themselves.', ['sim_tycoon_management_automation'], { mode: 'solo', st: 'base', pre: ['economy', 'building'], kw: 'factory automation workers machines management' }),
      t('b_vehicle', 'Vehicle simulator', 'Drive, fly or sail something and earn from the work.', ['sim_tycoon_vehicle_simulator'], { mode: 'solo', st: 'world', pre: ['vehicles'], kw: 'vehicle simulator truck bus pilot' }),
      t('b_pet', 'Collect pets or creatures', 'Find, raise and trade creatures.', ['sim_tycoon_pet_creature_collector'], { mode: 'solo', st: 'world', pre: ['collect', 'saving'], kw: 'pet creature collector pokemon' }),
      t('b_trade', 'Trading and economy', 'Buy low, sell high, and trade with other players.', ['sim_tycoon_trading_economy_sandbox'], { mode: 'ffa', st: 'world', pre: ['economy'], kw: 'trading economy market buy sell' }),
      t('b_deco', 'Build and decorate sandbox', 'A free place to build and decorate, with no fixed goal.', ['social_roleplay_build_decorate_sandbox'], { g: 'Moved here from Social', mode: 'solo', st: 'base', pre: ['building', 'saving'], kw: 'build decorate sandbox creative' }),
      t('b_physics', 'Physics and destruction sandbox', 'Smash, stack and blow things up in a playground with physics.', ['social_roleplay_build_decorate_sandbox'], { n: 1, g: 'Nearest existing type: Build and decorate sandbox', mode: 'solo', st: 'base', pre: ['building'], kw: 'physics destruction sandbox smash explode' })
    ],
    move: [
      t('m_parkour', 'Parkour course', 'Run and jump through a course, with checkpoints.', ['platforming_parkour'], { g: 'On foot', mode: 'solo', st: 'missions', pre: ['jumps'], kw: 'parkour course obby jump' }),
      t('m_obby', 'Deathrun or obby', 'A course full of traps where falling sends you back.', ['platforming_deathrun_obby'], { g: 'On foot', mode: 'ffa', st: 'matches', pre: ['jumps'], kw: 'deathrun obby traps' }),
      t('m_prec', 'Precision platformer', 'Hard, exact jumps and timing, level after level.', ['platforming_precision_platformer'], { g: 'On foot', mode: 'solo', st: 'missions', pre: ['jumps'], kw: 'precision platformer celeste mario' }),
      t('m_run', 'Endless runner', 'Run forward, dodge and grab things for as long as you last.', ['platforming_runner'], { g: 'On foot', mode: 'solo', st: 'matches', pre: ['jumps'], kw: 'runner endless subway' }),
      t('m_tower', 'Tower climb', 'Climb as high as you can before you fall.', ['platforming_tower_climb'], { g: 'On foot', mode: 'ffa', st: 'matches', pre: ['jumps'], kw: 'tower climb height' }),
      t('m_race', 'Movement race', 'Race to the finish using fast movement.', ['platforming_movement_race'], { g: 'On foot', mode: 'ffa', st: 'matches', kw: 'race movement sprint' }),
      t('m_stunt', 'Stunts and tricks', 'Score points for tricks on a course or in a park.', ['platforming_stunt_trick_course'], { g: 'On foot', mode: 'solo', st: 'missions', pre: ['jumps'], kw: 'stunt tricks skate' }),
      t('m_rag', 'Ragdoll physics course', 'A silly course where the body flops and slides.', ['platforming_physics_ragdoll_course'], { g: 'On foot', mode: 'ffa', st: 'matches', kw: 'ragdoll physics silly' }),
      t('m_circuit', 'Circuit racing', 'Race laps on a track.', ['sports_circuit_racing'], { g: 'Vehicles and sport', mode: 'ffa', st: 'matches', pre: ['vehicles'], kw: 'racing circuit laps cars track' }),
      t('m_trial', 'Time trial', 'Beat the clock, or your own best time.', ['sports_time_trial'], { g: 'Vehicles and sport', mode: 'solo', st: 'missions', kw: 'time trial best time' }),
      t('m_stuntrace', 'Stunt racing', 'Race with jumps, loops and tricks.', ['sports_racing_stunt_racing'], { g: 'Vehicles and sport', mode: 'ffa', st: 'matches', pre: ['vehicles'], kw: 'stunt racing' }),
      t('m_kart', 'Kart or combat racing', 'Race with pickups and weapons.', ['sports_racing_kart_combat_racing'], { g: 'Vehicles and sport', mode: 'ffa', st: 'matches', pre: ['vehicles', 'combat'], kw: 'kart mario kart combat racing' }),
      t('m_team', 'Team sport', 'Two teams, a ball or puck, and goals.', ['sports_racing_team_sports'], { g: 'Vehicles and sport', mode: 'teams', st: 'matches', kw: 'team sport football soccer basketball goal' }),
      t('m_indiv', 'Individual sport', 'Golf, bowling, archery and the like.', ['sports_racing_individual_sports'], { g: 'Vehicles and sport', mode: 'ffa', st: 'matches', kw: 'golf bowling archery individual sport' }),
      t('m_arena', 'Arena or fantasy sport', 'A made-up sport with its own rules.', ['sports_racing_arena_fantasy_sports'], { g: 'Vehicles and sport', mode: 'teams', st: 'matches', kw: 'fantasy sport rocket league arena' }),
      t('m_vtrial', 'Vehicle trials', 'Get a vehicle through hard terrain or obstacles.', ['sports_racing_vehicle_trials'], { g: 'Vehicles and sport', mode: 'solo', st: 'missions', pre: ['vehicles'], kw: 'vehicle trials offroad' }),
      t('m_fly', 'Flight or boat racing', 'Race in the air or on water.', ['sports_racing_flight_boat_racing'], { g: 'Vehicles and sport', mode: 'ffa', st: 'matches', pre: ['vehicles'], kw: 'flight boat plane racing' })
    ],
    social: [
      t('o_hangout', 'A place to hang out', 'A nice place for players to meet, chat and do small things.', ['social_roleplay_social_hangout'], { mode: 'social', st: 'base', kw: 'hangout social chat meet' }),
      t('o_town', 'Life or town roleplay', 'Live in a town: homes, jobs, daily life.', ['social_roleplay_life_town_roleplay'], { mode: 'social', st: 'world', kw: 'town life roleplay city' }),
      t('o_job', 'Job or career roleplay', 'Play doctor, chef, police or another job.', ['social_roleplay_job_career_roleplay'], { mode: 'social', st: 'world', pre: ['economy'], kw: 'job career roleplay police doctor' }),
      t('o_char', 'Character roleplay', 'Play a character in a made-up world and its story.', ['social_roleplay_character_roleplay'], { mode: 'social', st: 'world', pre: ['story'], kw: 'character roleplay story' }),
      t('o_avatar', 'Dress-up and avatars', 'Style a character and show it off. Note: this is an experience, not a game with a goal.', ['social_roleplay_avatar_dressup'], { mode: 'social', st: 'base', pre: ['collect'], kw: 'dress up avatar fashion outfit' }),
      t('o_venue', 'Virtual venue or event', 'A concert, show or meetup in a made-up place. Note: this is an event, not a game.', ['social_roleplay_virtual_venue'], { mode: 'social', st: 'base', kw: 'venue event concert show meetup' }),
      t('o_hub', 'Community hub', 'A central place that links to other islands and activities. Note: this is a hub, not a game.', ['social_roleplay_community_hub'], { mode: 'social', st: 'base', kw: 'community hub lobby portal' }),
      t('o_deco', 'Build and decorate together', 'Players build and decorate a shared place.', ['social_roleplay_build_decorate_sandbox'], { g: 'Also listed under Build', mode: 'social', st: 'base', pre: ['building', 'saving'], kw: 'decorate build together' })
    ],
    party: [
      t('q_mini', 'A playlist of fast minigames', 'Players go through a series of short, different games and score points.', ['party_minigames_minigame_collection'], { mode: 'ffa', st: 'matches', list: 1, kw: 'minigames party fall guys mario party playlist rounds' }),
      t('q_elim', 'Party elimination', 'Silly rounds where players drop out until a winner is left.', ['party_minigames_elimination_party_game'], { mode: 'ffa', st: 'matches', list: 1, kw: 'elimination party fall guys' }),
      t('q_hide', 'Hide and seek or prop hunt', 'Hiders turn into objects; seekers have to find them.', ['party_prop_hunt'], { mode: 'teams', st: 'matches', pre: ['stealth'], kw: 'hide seek prop hunt' }),
      t('q_trivia', 'Trivia or quiz', 'Answer questions faster and better than the others.', ['party_minigames_trivia_quiz'], { mode: 'ffa', st: 'matches', kw: 'trivia quiz questions' }),
      t('q_draw', 'Drawing and guessing', 'One draws, the others guess.', ['party_minigames_drawing_guessing'], { mode: 'ffa', st: 'matches', kw: 'drawing guessing pictionary' }),
      t('q_music', 'Music and rhythm', 'Hit the beat, dance or perform in time.', ['party_minigames_music_rhythm'], { mode: 'ffa', st: 'matches', kw: 'music rhythm dance beat' }),
      t('q_deduct', 'Social deduction', 'Some players secretly work against the rest.', ['party_minigames_social_deduction'], { g: 'Also listed under Solve', mode: 'ffa', st: 'matches', kw: 'social deduction impostor' }),
      t('q_tag', 'Tag or infection', 'Chase games where caught players change sides.', ['party_minigames_tag', 'party_minigames_infection'], { g: 'Also listed under Survive', mode: 'one', st: 'matches', kw: 'tag infection chase' })
    ],
    plan: [
      t('l_td', 'Tower defense', 'Place defenses to stop waves of enemies along a path.', ['strategy_defense_tower_defense'], { mode: 'coop', st: 'missions', pre: ['economy', 'building'], kw: 'tower defense waves path' }),
      t('l_base', 'Base defense', 'Defend your base from attackers, between building phases.', ['strategy_defense_base_defense'], { mode: 'coop', st: 'matches', pre: ['building'], kw: 'base defense attackers' }),
      t('l_rts', 'Real-time strategy', 'Gather resources, build an army and fight, all at once.', ['strategy_defense_real_time_strategy'], { mode: 'teams', st: 'matches', pre: ['economy', 'building', 'combat'], kw: 'rts real time strategy army starcraft' }),
      t('l_tactic', 'Turn-based tactics', 'Take turns moving units on a grid.', ['strategy_defense_tactical_turn_based'], { mode: 'solo', st: 'missions', pre: ['combat'], kw: 'turn based tactics grid xcom' }),
      t('l_terr', 'Territory control', 'Capture and hold areas of the map.', ['strategy_defense_territory_control'], { mode: 'teams', st: 'matches', kw: 'territory control capture areas' }),
      t('l_moba', 'Lane strategy (MOBA)', 'Teams push lanes with minions and heroes.', ['strategy_defense_moba_lane_strategy'], { mode: 'teams', st: 'matches', pre: ['combat'], kw: 'moba lane league dota' }),
      t('l_auto', 'Auto battler', 'Pick and place units, then watch them fight.', ['strategy_defense_auto_battler'], { mode: 'ffa', st: 'matches', pre: ['economy'], kw: 'auto battler chess units' }),
      t('l_card', 'Board or card game', 'A game of cards or board pieces with rules.', ['strategy_defense_board_card_strategy'], { mode: 'ffa', st: 'matches', kw: 'board card game cards deck' }),
      t('l_war', 'Resource war and base building', 'Gather, build and out-grow the other side.', ['strategy_defense_resource_war_base_building'], { mode: 'teams', st: 'matches', pre: ['economy', 'building'], kw: 'resource war base building' })
    ]
  };

  // "Just give me the basics" links per verb: Forge ids (every category has one; Move has two).
  const BASICS = {
    fight: [['Just the basics for a fighting game', 'combat_custom']],
    explore: [['Just the basics for an adventure game', 'adventure_rpg_custom']],
    survive: [['Just the basics for a survival game', 'survival_horror_custom']],
    solve: [['Just the basics for a puzzle game', 'puzzle_mystery_custom']],
    build: [['Just the basics for a building or tycoon game', 'sim_tycoon_custom']],
    move: [['Just the basics for a jumping game', 'platforming_custom'], ['Just the basics for a racing or sports game', 'sports_racing_custom']],
    social: [['Just the basics for a hangout or roleplay game', 'social_roleplay_custom']],
    party: [['Just the basics for a party game', 'party_minigames_custom']],
    plan: [['Just the basics for a strategy game', 'strategy_defense_custom']]
  };
  for (const v of Object.keys(BASICS)) {
    BASICS[v].forEach(([label, id], i) => {
      TYPES[v].push(t('x_' + id, label, 'No special rules: you fill in the details yourself on the next screens.', [id], { basics: 1, mode: VERB_MODES[v][0], st: 'matches', kw: '' }));
    });
  }

  // Player bands. The top band is open-ended ("17 plus"); range [17, 100] is only used internally to size team shapes.
  // 'any' is the internal "no limit" state (used when a creator picks a setup that does not fit their band). It is only offered as a choice when FEATURES.notSure is on.
  const BANDS = [
    { id: 'solo', code: '1', label: 'Just one player', short: 'Solo', sub: 'Single-player: nothing waits on anyone else.', range: [1, 1] },
    { id: 'small', code: '2', label: 'Two to four (a small group)', short: '2 to 4 players', sub: 'Friends in a party or a class group.', text: '2 to 4 players at once', range: [2, 4] },
    { id: 'lobby', code: '3', label: 'Five to sixteen (a lobby)', short: '5 to 16 players', sub: 'Most match, party and team games.', text: '5 to 16 players at once', range: [5, 16] },
    { id: 'big', code: '4', label: '17 plus (a big match)', short: '17 plus players', sub: 'Battle-royale size.', text: '17 plus players at once', range: [17, 100] },
    { id: 'any', code: null, hidden: true, label: 'Any number', short: 'Any number', sub: 'Show me every setup.', range: [1, 100] }
  ];
  const BAND_MODES = { solo: ['solo'], small: ['coop', 'ffa', 'teams', 'one', 'social'], lobby: ['coop', 'ffa', 'teams', 'one', 'social'], big: ['ffa', 'teams', 'coop', 'one', 'social'], any: ['solo', 'coop', 'ffa', 'teams', 'one', 'social'] };
  const BAND_TICK_HIDE = { big: ['puzzles', 'story', 'stealth'] };
  const BAND_STRUCT_HIDE = { big: ['missions', 'base'] };
  const BAND_PROGRESS_HIDE = { big: ['random'] };
  const PHASES = [['zone', 'A zone closes in and pushes players together', 'Match flow: a zone closes in and pushes players together.'], ['phases', 'The match moves through set phases, each with a new objective', 'Match flow: the match moves through set phases, each with a new objective.'], ['events', 'Events at set times, such as drops or boss spawns', 'Match flow: events happen at set times, such as drops or boss spawns.'], ['open', 'An open map with no zone or phases', 'Match flow: an open map with no zone or phases.']];
  // Which bands each Level 2 option works for: 1 solo, 2 small, 3 lobby, 4 big.
  const PB = {
    f_ffa: '234', f_team: '234', f_obj: '34', f_br: '34', f_zw: '34', f_box: '23', f_hero: '34', f_melee: '23', f_pve: '1234', f_coopshoot: '23', f_boss: '123', f_gaunt: '123',
    e_aa: '12', e_dungeon_adv: '12', e_story: '12', e_quest: '1234', e_rpg: '123', e_crawl: '123', e_rogue: '12', e_campaign: '23', e_scav: '1234',
    s_horror: '123', s_stealth: '12', s_wave: '234', s_open: '1234', s_craft: '1234', s_extract: '34', s_zombie: '34', s_hunter: '34', s_disaster: '34', s_tag: '34', s_infect: '34',
    p_escape: '123', p_logic: '12', p_coop: '23', p_phys: '12', p_detect: '123', p_hidden: '123', p_anom: '12', p_plat: '12', p_code: '123', p_deduct: '34',
    b_tycoon: '1234', b_shop: '123', b_click: '1234', b_idle: '1234', b_farm: '123', b_auto: '123', b_vehicle: '1234', b_pet: '1234', b_trade: '34', b_deco: '1234', b_physics: '123',
    m_parkour: '1234', m_obby: '34', m_prec: '12', m_run: '123', m_tower: '1234', m_race: '234', m_stunt: '12', m_rag: '34', m_circuit: '1234', m_trial: '12', m_stuntrace: '23', m_kart: '234', m_team: '23', m_indiv: '123', m_arena: '23', m_vtrial: '12', m_fly: '234',
    o_hangout: '234', o_town: '234', o_job: '234', o_char: '234', o_avatar: '1234', o_venue: '34', o_hub: '34', o_deco: '1234',
    q_mini: '234', q_elim: '34', q_hide: '34', q_trivia: '234', q_draw: '23', q_music: '234', q_deduct: '34', q_tag: '34',
    l_td: '123', l_base: '123', l_rts: '234', l_tactic: '12', l_terr: '34', l_moba: '3', l_auto: '34', l_card: '23', l_war: '234'
  };
  for (const v of Object.keys(TYPES)) for (const t of TYPES[v]) t.bands = t.basics ? '1234' : (PB[t.id] || 'MISSING');

  // Scariness scale (1 gentle to 5 extreme), violence scale, and what each age may be offered.
  const SCARE = [
    { id: 'cosy', lvl: 1, label: 'Cosy-spooky: mystery and odd noises, nothing frightening', line: 'Scare level: cosy-spooky, with mystery and odd noises and nothing frightening.' },
    { id: 'spooky', lvl: 2, label: 'Spooky: shadows, sounds and tension, nothing violent', line: 'Scare level: spooky but not gory, with shadows, sounds and tension and nothing violent.' },
    { id: 'tense', lvl: 3, label: 'Tense chases, no gore', line: 'Scare level: tense chases and close calls, with no gore.' },
    { id: 'scary', lvl: 4, label: 'Scary: jump scares and dread, little blood', line: 'Scare level: scary, with jump scares and dread and little blood.' },
    { id: 'intense', lvl: 5, label: 'Intense horror: gore and dread allowed', line: 'Scare level: intense horror, with gore and dread allowed.' }
  ];
  const VIOLENCE = [
    { id: 'cartoon', lvl: 1, label: 'Cartoon: silly hits and zaps, nobody gets hurt', line: 'Violence: cartoon style, silly hits and zaps where nobody gets hurt.' },
    { id: 'action', lvl: 2, label: 'Action: weapons and eliminations, no blood', line: 'Violence: action style, with weapons and eliminations and no blood.' },
    { id: 'realistic', lvl: 3, label: 'Serious: realistic weapons and some blood', line: 'Violence: serious, with realistic weapons and some blood.' },
    { id: 'graphic', lvl: 4, label: 'Graphic: blood and gore', line: 'Violence: graphic, with blood and gore.' }
  ];
  /* What each rating may be offered; an old age group (a saved game from before the ratings) reads as its nearest rating. */
  const AGE_CAP = Object.fromEntries(RATINGS.map((r) => [r.id, r.caps]));
  for (const [old, id] of Object.entries(AGE_ALIAS)) AGE_CAP[old] = AGE_CAP[id];


  // ---- Feature switches. Flip to true to put a feature back. ----
  const FEATURES = {
    basics: false,   // the "Just the basics for ..." card on every Level 2 screen (the 10 *_custom types)
    describe: false, // the "Not sure: describe it" route
    pitch: false,    // the one-sentence "what is your game" box
    notSure: false   // a "Not sure yet / any number" choice on the player-count screen
  };

  // ---- Folds: cards that are the same activity arranged differently become ONE card plus a follow-up question. ----
  // card id = first member id. ask = the follow-up question. variants keep the ForgeMVP type each answer maps to.
  const FOLDS = {
    fight: [
      { members: ['f_pve', 'f_gaunt', 'f_boss', 'f_coopshoot'], label: 'Fight computer-controlled enemies', setup: 'Players take on enemies controlled by the game, alone or together.', ask: 'How are the fights arranged?',
        v: { f_pve: 'Free roaming: enemies are spread around the world', f_gaunt: 'Wave after wave, with no breaks', f_boss: 'A string of boss fights, one after another', f_coopshoot: 'A mix of waves and boss fights' }, mix: 'f_coopshoot', mixMaps: ['combat_pve_combat', 'adventure_rpg_boss_rush', 'adventure_rpg_combat_gauntlet'] }
    ],
    explore: [
      { members: ['e_dungeon_adv', 'e_crawl', 'e_rogue'], label: 'Dungeon adventure', setup: 'Fight and explore through dungeon rooms.', ask: 'What kind of dungeon?',
        v: { e_dungeon_adv: 'Puzzle rooms and a boss at the end, with a key item in each (NEW)', e_crawl: 'Fight through rooms and collect loot', e_rogue: 'A new layout every run: you get stronger until you fail' } },
      { members: ['e_quest', 'e_scav'], label: 'Open world to roam', setup: 'A large world to travel through at your own pace.', ask: 'What drives the exploring?',
        v: { e_quest: 'Quests and side quests from people you meet', e_scav: 'Hunting for hidden items, places or clues' } }
    ],
    survive: [
      { members: ['s_open', 's_craft'], label: 'Stay alive in an open world', setup: 'Find what you need, avoid dangers and last as long as you can.', ask: 'How do players get by?',
        v: { s_open: 'Scavenge what they find and avoid dangers', s_craft: 'Gather materials and craft tools and shelter' } },
      { members: ['s_tag', 's_infect'], label: 'Tag: one chaser and everyone runs', setup: 'One player chases; everyone else runs and tries not to be caught.', ask: 'What happens to caught players?', g: 'Moved here from Party',
        v: { s_tag: 'They swap with the chaser or sit out the round', s_infect: 'They join the chasers until nobody is left' } }
    ],
    solve: [
      { members: ['p_logic', 'p_code', 'p_phys'], label: 'Puzzles to work out', setup: 'Work out the puzzle to open the next step.', ask: 'What kind of puzzles?',
        v: { p_logic: 'Logic: work out rules and patterns', p_code: 'Codes: crack a code or a combination', p_phys: 'Physics: move, push and stack things' } },
      { members: ['p_hidden', 'p_anom'], label: 'Spot things', setup: 'Look carefully and notice what others would miss.', ask: 'What are players looking for?',
        v: { p_hidden: 'Hidden objects in a scene', p_anom: 'What has changed in a place, and whether to go on or turn back (anomaly spotting, NEW)' } }
    ],
    build: [
      { members: ['b_click', 'b_idle'], label: 'Clicker', setup: 'Earn by clicking, then buy things that earn more.', ask: 'Does it earn while players are away?',
        v: { b_click: 'No, players click to earn', b_idle: 'Yes, it keeps earning while they are away (idle)' } },
      { members: ['b_deco', 'b_physics'], label: 'Sandbox with no fixed goal', setup: 'A free place to play in.', ask: 'What do players do in it?', g: 'Moved here from Social',
        v: { b_deco: 'Build and decorate', b_physics: 'Smash, stack and blow things up with physics (NEW)' } }
    ],
    move: [
      { members: ['m_parkour', 'm_prec', 'm_obby', 'm_tower'], label: 'Jumping course', setup: 'Run and jump through a course.', ask: 'What kind of jumping course?', g: 'On foot',
        v: { m_parkour: 'Parkour: run and jump with checkpoints', m_prec: 'Precision platformer: hard, exact jumps', m_obby: 'Deathrun or obby: traps where falling sends you back', m_tower: 'Tower climb: climb as high as you can' } },
      { members: ['m_stunt', 'm_rag'], label: 'Trick or silly course', setup: 'A course built for fun rather than speed.', ask: 'What is the fun?', g: 'On foot',
        v: { m_stunt: 'Stunts and tricks that score points', m_rag: 'Ragdoll physics: floppy and silly' } },
      { members: ['m_circuit', 'm_stuntrace', 'm_kart', 'm_fly'], label: 'Racing', setup: 'Race against others.', ask: 'What kind of race?', g: 'Vehicles and sport',
        v: { m_circuit: 'Laps on a circuit', m_stuntrace: 'Stunts, jumps and loops', m_kart: 'Kart racing with pickups and weapons', m_fly: 'Flight or boat racing' } },
      { members: ['m_trial', 'm_vtrial'], label: 'Beat the clock or the terrain', setup: 'A solo challenge against time or hard ground.', ask: 'Against what?', g: 'Vehicles and sport',
        v: { m_trial: 'Time trial: beat the clock or your best time', m_vtrial: 'Vehicle trials: get a vehicle through hard terrain' } },
      { members: ['m_team', 'm_indiv', 'm_arena'], label: 'Sport', setup: 'Play a sport.', ask: 'What kind of sport?', g: 'Vehicles and sport',
        v: { m_team: 'Team sport: a ball or puck and goals', m_indiv: 'Individual sport: golf, bowling, archery', m_arena: 'Arena or fantasy sport with its own rules' } }
    ],
    social: [
      { members: ['o_town', 'o_job', 'o_char'], label: 'Roleplay', setup: 'Players take on roles in a made-up place.', ask: 'What kind of roleplay?',
        v: { o_town: 'Life in a town: homes and daily life', o_job: 'A job or career: doctor, chef, police', o_char: 'A character in a made-up story world' } }
    ],
    party: [
      { members: ['q_mini', 'q_elim'], label: 'A playlist of fast minigames', setup: 'Short, different games in a row.', ask: 'How do the rounds end?',
        v: { q_mini: 'Everyone plays every minigame and the points add up', q_elim: 'Silly rounds where players drop out until one is left' } },
      { members: ['q_trivia', 'q_draw'], label: 'Question and guess games', setup: 'Players answer or guess faster than the others.', ask: 'What kind?',
        v: { q_trivia: 'Trivia or quiz questions', q_draw: 'Drawing and guessing' } },
      { members: ['q_tag'], label: 'Tag or infection', setup: 'Chase games where caught players change sides.', ask: 'What happens to caught players?', g: 'Also listed under Survive',
        v: { q_tag: 'They swap with the chaser or sit out the round' }, extra: { q_infect: ['They join the chasers until nobody is left', ['party_minigames_infection']] }, tagMaps: ['party_minigames_tag'] }
    ],
    plan: [
      { members: ['l_td', 'l_base'], label: 'Defend against attackers', setup: 'Hold off waves of enemies.', ask: 'What are you defending?',
        v: { l_td: 'A path: place towers along it (tower defense)', l_base: 'A base: hold out between building phases' } },
      { members: ['l_rts', 'l_war'], label: 'Gather, build and fight', setup: 'Gather resources, build up and out-grow the other side.', ask: 'How much of it is fighting?',
        v: { l_rts: 'Real-time strategy: build an army and fight, all at once', l_war: 'Resource war: out-grow the other side' } }
    ]
  };
  const BASICS_HIDDEN = [];
  for (const verb of Object.keys(FOLDS)) for (const fd of FOLDS[verb]) {
    const list = TYPES[verb];
    const mem = fd.members.map(id => list.find(x => x.id === id));
    const first = mem[0];
    const variants = mem.map(m => ({ id: m.id, label: fd.v[m.id], maps: m.maps.slice(), n: !!m.n }));
    if (fd.mix) { const x = variants.find(vv => vv.id === fd.mix); x.maps = fd.mixMaps; }
    if (fd.extra) for (const k of Object.keys(fd.extra)) variants.push({ id: k, label: fd.extra[k][0], maps: fd.extra[k][1], n: false });
    if (fd.tagMaps) variants[0].maps = fd.tagMaps;
    const union = new Set(); mem.forEach(m => m.bands.split('').forEach(c => union.add(c)));
    const card = Object.assign({}, first, { label: fd.label, setup: fd.setup, ask: fd.ask, variants, bands: [...union].sort().join(''), kw: mem.map(m => m.kw).join(' '), maps: variants[0].maps, n: false });
    if (fd.g) card.g = fd.g; else delete card.g;
    card.allMaps = [...new Set([].concat(...variants.map(vv => vv.maps)))];
    const idx = list.indexOf(first);
    const rest = new Set(mem.slice(1));
    TYPES[verb] = list.filter(x => !rest.has(x)).map(x => (x === first ? card : x));
  }
  for (const v of Object.keys(TYPES)) for (const t of TYPES[v]) if (!t.allMaps) t.allMaps = t.maps.slice();
  // "Like: ..." examples, one field per option (data lives in route-examples.js)
  const EXA = RouteExamples;
  for (const v of VERBS) v.like = EXA.LIKE['verb.' + v.id] || null;
  for (const v of Object.keys(TYPES)) for (const t of TYPES[v]) {
    t.like = EXA.LIKE['type.' + t.id] || null;
    if (t.variants) for (const x of t.variants) x.like = EXA.LIKE['var.' + x.id] || null;
  }
  if (!FEATURES.basics) for (const v of Object.keys(TYPES)) { TYPES[v].filter(t => t.basics).forEach(t => BASICS_HIDDEN.push(...t.maps)); TYPES[v] = TYPES[v].filter(t => !t.basics); }

  return { EXAMPLES: EXA, FEATURES, BASICS_HIDDEN, BANDS, BAND_MODES, BAND_TICK_HIDE, BAND_STRUCT_HIDE, BAND_PROGRESS_HIDE, PHASES, PB, SCARE, VIOLENCE, AGE_CAP, VERBS, TICKS, TICKS_BY_VERB, STRUCTURES, STRUCT_LINE, PROGRESS, MODES, SIZES, AGES, VISITS, ROUNDLENS, VERB_MODES, TYPES };
})();
export default RouteData;
