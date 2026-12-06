# Drafted setting entries: for review

Written 2026-12-05 for the "Where is it set?" list (support/setting-taxonomy.md). Every setting in
`public/data/library/setting-groups.json` that the owner has not reviewed now has a drafted entry in
`public/data/library/settings-drafted.json` (source "drafted", reviewed false, status "draft"), so all 71 settings can be
picked and each makes a complete design document. They pass the library's own checks (word budgets, no digits, no
banned words, six palette roles, fonts from the shortlist), but **they are not reviewed advice**.

To review one: move it into `settings.json` with status "reviewed" (and reviewedBy / reviewedOn), and delete it
from the drafts file. A reviewed entry always wins over a draft with the same id. The eight settings that were already
reviewed are untouched. The guide marks drafts "Draft" in dev mode only.

Written from the setting's name and one-line description, in the style of the reviewed eight. The last column is
what the writer flagged as worth a second look. The full text (inspirations, contrasts, place lines, colour uses,
font reasons, soundscape) is in the JSON.

## Modern day

| Setting | Direction (first sentence) | Places | Palette | Fonts (display / notes / machine) | Check |
|---|---|---|---|---|---|
| Suburbs | Quiet streets of family houses, front lawns, fences and a corner shop. | Cul-de-sac, Corner shop, Back gardens, Play park | Lawn green #6E9A4C, Red brick #A0513A, Porch lamp #F6D88A, Postbox red #D7262E, Paddling-pool blue #33A6E8, Wasp yellow #F5C400 | Luckiest Guy / Patrick Hand / Space Mono |  |
| City centre | Tall offices, busy crossings, traffic lights and shops at street level. | Main crossing, Back alley, Underground station, Tower rooftop | Asphalt grey #4B4E54, Glass steel #8CA3B4, Sodium streetlight #FFB347, Taxi yellow #FFD100, Neon cyan #00E5FF, Siren red #FF2A2A | Bebas Neue / Lora / Share Tech Mono |  |
| Shopping mall | Two floors of shops around an atrium, escalators and a food court. | Central atrium, Food court, Department store, Service corridor | Polished tile #D8D2C4, Chrome rail #A7AEB5, Skylight white #FFF4D6, Sale pink #FF4F9A, Shopping-bag green #2BD47D, Alarm red #E51C23 | Bungee / Patrick Hand / VT323 |  |
| School | Corridors of lockers, classrooms, a gym and a playground outside. | Locker corridor, Science lab, Sports hall, Playground | Lino grey #9C9A8E, Locker blue #3D5A80, Strip-light white #F2F5E8, Gold star #FFC93C, Chalk green #58D68D, Red pen #E63946 | Luckiest Guy / Caveat / Press Start 2P |  |
| Office tower | Open-plan floors, glass meeting rooms, lifts and a rooftop helipad. | Reception lobby, Open-plan floor, Lift shaft, Rooftop helipad | Carpet grey #6B6F76, Window steel #B8C4CC, Panel white #EEF3F7, Exit green #1FB75A, Gold keycard #F2B705, Fire-alarm red #D62828 | Anton / Special Elite / Space Mono |  |
| Hospital | Long white corridors, wards, a waiting room and an ambulance bay. | Waiting room, Ward, Operating theatre, Ambulance bay | Floor mint #BFD8C8, Wall white #E9EEF0, Ceiling light #F7FBFF, Wayfinding blue #2F6FD6, Medicine orange #FF8C1A, Warning red #E01E37 | Bebas Neue / Patrick Hand / Share Tech Mono |  |
| Beach town | A seafront of cafés, a pier, beach huts and a car park by the sand. | Pier, Beach huts, Promenade, Harbour wall | Wet sand #D6B98A, Painted wood #5A8FA8, Seaside bulbs #FFE08A, Flag stripe #F25C3C, Ice-cream mint #7FFFD4, Jellyfish purple #9B30FF | Luckiest Guy / Caveat / VT323 |  |
| Sports stadium | A pitch under floodlights, stands all round, tunnels and changing rooms. | Pitch, Players' tunnel, Upper stand, Commentary box | Pitch green #2E8B3A, Concrete grey #8A8D91, Floodlight white #F8FAFF, Home blue #1F4FD6, Trophy gold #FFC300, Flare red #FF3B1F | Anton / Lora / Orbitron |  |
| Prison | Cell blocks, a yard behind high fences, a canteen and a watchtower. | Cell block, Exercise yard, Canteen, Watchtower | Concrete grey #7A7D80, Painted steel #4E6A6B, Searchlight white #F4F7FA, Hazard yellow #F2C200, Key orange #FF8A00, Alarm red #E0102F | Bebas Neue / Special Elite / Cutive Mono | One inspiration ("Lighthouse towers") is a loose fit, to stay in the four-word title limit. |

## Nature and wild places

| Setting | Direction (first sentence) | Places | Palette | Fonts (display / notes / machine) | Check |
|---|---|---|---|---|---|
| Desert | Dunes, canyons, a lone oasis and a road with no end. | Oasis, Canyon pass, Petrol station, Dune ridge | Dune sand #E3B778, Red rock #A4482C, Midday sun #FFF1B8, Sky turquoise #3FC1C9, Water blue #1E90FF, Scorpion black #1A1A1A | Pirata One / IM Fell English / Space Mono | Danger is near-black; check it on dark screens. |
| Arctic | Snowfields, ice cliffs, a research hut and a frozen sea. | Research hut, Ice cliff, Frozen sea, Snow cave | Snowfield white #EEF4F8, Glacier blue #6FA8C7, Aurora green #7DFFB2, Expedition orange #FF6A13, Beacon yellow #FFD23F, Frostbite purple #7A2CBF | Orbitron / IM Fell English / Share Tech Mono |  |
| Underwater | A reef, a sunken wreck, kelp forests and light from above. | Coral reef, Sunken wreck, Kelp forest, Deep trench | Seabed sand #C9B88E, Wreck rust #7A4A32, Surface shimmer #BFF4FF, Coral pink #FF6F91, Pearl gold #FFD54A, Shark grey #3B4A57 | Pirata One / Lora / VT323 | Danger "Shark grey" is dull for a threat. |
| Tropical island | White sand, palm trees, a lagoon and a hill in the middle. | Lagoon, Jetty, Waterfall pool, Hilltop lookout | Coral sand #F3E3BE, Palm trunk #8B6B47, Tropical sun #FFE36E, Hibiscus red #E83A5A, Lagoon turquoise #1FD1C1, Urchin violet #5B2A86 | Luckiest Guy / Caveat / Space Mono |  |
| Mountains | Pine slopes, cliff paths, a cable car and a cabin at the top. | Cable car station, Cliff path, Summit cabin, Valley lake | Pine green #2F5D3A, Granite grey #7E8287, Snow glare #F5F9FC, Trail red #D7352B, Summit yellow #FFCB2F, Avalanche blue #3A6FD8 | Anton / IM Fell English / Share Tech Mono |  |
| Volcano | Black rock, lava rivers, steam vents and ash in the air. | Crater rim, Lava river, Observatory hut, Lava tube | Basalt black #24221F, Ash grey #6E6A66, Lava glow #FF7A1A, Sulphur yellow #E8D21D, Crystal blue #2FD0FF, Molten red #E3170A | Bungee / Special Elite / VT323 |  |
| Countryside farm | Fields, a red barn, a farmhouse and a tractor in the lane. | Barn, Farmhouse, Duck pond, Cornfield | Field green #7FA650, Barn red #A8342A, Morning sun #FFE9A8, Tractor blue #2D6CC0, Golden wheat #F2B632, Bull black #1C1C1C | Luckiest Guy / Patrick Hand / Cutive Mono | Danger is near-black; check it on dark screens. |
| Swamp | Murky water, stilt houses, mangrove roots and fog. | Stilt shack, Boardwalk, Cypress grove, Sunken church | Bog brown #4A3F2A, Weathered plank #76674F, Lantern amber #F2B84B, Moss green #8FB339, Marsh-light cyan #55F2E6, Gator yellow #E5D52A | Creepster / IM Fell English / Cutive Mono |  |
| Dinosaur valley | A lost valley of ferns and giant trees where dinosaurs still live. | Nesting ground, Tar pit, Explorer camp, Waterfall cliff | Fern green #4F7D2E, Sandstone tan #B08A5A, Hazy sun #FFE38A, Flare orange #FF7F11, Amber gold #F5B700, Raptor red #C81D25 | Luckiest Guy / Special Elite / Share Tech Mono |  |

## Arenas and abstract

| Setting | Direction (first sentence) | Places | Palette | Fonts (display / notes / machine) | Check |
|---|---|---|---|---|---|
| Classic Fortnite island | Grass, trees, a few buildings and the familiar Fortnite look. | Farmstead, Town square, Lookout hill, River crossing | Meadow green #6BBF59, Barn timber #8A5A3B, Midday sun #FFE9A8, Sky blue #4FB3F2, Supply gold #FFC531, Storm purple #8E3FD6 | Luckiest Guy / Patrick Hand / Space Mono | Its contrasts sharpen the familiar look instead of moving away from it. |
| Sky platforms | Floating blocks and pillars high above the clouds. | Start pillar, Beam run, Moving blocks, Summit block | Cloud white #F2F5F8, Slate stone #5B6573, Low sun #FFD27A, Marker teal #1FB5A8, Summit gold #F5B700, Drop red #D92B3A | Bebas Neue / Caveat / Share Tech Mono |  |
| Training grid | A plain arena of grid-lined walls and floors, built for play. | Spawn pads, Centre block, Cover lanes, Target range | Grid grey #E4E7EB, Line navy #24324A, Panel white #FAFBFC, Team orange #FF7A1A, Point green #2BD36B, Hit red #E5243B | Anton / Special Elite / VT323 | Abstract place, so the inspirations are loose (graph paper, architects' white models). |
| Party course | A bright obstacle course of spinning bars, slopes and slime. | Start gate, Spinner ring, Slime slope, Finish arch | Foam pink #FF8FC8, Inflatable blue #2E7BEF, Bulb yellow #FFE45C, Arrow orange #FF8A00, Crown gold #FFC21A, Slime green #7FE02A | Bungee / Patrick Hand / Press Start 2P |  |
| Game show set | A studio stage with lights, a big screen and a cheering crowd. | Main stage, Big screen, Prize wall, Backstage | Stage black #14121A, Chrome rail #9AA3AE, Spotlight white #FFF4D6, Studio magenta #E0218A, Prize gold #F9C80E, Buzzer red #E8202A | Bungee / Lora / Orbitron | Abstract place, so the inspirations are loose. |
| Retro arcade | Inside a video game: pixel blocks, glowing edges and coins. | Level start, Pipe maze, Coin vault, Boss stage | Void black #0B0B1A, Block brown #B5652B, Edge cyan #33F0FF, Pixel magenta #FF3DCB, Coin yellow #FFD800, Enemy red #FF2E2E | Bungee / Patrick Hand / Press Start 2P |  |

## Fantasy and myth

| Setting | Direction (first sentence) | Places | Palette | Fonts (display / notes / machine) | Check |
|---|---|---|---|---|---|
| Fairy tale | A storybook forest with a cottage, a tower and a winding path. | Woodcutter's cottage, Lonely tower, Mushroom ring, Bridge and stream | Moss green #4E6B3A, Bark brown #5A3E2B, Lantern amber #F5C26B, Bluebell #6C7BD6, Golden apple #F2C230, Wolf grey #2E2F36 | Cinzel / IM Fell English / Cutive Mono |  |
| Magic school | Moving staircases, a great hall, classrooms full of odd objects. | Great hall, Moving stairs, Potions room, Library tower | Castle stone #A39E93, Dark oak #3E2B1F, Candle gold #FFD98A, House blue #2F4FA3, Spell violet #B57CFF, Curse green #3FBF3F | Cinzel / IM Fell English / Cutive Mono |  |
| Dragon's mountain | A volcano peak with a treasure cave and scorched stone bridges. | Scorched bridge, Cliff path, Treasure cave, Summit nest | Ash grey #4A4644, Basalt black #1E1A1A, Lava orange #FF7A1F, Ember yellow #FFC845, Hoard gold #E8B923, Dragon red #C0161E | Pirata One / IM Fell English / Cutive Mono |  |
| Sky islands | Floating rocks joined by rope bridges, with waterfalls falling into cloud. | Landing isle, Rope bridge, Waterfall isle, Windmill hamlet | Cloud cream #F4EFE6, Rope tan #B08A5A, Warm sun #FFD59A, Flag blue #3A8FD9, Wind crystal #5FE3C0, Storm grey #4B4E5C | Luckiest Guy / Caveat / Space Mono |  |
| Mount Olympus | Temples on the clouds, golden statues and the gods' great hall. | Great hall, Cloud steps, Statue garden, Sky forge | Marble white #F3EFE7, Column grey #B9B4AA, Sun gold #FFE08C, Aegean blue #1F5FA8, Laurel green #6DBE45, Thunder violet #6A2FD1 | Cinzel / Lora / Space Mono |  |
| Underground kingdom | Halls carved in rock, glowing crystals and deep mine shafts. | Throne hall, Crystal cavern, Mine shaft, Forge district | Cave stone #5C5650, Iron black #26221F, Crystal glow #9FE8FF, Forge orange #F28C28, Gem violet #B04BFF, Cave-in red #B3202A | Cinzel / IM Fell English / Share Tech Mono |  |
| Underworld | A dark temple by a river of fire, gates of black stone. | Black gates, Fire river, Hall of judgement, Bone fields | Ash floor #3A3533, Obsidian #121014, Fire glow #FF6A1A, Soul blue #5AB8FF, Lost gold #E3B341, Shade red #9E0F1A | Creepster / IM Fell English / Cutive Mono |  |

## Sci-fi

| Setting | Direction (first sentence) | Places | Palette | Fonts (display / notes / machine) | Check |
|---|---|---|---|---|---|
| Future city | Clean white towers, sky roads, gardens on every roof. | Sky plaza, Tram line, Roof garden, Transit hub | Tower white #F4F6F8, Glass grey #7D8B99, Panel blue #A8E1FF, Route orange #FF8A3D, Garden green #3CCB6E, Fault red #E3262F | Orbitron / Lora / Space Mono |  |
| Alien planet | Strange plants, two suns, rocks in colours that don't belong. | Crash site, Glow forest, Arch canyon, Spore lake | Violet sand #7A4FA0, Rust rock #A8543A, Twin sun teal #7FFFD4, Beacon yellow #FFE14D, Crystal pink #FF6FB5, Venom green #9BFF2E | Orbitron / Caveat / Share Tech Mono |  |
| Spaceship | Bridge, engine room and cargo bay on a ship far from home. | Bridge, Engine room, Cargo bay, Crew quarters | Deck grey #5F6770, Hull steel #2B3138, Engine blue #6FD3FF, Caution yellow #FFCC00, Fuel green #38E07B, Breach red #E52A2A | Orbitron / Patrick Hand / VT323 |  |
| Moon base | Domes on grey dust, airlocks, rovers and the Earth in the sky. | Main dome, Airlock, Rover garage, Crater rim | Regolith grey #9B9A97, Module white #E9ECEF, Sun glare #FFF8E1, Foil gold #D9A521, Earth blue #3D8BFF, Leak red #E0302F | Bebas Neue / Special Elite / Space Mono |  |
| Secret lab | Sealed test rooms, glass tanks, blinking consoles and a lockdown alarm. | Test chamber, Tank room, Control room, Vault | Lab white #EEF1F2, Steel grey #6A737B, Panel cold #C9F1FF, Hazard yellow #FFD100, Sample cyan #00D5C8, Lockdown red #FF1E2D | Anton / Special Elite / Share Tech Mono |  |
| Robot world | A city built by machines, with assembly lines and giant mechs. | Assembly line, Mech hangar, Gear tower, Scrap yard | Steel grey #6E7378, Iron dark #2A2C30, Weld spark #FFB347, Robot yellow #F7C600, Core blue #1EA7FF, Overload red #E3192B | Bungee / Special Elite / VT323 |  |

## Spooky

| Setting | Direction (first sentence) | Places | Palette | Fonts (display / notes / machine) | Check |
|---|---|---|---|---|---|
| Graveyard | An old churchyard on a hill, crowded and overgrown. | Main gate, Crypt, Old yew, Gravedigger's hut | Wet moss #4F5B43, Weathered stone #8C8A84, Lantern yellow #F1D27A, Mist blue #A7B8C8, Spirit green #8BF5B0, Grave red #B5202A | Creepster / IM Fell English / Cutive Mono |  |
| Vampire castle | A tall dark castle on a cliff, with a ballroom and coffins in the cellar. | Ballroom, Cellar crypt, Tower stair, Drawbridge | Flagstone grey #5A5662, Black oak #2A2023, Candle gold #F0C86A, Moon violet #9C8FC4, Silver gleam #D8E2EA, Blood crimson #A3122A | Cinzel / IM Fell English / Cutive Mono |  |
| Zombie town | An abandoned town with boarded windows and cars left in the road. | Main street, Barricaded diner, Petrol station, Rooftops | Cracked tarmac #55524C, Boarded plank #7A5E44, Torch beam #F5E3A1, Hazard orange #E07A2E, Supply blue #3FA7E0, Infected green #7FB52A | Anton / Patrick Hand / Share Tech Mono | Danger is a sickly green, not red, to stay spooky rather than gory. |
| Dark forest | A deep forest of bare twisted trees, with a lost path and eyes in the dark. | Lost path, Woodcutter's hut, Hollow tree, Clearing | Leaf litter #4A3F33, Twisted bark #2E2A26, Fungus glow #B9F2D0, Fog grey #9AA3A0, Firefly gold #FFD54A, Watching red #D3302F | Pirata One / IM Fell English / VT323 |  |
| Abandoned fairground | A fairground left to rust, with a silent carousel and a hall of mirrors. | Carousel, Hall of mirrors, Big wheel, Ghost train | Faded tarmac #6B6460, Rusted iron #7B4A32, Bulb glow #FFE08A, Faded teal #4FA3A0, Prize gold #F7C531, Clown red #C7243A | Bungee / Special Elite / Press Start 2P |  |
| Endless corridors | Empty yellow rooms and hallways that go on with no way out. | Yellow rooms, Long hallway, Pipe room, Exit door | Damp carpet #B8A46A, Mono yellow #D9C870, Strip light #F6F2D0, Exit green #3FB86B, Door blue #4A7FD1, Static red #D12C2C | Orbitron / Patrick Hand / VT323 | Ground and structure are two close yellows (one colour everywhere is the look). Check it reads eerie, not dull. |
| Wasteland | A ruined world after the end, with scrap camps and dust storms. | Scrap camp, Broken motorway, Water tower, Dust flats | Cracked dust #B79A6B, Rust brown #6E3B23, Fire orange #F29A3A, Faded paint #5E9BA6, Water blue #4FC3F7, Raider red #C62828 | Anton / Special Elite / Space Mono |  |

## History

| Setting | Direction (first sentence) | Places | Palette | Fonts (display / notes / machine) | Check |
|---|---|---|---|---|---|
| Stone age | A river valley in the stone age, with caves, firelight and huts of hide and bone. | Painted cave, Hut camp, River ford, Stone circle | Grass plain #9C9A5E, Hide brown #7B5A3C, Firelight #F4A340, Ochre #C1652B, Flint white #E8ECEF, Sabre-tooth red #B3261E | Bungee / Caveat / Share Tech Mono |  |
| Ancient Greece and Rome | A city of marble columns, with an arena, a market square and olive groves. | Arena, Forum, Temple, Olive grove | Sunlit sand #E4D3A8, White marble #EDEAE2, Oil lamp #F5C45A, Aegean blue #2F7FC1, Laurel green #5BB04B, Bronze red #B4382B | Cinzel / Lora / Space Mono | Two civilisations in one entry, so the text stays general. |
| Vikings | A Viking village by a fjord, with longhouses and longships pulled up on a stony beach. | Longhouse, Stony beach, Rune stone hill, Forge | Wet shingle #6F7377, Tarred timber #3E2E22, Hearth fire #F09A3E, Fjord blue #3D6E8A, Gold arm ring #E5B53B, Raid red #B22A2A | Pirata One / IM Fell English / Share Tech Mono |  |
| Feudal Japan | A castle on a hill in feudal Japan, with paper screens, wooden bridges and cherry trees. | Castle keep, Wooden bridge, Tea house, Bamboo grove | Raked gravel #CFC8B6, Dark cedar #3B2B22, Paper lantern #F6D48C, Gate red #C8442F, Blossom pink #F4A7C0, Shadow violet #5B2A86 | Bebas Neue / Lora / Cutive Mono | Danger is dark violet, because red is already the gate and banner colour. |
| Wild West | A frontier town with a dusty main street, a saloon, a sheriff's office and a railway. | Main street, Saloon, Sheriff's office, Railway station | Dusty road #C9A877, Weathered plank #6B4B33, Lamp amber #F3B04B, Sky teal #3F9FAF, Gold nugget #F2C230, Outlaw red #B0302A | Luckiest Guy / Special Elite / Space Mono |  |
| Victorian streets | Foggy cobbled lanes in a Victorian city, with gas lamps, chimneys and a busy market. | Market square, Back alley, Rooftops, Riverside wharf | Wet cobbles #5C5E63, Sooty brick #6A3B2E, Gas lamp #F2CE6B, Fog green #7FA08F, Pocket watch #E0B84A, Shadow red #A52230 | Cinzel / IM Fell English / Cutive Mono |  |

## Industrial

| Setting | Direction (first sentence) | Places | Palette | Fonts (display / notes / machine) | Check |
|---|---|---|---|---|---|
| Factory | A production floor of conveyors and machines, with a walkway above. | Main line, Overhead walkway, Furnace room, Loading bay | Concrete grey #8A8D8F, Machine green #3E5C4A, Furnace orange #FF9A3C, Safety yellow #F5C400, Go green #34D058, Stop red #D9232D | Anton / Special Elite / Share Tech Mono |  |
| Docks and warehouses | Stacked shipping containers, cranes, forklifts and a cold quayside. | Container stacks, Quayside cranes, Brick warehouse, Harbour wall | Wet tarmac #4A4F55, Container rust #A8452B, Sodium orange #FFB347, Hazard yellow #FFD500, Cargo teal #1FC7B4, Alarm red #E3242B | Bebas Neue / Special Elite / Space Mono |  |
| Power plant | Cooling towers, turbine halls, pipes everywhere and warning signs. | Turbine hall, Control room, Pipe gallery, Cooling tower base | Concrete pale #B7B9B4, Pipe blue #2E5A87, Gauge glow #E8F5A3, Warning yellow #FFC20E, Power green #2BD96B, Overload red #E1251B | Orbitron / Lora / VT323 |  |
| Oil rig | A steel platform at sea, with a drill tower, helideck and stacked cabins. | Drill floor, Helideck, Living block, Lower deck | Sea slate #3B4A55, Rig orange #E0662A, Floodlight white #F4F1E0, Deck yellow #F2C200, Signal green #36D16F, Flare red #D8232A | Anton / Special Elite / Share Tech Mono |  |
| Mine | Tunnels lit by bulbs on a cable, rails, carts and timber props. | Pit head, Main gallery, Ore face, Flooded level | Coal black #24211F, Timber brown #7A5230, Bulb amber #FFC56B, Marker white #EDEAE0, Ore gold #E6B422, Gas red #C8202A | Pirata One / Caveat / Cutive Mono | Only one kind of light (bulbs and helmet lamps), on purpose. |
| Scrapyard | Piles of crushed cars, a crane with a magnet and a shed full of parts. | Wreck stacks, Magnet crane, Crusher, Parts shed | Oil mud #4B4237, Rust brown #8C4A22, Torch blue #9FD8FF, Faded yellow #E8B92F, Chrome teal #2EC4B6, Crusher red #D62828 | Bungee / Patrick Hand / Space Mono |  |
| Building site | Half-finished floors, scaffolding, a tower crane and piles of pipes. | Open floors, Tower crane, Scaffold face, Site yard | Wet mud #6B5A45, Raw concrete #A3A39E, Floodlight cream #FFF2C2, Hi-vis orange #FF7A00, Plan blue #2A7FFF, Danger red #DA1E28 | Bebas Neue / Caveat / Share Tech Mono |  |

## Toy-sized and playful

| Setting | Direction (first sentence) | Places | Palette | Fonts (display / notes / machine) | Check |
|---|---|---|---|---|---|
| Giant kitchen | A kitchen at mouse size: worktops like cliffs, a sink like a lake. | Worktop, Sink, Under the cooker, Fridge shelves | Floor tile cream #EFE3C8, Cupboard sage #7E9A72, Window light #FFF6D6, Kettle red #E05A47, Cheese yellow #FFC93C, Hob blue #2E6BE6 | Luckiest Guy / Patrick Hand / VT323 |  |
| Back garden at bug size | Grass like a forest, a pond like a sea, a shed like a mountain. | Grass forest, Pond, Flower bed, Shed | Soil brown #5C4330, Grass green #4C8C3A, Sun dapple #FFE7A0, Petal pink #F27BA6, Nectar gold #F7B500, Wasp red #D32F2F | Luckiest Guy / IM Fell English / Space Mono |  |
| Candy land | Hills of sweets, chocolate rivers and lollipop trees. | Chocolate river, Lollipop wood, Gingerbread town, Gumdrop hills | Biscuit tan #D9A86C, Icing pink #F5A6C8, Sugar glow #FFF0F6, Mint stripe #5ED6B0, Gold wrapper #FFCC33, Liquorice purple #5B2A86 | Luckiest Guy / Patrick Hand / Press Start 2P | No real sweet brands; danger is "Liquorice purple". |
| Circus | A big top, a ring, trapezes and caravans parked round the back. | The ring, High rigging, Backstage, Caravan field | Sawdust gold #C9A15A, Big top red #B3202B, Spotlight cream #FFF4CF, Ringmaster blue #1F4FA8, Star gold #F6C343, Shadow violet #6B2FA3 | Cinzel / IM Fell English / Cutive Mono |  |
| Board game | A giant board with squares, dice and pieces to stand beside. | Start square, The track, Dice tower, Card pile | Board cream #F1E6CC, Table walnut #5A3A22, Lamp gold #FFE29A, Square red #E04F3C, Finish green #2FBF71, Rival black #1C1C24 | Bungee / Lora / Press Start 2P | Inspirations kept generic (no product names). Danger "Rival black" is the opposing pieces. |
| Theme park | Bright rides, queues, food stalls and a roller coaster over everything. | Coaster track, Big wheel, Food court, Haunted ride | Path tarmac #7C7A78, Ride teal #1A8C9C, Bulb gold #FFE066, Ticket pink #FF4F9A, Prize purple #8E44EC, Breakdown red #E53935 | Bungee / Patrick Hand / VT323 |  |

## Not on the list

| Setting | Direction (first sentence) | Places | Palette | Fonts (display / notes / machine) | Check |
|---|---|---|---|---|---|
| Setting still open | The setting is not chosen yet. | Starting area, Main area, Challenge area, Finish point | Meadow green #6DBE45, Warm grey #8C8C8C, Daylight white #FFF8E7, Route blue #2F80ED, Goal gold #F2C230, Hazard red #E03C31 | Luckiest Guy / Patrick Hand / Space Mono | Not a place: the neutral look a document uses until the setting is chosen. |
| Your own setting | A place of the creator's own, not on the list. | First view, Heart of it, Hidden corner, High point | Base tone #C9B79C, Frame tone #5B4636, Light tone #FFE9B0, Guide tone #3FA7D6, Goal tone #F5B700, Threat tone #D7263D | Bebas Neue / Lora / Share Tech Mono | Generic: the creator's words replace the label, the phrase and the start of the direction. |
