# Expert panel: how should the guide's first questions be split?

Run 2026-12-07 for Edward. **Research only. Nothing in the app has changed.**

**What we did.** One question ([question.md](question.md)) went to 9 AI models through Hodor (GenMedia text models). It said: the creator already has a game in mind and needs to make a few decisions; here are today's 10 categories and 97 game types; propose the first three levels of questions in plain words, say where each existing type lands and what is missing. Each reply is saved untouched in [replies/](replies/).

**Models (9 answered):** Claude Opus 4.8, Claude Sonnet 4.6, Claude Haiku 4.5 (Anthropic); GPT-5.4 (OpenAI); Gemini 3.1 Pro, Gemini 4 Argon, Gemini 2.5 Pro, Gemini 3.1 Flash Lite (Google); Nemotron 3.5 Super (NVIDIA). A tenth, ByteDance Seed 2.0 Mini, was refused as retired. Only four makers were on offer through Hodor, so "different makers" is limited to those four. Opus 4.8, Gemini 3.1 Pro and GPT-5.4 are the reasoning-grade ones; Haiku and Flash Lite are the small ones. No OpenRouter route was used.

## The headline

**All 9 models, independently, said the same thing: stop asking for a genre first. Ask what the player does.** Then narrow to a specific type, then use a short "what else is in your game?" tick-list so a game can be more than one thing.

That is the same answer for the Ocarina of Time problem: pick *Explore and adventure*, then tick *Combat*, *Puzzles* and *Unlock areas with items*.

## The shapes they proposed

| Question | Shape | Models | Who |
|---|---|---|---|
| **Level 1** | "What do players mostly do?" with 6 to 10 plain verb tiles (Fight, Explore, Solve, Build...) | **9 of 9** | all |
| **Level 2** | "Which fits closest?" with the specific types, depending on the Level 1 pick | **9 of 9** | all (the wording differs: 5 list today's type names, 3 write plain-language setups such as "A scary monster chasing them", 1 asks for the goal) |
| **Level 3** | One shared **"what else is in your game?"** tick-list (combat, puzzles, story, upgrades, saving...) that lets a game be a mix | **7 of 9** | Opus, GPT-5.4, Argon, Gemini 3.1 Pro, Gemini 2.5 Pro, Nemotron, Sonnet (Sonnet's lists change per branch) |
| Level 3 | Pick from reference examples for the chosen combination | 1 | Haiku |
| Level 3 | "What is the main objective?" (Kill, Finish line, Find treasure...) | 1 | Flash Lite (weakest: same list for every game, and its Horror example answers "Solve the mystery") |

Level 1 sizes: GPT 10, Argon 9, Gemini 3.1 Pro 9, Sonnet 8, Nemotron 8, Opus 7, Flash Lite 7, Haiku 6, Gemini 2.5 Pro 6.

## What most agree on

1. **Verbs, not genre names, on the first screen** (9 of 9). Typical wording: "What do players mostly do in your game?"
2. **Seven or eight tiles are always there:** Fight, Explore/Adventure, Build/Manage, Solve/Puzzle, Move/Race, Hang out/Roleplay, Party rounds, and a survive tile. They are close to today's 10 categories in plain words.
3. **A shared mix-in step fixes "my game is two or three genres".** Seven models put it at Level 3. The tick-list items that come up most: combat, puzzles, story, upgrades and economy, building and crafting, saving progress.
4. **Strategy & Defense has no home in a verb list** (7 of 9 say so). Most give it its own tile ("Plan and command", "Command & Defend") or fold it into Build & Manage or Fight.
5. **The Zelda gap is real** (6 of 9 add or call for an "Action-adventure with items that unlock areas" type): Opus, GPT-5.4, Argon, Haiku directly; Gemini 3.1 Pro and 2.5 Pro by composing it from ticks.
6. **Today's per-type questions (shop, saving, locked areas) stay**, as the fourth step after the mix-in step (Opus says so outright).

## Where they split

| Decision | Options and counts |
|---|---|
| **Sports & Racing** | Folded into the movement tile: Opus, Argon, Nemotron (3). Folded into a "compete/rounds" tile: GPT-5.4, Haiku (2). Own tile: Sonnet, Gemini 3.1 Pro (2). Folded into Compete or Fight: Gemini 2.5 Pro, Flash Lite (2). No clear winner. |
| **Survival & Horror** | Kept as a "Survive" tile: 8 of 9. Dissolved into Fight: Opus only. |
| **Puzzle & Mystery** | Own "Solve" tile: 7 of 9. Merged with Platforming ("Overcoming obstacles"): Gemini 3.1 Pro. Folded into Exploring: Haiku. |
| **Party & Minigames** | Own tile: 6. Merged with Social ("Socialise & Perform"): Gemini 2.5 Pro. Merged under "Playing with others": Sonnet. Under "Compete": GPT-5.4, Haiku. |
| **Level 2 wording** | Keep today's type names (Opus, GPT, Nemotron) vs plain setups ("A story with a clear end", Gemini 3.1 Pro, Argon). |
| **How many Level 3 questions** | One checklist (Argon, Gemini 2.5 Pro, Nemotron), or 3 short fixed questions (Opus, GPT-5.4, Gemini 3.1 Pro). |

## Good ideas only one model had

- **GPT-5.4:** ask two extra questions at Level 3, not just a tick-list: *how is it structured* (short matches, linked missions, one big world) and *how do players progress* (no progress, unlock areas, upgrade, build, save, random each run). These are the two things that most change a design document.
- **Argon:** add **Anomaly Spotting** (an "Exit 8"-style game) as a missing type; add "Who is playing?" (solo, co-op, free-for-all, teams, 1 vs everyone); a "Quick tag list" of 8 ingredients. *Its claim that Exit 8 is "huge in UEFN" is not something I checked.*
- **Gemini 2.5 Pro:** make "Just give me the basics" a separate **Quick start** button outside the question flow; treat Horror as a tone, and Roguelike as a structure, not a top-level activity.
- **Gemini 3.1 Pro:** call it a "Recipe Builder" (verb + structure + modifiers). Add **Physics / Destruction Sandbox** as a missing type. Combine Platforming and Puzzle ("getting past obstacles") because a Zelda dungeon is both.
- **Opus:** three yes/no toggles shared by all paths (Is there combat: none, light, core; Do players get stronger; solo/co-op or PvP) with the existing per-type questions after them.
- **Sonnet:** the tick-list changes per branch (an arena fight asks about teams and respawns; a story adventure asks about puzzles and unlocks). Flag Avatar/Dress-Up and Community Hub as "experiences, not games" in the document.
- **Haiku:** show reference examples for the chosen combination.

## Misfiled or missing, where they agree

- **Missing:** an action-adventure type (6 models). **Dungeon adventure / Zelda-like** (GPT, Argon). **Anomaly Spotting** (Argon). **Physics / Destruction sandbox** (Gemini 3.1 Pro). **Co-op shooter** (Nemotron, unreferenced).
- **Misfiled:** Boss Rush and Combat Gauntlet sit in Adventure & RPG but are Fight (Opus, Argon). Build & Decorate Sandbox sits in Social but is Build (Opus, Argon). Social Deduction sits in Party but reads as Solve (Argon, Sonnet). Infection and Tag sit in Party but fit Survive (Sonnet, GPT-5.4). Parkour, Deathrun, Tower Climb are movement races, not exploration (Haiku).
- **Not a game type:** "Just give me the basics" (Gemini 2.5 Pro).

## Caveats about this panel

- **The question may have steered them.** It listed "start from what the player does" first among the ways they could restructure. All nine took it. None chose the reference-game start ("like Zelda") or the "describe it" route that my earlier proposal recommends, so this panel is evidence for *verbs and a mix-in step*, not against reference games.
- **Same-maker models are not independent.** Three Claudes and four Geminis answered; the near-identical Haiku/Opus/Sonnet and Gemini answers are partly family resemblance.
- **Flash Lite and Nemotron are thin.** Nemotron mostly re-lists today's types under verbs and drops Strategy & Defense and Sports & Racing from its own mapping; its first run was cut off at 1,024 words and was rerun (only the full rerun is saved).
- **None of the models saw the app, the library or UEFN's real limits.** Their type mappings are suggestions for review.

## My recommendation: the most logical breakdown

Take the panel's shape, keep the best single ideas, and keep my earlier two side doors.

**Screen 1: the verb question** (replaces "What type of game do you want to make?")

> **What will players mostly be doing in your game?**

| Tile | Short line under it | Today's category |
|---|---|---|
| Fight | Battle other players or enemies | Combat |
| Explore and adventure | Travel, quests, dungeons, a story | Adventure & RPG |
| Survive and escape | Stay alive against a threat | Survival & Horror |
| Solve and uncover | Puzzles, clues, mysteries | Puzzle & Mystery |
| Build and manage | Earn, grow, run something | Simulation & Tycoon |
| Race, jump and play sport | Courses, vehicles, sports | Platforming & Movement + Sports & Racing |
| Hang out and roleplay | Socialise, play a role, create | Social & Roleplay |
| Play quick party rounds | Short, silly, replayable games | Party & Minigames |
| Plan and defend | Towers, bases, tactics | Strategy & Defense |

Below the tiles, two quiet doors from my earlier proposal: **Like a game I know** and **Describe it in your own words**.

**Screen 2: "Which of these is closest?"** the specific types, 6 to 9 per tile, in plain words with today's type name in brackets. Add **Action adventure** and **Dungeon adventure** to *Explore and adventure*. Move Boss Rush and Combat Gauntlet to *Fight*, Build & Decorate Sandbox to *Build and manage*, and Social Deduction to *Solve and uncover* with a cross-listing in *Party*. Show "Just give me the basics" as a Quick start link, not a tile.

**Screen 3: "What else is in your game?"** (new, the same for every path, pick up to three, or none)

- Combat
- Puzzles or unlocking doors with items
- A story and characters
- Earning, buying and upgrading
- Building or crafting
- Sneaking, hiding or scarce supplies
- Tricky jumps and timing
- Saving progress between visits

Under it, one pick-one: **How do players play?** Solo, Co-op with friends, Everyone for themselves, Teams, or One against the rest. (Argon's idea, which fills a gap the guide has today.) GPT-5.4's two structure-and-progression questions are a good fourth screen if the document needs them; I would test with creators first.

**Then** today's per-type questions, camera, controls and the rest, as now. The ticks pre-fill the answers the per-type questions would otherwise ask ("Does the adventure include combat?" is already answered by *Combat*), so the whole run gets shorter, not longer.

### Worked examples

| Game | Screen 1 | Screen 2 | Screen 3 |
|---|---|---|---|
| **Ocarina of Time style adventure** | Explore and adventure | Action adventure (new) | Combat, Puzzles or unlocking doors with items, A story. Solo. Then saving, locked areas, shop |
| **Tycoon** | Build and manage | Tycoon | Earning, buying and upgrading. Solo or co-op |
| **Horror game** | Survive and escape | Run and hide from a monster (Horror Chase) | Sneaking or scarce supplies, optionally Puzzles. Co-op with friends |
| **Party game** | Play quick party rounds | A playlist of fast minigames (Minigame Collection) or Hide and seek (Prop Hunt) | Nothing, or Tricky jumps. Everyone for themselves |

### Why this one

It is what 9 of 9 models independently chose, so it is the lowest-risk reading. It uses the same ten buckets Edward already has, with verbs in place of genre nouns, so almost no content moves. The new work is small and real: the Screen 3 tick-list, one or two new types, and a reshuffle of five misfiled ones. It fixes the Ocarina problem without a new engine, because the mix-in screen is a small set of answers, not a second genre. The caveat on the Screen 3 pre-fill is that it needs the resolver to read ticks, which I have not tested.

### What could not be verified

- The cost. Hodor returned no price, so I could not read it back. Ten short text calls on these models are in the range of a few cents to well under a dollar; Edward's under-$5 limit is not in question.
- The panel's claims about UEFN (for example Exit 8 being popular) and about type placement; they are models' opinions.
- Whether the tick-list can drive today's type content and sub-questions end to end. It has not been built or tested.
- The panel never saw the screens or the content library, and four of its nine answers came from two model families.
