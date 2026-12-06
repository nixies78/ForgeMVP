# Setting taxonomy: a proposal for the "Where is it set?" screen

Status: proposal, not built. Written 2026-12-05. Nothing in the code or data has changed.
The randomiser keeps its own short curated list; nothing here touches it.

## Summary

**Recommendation.** Grow the guide's settings from 8 to 72, ordered in two levels: 9 groups, each with 6 to 10
settings. Ask for art style as a separate, optional pick on the same screen, after the setting. Show the 9 groups
as one compact row of picture tiles; clicking a tile opens a small popover of that group's settings, like the
redesigned "How it plays" screen. Add "Not sure yet" and "Describe your own" at the end of the row.

| # | Group | Settings | Already made | New icons |
|---|-------|---------:|-------------:|----------:|
| 1 | Modern day | 9 | 2 reusable | 7 |
| 2 | Industrial | 7 | 0 | 7 |
| 3 | History | 9 | 2 existing, 1 reusable | 6 |
| 4 | Fantasy and myth | 8 | 1 existing, 1 reusable | 6 |
| 5 | Sci-fi | 8 | 2 existing, 1 reusable | 5 |
| 6 | Spooky | 8 | 1 existing, 3 reusable | 4 |
| 7 | Nature and wild places | 10 | 1 existing, 3 reusable | 6 |
| 8 | Toy-sized and playful | 7 | 1 existing, 2 reusable | 4 |
| 9 | Arenas and abstract | 6 | 0 | 6 |
| | **Total** | **72** | **8 existing, 13 reusable** | **51** |

"Existing" means one of today's 8 settings: it has reviewed library content and an icon. "Reusable" means the
randomiser already has a reel icon for it in `public/concepts/_media/randomiser/flavours/`, but there is no
setting entry in the library yet.

**Icons.** 51 setting icons + 9 group tiles + 5 art style icons = **65 new icons**. At two takes per icon (the
house method) that is 130 images, at about $0.03 each: **about $3.90**. That is over 20 images, so a sample of
about 20 comes first.

**The bigger cost is the words, not the icons.** The screen only offers settings that have a reviewed library
entry (`public/js/guide/screens/setting.js`, library decision 4). Each entry has a direction, places, palette,
fonts and soundscape. 64 new entries need writing and reviewing. This could be phased: group tiles and names
first, with full entries added a group at a time.

## The groups and their settings

Descriptions follow the tone of today's entries: plain, physical, one line. Status key:

- **Existing**: today's setting. Library entry and icon already made.
- **Reuse icon**: a randomiser reel icon exists. Needs a library entry only.
- **New**: needs a library entry and a new icon.

### 1. Modern day

| Setting | Line | Status |
|---|---|---|
| Suburbs | Quiet streets of family houses, front lawns, fences and a corner shop. | New |
| City centre | Tall offices, busy crossings, traffic lights and shops at street level. | New |
| Shopping mall | Two floors of shops around an atrium, escalators and a food court. | New |
| School | Corridors of lockers, classrooms, a gym and a playground outside. | Reuse icon (`school`) |
| Office tower | Open-plan floors, glass meeting rooms, lifts and a rooftop helipad. | New |
| Hospital | Long white corridors, wards, a waiting room and an ambulance bay. | New |
| Beach town | A seafront of cafés, a pier, beach huts and a car park by the sand. | New |
| Sports stadium | A pitch under floodlights, stands all round, tunnels and changing rooms. | New |
| Prison | Cell blocks, a yard behind high fences, a canteen and a watchtower. | Reuse icon (`prison`) |

### 2. Industrial

| Setting | Line | Status |
|---|---|---|
| Factory | A production floor of conveyors and machines, with a walkway above. | New |
| Docks and warehouses | Stacked shipping containers, cranes, forklifts and a cold quayside. | New |
| Power plant | Cooling towers, turbine halls, pipes everywhere and warning signs. | New |
| Oil rig | A steel platform at sea, with a drill tower, helideck and stacked cabins. | New |
| Mine | Tunnels lit by bulbs on a cable, rails, carts and timber props. | New |
| Scrapyard | Piles of crushed cars, a crane with a magnet and a shed full of parts. | New |
| Building site | Half-finished floors, scaffolding, a tower crane and piles of pipes. | New |

### 3. History

| Setting | Line | Status |
|---|---|---|
| Stone age | Caves, a river valley, firelight and huts of hide and bone. | New |
| Ancient Egypt | A sandstone temple city on the bank of a wide river. | **Existing** |
| Ancient Greece and Rome | Marble columns, an arena, a market square and olive groves. | New |
| Vikings | Longhouses, a fjord, longships pulled up on a stony beach. | New |
| Feudal Japan | A castle on a hill, paper screens, wooden bridges and cherry trees. | New |
| Pirates | A pirate harbour and its ships. | **Existing** |
| Wild West | A dusty main street, a saloon, a sheriff's office and a railway. | Reuse icon (`wild-west`) |
| Victorian streets | Foggy cobbled lanes, gas lamps, chimneys and a busy market. | New |
| Medieval village | A real-world village of thatch and timber, a church and a mill. | New (could be dropped; see question 2) |

### 4. Fantasy and myth

| Setting | Line | Status |
|---|---|---|
| Medieval fantasy | A walled hill town and its castle, built of pale stone and dark timber. | **Existing** |
| Fairy tale | A storybook forest with a cottage, a tower and a winding path. | Reuse icon (`fairy-tale`) |
| Magic school | Moving staircases, a great hall, classrooms full of odd objects. | New |
| Dragon's mountain | A volcano peak with a treasure cave and scorched stone bridges. | New |
| Sky islands | Floating rocks joined by rope bridges, with waterfalls falling into cloud. | New |
| Mount Olympus | Temples on the clouds, golden statues and the gods' great hall. | New |
| Underground kingdom | Halls carved in rock, glowing crystals and deep mine shafts. | New |
| Underworld | A dark temple by a river of fire, gates of black stone. | New |

### 5. Sci-fi

| Setting | Line | Status |
|---|---|---|
| Space station | A working station in orbit, lived in for years. | **Existing** |
| Neon city | A dense city at night, just after rain. | **Existing** |
| Future city | Clean white towers, sky roads, gardens on every roof. | Reuse icon (`sci-fi-future`) |
| Alien planet | Strange plants, two suns, rocks in colours that don't belong. | New |
| Spaceship | Bridge, engine room and cargo bay on a ship far from home. | New |
| Moon base | Domes on grey dust, airlocks, rovers and the Earth in the sky. | New |
| Secret lab | Sealed test rooms, glass tanks, blinking consoles and a lockdown alarm. | New |
| Robot world | A city built by machines, with assembly lines and giant mechs. | New |

### 6. Spooky

| Setting | Line | Status |
|---|---|---|
| Haunted house | A large old family house, left in a hurry and never cleared. | **Existing** |
| Graveyard | Leaning headstones, a crypt, iron gates and mist at knee height. | New |
| Vampire castle | Tall dark towers, a ballroom, coffins in the cellar. | Reuse icon (`vampires`) |
| Zombie town | An abandoned town with boarded windows and cars left in the road. | Reuse icon (`zombies`) |
| Dark forest | Bare twisted trees, a lost path and eyes in the dark. | New |
| Abandoned fairground | Rusting rides, a silent carousel and a hall of mirrors. | New |
| Endless corridors | Empty yellow rooms and hallways that go on with no way out. | New |
| Wasteland | A ruined world after the end, with scrap camps and dust storms. | Reuse icon (`after-the-end`) |

### 7. Nature and wild places

| Setting | Line | Status |
|---|---|---|
| Jungle | Deep rainforest, thick enough to block the sky. | **Existing** |
| Desert | Dunes, canyons, a lone oasis and a road with no end. | New |
| Arctic | Snowfields, ice cliffs, a research hut and a frozen sea. | Reuse icon (`arctic`) |
| Underwater | A reef, a sunken wreck, kelp forests and light from above. | Reuse icon (`underwater`) |
| Tropical island | White sand, palm trees, a lagoon and a hill in the middle. | New |
| Mountains | Pine slopes, cliff paths, a cable car and a cabin at the top. | New |
| Volcano | Black rock, lava rivers, steam vents and ash in the air. | New |
| Countryside farm | Fields, a red barn, a farmhouse and a tractor in the lane. | New |
| Swamp | Murky water, stilt houses, mangrove roots and fog. | New |
| Dinosaur valley | A lost valley of ferns and giant trees where dinosaurs still live. | Reuse icon (`dinosaurs`) |

### 8. Toy-sized and playful

| Setting | Line | Status |
|---|---|---|
| Toy box | The inside of a child's toy box, seen at toy size. | **Existing** |
| Giant kitchen | A kitchen at mouse size: worktops like cliffs, a sink like a lake. | Reuse icon (`kitchen`) |
| Back garden at bug size | Grass like a forest, a pond like a sea, a shed like a mountain. | New |
| Candy land | Hills of sweets, chocolate rivers and lollipop trees. | New |
| Circus | A big top, a ring, trapezes and caravans parked round the back. | Reuse icon (`circus`) |
| Board game | A giant board with squares, dice and pieces to stand beside. | New |
| Theme park | Bright rides, queues, food stalls and a roller coaster over everything. | New |

### 9. Arenas and abstract

| Setting | Line | Status |
|---|---|---|
| Classic Fortnite island | Grass, trees, a few buildings and the familiar Fortnite look. | New |
| Sky platforms | Floating blocks and pillars high above the clouds. | New |
| Training grid | A plain arena of grid-lined walls and floors, built for play. | New |
| Party course | A bright obstacle course of spinning bars, slopes and slime. | New |
| Game show set | A studio stage with lights, a big screen and a cheering crowd. | New |
| Retro arcade | Inside a video game: pixel blocks, glowing edges and coins. | New |

### Unused randomiser icons

Three randomiser reel icons are not used above: `cyberpunk` (covered by Neon city), `ninjas` and `superheroes`
(characters, not places). `ninjas` could serve Feudal Japan if the owner likes it, which would save one icon.

## Popularity and buildability

### What is popular

- The busiest community islands right now are mostly **setting-light**: sky pillars, box fights, 1v1 arenas, red
  vs blue, zone wars, and the "brainrot" tycoons. Tycoon draws the most players per map. This is why group 9
  (Arenas and abstract) exists, and why "Classic Fortnite island" and "Sky platforms" should be easy to find.
  Sources: [fn360.gg maps](https://fn360.gg/maps), [fortnite-maps.com](https://fortnite-maps.com/),
  [fchq.io](https://fchq.io/), and a summary of Fortnite.GG's genre counts found through search
  ([Fortnite.GG genres](https://fortnite.gg/player-count?genres=), which blocked direct reading).
- Tycoons broke through in 2025 ([GameSpot](https://www.gamespot.com/articles/fortnite-creative-finally-has-a-genre-people-want-to-play/)).
  Horror is a real but much smaller genre by players (Fortnite.GG figures, via search; not read directly).
- **Not verified:** I found no source that ranks islands by *setting* (city, fantasy, space and so on). Trackers
  group by genre and tag, not place. Any claim that, for example, "modern city is the most common setting" would
  be a guess. If this matters, a sample of the top 200 islands could be tagged by hand.

### What UEFN can build

Epic's prefab and gallery themes are: Cabin, Castle, Farm, Industrial, Military, Residential, Prehistoric,
Retail, Seaside, Sports, Terrain, Western, Futuristic, Seasonal, Nature and Terrain, Decoration, Vehicle, and
Audio and Visual Effects ([Epic: prefabs and galleries](https://dev.epicgames.com/documentation/en-us/fortnite/using-prefabs-and-galleries-in-fortnite-creative)).
Named sets inside them come from Epic's gallery pages and the community prefab list
([Fortnite Wiki: Prefabs](https://fortnite.weirdgloop.org/w/Prefabs)). Fab adds third-party packs inside UEFN
([Epic's Fab spotlight, 2023](https://www.fortnite.com/news/spotlight-fab-content-added-to-uefn-in-august-2023);
not read directly, summary via search).

Support by group, as far as I could tell. "Strong" means Epic ships several matching prefabs or galleries.
"Partial" means some pieces. "Thin" means the creator will need Fab packs or their own models.

| Group | Support | Matching Epic sets (examples) |
|---|---|---|
| Modern day | Strong | Residential (Pleasant Park, Sweaty Sands), Retail Row, Crime City, Lazy Links, Prison, Racetrack, Military ([Residential](https://dev.epicgames.com/documentation/en-us/fortnite/residential-galleries-in-fortnite-creative)). Hospital and school: no clear match found. |
| Industrial | Strong | Factory, Flush Factory, Power Plant, The Rig, Junk Junction, Shifty Shafts mines, Steel Bridge ([Industrial](https://dev.epicgames.com/documentation/en-us/fortnite/industrial-galleries-in-fortnite-creative)) |
| History | Partial | Wild West and Pueblo ([Western](https://dev.epicgames.com/documentation/en-us/fortnite/western-galleries-in-fortnite-creative)), Lazy Lagoon pirate ship and cove ([Seaside](https://dev.epicgames.com/documentation/en-us/fortnite/seaside-galleries-in-fortnite-creative)), Viking Outpost, Coliseum, Sunny Steps pyramid, Japanese dojo sets from Kenjutsu Crossing ([Fortnite Wiki](https://fortnite.weirdgloop.org/w/Kenjutsu_Crossing)), Prehistoric. Victorian: nothing found. |
| Fantasy and myth | Partial | Castle, Citadel, Princess Castle, Myths & Mortals, Underworld temple, Floating Island. Magic school and sky islands: thin. |
| Sci-fi | Partial | Futuristic: Cyber City, Cubed, Invasion ([Futuristic](https://dev.epicgames.com/documentation/en-us/fortnite/futuristic-galleries-in-fortnite-creative)); Mega City; E.G.O. science station; Imposters corridors. Moon base and spaceship: thin, mostly Fab. |
| Spooky | Strong | Haunted and Haunted Castle galleries, Spooky Mansion ([Castle](https://dev.epicgames.com/documentation/en-us/fortnite/castle-galleries-in-fortnite-creative), [Seasonal](https://dev.epicgames.com/documentation/en-us/fortnite/seasonal-galleries-in-fortnite-creative)), Ruined and Grim Ruins. Fairground: thin. |
| Nature and wild places | Strong | Nature and Terrain, Terrain prefabs, Frosty Flights and Ice House (arctic), sand and snow dune backdrops, Farm, Weeping Woods, Wilds (jungle temples), Slurp Swamp. Underwater: thin (Coral Castle is the closest). |
| Toy-sized and playful | Thin | No toy-scale or candy sets found. Fall Guys and Parkour prefabs help Party course. Needs scaled-up props or Fab. |
| Arenas and abstract | Strong | Fall Guys, Parkour and Cubed sets; most arena islands are built from plain building pieces. |

Settings marked thin are still worth offering: a design document can say "build this with Fab packs or custom
models". The guide could show a small note on those, for example "Few ready-made pieces; plan for Fab or custom
models". I would not hide them.

## Setting and art style

**Recommendation: two picks, not one.** Place and look are separate questions. A haunted house can be
realistic, Fortnite-cartoon or blocky low-poly, and mixing them into one list would multiply it. Keep the setting
pick as the main choice, and add a small optional style row underneath it on the same screen, defaulting to
"Fortnite look". No new step in the flow (game type → questions → How it plays → brand → setting → tone →
experience → design document).

For brand games the setting screen is skipped today (the brand sets the world). The style row could appear on the
brand screen in that case, or be skipped, as the brand also sets the look. Brand games are a separate decision.

Style options (5):

| Style | Line |
|---|---|
| Fortnite look (default) | Bright, chunky and friendly, like the main game. |
| Realistic | Real-world materials and lighting, as UEFN allows. |
| Low-poly | Simple blocky shapes and flat colours. |
| Stylised and painterly | Hand-painted textures and bold shapes. |
| Toy and LEGO bricks | Built from bricks, using Epic's LEGO kit ([Epic: LEGO assets](https://dev.epicgames.com/documentation/en-us/fortnite/lego-asset-inventory-in-fortnite-creative)). |

Realistic and painterly lean on Fab packs or custom work; the default and LEGO are well supported by Epic.

## UI recommendation

One row of 9 group tiles, in the same compact picture-card style as "How it plays", with two smaller tiles at
the end: **Not sure yet** (picks nothing, and the document leaves the setting open) and **Describe your own**
(opens a one-line text box). Clicking a group tile opens a small popover with that group's 6 to 10 settings as
icon-and-name chips; each shows its one-line description on hover or focus. Once a setting is picked, the group
tile shows the chosen setting's icon and name instead, so the row doubles as the answer.

Why this keeps the screen small: the creator sees 11 tiles, not 72 cards. The largest popover holds 10 items.
The style row below is 5 small chips. Order inside each popover: existing and best-supported first, then the
rest.

Group order on the row, from familiar to unusual: Modern day, Nature and wild places, Arenas and abstract,
Fantasy and myth, Sci-fi, Spooky, History, Industrial, Toy-sized and playful. This puts the commonest and
best-supported looks first. It is a judgement, not a measured ranking (see "What is popular").

A search box is not needed at this size. If the list grows past about 100, add one.

## Questions for Edward

1. Are you happy to phase the library entries (names and icons for all 72 first, full written entries a group
   at a time), or should only fully written settings appear?
2. Should real-world Medieval village stay beside Medieval fantasy, or is one medieval setting enough?
3. Should the art style pick go in now with the setting, or wait until the setting list is done?
