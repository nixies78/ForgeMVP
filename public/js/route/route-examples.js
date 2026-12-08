// Ported from ForgeRouteLab (2026-12-07). "Like: ..." examples under each choice: ONE place to edit them.
const RouteExamples = (function () {
// "Like: ..." examples shown under each choice. ONE place to edit them.
// Keys: verb.<id> = the nine activity tiles; type.<id> = a Level 2 card (folded cards use their first member's id);
//       var.<id> = one answer of a follow-up question (for example how the fights are arranged).
// Anything without a line here must be listed in MISSING (a test enforces it). Plain text, two or three well-known games.
  const LIKE = {
    // ----- the nine activities -----
    'verb.fight': 'Fortnite, Call of Duty, Doom',
    'verb.explore': 'The Legend of Zelda, Skyrim, Elden Ring',
    'verb.survive': 'Resident Evil, Dead by Daylight, Don\'t Starve',
    'verb.solve': 'Portal, The Witness, Escape Simulator',
    'verb.build': 'Stardew Valley, RollerCoaster Tycoon, Cookie Clicker',
    'verb.move': 'Mario Kart, Rocket League, Celeste',
    'verb.social': 'Animal Crossing, VRChat, Brookhaven (Roblox)',
    'verb.party': 'Fall Guys, Mario Party, Jackbox Party Pack',
    'verb.plan': 'StarCraft II, Plants vs. Zombies, XCOM',

    // ----- Fight -----
    'type.f_ffa': 'Quake III Arena, Call of Duty Free-for-All',
    'type.f_team': 'Counter-Strike, Valorant, Rainbow Six Siege',
    'type.f_obj': 'Team Fortress 2, Overwatch, Battlefield Conquest',
    'type.f_br': 'Fortnite, PUBG, Apex Legends',
    'type.f_zw': 'Fortnite Zone Wars islands',
    'type.f_box': 'Fortnite Box Fights, Fortnite 1v1 Build Fights',
    'type.f_hero': 'Overwatch, Team Fortress 2, Paladins',
    'type.f_melee': 'Mortal Kombat, Super Smash Bros., For Honor',
    'type.f_pve': 'Left 4 Dead, Helldivers 2, Fortnite Save the World',
    'var.f_pve': 'Destiny 2, Borderlands',
    'var.f_gaunt': 'Call of Duty Zombies, Gears of War Horde',
    'var.f_boss': 'Cuphead, Shadow of the Colossus',
    'var.f_coopshoot': 'Helldivers 2, Warframe',

    // ----- Explore and adventure -----
    'type.e_aa': 'The Legend of Zelda: Ocarina of Time, Hollow Knight',
    'type.e_dungeon_adv': 'Zelda dungeons, Diablo, Hades',
    'var.e_dungeon_adv': 'The Legend of Zelda: Link\'s Awakening, Ocarina of Time',
    'var.e_crawl': 'Diablo, Torchlight',
    'var.e_rogue': 'Hades, The Binding of Isaac, Dead Cells',
    'type.e_story': 'The Last of Us, God of War',
    'type.e_quest': 'Skyrim, The Witcher 3, Breath of the Wild',
    'var.e_quest': 'The Witcher 3, Skyrim',
    'var.e_scav': 'Outer Wilds, Breath of the Wild',
    'type.e_rpg': 'Diablo, Elden Ring, Path of Exile',
    'type.e_campaign': 'It Takes Two, Halo co-op campaign',

    // ----- Survive and escape -----
    'type.s_horror': 'Outlast, Alien: Isolation',
    'type.s_stealth': 'Metal Gear Solid, Hitman',
    'type.s_wave': 'Call of Duty Zombies, Killing Floor',
    'type.s_open': 'Don\'t Starve, Rust, The Forest',
    'var.s_open': 'DayZ, The Long Dark',
    'var.s_craft': 'Minecraft survival, Valheim, Raft',
    'type.s_extract': 'Escape from Tarkov, Hunt: Showdown, Dark and Darker',
    'type.s_zombie': 'Halo Infection, Call of Duty Infected',
    'type.s_hunter': 'Dead by Daylight, Friday the 13th: The Game',
    'type.s_disaster': 'Natural Disaster Survival (Roblox)',
    'type.s_tag': 'Fall Guys Tail Tag, Halo Infection',
    'var.s_tag': 'Fall Guys Tail Tag',
    'var.s_infect': 'Halo Infection, Call of Duty Infected',

    // ----- Solve and uncover -----
    'type.p_escape': 'Escape Simulator, Escape Academy',
    'type.p_logic': 'Portal, The Witness, The Talos Principle',
    'var.p_logic': 'The Witness, The Talos Principle',
    'var.p_code': 'Keep Talking and Nobody Explodes, The Room',
    'var.p_phys': 'Portal, World of Goo, Human Fall Flat',
    'type.p_coop': 'It Takes Two, Keep Talking and Nobody Explodes, Portal 2 co-op',
    'type.p_detect': 'Return of the Obra Dinn, L.A. Noire, Disco Elysium',
    'type.p_hidden': 'Hidden Folks, The Exit 8',
    'var.p_hidden': 'Hidden Folks',
    'var.p_anom': 'The Exit 8',
    'type.p_plat': 'Limbo, Inside, Fez',
    'type.p_deduct': 'Among Us, Goose Goose Duck',

    // ----- Build and manage -----
    'type.b_tycoon': 'RollerCoaster Tycoon, Two Point Hospital',
    'type.b_shop': 'Papa\'s Pizzeria, Supermarket Simulator',
    'type.b_click': 'Cookie Clicker, Adventure Capitalist',
    'var.b_click': 'Cookie Clicker, Clicker Heroes',
    'var.b_idle': 'Adventure Capitalist, Egg, Inc.',
    'type.b_farm': 'Stardew Valley, Harvest Moon, Animal Crossing',
    'type.b_auto': 'Factorio, Satisfactory',
    'type.b_vehicle': 'Euro Truck Simulator 2, Microsoft Flight Simulator',
    'type.b_pet': 'Pokemon, Adopt Me! (Roblox)',
    'type.b_trade': 'EVE Online, Old School RuneScape Grand Exchange',
    'type.b_deco': 'Minecraft Creative, Garry\'s Mod, Teardown',
    'var.b_deco': 'Minecraft Creative, The Sims build mode',
    'var.b_physics': 'Garry\'s Mod, Teardown, Besiege',

    // ----- Race, jump and play sport -----
    'type.m_parkour': 'Celeste, Super Meat Boy, Mirror\'s Edge',
    'var.m_parkour': 'Mirror\'s Edge, Dying Light',
    'var.m_prec': 'Celeste, Super Meat Boy',
    'var.m_obby': 'Roblox Obbies, Fortnite Deathrun islands',
    'var.m_tower': 'Tower of Hell (Roblox), Jump King',
    'type.m_run': 'Subway Surfers, Temple Run',
    'type.m_stunt': 'Tony Hawk\'s Pro Skater, Human Fall Flat',
    'var.m_stunt': 'Tony Hawk\'s Pro Skater, SSX',
    'var.m_rag': 'Gang Beasts, Human Fall Flat',
    'type.m_race': 'SpeedRunners',
    'type.m_circuit': 'Mario Kart, Forza Horizon, Trackmania',
    'var.m_circuit': 'Gran Turismo, Forza Motorsport',
    'var.m_stuntrace': 'Trackmania, Hot Wheels Unleashed',
    'var.m_kart': 'Mario Kart 8, Crash Team Racing',
    'var.m_fly': 'Wave Race 64, Pilotwings 64',
    'type.m_trial': 'Trials Rising, Trackmania',
    'var.m_trial': 'Trackmania, Mario Kart Time Trials',
    'var.m_vtrial': 'Trials Rising, Hill Climb Racing',
    'type.m_team': 'FIFA, Rocket League, Wii Sports',
    'var.m_team': 'FIFA, NBA 2K',
    'var.m_indiv': 'Golf With Your Friends, Wii Sports',
    'var.m_arena': 'Rocket League, Knockout City',

    // ----- Hang out and roleplay -----
    'type.o_hangout': 'VRChat, Rec Room',
    'type.o_town': 'Welcome to Bloxburg, Brookhaven (Roblox)',
    'var.o_town': 'Welcome to Bloxburg, Brookhaven (Roblox)',
    'var.o_job': 'Work at a Pizza Place (Roblox), Job Simulator',
    'type.o_avatar': 'Dress to Impress, Royale High',
    'type.o_venue': 'Fortnite Astronomical concert, Roblox Lil Nas X concert',
    'type.o_deco': 'Animal Crossing, The Sims 4 build mode',

    // ----- Play quick party rounds -----
    'type.q_mini': 'Mario Party, Fall Guys, WarioWare',
    'var.q_mini': 'Mario Party, WarioWare',
    'var.q_elim': 'Fall Guys, Stumble Guys',
    'type.q_hide': 'Garry\'s Mod Prop Hunt, Fortnite Prop Hunt islands',
    'type.q_trivia': 'Jackbox Party Pack, Kahoot!',
    'var.q_trivia': 'You Don\'t Know Jack, Kahoot!',
    'var.q_draw': 'Gartic Phone, Skribbl.io, Drawful',
    'type.q_music': 'Beat Saber, Just Dance, Guitar Hero',
    'type.q_deduct': 'Among Us, Goose Goose Duck',
    'type.q_tag': 'Fall Guys Tail Tag, Halo Infection',
    'var.q_tag': 'Fall Guys Tail Tag',
    'var.q_infect': 'Halo Infection, Call of Duty Infected',

    // ----- Plan and command -----
    'type.l_td': 'Bloons TD 6, Plants vs. Zombies, Orcs Must Die!',
    'var.l_td': 'Bloons TD 6, Plants vs. Zombies',
    'var.l_base': 'Orcs Must Die!, They Are Billions',
    'type.l_rts': 'StarCraft II, Age of Empires II',
    'var.l_rts': 'StarCraft II, Command & Conquer',
    'var.l_war': 'Age of Empires II, Rise of Nations',
    'type.l_tactic': 'XCOM, Advance Wars, Into the Breach',
    'type.l_terr': 'Splatoon Turf War, PlanetSide 2',
    'type.l_moba': 'League of Legends, Dota 2, Smite',
    'type.l_auto': 'Teamfight Tactics, Dota Underlords',
    'type.l_card': 'Hearthstone, Monopoly'
  };

  // Choices I could not find a safe example for. Edward can fill these in (add a line above and remove it here).
  const MISSING = ['type.o_hub', 'var.o_char'];

  const api = { LIKE, MISSING };
  return api;
})();
export const LIKE = RouteExamples.LIKE;
export const MISSING = RouteExamples.MISSING;
export default RouteExamples;
