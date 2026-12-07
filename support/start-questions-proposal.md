# How the guide starts: the first questions (proposal)

Written 2026-12-07 for Edward: "If I wanted to make an Ocarina of Time inspired game, how would I go through the choices? ... it doesn't sit like an RPG sort of narrative one ... if I had an idea for a game, I'd have trouble figuring out what game I was making."

**Research and suggestion only. Nothing is built and nothing in the app has changed.**

## Recommendation

**Do Option 4 (fix the list, add a way in from a game you know, add a "describe it" door), built in two steps.**

1. **Now, small:** the guide really has **10** categories, not 6. Four are hidden (see section 1), and one of the hidden four is *Adventure & RPG*, which is the one you were looking for. Turn them on, add **Story adventure** and **Open-world exploration** as headline types, and let a game name a **main type plus an "also"** (Zelda is adventure *plus* puzzle *plus* combat).
2. **Next:** add a tile on the same screen, **"Like a game I know"**, that starts you from a reference game ("Ocarina of Time" gives you Story adventure, Dungeon, Puzzle as the also, and a best guess for the rest), plus **"Describe it in your own words"**, which opens the AI chat you already have.

Why this one: it fixes the real gap (a hidden category) for almost no new work, it keeps the 97 game types and all the content behind them, and it answers "I have an idea, not a genre" with the two things people actually reach for: a game they love, or their own words. Verbs and feelings are good *wording* inside it, but weak as the *first question* (sections 3 and 4).

## Update 2026-12-07: the expert panel agrees on verbs plus a mix-in step

Edward asked for a panel of AI models to propose a breakdown of the first three levels. Nine models answered (Claude Opus, Sonnet and Haiku; GPT-5.4; four Geminis; Nemotron). Full write-up: [support/expert-panel/summary.md](expert-panel/summary.md); question in `expert-panel/question.md`; replies untouched in `expert-panel/replies/`.

- **9 of 9** ask first "What do players mostly do?" (verbs), then "Which fits closest?" (the type). **7 of 9** add a shared "what else is in your game?" tick-list so a game can be a mix. That is Option 1 plus a mix-in step, and it answers the Ocarina problem (Explore and adventure, then tick Combat, Puzzles, Unlock areas).
- They also say: Strategy & Defense needs its own tile; an Action-adventure type is missing (6 of 9); Boss Rush, Build & Decorate Sandbox and Social Deduction are misfiled.
- **Caveat:** my question listed verbs first, and none of the nine chose the reference-game start or "describe it". So the panel supports the verb front door, not a replacement for "Like a game I know".
- **Updated recommendation:** Option 4 above, with the verb wording on the first screen and the mix-in screen added. Exact wording is in the summary.

## At a glance

| | Option 1: What do you DO? (verbs) | Option 2: How should it FEEL? | Option 3: Like a game I know | Option 4: Fix the list + two new doors (recommended) |
|---|---|---|---|---|
| First screen | 8 action tiles ("Fight", "Explore", "Solve"...) | 8 feeling tiles ("Challenge", "Discovery"...) | A search box and about 40 game tiles | Today's grid, now 10 tiles, plus "Like a game I know" and "Describe it" |
| Ocarina of Time | Explore & quest, with fight and solve as alsos | Discovery + Narrative, then still needs a type | Pick the game, done in one step | Adventure & RPG, Story adventure, also Puzzle. Or pick the game |
| Fits the 97 types | Yes, a relabelled front door | Poorly: feelings do not pick devices | Yes, each game points at a type | Yes, unchanged |
| New writing | 8 tiles, a type-to-verb table | 8 tiles, a feeling-to-type table (guesswork) | About 40 entries, each with type, also and defaults | 2 new types, 4 categories to review, about 40 entries later |
| Effort | Medium | Medium to high | Medium | Small, then medium |
| Main risk | Looks like the old list in new clothes | Players cannot say what feeling decides the devices | Needs upkeep; names of real games in the interface | Two doors on one screen can feel busy |
| Fixes "I have an idea"? | Partly | Partly | Yes, for people with a reference | Yes, for people with a reference or words |

## 1. What is wrong today, from a creator's seat

You arrive with an idea ("an Ocarina of Time style adventure"). The guide asks you to name a genre first. What I found in the data and the screen (`screens/category.js`, `uefn_device_logic.json`, `offeredIds` in `design-record.js`):

1. **Four categories are hidden.** The data has 10 categories and 97 game types. A category only shows when it holds a *reviewed* game type in the content library, and only six game types are reviewed (Prop Hunt, Tycoon, Horror Chase, Escape Room, Box Fights, Deathrun/Obby). So you see exactly six tiles: Combat, Survival & Horror, Simulation & Tycoon, Platforming & Movement, Puzzle & Mystery, Party & Minigames. **Hidden: Adventure & RPG, Social & Roleplay, Sports & Racing, Strategy & Defense.** Turn dev mode on and they appear. So the question "where is the RPG?" has a boring answer: it exists, and a content rule hides it.
2. **It is a genre list, and a game idea is usually two or three genres at once.** Zelda is exploring, fighting, puzzles and items. The guide makes you pick one tile, then one type, and every later question (devices, win condition, camera, controls) hangs off that one type.
3. **Even when you find Adventure & RPG, it is thin.** It has 10 entries: Action RPG, Story Adventure, Open-World Questing, Dungeon Crawler, Roguelike, Co-op Campaign, Exploration/Scavenger Hunt, Boss Rush, Combat Gauntlet and "Just give me the basics". Only **Action RPG** has questions (combat, shop, locked areas, saving). **Story Adventure has none yet**, and it is the closest to what you described.
4. **The order is the wrong way round for an idea.** An idea starts with a *reference* ("like Zelda"), a *setting* ("a forest village") or a *feeling* ("lonely, wonder"). The guide asks Genre first, and Setting and Tone only much later. People with no vocabulary for genres have nothing to hold on to.
5. **The names are UEFN-shaped.** "Platforming & Movement" and "Puzzle & Mystery" are fine, but "Survival & Horror" puts a horror chase and a crafting survival game in one tile, and "Simulation & Tycoon" holds farming, trading and vehicle simulators.

### Ocarina of Time through today's flow

| Step | What you see | What happens |
|---|---|---|
| Category (dev mode off) | Combat, Survival & Horror, Simulation & Tycoon, Platforming & Movement, Puzzle & Mystery, Party & Minigames | No tile says adventure, quest or story. You guess **Combat** (Link fights) or **Puzzle & Mystery** (dungeons). Both land somewhere wrong: Combat gives Deathmatch, Zone Wars; Puzzle gives Escape Room, Logic Puzzle |
| Category (dev mode on) | Adds Adventure & RPG | Right tile. Pick **Action RPG** (the only one with content) |
| Which one exactly | 10 types | Closest are Action RPG, Story Adventure, Dungeon Crawler, Open-World Questing. You can only keep one. Story Adventure is empty, so you take Action RPG |
| Questions | Combat? Shop? Locked areas? Saving? | "Locked areas until you progress" is the right idea (dungeon items open the world). Nothing asks about dungeons, puzzles, a companion, an overworld, or a story. The things that make it *Zelda* are not asked |

Result: a plausible Action RPG device list, and the puzzle dungeons, the unlocking items and the story never reach the document.

## 2. What the research says (and how I used it)

I searched the web on 2026-12-07. Where a search did not give an answer I say so. Sources are listed at the end.

- **Steam** sorts games three ways at once: a small set of broad genres, then ~20 user and developer **tags**, laid out in a hierarchy of *super-genre, genre, sub-genre* (Action, Platformer, Precision Platformer). Steam says it uses tags to decide which games are similar, and that specific tags count for more than broad ones. *What I take from it:* a game is a **bundle of tags, not one box**, and a broad-then-narrow ladder is normal. That supports "main type plus an also".
- **itch.io** (and game jams) offer a flat list of about 18 genres: Action, Adventure, Card Game, Educational, Fighting, Interactive Fiction, Platformer, Puzzle, Racing, Rhythm, Role Playing, Shooter, Simulation, Sports, Strategy, Survival, Visual Novel, Other. *Take:* **Adventure and Role Playing are first-class genres everywhere.** A list without them looks incomplete to a creator.
- **MDA** (Hunicke, LeBlanc, Zubek) says players meet a game through **aesthetics** (the feeling), which come from dynamics, which come from mechanics (the rules a designer can actually change). LeBlanc's eight kinds of fun are Sensation, Fantasy, Narrative, Challenge, Fellowship, Discovery, Expression, Submission. A critic quoted in one source calls the list arbitrary. *Take:* feeling is how players **describe** a game, but a designer has to translate it into rules. The guide's **Tone** question already carries the feeling, so asking it first as well would duplicate it.
- **Bartle** (1996, from text MUDs) sorts players into Achievers, Explorers, Socializers and Killers on two axes: acting vs interacting, world vs other players. Sources note that it describes what players *do* rather than why, and was built for one kind of game. *Take:* it is a useful **sanity check on a list** (do we have something for explorers? for socialisers?), not a first question for a creator.
- **Verb-first design** (several game-design guides): start from what the player does, name it as one to four verbs, and build the core loop from them; one guide warns against vague verbs like "use item". *Take:* verbs are the best bridge between "my idea" and "which devices", and the guide already stores a core loop per game type (`core_loop` in the data). Good for **wording the tiles and the hover lines**.
- **Roblox Studio** gives new creators templates in two groups, **Theme** (scenery, e.g. Castle) and **Gameplay** (e.g. Team Deathmatch, Capture the Flag); recent guides list Baseplate, Obby, Racing and Platformer. *Take:* even Roblox splits "what it looks like" from "what you do", and starts people from a **working template**.
- **Dreams** (Media Molecule) added genre templates in 2021 (2D platformer, arcade shooter, mini golf, 3D platformer, dungeon crawler and others) because "not knowing where to start" was a major barrier. *Take:* a **starting point named after a kind of game** is a proven onboarding step.
- **Fortnite / UEFN:** I found no single official list of templates by genre. Fortnite's own island templates are mostly terrain starters (Grid, Tropical, Volcano...) plus a few gameplay ones (Deathrun, HUB, Search and Destroy), and brand packs such as Squid Game (minigames, social deduction) and Star Wars. *Take:* UEFN itself does not ask "what genre", it starts from a *place or a brand*. That fits the guide's Setting and Brand steps and says nothing against a better first question.
- **Ocarina of Time**, as the standard description has it: a 1998 3D action-adventure with role-playing and puzzle elements; Z-targeting; self-contained dungeons with one entrance, each holding an item that helps beat the boss and open more of the world; an overworld that expands as you gain tools; side quests; songs on the ocarina that trigger events. *Take:* it is **three genres in a trench coat** (adventure, puzzle, combat), and its signature rule is **unlock the world with items**.

**Not found:** Core / Manticore onboarding (no useful result), and Epic's own internal data on how creators start. I did not try other tools.

## 3. The four options

### Option 1: Start from what the player DOES (verbs)

**Screen 1:** "What does the player mostly do?" Eight tiles, one line each:

| Tile | Maps to today's category |
|---|---|
| Fight | Combat |
| Survive | Survival & Horror |
| Explore and follow a story | Adventure & RPG (unhidden) |
| Solve | Puzzle & Mystery |
| Race, jump or compete | Platforming, Sports & Racing |
| Build and manage | Simulation & Tycoon, Strategy & Defense |
| Hang out and role-play | Social & Roleplay |
| Play quick party rounds | Party & Minigames |

**Screen 2:** the same "Which one exactly?", with the verb tile's types.

**Walk-throughs**
- *Ocarina:* "Explore and follow a story" (the nearest of eight). Then Story Adventure or Action RPG. Better than today, but you still pick one, and puzzles and combat are invisible.
- *Tycoon:* "Build and manage", then Tycoon. Clear.
- *Horror:* "Survive", then Horror Chase. Clear.
- *Party:* "Play quick party rounds", then Minigame Collection. Clear.

**Mapping and work:** a relabel of the 10 categories into 8 verb phrases and a regroup. No content changes beyond unhiding. Eight tiles need 8 new icons (about $0.24 at current image prices).
**Effort:** medium (tiles, icons, copy, tests, the guess tables). **Risk:** it is mostly the old list in new words, so it does not solve "my game is several things". **Good for:** wording.

### Option 2: Start from the FEEL (the experience)

**Screen 1:** "What should playing it feel like?" Tiles from MDA: Challenge, Discovery, Narrative, Fellowship, Fantasy, Expression, Sensation, Relaxing.
**Screen 2:** two or three types that tend to deliver that feeling.

**Walk-throughs**
- *Ocarina:* Discovery plus Narrative. You can pick only one, then you still face a type list.
- *Tycoon:* Expression or Submission (a relaxing pastime)? Nobody would guess these. Tycoon has no obvious home.
- *Horror:* Sensation? Challenge? Not obvious.
- *Party:* Fellowship. Clear.

**Mapping and work:** a feeling-to-type table I would be inventing, with no research that says it is right. The guide already has a Tone question, so this asks the same thing twice.
**Effort:** medium to high. **Risk:** high. Creators cannot predict which devices a feeling needs, and half the feelings map to every genre. **Verdict:** do not use as the first question. Keep feeling in **Tone**, where it is.

### Option 3: Start from a game I know ("like Zelda")

**Screen 1:** "Which game is yours closest to?" A search box and tiles of about 40 well-known games, plus "None of these". Picking one fills in a **main type, up to two alsos, a setting suggestion and the usual camera**, all as *best guesses* the creator can change on the next pages (the same Best guess tag as How it plays).

| Reference | Main type | Also | Notes |
|---|---|---|---|
| Ocarina of Time / Zelda | Story Adventure | Puzzle (dungeons), Action RPG | Unlocks the world with items |
| Skyrim / Elden Ring | Open-World Questing | Action RPG | |
| Stardew Valley | Farming / Life Sim | Social | |
| Cuphead / Mario | Precision Platformer | Boss Rush | |
| Among Us | Social Deduction | | |
| Fall Guys | Minigame Collection | Elimination Party Game | |
| Resident Evil / Alien Isolation | Horror Chase | Stealth Escape | |
| Cookie Clicker | Incremental / Clicker | | |

(Illustrative. The real list would be reviewed by you. Mapping is my judgement, not researched.)

**Walk-throughs**
- *Ocarina:* type it or tap it. One step, a sensible bundle. This is the best of the four for this case.
- *Tycoon:* search "Roller Coaster Tycoon" or "Stardew". Works only if the creator knows a reference.
- *Horror:* same; works with a reference, no help without.
- *Party:* "Fall Guys" gives a good start, and it is a UEFN brand anyway.

**Mapping and work:** about 40 entries, each pointing to existing types (all 97 stay). Needs "also" types to exist in the record (see Option 4, step 1). Real game names appear in the interface as plain text only (no logos or art). Names go stale and some will be wrong, so they need an owner.
**Effort:** medium. **Risk:** only helps people who have a reference; others need a second route. Real-game names need a legal glance. **Good for:** the exact case you described.

### Option 4: Keep the categories, fix them, and add two doors (recommended)

**Step 1 (small, now)**

1. Show all 10 categories. Either review one type in each of the four hidden categories, or loosen the rule so a category shows if any of its types has questions (Action RPG has them).
2. Add two **headline** types: **Story Adventure** (give it questions: story or open, companions, dungeons, items that unlock areas) and **Open-World Exploration**. Add **Dungeon Crawler** as a main-menu type, since "dungeons" are what most Zelda-likes want.
3. Let the game type name an **"also"**: "Mostly *Story Adventure*, with *Puzzle* and *Action RPG*". The resolver already merges devices from several sources (`resolve.js`: universal, category, type, answers), so this is a new source in the merge, not a new engine. *I have not tested this.*
4. Rename where the label hides the content: "Survival & Horror" is fine; "Simulation & Tycoon" could be "Build & Manage".

**Step 2 (next)**

5. On the first screen, add two plain tiles beside the categories:
   - **Like a game I know** (Option 3's list, starting with the 15 most-asked and growing).
   - **Describe it in your own words** (opens the AI chat that already exists, and returns the same record).

**Walk-throughs**
- *Ocarina:* Adventure & RPG, Story Adventure, also Puzzle. Or the reference tile. Or describe it. Three roads, all land.
- *Tycoon:* Simulation & Tycoon, Tycoon. As today.
- *Horror:* Survival & Horror, Horror Chase. As today.
- *Party:* Party & Minigames, Minigame Collection. As today.

**Mapping and work:** no types renamed or removed; 97 stay (about 100 with the new ones). New writing: Story Adventure's questions, Open-World's questions, two icons, then the reference list.
**Effort:** small for step 1, medium for step 2. **Risk:** more doors on one screen. Keep the category tiles the biggest and the doors as a quiet second row. **Why recommended:** it removes the biggest cause of your problem first and cheaply, then adds the two ways in that match how ideas arrive.

## 4. Why not just ask feeling or verb first?

- A creator asked "what do you do?" will mostly say "explore and fight", which is every adventure game. Verbs describe the loop but not the *type*.
- A creator asked "what should it feel like?" can answer, but feeling does not choose devices. Tone is already asked, later, where it feeds the art and the name.
- "Like a game I know" is the one a person with an idea can answer in one second, and it carries the main type, the alsos and the defaults together. That is why it earns a place on the first screen.

## 5. Categories that look missing

| Gap | Today | Suggestion |
|---|---|---|
| Narrative adventure (the Zelda case) | Hidden category, one thin type, one empty | Unhide; give Story Adventure real questions |
| Open-world exploration | One type (Exploration/Scavenger Hunt) | Add headline Open-World Exploration |
| Dungeon / puzzle-action blend | Dungeon Crawler is a draft | Make it a headline type with a puzzle also |
| Sports | In Sports & Racing, hidden | Unhide; add one reviewed sports type |
| Build and create (sandbox, creative) | Under Social & Roleplay, hidden | Unhide; consider a visible "Build & Create" tile |
| Fighting / one-on-one | Melee / Fighting Arena (draft) in Combat | Fine as is |
| Rhythm and music | Music / Rhythm in Party | Fine as is |
| Cards and board games | Board / Card Strategy in Strategy | Fine as is |
| Stealth | Stealth Escape in Survival & Horror | Fine as is |

## 6. What I could not verify

- **The count of "reviewed" types** comes from `public/data/library/game-types.json` (6 entries) and the filter in `offeredIds`. I did not run the app to confirm the six tiles in a browser, only read the code, though they match the six you listed.
- **Whether a main type plus an also works end to end** (the document, win conditions, camera and controls, the chat, saved games, links) is untested. The resolver merges from many sources, which suggests it is possible, but every part that reads one `gameTypeKey` would need checking.
- **The Zelda mapping and the reference-game table** are my judgement, not researched, and are marked best guess.
- **No official UEFN template list** was found by search; the Core and Manticore comparison found nothing.
- Web search results are summaries; I did not open each source in full. Figures such as Steam's top-20 tags and itch.io's genre list should be checked against the pages before being quoted anywhere public.

## 7. A rough sketch of the recommended first screen

```
Step 1 of 3
What do you want to make?                              [Back]

 +------------+ +------------+ +------------+ +------------+ +------------+
 | Combat     | | Survival & | | Adventure  | | Social &   | | Build &    |
 |            | | Horror     | | & RPG      | | Roleplay   | | Manage     |
 +------------+ +------------+ +------------+ +------------+ +------------+
 +------------+ +------------+ +------------+ +------------+ +------------+
 | Platforming| | Puzzle &   | | Party &    | | Sports &   | | Strategy & |
 | & Movement | | Mystery    | | Minigames  | | Racing     | | Defense    |
 +------------+ +------------+ +------------+ +------------+ +------------+

 Not sure where your idea fits?
 [ Like a game I know... ]   [ Describe it in your own words ]
```

Under "Which one exactly?" the picked type shows an optional line: **"Also a bit of:** [Puzzle] [Action RPG] [+]".

## Sources

- Steam tags: [Popular Tags on Steam](https://store.steampowered.com/tag/browse/), [SteamDB tags](https://steamdb.info/tags/), [PlayRecon tag tree](https://app.playrecon.com/tree), [presskit.gg Steam tags guide](https://presskit.gg/field-guides/steam-tags-strategy)
- itch.io genre list (seen on its genre and game-jam filter pages): [itch.io puzzle games in jams](https://itch.io/games/genre-puzzle/in-jam)
- MDA: [Hunicke, LeBlanc, Zubek, "MDA: A Formal Approach to Game Design and Game Research"](https://users.cs.northwestern.edu/~hunicke/MDA.pdf), [MDA framework (Wikipedia)](https://en.wikipedia.org/wiki/MDA_framework)
- Bartle: [Bartle taxonomy of player types (Wikipedia)](https://en.wikipedia.org/wiki/Bartle_taxonomy_of_player_types), [MUD Institute](http://bartle.mudinstitute.org/info)
- Verb-first / core loop: [Player Verbs](https://iggyzuk.com/posts/player-verbs/), [Cycle of Play](https://medium.com/@yuriy.sivers/cycle-of-play-part-i-anatomy-of-the-game-loop-b500734849a5), [Unity one-page GDD](https://unity.com/blog/one-page-game-design-document), [Cornell game design lab](https://www.cs.cornell.edu/courses/cs3152/2021sp/labs/comm1)
- Roblox templates: [Using Studio Templates](https://www.informit.com/articles/article.aspx?p=3113591&seqNum=2), [Best Roblox Game Templates](https://www.obby.fun/blog/roblox-game-template)
- Dreams templates: [Push Square, Nov 2021](https://www.pushsquare.com/news/2021/11/major-dreams-update-makes-creation-easier-with-templates-adds-new-media-molecule-game), [GameRevolution](https://www.gamerevolution.com/news/505017-dreams-templates-media-molecule), [Gameshub interview](https://www.gameshub.com/news/features/siobhan-reddy-on-dreams-and-why-learning-to-let-go-is-so-vital-for-creativity-8515/)
- Fortnite and UEFN templates: [Fortnite wiki, Island Templates](https://fortnite.fandom.com/wiki/Island_Templates), [Squid Game islands in UEFN](https://dev.epicgames.com/documentation/fortnite/working-with-squid-game-islands-in-unreal-editor-for-fortnite)
- Ocarina of Time: [Wikipedia](https://en.wikipedia.org/wiki/The_Legend_of_Zelda:_Ocarina_of_Time), [Inven Global](https://www.invenglobal.com/articles/28587/the-legend-of-zelda-ocarina-of-time-the-eternal-standard-of-3d-action-adventure-97)
