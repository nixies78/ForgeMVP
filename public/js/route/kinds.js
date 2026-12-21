/**
 * kinds.js - the kinds of game a creator can pick (2026-12-21, Edward: "add them to the system, create icons for each of them, and
 * have the ability to select between them"). 110 kinds in 15 families, from the game-kinds plan (Hub share Forge_GameKinds.html)
 * and its 629-game benchmark (tests/bench/kinds-benchmark.json).
 *
 * A kind is what the creator sees and picks. Each sits on one of the genre packs in data/architecture/questions.json (its
 * `pack`), which brings the systems, the pack's own questions and the closest Fortnite setups; the Fortnite side is untouched
 * for now. A kind brings its own name, line, examples, icon (choice-icons/route/q-<id>.webp), the words that point at it, and
 * an answer sheet of the answers most games of the kind give (route/suggest.js reads both).
 *
 *   words:   [pattern, weight] tested against the creator's words (lower case; the kind with the highest total wins, a tie goes
 *            to the kind listed first, and under 2 is no kind). Game names weigh 6, the genre's own name 4 or 5, hints 1 or 2.
 *   sheet:   question=answer+answer; ... (the ids in questions.json).
 *   why:     the reason shown for an answer, by question.
 *   signals: answers that tell this kind apart from the others on the same pack when only the answers are known.
 *   games:   the games laid out by hand (question-answers.json) that are this kind.
 *
 * No DOM and no network: runs in the browser, the server and the tests.
 */

export const FAMILIES = [
  { id: "shooters", name: "Shooters", kinds: ["solo-shooter", "coop-shooter", "team-shooter", "hero-shooter", "arena-ffa", "war-shooter", "battle-royale", "extraction-shooter", "looter-shooter", "vehicle-combat", "arcade-shooter", "heist"] },
  { id: "fighting-action", name: "Fighting and action", kinds: ["action-adventure", "open-world-action", "soulslike", "character-action", "monster-hunting", "action-roguelike", "survivors-like", "beat-em-up", "stealth", "fighting", "platform-fighter"] },
  { id: "adventure-rpg", name: "Adventure and RPG", kinds: ["open-world-rpg", "zelda-like", "party-crpg", "jrpg", "monster-collector", "tactics-rpg", "arpg-loot", "mmorpg", "hero-collector", "dungeon-crawler", "classic-roguelike"] },
  { id: "jump-run-obby", name: "Jump, run and obby", kinds: ["platformer", "platformer-3d", "metroidvania", "obby", "endless-runner", "puzzle-platformer"] },
  { id: "puzzles", name: "Puzzles", kinds: ["match3", "falling-block", "logic-puzzle", "word-game", "physics-puzzle", "puzzle-adventure", "puzzle-room"] },
  { id: "stories-mysteries", name: "Stories and mysteries", kinds: ["story-adventure", "story-rpg", "visual-novel", "detective"] },
  { id: "scary-games", name: "Scary games", kinds: ["horror-stealth", "coop-horror", "asym-horror", "horror-escape"] },
  { id: "survive-craft", name: "Survive and craft", kinds: ["survival-craft", "build-sandbox", "physics-sandbox", "automation"] },
  { id: "life-simulators", name: "Life and simulators", kinds: ["life-sim", "household-sim", "job-sim", "vehicle-sim", "space-sim", "pet-sim", "raising-sim", "cozy-decorate", "fishing"] },
  { id: "build-manage", name: "Build and manage", kinds: ["management", "ugc-tycoon", "grind-simulator", "city-builder", "colony-sim", "cooking-rush", "idle-clicker", "sports-manager"] },
  { id: "strategy-tactics", name: "Strategy and tactics", kinds: ["rts", "moba", "four-x", "grand-strategy", "tower-defence", "auto-battler", "mobile-4x"] },
  { id: "cards-board-games", name: "Cards and board games", kinds: ["card-game", "deckbuilder", "board-games", "casino"] },
  { id: "sports-racing", name: "Sports and racing", kinds: ["sports", "arcade-sports", "target-sports", "skate-extreme", "racing", "open-world-racing", "kart-racing"] },
  { id: "party-social", name: "Party and social", kinds: ["party", "elimination-show", "social-deduction", "party-trivia", "coop-chaos", "prop-hunt", "physics-party", "shared-world", "roleplay-town", "rhythm"] },
  { id: "quick-casual", name: "Quick and casual", kinds: ["hyper-casual", "io-arena", "merge", "location-ar", "maze-arcade", "paddle-pinball"] }
];

export const KINDS = [
  /* Shooters */
  {
    id: "solo-shooter", name: "Single-player shooter", family: "shooters", pack: "solo-shooter",
    line: "A campaign of levels against computer enemies: guns, pickups, keys, secrets",
    examples: ["Doom", "Wolfenstein", "Half-Life 2", "Halo campaign", "BioShock", "Ultrakill"],
    words: [[/\bdoom\b|wolfenstein|half-?life|bioshock|ultrakill|serious sam|duke nukem|dusk\b|prodeus|mullet madjack|superhot|f\.?e\.?a\.?r\.?\b|metro (2033|exodus|last light)|\bcrysis\b/, 6], [/halo campaign|call of duty campaign|\bhalo\b/, 6], [/boomer shooter|retro (fps|shooter)|single[- ]?player (fps|shooter)|story (fps|shooter)|campaign shooter/, 5], [/single[- ]?player|\bsolo\b|\bcampaign\b|\bstory\b/, 2], [/\bdemons?\b|\bsecrets?\b|\bkeycards?\b|\bshotguns?\b|\bguns?\b/, 1], [/\bshooter\b|\bfps\b/, 1], [/\b(solo|single[- ]?player)\b.*\b(fps|shooter)\b|\b(fps|shooter)\b.*\b(campaign|single[- ]?player|solo)\b/, 3]],
    sheet: "players=solo; sides=coop; view=first-person; camera=follow; session=run; win=finish; failure=checkpoint; save=checkpoint; world=save; saveRule=free; carry=nothing; difficulty=chosen; business=premium; time=realtime; timeControl=pause; worldShape=levels; worldMaking=handmade; activity=shoot+explore; control=one; movement=character; enemies=chase+paths; arrivals=placed+encounters+bosses; health=health; growMax=no; powers=no; hits=hitscan; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=pickups+slots; money=none; making=none; growth=gear; cards=no; characters=none; tasks=no; scoring=none; records=yes; rewards=none; vehicles=no; days=none; crowd=dozens; enemyRespawn=never; scaling=none; vision=all",
    why: {"players":"one player against the computer","win":"reach the end of the last level","worldShape":"a series of hand-built levels","failure":"you restart at the last checkpoint","items":"weapons, ammo and health lying around to pick up","things":"keys, doors and switches","arrivals":"enemies placed in each level, lock-in fights and bosses","growth":"new guns found along the way"},
    signals: [{ q: "players", a: "solo", w: 3 }, { q: "arrivals", a: "waves", w: -1 }, { q: "view", a: "fixed-screen", w: -2 }],
    games: ["doom-eternal"]
  },
  {
    id: "coop-shooter", name: "Co-op horde shooter", family: "shooters", pack: "solo-shooter",
    line: "A squad against waves or missions of computer enemies",
    examples: ["Left 4 Dead 2", "Helldivers 2", "Deep Rock Galactic", "Warframe", "World War Z"],
    words: [[/left 4 dead|\bl4d2?\b|helldivers|deep rock galactic|warframe|world war z|killing floor|back 4 blood|vermintide|darktide|space marine 2|arcadegeddon|save the world|gtfo\b|zombie army/, 6], [/co-?op (shooter|fps)|horde (shooter|mode)|zombie (shooter|fps)|(shooter|fps) with (friends|my friends)|squad (shooter|of four|of 4)/, 5], [/\bhordes?\b|waves? of (enemies|zombies|aliens|bugs|monsters)|\bswarms? of\b/, 3], [/\bco-?op\b|cooperative|\bsquad\b|\bmissions?\b|\bzombies?\b|\baliens?\b|\bbugs\b|\bfriends\b/, 1]],
    sheet: "players=online-small; sides=coop; view=first-person; camera=follow; session=match; win=objectives+waves; failure=knocked; save=server; world=match; carry=levels+unlocks; difficulty=chosen; business=premium; time=realtime; timeControl=none; worldShape=levels; worldMaking=shuffled; activity=shoot+survive+defend; control=one; movement=character; enemies=chase+director; arrivals=waves+encounters+bosses; health=health; growMax=no; powers=yes; hits=hitscan; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=fixed; items=pickups+slots; money=none; making=none; growth=levels+gear; characters=none; tasks=no; scoring=kills; records=yes; rewards=formula; matchStructure=single; competitive=casual; groupShape=drop-in; private=yes; talking=pings+chat; vision=all; vehicles=no; days=none; crowd=hundreds; enemyRespawn=timed; scaling=enemies",
    why: {"sides":"a squad together against the computer","failure":"you go down and a friend can pick you up","arrivals":"waves of enemies and big special ones","enemies":"a director that sends more when things are quiet","win":"finish the mission or hold out through the waves","scaling":"more players means more enemies","groupShape":"friends drop in and out","carry":"levels and new gear between missions"},
    signals: [{ q: "arrivals", a: "waves", w: 3 }, { q: "failure", a: "knocked", w: 2 }, { q: "players", a: "online-small", w: 1 }, { q: "activity", a: "sneak", w: -2 }],
    games: []
  },
  {
    id: "team-shooter", name: "Round-based team shooter", family: "shooters", pack: "team-shooter",
    line: "Two teams, one life a round, buy or plan between rounds",
    examples: ["Counter-Strike 2", "Valorant", "Rainbow Six Siege", "Ready or Not"],
    words: [[/counter-?strike|\bcs ?go\b|\bcs ?2\b|valorant|rainbow six|\br6\b|ready or not|fortnite ballistic|critical ops|standoff 2/, 6], [/tactical shooter|round-?based|one life (a|per) round|plant the bomb|defuse|search and destroy|bomb (site|defusal)|buy (phase|menu|guns)/, 5], [/\bshooter\b|\bfps\b/, 4], [/\b5 ?v ?5\b|\bpvp\b|\bcompetitive\b|\branked\b|\btactical\b|\brounds?\b/, 2], [/\bteams?\b|\bguns?\b|\brifles?\b/, 1]],
    sheet: "players=online-small; sides=teams; view=first-person; camera=follow; session=match; win=target+objectives; failure=out; save=server; world=match; carry=unlocks; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=arena; worldMaking=handmade; activity=shoot; control=one; movement=character; enemies=none; health=health; growMax=no; powers=yes; hits=hitscan; damageTypes=no; hazards=no; areas=yes; things=yes; spawn=fixed; items=slots+pickups; money=round-buy; making=none; growth=gear; characters=none; tasks=no; scoring=kills; records=yes; rewards=formula; matchStructure=rounds; tieBreak=extra-round; competitive=both; groupShape=parties; talking=pings+chat; voting=no; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"failure":"one life a round, you watch until the next","money":"money earned each round buys guns for the next","matchStructure":"first team to win enough rounds","win":"win rounds by wiping the team or doing the objective","areas":"bomb sites and buy zones","hits":"shots land instantly where you aim","competitive":"ranked and casual play","tieBreak":"extra rounds on a tie"},
    signals: [{ q: "failure", a: "out", w: 3 }, { q: "money", a: "round-buy", w: 3 }, { q: "matchStructure", a: "rounds", w: 2 }],
    games: ["counter-strike-2"]
  },
  {
    id: "hero-shooter", name: "Respawning team shooter", family: "shooters", pack: "team-shooter",
    line: "Teams respawn and fight over modes; characters may have powers",
    examples: ["Overwatch", "Call of Duty multiplayer", "Team Fortress 2", "Marvel Rivals", "Halo multiplayer"],
    words: [[/overwatch|team fortress|\btf2\b|marvel rivals|paladins|splatoon|call of duty|\bcod\b|black ops|modern warfare|brawl stars|deadlock|concord\b|xdefiant|the finals\b/, 6], [/halo multiplayer|halo infinite|call of duty multiplayer|\bcod multiplayer/, 6], [/hero shooter|class-based shooter|team deathmatch|capture the flag|king of the hill|\bpayload\b|\bdomination\b|hardpoint|respawn/, 4], [/\bheroes\b|\bultimates?\b|\babilities\b|\bclasses\b|\bmultiplayer\b|\bkillstreaks?\b|\bloadouts?\b/, 2]],
    sheet: "players=online-small; sides=teams; view=first-person; camera=follow; session=match; win=target+objectives+timer; failure=respawn; save=server; world=match; carry=levels+unlocks; difficulty=fixed; business=pass; time=realtime; timeControl=none; worldShape=arena; worldMaking=handmade; activity=shoot+defend; control=one; movement=character; enemies=none; health=health; growMax=no; powers=yes; hits=hitscan; damageTypes=no; hazards=yes; areas=yes; things=no; spawn=fixed; items=slots+pickups; money=none; making=none; growth=gear; characters=none; tasks=daily; scoring=objectives; records=yes; rewards=formula; matchStructure=single; tieBreak=sudden-death; competitive=both; groupShape=parties; talking=pings+chat; voting=no; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"failure":"you come back after a short wait","powers":"hero abilities and an ultimate to charge","win":"push the payload, hold the point or reach the kill target","scoring":"points for holding and pushing objectives","carry":"account levels and unlocks between matches","business":"a season pass of cosmetics","tasks":"daily and weekly challenges"},
    signals: [{ q: "failure", a: "respawn", w: 3 }, { q: "powers", a: "yes", w: 1 }, { q: "sides", a: "teams", w: 1 }, { q: "matchStructure", a: "rounds", w: -2 }],
    games: ["overwatch-2"]
  },
  {
    id: "arena-ffa", name: "Free-for-all arena shooter", family: "shooters", pack: "team-shooter",
    line: "Everyone for themselves in a small arena, fast respawns",
    examples: ["Quake", "Unreal Tournament", "Gun Game", "Fortnite box fights"],
    words: [[/\bquake\b|unreal tournament|krunker|gun ?game|box ?fights?|\barena shooter|\bshotgun duels?|\bxonotic|\btoxikk|splitgate/, 6], [/free[- ]for[- ]all|\bffa\b|\bdeathmatch\b|every(one|body) for (themselves|himself|yourself)|\b1 ?v ?1 (shooter|fps|build)/, 5], [/box ?fights?|\barena\b|fast respawns?|rocket jump|\bfrags?\b|\brailgun\b/, 2]],
    sheet: "players=online-small; sides=ffa; view=first-person; camera=follow; session=minutes; win=target+timer; failure=respawn; save=scores; world=match; carry=unlocks; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=arena; worldMaking=handmade; activity=shoot; control=one; movement=character; enemies=none; health=health; growMax=no; powers=no; hits=hitscan; damageTypes=no; hazards=yes; areas=no; things=no; spawn=random; items=pickups; money=none; making=none; growth=gear; characters=none; tasks=no; scoring=kills; records=yes; rewards=formula; matchStructure=single; tieBreak=sudden-death; competitive=both; groupShape=drop-in; talking=chat; voting=no; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"sides":"everyone for themselves","win":"first to the kill target, or most when time is up","failure":"back in a second at a random spot","items":"weapons, armour and health on the map to grab","worldShape":"one small arena","session":"a match takes a few minutes","groupShape":"drop in and out of a running match"},
    signals: [{ q: "sides", a: "ffa", w: 3 }, { q: "spawn", a: "random", w: 1 }, { q: "session", a: "minutes", w: 1 }],
    games: []
  },
  {
    id: "war-shooter", name: "Large-scale war", family: "shooters", pack: "team-shooter",
    line: "Big maps, classes, vehicles, dozens a side",
    examples: ["Battlefield 6", "Star Wars Battlefront", "Chivalry 2", "Delta Force"],
    words: [[/battlefield|battlefront|chivalry|delta force|planetside|hell let loose|\bsquad 44\b|post scriptum|verdun|holdfast|eximius|enlisted\b|mordhau|war of rights/, 6], [/large[- ]scale (war|battles?|combat|shooter)|all[- ]out war|(32|40|50|64|100|128) ?v ?(32|40|50|64|100|128)|(64|100|128) players|huge battles?|massive battles?/, 5], [/world war (one|two|1|2|i|ii)\b|\bww ?(1|2|i|ii)\b|\bwarfare\b|\bbattlefields?\b|\bfront ?lines?\b|\bconquest\b|medieval (battles?|war)/, 3], [/\bsoldiers?\b|\bclasses\b|\bmedic\b|\bvehicles\b|big maps?|huge maps?|\barmy\b|\bwar\b/, 1]],
    sheet: "players=online-large; sides=teams; view=first-person; camera=follow; session=match; win=objectives+timer; failure=respawn; save=server; world=match; carry=levels+unlocks; difficulty=fixed; business=premium; time=realtime; timeControl=none; worldShape=open; worldMaking=handmade; activity=shoot+defend+fight; control=one; movement=character; enemies=none; health=health; growMax=no; powers=no; hits=projectile; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=fixed; items=slots+pickups; money=none; making=none; growth=gear+unlock-moves; characters=none; tasks=no; scoring=objectives; records=yes; rewards=formula; matchStructure=single; tieBreak=stat; competitive=casual; groupShape=parties; talking=pings+chat+proximity; voting=no; vision=all; vehicles=yes; days=weather; crowd=dozens; scaling=none",
    why: {"players":"dozens of players on each side","worldShape":"big maps with flags or sectors to take","vehicles":"tanks, planes and transports to use","failure":"respawn at a flag or on your squad","growth":"classes with kits you unlock","win":"take and hold objectives before tickets or time run out","hits":"bullets that drop and travel over distance"},
    signals: [{ q: "players", a: "online-large", w: 3 }, { q: "vehicles", a: "yes", w: 2 }, { q: "worldShape", a: "open", w: 1 }],
    games: []
  },
  {
    id: "battle-royale", name: "Battle royale", family: "shooters", pack: "battle-royale",
    line: "Drop in, loot, shrinking zone, last one or squad standing",
    examples: ["Fortnite", "PUBG", "Apex Legends", "Free Fire", "Naraka"],
    words: [[/fortnite|\bpubg\b|apex legends|free fire|naraka|warzone|fall of the zone|zone wars|population one|knives out|super people|spellbreak|\bh1z1\b|realm royale|farlight/, 6], [/battle royale|\bbr\b|last (one|man|player|squad|team) standing|shrinking (zone|circle|storm|map)/, 6], [/\b(100|hundred|50|60) players\b|drop (in|from)|the storm|\bthe zone\b|\bthe circle\b|\bbattle bus\b/, 3], [/\bloot\b|\bsquads?\b|\bduos?\b/, 1]],
    sheet: "players=online-large; sides=crews; view=third-person; camera=follow; session=match; win=last-team; failure=knocked; save=server; world=match; carry=unlocks+levels; difficulty=fixed; business=pass; time=realtime; timeControl=none; worldShape=open; worldMaking=handmade; activity=shoot+collect+survive; control=one; movement=character; enemies=none; health=resources; growMax=no; powers=no; hits=hitscan; damageTypes=no; hazards=zone; areas=yes; things=yes; spawn=far; items=pickups+slots; money=none; making=none; growth=gear; characters=none; tasks=daily; scoring=places; records=yes; rewards=formula; matchStructure=single; tieBreak=stat; competitive=both; groupShape=parties; talking=pings+chat; vision=all; vehicles=yes; days=none; crowd=dozens; scaling=none",
    why: {"win":"the last squad with anyone left wins","hazards":"a zone that shrinks and hurts anyone outside","spawn":"everyone drops in wherever they choose","items":"guns and kit found on the ground","failure":"you go down and a squadmate can revive you","health":"health plus a shield bar","scoring":"ranked by finishing place","business":"a battle pass of cosmetics"},
    signals: [{ q: "win", a: "last-team", w: 3 }, { q: "hazards", a: "zone", w: 3 }, { q: "carry", a: "base", w: -2 }],
    games: ["fortnite-br"]
  },
  {
    id: "extraction-shooter", name: "Extraction shooter", family: "shooters", pack: "battle-royale",
    line: "Raid, loot, get out alive or lose it all",
    examples: ["ARC Raiders", "Escape from Tarkov", "Hunt: Showdown"],
    words: [[/arc raiders|tarkov|hunt:? showdown|hunt showdown|dark and darker|arena breakout|\bmarathon\b|gray zone|grey zone|\bdmz\b|the cycle frontier|marauders|incursion red river/, 6], [/extraction (shooter|game|mode)|extract(ion)? (point|zone)|get out alive|(lose|lost|losing) (all |everything |your )?(gear|loot|stuff|kit|it all)|raid (and|then) (loot|extract)/, 6], [/\bextract(ion|ing)?\b|\braids?\b|\bstash\b/, 3], [/\bloot\b|\bgear\b/, 1]],
    sheet: "players=online-small; sides=crews; view=first-person; camera=follow; session=match; win=objectives; failure=out; save=server; world=match; saveRule=ironman; carry=base+levels; difficulty=fixed; business=premium; time=realtime; timeControl=none; worldShape=open; worldMaking=handmade; activity=shoot+collect+survive; control=one; movement=character; enemies=senses+rivals; arrivals=placed+encounters; health=resources; growMax=no; powers=no; hits=projectile; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=random; items=carry+slots+wear; money=shop+trade; making=craft; growth=gear; characters=talk; tasks=yes; scoring=none; records=yes; rewards=none; matchStructure=single; competitive=casual; groupShape=parties; talking=proximity+pings; vision=all; vehicles=no; days=days+weather; crowd=dozens; enemyRespawn=never; scaling=none",
    why: {"win":"get to an exit and leave with what you found","failure":"die in a raid and you lose what you brought","carry":"a stash of gear kept between raids","saveRule":"no undo: every loss is real","enemies":"computer guards plus other player squads","talking":"voice that strangers nearby can hear","money":"sell loot and buy kit between raids","tasks":"traders give jobs to do in raids"},
    signals: [{ q: "failure", a: "out", w: 2 }, { q: "carry", a: "base", w: 3 }, { q: "hazards", a: "zone", w: -2 }, { q: "win", a: "last-team", w: -2 }],
    games: []
  },
  {
    id: "looter-shooter", name: "Looter shooter", family: "shooters", pack: "action-rpg",
    line: "Guns with stats, levels and loot, often co-op",
    examples: ["Borderlands 4", "Destiny 2", "The Division 2"],
    words: [[/borderlands|destiny|the division|outriders|anthem\b|remnant (2|from the ashes)|tiny tina|the first descendant|once human|warframe loot/, 6], [/looter[- ]?shooter|loot shooter|shooter with loot|guns? with (stats|rarities|levels)|legendary (guns|weapons)|gear score|billions of guns/, 6], [/guns? (drop|drops|that drop)|random stats|\brarit(y|ies)\b|weapon stats/, 3], [/\bloot\b|\braids?\b|\bdrops?\b|\blegendar(y|ies)\b|\bstats\b/, 2], [/\bguns?\b|\bco-?op\b|\bshooter\b/, 1]],
    sheet: "players=solo+online-small; sides=coop; view=first-person; camera=follow; session=open; win=finish+objectives; failure=respawn; save=server; world=save; carry=levels+upgrades+story; difficulty=modes; business=premium; time=realtime; timeControl=none; worldShape=hub; worldMaking=handmade; activity=shoot+collect+explore; control=one; movement=character; enemies=chase+paths; arrivals=placed+encounters+bosses; health=resources; growMax=yes; powers=yes; hits=hitscan; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=pickups+slots+wear; money=shop+trade; making=craft; growth=levels+gear; characters=talk; tasks=daily; scoring=none; records=no; rewards=formula; groupShape=drop-in; private=yes; talking=pings+chat; vehicles=yes; days=none; crowd=dozens; enemyRespawn=on-return; scaling=enemies",
    why: {"items":"guns and armour drop with random stats","growth":"levels plus ever better gear","damageTypes":"fire, shock and acid that some enemies resist","powers":"a class skill with a cooldown","worldShape":"a hub that sends you out to zones","groupShape":"friends drop into your game","tasks":"story missions plus daily and weekly ones","scaling":"more players means tougher enemies"},
    signals: [{ q: "activity", a: "shoot", w: 3 }, { q: "items", a: "wear", w: 1 }, { q: "damageTypes", a: "yes", w: 1 }],
    games: []
  },
  {
    id: "vehicle-combat", name: "Vehicle combat", family: "shooters", pack: "team-shooter",
    line: "Fight in tanks, planes, ships or mechs",
    examples: ["War Thunder", "World of Tanks", "Twisted Metal", "MechWarrior"],
    words: [[/war thunder|world of (tanks|warships|warplanes)|twisted metal|mechwarrior|armou?red core|crossout|car ?nage|wardogs|modern warships|ace combat|vigilante 8|robocraft|gunbound|titanfall/, 6], [/vehicle combat|car combat|tank (battles?|game|combat)|mech (combat|battles?|game)|dog ?fights?|naval (battles?|combat)|battleships? (fight|battle)|cars? with (guns|weapons)/, 6], [/\btanks?\b|\bmechs?\b|\bwarships?\b|\bbattleships?\b|fighter (jets?|planes?)|\bwarplanes?\b|\bhelicopters?\b|\bsubmarines?\b/, 3], [/\bcannons?\b|\barmou?r\b|\bturrets?\b|\bvehicles?\b|\bmissiles?\b/, 1]],
    sheet: "players=online-small; sides=teams; view=third-person; camera=follow; session=match; win=last-team+objectives; failure=out; save=server; world=match; carry=levels+unlocks; difficulty=fixed; business=pass; time=realtime; timeControl=none; worldShape=arena; worldMaking=handmade; activity=shoot+fight; control=vehicle; movement=physics; enemies=none; health=health; growMax=no; powers=yes; hits=projectile; damageTypes=yes; hazards=yes; areas=yes; things=no; spawn=fixed; items=slots; money=shop; making=none; growth=gear+unlock-moves; characters=none; tasks=daily; scoring=kills; records=yes; rewards=formula; matchStructure=single; tieBreak=stat; competitive=both; groupShape=parties; talking=pings+chat; voting=no; vision=fog; vehicles=yes; days=weather; crowd=dozens; scaling=none",
    why: {"control":"you drive a tank, plane, ship or mech","movement":"driving and flying are physics","damageTypes":"armour that is thicker on some sides","hits":"shells and missiles that fly and drop","growth":"research trees unlock new vehicles","vision":"enemies only show once someone spots them","failure":"lose your vehicle and you are out of the battle"},
    signals: [{ q: "control", a: "vehicle", w: 3 }, { q: "movement", a: "physics", w: 1 }, { q: "activity", a: "race", w: -2 }],
    games: []
  },
  {
    id: "arcade-shooter", name: "Shoot 'em up / twin-stick", family: "shooters", pack: "solo-shooter",
    line: "Arcade shooting: scrolling ships, bullet patterns, twin-stick arenas",
    examples: ["Space Invaders", "Galaga", "Ikaruga", "Geometry Wars", "Cuphead"],
    words: [[/space invaders|galaga|ikaruga|geometry wars|cuphead|asteroids|gradius|r-type|touhou|robotron|star fox|time crisis|house of the dead|sky force|raiden|darius|nex machina|enter the gungeon|1942\b|galaxian|centipede/, 6], [/shoot ?'?em ?up|shoot-'?em-up|\bshmups?\b|bullet hell|twin[- ]?stick|scrolling shooter|light ?gun|arcade shooter|vertical shooter|side[- ]?scrolling shooter/, 6], [/\bspace ?ships?\b|\bships?\b|\bpower-?ups?\b|bullet patterns?|\barcade\b|high scores?|\blasers?\b/, 2], [/\baliens?\b|\bspace\b|\bretro\b/, 1]],
    sheet: "players=solo+couch; sides=coop; view=fixed-screen; camera=fixed; session=minutes; win=finish; failure=lives; save=scores; world=run; carry=nothing; difficulty=chosen; business=premium; time=realtime; timeControl=none; worldShape=levels; worldMaking=handmade; activity=shoot+score; control=vehicle; movement=character; enemies=paths; arrivals=waves+bosses; health=one-hit; growMax=no; powers=yes; hits=projectile; damageTypes=no; hazards=yes; areas=no; things=no; spawn=start; items=pickups; money=none; making=none; growth=gear; characters=none; tasks=no; scoring=kills; records=yes; rewards=grade; competitive=casual; groupShape=exact; vehicles=no; days=none; crowd=hundreds; enemyRespawn=never; scaling=none",
    why: {"view":"the whole play area on one scrolling screen","health":"one hit and you lose a life","failure":"a few lives, then game over","arrivals":"enemies fly in set patterns, with a boss at the end","items":"power-ups that upgrade your shots","records":"a high-score table","powers":"a screen-clearing bomb to save for emergencies","crowd":"screens full of bullets"},
    signals: [{ q: "view", a: "fixed-screen", w: 3 }, { q: "health", a: "one-hit", w: 2 }, { q: "failure", a: "lives", w: 2 }],
    games: []
  },
  {
    id: "heist", name: "Co-op heist", family: "shooters", pack: "solo-shooter",
    line: "Plan, sneak or storm in, grab the loot, escape",
    examples: ["Payday 3", "Thief Simulator", "GTA Online heists"],
    words: [[/\bpayday\b|thief simulator|gta online heists?|jailbreak|the heist|crime ?boss|teardown heist|monaco\b|ocean's|the anacrusis/, 6], [/\bheists?\b|rob (a|the) (bank|casino|museum|vault|jewel)|bank (robbery|job|heist)|robbers?\b|robbery|crew of (thieves|robbers)|steal (the|a) (loot|diamonds?|gold)/, 6], [/\bvaults?\b|\bsafe ?crack|\bloot\b|\bescape\b|\bthie(f|ves)\b|\bcops?\b|\bpolice\b|\bguards?\b|\bcasino\b/, 2], [/\bgta online\b/, 2]],
    sheet: "players=online-small; sides=coop; view=first-person; camera=follow; session=match; win=objectives; failure=knocked; save=server; world=match; carry=levels+unlocks; difficulty=chosen; business=premium; time=realtime; timeControl=none; worldShape=levels; worldMaking=shuffled; activity=sneak+shoot+collect; control=one; movement=character; enemies=senses+director; arrivals=placed+waves; health=health; growMax=no; powers=no; hits=hitscan; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=fixed; items=carry+slots; money=shop; making=none; growth=levels+gear; characters=none; tasks=yes; scoring=objectives; records=yes; rewards=formula; matchStructure=single; competitive=casual; groupShape=parties; private=yes; talking=pings+chat; vision=all; vehicles=no; days=none; crowd=dozens; enemyRespawn=timed; scaling=enemies",
    why: {"activity":"sneak in quietly or go loud and shoot","enemies":"guards that notice you, then police waves","items":"bags of loot to carry to the getaway","win":"grab the loot and reach the escape","worldMaking":"vaults and guards move a little each time","money":"take-home cash buys new gear","failure":"go down and a crewmate can help you up"},
    signals: [{ q: "activity", a: "sneak", w: 3 }, { q: "items", a: "carry", w: 2 }, { q: "win", a: "objectives", w: 1 }],
    games: []
  },
  /* Fighting and action */
  {
    id: "action-adventure", name: "Action adventure", family: "fighting-action", pack: "action-rpg",
    line: "Story campaign: combat, climbing and set pieces",
    examples: ["God of War", "Uncharted", "Marvel's Spider-Man", "The Last of Us", "Horizon", "Ratchet & Clank"],
    words: [[/god of war|uncharted|spider-?man|the last of us|\btlou\b|horizon (zero dawn|forbidden west)|\bhorizon\b|ratchet|tomb raider|prince of persia|shadow of the colossus|plague tale|jedi:? (fallen order|survivor)|star wars jedi|alan wake|batman arkham|arkham|\bico\b/, 6], [/action[- ]adventure|cinematic (action|adventure|game)|story[- ]driven action|third[- ]person action/, 5], [/\baction game\b|\bgods\b|\bnorse\b|mytholog/, 2], [/set[- ]pieces?|\bclimb(ing)?\b|\bcinematic\b|\bstory\b|\bcutscenes?\b/, 1]],
    sheet: "players=solo; sides=coop; view=third-person; camera=follow; session=open; win=finish; failure=checkpoint; save=anytime; world=save; saveRule=free; carry=story+upgrades; difficulty=chosen; business=premium; time=realtime; timeControl=pause; worldShape=levels; worldMaking=handmade; activity=fight+explore+solve; control=one; movement=character; enemies=chase+senses; arrivals=placed+encounters+bosses; health=health; growMax=yes; powers=yes; hits=melee; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=pickups+slots; money=none; making=craft; growth=unlock-moves+gear; characters=talk; tasks=yes; scoring=none; records=no; rewards=none; vehicles=no; days=none; crowd=few; enemyRespawn=never; scaling=none; vision=all",
    why: {"win":"a story campaign to finish","worldShape":"chapters of hand-built places, some wider than others","failure":"you restart at the last checkpoint","activity":"fights, climbing and puzzles in turn","growth":"new moves and gear unlock as the story goes","arrivals":"set fights and big boss battles","characters":"companions and people to talk to"},
    signals: [{ q: "worldShape", a: "levels", w: 2 }, { q: "carry", a: "story", w: 2 }, { q: "failure", a: "drop-currency", w: -2 }],
    games: []
  },
  {
    id: "open-world-action", name: "Open-world action", family: "fighting-action", pack: "action-rpg",
    line: "A big world to roam: missions, vehicles, side activities",
    examples: ["GTA V", "Red Dead Redemption 2", "Assassin's Creed", "Ghost of Tsushima", "Zelda: Breath of the Wild", "Dying Light"],
    words: [[/\bgta\b|grand theft auto|red dead|assassin'?s creed|ghost of (tsushima|yotei)|breath of the wild|tears of the kingdom|\bbotw\b|\btotk\b|dying light|saints row|watch dogs|sleeping dogs|far cry|days gone|infamous|mafia (2|ii|iii|3|definitive)|just cause|dead island|like a dragon|yakuza|mad max|crackdown|middle-?earth|shadow of (mordor|war)|wuthering waves/, 6], [/\bzelda\b/, 2], [/open[- ]world (action|game|city|crime|sandbox)|go anywhere|big (open )?world to (roam|explore)|huge (open )?world/, 5], [/\bopen[- ]world\b/, 3], [/\bside (quests|missions|activities)\b|\bcity\b|\bcars?\b|\bhorses?\b|\bmissions?\b|\broam\b/, 1]],
    sheet: "players=solo; sides=coop; view=third-person; camera=follow; session=open; win=finish+objectives; failure=checkpoint; save=anytime; world=save; saveRule=free; carry=story+upgrades; difficulty=chosen; business=premium; time=realtime; timeControl=pause; worldShape=open; worldMaking=handmade; activity=explore+fight+collect; control=one; movement=character; enemies=chase+senses+townsfolk; arrivals=placed+encounters; health=health; growMax=yes; powers=yes; hits=melee; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=pickups+slots+wear; money=shop; making=craft; growth=levels+gear; characters=talk; tasks=yes; scoring=none; records=no; rewards=none; vehicles=yes; days=days+weather; crowd=dozens; enemyRespawn=timed; scaling=none; vision=all",
    why: {"worldShape":"one big world to roam freely","tasks":"story missions plus side activities all over the map","vehicles":"cars, horses or gliders to get around","enemies":"guards and gangs, and crowds of townsfolk","days":"day and night with weather","enemyRespawn":"camps and gangs fill up again after a while","failure":"you restart at the last checkpoint"},
    signals: [{ q: "worldShape", a: "open", w: 3 }, { q: "vehicles", a: "yes", w: 2 }, { q: "enemies", a: "townsfolk", w: 1 }],
    games: ["gta-5", "zelda-botw"]
  },
  {
    id: "soulslike", name: "Soulslike", family: "fighting-action", pack: "action-rpg",
    line: "Hard melee, stamina, bosses, lose what you carry on death",
    examples: ["Elden Ring", "Dark Souls III", "Bloodborne", "Black Myth: Wukong", "Lies of P"],
    words: [[/elden ring|dark souls|bloodborne|sekiro|lies of p|wukong|demon'?s souls|mortal shell|lords of the fallen|\bnioh\b|khazan|nightreign|eastern exorcist|salt and sanctuary|code vein/, 6], [/souls-?like|soulslike|souls-?borne|like dark souls/, 6], [/\bstamina\b|\bbonfires?\b|punishing|brutally hard|very hard|\bparr(y|ies)\b|\bdodge roll/, 2], [/\bbosse?s?\b|\bknights?\b/, 1]],
    sheet: "players=solo+online-small; sides=coop; view=third-person; camera=follow; session=open; win=finish; failure=drop-currency; save=anytime; world=save; saveRule=limited; carry=levels+knowledge; difficulty=fixed; business=premium; time=realtime; timeControl=none; worldShape=connected; worldMaking=handmade; activity=fight+explore; control=one; movement=character; enemies=chase+paths; arrivals=placed+bosses; health=resources; growMax=yes; powers=no; hits=frames; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=pickups+slots+wear; money=shop; making=craft; growth=levels+gear; characters=talk; tasks=no; scoring=none; records=no; rewards=none; groupShape=drop-in; vehicles=no; days=none; crowd=few; enemyRespawn=on-rest; scaling=enemies; vision=all",
    why: {"failure":"you drop what you carry and must win it back","difficulty":"hard, and the same for everyone","enemyRespawn":"enemies come back each time you rest","health":"health plus a stamina bar for every swing and roll","hits":"every attack has a wind-up you can learn to punish","worldShape":"a world that loops back on itself with shortcuts","saveRule":"the game saves for you, no going back","groupShape":"summon others to help with a boss"},
    signals: [{ q: "failure", a: "drop-currency", w: 3 }, { q: "enemyRespawn", a: "on-rest", w: 2 }, { q: "difficulty", a: "fixed", w: 1 }],
    games: ["dark-souls-3"]
  },
  {
    id: "character-action", name: "Hack and slash", family: "fighting-action", pack: "action-rpg",
    line: "Combos and style against crowds or duels",
    examples: ["Devil May Cry", "Bayonetta", "Dynasty Warriors", "Hyrule Warriors", "Stellar Blade"],
    words: [[/devil may cry|\bdmc\b|bayonetta|dynasty warriors|samurai warriors|hyrule warriors|stellar blade|ninja gaiden|metal gear rising|nier:? automata|\bnier\b|phantom blade|clone drone|god hand|onimusha|kingdom hearts|darksiders/, 6], [/hyrule warriors/, 4], [/hack (and|n|'n'?) slash|hack-and-slash|hack ?n ?slash|character action|stylish action|\bmusou\b|combo[- ]based action/, 6], [/style (meter|ranks?)|juggl(e|ing)|crowds of enemies|hundreds of enemies|armies of enemies/, 3], [/\bcombos?\b|\bkatanas?\b/, 1], [/\bswords?\b|\bslash/, 1]],
    sheet: "players=solo; sides=coop; view=third-person; camera=follow; session=run; win=finish; failure=checkpoint; save=checkpoint; world=save; saveRule=free; carry=unlocks+upgrades; difficulty=modes; business=premium; time=realtime; timeControl=pause; worldShape=levels; worldMaking=handmade; activity=fight+score; control=one; movement=character; enemies=chase; arrivals=encounters+waves+bosses; health=resources; growMax=yes; powers=yes; hits=frames; damageTypes=no; hazards=yes; areas=yes; things=no; spawn=checkpoint; items=pickups+slots; money=shop; making=none; growth=unlock-moves; characters=talk; tasks=no; scoring=formula; records=yes; rewards=grade; vehicles=no; days=none; crowd=dozens; enemyRespawn=never; scaling=none; vision=all",
    why: {"scoring":"a style score for varied combos without being hit","rewards":"a letter grade at the end of each mission","growth":"buy new moves and combos between missions","arrivals":"arenas that lock you in with waves of enemies","hits":"attacks with wind-up you can cancel, dodge and punish","difficulty":"harder modes unlock once you finish","crowd":"many enemies on screen at once"},
    signals: [{ q: "rewards", a: "grade", w: 3 }, { q: "scoring", a: "formula", w: 2 }, { q: "failure", a: "drop-currency", w: -2 }],
    games: []
  },
  {
    id: "monster-hunting", name: "Monster hunting", family: "fighting-action", pack: "action-rpg",
    line: "Hunt big monsters with friends, craft gear from them",
    examples: ["Monster Hunter World", "Monster Hunter Wilds", "Dauntless"],
    words: [[/monster hunter|dauntless|wild hearts|toukiden|god eater|freedom unite|\bmhw\b|\bmh ?rise\b|\bmh ?wilds\b/, 6], [/monster hunt(ing|er)|hunt (huge|giant|big|massive) (monsters|beasts|creatures)|(craft|make|forge) (armou?r|gear|weapons) from (them|the monsters|their parts|monster parts)/, 6], [/\bhunts?\b|\bhunting\b|monster parts|\bbeasts?\b|\bgiant monsters?\b|\bhuge monsters?\b/, 2], [/\bcraft(ing)?\b|\barmou?r\b/, 1]],
    sheet: "players=solo+online-small; sides=coop; view=third-person; camera=follow; session=run; win=objectives; failure=lives; save=anytime; world=save; saveRule=free; carry=upgrades+unlocks; difficulty=ladder; business=premium; time=realtime; timeControl=none; worldShape=hub; worldMaking=handmade; activity=fight+collect+explore; control=one; movement=character; enemies=senses+chase; arrivals=placed+bosses; health=resources; growMax=no; powers=no; hits=frames; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=fixed; items=pickups+slots+wear; money=shop; making=craft; growth=gear; characters=talk; tasks=yes; scoring=none; records=yes; rewards=formula; matchStructure=single; competitive=casual; groupShape=drop-in; private=yes; talking=pings+chat; vehicles=yes; days=days+weather; crowd=few; enemyRespawn=on-return; scaling=enemies; vision=all",
    why: {"worldShape":"a hub village that sends you out on hunts","making":"craft armour and weapons from monster parts","growth":"you only get stronger through better gear","failure":"faint three times and the hunt fails","arrivals":"one huge monster is the target of each hunt","groupShape":"up to four hunters join a hunt","scaling":"monsters get tougher with more hunters","difficulty":"hunter ranks unlock harder monsters"},
    signals: [{ q: "worldShape", a: "hub", w: 2 }, { q: "failure", a: "lives", w: 2 }, { q: "making", a: "craft", w: 1 }, { q: "growth", a: "levels", w: -1 }],
    games: ["monster-hunter-world"]
  },
  {
    id: "action-roguelike", name: "Action roguelike", family: "fighting-action", pack: "action-roguelike",
    line: "Runs of rooms, upgrades each run, start over on death",
    examples: ["Hades", "The Binding of Isaac", "Dead Cells", "Risk of Rain 2"],
    words: [[/\bhades\b|binding of isaac|dead cells|risk of rain|enter the gungeon|spelunky|returnal|archero|rogue legacy|curse of the dead gods|children of morta|astral ascent|knightica|windblown|skul\b|nuclear throne|soul knight|ravenswatch/, 6], [/roguelike|roguelite|rogue-?lite|rogue-?like|run-based/, 5], [/every run|each run|new run|start(s|ing)? over|permadeath|procedural(ly)?|random(ly)? (rooms|generated)|\bboons?\b/, 2], [/\bruns?\b|\brooms\b|\bupgrades?\b|\bdungeons?\b/, 1]],
    sheet: "players=solo; sides=coop; view=isometric; camera=follow; session=run; win=finish; failure=run-over; save=checkpoint; world=run; saveRule=suspend-run; carry=upgrades+unlocks+story; difficulty=ladder; business=premium; time=realtime; timeControl=pause; worldShape=branching; worldMaking=shuffled; activity=fight+explore; control=one; movement=character; enemies=chase+paths; arrivals=encounters+waves+bosses; health=health; growMax=yes; powers=yes; hits=melee; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=start; items=pickups; money=shop; making=none; growth=pick; characters=talk; tasks=no; scoring=none; records=yes; rewards=none; vehicles=no; days=none; crowd=dozens; enemyRespawn=never; scaling=none; vision=all",
    why: {"failure":"die and the run is over; start again","carry":"permanent upgrades help the next run","worldMaking":"rooms are shuffled every run","worldShape":"pick which door to take next","growth":"choose one of a few powers after each room","difficulty":"turn up the heat once you can win","records":"how many runs, wins and best times"},
    signals: [{ q: "worldShape", a: "branching", w: 2 }, { q: "hits", a: "auto", w: -3 }, { q: "crowd", a: "thousands", w: -2 }],
    games: ["hades"]
  },
  {
    id: "survivors-like", name: "Survivors-like", family: "fighting-action", pack: "action-roguelike",
    line: "Auto-attacks against swarms, pick an upgrade each level",
    examples: ["Vampire Survivors", "Brotato", "Halls of Torment"],
    words: [[/vampire survivors|brotato|halls of torment|survivor\.?io|survivor io|20 minutes till dawn|deep rock galactic:? survivor|holocure|magic survival|soulstone survivors|death must die|bullet heaven/, 6], [/survivors-?like|survivor-?like|auto-?(attack|attacks|attacking|fire|firing|shoot|shoots|shooting|aim)|attacks (on their own|automatically)|weapons fire (on their own|automatically)/, 6], [/swarms? of|thousands of (enemies|monsters|zombies|bats)|hordes? of (enemies|monsters)|survive (for )?(\d+|twenty|thirty) minutes|xp gems?/, 3], [/\bswarms?\b|\bhordes?\b|level up/, 1]],
    sheet: "players=solo; sides=coop; view=top-down; camera=follow; session=run; win=timer+lives-out; failure=run-over; save=scores; world=run; saveRule=suspend-run; carry=upgrades+unlocks; difficulty=ladder; business=premium; time=realtime; timeControl=pause; worldShape=arena; worldMaking=generated; activity=survive+fight+collect; control=one; movement=character; enemies=chase; arrivals=waves+endless+bosses; health=health; growMax=yes; powers=no; hits=auto; damageTypes=no; hazards=no; areas=no; things=no; spawn=random; items=pickups; money=shop; making=none; growth=pick+levels; characters=none; tasks=no; scoring=kills; records=yes; rewards=formula; vehicles=no; days=none; crowd=thousands; enemyRespawn=timed; scaling=none; vision=all",
    why: {"hits":"weapons fire on their own; you just move","growth":"pick one of a few upgrades every level up","crowd":"thousands of enemies on screen at once","win":"survive until the clock runs out","arrivals":"endless swarms that get thicker over time","carry":"gold buys permanent upgrades between runs","items":"gems dropped by enemies to collect for experience"},
    signals: [{ q: "hits", a: "auto", w: 3 }, { q: "crowd", a: "thousands", w: 2 }, { q: "worldShape", a: "arena", w: 1 }],
    games: ["vampire-survivors"]
  },
  {
    id: "beat-em-up", name: "Beat 'em up", family: "fighting-action", pack: "action-rpg",
    line: "Walk right and fight crowds, often with friends",
    examples: ["Streets of Rage 4", "TMNT: Shredder's Revenge", "Castle Crashers"],
    words: [[/streets of rage|shredder'?s revenge|\btmnt\b|teenage mutant|castle crashers|double dragon|final fight|river city|scott pilgrim|battletoads|golden axe|dungeons (and|&) dragons:? shadow over mystara|the simpsons arcade|x-?men arcade/, 6], [/beat ?'?em ?up|beat-'?em-up|beat em up|side[- ]?scrolling (brawler|fighter|beat)|belt[- ]?scroll|\bbrawler\b/, 6], [/punch (and|&) kick|\bstreet thugs?\b|\bthugs\b|walk right|\bbrawl(ing)?\b/, 2], [/\bpunch(ing|es)?\b|\bkick(ing|s)?\b|\bgangs?\b|\bcouch\b/, 1]],
    sheet: "players=solo+couch+online-small; sides=coop; view=side; camera=follow; session=run; win=finish; failure=lives; save=checkpoint; world=run; carry=unlocks; difficulty=chosen; business=premium; time=realtime; timeControl=pause; worldShape=levels; worldMaking=handmade; activity=fight+score; control=one; movement=character; enemies=chase; arrivals=waves+bosses; health=health; growMax=no; powers=yes; hits=melee; damageTypes=no; hazards=yes; areas=no; things=yes; spawn=checkpoint; items=pickups; money=none; making=none; growth=unlock-moves; characters=none; tasks=no; scoring=kills; records=yes; rewards=grade; matchStructure=single; competitive=casual; groupShape=drop-in; vehicles=no; days=none; crowd=dozens; enemyRespawn=never; scaling=enemies; vision=all",
    why: {"view":"side-on, walking right through the street","players":"up to four friends on one sofa or online","arrivals":"waves of thugs, then a boss at the end of a stage","failure":"a few lives, then continue","items":"food and weapons to pick up off the floor","scoring":"points for every enemy beaten","groupShape":"a friend can jump in any time"},
    signals: [{ q: "view", a: "side", w: 3 }, { q: "players", a: "couch", w: 2 }, { q: "failure", a: "lives", w: 1 }],
    games: []
  },
  {
    id: "stealth", name: "Stealth action", family: "fighting-action", pack: "horror-stealth",
    line: "Sneak, distract, disguise and take out targets",
    examples: ["Hitman", "Dishonored", "Metal Gear Solid", "Splinter Cell"],
    words: [[/\bhitman\b|dishonou?red|metal gear|splinter cell|aragami|tenchu|mark of the ninja|\bthief\b|deus ex|styx|shadow tactics|assassin'?s creed (unity|mirage)|sniper elite|invisible inc/, 6], [/stealth (action|game|kills?)|sneak (up on|past) (guards|enemies)|take out (targets|guards)|without being (seen|spotted|detected)|silent assassin|\bassassinat(e|ion|ions)\b/, 5], [/\bstealth\b|\bdisguis(e|es|ed)\b|\bassassins?\b|\bsneak(ing|y)?\b|\bspies|\bspy\b|\bninjas?\b|\bguards?\b/, 2], [/\bshadows?\b|\bdistract/, 1]],
    sheet: "players=solo; sides=coop; view=third-person; camera=follow; session=run; win=objectives; failure=checkpoint; save=anytime; world=save; saveRule=free; carry=unlocks+knowledge; difficulty=chosen; business=premium; time=realtime; timeControl=pause; worldShape=levels; worldMaking=handmade; activity=sneak+solve+fight; control=one; movement=character; enemies=senses+paths; arrivals=placed; health=health; growMax=no; powers=yes; hits=melee; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=start; items=carry+slots+wear; money=none; making=none; growth=unlock-moves+gear; characters=talk; tasks=yes; scoring=objectives; records=yes; rewards=grade; vehicles=no; days=none; crowd=dozens; enemyRespawn=never; scaling=none; vision=fog",
    why: {"enemies":"guards on patrol routes who see and hear you","win":"take out the target and get away","items":"tools, distractions and disguises to wear","rewards":"a rating for how clean and quiet you were","areas":"places that are off-limits unless you are disguised","save":"save any time and try another way","carry":"each try teaches you the level better"},
    signals: [{ q: "view", a: "third-person", w: 1 }, { q: "rewards", a: "grade", w: 2 }, { q: "items", a: "wear", w: 2 }, { q: "activity", a: "survive", w: -2 }],
    games: ["hitman-3"]
  },
  {
    id: "fighting", name: "Versus fighter", family: "fighting-action", pack: "fighting",
    line: "One against one with moves and combos",
    examples: ["Street Fighter 6", "Tekken 8", "Mortal Kombat", "Dragon Ball FighterZ", "Naruto Storm 4", "WWE 2K"],
    words: [[/street fighter|tekken|mortal kombat|dragon ball (fighterz|xenoverse|sparking)|fighterz|naruto|ultimate ninja storm|\bwwe\b|guilty gear|king of fighters|soul ?calibur|virtua fighter|blazblue|killer instinct|under night|dead or alive|injustice|punch-?out|shadow fight|strongest battlegrounds|jump force|\bufc\b|fight night|\bsf6\b/, 6], [/fighting game|versus fighter|\b1 ?v ?1 fight|one[- ]on[- ]one (fight|fighting|duel|battles?)|\bfighter\b|wrestling game|boxing game/, 5], [/\bcombos?\b|special moves|fight ?sticks?|arcade sticks?|\bwrestl(ing|ers?)\b|\bboxing\b|\bmartial arts\b|\bk\.?o\.?\b|\b1 ?v ?1\b|frame data/, 2], [/\bfight(ing|s)?\b|\brounds?\b/, 1]],
    sheet: "players=couch+online-small; sides=duel; view=side; camera=follow; session=minutes; win=target+timer; failure=none; save=scores; world=match; carry=unlocks; difficulty=chosen; business=premium; time=frames; turnOrder=simultaneous; timeControl=none; worldShape=arena; worldMaking=handmade; activity=fight; control=one; movement=character; enemies=rivals; arrivals=placed; health=resources; growMax=no; powers=no; hits=frames; damageTypes=no; hazards=no; areas=no; things=no; spawn=start; items=none; money=none; making=none; growth=none; characters=none; tasks=no; scoring=none; records=yes; rewards=none; matchStructure=rounds; tieBreak=extra-round; competitive=both; groupShape=exact; talking=pings; voting=no; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"sides":"one player against one other","matchStructure":"best of three rounds","win":"empty their health bar, or lead when time runs out","time":"everything counted frame by frame","hits":"moves have wind-up and recovery you can punish","health":"a health bar plus a super meter that fills","competitive":"ranked and casual play","enemies":"computer rivals in arcade and story modes"},
    signals: [{ q: "sides", a: "duel", w: 3 }, { q: "movement", a: "character", w: 1 }, { q: "movement", a: "platformer", w: -2 }],
    games: ["street-fighter-6"]
  },
  {
    id: "platform-fighter", name: "Platform fighter", family: "fighting-action", pack: "fighting",
    line: "Knock rivals off the stage; damage raises knockback",
    examples: ["Super Smash Bros. Ultimate", "Brawlhalla", "MultiVersus"],
    words: [[/smash bros|super smash|\bsmash ultimate|smash bros melee|brawlhalla|multiversus|rivals of aether|all-?star brawl|nickelodeon all-star|stick fight|duck game|towerfall/, 6], [/platform fighter|smash-?like|knock(ing)? (them|rivals|players|opponents|others|everyone|each other|people) off|off the (stage|edge|platform)|ring ?outs?/, 6], [/\bknockback\b|damage percent|\bpercent\b|floating (stage|platforms?)|\bsmash\b/, 3], [/\bplatforms?\b|\bstocks?\b/, 1]],
    sheet: "players=couch+online-small; sides=ffa; view=side; camera=follow; session=minutes; win=last+timer; failure=lives; save=scores; world=match; carry=unlocks; difficulty=chosen; business=premium; time=frames; timeControl=none; worldShape=arena; worldMaking=handmade; activity=fight; control=one; movement=platformer; enemies=rivals; arrivals=placed; health=resources; growMax=no; powers=no; hits=frames; damageTypes=no; hazards=yes; areas=no; things=no; spawn=fixed; items=pickups; money=none; making=none; growth=none; characters=none; tasks=no; scoring=kills; records=yes; rewards=none; matchStructure=single; tieBreak=sudden-death; competitive=both; groupShape=exact; talking=pings; voting=no; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"win":"last one with lives left, or most knockouts when time is up","health":"damage climbs and the more you have, the further you fly","failure":"fly off the stage and lose a life","movement":"jumping between floating platforms","sides":"up to four, everyone for themselves","items":"items drop onto the stage to grab","hazards":"stages that move and hurt"},
    signals: [{ q: "movement", a: "platformer", w: 3 }, { q: "failure", a: "lives", w: 2 }, { q: "sides", a: "ffa", w: 1 }],
    games: []
  },
  /* Adventure and RPG */
  {
    id: "open-world-rpg", name: "Open-world RPG", family: "adventure-rpg", pack: "action-rpg",
    line: "Quests, stats, choices and a world to roam",
    examples: ["The Witcher 3", "Skyrim", "Oblivion", "Cyberpunk 2077", "Avowed", "Kingdom Come II"],
    words: [[/witcher|skyrim|\boblivion\b|elder scrolls(?! online)|cyberpunk|\bavowed\b|kingdom come|\bfallout\b(?! ?[12]\b)|new vegas|dragon age(?! origins)|morrowind|genshin|mass effect|starfield|dragon'?s dogma|outer worlds|gothic remake|wuthering waves/, 6], [/open[- ]world (rpg|role)|western rpg/, 5], [/\brpg\b|role[- ]?playing/, 3], [/\b(side ?)?quests?\b/, 2], [/fantasy (rpg|world|role)|making choices|choices (that )?matter|your choices|\bskill trees?\b/, 2], [/\bopen[- ]world\b|\bfactions?\b|\bchoices?\b|\bfantasy\b/, 1]],
    sheet: "players=solo; sides=coop; view=third-person; camera=follow; session=open; win=finish+objectives; failure=reload; save=anytime; world=save; saveRule=free; carry=levels+story; difficulty=chosen; business=premium; time=realtime+calendar; timeControl=pause; worldShape=open; worldMaking=handmade; activity=explore+fight+talk; control=one; movement=character; enemies=chase+senses+townsfolk; arrivals=placed+encounters+bosses; health=health; growMax=yes; powers=yes; hits=melee; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=fixed; items=slots+wear+pickups; money=shop+trade; making=craft; growth=levels+gear; characters=talk+checks; tasks=yes; scoring=none; records=no; rewards=none; vision=all; vehicles=yes; days=days+weather; crowd=dozens; enemyRespawn=timed; scaling=none",
    why: {"worldShape":"one big world to roam where you like","failure":"you load a save and try again","carry":"your character's levels and the story so far","tasks":"a quest log of main and side quests","characters":"people to talk to, with skill checks in talk","growth":"levels, skill points and better gear","vehicles":"a horse or a car to get around","timeControl":"pause to pick spells, potions or gear"},
    signals: [{ q: "characters", a: "checks", w: 2 }, { q: "worldShape", a: "open", w: 2 }, { q: "tasks", a: "yes", w: 1 }, { q: "view", a: "isometric", w: -1 }],
    games: ["witcher-3", "genshin-impact"]
  },
  {
    id: "zelda-like", name: "Dungeons-and-items adventure", family: "adventure-rpg", pack: "action-rpg",
    line: "Dungeons, keys and tools that open new places",
    examples: ["Zelda: Link's Awakening", "Echoes of Wisdom", "Cat Quest", "Tunic"],
    words: [[/link'?s awakening|echoes of wisdom|a link to the past|minish cap|skyward sword|ocarina of time|twilight princess|majora'?s mask|wind waker|cat quest|\btunic\b|death'?s door|ittle dew|oceanhorn|evoland|luigi'?s mansion|blossom tales|\bhyper light drifter/, 6], [/zelda-?like|zeldalike|\b2d zelda|top-down zelda|old-school zelda|classic zelda|dungeons? and items/, 5], [/\bzelda\b/, 2], [/\bdungeons?\b|\bboss keys?\b|\bheart containers?\b|\bhookshot\b|\bboomerang\b/, 2], [/\bkeys?\b|\bswords? and shield|\btop-down adventure/, 1]],
    sheet: "players=solo; sides=coop; view=top-down; camera=room; session=open; win=finish; failure=checkpoint; save=anytime; world=save; saveRule=free; carry=unlocks+upgrades; difficulty=fixed; business=premium; time=realtime; timeControl=pause; worldShape=connected; worldMaking=handmade; activity=explore+fight+solve; control=one; movement=character; enemies=chase+paths; arrivals=placed+bosses; health=health; growMax=yes; powers=no; hits=melee; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=pickups+slots; money=shop; making=none; growth=unlock-moves+gear; characters=talk; tasks=yes; scoring=none; records=no; rewards=none; vision=all; vehicles=no; days=none; crowd=few; enemyRespawn=on-return; scaling=none",
    why: {"growth":"each dungeon gives a new tool that opens new places","growMax":"heart containers raise your most health","things":"doors, switches, blocks and chests to use","worldShape":"an overworld that links towns and dungeons","camera":"the view moves a room or screen at a time","arrivals":"enemies set in rooms and a boss in each dungeon","enemyRespawn":"enemies come back when you return to a room","failure":"you restart at the dungeon door or last save"},
    signals: [{ q: "growth", a: "unlock-moves", w: 3 }, { q: "view", a: "top-down", w: 2 }, { q: "worldShape", a: "connected", w: 1 }],
    games: []
  },
  {
    id: "party-crpg", name: "Party RPG (CRPG)", family: "adventure-rpg", pack: "story-rpg",
    line: "A party, dice, dialogue and turn-based fights",
    examples: ["Baldur's Gate 3", "Fallout 2", "Divinity: Original Sin 2", "Pathfinder"],
    words: [[/baldur'?s gate|\bfallout ?[12]\b|divinity|original sin|pathfinder|pillars of eternity|planescape|icewind dale|\bwasteland ?[23]\b|tyranny|neverwinter nights|rogue trader|solasta|dragon age origins|tactics adventures|disco elysium-?like/, 6], [/\bcrpgs?\b|computer rpg|party[- ]based rpg|party rpg|isometric rpg|dungeons (and )?dragons|\bdnd\b|\bd d\b|tabletop rpg/, 5], [/\bdice\b|\bd20\b|skill checks?|\bdialogue (choices|options|trees?)\b|\bcompanions?\b/, 2], [/\bparty\b|\bturn-based\b/, 1]],
    sheet: "players=solo+online-small; sides=coop; view=isometric; camera=free; session=open; win=finish+objectives; failure=reload; save=anytime; world=save; saveRule=free; carry=levels+story; difficulty=chosen; business=premium; time=realtime+turns; turnOrder=alternate; timeControl=pause; worldShape=open; worldMaking=handmade; activity=talk+fight+explore; control=party; movement=steps; enemies=senses+townsfolk; arrivals=placed+encounters+bosses; health=health; growMax=yes; powers=yes; hits=chance; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=fixed; items=slots+wear+pickups; money=shop+trade; making=craft; growth=levels+gear; characters=talk+bonds+checks; tasks=yes; scoring=none; records=no; rewards=none; groupShape=host-world; vision=fog; vehicles=no; days=none; crowd=few; enemyRespawn=never; scaling=none",
    why: {"hits":"dice rolls decide if attacks and talk succeed","control":"you lead a party of companions","time":"explore freely, fight in turns","characters":"companions to win over and skill checks in talk","failure":"you load a save and try again","groupShape":"friends join the host to share one campaign","view":"seen from above at an angle","camera":"you turn and move the view yourself"},
    signals: [{ q: "hits", a: "chance", w: 2 }, { q: "characters", a: "checks", w: 2 }, { q: "view", a: "isometric", w: 2 }, { q: "control", a: "party", w: 1 }],
    games: ["baldurs-gate-3"]
  },
  {
    id: "jrpg", name: "Turn-based JRPG", family: "adventure-rpg", pack: "story-rpg",
    line: "A party, a long story and turn-based battles",
    examples: ["Final Fantasy X", "Clair Obscur: Expedition 33", "Persona 5", "Dragon Quest", "Paper Mario"],
    words: [[/\bfinal fantasy\b(?! tactics| xiv\b| xi\b| 14\b| 11\b| online)|clair obscur|expedition 33|\bpersona\b|dragon quest(?! walk| monsters| builders)|paper mario|chrono trigger|super mario rpg|honkai star rail|\bstar rail\b|xenoblade|octopath|earthbound|kingdom hearts|like a dragon|bravely default|sea of stars|ni no kuni|tales of (symphonia|vesperia|arise|berseria|xillia)|lost odyssey|\btrails (of|in|through|into)\b|\bmetaphor refantazio|\bsuikoden|earthlock|echo generation/, 6], [/\bjrpgs?\b|j-rpg|japanese rpg|turn-based rpg|turn based rpg/, 5], [/turn-based (battles?|combat|fights?)|turn based (battles?|combat|fights?)|random (encounters|battles)|\bworld map\b/, 2], [/\banime\b|\bparty\b/, 1]],
    sheet: "players=solo; sides=coop; view=third-person; camera=follow; session=open; win=finish; failure=reload; save=checkpoint; world=save; saveRule=free; carry=levels+story; difficulty=chosen; business=premium; time=realtime+turns; turnOrder=alternate; timeControl=none; worldShape=connected; worldMaking=handmade; activity=fight+explore+talk; control=party; movement=character; enemies=chase+townsfolk; arrivals=encounters+bosses; health=health; growMax=yes; powers=yes; hits=chance; damageTypes=yes; hazards=no; areas=yes; things=yes; spawn=fixed; items=slots+wear; money=shop; making=none; growth=levels+gear+unlock-moves; characters=talk+bonds; tasks=yes; scoring=none; records=no; rewards=formula; vision=all; vehicles=yes; days=none; crowd=few; enemyRespawn=on-return; scaling=none",
    why: {"time":"walk around freely; battles go in turns","control":"you lead a party of heroes","arrivals":"battles start when you meet enemies, plus bosses","damageTypes":"enemies are weak to some elements","save":"save at save points","growth":"levels, new skills and better gear","characters":"party members whose bonds grow","rewards":"experience and money worked out after each battle"},
    signals: [{ q: "arrivals", a: "encounters", w: 2 }, { q: "turnOrder", a: "alternate", w: 2 }, { q: "characters", a: "bonds", w: 1 }, { q: "characters", a: "checks", w: -2 }],
    games: []
  },
  {
    id: "monster-collector", name: "Monster collector", family: "adventure-rpg", pack: "story-rpg",
    line: "Catch, train and battle creatures",
    examples: ["Pokémon", "Digimon Story", "Temtem", "Cassette Beasts"],
    words: [[/\bpok.?mon\b(?! go\b| mystery| unite| tcg| trading card| cafe| sleep)|digimon|temtem|cassette beasts|dragon quest monsters|monster sanctuary|coromon|nexomon|yo-kai watch|\bshin megami tensei\b|ni no kuni familiars/, 6], [/monster[- ]?(collect|catch|tam)|creature[- ]?(collect|catch|tam)|catch(ing)? (and train|monsters|creatures)|gotta catch/, 5], [/\btrainers?\b|\bgym (leader|badge)s?\b|\bevolv(e|es|ing|ution)\b|\bcreatures?\b/, 2], [/\bcatch\b|\btame\b|\bmonsters?\b/, 1]],
    sheet: "players=solo+online-small; sides=duel; view=top-down; camera=follow; session=open; win=objectives; failure=checkpoint; save=anytime; world=save; saveRule=free; carry=levels; difficulty=fixed; business=premium; time=realtime+turns; turnOrder=simultaneous; timeControl=none; worldShape=open; worldMaking=handmade; activity=collect+fight+explore; control=party; movement=character; enemies=townsfolk+rivals; arrivals=encounters+bosses; health=health; growMax=yes; powers=no; hits=chance; damageTypes=yes; hazards=no; areas=yes; things=yes; spawn=checkpoint; items=slots+pickups; money=shop+trade; making=none; growth=levels+unlock-moves; characters=talk; tasks=yes; scoring=collecting; records=yes; rewards=none; competitive=casual; groupShape=any; vision=all; vehicles=yes; days=days; crowd=few; enemyRespawn=timed; scaling=none",
    why: {"activity":"catch creatures, train them and battle","scoring":"a record of every creature you have caught","damageTypes":"fire, water and grass types beat each other","control":"a team of creatures you switch between","sides":"battle other trainers one on one","failure":"you wake at the last healing spot","growth":"creatures level up and learn new moves","arrivals":"wild creatures jump out in tall grass"},
    signals: [{ q: "scoring", a: "collecting", w: 3 }, { q: "activity", a: "collect", w: 2 }, { q: "sides", a: "duel", w: 1 }],
    games: ["pokemon-red"]
  },
  {
    id: "tactics-rpg", name: "Tactics RPG", family: "adventure-rpg", pack: "turn-strategy",
    line: "Grid battles with units who level up",
    examples: ["Fire Emblem", "Final Fantasy Tactics", "XCOM 2", "Mario + Rabbids", "Into the Breach"],
    words: [[/fire emblem|final fantasy tactics|tactics ogre|\bx-?com\b|rabbids|into the breach|advance wars|wargroove|triangle strategy|disgaea|valkyria chronicles|jagged alliance|phoenix point|gears tactics|unicorn overlord|shining force|worms armageddon|worms wmd|marvel'?s midnight suns|front mission/, 6], [/tactics rpg|tactical rpg|\bsrpg\b|strategy rpg|turn-based tactics|turn based tactics|tactics game|grid[- ]based (combat|battles?|tactics)/, 5], [/\btactic(s|al)\b/, 2], [/\bgrid\b|\bsquad\b|\bcover\b|\bpermadeath\b/, 1]],
    sheet: "players=solo; sides=coop; view=isometric; camera=free; session=open; win=objectives; failure=reload; save=anytime; world=save; saveRule=free; carry=levels+story; difficulty=chosen; business=premium; time=turns; turnOrder=alternate; timeControl=none; worldShape=tiles; worldMaking=handmade; activity=fight+manage; control=squad; movement=steps; enemies=units; arrivals=placed+waves; health=health; growMax=yes; powers=yes; hits=chance; damageTypes=yes; hazards=yes; areas=yes; things=no; spawn=fixed; items=slots+wear; money=shop; making=none; growth=levels+gear+unlock-moves; characters=talk+bonds; tasks=yes; scoring=none; records=no; rewards=grade; vision=fog; vehicles=no; days=none; crowd=dozens; enemyRespawn=never; scaling=none",
    why: {"worldShape":"battles on a grid of squares","control":"you move a squad of units one by one","turnOrder":"your side moves, then the enemy side","hits":"each attack shows a chance to hit","growth":"units level up and learn new skills","vision":"you only see what your units can see","rewards":"a grade or bonus for how well a battle went","failure":"lost units may be gone for good; reload to undo"},
    signals: [{ q: "control", a: "squad", w: 3 }, { q: "growth", a: "levels", w: 2 }, { q: "worldShape", a: "provinces", w: -2 }],
    games: ["xcom-2"]
  },
  {
    id: "arpg-loot", name: "Loot action RPG", family: "adventure-rpg", pack: "action-rpg",
    line: "Top-down fights, loot drops and builds",
    examples: ["Diablo IV", "Path of Exile 2", "Torchlight", "Lineage-style mobile ARPGs"],
    words: [[/\bdiablo\b|path of exile|torchlight|grim dawn|last epoch|titan quest|lost ark|dungeon quest|sacred 2|victor vran|undecember|\bpoe ?2\b|lineage-style/, 6], [/\barpgs?\b|action rpg|loot (rpg|game)|diablo-?like|isometric action/, 5], [/loot drops?|legendary (gear|items|loot)|gear builds?|\bbuilds?\b|\brarit(y|ies)\b|\baffixes\b/, 2], [/\bloot\b|\bhordes? of (demons|monsters)/, 1]],
    sheet: "players=solo+online-small; sides=coop; view=isometric; camera=follow; session=open; win=objectives; failure=respawn; save=server; world=save; saveRule=free; carry=levels+upgrades; difficulty=ladder; business=premium; time=realtime; timeControl=none; worldShape=connected; worldMaking=generated; activity=fight+collect+explore; control=one; movement=character; enemies=chase; arrivals=placed+encounters+bosses; health=health; growMax=yes; powers=yes; hits=projectile; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=slots+wear+pickups; money=shop+trade; making=craft; growth=levels+gear+pick; characters=talk; tasks=yes; scoring=none; records=yes; rewards=formula; competitive=casual; groupShape=parties; private=yes; talking=chat; vision=fog; vehicles=no; days=none; crowd=hundreds; enemyRespawn=on-return; scaling=enemies",
    why: {"items":"loot to wear, each piece with random stats","growth":"levels, skill picks and better gear","crowd":"big packs of enemies at once","worldMaking":"dungeons are made fresh each time","difficulty":"harder tiers once you beat the story","view":"seen from above at an angle","private":"each group gets its own copy of a dungeon","scaling":"more players means tougher enemies"},
    signals: [{ q: "crowd", a: "hundreds", w: 2 }, { q: "view", a: "isometric", w: 2 }, { q: "worldMaking", a: "generated", w: 2 }, { q: "items", a: "wear", w: 1 }],
    games: []
  },
  {
    id: "mmorpg", name: "MMORPG", family: "adventure-rpg", pack: "shared-world",
    line: "A shared persistent world: classes, quests, raids",
    examples: ["World of Warcraft", "Final Fantasy XIV", "AION 2", "Lineage M", "RuneScape"],
    words: [[/world of warcraft|\bwow classic\b|final fantasy (xiv|14|xi)\b|\bff ?(xiv|14)\b|\baion\b|\blineage\b(?!-style)|runescape|guild wars|elder scrolls online|everquest|albion online|blox fruits|black desert|star wars the old republic|\bswtor\b|maplestory|throne and liberty|westward journey|ragnarok online|lord of the rings online/, 6], [/\bmmo(rpg)?s?\b|massively multiplayer|online rpg/, 5], [/\bguilds?\b|persistent (online )?world|\braid bosses\b|\btank,? healer/, 2], [/\braids?\b/, 2], [/\bclasses\b|\bthousands of players\b/, 1]],
    sheet: "players=massive; sides=crews; view=third-person; camera=follow; session=open; win=objectives; failure=respawn; save=server; world=shared; carry=levels+unlocks; difficulty=fixed; business=premium; time=realtime+real-world; timeControl=none; worldShape=shared; worldMaking=handmade; activity=fight+explore+collect; control=one; movement=character; enemies=chase+townsfolk; arrivals=placed+bosses; health=health; growMax=yes; powers=yes; hits=auto; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=slots+wear+pickups; money=shop+trade; making=craft; growth=levels+gear+unlock-moves; characters=talk; tasks=yes; scoring=none; records=yes; rewards=formula; competitive=both; groupShape=parties; private=yes; talking=chat; voting=no; vision=all; vehicles=yes; days=days+weather; crowd=hundreds; enemyRespawn=timed; scaling=enemies",
    why: {"players":"thousands of players in one world","world":"one shared world that is always on","private":"groups get their own copy of a dungeon or raid","enemyRespawn":"monsters come back after a short time","sides":"guilds and groups play together","powers":"class abilities with a wait before reuse","hits":"pick a target and your attacks land","groupShape":"form a party to take on dungeons"},
    signals: [{ q: "players", a: "massive", w: 3 }, { q: "private", a: "yes", w: 2 }, { q: "enemyRespawn", a: "timed", w: 1 }],
    games: ["world-of-warcraft"]
  },
  {
    id: "hero-collector", name: "Hero collector battler", family: "adventure-rpg", pack: "turn-strategy",
    line: "Collect heroes, build teams, fight short battles",
    examples: ["Summoners War", "Fate/Grand Order", "Dokkan Battle", "AFK Arena", "Marvel Contest of Champions"],
    words: [[/summoners war|fate ?grand order|\bfgo\b|dokkan|afk arena|contest of champions|raid shadow legends|onmyoji|limbus company|epic seven|galaxy of heroes|arknights|\bnikke\b|blue archive|azur lane|seven knights|dislyte|brown dust/, 6], [/\bgacha\b|hero collect(or|ing)|collect(ing)? heroes|squad rpg|idle rpg battler/, 5], [/summon(s|ing)? (heroes|characters|units)|\bbanners?\b|\bstar ?ups?\b|hero roster|\bpulls\b/, 2], [/\bheroes\b|\bteams? of\b/, 1]],
    sheet: "players=solo+online-small; sides=coop; view=fixed-screen; camera=fixed; session=minutes; win=objectives; failure=none; save=server; world=save; carry=levels+upgrades+unlocks; difficulty=ladder; business=gacha; time=turns+real-world; turnOrder=alternate; timeControl=speeds; worldShape=levels; worldMaking=handmade; activity=collect+fight+manage; control=party; movement=steps; enemies=units; arrivals=waves+bosses; health=health; growMax=yes; powers=yes; hits=chance; damageTypes=yes; hazards=no; areas=no; things=no; items=slots+wear; money=shop; making=none; growth=levels+gear; characters=bonds; tasks=daily; scoring=none; records=yes; rewards=grade; competitive=both; groupShape=async; talking=chat; vision=all; vehicles=no; days=none; crowd=few; enemyRespawn=on-return; scaling=none",
    why: {"business":"new heroes come from paid or earned summons","activity":"collect heroes and build the best team","tasks":"daily jobs and events to log in for","groupShape":"fight other players' saved teams","timeControl":"speed battles up or let them auto-play","session":"a battle takes a minute or two","damageTypes":"elements beat each other","rewards":"stars for how well each stage went"},
    signals: [{ q: "business", a: "gacha", w: 3 }, { q: "tasks", a: "daily", w: 2 }, { q: "groupShape", a: "async", w: 1 }],
    games: []
  },
  {
    id: "dungeon-crawler", name: "Dungeon crawler", family: "adventure-rpg", pack: "action-rpg",
    line: "Explore a dungeon party-first, map it, survive it",
    examples: ["Legend of Grimrock", "Etrian Odyssey", "Darkest Dungeon"],
    words: [[/legend of grimrock|grimrock|etrian odyssey|darkest dungeon|dungeon master\b|eye of the beholder|wizardry|might and magic|circus electrique|lands of lore|labyrinth of refrain|\bmoonring\b|\bstarcrawlers\b|operencia|vaporum/, 6], [/dungeon[- ]?crawl(er|ers|ing|s)?|\bblobbers?\b|grid[- ]based (dungeon|first-person|exploration)|first[- ]person dungeon/, 5], [/map (it|the dungeon)|graph paper|party of (four|4|adventurers)|\bstress\b|\btorch(es)?\b/, 2], [/\bdungeons?\b|\bcorridors?\b/, 1]],
    sheet: "players=solo; sides=coop; view=first-person; camera=follow; session=open; win=finish; failure=reload; save=anytime; world=save; saveRule=free; carry=levels; difficulty=chosen; business=premium; time=realtime+turns; turnOrder=player-then-world; timeControl=pause; worldShape=connected; worldMaking=handmade; activity=explore+fight+survive; control=party; movement=steps; enemies=chase+paths; arrivals=placed+encounters+bosses; health=health; growMax=yes; powers=yes; hits=chance; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=fixed; items=slots+wear+pickups; money=shop; making=none; growth=levels+gear; characters=none; tasks=no; scoring=none; records=no; rewards=none; vision=fog; vehicles=no; days=none; crowd=few; enemyRespawn=never; scaling=none",
    why: {"movement":"you move square by square and turn on the spot","control":"one party moves together as a group","view":"seen through the party's eyes","vision":"you map what you have seen as you go","things":"levers, pressure plates and hidden doors","health":"each party member has health to watch","hazards":"pits, traps and spikes in the floor","failure":"if the party falls, load your save"},
    signals: [{ q: "movement", a: "steps", w: 3 }, { q: "control", a: "party", w: 2 }, { q: "view", a: "first-person", w: 1 }, { q: "vision", a: "fog", w: 1 }],
    games: []
  },
  {
    id: "classic-roguelike", name: "Turn-based roguelike", family: "adventure-rpg", pack: "action-roguelike",
    line: "Grid steps, permadeath, generated dungeons",
    examples: ["NetHack", "Shiren the Wanderer", "Caves of Qud", "Pokémon Mystery Dungeon"],
    words: [[/nethack|shiren|caves of qud|mystery dungeon|\bangband\b|stone soup|\bdcss\b|tales of maj'?eyal|\bbrogue\b|cogmind|pixel dungeon|\bftl\b|faster than light|tangledeep|\bdredmor\b|\badom\b|^ rogue $|rogue 1980/, 6], [/traditional roguelike|classic roguelike|turn-based roguelike|turn based roguelike|grid-based roguelike|coffee-?break roguelike/, 6], [/\bascii\b|generated dungeons?/, 2], [/\bpermadeath\b|hunger clock|identify (items|potions)|scrolls and potions|grid steps/, 2], [/\broguelikes?\b/, 1]],
    sheet: "players=solo; sides=coop; view=top-down; camera=follow; session=run; win=finish; failure=run-over; save=anytime; world=run; saveRule=ironman; carry=knowledge; difficulty=fixed; business=premium; time=turns; turnOrder=player-then-world; timeControl=none; worldShape=tiles; worldMaking=generated; activity=explore+fight+survive; control=one; movement=steps; enemies=chase+senses; arrivals=placed+encounters; health=health; growMax=yes; powers=no; hits=chance; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=random; items=slots+wear+pickups; money=shop; making=none; growth=levels+gear; characters=none; tasks=no; scoring=formula; records=yes; rewards=none; vision=fog; vehicles=no; days=none; crowd=few; enemyRespawn=never; scaling=none",
    why: {"time":"nothing moves until you take a step","failure":"death ends the run for good","saveRule":"one save, no loading back","worldMaking":"a new dungeon every run","carry":"you keep only what you have learned","vision":"you see only what is in sight","items":"unknown potions and scrolls to try","scoring":"a score worked out when the run ends"},
    signals: [{ q: "time", a: "turns", w: 3 }, { q: "movement", a: "steps", w: 2 }, { q: "saveRule", a: "ironman", w: 1 }],
    games: []
  },
  /* Jump, run and obby */
  {
    id: "platformer", name: "2D platformer", family: "jump-run-obby", pack: "platformer",
    line: "Run and jump through side-on levels",
    examples: ["Super Mario Bros. Wonder", "Celeste", "Donkey Kong Country", "Sonic Mania", "Kirby"],
    words: [[/super mario (bros|wonder|world|maker|run|land)|mario (bros|wonder|maker)|new super mario|\bceleste\b|donkey kong(?! bananza| 64)|\bsonic\b(?! racing| all-stars| frontiers| dash)|\bkirby\b(?! and the forgotten| forgotten| air riders)|\brayman\b|shovel knight|mega ?man|little ?big ?planet|yoshi'?s island|pizza tower|\bdkc\b/, 6], [/\b(?<!3d |puzzle |puzzle-|precision )platform(er|ers|ing)\b|side[- ]?scroll(er|ers|ing)/, 5], [/\bmario\b|\bjump(s|ing)?\b|\bside[- ]on\b/, 2], [/\b2d\b|pixel art|power-?ups?/, 1]],
    sheet: "players=solo+couch; sides=coop; view=side; camera=follow; session=minutes; win=finish; failure=checkpoint; save=checkpoint; world=save; saveRule=free; carry=unlocks; difficulty=fixed; business=premium; time=realtime; timeControl=none; worldShape=levels; worldMaking=handmade; activity=explore+collect; control=one; movement=platformer; enemies=paths; arrivals=placed+bosses; health=health; growMax=no; powers=no; hits=melee; damageTypes=no; hazards=yes; areas=no; things=yes; spawn=checkpoint; items=pickups; money=none; making=none; growth=none; characters=none; tasks=no; scoring=collecting; records=yes; rewards=grade; groupShape=drop-in; vision=all; vehicles=no; days=none; crowd=few; enemyRespawn=on-return; scaling=none",
    why: {"view":"a side-on view","movement":"running and jumping between platforms","worldShape":"a world map of separate levels","failure":"you go back to the last checkpoint","hazards":"spikes, pits and lava","items":"power-ups and collectables to grab","hits":"jump on enemies to beat them","groupShape":"friends can jump in on the same screen"},
    signals: [{ q: "view", a: "side", w: 2 }, { q: "worldShape", a: "levels", w: 2 }, { q: "worldShape", a: "connected", w: -2 }, { q: "health", a: "one-hit", w: -1 }],
    games: ["celeste"]
  },
  {
    id: "platformer-3d", name: "3D platformer", family: "jump-run-obby", pack: "platformer",
    line: "Run, jump and collect in 3D worlds",
    examples: ["Super Mario Odyssey", "Astro Bot", "Spyro", "Crash Bandicoot", "It Takes Two"],
    words: [[/super mario (odyssey|64|sunshine|galaxy|3d)|mario (odyssey|64|galaxy|sunshine)|astro ?bot|\bspyro\b|crash bandicoot|it takes two|split fiction|\bbanjo|kazooie|jak and daxter|a hat in time|psychonauts|sackboy|yooka|forgotten land|donkey kong bananza|bowser'?s fury|ratchet (and|&) clank 3d/, 6], [/3d platform(er|ers|ing)|collect-?a-?thon|collectathon/, 5], [/collect (stars|moons|gems|jiggies)|\b3d (world|worlds|levels)\b/, 2], [/\b3d\b/, 1]],
    sheet: "players=solo+couch; sides=coop; view=third-person; camera=free; session=open; win=finish; failure=checkpoint; save=anytime; world=save; saveRule=free; carry=unlocks; difficulty=fixed; business=premium; time=realtime; timeControl=none; worldShape=hub; worldMaking=handmade; activity=explore+collect+solve; control=one; movement=platformer; enemies=paths+chase; arrivals=placed+bosses; health=health; growMax=no; powers=no; hits=melee; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=pickups; money=shop; making=none; growth=unlock-moves; characters=talk; tasks=no; scoring=collecting; records=no; rewards=none; groupShape=drop-in; vision=all; vehicles=no; days=none; crowd=few; enemyRespawn=on-return; scaling=none",
    why: {"view":"a camera behind the character in 3D","camera":"you turn the camera yourself","worldShape":"a hub that opens onto themed worlds","scoring":"stars or gems to collect in every world","growth":"new moves to reach new places","activity":"explore, collect and solve little puzzles","failure":"you go back to the last checkpoint","money":"coins to spend on outfits and extras"},
    signals: [{ q: "view", a: "third-person", w: 3 }, { q: "worldShape", a: "hub", w: 2 }, { q: "camera", a: "free", w: 1 }],
    games: ["super-mario-odyssey", "it-takes-two"]
  },
  {
    id: "metroidvania", name: "Metroidvania", family: "jump-run-obby", pack: "platformer",
    line: "One connected map; new abilities open new paths",
    examples: ["Hollow Knight", "Metroid Dread", "Castlevania: Symphony of the Night", "Ori"],
    words: [[/hollow knight|silksong|\bmetroid\b|castlevania|symphony of the night|\bori\b|blasphemous|animal well|cave story|bloodstained|axiom verge|guacamelee|the lost crown|ender lilies|salt and sanctuary|nine sols|aeterna noctis|\bsuper metroid\b/, 6], [/metroidvanias?|metroid-?like|igavania|search action/, 5], [/\bbacktrack(s|ing)?\b/, 2], [/new abilities|ability gates?|double jump|wall jump/, 2], [/interconnected|one (big |connected )?map|connected map/, 2], [/\bexplor(e|ing|ation)\b/, 1]],
    sheet: "players=solo; sides=coop; view=side; camera=follow; session=open; win=finish; failure=checkpoint; save=checkpoint; world=save; saveRule=free; carry=nothing; difficulty=fixed; business=premium; time=realtime; timeControl=none; worldShape=connected; worldMaking=handmade; activity=explore+fight+collect; control=one; movement=platformer; enemies=chase+paths; arrivals=placed+bosses; health=health; growMax=yes; powers=yes; hits=melee; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=pickups+slots; money=shop; making=none; growth=unlock-moves+pick; characters=talk; tasks=no; scoring=none; records=yes; rewards=none; vision=fog; vehicles=no; days=none; crowd=few; enemyRespawn=on-rest; scaling=none",
    why: {"worldShape":"one big map where every room connects","growth":"new abilities open paths you could not take before","growMax":"hidden upgrades raise your most health","vision":"the map fills in as you explore","failure":"you go back to the last save bench","enemyRespawn":"enemies come back when you rest","arrivals":"a boss guards each new area","items":"charms or relics to fit into slots"},
    signals: [{ q: "worldShape", a: "connected", w: 3 }, { q: "growMax", a: "yes", w: 1 }, { q: "growth", a: "unlock-moves", w: 1 }],
    games: ["hollow-knight"]
  },
  {
    id: "obby", name: "Obby / precision course", family: "jump-run-obby", pack: "platformer",
    line: "Hard jumping courses, checkpoints, fall and retry",
    examples: ["Roblox obbies", "Only Up", "Geometry Dash", "Getting Over It", "Fortnite deathruns"],
    words: [[/\bobb(y|ies)\b|only up|geometry dash|getting over it|tower of hell|jump king|super meat boy|\bdeath ?runs?\b|pogostuck|foddian|\bn\+\+|\bkaizo\b/, 6], [/precision platform(er|ing)|\bparkour\b|rage games?|jump(ing)? courses?|difficulty (game|climb)/, 5], [/obstacle course/, 4], [/\bcheckpoints?\b|\bdeath ?runs?\b|kill ?bricks?|towers? to climb/, 2], [/\bclimb(ing)?\b|\broblox\b|\bfall(ing)? (back|down)\b/, 1]],
    sheet: "players=solo+online-large; sides=ffa; view=third-person; camera=free; session=minutes; win=finish; failure=checkpoint; save=checkpoint; world=save; saveRule=free; carry=nothing; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=levels; worldMaking=handmade; activity=race; control=one; movement=platformer; enemies=none; health=one-hit; growMax=no; powers=no; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=none; money=shop; making=none; growth=none; characters=none; tasks=no; scoring=places; records=yes; rewards=none; competitive=casual; groupShape=drop-in; talking=chat; voting=no; vision=all; vehicles=no; days=none; crowd=dozens; scaling=none",
    why: {"health":"one touch of a hazard and you fall","failure":"you go back to the last checkpoint","enemies":"no enemies, only the course","hazards":"kill bricks, spinners and long drops","records":"best times and how many times you fell","groupShape":"players drop in and climb side by side","business":"skins and trails for sale, no pay to win","scoring":"who got furthest or finished first"},
    signals: [{ q: "health", a: "one-hit", w: 3 }, { q: "enemies", a: "none", w: 2 }, { q: "groupShape", a: "drop-in", w: 1 }],
    games: []
  },
  {
    id: "endless-runner", name: "Endless runner", family: "jump-run-obby", pack: "platformer",
    line: "Run forever, dodge, collect, beat your best",
    examples: ["Subway Surfers", "Temple Run", "Jetpack Joyride"],
    words: [[/subway surfers|temple run|jetpack joyride|canabalt|alto'?s (adventure|odyssey)|minion rush|sonic dash|\brob run\b|gold run|run sausage run/, 6], [/endless runners?|infinite runners?|auto-?runners?|endless running/, 5], [/run forever|dodge (trains|obstacles)|\bswipe\b|three lanes|beat (your|my) (best|high score)/, 2], [/high ?scores?|\bendless\b/, 1]],
    sheet: "players=solo; sides=coop; view=third-person; camera=follow; session=minutes; win=lives-out; failure=run-over; save=scores; world=run; carry=upgrades+unlocks; difficulty=scaling; business=cosmetics; time=realtime; timeControl=none; worldShape=lanes; worldMaking=generated; activity=collect+score; control=one; movement=character; enemies=chase; arrivals=endless; health=one-hit; growMax=no; powers=no; hazards=yes; areas=no; things=no; spawn=start; items=pickups; money=shop; making=none; growth=none; characters=none; tasks=daily; scoring=collecting; records=yes; rewards=formula; competitive=casual; groupShape=async; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"win":"it goes on until you crash; beat your best","worldMaking":"the track is made as you run","worldShape":"lanes to swipe between","difficulty":"it gets faster the longer you last","health":"one hit ends the run","money":"coins for upgrades and new runners","tasks":"daily missions to come back for","groupShape":"beat your friends' scores"},
    signals: [{ q: "arrivals", a: "endless", w: 2 }, { q: "difficulty", a: "scaling", w: 2 }, { q: "worldMaking", a: "generated", w: 2 }, { q: "worldShape", a: "lanes", w: 1 }],
    games: []
  },
  {
    id: "puzzle-platformer", name: "Puzzle platformer", family: "jump-run-obby", pack: "platformer",
    line: "Platforming where each room is a puzzle",
    examples: ["Limbo", "Inside", "Little Nightmares", "Braid", "Yoshi's Crafted World"],
    words: [[/\blimbo\b|^ inside $|playdead'?s inside|little nightmares|\bbraid\b|yoshi'?s crafted world|crafted world|\bfez\b|pico park|thomas was alone|\bunravel\b|\btrine\b|the swapper|snipperclips|\bcastle of illusion\b/, 6], [/puzzle[- ]platform(er|ers|ing)/, 5], [/(every|each) (room|level|screen) is a puzzle/, 4], [/\bsilhouettes?\b|moody (2d|side)|co-?op puzzles?/, 2], [/\bshadows?\b|\bjump(s|ing)?\b/, 1]],
    sheet: "players=solo; sides=coop; view=side; camera=follow; session=run; win=finish; failure=room-restart; save=checkpoint; world=save; saveRule=free; carry=story; difficulty=fixed; business=premium; time=realtime; timeControl=none; worldShape=levels; worldMaking=handmade; activity=solve+explore; control=one; movement=platformer; enemies=chase+senses; arrivals=placed; health=one-hit; growMax=no; powers=no; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=carry; money=none; making=none; growth=none; characters=none; tasks=no; scoring=none; records=no; rewards=none; vision=all; vehicles=no; days=none; crowd=few; enemyRespawn=on-return; scaling=none",
    why: {"activity":"every room is a puzzle to work out","failure":"you restart the room straight away","health":"one mistake and you start the room again","items":"boxes and objects to push, pull and carry","things":"levers, ropes and switches that change the room","enemies":"things that chase or watch for you","carry":"a story told without words as you go","view":"a side-on view"},
    signals: [{ q: "activity", a: "solve", w: 3 }, { q: "items", a: "carry", w: 2 }, { q: "failure", a: "room-restart", w: 1 }],
    games: []
  },
  /* Puzzles */
  {
    id: "match3", name: "Match-3", family: "puzzles", pack: "board-puzzle",
    line: "Swap tiles to match, often with a decorating story",
    examples: ["Candy Crush Saga", "Royal Match", "Homescapes", "Toon Blast", "Puzzle & Dragons"],
    words: [[/candy crush|royal match|homescapes|gardenscapes|toon blast|toy blast|puzzle (and )?dragons|bejeweled|fishdom|tsum tsum|empires (and )?puzzles|match factory|\bzuma\b|puzzle bobble|bubble witch|june'?s journey|\bgems of war\b/, 6], [/\bmatch[- ]?(3|three)\b|three in a row|swap (tiles|gems|candies|sweets)|tile[- ]matching/, 5], [/\bcand(y|ies)\b|\bjewels?\b|\bcascades?\b|\bboosters?\b/, 2], [/\bdecorat(e|ing)\b|\brenovat(e|ing)\b|\bmatch(ing)?\b/, 1]],
    sheet: "players=solo; sides=coop; view=fixed-screen; camera=fixed; session=minutes; win=target+lives-out; failure=lives; save=server; world=run; carry=unlocks+story; difficulty=ladder; business=energy; time=turns+real-world; turnOrder=player-then-world; timeControl=none; worldShape=screen; worldMaking=handmade; activity=solve+score; control=pieces; movement=steps; enemies=none; health=none; powers=no; hazards=no; areas=no; things=no; items=pickups; money=shop+build; making=none; placement=furniture; growth=none; characters=talk; tasks=daily; scoring=formula; records=yes; rewards=grade; competitive=casual; groupShape=async; vision=all; vehicles=no; days=none; crowd=dozens; scaling=none",
    why: {"win":"reach the goal before you run out of moves","failure":"losing a level costs a life","business":"lives refill over time or can be bought","placement":"stars from levels decorate a house","items":"boosters that clear lots of tiles at once","rewards":"one to three stars for each level","difficulty":"a long ladder of harder levels","tasks":"daily rewards and events"},
    signals: [{ q: "business", a: "energy", w: 2 }, { q: "placement", a: "furniture", w: 2 }, { q: "failure", a: "lives", w: 2 }],
    games: ["candy-crush-saga"]
  },
  {
    id: "falling-block", name: "Falling and merging blocks", family: "puzzles", pack: "board-puzzle",
    line: "Pieces fall or drop; clear lines or merge",
    examples: ["Tetris", "Suika Game", "Puyo Puyo", "2048"],
    words: [[/\btetris\b|\bsuika\b|watermelon game|puyo puyo|\bpuyo\b|\b2048\b|dr mario|block blast|\blumines\b|tetris 99|\bcolumns\b|\bmeteos\b|\bpanel de pon\b|tetris effect/, 6], [/falling (blocks?|pieces|shapes)|tetrominoe?s?|merge (fruits?|numbers|the numbers)|drop (fruits?|blocks)|line clear(s|ing)?|clear (lines|rows)|block puzzle/, 5], [/\bfalling\b|\brows?\b|\bstack(ing)? (blocks|pieces)/, 1]],
    sheet: "players=solo; sides=coop; view=fixed-screen; camera=fixed; session=minutes; win=board-full+target; failure=run-over; save=scores; world=run; carry=nothing; difficulty=scaling; business=premium; time=realtime; timeControl=none; worldShape=screen; worldMaking=generated; activity=solve+score; control=pieces; movement=steps; enemies=none; health=none; powers=no; hazards=no; areas=no; things=no; spawn=fixed; items=none; money=none; making=none; growth=none; characters=none; tasks=no; scoring=formula; records=yes; rewards=none; matchStructure=single; competitive=both; groupShape=any; vision=all; vehicles=no; days=none; crowd=dozens; scaling=none",
    why: {"win":"the game ends when the board fills up","scoring":"more points for clearing more at once","difficulty":"pieces fall faster as you go","worldMaking":"the next pieces are random","time":"pieces keep falling whether you are ready or not","records":"a high score to beat","failure":"one game over and you start again","competitive":"play alone or race other players"},
    signals: [{ q: "win", a: "board-full", w: 3 }, { q: "difficulty", a: "scaling", w: 2 }, { q: "time", a: "realtime", w: 1 }],
    games: ["tetris"]
  },
  {
    id: "logic-puzzle", name: "Logic puzzles", family: "puzzles", pack: "board-puzzle",
    line: "Rule-based puzzles on a grid or board",
    examples: ["Sudoku", "Picross", "Baba Is You", "Human Resource Machine", "The Witness"],
    words: [[/\bsudoku\b|picross|nonograms?|baba is you|human resource machine|the witness|minesweeper|spacechem|opus magnum|zachtronics|\blemmings\b|water sort|brain test|\bkakuro\b|\bkenken\b|stephen'?s sausage roll|snakebird|patrick'?s parabox|\bsokoban\b|\barranger\b|\bmonument valley\b(?! 2)/, 6], [/logic puzzles?|brain ?teasers?|\bbrain (training|games?)\b|programming puzzles?/, 5], [/\bpuzzles?\b/, 4], [/\blogic\b|push(ing)? (blocks|boxes|crates)|solve (each|every) (level|board)|\brules?\b/, 2], [/\bgrid\b|\bbrain\b/, 1]],
    sheet: "players=solo; sides=coop; view=fixed-screen; camera=fixed; session=minutes; win=rule; failure=none; save=checkpoint; world=run; saveRule=free; carry=knowledge+unlocks; difficulty=ladder; business=premium; time=turns; turnOrder=player-then-world; timeControl=none; worldShape=screen; worldMaking=handmade; activity=solve+deduce; control=pieces; movement=steps; enemies=none; health=none; growMax=no; powers=no; hazards=no; areas=no; things=no; items=none; money=none; making=none; growth=none; cards=no; characters=none; tasks=no; scoring=none; records=yes; rewards=none; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"win":"solved when the board follows every rule","failure":"nothing is lost; undo and try again","carry":"what you learn about the rules carries on","difficulty":"each puzzle a little harder than the last","time":"no clock; think as long as you like","worldMaking":"every puzzle is made by hand","control":"you move pieces or fill in squares","scoring":"no points; a puzzle is solved or not"},
    signals: [{ q: "carry", a: "knowledge", w: 2 }, { q: "scoring", a: "none", w: 1 }, { q: "time", a: "turns", w: 1 }, { q: "business", a: "energy", w: -1 }],
    games: []
  },
  {
    id: "word-game", name: "Word and typing games", family: "puzzles", pack: "board-puzzle",
    line: "Make, guess or type words",
    examples: ["Wordle", "Scrabble GO", "Epistory", "Typing of the Dead"],
    words: [[/\bwordle\b|scrabble|epistory|typing of the dead|words with friends|wordscapes|bookworm|\bboggle\b|crosswords?|word ?search|\bhangman\b|letterpress|spelling bee|typer shark|\bwordament\b/, 6], [/word (games?|puzzles?)|typing (games?|tutor)|spell(ing)? words|make words|\banagrams?\b/, 5], [/guess the word|five-letter|six (tries|guesses)|daily word|type (the )?words/, 3], [/\bletters?\b|\btyping\b|\bvocabulary\b|\bspelling\b/, 2], [/\bwords?\b/, 1]],
    sheet: "players=solo; sides=coop; view=fixed-screen; camera=fixed; session=minutes; win=rule; failure=none; save=anytime; world=run; carry=nothing; difficulty=ladder; business=premium; time=turns+real-world; turnOrder=player-then-world; timeControl=none; worldShape=screen; worldMaking=daily; activity=solve+deduce; control=pieces; movement=steps; enemies=none; health=none; powers=no; hazards=no; areas=no; things=no; items=none; money=none; making=none; growth=none; characters=none; tasks=daily; scoring=formula; records=yes; rewards=none; competitive=casual; groupShape=async; talking=chat; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"activity":"make, guess or type words","worldMaking":"a new puzzle every day","win":"find the word or fill the board","scoring":"points for longer or rarer words","groupShape":"take turns with friends whenever you like","records":"a streak of days in a row","control":"you place or type letters","tasks":"a daily puzzle to come back for"},
    signals: [{ q: "worldMaking", a: "daily", w: 2 }, { q: "groupShape", a: "async", w: 1 }, { q: "activity", a: "deduce", w: 1 }],
    games: ["wordle"]
  },
  {
    id: "physics-puzzle", name: "Physics puzzles", family: "puzzles", pack: "puzzle-adventure",
    line: "Aim, build or cut to solve with physics",
    examples: ["Angry Birds", "Cut the Rope", "Poly Bridge", "World of Goo"],
    words: [[/angry birds|cut the rope|poly bridge|world of goo|incredible machine|bridge constructor|crayon physics|where'?s my water|fantastic contraption|bad piggies|happy glass|\bbrain it on\b/, 6], [/physics puzzles?|physics-based puzzles?|bridge build(ing|er)|chain reactions?|rube goldberg|draw (a line|lines) to/, 5], [/\bslingshots?\b|\bcatapults?\b|knock (it |them )?(down|over)|\btopple\b|three stars/, 2], [/\bphysics\b/, 1]],
    sheet: "players=solo; sides=coop; view=side; camera=fixed; session=minutes; win=target; failure=room-restart; save=checkpoint; world=run; saveRule=free; carry=unlocks; difficulty=ladder; business=premium; time=realtime; timeControl=none; worldShape=levels; worldMaking=handmade; activity=solve+build+score; control=pieces; movement=physics; enemies=none; health=none; powers=no; hazards=yes; areas=yes; things=yes; spawn=fixed; items=none; money=build; making=none; placement=free; growth=none; characters=none; tasks=no; scoring=formula; records=yes; rewards=grade; vision=all; vehicles=no; days=none; crowd=dozens; scaling=none",
    why: {"movement":"everything falls, swings and bounces for real","activity":"aim, build or cut to reach the goal","win":"hit the target or get the thing to the goal","failure":"retry the level as many times as you like","rewards":"one to three stars for each level","money":"a budget of parts to build with","placement":"put pieces anywhere you like","view":"the whole level seen from the side"},
    signals: [{ q: "movement", a: "physics", w: 3 }, { q: "rewards", a: "grade", w: 1 }, { q: "view", a: "side", w: 1 }, { q: "view", a: "first-person", w: -1 }],
    games: []
  },
  {
    id: "puzzle-adventure", name: "First-person puzzle adventure", family: "puzzles", pack: "puzzle-adventure",
    line: "Explore and solve environment puzzles",
    examples: ["Portal 2", "The Talos Principle", "Myst", "Call of the Sea"],
    words: [[/\bportal ?[12]\b|^ portal $|portal (gun|game)|portal-like|like portal\b|talos principle|\bmyst\b|call of the sea|\briven\b|\bobduction\b|superliminal|the turing test|q\.?u\.?b\.?e\b|monument valley 2|antichamber|the pedestrian|\bviewfinder\b|the room (vr)|down in bermuda|the eyes of ara|the forgotten city/, 6], [/first[- ]person puzzles?|puzzle adventure|environmental puzzles?|environment puzzles?|puzzle chambers?|test chambers?/, 5], [/\bmechanisms?\b|\bchambers?\b|ancient (machines|ruins)/, 2], [/\bexplore\b/, 1]],
    sheet: "players=solo; sides=coop; view=first-person; camera=follow; session=run; win=finish; failure=checkpoint; save=checkpoint; world=save; saveRule=free; carry=knowledge+story; difficulty=fixed; business=premium; time=realtime; timeControl=none; worldShape=levels; worldMaking=handmade; activity=solve+explore; control=one; movement=character; enemies=none; health=one-hit; growMax=no; powers=no; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=carry; money=none; making=none; growth=none; characters=none; tasks=no; scoring=none; records=no; rewards=none; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"view":"seen through your own eyes","activity":"walk around and work out how a place works","things":"buttons, doors, beams and machines to use","items":"cubes and objects to pick up and carry","carry":"what you learn opens later puzzles","enemies":"nothing hunts you","failure":"a fall or trap sends you to the last checkpoint","worldShape":"chambers or areas, one after another"},
    signals: [{ q: "view", a: "first-person", w: 2 }, { q: "items", a: "carry", w: 1 }, { q: "worldShape", a: "scenes", w: -1 }],
    games: ["portal-2"]
  },
  {
    id: "puzzle-room", name: "Escape room and point-and-click", family: "puzzles", pack: "puzzle-adventure",
    line: "Find clues, combine items, open the way out",
    examples: ["Escape Academy", "The Room", "Monkey Island", "Agent A", "hidden-object games"],
    words: [[/escape academy|^ the room\b|the room (two|three|old sins|4)|monkey island|\bagent a\b|chuchel|\bzork\b|machinarium|samorost|broken sword|grim fandango|day of the tentacle|thimbleweed park|hidden folks|rusty lake|cube escape|doors paradox|escape simulator|\bunderground blossom\b/, 6], [/escape rooms?|point[- ]and[- ]click|hidden[- ]objects?|text adventures?|puzzle box(es)?/, 5], [/combine (items|objects)|inventory puzzles?|\bpadlocks?\b|locked (box|room|door)/, 2], [/\bclues?\b|\bescape\b/, 1]],
    sheet: "players=solo+online-small; sides=coop; view=fixed-screen; camera=fixed; session=run; win=finish; failure=none; save=checkpoint; world=save; saveRule=free; carry=story; difficulty=fixed; business=premium; time=narrative; timeControl=pause; worldShape=scenes; worldMaking=handmade; activity=solve+explore+deduce; control=one; movement=character; enemies=none; health=none; powers=no; hazards=no; areas=yes; things=yes; spawn=fixed; items=carry; money=none; making=none; growth=none; characters=talk; tasks=no; scoring=none; records=yes; rewards=none; groupShape=exact; talking=speech; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"worldShape":"a set of rooms or scenes you click around","items":"items to pick up, combine and use","things":"locks, drawers and hidden switches","failure":"you cannot die; you just keep looking","activity":"find clues and work out the way out","time":"the story moves on as you solve things","groupShape":"a fixed group solves the room together","records":"how long you took to escape"},
    signals: [{ q: "worldShape", a: "scenes", w: 3 }, { q: "view", a: "fixed-screen", w: 2 }, { q: "failure", a: "none", w: 1 }],
    games: []
  },
  /* Stories and mysteries */
  {
    id: "story-adventure", name: "Story adventure", family: "stories-mysteries", pack: "story-rpg",
    line: "Walk, look and choose; the story is the game",
    examples: ["Firewatch", "Detroit: Become Human", "Until Dawn", "Life is Strange", "Death Stranding"],
    words: [[/firewatch|detroit become human|until dawn|life is strange|death stranding|heavy rain|the walking dead|telltale|gone home|edith finch|oxenfree|stanley parable|dear esther|a short hike|1000xresist|the quarry|as dusk falls|beyond two souls|alba a wildlife|kentucky route zero/, 6], [/story[- ]driven|narrative (game|adventure)|interactive (story|drama|fiction|movie)|walking sim(ulator)?|story adventure|choices? (that )?matter|choose your own adventure/, 5], [/\bstor(y|ies)\b|\bcinematic\b|\bnarrative\b/, 3], [/\bchoices?\b|\bconsequences?\b|\bbranching\b|\bchapters?\b/, 1]],
    sheet: "players=solo; sides=coop; view=third-person; camera=follow; session=open; win=finish; failure=checkpoint; save=checkpoint; world=save; saveRule=limited; carry=story; difficulty=fixed; business=premium; time=narrative; timeControl=none; worldShape=scenes; worldMaking=handmade; activity=explore+talk+solve; control=one; movement=character; enemies=none; arrivals=placed; health=none; powers=no; hazards=no; areas=yes; things=yes; spawn=checkpoint; items=carry; money=none; making=none; growth=none; cards=no; characters=talk+bonds; tasks=yes; scoring=none; records=no; rewards=none; competitive=casual; voting=no; vision=all; vehicles=no; days=days+weather; crowd=few",
    why: {"win":"a story to see through to its end","worldShape":"a string of scenes and chapters","health":"no health bar; the story carries on","characters":"people whose feelings change with what you choose","carry":"your choices carry through the rest of the story","time":"time moves on with the story, not a clock","failure":"a slip takes you back to a recent checkpoint","activity":"walk, look at things and choose what to say"},
    signals: [{ q: "worldShape", a: "scenes", w: 2 }, { q: "view", a: "third-person", w: 1 }, { q: "characters", a: "checks", w: -2 }, { q: "activity", a: "fight", w: -2 }],
    games: []
  },
  {
    id: "story-rpg", name: "Story RPG", family: "stories-mysteries", pack: "story-rpg",
    line: "Dialogue and checks decide; few fights",
    examples: ["Disco Elysium", "Citizen Sleeper", "Undertale"],
    words: [[/disco elysium|citizen sleeper|undertale|deltarune|planescape|pentiment|roadwarden|sunless sea|torment tides|night in the woods|norco|pathologic/, 6], [/story rpg|narrative rpg|dialogue rpg|text rpg|talky rpg|rpg (with|without) (no |few )?(combat|fights)|skill checks?|dice rolls?/, 4], [/\bdialogue\b|\bdice\b|\bskills?\b|\bthoughts?\b/, 1], [/\brpg\b|role[- ]?playing/, 1]],
    sheet: "players=solo; sides=coop; view=isometric; camera=follow; session=open; win=finish+objectives; failure=reload; save=anytime; world=save; saveRule=free; carry=story+levels; difficulty=chosen; business=premium; time=narrative+turns; turnOrder=player-then-world; timeControl=none; worldShape=hub; worldMaking=handmade; activity=talk+deduce+explore; control=one; movement=character; enemies=townsfolk; arrivals=placed; health=resources; growMax=yes; powers=no; hits=chance; damageTypes=no; hazards=no; areas=yes; things=yes; spawn=checkpoint; items=carry+wear; money=shop+trade; making=none; growth=levels+pick; cards=no; characters=talk+checks+bonds; tasks=yes; scoring=none; records=no; rewards=none; vision=all; vehicles=no; days=days; crowd=few; enemyRespawn=never",
    why: {"characters":"talking is the main action; dice test your skills","hits":"a dice roll against your skill decides what happens","failure":"load a save if a choice goes badly","growth":"you pick new skills as you level up","health":"health and morale wear down from what happens","time":"time passes as you act and talk","enemies":"townsfolk with their own lives and secrets","win":"see the story through, solving the case or plot"},
    signals: [{ q: "characters", a: "checks", w: 3 }, { q: "hits", a: "chance", w: 2 }, { q: "activity", a: "fight", w: -2 }, { q: "activity", a: "talk", w: 1 }],
    games: ["disco-elysium", "undertale"]
  },
  {
    id: "visual-novel", name: "Visual novel / dating", family: "stories-mysteries", pack: "story-rpg",
    line: "Read, choose, build relationships",
    examples: ["Doki Doki Literature Club", "Ace Attorney", "Eternights"],
    words: [[/doki doki|ace attorney|phoenix wright|eternights|danganronpa|coffee talk|steins ?gate|choices stories you play|katawa shoujo|clannad|hatoful|zero escape|va-?11 hall-?a|hades ii romance|boyfriend dungeon|monster prom/, 6], [/visual novels?|dating sims?|\botome\b|\bvn\b|kinetic novel|romance sim/, 5], [/\bdating\b|\bromance\b|\bromantic\b|\banime\b|\bwaifu\b|\bdate (a|the|someone)\b/, 2], [/\bread(ing)?\b|\bendings?\b|\broutes?\b|\baffection\b/, 1]],
    sheet: "players=solo; sides=coop; view=fixed-screen; camera=fixed; session=open; win=finish; failure=reload; save=anytime; world=save; saveRule=free; carry=story+knowledge; difficulty=fixed; business=premium; time=narrative; timeControl=none; worldShape=branching; worldMaking=handmade; activity=talk; control=one; movement=steps; enemies=none; health=none; powers=no; hazards=no; areas=no; things=no; spawn=start; items=none; money=none; making=none; growth=none; cards=no; characters=talk+bonds; tasks=no; scoring=none; records=yes; rewards=none; competitive=casual; voting=no; vision=all; vehicles=no; days=days; crowd=few",
    why: {"view":"character pictures over a backdrop, with the text below","worldShape":"the story splits into routes and endings","characters":"characters who grow closer as you choose your words","failure":"a bad ending sends you back to an earlier save","carry":"what you learned on one route helps on the next","records":"a gallery of the endings and scenes you have seen","activity":"mostly reading and picking what to say"},
    signals: [{ q: "view", a: "fixed-screen", w: 3 }, { q: "characters", a: "bonds", w: 2 }, { q: "worldShape", a: "branching", w: 1 }, { q: "activity", a: "fight", w: -2 }],
    games: []
  },
  {
    id: "detective", name: "Detective", family: "stories-mysteries", pack: "puzzle-adventure",
    line: "Gather evidence and work out what happened",
    examples: ["Return of the Obra Dinn", "Her Story", "L.A. Noire", "Golden Idol"],
    words: [[/obra dinn|her story|\bnoire\b|golden idol|hotel dusk|telling lies|strange horticulture|shadows of doubt|paradise killer|sherlock|immortality|duskwood|eternal threads|chinatown detective|the roottrees are dead|murder by numbers/, 6], [/\bdetectives?\b|\bwhodunn?its?\b|\binvestigat\w*|solve (a|the) (crime|murder|case|mystery)|crime scene investigat/, 5], [/\bclues?\b|\bevidence\b|\bsuspects?\b|\bmyster(y|ies)\b|\bmurders?\b|\bcrimes?\b|\bwitness(es)?\b/, 3], [/\bdeduc\w*|\bcases?\b|\binterrogat\w*|\bnotebook\b/, 1]],
    sheet: "players=solo; sides=coop; view=first-person; camera=free; session=open; win=finish+objectives; failure=none; save=anytime; world=save; saveRule=free; carry=knowledge+story; difficulty=fixed; business=premium; time=narrative; timeControl=none; worldShape=scenes; worldMaking=handmade; activity=deduce+explore+talk; control=one; movement=character; enemies=none; health=none; powers=no; hazards=no; areas=yes; things=yes; spawn=start; items=carry; money=none; making=none; growth=none; cards=no; characters=talk+checks; tasks=yes; scoring=objectives; records=yes; rewards=grade; competitive=casual; voting=no; vision=all; vehicles=no; days=none; crowd=few",
    why: {"activity":"gather clues and work out what really happened","failure":"a wrong answer costs nothing; think again","carry":"what you have worked out stays in your notebook","characters":"witnesses and suspects to question","scoring":"each fact you get right is confirmed","rewards":"a grade for how much of the case you solved","worldShape":"a few scenes and records to search closely"},
    signals: [{ q: "activity", a: "deduce", w: 3 }, { q: "carry", a: "knowledge", w: 1 }, { q: "characters", a: "checks", w: 1 }],
    games: []
  },
  /* Scary games */
  {
    id: "horror-stealth", name: "Survival horror", family: "scary-games", pack: "horror-stealth",
    line: "Alone, few resources, hide or fight to survive",
    examples: ["Resident Evil 4", "Silent Hill 2", "Alan Wake II", "Outlast", "Amnesia"],
    words: [[/resident evil|silent hill|alan wake|outlast|amnesia|dead space|darkwood|alien isolation|the evil within|signalis|\bsoma\b|fatal frame|the callisto protocol|layers of fear/, 6], [/\bhorror\b/, 4], [/survival horror|psychological horror/, 2], [/\bscary\b|\bspooky\b|\bcreepy\b|\bterrif\w*|\bhaunted\b|\bzombies?\b|\bmonsters?\b|\bnightmares?\b/, 2], [/alan wake (ii|2)|\bsilent hill 2\b/, 2], [/\bammo\b|\bsafe rooms?\b|\bstealth\b|\bdark(ness)?\b|\bflashlight\b/, 1]],
    sheet: "players=solo; sides=coop; view=third-person; camera=follow; session=run; win=finish; failure=checkpoint; save=checkpoint; world=save; saveRule=limited; carry=knowledge; difficulty=chosen; business=premium; time=realtime; timeControl=none; worldShape=connected; worldMaking=handmade; activity=survive+explore+sneak; control=one; movement=character; enemies=senses+chase; arrivals=placed+encounters+bosses; health=health; growMax=no; powers=no; hits=hitscan; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=slots+pickups; money=none; making=craft; growth=gear; characters=talk; tasks=yes; scoring=none; records=no; rewards=none; vision=fog; vehicles=no; days=none; crowd=few; enemyRespawn=never; scaling=none",
    why: {"enemies":"monsters that listen, then hunt you down","items":"little room to carry, and ammo is scarce","vision":"you only see what your light reaches","health":"you can only take a few hits","areas":"safe rooms where nothing can reach you","failure":"you restart at the last save point","worldShape":"rooms and corridors that loop back on each other","making":"mix herbs and powder into medicine and ammo"},
    signals: [{ q: "players", a: "solo", w: 2 }, { q: "items", a: "slots", w: 1 }, { q: "arrivals", a: "bosses", w: 1 }, { q: "sides", a: "asymmetric", w: -2 }],
    games: []
  },
  {
    id: "coop-horror", name: "Co-op horror", family: "scary-games", pack: "horror-stealth",
    line: "Friends against ghosts or monsters, often to earn money",
    examples: ["Phasmophobia", "Lethal Company", "R.E.P.O.", "Content Warning"],
    words: [[/phasmophobia|lethal company|\br e p o\b|\brepo\b|content warning|\bdevour\b|demonologist|ghost watchers|outlast trials|labyrinthine|the mimic|in silence/, 6], [/co-?op horror|horror (game )?with (my )?friends|scary game with (my )?friends|ghost hunt(ing|ers?)?|hunt(ing)? (for )?ghosts/, 5], [/\bco-?op\b|\bcoop\b|\bwith (my )?friends\b|\bsquad\b|proximity (voice|chat)/, 2], [/\bghosts?\b|\bparanormal\b|\bscrap\b|\bquotas?\b|\bemf\b/, 2]],
    sheet: "players=online-small; sides=coop; view=first-person; camera=follow; session=match; win=objectives+rule; failure=out; save=scores; world=match; carry=upgrades+unlocks; difficulty=chosen; business=premium; time=realtime; timeControl=none; worldShape=arena; worldMaking=shuffled; activity=survive+deduce+collect; control=one; movement=character; enemies=senses+chase+director; arrivals=encounters; health=health; growMax=no; powers=no; hits=melee; hazards=yes; areas=yes; things=yes; spawn=start; items=slots+carry; money=shop; making=none; growth=gear; characters=none; tasks=yes; scoring=collecting; records=no; rewards=formula; groupShape=parties; private=yes; talking=proximity+speech; voting=no; vision=fog; vehicles=no; days=none; crowd=few; enemyRespawn=timed; scaling=none",
    why: {"sides":"everyone works together against the thing in the dark","talking":"you only hear friends who are close by","failure":"die and you watch until the job ends","money":"pay from each job buys better gear","rewards":"pay worked out from what you bring back","enemies":"monsters that react to noise and grow bolder","worldMaking":"the site is shuffled for every job","tasks":"a job to do, like meeting a quota or naming the ghost"},
    signals: [{ q: "players", a: "online-small", w: 2 }, { q: "sides", a: "coop", w: 2 }, { q: "talking", a: "proximity", w: 2 }, { q: "money", a: "shop", w: 1 }],
    games: ["phasmophobia"]
  },
  {
    id: "asym-horror", name: "One hunter against survivors", family: "scary-games", pack: "horror-stealth",
    line: "One player hunts, the rest escape",
    examples: ["Dead by Daylight", "Evil Dead: The Game", "Friday the 13th"],
    words: [[/dead by daylight|\bdbd\b|evil dead|friday the 13th|identity v|flee the facility|\bpiggy\b|texas chain ?saw|killer klowns|evolve stage|the last caretaker/, 6], [/asymmetric(al)? (horror|multiplayer)|\b1 ?v ?4\b|\b4 ?v ?1\b|one (vs|versus|against) (four|4|many|everyone)|killer (vs|versus|against|and) survivors?|one (player|killer) hunts/, 5], [/\bkillers?\b|\bsurvivors\b|\bhooks?\b|\bgenerators?\b|\basymmetric\w*/, 2]],
    sheet: "players=online-small; sides=asymmetric; view=third-person; camera=follow; session=match; win=sides; failure=knocked; save=server; world=match; carry=unlocks+levels; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=arena; worldMaking=shuffled; activity=survive+fight+sneak; control=one; movement=character; enemies=none; health=health; growMax=no; powers=yes; hits=melee; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=random; items=pickups+slots; money=none; making=none; growth=none; characters=none; tasks=yes; scoring=objectives; records=yes; rewards=formula; matchStructure=single; competitive=both; groupShape=parties; talking=pings; voting=no; vision=fog; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"sides":"one player hunts; the rest try to get away","win":"survivors escape, or the hunter catches them","failure":"a downed survivor can be picked up by a friend","tasks":"survivors fix generators to open the exit gates","powers":"the hunter has a special power with a wait","vision":"survivors see little; the hunter has to search","rewards":"points worked out from how you played"},
    signals: [{ q: "sides", a: "asymmetric", w: 3 }, { q: "competitive", a: "both", w: 1 }, { q: "players", a: "solo", w: -2 }],
    games: ["dead-by-daylight"]
  },
  {
    id: "horror-escape", name: "Horror chase and escape", family: "scary-games", pack: "horror-stealth",
    line: "Run through rooms, hide from a chaser, get out",
    examples: ["Doors (Roblox)", "Granny", "Poppy Playtime", "Five Nights at Freddy's"],
    words: [[/\bdoors roblox\b|\broblox doors\b|\bgranny\b|poppy playtime|five nights|\bfnaf\b|\bbaldi|slender|\bevade\b|clock tower|bad cheese|dreamcore|garten of banban|hello neighbou?r|ice scream|rainbow friends|the backrooms|\bbackrooms\b/, 6], [/horror escape|escape (the|a|from the) (monster|house|killer|creature|school)|chased (by|through)|chases? you|jump ?scares?|run and hide/, 5], [/\bhid(e|ing)\b|\bclosets?\b|\blockers?\b|\bunder the bed\b/, 2], [/\bchase[ds]?\b|\bchasers?\b|\bescape\b|\bget out\b/, 2], [/\banimatronics?\b|security cameras?|\bnight shift\b/, 3], [/\bdoors\b/, 1]],
    sheet: "players=solo+online-small; sides=coop; view=first-person; camera=follow; session=run; win=finish; failure=checkpoint; save=checkpoint; world=run; carry=unlocks; difficulty=modes; business=cosmetics; time=realtime; timeControl=none; worldShape=levels; worldMaking=handmade; activity=survive+sneak+solve; control=one; movement=character; enemies=chase+senses; arrivals=encounters; health=one-hit; growMax=no; powers=no; hits=melee; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=carry+pickups; money=none; making=none; growth=none; characters=none; tasks=yes; scoring=none; records=yes; rewards=none; groupShape=drop-in; talking=chat; vision=fog; vehicles=no; days=none; crowd=few; enemyRespawn=on-return; scaling=none",
    why: {"health":"one touch from the chaser and you are caught","enemies":"a chaser that hears you and comes running","areas":"closets and lockers to hide in","failure":"caught? start again from the last room","activity":"run, hide and solve small puzzles to get out","win":"get out alive","records":"how far you got and how fast"},
    signals: [{ q: "health", a: "one-hit", w: 2 }, { q: "enemies", a: "chase", w: 2 }, { q: "session", a: "run", w: 1 }, { q: "items", a: "slots", w: -1 }],
    games: []
  },
  /* Survive and craft */
  {
    id: "survival-craft", name: "Survival crafting", family: "survive-craft", pack: "build-sandbox",
    line: "Gather, craft, build a base, stay alive; co-op or PvP servers",
    examples: ["Rust", "ARK", "Valheim", "Don't Starve Together", "Grounded 2", "Project Zomboid", "Palworld"],
    words: [[/\brust\b|\bark\b|valheim|don't starve|\bgrounded\b|project zomboid|palworld|\bdayz\b|subnautica|the long dark|\braft\b|lego fortnite|99 nights|a dusty trip|sons of the forest|7 days to die|conan exiles|enshrouded|v rising|green hell|once human|icarus/, 6], [/\bsurvival\b/, 4], [/survival craft\w*|crafting survival|survive and craft|craft and survive/, 3], [/\bhunger\b|\bthirst\b|\bstarv\w*|\bgather(ing)?\b|base building|\braid(s|ing)?\b|\bwipes?\b/, 2], [/\bcraft(ing)?\b/, 2], [/\bdinosaurs?\b|\btam(e|ing)\b|\bwilderness\b|\bstranded\b|\bisland\b|\bshelter\b/, 1]],
    sheet: "players=solo+online-small+online-large; sides=coop; view=first-person; camera=follow; session=open; win=none; failure=respawn; save=anytime; world=save; saveRule=free; carry=base; difficulty=chosen; business=premium; time=realtime; timeControl=none; worldShape=open; worldMaking=generated-once; activity=survive+build+collect; control=one; movement=character; enemies=chase+senses; arrivals=encounters+waves; health=needs; growMax=yes; powers=no; hits=melee; damageTypes=no; hazards=yes; areas=yes; things=yes; spawn=random; items=slots+wear+pickups; money=none; making=craft+research; placement=free; growth=gear+levels; characters=none; tasks=no; scoring=none; records=no; rewards=none; groupShape=host-world; talking=proximity+chat; vision=all; vehicles=no; days=days+weather+seasons; crowd=few; enemyRespawn=timed; scaling=none",
    why: {"health":"hunger, thirst and health to keep topped up","making":"craft tools and unlock better recipes","failure":"die and you respawn, leaving your pack behind","placement":"build your base anywhere","days":"nights are dangerous and the weather bites","groupShape":"one player hosts the world and friends join","worldShape":"a big open map to roam","win":"no winning; you last as long as you can"},
    signals: [{ q: "health", a: "needs", w: 3 }, { q: "worldShape", a: "blocks", w: -2 }, { q: "making", a: "flows", w: -2 }, { q: "enemies", a: "chase", w: 1 }],
    games: []
  },
  {
    id: "build-sandbox", name: "Block sandbox", family: "survive-craft", pack: "build-sandbox",
    line: "A world of blocks to dig, build and explore",
    examples: ["Minecraft", "Terraria", "Roblox building games"],
    words: [[/minecraft|terraria|starbound|roblox building|\bhytale\b|core keeper|dragon quest builders|vintage story|\bminetest\b|\bluanti\b|\bcraftopia\b/, 6], [/block (world|sandbox|building)|world of blocks|\bvoxels?\b|\bblocky\b|dig and build|mine and build|mining and building|creative mode/, 4], [/\bsandbox\b/, 3], [/\bblocks?\b/, 2], [/\bdig(ging)?\b|\bmin(e|ing)\b|\bcaves?\b|\bbuild(ing)? anything\b/, 1]],
    sheet: "players=solo+online-small; sides=coop; view=first-person; camera=follow; session=open; win=none; failure=respawn; save=anytime; world=save; saveRule=free; carry=base+unlocks; difficulty=modes; business=premium; time=realtime; timeControl=none; worldShape=blocks; worldMaking=generated-once; activity=build+survive+explore; control=one; movement=character; enemies=chase; arrivals=waves+bosses; health=health; growMax=yes; powers=no; hits=melee; damageTypes=no; hazards=yes; areas=no; things=yes; spawn=start; items=slots+pickups+wear; money=none; making=craft+machines; placement=free; growth=gear; characters=none; tasks=no; scoring=none; records=no; rewards=none; groupShape=host-world; talking=chat; vehicles=no; days=days+weather; crowd=few; enemyRespawn=timed; scaling=none",
    why: {"worldShape":"a world made of blocks you can dig and place","worldMaking":"the world is generated once and kept","making":"craft what you need, even simple machines","placement":"build anywhere, one block at a time","failure":"you come back at your bed after dying","days":"day and night; monsters come out in the dark","win":"no winning; you make your own goals","difficulty":"pick a mode, from creative to hardcore"},
    signals: [{ q: "worldShape", a: "blocks", w: 3 }, { q: "placement", a: "free", w: 1 }, { q: "making", a: "flows", w: -2 }],
    games: ["minecraft"]
  },
  {
    id: "physics-sandbox", name: "Physics sandbox", family: "survive-craft", pack: "build-sandbox",
    line: "Toys and tools to mess about with physics",
    examples: ["Garry's Mod", "BeamNG.drive", "Teardown", "People Playground"],
    words: [[/garry'?s mod|\bgmod\b|beamng|teardown|people playground|powder toy|besiege|kerbal|blade (and|&)? sorcery|build a boat|car crushers|goat simulator|totally accurate|trailmakers|from the depths|instruments of destruction/, 6], [/physics (sandbox|playground|toys?|game)|destructi(on|ble) sandbox|crash physics|soft[- ]?body|mess (about|around) with physics/, 5], [/\bphysics\b/, 2], [/\bdestruct\w*|\bragdolls?\b|\bexplosions?\b|\bcontraptions?\b|\bcrash(es|ing)?\b|\bsmash(ing)?\b/, 2], [/\bsandbox\b|\btoys?\b|\bexperiment\w*/, 1]],
    sheet: "players=solo+online-small; sides=coop; view=third-person; camera=free; session=open; win=none; failure=respawn; save=anytime; world=save; saveRule=free; carry=unlocks; difficulty=fixed; business=premium; time=realtime; timeControl=pause; worldShape=arena; worldMaking=handmade; activity=build+explore; control=one; movement=physics; enemies=none; health=health; growMax=no; powers=no; hits=projectile; hazards=yes; areas=no; things=yes; spawn=start; items=slots; money=none; making=machines; placement=attach; growth=none; characters=none; tasks=no; scoring=none; records=no; rewards=none; competitive=casual; groupShape=host-world; talking=chat; vehicles=yes; days=none; crowd=dozens; scaling=none",
    why: {"activity":"mess about with tools and see what physics does","movement":"everything moves by real physics, crashes too","placement":"bolt parts onto each other to make machines","win":"no goal; the fun is in playing with it","timeControl":"pause or slow time to watch the wreck","vehicles":"cars and contraptions to drive and smash","making":"build machines that move on their own"},
    signals: [{ q: "movement", a: "physics", w: 3 }, { q: "making", a: "machines", w: 2 }, { q: "health", a: "needs", w: -2 }, { q: "worldShape", a: "blocks", w: -1 }],
    games: ["kerbal-space-program"]
  },
  {
    id: "automation", name: "Factory and automation", family: "survive-craft", pack: "build-sandbox",
    line: "Build production lines that run themselves",
    examples: ["Factorio", "Satisfactory", "Shapez"],
    words: [[/factorio|satisfactory|shapez|dyson sphere|mindustry|captain of industry|techtonica|foundry|infinifactory|opus magnum|builderment|\bplanet crafter\b/, 6], [/factory (game|builder|building|sim\w*)|\bautomation\b|\bautomate\b|production lines?|conveyor belts?|assembly lines?|supply chains?/, 5], [/\bfactor(y|ies)\b/, 2], [/\bconveyors?\b|\bbelts?\b|\bmachines?\b|\bores?\b|\bsmelt\w*|\bthroughput\b/, 1]],
    sheet: "players=solo+online-small; sides=coop; view=top-down; camera=free; session=open; win=objectives; failure=respawn; save=anytime; world=save; saveRule=free; carry=nothing; difficulty=chosen; business=premium; time=realtime; timeControl=none; worldShape=tiles; worldMaking=generated-once; activity=build+manage+defend; control=one; movement=character; enemies=chase; arrivals=waves; health=health; growMax=no; powers=no; hits=projectile; hazards=no; areas=no; things=yes; spawn=start; items=slots; money=none; making=machines+flows+research; placement=grid; growth=unlock-moves; characters=none; tasks=yes; scoring=none; records=yes; rewards=none; groupShape=host-world; talking=chat; vehicles=yes; days=days; crowd=thousands; enemyRespawn=timed; scaling=none",
    why: {"making":"machines and belts pass items from step to step","placement":"buildings snap to a grid","win":"finish the final project, like launching a rocket","growth":"research unlocks new machines","crowd":"thousands of items moving on belts at once","activity":"build lines that keep running on their own","arrivals":"pollution draws attacks you must defend against"},
    signals: [{ q: "making", a: "flows", w: 3 }, { q: "crowd", a: "thousands", w: 2 }, { q: "placement", a: "grid", w: 1 }, { q: "health", a: "needs", w: -1 }],
    games: ["factorio"]
  },
  /* Life and simulators */
  {
    id: "life-sim", name: "Farming and cosy life", family: "life-simulators", pack: "life-sim",
    line: "Farm, befriend villagers, a day at a time",
    examples: ["Stardew Valley", "Animal Crossing", "Cozy Grove", "Fantasy Life i", "Farm Together 2"],
    words: [[/stardew|animal crossing|cozy grove|fantasy life|farm together|harvest moon|story of seasons|hello kitty island|my time at|sun haven|coral island|dreamlight valley|rune factory|palia|spiritfarer|fields of mistria|wylde flowers/, 6], [/\blife sim\b|farming (sim|game|rpg)\b|farm life|cos(y|ie) (game|life|farm\w*)|coz(y|ie) (game|life|farm\w*)/, 5], [/\bfarm(s|ing|er)?\b|\bcrops?\b|\bharvest\w*/, 3], [/\bcos(y|ie)\b|\bcoz(y|ie)\b|\bwholesome\b/, 3], [/\bvillagers?\b|\bvillage\b|\bseasons?\b|\bneighbou?rs?\b|\brelax(ing)?\b|\bchill\b/, 1]],
    sheet: "players=solo+online-small; sides=coop; view=top-down; camera=follow; session=open; win=none; failure=none; save=end-of-day; world=save; saveRule=free; carry=base+unlocks; difficulty=fixed; business=premium; time=calendar; timeControl=none; worldShape=tiles; worldMaking=handmade; activity=manage+build+collect; control=one; movement=character; enemies=townsfolk; arrivals=placed; health=resources; growMax=yes; powers=no; hits=melee; hazards=no; areas=yes; things=yes; spawn=start; items=pickups+slots; money=shop+trade; making=craft; placement=plots; growth=levels; characters=bonds+talk; tasks=daily; scoring=none; records=no; rewards=none; groupShape=host-world; talking=chat; vehicles=no; days=days+seasons+weather; crowd=few",
    why: {"win":"no winning; you keep a place growing","failure":"nothing is lost when something goes wrong","save":"saved at the end of each day","time":"days and seasons pass","tasks":"daily jobs and requests from neighbours","characters":"villagers to befriend, and even marry","health":"an energy bar that runs down through the day","placement":"plots for crops and buildings"},
    signals: [{ q: "placement", a: "plots", w: 2 }, { q: "days", a: "seasons", w: 2 }, { q: "characters", a: "bonds", w: 1 }, { q: "control", a: "household", w: -2 }],
    games: ["stardew-valley", "animal-crossing-nh"]
  },
  {
    id: "household-sim", name: "Household / people sim", family: "life-simulators", pack: "life-sim",
    line: "Run people's lives, homes and relationships",
    examples: ["The Sims 4", "Tomodachi Life", "Inzoi"],
    words: [[/the sims|\bsims ?[1-4]\b|tomodachi|\binzoi\b|paralives|life by you|bitlife|\bmiitopia\b/, 6], [/people sim\w*|life simulator|family sim\w*|household sim\w*|dollhouse|(run|control) (their|people'?s|a family'?s) lives/, 5], [/\bfamil(y|ies)\b|\bhouseholds?\b|\bcareers?\b|\brelationships?\b/, 2], [/build (a |their |your )?(dream )?(house|home)|\bneeds\b|\bhousemates?\b/, 2]],
    sheet: "players=solo; sides=coop; view=isometric; camera=free; session=open; win=none; failure=none; save=anytime; world=save; saveRule=free; carry=base; difficulty=fixed; business=premium; time=calendar+realtime; timeControl=speeds; worldShape=tiles; worldMaking=handmade; activity=manage+build+talk; control=household; movement=character; enemies=townsfolk; arrivals=placed; health=needs; growMax=no; powers=no; hazards=no; areas=yes; things=yes; spawn=start; items=carry; money=shop+build; making=none; placement=furniture; growth=levels; characters=talk+bonds; tasks=yes; scoring=none; records=no; rewards=none; vision=all; vehicles=no; days=days+seasons+weather; crowd=dozens",
    why: {"control":"you run a whole household, not one hero","health":"needs like hunger, sleep and fun to keep up","placement":"build homes and place the furniture","timeControl":"pause, or speed time up","characters":"relationships grow as people talk","growth":"skills and careers rise over time","win":"no winning; lives just carry on"},
    signals: [{ q: "control", a: "household", w: 3 }, { q: "health", a: "needs", w: 2 }, { q: "placement", a: "furniture", w: 1 }, { q: "timeControl", a: "speeds", w: 1 }],
    games: ["the-sims-4"]
  },
  {
    id: "job-sim", name: "Job simulator", family: "life-simulators", pack: "life-sim",
    line: "Do a real job well: repair, clean, serve, dispatch",
    examples: ["Car Mechanic Simulator", "PowerWash Simulator", "Crime Scene Cleaner", "911 Operator", "House Flipper"],
    words: [[/car mechanic|power ?wash|crime scene cleaner|911 operator|house flipper|job simulator|gas station sim\w*|supermarket sim\w*|electrician sim\w*|viscera cleanup|lawn mowing|cooking simulator|tavern manager/, 6], [/\bsim(ulator)?s?\b/, 4], [/job sim\w*|work sim\w*|do (a|the|my|your) job|real jobs?|everyday jobs?/, 4], [/\brepair(ing|s)?\b|\bclean(ing|er|s)?\b|\bfix(ing)?\b|\bdispatch\w*|stock(ing)? shelves|\brenovat\w*|\bmechanic\b|\bcustomers?\b/, 2]],
    sheet: "players=solo; sides=coop; view=first-person; camera=follow; session=open; win=objectives; failure=none; save=end-of-day; world=save; saveRule=free; carry=upgrades+unlocks; difficulty=fixed; business=premium; time=realtime; timeControl=none; worldShape=hub; worldMaking=handmade; activity=solve+manage+build; control=one; movement=character; enemies=none; health=none; powers=no; hazards=no; areas=yes; things=yes; spawn=start; items=carry+slots; money=shop+build; making=none; placement=furniture; growth=gear+levels; characters=none; tasks=yes; scoring=objectives; records=yes; rewards=grade; competitive=casual; vehicles=no; days=days; crowd=few",
    why: {"tasks":"a list of jobs, taken one order at a time","money":"pay from each job buys better tools","rewards":"each job is graded on how well you did it","failure":"a botched job costs money, not your life","activity":"careful, satisfying work with real tools","save":"saved at the end of each work day","worldShape":"a workshop or shop you return to between jobs"},
    signals: [{ q: "rewards", a: "grade", w: 2 }, { q: "view", a: "first-person", w: 1 }, { q: "characters", a: "bonds", w: -2 }, { q: "placement", a: "plots", w: -1 }],
    games: []
  },
  {
    id: "vehicle-sim", name: "Driving and flight sim", family: "life-simulators", pack: "racing",
    line: "Drive or fly a real vehicle carefully",
    examples: ["Euro Truck Simulator 2", "Bus Simulator", "Microsoft Flight Simulator", "Farming Simulator"],
    words: [[/euro truck|american truck|truck sim\w*|bus sim\w*|flight sim\w*|microsoft flight|farming simulator|car parking multiplayer|train sim\w*|city car driving|my summer car|x-?plane|\bomsi\b|snowrunner|mudrunner|ship sim\w*|dcs world|jalopy/, 6], [/driving sim\w*|realistic (driving|flying|flight)|deliver(ing)? cargo|haul(ing)? cargo|\bairliners?\b|\bcockpit\b/, 5], [/\btrucks?\b|\bbus(es)?\b|\btrains?\b|\bplanes?\b|\baircraft\b|\btractors?\b|\bpilots?\b|\blorr(y|ies)\b/, 2], [/\bdriv(e|ing)\b|\bfly(ing)?\b|\broutes?\b|\bdeliver\w*|\bparking\b/, 1]],
    sheet: "players=solo+online-small; sides=coop; view=first-person; camera=follow; session=open; win=objectives; failure=respawn; save=anytime; world=save; saveRule=free; carry=upgrades; difficulty=assist; business=premium; time=realtime; timeControl=warp; worldShape=open; worldMaking=handmade; activity=explore+manage; control=vehicle; movement=physics; enemies=townsfolk; arrivals=placed; health=resources; growMax=no; powers=no; hazards=yes; areas=yes; things=yes; spawn=fixed; items=none; money=shop+trade; making=none; growth=gear; characters=none; tasks=yes; scoring=formula; records=yes; rewards=formula; competitive=casual; groupShape=drop-in; talking=chat; vehicles=yes; days=days+weather; crowd=dozens",
    why: {"control":"you drive or fly one real vehicle","movement":"careful, real-world handling","tasks":"deliveries and routes to finish","failure":"a crash costs money and time, not a life","rewards":"pay worked out from time, damage and care","health":"fuel and tiredness to watch","days":"day, night and weather change the drive","timeControl":"skip time on long trips"},
    signals: [{ q: "win", a: "race", w: -3 }, { q: "tasks", a: "yes", w: 2 }, { q: "scoring", a: "places", w: -2 }, { q: "worldShape", a: "open", w: 1 }],
    games: []
  },
  {
    id: "space-sim", name: "Space flight and trade", family: "life-simulators", pack: "shared-world",
    line: "Fly a ship, trade, fight and explore space",
    examples: ["Elite Dangerous", "No Man's Sky", "EVE Online", "Star Citizen"],
    words: [[/elite dangerous|no man'?s sky|eve online|star citizen|everspace|x4 foundations|\bfreelancer\b|starfield|sid meier'?s pirates|avorion|starsector|elite frontier|space engineers/, 6], [/space (sim\w*|flight|trading|trader|exploration|combat sim\w*)|\bspaceships?\b|\bstarships?\b|\bspace ?ships?\b/, 5], [/\bspace\b|\bgalax(y|ies)\b|\bplanets?\b|\bstar systems?\b/, 2], [/\bships?\b|\btrad(e|ing)\b|\bdocking\b|\bwarp\b|\basteroids?\b|\bpirates?\b/, 1]],
    sheet: "players=solo+massive; sides=crews; view=first-person; camera=follow; session=open; win=none; failure=respawn; save=server; world=shared; carry=upgrades; difficulty=fixed; business=premium; time=realtime; timeControl=warp; worldShape=open; worldMaking=generated; activity=explore+fight+collect; control=vehicle; movement=physics; enemies=rivals; arrivals=encounters; health=health; growMax=yes; powers=no; hits=projectile; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=checkpoint; items=slots; money=shop+trade; making=craft; growth=gear; characters=talk; tasks=yes; scoring=none; records=no; rewards=none; competitive=casual; groupShape=parties; talking=chat; vehicles=yes; days=none; crowd=dozens; enemyRespawn=timed",
    why: {"control":"you fly your own ship","money":"buy low and sell high between stations","worldMaking":"a huge generated galaxy","areas":"stations where you can dock safely","failure":"lose your ship and wake at the last station","growth":"better ships and parts","timeControl":"jump between stars to skip the long trip","damageTypes":"shields and hull take hits differently"},
    signals: [{ q: "control", a: "vehicle", w: 3 }, { q: "money", a: "trade", w: 2 }, { q: "vehicles", a: "yes", w: 1 }],
    games: []
  },
  {
    id: "pet-sim", name: "Pet and creature care", family: "life-simulators", pack: "life-sim",
    line: "Look after, raise and show pets",
    examples: ["Nintendogs", "Adopt Me!", "Tamagotchi"],
    words: [[/nintendogs|adopt me|tamagotchi|neopets|\bpetz\b|\bcatz\b|\bdogz\b|\bpou\b|talking tom|my horse|\bkinderdogs\b/, 6], [/virtual pets?|pet (care|shop|sim\b|game)|(look after|care for|raise|adopt) (a |your |some )?(pets?|pupp(y|ies)|kittens?|dogs?|cats?)/, 5], [/\bpets?\b|\bpupp(y|ies)\b|\bkittens?\b|\bdogs?\b|\bcats?\b|\bhamsters?\b/, 3], [/\bfeed(ing)?\b|\bgroom\w*|\bwalk(ing)? the dog\b|\bhatch\w*|\btricks\b/, 1]],
    sheet: "players=solo+online-small; sides=social; view=third-person; camera=follow; session=minutes; win=none; failure=none; save=anytime; world=save; saveRule=free; carry=base+unlocks; difficulty=fixed; business=cosmetics; time=real-world+realtime; timeControl=none; worldShape=hub; worldMaking=handmade; activity=collect+manage; control=one; movement=character; enemies=none; health=needs; growMax=no; powers=no; hazards=no; areas=yes; things=yes; spawn=start; items=carry+wear; money=shop+trade; making=none; placement=furniture; growth=levels; characters=bonds; tasks=daily; scoring=none; records=no; rewards=none; groupShape=drop-in; talking=chat; vehicles=no; days=days; crowd=dozens",
    why: {"health":"pets get hungry, dirty and bored","time":"pets carry on living while you are away","characters":"your pet grows fond of you","tasks":"daily care like feeding and walks","growth":"pets grow up and learn tricks","money":"trade pets, and buy food and toys","session":"short visits, a few times a day"},
    signals: [{ q: "health", a: "needs", w: 2 }, { q: "time", a: "real-world", w: 2 }, { q: "placement", a: "plots", w: -1 }, { q: "control", a: "household", w: -1 }],
    games: []
  },
  {
    id: "raising-sim", name: "Raising / training sim", family: "life-simulators", pack: "life-sim",
    line: "Train a character over time, then compete",
    examples: ["Uma Musume Pretty Derby", "Princess Maker", "Monster Rancher"],
    words: [[/uma musume|princess maker|monster rancher|idol ?master|tokimeki|long live the queen|gakuen idolmaster|digimon world/, 6], [/raising sim\w*|training sim\w*|raise (a|your) (daughter|idol|horse|racehorse|monster|champion)|train (a|your) (horse|racehorse|idol|monster|champion)/, 5], [/\bidols?\b|\bracehorses?\b|\btraining\b|\bschedul\w*|\braising\b/, 2]],
    sheet: "players=solo; sides=coop; view=fixed-screen; camera=fixed; session=run; win=target; failure=none; save=anytime; world=run; saveRule=free; carry=unlocks+knowledge; difficulty=fixed; business=premium; time=calendar+turns; turnOrder=player-then-world; timeControl=none; worldShape=screen; worldMaking=handmade; activity=manage+talk; control=one; movement=steps; enemies=rivals; arrivals=placed; health=resources; growMax=yes; powers=no; hits=chance; hazards=no; areas=no; things=no; spawn=start; items=wear; money=shop; making=none; growth=levels; characters=bonds+talk; tasks=yes; scoring=formula; records=yes; rewards=grade; matchStructure=cup; vehicles=no; days=seasons; crowd=few",
    why: {"time":"a calendar of weeks; each week you pick one activity","growth":"stats rise from what you train","health":"stamina runs low if you push too hard","win":"compete at the big event at the end","rewards":"a grade for how your trainee turned out","carry":"a new trainee starts with what you learned","matchStructure":"races or contests grouped into a season"},
    signals: [{ q: "time", a: "turns", w: 2 }, { q: "rewards", a: "grade", w: 2 }, { q: "worldShape", a: "screen", w: 1 }],
    games: []
  },
  {
    id: "cozy-decorate", name: "Decorate and tidy", family: "life-simulators", pack: "puzzle-adventure",
    line: "Unpack, arrange and decorate spaces",
    examples: ["Unpacking", "A Little to the Left", "Calico", "Minami Lane"],
    words: [[/\bunpacking\b|a little to the left|\bcalico\b|minami lane|townscaper|tiny glade|\bassemble with care\b|\bhome sweet home\b|dorfromantik/, 6], [/(cos|coz)y decorat\w*|decorating game|interior design|home design|room design|tidy(ing)? up|organi[sz]ing game|arrange (the )?(furniture|objects|things|rooms?)/, 5], [/\bdecorat\w*|\bfurniture\b|\btid(y|ying)\b|\bunpack\w*|\barrang\w*|\borgani[sz]\w*/, 3], [/\bcalico\b|\bunpacking\b/, 2], [/\brooms?\b|\bshel(f|ves)\b|\bcalm\b/, 1]],
    sheet: "players=solo; sides=coop; view=isometric; camera=fixed; session=minutes; win=finish; failure=none; save=checkpoint; world=run; saveRule=free; carry=story; difficulty=fixed; business=premium; time=narrative; timeControl=none; worldShape=levels; worldMaking=handmade; activity=solve+build; control=pieces; movement=steps; enemies=none; health=none; powers=no; hazards=no; areas=no; things=yes; spawn=start; items=carry; money=none; making=none; placement=furniture; growth=none; cards=no; characters=none; tasks=no; scoring=none; records=no; rewards=none; competitive=casual; vehicles=no; days=none; crowd=few",
    why: {"activity":"pick things up and put them in just the right place","placement":"everything has a spot on a shelf or in a room","failure":"no way to fail; take your time","carry":"each room tells a little more of a story","worldShape":"one room or scene at a time","health":"no health; it is calm and tidy"},
    signals: [{ q: "placement", a: "furniture", w: 3 }, { q: "health", a: "none", w: 1 }, { q: "activity", a: "deduce", w: -2 }],
    games: []
  },
  {
    id: "fishing", name: "Fishing", family: "life-simulators", pack: "life-sim",
    line: "Cast, wait, reel, collect fish",
    examples: ["Fisch (Roblox)", "Dredge", "Webfishing", "Animal Crossing fishing"],
    words: [[/\bfisch\b|\bdredge\b|webfishing|bass fishing|fishing (planet|clash|sim\w*|game)|crossing fishing|ultimate fishing|call of the wild the angler|cat goes fishing|ridiculous fishing/, 6], [/\bfishing\b|\banglers?\b|\bangling\b/, 4], [/\bfish(es)?\b|\breel(ing)?\b|\bbait\b|\brods?\b|\blures?\b|\bcatch(es)?\b/, 2]],
    sheet: "players=solo+online-small; sides=social; view=third-person; camera=follow; session=open; win=none; failure=none; save=anytime; world=save; saveRule=free; carry=upgrades+unlocks; difficulty=fixed; business=premium; time=realtime+calendar; timeControl=none; worldShape=open; worldMaking=handmade; activity=collect+explore; control=one; movement=character; enemies=none; health=none; powers=no; hazards=yes; areas=yes; things=yes; spawn=start; items=slots+pickups; money=shop+trade; making=none; growth=gear; characters=talk; tasks=yes; scoring=collecting; records=yes; rewards=none; competitive=casual; groupShape=drop-in; talking=chat; vehicles=yes; days=days+weather+seasons; crowd=few",
    why: {"activity":"cast, wait for a bite, then reel it in","records":"a book of every fish and the biggest you caught","growth":"better rods, bait and boats","money":"sell your catch to buy gear","days":"some fish only bite at night or in the rain","scoring":"filling the collection is the goal","vehicles":"a boat to reach deeper water"},
    signals: [{ q: "scoring", a: "collecting", w: 2 }, { q: "records", a: "yes", w: 1 }, { q: "characters", a: "bonds", w: -1 }, { q: "placement", a: "plots", w: -2 }],
    games: []
  },
  /* Build and manage */
  {
    id: "management", name: "Tycoon / business", family: "build-manage", pack: "management",
    line: "Build and run a business for profit",
    examples: ["Two Point Hospital", "Planet Coaster", "RollerCoaster Tycoon", "Game Dev Tycoon"],
    words: [[/two point (hospital|campus|museum)|planet coaster|planet zoo|roller ?coaster tycoon|game dev tycoon|theme hospital|prison architect|jurassic world evolution|zoo tycoon|parkitect|lemonade stand|city of gangsters|mall tycoon|hotel tycoon|theme park tycoon|software inc|startup company/, 6], [/business (sim|simulator|game|management)|management (game|sim)|(run|running|manage|managing) (a|an|my|your|the|their own) (business|shop|hospital|zoo|theme park|amusement park|hotel|museum|store|company|studio|prison|park)/, 5], [/\b(hospital|zoo|theme park|amusement park|hotel|museum|studio|company|prison|rides?|roller ?coasters?)\b/, 2], [/\bprofits?\b|\bguests?\b|\bvisitors?\b|\bstaff\b|\bhir(e|ing)\b|\bemployees?\b/, 2], [/\btycoon\b|\bcustomers?\b|\bbusiness\b/, 1]],
    sheet: "players=solo; sides=coop; view=isometric; camera=free; session=open; win=objectives; failure=reload; save=anytime; world=save; saveRule=free; carry=unlocks; difficulty=chosen; business=premium; time=realtime+calendar; timeControl=speeds; worldShape=tiles; worldMaking=handmade; activity=manage+build; control=manager; enemies=townsfolk+rivals; health=none; powers=no; hazards=no; areas=yes; things=yes; spawn=fixed; items=none; money=build+shop; making=research; placement=furniture; growth=unlock-moves; characters=none; tasks=yes; scoring=formula; records=yes; rewards=grade; competitive=casual; vision=all; vehicles=no; days=days; crowd=hundreds; scaling=none",
    why: {"control":"you run the place rather than play one person","money":"you spend money to build and earn it back from visitors","placement":"rooms, rides and furniture go where you choose","enemies":"visitors and staff wander about, each with wants","win":"each scenario has goals like profit or a rating","timeControl":"you can pause and speed time up","making":"research unlocks new rooms, rides and items","rewards":"each scenario earns stars for how well you did"},
    signals: [{ q: "placement", a: "furniture", w: 3 }, { q: "rewards", a: "grade", w: 2 }, { q: "worldShape", a: "provinces", w: -2 }],
    games: []
  },
  {
    id: "ugc-tycoon", name: "Button tycoon", family: "build-manage", pack: "build-sandbox",
    line: "Walk over buttons to buy droppers, earn, rebirth",
    examples: ["Roblox Restaurant Tycoon", "Lumber Tycoon", "Fortnite tycoons"],
    words: [[/roblox (restaurant )?tycoon|restaurant tycoon|lumber tycoon|fortnite tycoons?|steal a brainrot|retail tycoon|miner'?s haven|car dealership tycoon|pizza tycoon|tycoon simulator/, 6], [/\btycoons?\b/, 4], [/\bdroppers?\b|\bconveyors?\b|\brebirths?\b|button tycoon|walk (on|over) (the )?buttons/, 4], [/\broblox\b|\buefn\b|fortnite creative/, 2], [/\bbuttons?\b|\bplots?\b|\bupgraders?\b/, 1]],
    sheet: "players=online-small; sides=social; view=third-person; camera=follow; session=open; win=none; failure=respawn; save=server; world=save; carry=upgrades+base; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=hub; worldMaking=handmade; activity=build+collect+manage; control=one; movement=character; enemies=none; health=health; growMax=no; powers=no; hazards=no; areas=yes; things=yes; spawn=fixed; items=carry; money=build+shop; making=machines+flows; placement=plots; growth=none; characters=none; tasks=no; scoring=collecting; records=no; rewards=none; competitive=casual; groupShape=drop-in; private=no; talking=chat; voting=no; vision=all; vehicles=no; days=none; crowd=dozens; scaling=none",
    why: {"money":"you step on buttons to spend cash on new parts","making":"droppers and conveyors earn money over time","placement":"each part has its own spot on your plot","carry":"rebirths reset the plot for a lasting boost","sides":"everyone builds their own plot side by side","win":"no winning, the numbers just keep growing","groupShape":"players drop in and out of a server"},
    signals: [{ q: "placement", a: "plots", w: 3 }, { q: "making", a: "machines", w: 2 }, { q: "worldShape", a: "blocks", w: -2 }],
    games: []
  },
  {
    id: "grind-simulator", name: "Collect-and-grind simulator", family: "build-manage", pack: "shared-world",
    line: "Click or swing to collect, hatch pets, unlock zones",
    examples: ["Pet Simulator 99", "Bee Swarm Simulator", "Blade Ball-likes"],
    words: [[/pet simulator|pet sim (99|x)|bee swarm|blade ball|grow a garden|bubble gum simulator|mining simulator|muscle legends|weight lifting simulator|saber simulator|clicker simulator|anime fighting simulator|sword simulator|magnet simulator/, 6], [/roblox simulators?|(simulator|sim) (game )?(on|in|for) roblox|grind(ing)? (game|simulator)|collect[- ]and[- ]grind/, 5], [/click(ing)? to (collect|mine|swing|break)|hatch(ing)? (pets|eggs)|unlock(ing)? (new )?(zones|areas|worlds|islands)/, 4], [/\bhatch(ing)?\b|\beggs?\b|\bpets?\b/, 2], [/\bgrind(ing)?\b|\bzones?\b|\bswing(ing)?\b|\bbackpack\b/, 1]],
    sheet: "players=online-small; sides=social; view=third-person; camera=follow; session=open; win=none; failure=respawn; save=server; world=save; carry=upgrades+levels; difficulty=fixed; business=gacha; time=realtime+real-world; timeControl=none; worldShape=connected; worldMaking=handmade; activity=collect+explore; control=one; movement=character; enemies=none; health=none; powers=yes; hits=auto; hazards=no; areas=yes; things=yes; spawn=fixed; items=slots; money=shop+trade; making=craft; growth=gear; characters=none; tasks=daily; scoring=collecting; records=yes; rewards=none; competitive=casual; groupShape=drop-in; private=no; talking=chat; voting=no; vision=all; vehicles=no; days=none; crowd=hundreds; enemyRespawn=timed; scaling=none",
    why: {"activity":"you click or swing to collect, over and over","hits":"your pets break things for you on their own","business":"eggs hatch random pets, some very rare","worldShape":"zones in a row, each unlocked with what you collect","items":"only a few pets can be equipped at once","money":"spend in shops and trade pets with others","enemyRespawn":"the things you break come back after a while","tasks":"daily quests and rewards to come back for"},
    signals: [{ q: "activity", a: "collect", w: 2 }, { q: "hits", a: "auto", w: 2 }, { q: "business", a: "gacha", w: 1 }, { q: "worldShape", a: "shared", w: -1 }],
    games: []
  },
  {
    id: "city-builder", name: "City builder", family: "build-manage", pack: "management",
    line: "Zone, build and keep a city happy",
    examples: ["Cities: Skylines", "SimCity", "Frostpunk", "Township"],
    words: [[/cities skylines|simcity|sim city|frostpunk|township|\banno\b|tropico|banished|against the storm|mini motorways|manor lords|populous|pharaoh|islanders|townscaper|cities in motion|surviving mars|ixion|workers (and|&) resources/, 6], [/city[- ]?build(er|ing)s?|build(ing)? (a|my|your|the|their own) (city|town)|town[- ]?build(er|ing)|city (sim|simulator|management|planner)/, 5], [/\bzon(e|es|ing)\b|\broads?\b|\bcitizens?\b|\bmayor\b|\bpopulation\b|\btraffic\b|\bresidents?\b/, 2], [/\bcity\b|\btown\b|\bdistricts?\b|\bhousing\b|\bskyline\b/, 1]],
    sheet: "players=solo; sides=coop; view=top-down; camera=free; session=open; win=none; failure=none; save=anytime; world=save; saveRule=free; carry=base; difficulty=chosen; business=premium; time=realtime+calendar; timeControl=speeds; worldShape=tiles; worldMaking=handmade; activity=build+manage; control=manager; enemies=townsfolk; health=none; powers=no; hazards=no; areas=yes; things=no; spawn=start; items=none; money=build; making=flows; placement=lines; growth=unlock-moves; characters=none; tasks=yes; scoring=none; records=no; rewards=none; competitive=casual; vision=all; vehicles=no; days=days+weather; crowd=thousands; scaling=none",
    why: {"placement":"roads are drawn and zones painted alongside them","making":"water, power and traffic flow through the city","crowd":"thousands of citizens and cars moving at once","areas":"zones for homes, shops and industry","growth":"a bigger city unlocks new buildings","win":"no winning, you keep the city growing and happy","timeControl":"you can pause and speed time up","enemies":"citizens with homes, jobs and moods"},
    signals: [{ q: "crowd", a: "thousands", w: 3 }, { q: "placement", a: "lines", w: 3 }, { q: "making", a: "flows", w: 2 }],
    games: ["cities-skylines"]
  },
  {
    id: "colony-sim", name: "Colony sim", family: "build-manage", pack: "management",
    line: "Little people with needs, jobs and disasters",
    examples: ["RimWorld", "Dwarf Fortress", "Oxygen Not Included"],
    words: [[/rimworld|dwarf fortress|oxygen not included|going medieval|timberborn|songs of syx|norland|clanfolk|gnomoria|space haven|stranded alien dawn|stonehearth|the wandering village/, 6], [/colony (sim|simulator|management|builder|game|survival)|colony sims?/, 5], [/little (people|guys|colonists|dwarves)|assign(ing)? (them )?jobs|(each|every) (person|colonist|settler) has (needs|a mood)|needs,? jobs/, 4], [/\bcolon(y|ies|ists?)\b|\bsettlers?\b|\bdwarves\b|\bduplicants?\b/, 3], [/\bneeds\b|\bhunger\b|\bmood\b|\bdisasters?\b|\bstoryteller\b/, 1]],
    sheet: "players=solo; sides=coop; view=top-down; camera=free; session=open; win=none; failure=reload; save=anytime; world=save; saveRule=free; carry=nothing; difficulty=adaptive; business=premium; time=realtime+calendar; timeControl=speeds; worldShape=tiles; worldMaking=generated; activity=manage+build+survive; control=household; movement=steps; enemies=chase+director; arrivals=encounters+waves; health=needs; growMax=no; powers=no; hits=projectile; damageTypes=yes; hazards=yes; areas=yes; things=yes; spawn=far; items=carry+wear; money=trade; making=craft+queue+research; placement=grid; growth=levels; characters=bonds; tasks=no; scoring=none; records=no; rewards=none; vision=fog; vehicles=no; days=days+seasons+weather; crowd=dozens; enemyRespawn=never; scaling=enemies",
    why: {"control":"you give orders to a group of little people","health":"each colonist gets hungry, tired and unhappy","enemies":"a hidden storyteller sends raids and disasters","making":"colonists craft, cook and research in work queues","worldMaking":"every colony starts on a new map","characters":"colonists make friends and rivals with each other","failure":"if everyone dies, the colony is lost","difficulty":"the storyteller pushes harder as you grow"},
    signals: [{ q: "control", a: "household", w: 3 }, { q: "health", a: "needs", w: 2 }, { q: "enemies", a: "director", w: 2 }],
    games: ["rimworld"]
  },
  {
    id: "cooking-rush", name: "Time-management rush", family: "build-manage", pack: "management",
    line: "Serve customers fast before they leave",
    examples: ["Diner Dash", "Cooking Fever", "Good Pizza, Great Pizza"],
    words: [[/diner dash|cooking fever|good pizza,? great pizza|papa'?s (pizzeria|freezeria|burgeria|cupcakeria|bakeria|scooperia|games?)|cooking madness|cooking dash|cooking craze|hotel dash|delicious emily|burger shop|cook,? serve,? delicious|cooking city|my cafe/, 6], [/time[- ]management|serv(e|ing) (the |your )?customers|before they (leave|get angry|walk out|storm out)|cooking (game|rush)|restaurant rush|food truck/, 5], [/\b(diner|restaurant|cafe|kitchen|bakery|pizzeria|burgers?|pizzas?|orders?|recipes?)\b/, 2], [/\bcustomers?\b|\btips?\b|\bimpatient\b|\bwait(er|ress|ers)\b|\bhungry\b|\bcook(ing)?\b/, 2]],
    sheet: "players=solo; sides=coop; view=fixed-screen; camera=fixed; session=minutes; win=target; failure=room-restart; save=checkpoint; world=run; carry=upgrades; difficulty=ladder; business=energy; time=realtime; timeControl=none; worldShape=levels; worldMaking=handmade; activity=manage+score; control=one; enemies=townsfolk; arrivals=waves; health=none; powers=yes; hazards=no; areas=yes; things=yes; spawn=fixed; items=carry; money=shop+build; making=queue; placement=plots; growth=gear; characters=none; tasks=yes; scoring=formula; records=yes; rewards=grade; competitive=casual; vision=all; vehicles=no; days=none; crowd=few; scaling=targets",
    why: {"session":"each shift is a few minutes long","enemies":"customers who lose patience and leave","making":"food cooks while you serve someone else","win":"reach the day's earnings target","failure":"miss the target and you replay the day","growth":"earnings buy better kitchen kit and decor","scaling":"later days bring more customers, less time","rewards":"each day is graded with stars"},
    signals: [{ q: "session", a: "minutes", w: 3 }, { q: "control", a: "one", w: 2 }, { q: "scaling", a: "targets", w: 1 }],
    games: []
  },
  {
    id: "idle-clicker", name: "Idle and clicker", family: "build-manage", pack: "management",
    line: "Tap, automate, numbers go up, even when away",
    examples: ["Cookie Clicker", "AdVenture Capitalist", "Melvor Idle", "AFK idle RPGs"],
    words: [[/cookie clicker|adventure capitalist|melvor idle|clicker heroes|egg inc|candy box|antimatter dimensions|universal paperclips|realm grinder|idle miner|kittens game|cell to singularity|tap titans|trimps|ngu idle|idle slayer|idle breakout|afk idle|idle rpgs?|idle heroes/, 6], [/\bidle\b|\bclicker\b|\bincremental\b/, 5], [/numbers? go(es)? up|while (you'?re|you are|i'?m) (away|offline)|offline (progress|earnings)|\bprestige\b|\bafk\b|tap(ping)? (the screen )?to earn/, 3], [/\bclick(ing|s)?\b|\btap(s|ping)?\b|\bautomat/, 2]],
    sheet: "players=solo; sides=coop; view=fixed-screen; camera=fixed; session=open; win=none; failure=none; save=anytime; world=save; saveRule=free; carry=upgrades; difficulty=scaling; business=cosmetics; time=realtime+real-world; timeControl=warp; worldShape=screen; worldMaking=handmade; activity=manage+collect; control=manager; enemies=none; health=none; powers=yes; hazards=no; areas=no; things=no; spawn=start; items=none; money=build+shop; making=machines; growth=levels; characters=none; tasks=yes; scoring=direct; records=yes; rewards=none; competitive=casual; vision=all; vehicles=no; days=none; crowd=few; scaling=targets",
    why: {"time":"it keeps earning while you are away","making":"things you buy earn for you automatically","carry":"prestige resets you with a lasting bonus","timeControl":"boosts skip ahead through hours of earnings","win":"no winning, the numbers just keep going up","failure":"you can't really fail, only go slower","powers":"boosts that need time to recharge","worldShape":"everything on one screen"},
    signals: [{ q: "time", a: "real-world", w: 3 }, { q: "making", a: "machines", w: 2 }, { q: "worldShape", a: "screen", w: 1 }],
    games: []
  },
  {
    id: "sports-manager", name: "Sports management", family: "build-manage", pack: "management",
    line: "Run a team: transfers, tactics, results",
    examples: ["Football Manager", "Motorsport Manager", "OOTP Baseball"],
    words: [[/football manager|motorsport manager|\bootp\b|out of the park baseball|championship manager|online soccer manager|\bosm\b|retro bowl|f1 manager|hockey manager|basketball gm|front office football|top eleven|pro cycling manager|new star soccer|franchise hockey manager|\bfm ?2\d\b/, 6], [/(football|soccer|motorsport|racing|f1|baseball|basketball|hockey|cricket|rugby|cycling|team|club|sports?) (manager|management|gm)|manag(e|ing) (a|my|the|your) (football|soccer|sports|basketball|baseball|hockey|f1|racing|cricket|rugby) (team|club|side)/, 5], [/\btransfers?\b|\bscouting\b|\bcontracts?\b|\bline-?ups?\b|\bsign(ing)? players|\bformations?\b/, 2], [/\bmanager\b|\bclub\b|\bleague\b|\bseason\b|\btactics\b/, 1]],
    sheet: "players=solo; sides=ffa; view=fixed-screen; camera=fixed; session=open; win=objectives; failure=none; save=anytime; world=save; saveRule=free; carry=nothing; difficulty=fixed; business=premium; time=calendar; timeControl=speeds; worldShape=screen; worldMaking=handmade; activity=manage; control=manager; enemies=rivals; health=none; powers=no; hits=chance; hazards=no; areas=no; things=no; items=none; money=trade+build; making=none; growth=levels; characters=talk; tasks=yes; scoring=goals; records=yes; rewards=none; matchStructure=halves; tieBreak=extra-then-shootout; competitive=casual; vision=all; vehicles=no; days=seasons; crowd=dozens; scaling=none",
    why: {"control":"you pick the team and tactics, not play the match","money":"you buy, sell and pay players within a budget","time":"a season of fixtures, week by week","win":"the board sets targets for the season","hits":"matches are played out by the game from your tactics","growth":"young players improve with training and games","characters":"team talks, press and player chats","timeControl":"you skip ahead to the next match"},
    signals: [{ q: "scoring", a: "goals", w: 3 }, { q: "time", a: "calendar", w: 1 }, { q: "matchStructure", a: "halves", w: 2 }],
    games: ["football-manager"]
  },
  /* Strategy and tactics */
  {
    id: "rts", name: "Real-time strategy", family: "strategy-tactics", pack: "rts-moba",
    line: "Gather, build a base, command an army live",
    examples: ["StarCraft II", "Age of Empires", "Company of Heroes", "Command & Conquer"],
    words: [[/starcraft|age of empires|age of mythology|company of heroes|command (and )?conquer|warcraft (ii|iii|2|3)|red alert|total annihilation|supreme commander|they are billions|northgard|dune ii|rise of nations|homeworld|pikmin|kingdom two crowns|beyond all reason|stormgate|halo wars|tempest rising|men of war|steel division/, 6], [/\brts\b|real[- ]time strategy|real[- ]time tactics/, 5], [/destroy (the |their )?enemy base|command (an |your |the )?(army|armies|troops)|build (a|your) base|gather resources/, 4], [/\bstrategy\b/, 4], [/\bbase[- ]build|\bharvest(ers?|ing)?\b|\bbarracks\b|\btroops?\b|\barm(y|ies)\b|\bcommand(ing)?\b|\bunits?\b/, 2], [/\bbases?\b|\bworkers?\b|\bgather/, 1]],
    sheet: "players=solo+online-small; sides=duel; view=top-down; camera=free; session=match; win=last-team+objectives; failure=none; save=anytime; world=match; saveRule=free; carry=nothing; difficulty=chosen; business=premium; time=realtime; timeControl=none; worldShape=arena; worldMaking=handmade; activity=build+fight+manage; control=army; movement=character; enemies=rivals+units; arrivals=placed; health=health; growMax=yes; powers=yes; hits=projectile; damageTypes=yes; hazards=no; areas=yes; things=no; spawn=fixed; items=none; money=build; making=queue+research; placement=free; growth=none; characters=none; tasks=yes; scoring=none; records=yes; rewards=formula; matchStructure=single; tieBreak=draw; competitive=both; groupShape=parties; talking=pings+chat; voting=no; vision=fog; vehicles=yes; days=none; crowd=hundreds; enemyRespawn=never; scaling=none",
    why: {"control":"you select and command many units at once","money":"workers gather resources you spend on buildings","making":"buildings train units and research upgrades","vision":"you only see near your own units and buildings","win":"destroy the enemy's base to win","sides":"usually one player against another","time":"everything happens live, no turns","crowd":"hundreds of units on the map"},
    signals: [{ q: "control", a: "army", w: 3 }, { q: "placement", a: "free", w: 1 }, { q: "worldShape", a: "lanes", w: -2 }, { q: "time", a: "real-world", w: -2 }],
    games: ["starcraft-2"]
  },
  {
    id: "moba", name: "MOBA", family: "strategy-tactics", pack: "rts-moba",
    line: "Two teams, three lanes, heroes, destroy the base",
    examples: ["Dota 2", "League of Legends", "Honor of Kings", "Mobile Legends", "Deadlock"],
    words: [[/dota 2|\bdota\b(?! underlords| auto)|league of legends|honor of kings|mobile legends|\bdeadlock\b|heroes of the storm|\bsmite\b|pokemon unite|wild rift|heroes of newerth|arena of valor|predecessor|\bparagon\b|vainglory/, 6], [/\bmobas?\b|battle arena|three lanes|3 lanes|lane[- ]push/, 5], [/\blanes?\b|\bminions?\b|\bcreeps?\b|\bjungle\b|\bnexus\b|\blast[- ]hit/, 2], [/\bdeadlock\b|pokemon unite/, 2], [/\bheroes\b|\bchampions?\b|\b5 ?v ?5\b/, 1]],
    sheet: "players=online-small; sides=teams; view=isometric; camera=free; session=match; win=objectives; failure=respawn; save=server; world=match; carry=unlocks; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=lanes; worldMaking=handmade; activity=fight; control=one; movement=character; enemies=paths+units; arrivals=waves; health=resources; growMax=yes; powers=yes; hits=projectile; damageTypes=yes; hazards=no; areas=yes; things=no; spawn=fixed; items=slots; money=shop; making=none; growth=levels+gear; characters=none; tasks=no; scoring=kills; records=yes; rewards=formula; matchStructure=single; competitive=both; groupShape=parties; private=no; talking=pings+chat; voting=yes; vision=fog; vehicles=no; days=none; crowd=dozens; enemyRespawn=timed; scaling=none",
    why: {"control":"you play one hero, not an army","worldShape":"three lanes between two bases","enemies":"minions march down the lanes on their own","growth":"you level up and buy items during the match","failure":"you come back after a wait that grows longer","win":"destroy the other team's base","vision":"you only see what your team can see","voting":"a team can vote to surrender"},
    signals: [{ q: "control", a: "one", w: 3 }, { q: "worldShape", a: "lanes", w: 2 }, { q: "growth", a: "levels", w: 1 }],
    games: ["league-of-legends"]
  },
  {
    id: "four-x", name: "4X / turn-based empire", family: "strategy-tactics", pack: "turn-strategy",
    line: "Explore, expand, exploit, exterminate a turn at a time",
    examples: ["Civilization", "Humankind", "Endless Legend", "Three Kingdoms Tactics"],
    words: [[/civilization|\bciv ?(5|6|7|v|vi|vii)?\b|humankind|endless legend|endless space|three kingdoms tactics|stellaris|polytopia|heroes of might (and|&)? ?magic|master of orion|galactic civilizations|age of wonders|millennia|ara history untold|freeciv|\bspore\b|songs of conquest/, 6], [/\b4x\b|turn[- ]based (strategy|empire)|explore,? expand/, 5], [/heroes of might/, 2], [/\bempires?\b|\btech tree\b|\bdiplomacy\b|\bhex(es|agons?)?\b|\bturns?\b/, 2], [/\bnations?\b|\bcities\b|\bsettlers?\b|\bwonders?\b/, 1]],
    sheet: "players=solo+online-small; sides=ffa; view=isometric; camera=free; session=open; win=target+rule; failure=none; save=anytime; world=save; saveRule=free; carry=nothing; difficulty=chosen; business=premium; time=turns; turnOrder=simultaneous; timeControl=none; worldShape=tiles; worldMaking=generated; activity=build+manage+fight; control=army; movement=steps; enemies=rivals; arrivals=placed; health=health; growMax=yes; powers=no; hits=chance; damageTypes=no; hazards=no; areas=yes; things=no; spawn=far; items=none; money=build+trade; making=research+queue; placement=grid; growth=unlock-moves; characters=talk; tasks=no; scoring=formula; records=no; rewards=none; competitive=casual; talking=chat; voting=no; vision=fog; vehicles=no; days=none; crowd=dozens; scaling=none",
    why: {"time":"one turn at a time, as long as you like","worldMaking":"a new map every game","vision":"the map is hidden until you explore it","making":"research new technologies and build in cities","win":"several ways to win: conquest, science or culture","characters":"talk, trade and make deals with rival leaders","session":"a game lasts hundreds of turns over many sittings","spawn":"every empire starts far from the others"},
    signals: [{ q: "worldMaking", a: "generated", w: 2 }, { q: "control", a: "army", w: 2 }, { q: "making", a: "research", w: 2 }],
    games: ["civilization-6", "civilization-6-claude"]
  },
  {
    id: "grand-strategy", name: "Grand strategy", family: "strategy-tactics", pack: "management",
    line: "Run a nation through history in real time",
    examples: ["Europa Universalis IV", "Hearts of Iron IV", "Crusader Kings III"],
    words: [[/europa universalis|hearts of iron|crusader kings|victoria (ii|2|3|iii)|imperator|paradox (game|interactive)|knights of honor|march of the eagles|supremacy 1914|conflict of nations/, 6], [/grand[- ]strategy|map[- ]paint(ing|er)/, 5], [/(run|rule|lead) (a|your|the) (nation|country|empire|kingdom) through|through (the )?(history|centuries|ages)|(run|rule) (a|your) (nation|country)/, 4], [/\bdynast(y|ies)\b|\bprovinces?\b|\bnations?\b|\bcountr(y|ies)\b|\bheirs?\b|\bworld war|\bhistor(y|ical)\b|\bmedieval kingdom/, 2], [/\bdiplomacy\b|\balliances?\b|\bwars?\b|\bthrones?\b/, 1]],
    sheet: "players=solo+online-small; sides=ffa; view=top-down; camera=free; session=open; win=none; failure=none; save=anytime; world=save; saveRule=free; carry=nothing; difficulty=chosen; business=premium; time=realtime+calendar; timeControl=speeds; worldShape=provinces; worldMaking=handmade; activity=manage+fight+talk; control=manager; enemies=rivals; health=none; powers=no; hits=chance; damageTypes=no; hazards=no; areas=yes; things=no; spawn=start; items=none; money=build+trade; making=research+queue; placement=plots; growth=unlock-moves; characters=talk+checks; tasks=yes; scoring=none; records=no; rewards=none; competitive=casual; talking=chat; voting=no; vision=fog; vehicles=no; days=seasons; crowd=hundreds; scaling=none",
    why: {"worldShape":"a world map split into provinces","time":"days tick by in real time over centuries","timeControl":"you can pause and speed time up","control":"you rule a whole nation from above","characters":"events and rulers that ask you to choose","win":"no winning, you write your own history","money":"taxes and trade pay for armies and buildings","tasks":"missions and goals for your nation"},
    signals: [{ q: "worldShape", a: "provinces", w: 3 }, { q: "activity", a: "fight", w: 1 }, { q: "vision", a: "fog", w: 1 }],
    games: ["crusader-kings-3"]
  },
  {
    id: "tower-defence", name: "Tower defence", family: "strategy-tactics", pack: "tower-defence",
    line: "Place towers to stop waves on a path",
    examples: ["Kingdom Rush", "Bloons TD 6", "Plants vs. Zombies"],
    words: [[/kingdom rush|bloons|plants vs zombies|plants versus zombies|\bpvz\b|tower defen[cs]e simulator|arknights|dungeon defenders|orcs must die|defense grid|fieldrunners|gemcraft|rogue tower|tower defense x|toilet tower defense/, 6], [/tower[- ]?defen[cs]es?|\btd\b/, 5], [/place (the |your )?towers|towers? (to|that) (stop|shoot|defend)|stop (the )?waves|along (a|the) path/, 4], [/\bplants\b|\blawn\b|\bballoons?\b|\barknights\b/, 2], [/\btowers?\b|\bturrets?\b|\bpaths?\b|\bwaves? of (enemies|monsters|zombies)/, 2], [/\bdefen[cd]|\bmarch(ing)?\b|\bwaves?\b/, 1]],
    sheet: "players=solo; sides=coop; view=top-down; camera=fixed; session=match; win=waves+lives-out; failure=lives; save=checkpoint; world=match; carry=upgrades; difficulty=chosen; business=premium; time=realtime; timeControl=speeds; worldShape=lanes; worldMaking=handmade; activity=defend+build; control=manager; enemies=paths; arrivals=waves+bosses; health=none; powers=yes; hits=projectile; damageTypes=yes; hazards=no; areas=no; things=no; spawn=fixed; items=none; money=build; making=none; placement=plots; growth=gear; characters=none; tasks=no; scoring=none; records=yes; rewards=grade; competitive=casual; vision=all; vehicles=no; days=none; crowd=hundreds; enemyRespawn=never; scaling=enemies",
    why: {"worldShape":"enemies follow set paths across the map","placement":"towers go on set building spots","money":"beaten enemies pay for more and better towers","failure":"each enemy that gets through costs a life","win":"survive every wave to win the level","damageTypes":"some enemies resist some towers","timeControl":"you can speed up waves","rewards":"each level earns up to three stars"},
    signals: [{ q: "worldShape", a: "lanes", w: 3 }, { q: "activity", a: "defend", w: 2 }, { q: "enemies", a: "paths", w: 2 }],
    games: ["kingdom-rush"]
  },
  {
    id: "auto-battler", name: "Auto battler", family: "strategy-tactics", pack: "rts-moba",
    line: "Pick and place units; fights play out by themselves",
    examples: ["Teamfight Tactics", "Super Auto Pets", "Dota Underlords"],
    words: [[/teamfight tactics|\btft\b|super auto pets|dota underlords|\bunderlords\b|auto chess|backpack battles|mechabellum|hearthstone battlegrounds|storybook brawl|the bazaar|chess rush|magic chess/, 6], [/auto[- ]?battlers?|auto[- ]?chess|auto[- ]?battle/, 5], [/(fights?|battles?|combat) (then )?(play(s)? out |happen(s)? |resolve(s)? )?(on (their|its) own|by themselves|automatically)|place (your )?units|three of the same|combine (three|3)/, 4], [/\bsynerg(y|ies)\b|\bunits?\b|\bshop\b|\brounds?\b/, 1]],
    sheet: "players=online-small; sides=ffa; view=isometric; camera=fixed; session=match; win=last; failure=out; save=server; world=match; carry=unlocks; difficulty=fixed; business=cosmetics; time=turns; turnOrder=simultaneous; timeControl=none; worldShape=screen; worldMaking=handmade; activity=fight+manage; control=pieces; enemies=rivals; arrivals=encounters; health=health; growMax=no; powers=yes; hits=auto; damageTypes=yes; hazards=no; areas=no; things=no; spawn=start; items=slots; money=shop; making=none; placement=grid; growth=pick+levels; characters=none; tasks=no; scoring=places; records=yes; rewards=formula; matchStructure=rounds; tieBreak=stat; competitive=both; groupShape=exact; talking=pings; voting=no; vision=all; vehicles=no; days=none; crowd=dozens; scaling=enemies",
    why: {"hits":"fights play out by themselves once you place units","control":"you place pieces on a board, not steer them","money":"each round you buy units from a random shop","growth":"three of the same unit combine into a stronger one","matchStructure":"round after round of shop then fight","failure":"lose all your health and you are out","scoring":"you finish in a place, first to eighth","turnOrder":"everyone shops at once, then all fights happen"},
    signals: [{ q: "hits", a: "auto", w: 3 }, { q: "control", a: "pieces", w: 2 }, { q: "matchStructure", a: "rounds", w: 2 }],
    games: []
  },
  {
    id: "mobile-4x", name: "Mobile kingdom war", family: "strategy-tactics", pack: "rts-moba",
    line: "Base timers, alliances and marches on a shared map",
    examples: ["Clash of Clans", "Rise of Kingdoms", "Whiteout Survival", "State of Survival", "Evony"],
    words: [[/clash of clans|rise of kingdoms|whiteout survival|state of survival|\bevony\b|lords mobile|game of war|clash of kings|last war|\bogame\b|mafia city|kingshot|top war|rise of empires|boom beach|age of origins|call of dragons|march of empires|travian|war and order|guns of glory/, 6], [/whiteout|state of survival|evony|rise of kingdoms|clash of clans/, 2], [/mobile (4x|strategy|kingdom|war game)|kingdom war|4x mobile|base timers?|\bspeed-?ups?\b|build(ing)? timers?/, 5], [/\balliances?\b|\bmarch(es)?\b|\bkingdoms?\b|heroes and troops/, 2], [/\btroops?\b|\bcastles?\b|\bmobile\b|\bpvp\b|\braids?\b/, 1]],
    sheet: "players=massive; sides=crews; view=isometric; camera=free; session=minutes; win=none; failure=none; save=server; world=shared; carry=base; difficulty=fixed; business=energy; time=realtime+real-world; timeControl=warp; worldShape=shared; worldMaking=handmade; activity=build+manage+fight; control=army; enemies=rivals; arrivals=placed; health=health; growMax=yes; powers=yes; hits=auto; damageTypes=yes; hazards=no; areas=yes; things=no; spawn=random; items=slots; money=build+shop; making=queue+research; placement=grid; growth=levels+gear; characters=none; tasks=daily; scoring=objectives; records=yes; rewards=formula; competitive=both; groupShape=parties; private=no; talking=chat; voting=no; vision=fog; vehicles=no; days=none; crowd=hundreds; enemyRespawn=timed; scaling=none",
    why: {"time":"buildings and research finish on real-world timers","timeControl":"speed-ups skip the wait","groupShape":"you join an alliance to fight together","world":"one shared map that keeps going for months","session":"short check-ins many times a day","carry":"your base keeps growing between visits","tasks":"daily tasks and events to come back for","business":"free, with refills and boosts for sale"},
    signals: [{ q: "time", a: "real-world", w: 3 }, { q: "players", a: "massive", w: 2 }, { q: "timeControl", a: "warp", w: 1 }],
    games: ["clash-of-clans"]
  },
  /* Cards and board games */
  {
    id: "card-game", name: "Collectible card battler", family: "cards-board-games", pack: "card-game",
    line: "Build a deck, duel other players",
    examples: ["Hearthstone", "Marvel Snap", "Magic: The Gathering Arena", "Clash Royale"],
    words: [[/hearthstone|marvel snap|magic:? the gathering|\bmtg\b|mtg arena|clash royale|yu-?gi-?oh|pok ?e? ?mon (tcg|trading card)|legends of runeterra|\bgwent\b|shadowverse|gods unchained|elder scrolls legends|duelyst|flesh and blood|\blorcana\b/, 6], [/card game|card battler|\btcg\b|\bccg\b|trading cards?|collectible cards?|card duel/, 5], [/\bduel(s|ing)?\b|\bopponents?\b|other players|\bladder\b/, 2], [/\bdecks?\b|\bcards?\b|\bmana\b|\bbooster|build (a|your) deck/, 2]],
    sheet: "players=online-small; sides=duel; view=fixed-screen; camera=fixed; session=match; win=rule; failure=none; save=server; world=match; carry=unlocks; difficulty=fixed; business=gacha; time=turns; turnOrder=alternate; timeControl=none; worldShape=screen; worldMaking=handmade; activity=cards+fight; control=pieces; enemies=rivals; health=health; growMax=no; powers=no; damageTypes=no; hazards=no; areas=no; things=no; spawn=start; items=none; money=shop; making=craft; growth=deck; cards=yes; characters=none; tasks=daily; scoring=none; records=yes; rewards=formula; matchStructure=single; tieBreak=draw; competitive=both; groupShape=exact; private=no; talking=pings; voting=no; vision=hands; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"sides":"one player against another","cards":"you act by playing cards from your hand","vision":"you see the board but not your opponent's hand","business":"packs of random cards to open","making":"spare cards can be turned into ones you want","growth":"you build your deck before the match","turnOrder":"players take turns one after another","competitive":"casual and ranked ladders"},
    signals: [{ q: "sides", a: "duel", w: 3 }, { q: "vision", a: "hands", w: 2 }, { q: "failure", a: "run-over", w: -2 }],
    games: ["hearthstone", "clash-royale"]
  },
  {
    id: "deckbuilder", name: "Deckbuilding roguelike", family: "cards-board-games", pack: "card-game",
    line: "Grow a deck during a run of fights",
    examples: ["Slay the Spire", "Balatro", "Monster Train", "Inscryption"],
    words: [[/slay the spire|balatro|monster train|inscryption|loop hero|luck be a landlord|dicey dungeons|dream quest|ancient enemy|griftlands|across the obelisk|wildfrost|cobalt core|peglin|backpack hero|roguebook|signs of the sojourner|night of the full moon|monster slayers|ring of pain/, 6], [/deck ?build(er|ing)?s?|deck-build/, 5], [/(deck|cards?) (grows?|gets stronger|evolves?)|add(ing)? (new |more )?cards|card roguelike|roguelike (deck|card)|run of (fights|battles)|poker hands?|\bjokers?\b/, 4], [/\broguelikes?\b|\broguelites?\b|\bpermadeath\b|\bruns?\b/, 2], [/\bdecks?\b|\bcards?\b|\brelics?\b|\bspire\b/, 1]],
    sheet: "players=solo; sides=coop; view=fixed-screen; camera=fixed; session=run; win=finish; failure=run-over; save=checkpoint; world=run; saveRule=suspend-run; carry=unlocks+knowledge; difficulty=ladder; business=premium; time=turns; turnOrder=player-then-world; timeControl=none; worldShape=branching; worldMaking=generated; activity=cards+fight; control=pieces; movement=steps; enemies=paths; arrivals=encounters+bosses; health=health; growMax=yes; powers=no; hits=chance; hazards=no; areas=yes; things=no; items=rules; money=shop; making=none; growth=deck+pick; cards=yes; characters=none; tasks=no; scoring=none; records=yes; rewards=none; competitive=casual; vision=all; vehicles=no; days=none; crowd=few; scaling=enemies",
    why: {"growth":"after each fight you pick a card to add","failure":"a failed run ends and you start over","worldShape":"a branching map of fights, shops and rests","items":"relics that bend the rules for the whole run","carry":"new cards and characters unlock for later runs","difficulty":"harder levels unlock after a win","enemies":"enemies show what they will do next turn","worldMaking":"every run is different"},
    signals: [{ q: "failure", a: "run-over", w: 3 }, { q: "worldMaking", a: "generated", w: 2 }, { q: "sides", a: "duel", w: -2 }],
    games: ["slay-the-spire", "balatro"]
  },
  {
    id: "board-games", name: "Board and table games", family: "cards-board-games", pack: "turn-strategy",
    line: "Digital board games, chess, cards, mahjong",
    examples: ["Chess", "Clubhouse Games", "A Game of Thrones: The Board Game", "Momotaro Dentetsu", "Catan"],
    words: [[/\bchess\b|chessmaster|\bshanghai\b|clubhouse games|game of thrones the board game|momotaro|\bcatan\b|ticket to ride|carcassonne|\bcheckers\b|\bdraughts\b|backgammon|\bmahjong\b|\bludo\b|\bmonopoly\b(?! go)|\bsolitaire\b|\bshogi\b|\bxiangqi\b|tabletop simulator|\bpoker\b|texas hold ?'?em|buckshot roulette|\bdominoes\b|\buno\b|wingspan|\bscrabble\b(?! go)|chinese checkers|connect four|\bgo board/, 6], [/board ?games?|table ?top games?|\btabletop\b|dice games?|parlou?r games?|classic (card|board) games|digital board/, 5], [/\bdice\b|\bcheckmate\b|\bpawns?\b|\bboard\b|\bpieces\b/, 2], [/\bturns?\b|\bfamily\b|\bcards?\b/, 1]],
    sheet: "players=solo+couch+online-small; sides=ffa; view=fixed-screen; camera=fixed; session=match; win=rule+target; failure=none; save=anytime; world=match; carry=nothing; difficulty=chosen; business=premium; time=turns; turnOrder=alternate; timeControl=none; worldShape=screen; worldMaking=handmade; activity=score+cards; control=pieces; movement=steps; enemies=rivals; health=none; powers=no; hits=chance; hazards=no; areas=yes; things=no; spawn=start; items=none; money=trade; making=none; growth=none; cards=yes; characters=none; tasks=no; scoring=direct; records=yes; rewards=none; matchStructure=single; tieBreak=draw; competitive=both; groupShape=exact; private=no; talking=chat; voting=no; vision=hands; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"control":"you move pieces or play cards on a table","turnOrder":"players take turns one after another","enemies":"computer players fill empty seats","hits":"dice rolls and shuffled cards add luck","vision":"everyone sees the board but not each other's hand","players":"play alone, on one sofa or online","growth":"nothing grows: skill and luck decide","win":"each game has its own rule for winning"},
    signals: [{ q: "control", a: "pieces", w: 3 }, { q: "turnOrder", a: "alternate", w: 2 }, { q: "worldMaking", a: "generated", w: -2 }],
    games: []
  },
  {
    id: "casino", name: "Casino and luck", family: "cards-board-games", pack: "board-puzzle",
    line: "Slots, bingo, spins and luck-based rewards",
    examples: ["Slotomania", "Coin Master", "Bingo Blitz", "MONOPOLY GO!"],
    words: [[/slotomania|coin master|bingo blitz|monopoly go|jackpot party|doubledown|double down casino|huuuge casino|house of fun|vegas stakes|big fish casino|caesars slots|pop slots|lightning link|cashman casino|bingo bash|dice dreams|board kings|piggy go|zynga slots/, 6], [/\bcasinos?\b|slot machines?|\bslots (game|app)s?|\bgambl(e|ing)\b|\bbingo\b|spin the wheel|lucky spins?/, 5], [/\bjackpots?\b|\broulette\b|\bspins?\b|\breels?\b|\bluck(y)?\b|\bblackjack\b/, 2], [/\bslots?\b|\bvegas\b|\braids?\b/, 1]],
    sheet: "players=solo; sides=social; view=fixed-screen; camera=fixed; session=minutes; win=none; failure=none; save=server; world=save; carry=unlocks+base; difficulty=fixed; business=energy; time=realtime+real-world; timeControl=none; worldShape=screen; worldMaking=generated; activity=collect+minigames+build; control=pieces; enemies=none; health=none; powers=no; hits=chance; hazards=no; areas=no; things=no; spawn=start; items=none; money=build+shop; making=none; growth=none; cards=no; characters=none; tasks=daily; scoring=formula; records=yes; rewards=formula; competitive=casual; groupShape=async; talking=pings; voting=no; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"hits":"every spin or card is down to chance","business":"spins refill over time, or can be bought","money":"winnings build and upgrade your village or board","groupShape":"friends raid or help your saved game","tasks":"daily rewards and events to come back for","session":"a few minutes of spins at a time","win":"no winning, you keep spinning and collecting","carry":"albums and villages you complete over time"},
    signals: [{ q: "hits", a: "chance", w: 3 }, { q: "business", a: "energy", w: 1 }, { q: "activity", a: "solve", w: -2 }],
    games: []
  },
  /* Sports and racing */
  {
    id: "sports", name: "Team sports sim", family: "sports-racing", pack: "sports",
    line: "Real team sports with real rules",
    examples: ["EA SPORTS FC", "NBA 2K", "Madden NFL", "NHL", "MLB The Show"],
    words: [[/\bea sports fc\b|\bfifa\b|\bnba 2k|\bmadden\b|\bnhl\b|\bmlb the show\b|\bpes\b|pro evolution soccer|efootball|college football|\bnba live\b|\bwwe 2k|\btop spin\b|pro yakyuu|tecmo bowl|eleven table tennis/, 6], [/\bsports? (sim|simulation|game)\b|\breal (football|soccer|basketball|hockey|baseball) rules?\b|\bsports?\b/, 4], [/\bfootball\b|\bsoccer\b|\bbasketball\b|\bhockey\b|\bbaseball\b|\bamerican football\b|\bcricket\b|\brugby\b|\btennis\b|\bvolleyball\b/, 3], [/\bleagues?\b|\bseasons?\b|\bkick-?off\b|\bpenalt(y|ies)\b|\bofferside\b|\boffside\b|\bstadiums?\b|\bpitch\b|\breferees?\b|\bteam ?mates?\b|\bultimate team\b/, 2]],
    sheet: "players=solo+couch+online-small; sides=teams; view=third-person; camera=follow; session=match; win=timer; failure=none; save=anytime; world=match; saveRule=free; carry=unlocks+levels; difficulty=chosen; business=premium; time=realtime; timeControl=pause; worldShape=arena; worldMaking=handmade; activity=score; control=team-switch; movement=physics; enemies=rivals; arrivals=placed; health=resources; growMax=no; powers=no; hazards=no; areas=yes; things=no; spawn=fixed; items=none; money=trade; making=none; growth=levels; characters=none; tasks=yes; scoring=goals; records=yes; rewards=formula; matchStructure=halves; tieBreak=extra-then-shootout; competitive=both; groupShape=parties; talking=chat; voting=no; vision=all; vehicles=no; days=weather; crowd=dozens; scaling=none",
    why: {"control":"you switch to whichever player is nearest the ball","win":"the team ahead when the clock runs out wins","matchStructure":"a match is played in two halves","tieBreak":"a draw goes to extra time, then penalties","health":"players have stamina that tires over a match","money":"buy and sell players between seasons","scoring":"points for goals","areas":"the pitch has boxes, lines and goals with rules"},
    signals: [{ q: "control", a: "team-switch", w: 3 }, { q: "matchStructure", a: "halves", w: 2 }, { q: "powers", a: "yes", w: -2 }],
    games: ["ea-fc"]
  },
  {
    id: "arcade-sports", name: "Arcade sports", family: "sports-racing", pack: "sports",
    line: "Sports with twists: physics, powers, small teams",
    examples: ["Rocket League", "Rematch", "Mario Tennis Aces", "Inazuma Eleven", "Nintendo Switch Sports"],
    words: [[/rocket league|\brematch\b|inazuma eleven|switch sports|wii sports|mario tennis|mario strikers|mario golf|\bnba jam\b|track (and |& )?field|basketball stars|blue lock|super mega baseball|sega soccer slam|\bnfl blitz\b|windjammers/, 6], [/arcade sports?|sports? with (powers|cars|twists|superpowers)|car (soccer|football)|soccer with cars|football with cars|\bpower shots?\b|super ?shots?/, 5], [/\b(3|three|2|two|5|five) ?(v|vs|versus|on) ?(3|three|2|two|5|five)\b|\bsmall teams?\b|\bover the top\b|\bpowers?\b|\bboosts?\b/, 2], [/\bfootball\b|\bsoccer\b|\bbasketball\b|\btennis\b|\bdodgeball\b|\bbaseball\b|\bsports?\b/, 1]],
    sheet: "players=couch+online-small; sides=teams; view=third-person; camera=follow; session=minutes; win=timer; failure=respawn; save=server; world=match; carry=unlocks; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=arena; worldMaking=handmade; activity=score; control=one; movement=physics; enemies=rivals; arrivals=placed; health=none; growMax=no; powers=yes; hazards=no; areas=yes; things=no; spawn=fixed; items=pickups; money=none; making=none; growth=none; characters=none; tasks=daily; scoring=goals; records=yes; rewards=formula; matchStructure=single; tieBreak=sudden-death; competitive=both; groupShape=parties; talking=pings+chat; voting=no; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"control":"you play one character or car, not the whole team","players":"small teams of two to five, on a sofa or online","session":"short matches of a few minutes","powers":"special shots and boosts with a wait before reuse","items":"boost pads and power-ups on the field","tieBreak":"a draw goes to sudden-death overtime","failure":"knocked out players come back in seconds","business":"free to play with cosmetics to buy"},
    signals: [{ q: "powers", a: "yes", w: 2 }, { q: "control", a: "team-switch", w: -3 }, { q: "session", a: "minutes", w: 1 }],
    games: ["rocket-league"]
  },
  {
    id: "target-sports", name: "Golf and target sports", family: "sports-racing", pack: "sports",
    line: "Aim and power: golf, bowling, darts, pool",
    examples: ["PGA Tour 2K", "Golf With Your Friends", "Wii Bowling"],
    words: [[/pga tour|golf with your friends|wii bowling|hot shots golf|everybody'?s golf|golf clash|walkabout mini ?golf|what the golf|\bgolf it\b|super battle golf|pool nation|8 ball pool|\bpowerstar golf\b|tiger woods/, 6], [/\bgolf(ing)?\b|mini ?golf|crazy golf|\bbowling\b|\bdarts\b|\bsnooker\b|\bbilliards?\b|\bpool table\b|\barchery\b|\bcurling\b|\bputt(ing)?\b/, 5], [/\bholes? in one\b|\bpar\b|\bclubs?\b|\bstrikes?\b|\bspares?\b|\bbullseye\b|\baim and power\b|\bshot power\b|\bswing meter\b|\btee\b|\bfairway\b|\bgreens?\b/, 2], [/\btake turns\b|\btargets?\b|\bsports?\b/, 1]],
    sheet: "players=solo+couch+online-small; sides=ffa; view=third-person; camera=follow; session=match; win=rule; failure=none; save=anytime; world=match; saveRule=free; carry=unlocks; difficulty=chosen; business=premium; time=turns; turnOrder=alternate; timeControl=pause; worldShape=levels; worldMaking=handmade; activity=score; control=one; movement=physics; enemies=rivals; arrivals=placed; health=none; powers=no; hazards=yes; areas=yes; things=no; spawn=fixed; items=slots; money=shop; making=none; growth=gear; characters=none; tasks=yes; scoring=formula; records=yes; rewards=formula; matchStructure=rounds; tieBreak=sudden-death; competitive=both; groupShape=any; talking=chat; voting=no; vision=all; vehicles=no; days=weather; crowd=few; scaling=none",
    why: {"time":"players take turns, one shot at a time","win":"the fewest strokes or most pins wins","movement":"the ball flies and rolls with real physics","items":"a bag of clubs or balls to choose from","hazards":"water, bunkers and gutters punish a bad shot","days":"wind and weather change each shot","worldShape":"a course of separate holes or lanes","tieBreak":"a tie goes to a play-off hole"},
    signals: [{ q: "time", a: "turns", w: 3 }, { q: "turnOrder", a: "alternate", w: 2 }, { q: "sides", a: "teams", w: -2 }],
    games: []
  },
  {
    id: "skate-extreme", name: "Skate and extreme sports", family: "sports-racing", pack: "racing",
    line: "Tricks, lines and scores on boards or bikes",
    examples: ["Tony Hawk's Pro Skater", "Skate", "Riders Republic", "Trials"],
    words: [[/tony hawk'?s?|\bthps\b|\bskate( [1-4])?\b|riders republic|\btrials\b|\bssx\b|session skate|skater xl|olliolli|steep\b|descenders|\bshredders\b|\bamped\b|mx vs atv|lonely mountains/, 6], [/skate ?board(ing)?|\bskating\b|\bskater\b|snowboard(ing)?|\bbmx\b|extreme sports?|\bmountain bik(e|ing)|\bdownhill\b|\bsurf(ing)?\b|\bskate ?park\b|\bmotocross\b/, 5], [/\btricks?\b|\bgrinds?\b|\bkickflips?\b|\bollies?\b|\bcombos?\b|\bhalf ?pipe\b|\brails?\b|\bramps?\b|\bflips?\b|\bstunts?\b/, 2], [/\bboards?\b|\bbikes?\b|\bslopes?\b|\bhigh scores?\b/, 1]],
    sheet: "players=solo+online-small; sides=ffa; view=third-person; camera=follow; session=minutes; win=target; failure=respawn; save=anytime; world=save; saveRule=free; carry=unlocks+upgrades; difficulty=fixed; business=premium; time=realtime; timeControl=none; worldShape=levels; worldMaking=handmade; activity=score+explore+collect; control=one; movement=physics; enemies=none; health=none; powers=no; hazards=yes; areas=yes; things=no; spawn=checkpoint; items=pickups; money=shop; making=none; growth=levels; characters=none; tasks=yes; scoring=formula; records=yes; rewards=grade; matchStructure=single; competitive=casual; groupShape=drop-in; talking=chat; voting=no; vision=all; vehicles=yes; days=none; crowd=few; scaling=none",
    why: {"scoring":"tricks score points, chained combos multiply them","win":"reach the target score before the timer ends","worldShape":"a set of parks and spots to learn","activity":"score tricks, explore lines, collect hidden letters","failure":"bail and you pick yourself up at once","tasks":"goal lists in each level tell you what to try","growth":"stats go up as you finish goals","vehicles":"you ride a board or bike"},
    signals: [{ q: "scoring", a: "formula", w: 3 }, { q: "activity", a: "score", w: 2 }, { q: "enemies", a: "rivals", w: -2 }],
    games: []
  },
  {
    id: "racing", name: "Circuit and rally racing", family: "sports-racing", pack: "racing",
    line: "Race laps or stages against rivals and the clock",
    examples: ["Gran Turismo 7", "Forza Motorsport", "Dakar Desert Rally", "F1", "Trackmania"],
    words: [[/gran turismo|forza motorsport|dakar|\bf1\b|formula (1|one)\b|trackmania|\bdirt rally\b|\bwrc\b|project cars|assetto corsa|\biracing\b|\bgrid\b legends|\boutrun\b|out run|driveclub|ridge racer|wipeout|\bf-zero\b|asphalt|hill climb racing|rocket racing|motogp|\bburnout\b|split second/, 6], [/\brac(e|es|ing|er|ers)\b/, 5], [/\bcircuits?\b|\brally\b|\blaps?\b|\bgrand prix\b|\bmotorsport\b|\bracetracks?\b|\bpit ?stops?\b|time trials?|\bpole position\b/, 3], [/\bcars?\b|\bdriv(e|ing)\b|\btracks?\b|\bdrift(ing)?\b|\bfinish line\b|\bspeed\b|\bbikes?\b|\bmotorbikes?\b/, 2]],
    sheet: "players=solo+online-small; sides=ffa; view=third-person; camera=follow; session=match; win=race; failure=respawn; save=scores; world=match; saveRule=free; carry=unlocks; difficulty=chosen; business=premium; time=realtime; timeControl=pause; worldShape=track; worldMaking=handmade; activity=race; control=vehicle; movement=physics; enemies=rivals; arrivals=placed; health=none; powers=no; hazards=yes; areas=yes; things=no; spawn=start; items=none; money=shop; making=none; growth=gear; characters=none; tasks=no; scoring=places; records=yes; rewards=grade; matchStructure=cup; tieBreak=stat; competitive=both; groupShape=any; talking=chat; voting=no; vision=all; vehicles=yes; days=weather; crowd=dozens; scaling=none",
    why: {"win":"first across the line wins","worldShape":"a closed circuit or a rally stage","items":"no items: only driving skill counts","records":"best lap and stage times are kept","matchStructure":"races grouped into a championship","growth":"buy and tune better cars","failure":"after a crash you rejoin the track","days":"rain and changing weather"},
    signals: [{ q: "items", a: "none", w: 2 }, { q: "worldShape", a: "track", w: 2 }, { q: "scoring", a: "formula", w: -2 }],
    games: []
  },
  {
    id: "open-world-racing", name: "Open-world racing", family: "sports-racing", pack: "racing",
    line: "Drive a big map, races and events anywhere",
    examples: ["Forza Horizon 5", "The Crew", "Need for Speed"],
    words: [[/forza horizon|the crew|need for speed|\bnfs\b|test drive unlimited|burnout paradise|midnight club|\bmotorfest\b|\bwheelman\b/, 6], [/\bforza\b/, 3], [/open[- ]world (racing|racer|driving|car)|(racing|driving|car) game (in|on|with) an? (open|big) (world|map)|street racing|free ?roam(ing)?/, 5], [/\bopen[- ]world\b|\bbig map\b|\bcops?\b|\bpolice chases?\b|\bpursuits?\b|\bcar meets?\b|\bfestival\b|\bstreet\b/, 2], [/\bcars?\b|\bdriv(e|ing)\b|\bexplor(e|ing)\b/, 1]],
    sheet: "players=solo+online-small; sides=ffa; view=third-person; camera=follow; session=open; win=race; failure=respawn; save=anytime; world=save; saveRule=free; carry=unlocks+levels; difficulty=chosen; business=premium; time=realtime; timeControl=none; worldShape=open; worldMaking=handmade; activity=race+explore+collect; control=vehicle; movement=physics; enemies=rivals+chase; arrivals=placed; health=none; powers=no; hazards=no; areas=yes; things=no; spawn=fixed; items=none; money=shop; making=none; growth=gear; characters=talk; tasks=yes; scoring=places; records=yes; rewards=formula; matchStructure=single; tieBreak=stat; competitive=both; groupShape=drop-in; talking=chat; voting=no; vision=all; vehicles=yes; days=days+seasons+weather; crowd=dozens; scaling=none",
    why: {"worldShape":"one big map to drive around freely","session":"drive as long as you like","activity":"race, explore and collect cars","tasks":"events dotted over the map say where to go next","enemies":"rival racers, and police who chase you","money":"earn money to buy and tune cars","days":"day, night, seasons and weather","groupShape":"friends drop into your world"},
    signals: [{ q: "worldShape", a: "open", w: 3 }, { q: "session", a: "open", w: 2 }, { q: "items", a: "pickups", w: -1 }],
    games: []
  },
  {
    id: "kart-racing", name: "Kart and item racing", family: "sports-racing", pack: "racing",
    line: "Arcade racing with items and drifts",
    examples: ["Mario Kart 8", "Sonic Racing CrossWorlds", "Crash Team Racing"],
    words: [[/mario kart|sonic (racing|team racing|all-stars racing)|crossworlds|crash team racing|\bctr\b|diddy kong racing|team sonic racing|kartrider|\bkart racer\b|chocobo gp|garfield kart|nickelodeon kart|disney speedstorm|\bbuild a? ?kart\b/, 6], [/\bkarts?\b|\bkart racing\b|item racing|racing with (items|weapons|power-?ups)|combat racing|battle racing/, 5], [/\bitem box(es)?\b|\bpower-?ups?\b|\bbanana(s| peels?)?\b|\bshells?\b|\bdrift boost\b|\bmini-?turbos?\b|\bboost pads?\b/, 2], [/\bdrift(ing)?\b|\bcups?\b|\bcartoon\b|\bitems?\b|\bweapons?\b|\bsilly\b/, 1]],
    sheet: "players=solo+couch+online-small; sides=ffa; view=third-person; camera=follow; session=match; win=race; failure=respawn; save=scores; world=match; carry=unlocks; difficulty=chosen; business=premium; time=realtime; timeControl=pause; worldShape=track; worldMaking=handmade; activity=race; control=vehicle; movement=physics; enemies=rivals; arrivals=placed; health=none; powers=no; hits=projectile; hazards=yes; areas=no; things=no; spawn=start; items=pickups; money=none; making=none; growth=none; characters=none; tasks=no; scoring=places; records=yes; rewards=grade; matchStructure=cup; tieBreak=stat; competitive=both; groupShape=any; talking=chat; voting=yes; vision=all; vehicles=yes; days=none; crowd=dozens; scaling=none",
    why: {"items":"drive through item boxes to grab a random item","hits":"thrown shells and items fly at other racers","players":"split-screen on a sofa or online","matchStructure":"four races make a cup","scoring":"points for each finishing place","voting":"players vote for the next track","hazards":"bananas, pits and traps on the track","failure":"fall off and you are put back on"},
    signals: [{ q: "items", a: "pickups", w: 3 }, { q: "hits", a: "projectile", w: 2 }, { q: "worldShape", a: "open", w: -2 }],
    games: ["mario-kart-8"]
  },
  /* Party and social */
  {
    id: "party", name: "Party board and minigames", family: "party-social", pack: "party",
    line: "A board or playlist of short minigames with friends",
    examples: ["Mario Party", "1-2-Switch", "WarioWare", "Jackbox-style nights"],
    words: [[/mario party|1-2-switch|warioware|jackbox-style|pummel party|wii party|clubhouse games|\bboomerang fu\b|ultimate chicken horse|\bbishi bashi\b|move or die|crash bash/, 6], [/\bparty games?\b|\bparty board\b|\bboard ?game party\b|\bmini-?games?\b|\bmicro-?games?\b|games? nights?/, 5], [/\bboard\b|\bdice\b|\bnights?\b|\bplaylist\b|\bsofa\b|\bcouch\b|\bfamily\b/, 2], [/\bfriends\b|\bparty\b|\bsilly\b/, 1]],
    sheet: "players=couch+online-small; sides=ffa; view=top-down; camera=fixed; session=match; win=rule; failure=none; save=scores; world=match; carry=unlocks; difficulty=chosen; business=premium; time=turns+realtime; turnOrder=alternate; timeControl=pause; worldShape=tiles; worldMaking=handmade; activity=minigames; control=one; movement=steps; enemies=none; health=none; powers=no; hazards=no; areas=yes; things=yes; spawn=start; items=slots; money=shop; making=none; growth=none; characters=none; tasks=no; scoring=collecting; records=no; rewards=formula; matchStructure=show; tieBreak=stat; competitive=casual; groupShape=exact; talking=chat; voting=no; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"activity":"a run of short minigames","time":"take turns on the board, then everyone plays at once","movement":"roll dice and move along board spaces","win":"whoever holds the most stars at the end wins","matchStructure":"a show of turns and minigames","items":"carry a few items to use on your turn","competitive":"casual fun, no ranking","groupShape":"a set number of players for each board"},
    signals: [{ q: "activity", a: "minigames", w: 3 }, { q: "time", a: "turns", w: 2 }, { q: "movement", a: "steps", w: 1 }],
    games: []
  },
  {
    id: "elimination-show", name: "Elimination show", family: "party-social", pack: "party",
    line: "Rounds of obstacle races and games; losers drop out",
    examples: ["Fall Guys", "Stumble Guys", "Squid Game-style"],
    words: [[/fall guys|stumble guys|squid game|\bbean ?guys\b|takeshi'?s castle|wipeout show|total wipeout|fall ?guys-like|knockout city|\bthe floor is lava\b/, 6], [/elimination (show|rounds?|game)|game show|\bobstacle (course|race)s?\b|knock-?out rounds?|last one standing|losers? (drop|are knocked|get eliminated|are eliminated)|\bqualif(y|ied|ying)\b/, 5], [/\beliminat(e|ed|ion)\b|\bround(s)? (of|after)\b|\bobstacles?\b|\bcrowns?\b/, 2], [/\b(40|50|60|100|forty|fifty|sixty|hundred) players\b|until (only )?one (is|player is) left|last (one|player) (left|standing)|\bsurvive each round\b/, 4], [/\bbeans?\b|\bwobbly\b|\bshow\b/, 1]],
    sheet: "players=online-large; sides=ffa; view=third-person; camera=follow; session=match; win=last; failure=out; save=server; world=match; carry=unlocks; difficulty=fixed; business=pass; time=realtime; timeControl=none; worldShape=levels; worldMaking=shuffled; activity=race+minigames; control=one; movement=physics; enemies=none; health=none; powers=no; hazards=yes; areas=yes; things=no; spawn=start; items=wear; money=shop; making=none; growth=none; characters=none; tasks=daily; scoring=places; records=yes; rewards=formula; matchStructure=show; tieBreak=extra-round; competitive=casual; groupShape=parties; talking=pings; voting=no; vision=all; vehicles=no; days=none; crowd=dozens; scaling=none",
    why: {"players":"dozens of players online in one show","win":"the last one left after the final round wins","failure":"lose a round and you are out of the show","matchStructure":"rounds get smaller until the final","worldMaking":"rounds are picked at random from a pool","activity":"obstacle races and team games","hazards":"spinning bars, slime and pushers knock you about","business":"free with a season pass and outfits"},
    signals: [{ q: "failure", a: "out", w: 3 }, { q: "players", a: "online-large", w: 2 }, { q: "win", a: "last", w: 1 }],
    games: ["fall-guys"]
  },
  {
    id: "social-deduction", name: "Social deduction", family: "party-social", pack: "social-deduction",
    line: "Find the impostor by talking and voting",
    examples: ["Among Us", "Werewolf", "Town of Salem"],
    words: [[/among us|\bwerewolf\b|town of salem|\bmafia\b|secret hitler|the resistance|\bavalon\b|lockdown protocol|trouble in terrorist town|\bttt\b|goose goose duck|feign|\bblood on the clocktower\b|the ship murder party|\bdread hunger\b|project winter/, 6], [/social deduction|\bimpostors?\b|\bimposters?\b|\btraitors?\b|hidden roles?|\bsus\b|who is the (killer|traitor|impostor)|find the (killer|traitor|impostor|spy)/, 5], [/\bvote (out|off)\b|\bvoting\b|\bmeetings?\b|\bsecret roles?\b|\bliars?\b|\bbluff(ing)?\b|\bcrewmates?\b|\baccuse\b/, 2], [/\btasks?\b|\bspy\b|\bsuspects?\b/, 1]],
    sheet: "players=online-small; sides=secret; view=top-down; camera=follow; session=match; win=sides+vote+objectives; failure=out; save=none; world=match; carry=unlocks; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=arena; worldMaking=handmade; activity=deduce+talk+solve; control=one; movement=character; enemies=none; health=one-hit; powers=yes; hits=melee; hazards=no; areas=yes; things=yes; spawn=fixed; items=none; money=none; making=none; growth=none; characters=none; tasks=yes; scoring=none; records=no; rewards=none; matchStructure=single; competitive=casual; groupShape=host-world; talking=chat+speech; voting=yes; vision=fog; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"sides":"a few secret impostors hide among the crew","voting":"meetings where everyone votes someone out","talking":"argue it out in chat or by voice","tasks":"the crew wins by finishing jobs around the map","health":"one hit and you are out","failure":"out players watch or help as ghosts","vision":"you only see what your light reaches","powers":"impostors wait between kills"},
    signals: [{ q: "sides", a: "secret", w: 3 }, { q: "voting", a: "yes", w: 2 }, { q: "sides", a: "asymmetric", w: -2 }],
    games: ["among-us"]
  },
  {
    id: "party-trivia", name: "Trivia, drawing and guessing", family: "party-social", pack: "party",
    line: "Answer, draw, guess and vote",
    examples: ["Jackbox", "Gartic Phone", "Trivia Crack", "Kahoot"],
    words: [[/\bjackbox\b|gartic phone|trivia crack|\bkahoot\b|you don'?t know jack|skribbl|quiplash|drawful|pictionary|fibbage|buzz! ?quiz|\bbuzz quiz\b|trivia murder party|\bcodenames\b|dress to impress|family feud|\bgeoguessr\b|heads up/, 6], [/\btrivia\b|\bquiz(zes)?\b|\bpub quiz\b|drawing (and|&) guessing|draw (and|&) guess|guess the (word|drawing|picture|song)|\bquestions? and answers?\b/, 5], [/\bguess(ing)?\b|\bdraw(ing)?\b|\bvote for\b|\bfunniest\b|\bprompts?\b|\banswers?\b|\bphones? as controllers?\b|\broom code\b/, 2], [/\bquestions?\b|\bvote\b|\bfriends\b/, 1]],
    sheet: "players=couch+online-small; sides=ffa; view=fixed-screen; camera=fixed; session=match; win=rule; failure=none; save=none; world=match; carry=nothing; difficulty=fixed; business=premium; time=realtime; turnOrder=simultaneous; timeControl=none; worldShape=screen; worldMaking=shuffled; activity=minigames+deduce+talk; control=one; movement=steps; enemies=none; health=none; powers=no; hazards=no; areas=no; things=no; spawn=start; items=none; money=none; making=none; growth=none; characters=none; tasks=no; scoring=direct; records=no; rewards=formula; matchStructure=rounds; tieBreak=draw; competitive=casual; groupShape=host-world; talking=speech; voting=yes; vision=hands; vehicles=no; days=none; crowd=dozens; scaling=none",
    why: {"worldShape":"one shared screen, everyone answers on their phone","time":"everyone answers at once against a timer","voting":"vote for the funniest answer or best drawing","scoring":"points go straight to right or popular answers","vision":"you only see your own answer until the reveal","groupShape":"the host shares a room code","worldMaking":"questions and prompts are shuffled each game","talking":"players laugh and shout in the same room"},
    signals: [{ q: "worldShape", a: "screen", w: 3 }, { q: "voting", a: "yes", w: 2 }, { q: "scoring", a: "direct", w: 1 }],
    games: []
  },
  {
    id: "coop-chaos", name: "Co-op chaos", family: "party-social", pack: "party",
    line: "Work together under pressure; it goes wrong in funny ways",
    examples: ["Overcooked 2", "PlateUp!", "Moving Out"],
    words: [[/overcooked|plateup|moving out|\bunrailed\b|lovers in a dangerous spacetime|tools up|\bcatastronauts\b|\bastroneer\b|\bkeep talking and nobody explodes\b|\bbomb squad\b|death squared|out of space|cook,? serve|\bbiped\b|we were here|pico park/, 6], [/co-?op chaos|chaotic co-?op|work together under pressure|panic(ky)? co-?op|teamwork chaos|frantic co-?op|shout at each other|everything goes wrong/, 5], [/\bkitchens?\b|\borders?\b|\bchaos\b|\bchaotic\b|\bdeliver(y|ies)?\b/, 2], [/\bco-?op\b|\bteam ?work\b|\bwork together\b|\bcooperat(e|ive)\b/, 2], [/\bfriends\b|\bfunny\b|\bpressure\b|\btimer\b/, 1]],
    sheet: "players=solo+couch+online-small; sides=coop; view=top-down; camera=fixed; session=minutes; win=timer; failure=none; save=scores; world=run; carry=unlocks; difficulty=fixed; business=premium; time=realtime; timeControl=pause; worldShape=levels; worldMaking=handmade; activity=manage+minigames; control=one; movement=character; enemies=none; health=none; powers=no; hazards=yes; areas=yes; things=yes; spawn=start; items=carry; money=none; making=queue; growth=none; characters=none; tasks=yes; scoring=objectives; records=yes; rewards=grade; matchStructure=single; competitive=casual; groupShape=drop-in; talking=chat; voting=no; vision=all; vehicles=no; days=none; crowd=few; scaling=targets",
    why: {"sides":"everyone works together against the clock","win":"finish as many jobs as you can before time runs out","rewards":"one to three stars for each level","items":"carry ingredients and things to where they are needed","making":"jobs pass through steps, like chop, cook, serve","hazards":"fire, gaps and moving floors cause chaos","scaling":"more players means more orders to fill","camera":"one screen shows the whole level"},
    signals: [{ q: "sides", a: "coop", w: 3 }, { q: "rewards", a: "grade", w: 2 }, { q: "sides", a: "ffa", w: -2 }],
    games: ["overcooked-2"]
  },
  {
    id: "prop-hunt", name: "Hide and seek / prop hunt", family: "party-social", pack: "social-deduction",
    line: "Hide as objects or in places; seekers find you",
    examples: ["Prop Hunt", "Hide and Seek", "Murder Mystery 2"],
    words: [[/prop hunt|hide and seek|hide-and-seek|murder mystery 2|\bmm2\b|gorilla tag|hide online|\bwitch it\b|\bfreeze tag\b|\bmurder mystery\b|\bdoors roblox\b|garry'?s mod prop/, 6], [/\bhiders? (and|vs|versus) seekers?\b|\bseekers?\b|\bhiders?\b|\bdisguise as (objects?|props?|furniture)\b|\bturn into (objects?|props?)\b|\bplay tag\b|\btag game\b/, 5], [/\bhid(e|ing)\b|\bprops?\b|\bdisguis(e|ed|es)\b|\bseek(ing)?\b|\bblend in\b|\btagg(ed|ing)\b/, 2], [/mystery 2\b/, 3], [/\bfind\b|\bcounting\b|\bsheriff\b/, 1]],
    sheet: "players=online-small; sides=asymmetric; view=third-person; camera=follow; session=match; win=timer+last-team; failure=out; save=server; world=match; carry=unlocks; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=arena; worldMaking=handmade; activity=sneak+deduce+explore; control=one; movement=character; enemies=none; health=health; powers=yes; hits=melee; hazards=no; areas=yes; things=no; spawn=fixed; items=none; money=none; making=none; growth=none; characters=none; tasks=no; scoring=kills; records=no; rewards=formula; matchStructure=rounds; tieBreak=draw; competitive=casual; groupShape=drop-in; talking=chat+proximity; voting=no; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"sides":"a few seekers against many hiders","win":"hiders win if any last the timer; seekers win if not","activity":"hide, look closely, and search the map","failure":"found players are out, or join the seekers","powers":"taunts and scans with a wait between uses","matchStructure":"roles swap each round","talking":"hear voices close by","scoring":"points for each player found"},
    signals: [{ q: "sides", a: "asymmetric", w: 3 }, { q: "activity", a: "sneak", w: 2 }, { q: "voting", a: "yes", w: -2 }],
    games: []
  },
  {
    id: "physics-party", name: "Wobbly physics party", family: "party-social", pack: "party",
    line: "Floppy characters brawl or solve together",
    examples: ["Gang Beasts", "Human: Fall Flat", "Party Animals"],
    words: [[/gang beasts|human:? fall flat|party animals|stick fight|totally reliable delivery|heave ho|\bwobbly life\b|\bclumsy\b ninja|\bspiderheck\b|\bboneless\b|\bshove\b party|\brubber bandits\b/, 6], [/\bwobbly\b|\bfloppy\b|\bragdolls?\b|\bjelly(-| )?like\b|physics (brawl|brawler|party|fights?)|\bwobbly physics\b/, 5], [/\bbrawl(s|ing|er)?\b|\bgrab(bing)?\b|\bthrow (each other|them) off\b|\bpunch(ing)?\b|\bpush (each other|people) off\b|\bclumsy\b|\bslapstick\b/, 2], [/\bphysics\b|\bfriends\b|\bsilly\b|\bfunny\b/, 1]],
    sheet: "players=couch+online-small; sides=ffa; view=third-person; camera=fixed; session=match; win=last; failure=out; save=scores; world=match; carry=unlocks; difficulty=fixed; business=premium; time=realtime; timeControl=none; worldShape=arena; worldMaking=handmade; activity=fight+minigames; control=one; movement=physics; enemies=none; health=resources; powers=no; hits=melee; hazards=yes; areas=no; things=yes; spawn=start; items=pickups; money=none; making=none; growth=none; characters=none; tasks=no; scoring=places; records=no; rewards=none; matchStructure=rounds; tieBreak=draw; competitive=casual; groupShape=drop-in; talking=chat; voting=no; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"movement":"floppy bodies flail and stumble with physics","activity":"grab, punch and throw each other","win":"the last one still on the stage wins the round","health":"take enough hits and you are knocked dizzy","hazards":"drops, grinders and moving platforms","failure":"thrown off the stage, you sit out the round","matchStructure":"first to win a few rounds","things":"levers, ladders and props to grab"},
    signals: [{ q: "movement", a: "physics", w: 3 }, { q: "activity", a: "fight", w: 2 }, { q: "players", a: "online-large", w: -1 }],
    games: []
  },
  {
    id: "shared-world", name: "Hangout", family: "party-social", pack: "shared-world",
    line: "A place to meet, talk, dress up and play together",
    examples: ["VRChat", "Rec Room", "Fortnite hubs"],
    words: [[/vrchat|rec room|fortnite hubs?|horizon worlds|second life|\bhabbo\b|club penguin|\bimvu\b|\bzepeto\b|party royale|\bspatial\b|\bgather town\b|\bneos vr\b|resonite|\bplaystation home\b/, 6], [/horizon worlds|party royale/, 3], [/\bhang ?outs?\b|\bhang out\b|social (space|world|hub|vr|game)|\bmeet ?ups?\b|virtual world|\bmetaverse\b|\bsocial hub\b|\blobby world\b|\bchill (spot|zone|hangout)\b/, 5], [/\bhubs?\b|\bavatars?\b|\bdress up\b|\bchat(ting)?\b|\bmeet (people|friends|new people)\b|\bconcerts?\b|\bemotes?\b|\bclubs?\b/, 2], [/\bfriends\b|\bsocial\b|\btalk(ing)?\b|\bvr\b/, 1]],
    sheet: "players=online-large; sides=social; view=first-person; camera=follow; session=open; win=none; failure=none; save=server; world=shared; carry=unlocks; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=hub; worldMaking=handmade; activity=talk+explore+minigames; control=one; movement=character; enemies=none; health=none; powers=no; hazards=no; areas=yes; things=yes; spawn=fixed; items=wear+carry; money=shop+trade; making=none; growth=none; characters=none; tasks=daily; scoring=none; records=no; rewards=none; competitive=casual; groupShape=drop-in; private=yes; talking=proximity+chat+speech; voting=no; vision=all; vehicles=no; days=none; crowd=dozens; scaling=none",
    why: {"sides":"nobody wins or loses; people just hang out","win":"no winning, you come to meet people","activity":"talk, look around and play small games","talking":"voice you hear when people are near you","worldShape":"a hub with doors to many rooms and worlds","items":"outfits to wear and things to hold","private":"friends can open a private room","business":"free, with outfits and extras to buy"},
    signals: [{ q: "sides", a: "social", w: 3 }, { q: "activity", a: "talk", w: 2 }, { q: "time", a: "real-world", w: -2 }],
    games: []
  },
  {
    id: "roleplay-town", name: "Roleplay town", family: "party-social", pack: "shared-world",
    line: "Live a pretend life in a town: jobs, houses, cars",
    examples: ["Brookhaven", "Bloxburg", "GTA roleplay servers"],
    words: [[/brookhaven|bloxburg|gta (rp|roleplay)|fivem|\bdarkrp\b|adopt me|livetopia|berry avenue|\bberry ave\b|roleplay servers?|nopixel|maple hospital|emergency response liberty county|\berlc\b/, 6], [/\broleplay(ing)?\b|\brole-?play(ing)?\b|\brp town\b|\brp server\b|\bpretend life\b|\blife roleplay\b|\btown roleplay\b/, 5], [/\bjobs?\b|\bhouses?\b|\bhomes?\b|\bpolice\b|\bhospital\b|\bfirefighters?\b|\bpretend\b|\bneighbou?rhood\b|\bcity life\b/, 2], [/\btown\b|\bcars?\b|\brp\b|\bfamily\b/, 1]],
    sheet: "players=online-large; sides=social; view=third-person; camera=follow; session=open; win=none; failure=respawn; save=server; world=shared; carry=base+unlocks; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=open; worldMaking=handmade; activity=talk+build+explore; control=one; movement=character; enemies=none; health=none; powers=no; hazards=no; areas=yes; things=yes; spawn=fixed; items=carry+wear; money=shop+build; making=none; placement=furniture; growth=none; characters=none; tasks=no; scoring=none; records=no; rewards=none; competitive=casual; groupShape=drop-in; private=no; talking=chat+proximity; voting=no; vision=all; vehicles=yes; days=days; crowd=dozens; scaling=none",
    why: {"activity":"make up stories, build a home and explore town","win":"no winning, you play a pretend life","placement":"furnish your own house room by room","money":"earn from jobs to buy houses and furniture","vehicles":"drive cars, buses and police cars","areas":"a school, hospital and police station to visit","talking":"chat in character with people nearby","days":"day and night change around the town"},
    signals: [{ q: "placement", a: "furniture", w: 3 }, { q: "vehicles", a: "yes", w: 2 }, { q: "time", a: "real-world", w: -2 }],
    games: []
  },
  {
    id: "rhythm", name: "Rhythm and music", family: "party-social", pack: "rhythm",
    line: "Hit notes in time to music",
    examples: ["Beat Saber", "Guitar Hero", "Just Dance", "Fortnite Festival"],
    words: [[/beat saber|guitar hero|just dance|fortnite festival|rock band|dance dance revolution|\bddr\b|\bosu\b|pistol whip|synth riders|taiko|hi-fi rush|crypt of the necrodancer|thumper|\bdjmax\b|project diva|rhythm heaven|friday night funkin|piano tiles|cadence of hyrule|sayonara wild hearts/, 6], [/\brhythm\b|\bmusic game\b|\bdance game\b|\bon (the )?beat\b|\bto the beat\b|\bin time (to|with) (the )?music\b|\bhit (the )?notes\b/, 5], [/\bnotes?\b|\bsongs?\b|\bbeats?\b|\bdanc(e|ing)\b|\bguitar\b|\bdrums?\b|\bsoundtrack\b|\bconcert\b|\bfestival\b/, 2], [/\bmusic(al)?\b|\bcombo\b/, 1]],
    sheet: "players=solo+couch+online-small; sides=ffa; view=first-person; camera=fixed; session=minutes; win=rule; failure=run-over; save=scores; world=run; carry=unlocks; difficulty=chosen; business=premium; time=music; timeControl=pause; worldShape=levels; worldMaking=handmade; activity=music; control=one; movement=character; enemies=none; health=resources; growMax=no; powers=yes; hazards=no; areas=no; things=no; spawn=start; items=none; money=none; making=none; growth=none; characters=none; tasks=no; scoring=formula; records=yes; rewards=grade; matchStructure=single; tieBreak=stat; competitive=both; groupShape=any; talking=chat; voting=no; vision=all; vehicles=no; days=none; crowd=dozens; scaling=none",
    why: {"time":"everything happens on the beat of the song","worldShape":"each song is its own level","scoring":"points for timing, multiplied by your combo","rewards":"a letter grade or stars for each song","health":"a meter drops as you miss notes","failure":"miss too much and the song stops","difficulty":"pick easy to expert for each song","powers":"a boost to save up and set off"},
    signals: [{ q: "time", a: "music", w: 3 }, { q: "activity", a: "music", w: 3 }],
    games: ["beat-saber"]
  },
  /* Quick and casual */
  {
    id: "hyper-casual", name: "One-touch casual", family: "quick-casual", pack: "platformer",
    line: "One simple action, short tries, play again",
    examples: ["Flappy Bird", "Helix Jump", "Crossy Road", "Stack"],
    words: [[/flappy bird|helix jump|crossy road|^ stack $|stack ball|run race 3d|helicopter game|\bstack the blocks\b|color switch|colour switch|aquapark|\bvoodoo\b|knife hit|tower stack|jetpack joyride|doodle jump/, 6], [/hyper-?casual|one[- ]?(tap|touch|button)|tap to (jump|flap|fly|play)|\bsimple mobile game\b|\btap game\b/, 5], [/\btaps?\b|\btapping\b|\bflap\b|\bendless\b|\bhigh score\b|\bbeat your score\b|\bplay again\b|\bquick tries\b|\bad breaks?\b/, 2], [/\bmobile\b|\bsimple\b|\bcasual\b|\bphone\b/, 1]],
    sheet: "players=solo; sides=coop; view=side; camera=follow; session=minutes; win=none; failure=run-over; save=scores; world=run; carry=unlocks; difficulty=scaling; business=cosmetics; time=realtime; timeControl=none; worldShape=levels; worldMaking=generated; activity=score; control=one; movement=physics; enemies=none; health=one-hit; growMax=no; powers=no; hazards=yes; areas=no; things=no; spawn=start; items=pickups; money=shop; making=none; growth=none; characters=none; tasks=daily; scoring=direct; records=yes; rewards=none; competitive=casual; groupShape=any; vision=all; vehicles=no; days=none; crowd=few; scaling=none",
    why: {"health":"one touch of anything and the try is over","failure":"a new try starts at once","session":"a try lasts seconds or minutes","worldMaking":"the course is made fresh every try","difficulty":"it speeds up the longer you last","records":"your best score is kept to beat","win":"no winning, only a better score","money":"pick up gems to unlock new skins"},
    signals: [{ q: "health", a: "one-hit", w: 2 }, { q: "worldMaking", a: "generated", w: 2 }, { q: "growth", a: "unlock-moves", w: -2 }],
    games: []
  },
  {
    id: "io-arena", name: "Grow-to-win .io arena", family: "quick-casual", pack: "party",
    line: "Eat or collect to grow, avoid bigger players",
    examples: ["agar.io", "slither.io", "Hole.io", "Paper.io"],
    words: [[/agar ?io|slither ?io|hole ?io|paper ?io|diep ?io|snake ?io|surviv ?io|krunker|katamari|wormate|\bdeeeep ?io\b|mope ?io|starve ?io|\bevo ?io\b|zombs ?io|little big snake/, 6], [/\bio games?\b|\bdot io\b|grow (bigger|bigger and bigger|to win)|\beat (smaller|other) players\b|\bget bigger\b/, 5], [/\bio\b|\beat(ing)? (things|blobs|dots|pellets)\b|\bblobs?\b|\bcells?\b|\bgrow(s|ing)?\b|\bswallow\b|\bbigger players?\b|\bleaderboards?\b/, 2], [/\bbrowser\b|\bdots\b|\bpellets\b/, 1]],
    sheet: "players=online-large; sides=ffa; view=top-down; camera=follow; session=minutes; win=none; failure=run-over; save=none; world=shared; carry=nothing; difficulty=fixed; business=cosmetics; time=realtime; timeControl=none; worldShape=arena; worldMaking=generated; activity=collect+fight+survive; control=one; movement=character; enemies=rivals; arrivals=endless; health=one-hit; growMax=yes; powers=yes; hits=melee; hazards=yes; areas=no; things=no; spawn=random; items=pickups; money=none; making=none; growth=levels; characters=none; tasks=no; scoring=collecting; records=yes; rewards=none; matchStructure=single; competitive=casual; groupShape=drop-in; talking=chat; voting=no; vision=fog; vehicles=no; days=none; crowd=hundreds; scaling=none",
    why: {"activity":"eat dots to grow, eat smaller players, avoid bigger ones","growMax":"the more you eat, the bigger you get","failure":"get eaten and you start again tiny","win":"no winning, only the top spot on the board","spawn":"you appear somewhere random on the map","world":"one big map that never resets while you play","records":"a live leaderboard of the biggest players","crowd":"hundreds of dots and players at once"},
    signals: [{ q: "growMax", a: "yes", w: 2 }, { q: "failure", a: "run-over", w: 2 }, { q: "spawn", a: "random", w: 1 }],
    games: []
  },
  {
    id: "merge", name: "Merge games", family: "quick-casual", pack: "board-puzzle",
    line: "Combine items into better ones on a board",
    examples: ["Merge Mansion", "Merge Dragons", "Travel Town"],
    words: [[/merge mansion|merge dragons|travel town|gossip harbou?r|triple town|merge magic|love \& pies|love and pies|seaside escape|evermerge|\b2048\b|suika|watermelon game|merge gardens|merge county/, 6], [/\bmerge(s|d)?\b|\bmerging\b|combine (items|things|objects) into|\bmerge game\b|\bmerge puzzle\b/, 5], [/\bcombine\b|\bthree of the same\b|\btwo of the same\b|\bgenerators?\b|\brenovat(e|ing|ion)\b|\bupgrade (them|items)\b|\bboard of (items|tiles)\b/, 2], [/\bmansion\b|\bboard\b|\bitems\b|\bstory\b/, 1]],
    sheet: "players=solo; sides=coop; view=top-down; camera=fixed; session=minutes; win=none; failure=none; save=server; world=save; carry=base+story; difficulty=fixed; business=energy; time=realtime+real-world; timeControl=none; worldShape=tiles; worldMaking=handmade; activity=collect+build+solve; control=pieces; movement=steps; enemies=none; health=none; powers=no; hazards=no; areas=yes; things=no; spawn=random; items=none; money=shop; making=machines; placement=grid; growth=none; characters=talk; tasks=yes; scoring=none; records=no; rewards=none; competitive=casual; vision=fog; vehicles=no; days=none; crowd=dozens; scaling=none",
    why: {"activity":"drag two of the same together to make a better one","making":"tap generators to make new items","placement":"everything sits on a grid board","tasks":"orders ask for items you must merge up to","business":"energy runs out and refills over real time","carry":"a house or town you restore, and a story","vision":"parts of the board are locked until you clear them","characters":"people with stories who place the orders"},
    signals: [{ q: "making", a: "machines", w: 2 }, { q: "business", a: "energy", w: 2 }, { q: "control", a: "pieces", w: 1 }],
    games: []
  },
  {
    id: "location-ar", name: "Walk-around AR", family: "quick-casual", pack: "shared-world",
    line: "Play by walking in the real world",
    examples: ["Pokémon GO", "Dragon Quest Walk", "Monster Hunter Now"],
    words: [[/pok ?mon go|pokemon go|dragon quest walk|monster hunter now|\bingress\b|jurassic world alive|pikmin bloom|harry potter wizards unite|minecraft earth|\bperidot\b|orna|geocach(e|ing)|zombies,? run/, 6], [/\baugmented reality\b|\b(walk|walking) around (the )?(real world|town|outside|your town|your city)\b|location[- ]based|real[- ]world (map|walking|locations?)|\bwalk to play\b|\bgps game\b/, 5], [/\bmon go\b|\bhunter now\b|\bquest walk\b|\bpikmin bloom\b/, 8], [/\bar\b|\bgps\b|\breal world\b|\bwalk(ing)?\b|\bstep(s| count)\b|\boutdoors?\b|\bnearby\b|\blandmarks?\b/, 2], [/\bphone\b|\bmap\b|\bcatch\b/, 1]],
    sheet: "players=massive; sides=crews; view=third-person; camera=follow; session=minutes; win=none; failure=none; save=server; world=shared; carry=levels+unlocks; difficulty=fixed; business=cosmetics; time=real-world; timeControl=none; worldShape=shared; worldMaking=generated; activity=collect+explore+fight; control=one; movement=character; arrivals=encounters+bosses; health=health; growMax=yes; powers=yes; hits=projectile; hazards=no; areas=yes; things=yes; spawn=random; items=slots; money=shop; making=none; growth=levels; characters=none; tasks=daily; scoring=none; records=yes; rewards=formula; competitive=casual; groupShape=drop-in; talking=pings; voting=no; vision=fog; vehicles=no; days=days+weather; crowd=dozens; enemyRespawn=timed; scaling=enemies",
    why: {"time":"the game follows the real clock and real places","worldMaking":"the map is built from real streets","movement":"you move by walking in the real world","arrivals":"creatures turn up near you; raids at landmarks","session":"a few minutes on a walk, many times a day","days":"real day, night and weather change what appears","sides":"pick a team and hold places for it","scaling":"raids get tougher for bigger groups"},
    signals: [{ q: "time", a: "real-world", w: 3 }, { q: "worldMaking", a: "generated", w: 1 }, { q: "players", a: "massive", w: 1 }],
    games: ["pokemon-go"]
  },
  {
    id: "maze-arcade", name: "Maze arcade", family: "quick-casual", pack: "platformer",
    line: "Classic maze chases and grids",
    examples: ["Pac-Man", "Bomberman", "Snake", "Frogger"],
    words: [[/pac-?man|\bbomberman\b|\bfrogger\b|^ snake $|snake game|\bnokia snake\b|\bdig dug\b|\bqix\b|lode runner|\bcentipede\b|\bmr do\b|\bmaze craze\b|\btron\b light ?cycles?/, 6], [/maze (arcade|chase|game)|retro arcade|classic arcade|arcade maze|\bgrid chase\b/, 5], [/\bmazes?\b|\bghosts? chas(e|ing)\b|\bpellets?\b|\bdots\b|\bpower pellets?\b|\bbombs? (blast|explode)\b|\bcross the road\b|\bsnake\b/, 2], [/\barcade\b|\bretro\b|\bgrid\b|\blives\b/, 1]],
    sheet: "players=solo+couch; sides=coop; view=top-down; camera=fixed; session=minutes; win=lives-out; failure=lives; save=scores; world=run; carry=nothing; difficulty=scaling; business=premium; time=realtime; timeControl=pause; worldShape=screen; worldMaking=handmade; activity=collect+survive+score; control=one; movement=steps; enemies=chase+paths; arrivals=placed; health=one-hit; growMax=no; powers=no; hazards=yes; areas=yes; things=no; spawn=fixed; items=pickups; money=none; making=none; growth=none; characters=none; tasks=no; scoring=collecting; records=yes; rewards=none; matchStructure=single; competitive=casual; groupShape=any; vision=all; vehicles=no; days=none; crowd=few; enemyRespawn=timed; scaling=none",
    why: {"worldShape":"one screen-sized maze at a time","movement":"you move along the lanes of a grid","enemies":"enemies chase you or patrol set routes","failure":"caught and you lose a life","win":"play until your lives run out, for a high score","difficulty":"each new board is faster","items":"power-ups let you turn the tables for a moment","records":"a high-score table"},
    signals: [{ q: "movement", a: "steps", w: 2 }, { q: "enemies", a: "chase", w: 2 }, { q: "worldShape", a: "screen", w: 2 }],
    games: []
  },
  {
    id: "paddle-pinball", name: "Ball, paddle and pinball", family: "quick-casual", pack: "platformer",
    line: "Bounce a ball to break or score",
    examples: ["Breakout", "Peggle", "Pinball FX", "Monster Strike"],
    words: [[/\bbreakout\b|\barkanoid\b|\bpeggle\b|pinball fx|monster strike|\bballz\b|demon'?s tilt|space cadet|\bpong\b|bricks breaker|brick breaker|zen pinball|\bpachinko\b|roll(ing)? (the )?ball into/, 6], [/\bpinball\b|brick[- ]break(er|ing)|break (the )?bricks|\bpaddle\b|\bflippers?\b/, 5], [/\bbricks?\b|\bbounc(e|es|ing)\b|\bbumpers?\b|\bpegs?\b|\bricochet\b|\bball\b/, 2], [/\barcade\b|\btilt\b/, 1]],
    sheet: "players=solo; sides=coop; view=fixed-screen; camera=fixed; session=minutes; win=board-full; failure=lives; save=scores; world=run; carry=unlocks; difficulty=scaling; business=premium; time=realtime; timeControl=pause; worldShape=screen; worldMaking=handmade; activity=score; control=one; movement=physics; enemies=none; health=none; powers=no; hazards=yes; areas=yes; things=yes; spawn=fixed; items=pickups; money=none; making=none; growth=none; characters=none; tasks=no; scoring=formula; records=yes; rewards=none; matchStructure=single; competitive=casual; groupShape=any; vision=all; vehicles=no; days=none; crowd=dozens; scaling=none",
    why: {"movement":"the ball bounces and rolls with physics","win":"clear every brick or peg on the board","failure":"lose the ball past your paddle and lose a life","worldShape":"one screen-sized board","things":"flippers, bumpers and ramps to hit","scoring":"points for each hit, with combos and bonuses","items":"falling power-ups change paddle or ball","records":"a high-score table"},
    signals: [{ q: "movement", a: "physics", w: 2 }, { q: "win", a: "board-full", w: 2 }, { q: "view", a: "fixed-screen", w: 1 }],
    games: []
  }
];

export const KIND_BY_ID = new Map(KINDS.map((k) => [k.id, k]));

/** The packs that are only a base today (no kind of the same name): the kind an older saved game on one of them shows as. */
export const PACK_DEFAULT_KIND = { 'action-rpg': 'action-adventure', 'board-puzzle': 'match3', 'rts-moba': 'rts', 'turn-strategy': 'four-x' };

/** The kinds that sit on one pack, in list order. */
export const kindsOfPack = (pack) => KINDS.filter((k) => k.pack === pack);

/** The plainest kind for a pack: the kind of the same name, the one named above, or the pack's first. Null for none or a mix. */
export function defaultKindOf(pack) {
  if (!pack || pack === 'none') return null;
  return KIND_BY_ID.get(pack) || KIND_BY_ID.get(PACK_DEFAULT_KIND[pack]) || kindsOfPack(pack)[0] || null;
}

/** The kind a game laid out by hand (question-answers.json id) is, or null. */
export const kindOfGame = (gameId) => KINDS.find((k) => k.games.includes(gameId)) || null;
