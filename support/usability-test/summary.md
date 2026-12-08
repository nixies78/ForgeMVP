# Usability test: 5 bot creators walk the guide

Run 2026-12-07 for Edward. **Feedback only. The app was not changed.**

Five AI "testers", each with a different game idea already in their head, walked the guide from the first screen to the design document, one after another in the browser pane (each started with the site's saved data cleared, so none saw another's answers). They could only see the screen: no source, no support notes. Each wrote candid notes: [bot-1](bot-1-first-timer-story-adventure.md), [bot-2](bot-2-teen-tycoon.md), [bot-3](bot-3-verse-arena-shooter.md), [bot-4](bot-4-teacher-horror-escape-room.md), [bot-5](bot-5-party-minigames-night.md).

## The headline

**The route works and nobody got lost, but the document does not match the game in anyone's head.** Match scores: **2, 2, 2, 3, 3 out of 5** (average 2.4). Back and Change worked for all five. The problem is what the guide can say about *your* game once you've picked a type: it knows the type, not your idea.

## The five testers

| # | Persona and idea | Route | Clicks | Match | Where they got stuck |
|---|---|---|---|---|---|
| 1 | First-timer, 29: Ocarina of Time style story adventure | Only Escape Room worked, so they got an escape-room plan | n/a | **2** | No story or adventure type that works; the plan had a timer and "name the culprit", no sword combat, fairy, items that open areas, or overworld. Wrong picks on the Tone screen (two neighbouring tiles), noticed only in the document |
| 2 | Teen, 14: pizza-shop tycoon | Business / Shopkeeper | about 25 (22 screens) | **2** | Narrow art-style tiles, a "Best guess" on questions about themselves, no pizza or restaurant setting, nothing about upgrades, workers or unlocking rooms |
| 3 | Verse developer, 34: competitive 4v4 arena shooter | Team Elimination | about 25 (19 screens) | **2** | Could not say credits and buying each round, first to 7, 4v4, ranked. "Verse myself" changed nothing in the document. Experience is asked last, so an expert gets no shortcut |
| 4 | Teacher, 41: scary-not-gory school escape room for 12-year-olds | Escape Room | about 30 (28 screens) | **3** | No age, classroom, team size or 30-minute question; answering "no monster" removed the wandering shadow, yet the win line still said "or the threat catches the player" |
| 5 | Friend, 26: party night with 5 short minigames | Minigame Collection | 24 (20 screens) | **3** | The document lists none of the four minigames, no round count or length, and no "most points over all rounds" win |

## What several testers hit (ranked by how many)

| # | Problem | Bots |
|---|---|---|
| 1 | **The document says things that contradict each other or don't fit the picks.** Examples: "last one standing" and "most rounds" together; "no round matters for long" with "win the most rounds"; the art text about a closed-down mall for a pizza shop; "abandoned parks" for a theme park; prop-hunt wording in an arena shooter's characters; a win line about a monster after the monster was removed. | 5 of 5 |
| 2 | **Empty or generic sections.** Level design is an empty heading, the "who is it for" section is empty; Time available ("A weekend", "A few weeks") and Brand show up in the document but nobody was asked. | 5 of 5 |
| 3 | **Jargon the first-timers could not read:** Verse, MCP, devices, assets, HUD, "Needs custom work" with a dagger mark, "A hub with branches", "Brand template" in the breadcrumb (appears for every tester, even with no brand), "BUSINESS", "dev mode" and "admin page" in the footer. | 5 of 5 |
| 4 | **The art-style sub-screen has very narrow tiles.** Words break mid-word ("Cel-shade d toon", "Groun ded"), tags overflow. | 5 of 5 |
| 5 | **"Best guess" tags look like they apply to nearly everything,** including questions about the person (time available, experience). Testers asked "best guess by whom, and do I still have to click?". Bot 1 said the guesses ignored its earlier answers (first-person camera, a war-photo style for a fantasy adventure). | 5 of 5 |
| 6 | **Game types marked "Under maintenance: not built yet" (a wrench icon) still open and give a thin plan,** with no explanation of what that means. Nine of ten types in one list were like this. Bot 1 would have quit there. | 5 of 5 |
| 7 | **Art pictures that do not match the label or the game.** Soldiers and guns for "Fortnite look" and "Simple shapes"; a shooter as the best-guess picture for a tycoon and a party game; art-family pictures load late. | 4 (bots 2, 3, 4, 5) |
| 8 | **Layout glitches at 1457x718:** the Back button half off-screen on the Colours page; a drop-down covering the next tile or "These look right"; "These look right" moving after an option changes. | 4 (bots 1, 3, 4, 5) |
| 9 | **The questions cannot say the thing that defines the game:** story and items that open areas (1); upgrades, workers and unlocks (2); credits per round, team size, first to N (3); age, classroom, session length, "scary but not gory" (4); a list of minigames and rounds (5). | 5 of 5 |
| 10 | **No "I'm not sure" on Game logic and Assets;** experience level is asked last; the Name screen has no visible Next button (Enter works). | 3 (bots 1, 3, 4) |

## What made sense and works

- **Back kept every answer** and **Change on the document updated it correctly** (all five).
- **The first screens are quick:** category, type, camera, controls and win condition took the testers little time. About 20 screens and 25 clicks end to end; none gave up.
- **"How it plays" and "How it looks" summary cards with "These look right"** were the favourite for the expert and the quick route (bot 3).
- **The Setting screens and the overview tiles** ("A hub with branches", "1 hour plus") were liked (bot 1).
- **The device list in the document is concrete and fits the type:** Tycoon's Button, Stat Creator and Tracker fit the upgrade idea (bot 2); the expert liked the dev-literate Logic screen and real device settings (bot 3).
- **Save to this browser** worked and the saved game appeared on Home (bot 4). **Randomise** and **Chat with AI** were understandable at a glance (bot 5; not completed).

## What is missing from the questions

1. **A way to say what is unique about the game:** one free-text "In one sentence, what is your game?" that goes into the document, plus a few questions about the loop (what you earn, buy, unlock; number and length of rounds; what the minigames are).
2. **Who plays and where:** age range, group or classroom, session length, team size, solo or co-op. Only bot 4 and bot 3 reached for these, but all five wanted at least one.
3. **A story adventure path** (Zelda-like): story, companions, items that open areas, overworld. This is the same gap as in the start-questions proposal.
4. **A "points across rounds" win** for minigame collections; **an economy question** (credits per round, buy phase) for shooters and tycoons.
5. **A school, restaurant or food setting** and similar everyday places (pizza shop, school).
6. **A safety note:** "scary but not gory", flicker and strobe warnings for horror aimed at children.

## UI and design problems

Screenshots could not be saved by the browser tools the bots used, so `screens/` is empty. The bots kept route-and-screen trails in their notes instead; the numbers below point at each bot's trail.

- **Art-style detail tiles are too narrow** (bots 1 to 5: see each trail at the "Which kind of ..." step). Fix the width or the wrapping.
- **Picture mismatches** (bots 2 to 5): note that the family and style pictures were recently regenerated as shooter-style game scenes, as Edward asked. That reads well for shooter ideas and badly for a tycoon, a party game or a fantasy adventure.
- **The Back button half off-screen on Colours** (bots 3, 4, 5) at 1457x718.
- **The red "objective colour too close to ground" warning shows before anything is picked** (bot 2).
- **"Pick your own" on Colours:** the "Use these" button is easy to hit by mistake (bot 1).
- **Tone screen:** neighbouring tiles easy to mis-click (bot 1).
- **Breadcrumb and progress bar jump about; "Brand template" shows with no brand** (all five).
- **Hover-only descriptions** hide what a choice means (bot 4).
- **No confirmation after Save** or the Download buttons (bot 4).
- **Copy slips:** "a place set in a place of your own", "Devices only: Devices only." (bot 4).
- **Sign-off and download buttons are at the bottom of a long document** (bot 5).

## Fix list

### Must

1. **Make the document consistent with the picks.** Drop sentences that contradict the answers (win line, "no round matters", threat after "no monster", prop-hunt wording in other types). *Fix: a pass over the document templates so every line depends on an answer.*
2. **Drop empty sections and unasked fields** (Level design, "who is it for", Time available, Brand). *Fix: hide a section with no content; ask Time available or stop showing it.*
3. **Show what "Under maintenance" means.** *Fix: say "Coming soon: basic plan only" on the tile, and warn before opening it.* (The app has a testing switch that lets unfinished types through for now; it should be off before real users.)
4. **Add a one-line "describe your game" box** whose words appear in the document. *Fix: one text field on Name or Setting, carried to the Overview.*
5. **Fix the art-style tiles** so words do not break mid-word. *Fix: wider or fewer columns, and no letter-by-letter wrap.*

### Should

6. **Ask about the loop.** *Fix: for each reviewed type, add two or three questions about what you earn, unlock, or how many rounds.* (Tycoon, Minigame Collection, Team Elimination first.)
7. **Add who plays and where:** age range, group size, session length. *Fix: one screen with three pick-ones, next to "Who's building it".*
8. **Explain or replace jargon** (Verse, MCP, devices, assets, HUD, "Needs custom work", the dagger mark). *Fix: a one-line plain description under each, and no "Brand template" when there is no brand.*
9. **Limit "Best guess" to answers that really are a guess about the game,** not about the person. *Fix: remove it from experience, team and time; say who guessed.*
10. **Add "I'm not sure" to Game logic and Assets;** ask experience first and let an expert skip hand-holding.
11. **Add a story adventure path** (see the start-questions proposal).
12. **Make pictures match the label.** *Fix: a second, non-shooter scene for families that are not shooters, or a shared neutral scene.*
13. **Fix the layout at 1457x718:** the Back button on Colours and the drop-down covering the next tile.

### Nice

14. Move Sign off and Download to the top of the document; add Saved and Copied confirmations.
15. Add a school and a restaurant setting.
16. Add a short safety note for scary games for young players.
17. Hide staff items ("dev mode", "admin page") from the public footer.
18. Make hover descriptions visible on touch and small screens.
19. Fix the copy slips (repeated phrases).

## Caveats

- **Bots are not people.** They read the screen as text and screenshots like a model does, they click where they are told to by the page's structure, and they never get bored the way a real teenager does. Two clicks went to the wrong tile because of neighbours (Tone, Colours), which a real person may or may not repeat.
- **Same underlying model, five personas.** The scores and the overlap between them (five of five on many items) probably overstate how alike real users are. Their strongest agreements are the ones most worth trusting, but real people would also find things these did not.
- **Scores are the bots' own, on a 1 to 5 scale.** Treat 2 versus 3 as noise.
- **No screenshots were saved.** The browser tools returned images to the bots but could not write them to disk. The notes carry route trails and quoted on-screen wording instead.
- **Not covered:** phone width, 1024x768 and 1900x900, keyboard-only use, screen readers, dev mode on, the Randomise and Chat routes beyond a glance, and downloads and the PDF (they need the user's OK, so no bot clicked them).
- **Run one after another, not at once,** because the bots share one browser pane. The site's storage was cleared at the start of each run so they did not see each other's data. Bot 1's tab closing also closed the pane, so it did not reset the window to desktop; later bots did.
- **Two things on the screen are deliberate and were mistaken for faults:** the "Under maintenance" types (a testing switch lets unfinished game types through so the owner can try them), and the shooter-style art pictures (a request earlier today).
- **Cost:** five Claude Sonnet subagents, about 620,000 tokens in total. The harness does not return a price, so I cannot give an exact figure; I estimate it at a few dollars at most, inside the under-$5 limit.
