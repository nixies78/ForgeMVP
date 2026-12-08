# Usability test, bot 4: teacher, horror escape room

## Persona and game idea

41, secondary-school teacher, runs a computing club. Two afternoons of UEFN, has placed devices, no Verse. Patient, reads the text, worries about age-suitability and classroom use.

Game in my head: a spooky (not gory) escape room for a class of 12-year-olds in small teams. An abandoned school at night. Find clues and codes, solve 4 puzzles. A shadow wanders and makes the lights flicker (it does not chase or hurt anyone). Escape before time runs out. No weapons. One 30-minute lesson.

Route: Answer Questions. Window 1457x718, fresh storage. About 28 screens and about 30 clicks from first screen to document (one Back, two "change" detours, one Change on the final document).

## Screen trail and think-aloud

1. `#/` Home, "Ready to make a game?". Three cards: Answer Questions, Randomise, Chat with AI. I clicked "Start questions". The Answer Questions card has a little "How do players win? A/B/C" picture. It looks like a real question and I wasn't sure if it was a quiz I had to answer. "Pick how you'd like to design it, or scroll down to pick up where you left off" made no sense to me on my first visit.
2. `#/category` "What type of game do you want to make?" Six tiles. My idea sits between "Survival & Horror" and "Puzzle & Mystery". I read the small descriptions ("Stay alive against enemies..." vs "Progress by solving clues..."). Mine is mostly puzzles, so I picked Puzzle & Mystery. I was a bit unsure; a teacher might well go to Horror because the word is in my head. "Only researched game types are shown... Turn on dev mode to see all 97" is meaningless to me.
3. `#/gametype` "Which one exactly?" Escape Room is the first one and clearly mine. Seven other tiles have a small spanner icon, and the text only says "Under maintenance: not built yet". I only found that out by reading the text. The spanner icon alone looks like "settings" and doesn't say "unavailable". It's good that Escape Room is first.
4. `#/q/narrative` "Does it need story clues for the player?" Yes / No, with pictures. "Story clues" is slightly odd. I mean codes and clues to solve puzzles, which isn't quite story. Picked Yes.
5. `#/q/chaser` "Is there a monster that hunts the player?" Hesitated a lot. My shadow wanders and flickers the lights, but it doesn't "hunt". The only options were Yes (a spiky monster picture, the sort I'd want to check for 12-year-olds) and "No, just puzzles". I wanted "a presence that is spooky but harmless". I pressed Back here on purpose.
6. Back to `#/q/narrative`. My answer was remembered and a "Next" button appeared. Good. Went Next, then chose Yes for the monster because "a shadow" is nearer to that than to "just puzzles".
7. `#/camera` "How does the camera see the player?" First person is marked BEST GUESS. Over the shoulder is "the usual Fortnite view", which my class know. The explanations only show when the mouse points at a tile, which I'd miss on a touch screen. I picked Over the shoulder so teammates can see each other, and it didn't feel wrong.
8. `#/controls` "How do players control it?" Move and look (Best guess) or Click to move. Easy. The breadcrumb quietly changed: "Puzzle & Mystery" disappeared from it.
9. `#/win` "How does a player win?" A banner says "Best guess for Escape Room: Escape" with a "Use this" button. Clear. I used it.
10. `#/shape` "How an Escape Room usually plays". A summary of seven choices with "USUAL" tags: Together against the game, 2-4 players, Rooms and corridors, 15-45 minutes, and my three picks. I really liked this. I clicked "How many players" and a drop-down showed (One player... 20-50 players). It covers part of the "World" tile. I chose 10-20 because I have a class of 12. After I changed it the "USUAL" tag vanished. Fine, but there is no way to see what the usual one was or to undo it. There is no "teams" idea: I can't say "12 kids in teams of 3-4". "Session: 15-45 minutes" included my 30 minutes, which was nice. Clicked "These look right".
11. `#/setting` "Where is it set?" Ten category tiles with small pictures. "Spooky: Haunted, dark and abandoned places" is mine. Breadcrumb now reads "Escape Room > Brand template" and I don't know what a "brand template" is. That is jargon.
12. `#/setting/spooky` Eight places: Haunted house, Graveyard, Vampire castle, Zombie town, Dark forest, Abandoned fairground, Endless corridors, Wasteland. No school. Vampire castle, Zombie town and Wasteland worry me for age. I went "All kinds of place" and chose "Describe your own".
13. Back on `#/setting`, a text box appeared at the bottom of the grid ("For example: a floating market above the clouds") with a "Use this" button. The page scrolled a little and it wasn't obvious that I had to look down. I typed "an abandoned secondary school at night" and pressed Enter. That worked.
14. `#/tone` "How should it feel to play?" 19 moods in 5 groups with a "Usual: Quiet and curious" banner. This is a lot to read, but the one-line explanations are good. I picked "Slow and creeping" ("small wrong details pile up slowly, never a single scare"), which is exactly spooky-not-gory. There is nothing about "scary but safe for 12-year-olds" or a PG-style rating. "Better with friends" is also close to my idea but I could only pick one.
15. `#/artfamily` "What should it look like?" Eight pictures. Fortnite look was Best guess. The "Real world" picture is a soldier with a gun, and "Cartoon and comic" and "Fortnite look" show characters with guns. As a teacher with a "no weapons" game, I did not like seeing weapons in the examples. "Retro 3D" shows a monster in fog. I picked the Fortnite look.
16. `#/artstyle` "Which kind of the Fortnite look?" Four pictures with tags: Bright and bold (Ready in UEFN), Hand-painted (Needs custom work), Cosy toy-box (Ready), Dark storybook (Ready, Best guess). Two pictures were blank for a second and then loaded. Dark storybook fits. Small print at the bottom says "† means it depends on an effect we have not tried in a test island yet." I only saw the † mark on later screens; the small print is far from where it applies.
17. `#/colours` "Which colours?" Eleven palettes. An orange-ish message at the bottom: "The objective colour is too close to the ground colour, so players may not see it." It appeared while I was pointing at one tile, but it looked like a general error. I picked "Dark with one glow", which suits flickering lights.
18. `#/look` "How the game looks". Eight tiles with Best guess tags on most. I was glad to see a summary instead of eight questions. But "Characters: No other characters" contradicts my "Yes, a monster" answer. I clicked it to fix it.
19. `#/characters` "Who is in the game, and what do they look like?" Two rows. "Players keep their own Fortnite outfit" was Best guess. I picked "Different look per role or team" (teams) and "Shadows and silhouettes" (my wandering shadow). Both showed selected and I pressed Done. "Custom player character for everyone" is tagged BUSINESS, which I don't understand.
20. `#/look` again. Characters updated to "Shadows and silhouettes, Players: Different look per role or team". Finish was "Gritty film" (Best guess). "Gritty" worried me for 12-year-olds, so I clicked it.
21. `#/finish` "What finish should the picture have?" Nine options. Picked "Soft glow" and went back to `#/look`.
22. `#/look` then "These look right".
23. `#/name` "Name your game". Suggestions: "Abandoned Secondary School Hijinks" (silly, it picked up my place text!), "Common Ground", "The Final Hour". I typed my own: "Lights Out at Ashworth School". "Common Ground" has nothing to do with a horror escape room.
24. `#/experience` "What's your experience level with UEFN?" Complete beginner is pre-selected. I'm "Some experience". Small print: "For now only Complete beginner changes the walkthrough; the other levels take the same, shorter route." So my answer barely matters. Odd to ask.
25. `#/team` "Who is building it?" Just me / Two or three / Four or more. Picked Just me. It doesn't ask who will PLAY.
26. `#/logic` "How do you want to program the game logic?" Devices only / Verse myself / "MCP helps me" / AI writes it / AI and my own code. "MCP" is jargon. The Devices only text reads "Devices only: Devices only. You wire up..." which is a copy glitch. Picked Devices only.
27. `#/assets` "How do you want to create the assets?" Fortnite and Epic (best guess)... fine, picked it.
28. `#/signoff` The design document. Top: editable form (Game name, Who is building it, Time available "Best guess: A few weeks", Game logic, Assets) and a list of my answers, each with a Change button. Below: a long document with 6 sections (Summary, Art direction, Level design, Rules and player experience, Systems and audio, Scope and risks), then the Sign-off block.
29. Change test: I clicked Change on "Is there a monster that hunts the player?", picked "No, just puzzles", and it jumped straight back to the document. That was smooth. But the document changed oddly (see below).
30. Save to this browser: the button changed to "Save changes" with no clear "saved" message. I went to Home and under YOUR GAMES it listed "Lights Out at Ashworth School ... saved 7 Dec 2026" with Open, Rename, Delete. It worked, but I only knew it worked because I went and checked.
31. I did NOT click "Download a draft (PDF)" or "Download the one-page brief" (I don't download files without permission) and I did not sign off (it asks for a name). I understood them from the labels: PDF is the whole document and "one-page brief" is a short version. I could not tell what the one-page brief would contain. There is no Share link, no email and no print option.

## Confusing

- "Is there a monster that hunts the player?" My shadow is not a hunter. The Yes picture is a spiky monster.
- "Brand template" in the breadcrumb, "BUSINESS" tag on a character tile, "MCP helps me", "Needs custom work", "Ready in UEFN" and the dagger mark. A teacher doesn't know what these mean.
- Camera, Controls, Win and Setting explanations only appear on hover. On a school touch-screen they would not be seen.
- Home page card pictures ("How do players win? A B C") look like a real question.
- "Time available: A few weeks" with a Best guess tag. I never answered it. It means how long I take to build it, but the label doesn't say so. I assumed it was the lesson length.
- The warning about objective colour being too close to the ground colour appears under the colour grid without saying which palette it is about.
- The experience question says my answer mostly changes nothing.
- The document says "or the threat catches the player" in Win even after I picked "No monster".
- The "Win" text in Rules says "The match lasts as long as the session length chosen (15-45 minutes)". I wanted 30. I couldn't pick one number.

## Made sense / worked

- Starting from Escape Room: the first few screens were clear and fast.
- Back keeps my answer and shows a Next button.
- The "How an Escape Room usually plays" summary with USUAL tags is the best screen. I could see everything at once and change one thing.
- "Describe your own" for the setting worked and the text was used (document title line, name suggestion).
- "Slow and creeping" tone and "Shadows and silhouettes" character were exactly what I wanted.
- "Different look per role or team" for teams.
- The Change button on the document takes me to that one question and straight back.
- The final document is detailed and useful: core loop, pillars, pacing, first 60 seconds, risks ("Stuck with no hint", "Puzzles skipped entirely"). Hint advice is very relevant for a class.
- Colour palette with hex values and what each colour is for.
- The game is saved on the Home page with Open, Rename, Delete.

## Could not express / missing from the questions

- Age rating or age group ("12-year-olds", "scary but not gory", "no violence or weapons"). The tool never asks and the document never mentions it.
- Classroom use: a class of 12 in teams of 3-4, a teacher who supervises, a fixed 30-minute lesson, a shared screen.
- Team size and the number of teams. The players choices are only counts (up to 20-50).
- Session length of exactly 30 minutes (only ranges).
- Number of puzzles (4), and types of puzzle (codes, locks, find the clue). The document gives a generic loop with no count.
- A harmless wandering "shadow" that only makes lights flicker. The document dropped my Opposition devices from 4 to 1 when I said "no monster", and the flicker idea only appears under Light (Customizable Lights) as candle flicker, not tied to a wandering shadow.
- Who plays and where (a class using school PCs). It only asks who is building it.
- Accessibility (flicker and photosensitivity for some pupils, dark screens, colour-blind pupils). The "flickering lights" is exactly the thing I'd want a warning about, and there is none.
- Setting list had no school. I had to use "Describe your own". Sub-list of Spooky has Vampire castle, Zombie town and Wasteland, which I wouldn't want for this age group.
- "Lose": my game is "time runs out"; fine, but I could not choose "no lose, just time pressure".

## UI and design problems

- Viewport 1457x718 is short: the Back button and some small print were close to or below the fold on the art style and colour screens.
- Tile sizes jump between screens (tiny tiles on Camera and Controls, huge ones on Tone and Colours). Camera, Controls and Win screens look half empty on the right side.
- Text under the tiles is small; the explanation text on hover is small and grey. Descriptions on the Setting tiles are tiny.
- The players drop-down covers the "Shape of the world" tile.
- Some art-style pictures load late and show blank for a second.
- Pictures that clash with my game: weapons and soldier in the art family pictures, a spiky monster for "Yes" on the monster question.
- "Best guess" and "Usual" tags are good, but "Best guess" is on almost everything on the "How the game looks" screen and so loses meaning. The tag disappears once I change something, so I can't tell my picks from the defaults.
- Breadcrumb changes between screens (sometimes with "Puzzle & Mystery", sometimes without), and it truncates ("Part 1 . How it plays . Questi...").
- Progress bar jumps from 28% to 38% to 60% and I didn't know how many screens were left. The "Step 1 of 3" label is only on the first two screens, then "About you 1 of 4".
- The document top form is cut off at "Lights Out at Ashworth Scho" (name field too narrow).
- The document is very long (6 sections) and dense. Image prompt, typefaces, inspirations: I wouldn't use these, and some are jargon.
- Texts with wording errors: "Over-the-shoulder view of a place set in a place of your own" in the IMAGE PROMPT, "A place of the creator's own, not on the list" in Art direction (it ignored my wording), "Devices only: Devices only."
- Save to this browser has no confirmation message. The Download buttons say what they get but not what happens (does a file download? where?).
- Questions in the document ("Who is it for, and why will they come back?", "Where does it sit among the islands... how will it make money?") are open boxes that look unfinished for a school project.

## How the final document matched my idea: 3 out of 5

Good: Escape Room, an abandoned school at night, slow creeping tension, shadows, teams, lights low, timer and hints, minimal HUD, no weapons. Pillars "Talk it through" and "Better together" suit a class very well.

Wrong or missing: no age-suitability or classroom notes at all. The wandering shadow that flickers lights is not in the document (and "No monster" removed the opposition). The Win line still mentions "the threat catches the player". Players are "Together against the game, 10-20 players" with no team split. There is no mention of 4 puzzles. "15-45 minutes" rather than 30. A "Money" question. Flicker safety for pupils is not mentioned.

## Would I finish / use it again?

I finished, because it was quick and the summary screens were friendly. I'd use it again for a first draft of the idea and as a checklist (the pacing and risks are good). I wouldn't trust it as a lesson plan or hand it to a head teacher, because of the missing age and safety points, and I would not know what to do next with the Download one-page brief (I'd want a teacher-friendly page).

## Top 5 things I would fix

1. Ask for age group and "scary level" (and show a classroom/lesson option: class size, teams, lesson length) and carry them into the document with a short safety note (photosensitivity, age rating).
2. Make the monster question about a "threat": "A chaser that can catch you / A wandering presence that never catches you / No threat". Keep the document consistent afterwards (Win/Lose text and the opposition devices).
3. Remove jargon and visible dev words: "Brand template", "BUSINESS", "MCP helps me", "Needs custom work/Ready in UEFN", the dagger. Show explanations without needing to hover.
4. Add a school/classroom setting and offer age-friendlier options under Spooky; review art-style pictures that show soldiers, guns and monsters.
5. Give feedback when saving ("Saved. You can find it on Home under Your games"), and make Download/Share clearer (what file, what's in it, plus a Share link or Print version). Also fix text glitches ("a place set in a place of your own", "Devices only: Devices only") and use the typed setting properly in the document.
