# Inferred "How it plays" defaults (drafts for review)

Written 2026-12-05. Best-guess defaults for the 91 game types the content library has not reviewed: every game type except the six reviewed entries in `public/data/library/game-types.json`. They pre-select the four groups on the guide's "How it plays" screen, where the heading says "might play" instead of "usually plays" and the pre-selected option is marked "Best guess" instead of "Usual", and they fill the tone if it is still empty. They are not reviewed advice: in `public/data/library/inferred-defaults.json` every entry has `source: "inferred"` and `reviewed: false`, the game type keeps its spanner, and a reviewed entry always wins.

How they were chosen: from the game type's name, category and description, and from what the reviewed type in the same category chose, taking the most common answer for that kind of game. Each "Just give me the basics" entry copies its category's reviewed type, or the category's most typical game where none is reviewed.

To change one, edit the JSON. The values are the ids in VALUE_LABELS in `public/js/design-record.js` and the tone ids in `public/data/library/tones.json`.

## Combat

| Game type | Who plays | How many | World | Session | Tone | Verb |
|---|---|---|---|---|---|---|
| Elimination / Deathmatch | Everyone for themselves | 5–10 players | One arena | 5–15 minutes | So fast you barely think | Fighting |
| Team Elimination | Teams against each other | 5–10 players | One arena | 5–15 minutes | Brutal but fair | Fighting |
| Zone Wars | Teams against each other | 10–20 players | One arena | 5–15 minutes | Sweaty and competitive (was So fast you barely think) | Fighting |
| Battle Royale | Everyone for themselves | 20–50 players | A big open space | 15–45 minutes | Tense, then sudden | Fighting |
| Objective Shooter | Teams against each other | 10–20 players | One arena | 5–15 minutes | Brutal but fair | Fighting |
| Hero / Class Arena | Teams against each other | 5–10 players | One arena | 5–15 minutes | Brutal but fair | Fighting |
| Melee / Fighting Arena | Everyone for themselves | 2–4 players | One arena | Under 5 minutes | Brutal but fair | Fighting |
| PvE Combat | Together against the game | 2–4 players | Rooms and corridors | 15–45 minutes | Brutal but fair | Fighting |
| Just give me the basics | Teams against each other | 2–4 players | One arena | Under 5 minutes | So fast you barely think | Fighting |

## Survival & Horror

| Game type | Who plays | How many | World | Session | Tone | Verb |
|---|---|---|---|---|---|---|
| Wave / Horde Survival | Together against the game | 2–4 players | One arena | 15–45 minutes | Tense, then sudden | Defending |
| Open-World Survival | Together against the game | 2–4 players | A big open space | 1 hour plus | Brutal but fair | Surviving |
| Survival Crafting | Together against the game | 2–4 players | A big open space | 1 hour plus | Brutal but fair | Building |
| Extraction | Teams against each other | 10–20 players | A big open space | 15–45 minutes | Tense, then sudden | Collecting |
| Zombie / Infection Survival | Together against the game | 5–10 players | Rooms and corridors | 15–45 minutes | Tense, then sudden | Surviving |
| Asymmetric Hunter vs Survivors | A few against many | 5–10 players | Rooms and corridors | 5–15 minutes | Tense, then sudden | Surviving |
| Disaster Survival | Together against the game | 5–10 players | One arena | 5–15 minutes | Chaotic — nobody's in control | Surviving |
| Stealth Escape | On your own | One player | Rooms and corridors | 15–45 minutes | Tense, then sudden | Sneaking |
| Just give me the basics | Together against the game | 2–4 players | Rooms and corridors | 15–45 minutes | Slow and creeping | Surviving |

## Adventure & RPG

| Game type | Who plays | How many | World | Session | Tone | Verb |
|---|---|---|---|---|---|---|
| Action RPG | Together against the game | 2–4 players | A hub with branches | 1 hour plus | Feel like a hero (was Grand and serious) | Exploring |
| Story Adventure | On your own | One player | A course | 15–45 minutes | Grand and serious | Exploring |
| Open-World Questing | Together against the game | 2–4 players | A big open space | 1 hour plus | Full of wonder (was Grand and serious) | Exploring |
| Dungeon Crawler | Together against the game | 2–4 players | Rooms and corridors | 15–45 minutes | Brutal but fair | Fighting |
| Roguelike / Run-Based | On your own | One player | Rooms and corridors | 15–45 minutes | Punishing, and proud of it | Fighting |
| Co-op Campaign | Together against the game | 2–4 players | A hub with branches | 1 hour plus | Grand and serious | Fighting |
| Exploration / Scavenger Hunt | On your own | One player | A big open space | 15–45 minutes | Full of wonder (was Cosy and unhurried) | Exploring |
| Boss Rush | Together against the game | 2–4 players | One arena | 15–45 minutes | Feel like a hero (was Punishing, and proud of it) | Fighting |
| Combat Gauntlet | Together against the game | 2–4 players | A course | 15–45 minutes | Feel like a hero (was Brutal but fair) | Fighting |
| Just give me the basics | Together against the game | 2–4 players | A hub with branches | 1 hour plus | Grand and serious | Exploring |

## Social & Roleplay

| Game type | Who plays | How many | World | Session | Tone | Verb |
|---|---|---|---|---|---|---|
| Social Hangout | On your own | 10–20 players | A hub with branches | As long as you like | Better with friends (was Cosy and unhurried) | Hanging out |
| Life / Town Roleplay | On your own | 10–20 players | A hub with branches | As long as you like | Better with friends (was Cosy and unhurried) | Hanging out |
| Job / Career Roleplay | Together against the game | 10–20 players | A hub with branches | As long as you like | Better with friends (was Cosy and unhurried) | Hanging out |
| Character Roleplay | Together against the game | 10–20 players | A hub with branches | As long as you like | Better with friends (was Cosy and unhurried) | Hanging out |
| Avatar / Dress-Up | On your own | 10–20 players | One arena | As long as you like | Cute on the surface | Hanging out |
| Build & Decorate Sandbox | On your own | 5–10 players | A big open space | As long as you like | Cosy and unhurried | Building |
| Virtual Venue / Event | On your own | 20–50 players | One arena | 15–45 minutes | Better with friends (was Cosy and unhurried) | Hanging out |
| Community Hub | On your own | 20–50 players | A hub with branches | As long as you like | Better with friends (was Cosy and unhurried) | Hanging out |
| Just give me the basics | On your own | 10–20 players | A hub with branches | As long as you like | Better with friends (was Cosy and unhurried) | Hanging out |

## Simulation & Tycoon

| Game type | Who plays | How many | World | Session | Tone | Verb |
|---|---|---|---|---|---|---|
| Incremental / Clicker | On your own | One player | One arena | As long as you like | Steady and satisfying (was Gentle — you can't really lose) | Collecting |
| Idle Game | On your own | One player | A hub with branches | As long as you like | Steady and satisfying (was Cosy and unhurried) | Collecting |
| Business / Shopkeeper | On your own | One player | A hub with branches | 1 hour plus | Cosy and unhurried | Building |
| Farming / Life Sim | On your own | One player | A big open space | As long as you like | Cosy and unhurried | Building |
| Management / Automation | On your own | One player | A big open space | 1 hour plus | Gentle — you can't really lose | Building |
| Vehicle Simulator | On your own | One player | A big open space | 1 hour plus | Gentle — you can't really lose | Collecting |
| Pet / Creature Collector | On your own | One player | A hub with branches | 1 hour plus | Cute on the surface | Collecting |
| Trading / Economy Sandbox | Everyone for themselves | 10–20 players | A hub with branches | 1 hour plus | Dry and deadpan | Collecting |
| Just give me the basics | On your own | One player | A hub with branches | 1 hour plus | Gentle — you can't really lose | Building |

## Platforming & Movement

| Game type | Who plays | How many | World | Session | Tone | Verb |
|---|---|---|---|---|---|---|
| Parkour | On your own | One player | A course | 5–15 minutes | Brutal but fair | Getting through |
| Precision Platformer | On your own | One player | A course | 15–45 minutes | Punishing, and proud of it | Getting through |
| Runner | On your own | One player | A course | Under 5 minutes | So fast you barely think | Getting through |
| Tower Climb | On your own | One player | A tower | 15–45 minutes | Punishing, and proud of it | Getting through |
| Movement Race | Everyone for themselves | 5–10 players | A course | Under 5 minutes | So fast you barely think | Getting through |
| Stunt / Trick Course | Everyone for themselves | 5–10 players | One arena | 5–15 minutes | Loud and stupid | Scoring |
| Physics / Ragdoll Course | Everyone for themselves | 5–10 players | A course | 5–15 minutes | Loud and stupid | Getting through |
| Just give me the basics | Everyone for themselves | 5–10 players | A course | 5–15 minutes | Loud and stupid | Getting through |

## Puzzle & Mystery

| Game type | Who plays | How many | World | Session | Tone | Verb |
|---|---|---|---|---|---|---|
| Logic Puzzle | On your own | One player | A hub with branches | 15–45 minutes | Quiet and curious (was Cosy and unhurried) | Solving |
| Cooperative Puzzle | Together against the game | 2–4 players | Rooms and corridors | 15–45 minutes | Gentle — you can't really lose | Solving |
| Physics Puzzle | On your own | One player | Rooms and corridors | 15–45 minutes | Cosy and unhurried | Solving |
| Investigation / Detective | Together against the game | 2–4 players | Rooms and corridors | 15–45 minutes | Quiet and curious (was Slow and creeping) | Solving |
| Hidden Object / Search | On your own | One player | One arena | 5–15 minutes | Cosy and unhurried | Collecting |
| Puzzle Platformer | On your own | One player | A course | 15–45 minutes | Weird, played straight | Solving |
| Code / Pattern Puzzle | Together against the game | 2–4 players | Rooms and corridors | 15–45 minutes | Dry and deadpan | Solving |
| Just give me the basics | Together against the game | 2–4 players | Rooms and corridors | 15–45 minutes | Tense, then sudden | Solving |

## Party & Minigames

| Game type | Who plays | How many | World | Session | Tone | Verb |
|---|---|---|---|---|---|---|
| Minigame Collection | Everyone for themselves | 5–10 players | A hub with branches | 15–45 minutes | Loud and stupid | Scoring |
| Social Deduction | A few against many | 5–10 players | Rooms and corridors | 5–15 minutes | Tense, then sudden | Hunting |
| Tag | A few against many | 5–10 players | One arena | Under 5 minutes | Chaotic — nobody's in control | Hunting |
| Infection | A few against many | 10–20 players | Rooms and corridors | 5–15 minutes | Chaotic — nobody's in control | Hunting |
| Elimination Party Game | Everyone for themselves | 10–20 players | One arena | 5–15 minutes | Loud and stupid | Surviving |
| Trivia / Quiz | Everyone for themselves | 5–10 players | One arena | 5–15 minutes | Dry and deadpan | Scoring |
| Drawing / Guessing | Everyone for themselves | 5–10 players | One arena | 15–45 minutes | Loud and stupid | Scoring |
| Music / Rhythm | Everyone for themselves | 2–4 players | One arena | 5–15 minutes | So fast you barely think | Scoring |
| Just give me the basics | A few against many | 5–10 players | Rooms and corridors | 5–15 minutes | Chaotic — nobody's in control | Hiding |

## Sports & Racing

| Game type | Who plays | How many | World | Session | Tone | Verb |
|---|---|---|---|---|---|---|
| Circuit Racing | Everyone for themselves | 5–10 players | A course | 5–15 minutes | So fast you barely think | Getting through |
| Time Trial | On your own | One player | A course | Under 5 minutes | Brutal but fair | Getting through |
| Stunt Racing | Everyone for themselves | 5–10 players | A course | 5–15 minutes | Loud and stupid | Scoring |
| Kart / Combat Racing | Everyone for themselves | 5–10 players | A course | 5–15 minutes | Chaotic — nobody's in control | Getting through |
| Team Sports | Teams against each other | 5–10 players | One arena | 5–15 minutes | Sweaty and competitive (was So fast you barely think) | Scoring |
| Individual Sports | Everyone for themselves | 2–4 players | A course | 15–45 minutes | Sweaty and competitive (was Cosy and unhurried) | Scoring |
| Arena / Fantasy Sports | Teams against each other | 5–10 players | One arena | 5–15 minutes | Loud and stupid | Scoring |
| Vehicle Trials | On your own | One player | A course | 5–15 minutes | Punishing, and proud of it | Getting through |
| Flight / Boat Racing | Everyone for themselves | 5–10 players | A course | 5–15 minutes | So fast you barely think | Getting through |
| Just give me the basics | Everyone for themselves | 5–10 players | A course | 5–15 minutes | So fast you barely think | Getting through |

## Strategy & Defense

| Game type | Who plays | How many | World | Session | Tone | Verb |
|---|---|---|---|---|---|---|
| Tower Defense | Together against the game | 2–4 players | One arena | 15–45 minutes | Brutal but fair | Defending |
| Base Defense | Together against the game | 2–4 players | One arena | 15–45 minutes | Tense, then sudden | Defending |
| Real-Time Strategy | Teams against each other | 2–4 players | A big open space | 15–45 minutes | Grand and serious | Building |
| Tactical / Turn-Based | Teams against each other | 2–4 players | One arena | 15–45 minutes | Grand and serious | Fighting |
| Territory Control | Teams against each other | 10–20 players | A big open space | 15–45 minutes | Brutal but fair | Defending |
| MOBA / Lane Strategy | Teams against each other | 5–10 players | One arena | 15–45 minutes | Brutal but fair | Fighting |
| Auto Battler | Everyone for themselves | 5–10 players | One arena | 15–45 minutes | Dry and deadpan | Building |
| Board / Card Strategy | Everyone for themselves | 2–4 players | One arena | 15–45 minutes | Cosy and unhurried | Solving |
| Resource War / Base Building | Teams against each other | 5–10 players | A big open space | 1 hour plus | Brutal but fair | Building |
| Just give me the basics | Together against the game | 2–4 players | One arena | 15–45 minutes | Brutal but fair | Defending |

## Where I was unsure

- Social & Roleplay: none of the five "who plays" options describes hanging out. "On your own" (your own pace, nothing waits on anyone else) is used for the open social spaces, and "Together against the game" (players need each other) for job and character roleplay.
- Zone Wars: often played solo too. "Teams against each other" follows its description ("squad-based").
- Disaster Survival: "Together against the game", as asked, though many versions are every player for themselves.
- Asymmetric Hunter vs Survivors: "A few against many" (one hunter against the group).
- Racing has no verb of its own. "Getting through" is used for races, and "Scoring" for style-scored and ball sports.

# "Who is building it" and "Time available" (best guesses)

Added 2026-12-05. The sign-off page's two dropdowns start with a best guess instead of "Not given", marked "Best guess" until the creator picks one; the document's Scope section says "(best guess)" beside them too. Whatever the creator picks stays, "Not given" included, and a game saved earlier keeps its values.

- **Who is building it:** "Just me" for every game type. Most people using the guide build alone; the dropdown is there for teams.
- **Time available:** worked out with the rule that already sets the document's "Rough size" (`recipes.json` scopeRule), so the two never disagree. The game type's rough size gives a base (small 1, medium 2, large 3), plus a point each for a complete beginner, building alone, and a 20-50 player lobby. Up to 2 is "A weekend", up to 4 "A few weeks", more is "Longer". So it moves with the experience level, the lobby size and the team as they change.
- The rough size of the six reviewed types comes from their entries. For the others it is a draft in `public/data/library/inferred-defaults.json` (`scope`), set from the game type's name and description. Nothing in the repo had build-time figures, so these are judgement: a type with one space and one loop is small; one with several systems or lots of content is medium; one with many systems, a big map or long progression is large.

The two time columns are for a complete beginner and for anyone with some experience, both building alone, at the type's default lobby size.

## Combat

| Game type | Who | Time (complete beginner) | Time (some experience or more) | Why |
|---|---|---|---|---|
| Elimination / Deathmatch | Just me | A few weeks | A weekend | small: one space, one loop |
| Team Elimination | Just me | A few weeks | A weekend | small: one space, one loop |
| Zone Wars | Just me | A few weeks | A weekend | small: one space, one loop |
| Box Fights (reviewed) | Just me | A few weeks | A weekend | small: one space, one loop (from its reviewed entry) |
| Battle Royale | Just me | Longer | Longer | large: many systems, a big map or long progression; 20-50 players adds time |
| Objective Shooter | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Hero / Class Arena | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Melee / Fighting Arena | Just me | A few weeks | A weekend | small: one space, one loop |
| PvE Combat | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Just give me the basics | Just me | A few weeks | A weekend | small: one space, one loop |

## Survival & Horror

| Game type | Who | Time (complete beginner) | Time (some experience or more) | Why |
|---|---|---|---|---|
| Horror Chase (reviewed) | Just me | A few weeks | A few weeks | medium: several systems or a lot of content (from its reviewed entry) |
| Wave / Horde Survival | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Open-World Survival | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Survival Crafting | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Extraction | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Zombie / Infection Survival | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Asymmetric Hunter vs Survivors | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Disaster Survival | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Stealth Escape | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Just give me the basics | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |

## Adventure & RPG

| Game type | Who | Time (complete beginner) | Time (some experience or more) | Why |
|---|---|---|---|---|
| Action RPG | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Story Adventure | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Open-World Questing | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Dungeon Crawler | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Roguelike / Run-Based | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Co-op Campaign | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Exploration / Scavenger Hunt | Just me | A few weeks | A weekend | small: one space, one loop |
| Boss Rush | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Combat Gauntlet | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Just give me the basics | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |

## Simulation & Tycoon

| Game type | Who | Time (complete beginner) | Time (some experience or more) | Why |
|---|---|---|---|---|
| Tycoon (reviewed) | Just me | A few weeks | A few weeks | medium: several systems or a lot of content (from its reviewed entry) |
| Incremental / Clicker | Just me | A few weeks | A weekend | small: one space, one loop |
| Idle Game | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Business / Shopkeeper | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Farming / Life Sim | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Management / Automation | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Vehicle Simulator | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Pet / Creature Collector | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Trading / Economy Sandbox | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Just give me the basics | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |

## Platforming & Movement

| Game type | Who | Time (complete beginner) | Time (some experience or more) | Why |
|---|---|---|---|---|
| Parkour | Just me | A few weeks | A weekend | small: one space, one loop |
| Deathrun / Obby (reviewed) | Just me | A few weeks | A weekend | small: one space, one loop (from its reviewed entry) |
| Precision Platformer | Just me | A few weeks | A weekend | small: one space, one loop |
| Runner | Just me | A few weeks | A weekend | small: one space, one loop |
| Tower Climb | Just me | A few weeks | A weekend | small: one space, one loop |
| Movement Race | Just me | A few weeks | A weekend | small: one space, one loop |
| Stunt / Trick Course | Just me | A few weeks | A weekend | small: one space, one loop |
| Physics / Ragdoll Course | Just me | A few weeks | A weekend | small: one space, one loop |
| Just give me the basics | Just me | A few weeks | A weekend | small: one space, one loop |

## Puzzle & Mystery

| Game type | Who | Time (complete beginner) | Time (some experience or more) | Why |
|---|---|---|---|---|
| Escape Room (reviewed) | Just me | A few weeks | A few weeks | medium: several systems or a lot of content (from its reviewed entry) |
| Logic Puzzle | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Cooperative Puzzle | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Physics Puzzle | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Investigation / Detective | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Hidden Object / Search | Just me | A few weeks | A weekend | small: one space, one loop |
| Puzzle Platformer | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Code / Pattern Puzzle | Just me | A few weeks | A weekend | small: one space, one loop |
| Just give me the basics | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |

## Party & Minigames

| Game type | Who | Time (complete beginner) | Time (some experience or more) | Why |
|---|---|---|---|---|
| Prop Hunt / Hide-and-Seek (reviewed) | Just me | A few weeks | A weekend | small: one space, one loop (from its reviewed entry) |
| Minigame Collection | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Social Deduction | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Tag | Just me | A few weeks | A weekend | small: one space, one loop |
| Infection | Just me | A few weeks | A weekend | small: one space, one loop |
| Elimination Party Game | Just me | A few weeks | A weekend | small: one space, one loop |
| Trivia / Quiz | Just me | A few weeks | A weekend | small: one space, one loop |
| Drawing / Guessing | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Music / Rhythm | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Just give me the basics | Just me | A few weeks | A weekend | small: one space, one loop |

## Sports & Racing

| Game type | Who | Time (complete beginner) | Time (some experience or more) | Why |
|---|---|---|---|---|
| Circuit Racing | Just me | A few weeks | A weekend | small: one space, one loop |
| Time Trial | Just me | A few weeks | A weekend | small: one space, one loop |
| Stunt Racing | Just me | A few weeks | A weekend | small: one space, one loop |
| Kart / Combat Racing | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Team Sports | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Individual Sports | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Arena / Fantasy Sports | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Vehicle Trials | Just me | A few weeks | A weekend | small: one space, one loop |
| Flight / Boat Racing | Just me | A few weeks | A weekend | small: one space, one loop |
| Just give me the basics | Just me | A few weeks | A weekend | small: one space, one loop |

## Social & Roleplay

| Game type | Who | Time (complete beginner) | Time (some experience or more) | Why |
|---|---|---|---|---|
| Social Hangout | Just me | A few weeks | A weekend | small: one space, one loop |
| Life / Town Roleplay | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Job / Career Roleplay | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Character Roleplay | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Avatar / Dress-Up | Just me | A few weeks | A weekend | small: one space, one loop |
| Build & Decorate Sandbox | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Virtual Venue / Event | Just me | Longer | A few weeks | medium: several systems or a lot of content; 20-50 players adds time |
| Community Hub | Just me | A few weeks | A few weeks | small: one space, one loop; 20-50 players adds time |
| Just give me the basics | Just me | A few weeks | A weekend | small: one space, one loop |

## Strategy & Defense

| Game type | Who | Time (complete beginner) | Time (some experience or more) | Why |
|---|---|---|---|---|
| Tower Defense | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Base Defense | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Real-Time Strategy | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Tactical / Turn-Based | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Territory Control | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| MOBA / Lane Strategy | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Auto Battler | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Board / Card Strategy | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |
| Resource War / Base Building | Just me | Longer | A few weeks | large: many systems, a big map or long progression |
| Just give me the basics | Just me | A few weeks | A few weeks | medium: several systems or a lot of content |

