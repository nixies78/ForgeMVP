# Usability test, bot 1: first-timer story adventure

## Persona and game idea
29, hobby player, never made a game, never opened UEFN. I do not know what Verse, devices or MCP are. I want an
Ocarina of Time style story adventure: a young hero in a forest village, dungeons with puzzles, items that open new
areas, light sword combat, a big overworld, a friendly fairy companion, a quiet magical mood.
Route taken: Answer Questions. Screen size 1457x718 (the screenshots I get are small, so some "tiny" remarks may be
partly my viewing size).

## Screen trail (with think-aloud)
1. `#/home` - "Ready to make a game?" Three big cards: Answer Questions / Randomise / Chat with AI. Clear enough. A
   "How do players win?" mini-quiz is shown inside the first card, which looked like a real question to answer
   rather than a picture. I clicked "Start questions".
2. `#/category` - "What type of game do you want to make?" Six tiles: Combat, Survival & Horror, Simulation & Tycoon,
   Platforming & Movement, Puzzle & Mystery, Party & Minigames. Think-aloud: where is "Adventure" or "Story"? Nothing
   says adventure. I guessed Combat (sword), then looked.
3. `#/gametype` (Combat) - "Which one exactly?" Box Fights, Elimination, Zone Wars, Battle Royale... all shooter
   words I don't know. Only Box Fights looked normal; nine others carry a little wrench badge and the hidden text says
   "Under maintenance: not built yet". Nothing I want. I pressed Back.
4. Back to `#/category` - Back worked and Combat stayed highlighted. Good. I picked Puzzle & Mystery (dungeon puzzles).
5. `#/gametype` (Puzzle) - Only "Escape Room" is usable; the other 8 have the wrench. I'm not making an escape room, but
   it is the only choice that works. I felt railroaded and picked it anyway.
6. `#/q/narrative` - "Does it need story clues for the player?" Yes / No, with pictures. I said Yes (story).
7. `#/q/chaser` - "Is there a monster that hunts the player?" Yes / "No, just puzzles". Neither fits: I have sword fights
   with enemies, but nothing that hunts me. I said No. The word "just" made me feel I was picking the boring answer.
8. `#/camera` - "How does the camera see the player?" First person (Best guess) / Over the shoulder / Fixed camera.
   I had to point at each to read it. "Over the shoulder... the usual Fortnite view." Picked that. I disagreed with
   the Best guess and nothing explained why it was suggested.
9. `#/controls` - "How do players control it?" "Move and look" (Best guess) / "Click to move". Hover text only shows for
   "Click to move"; I couldn't tell what "Move and look" meant. Picked Move and look.
10. `#/win` - "How does a player win?" A banner suggests Escape, then three groups: Escape / Solve it / No win, goes on
    forever. I wanted "beat the final boss / finish the quest". Picked "Solve it" ("Crack the last puzzle, or name the culprit").
11. `#/shape` - "How an Escape Room usually plays": seven tiles with "USUAL" tags. First time the screen says "Escape
    Room" so loudly that I felt I had been put in the wrong game. Changed players to One player, who plays against whom
    to "On your own", world shape to "A hub with branches" (village plus dungeons - nice, this fitted), time to "1 hour plus".
    The tile row jumps in height after changing, and the "These look right" button moved up, so my first click missed.
12. `#/setting` - "Where is it set?" Ten place-type tiles, nice icons. Chose Fantasy and myth.
13. `#/setting/fantasy` - Medieval fantasy, Fairy tale, Magic school, Dragon's mountain... Picked Fairy tale
    (storybook forest, cottage, tower). Closest to a forest village. Good screen.
14. `#/tone` - "How should it feel to play?" 18 tiles in 5 rows with tiny text. Suggested: "Quiet and curious". I wanted
    "Full of wonder" but my click landed on the neighbour "Grand and serious" (tiles are tight). I did not notice until the
    final document. See Confusing.
15. `#/artfamily` - "What should it look like?" Picture tiles. "Real world" is the Best guess and has a picture of a
    ruined city with a soldier. That looks nothing like my game. Chose "Cartoon and comic".
16. `#/artstyle` (Cartoon and comic) - Four tiny narrow tiles where words break mid-word ("Cel-shade d toon",
    "Anime" with letters stacked). Tags: "NEEDS CUSTOM WORK †", "HARD IN UEFN". The footnote about "†" is long and I don't
    know what "an effect we have not tried in a test island yet" means. This looks broken. I went Back (second use of Back).
17. `#/artfamily` -> The Fortnite look -> `#/artstyle`: Bright and bold / Hand-painted / Cosy toy-box / Dark storybook,
    with "READY IN UEFN" green tags, much easier to trust. Picked Cosy toy-box.
18. `#/colours` - "Which colours?" Palette tiles. "The setting's colours" was the Best guess. I clicked the "Use these"
    button inside "Pick your own" by mistake (it is the only visible button, bottom right), and the next screen said
    "Pick your own". It also showed an odd warning: "The objective and danger colours are too close to the ground colour..."
    I went back via the Colours tile and chose "The setting's colours".
19. `#/look` - "How the game looks": 8 tiles (Art style, Colours, Light, Characters, World, Menus, HUD, Finish). Lots
    of "BEST GUESS" tags. Menus: "Built into the world" NEEDS CUSTOM WORK and HUD "Minimal - 2 shown" mean nothing to me.
    I opened Characters and World to change them:
20. `#/characters` - "Who is in the game?" Wanted a fairy. Options: Fortnite characters, Made to match the style,
    Creatures ("Animals, monsters and wildlife"), Robots, Shadows, No other characters. No fairy/companion/helper.
    Picked "Fortnite characters" (can't pick two; clicking another swapped). "BUSINESS" tag on one tile = unexplained.
21. `#/buildworld` - "What is the world built from?" "Simple shapes - Blockout look: boxes, ramps..." (the Best guess;
    jargon, and it would look ugly). "Fab or Quixel kits", "meshes", "prefabs" = jargon. Picked "Fortnite pieces".
22. `#/name` - "Name your game." Ideas: Big Bad Woof (silly), Thistledown, Tower of Thorns - fun. I typed "Leaf and the Lost
    Lantern" and pressed Enter; no button was visible for "Next" except "Skip, name it later", so I only moved on because I
    guessed Enter.
23. `#/experience` - "What's your experience level with UEFN?" Complete beginner was already ticked and I had to click it to move on.
24. `#/team` - "Who is building it?" Just me.
25. `#/logic` - "How do you want to program the game logic?" Devices only / Verse myself / MCP helps me / AI writes it / AI
    and my own code. Jargon wall: "Devices", "Verse", "MCP". No "I'm not sure". Took the Best guess.
26. `#/assets` - "How do you want to create the assets?" Fortnite and Epic / Buy or import / ... Took the Best guess.
27. `#/signoff` - The design document. Top box shows name, who is building, "Time available", Game logic, Assets as dropdowns,
    then a list of my answers each with a "Change" button, then a very long document in six numbered sections, ending in sign-off
    buttons (Sign off, Download a draft (PDF), Download the one-page brief, Save to this browser).
28. Change on Tone (`#/tone`) - I used "Change" next to Tone. It took me to the tone screen with my old choice highlighted
    and, after I clicked (and again hit a neighbour: "Feel like a hero"), it dropped me straight back at the top of the
    document. That round trip was quick and good. The document text updated.

## Confusing
- No adventure/story/RPG category anywhere. "Combat" and "Puzzle & Mystery" were both a stretch, and then nearly
  everything inside them is greyed "Under maintenance: not built yet". I ended up designing an Escape Room, which I do not want.
- The wrench icon has no on-screen explanation until you read text I could only find by reading the page. The tiles look clickable.
- "Is there a monster that hunts the player?" - leading and too specific. "Yes" / "No, just puzzles" are not the real choices.
- "Best guess" and "Usual" tags are based on Escape Room, not on what I said earlier (it suggested First person camera,
  Real world look with a war photo, Simple shapes, and "Escape before time runs out" even though I picked Fairy tale
  and quiet). The "Best guess" for the camera and art style felt like it was for a different person.
- Tone (18 tiles) is too many tiny items. I clicked the wrong neighbour twice and never got a "you picked X" confirmation until later.
- Jargon: Verse, MCP, devices, assets, blockout, prefabs, meshes, Fab/Quixel, HUD, "Brand template" (shown in the breadcrumb,
  I never chose anything called that), "BUSINESS", "NEEDS CUSTOM WORK", "HARD IN UEFN", "†".
- "Who plays against whom: Together against the game" with "One player" is contradictory; "On your own" and "One player" repeat.
- Breadcrumb changes oddly: it drops "Puzzle & Mystery" later, and shows "Brand template" sometimes.

## Made sense / worked
- Home screen with three routes; big cards.
- Back worked every time and kept my earlier answers. "Change game type" / "Change category" links on the question screens.
- The "How an X usually plays" overview (seven tiles) is a good idea: I could correct players, world shape and session
  length in two clicks. "A hub with branches" and "1 hour plus" matched my idea well.
- Setting -> Fairy tale: great pictures, good short descriptions, matched my idea.
- Name ideas screen is fun.
- Final document looks professional, with palette swatches, typefaces, pacing, key locations, risks. The tone ("Quiet and curious"
  type of language) and the key locations (cottage, tower, mushroom ring, bridge) feel like a storybook forest. Nice.
- "Change" next to each answer on the document, and the document updating live.
- Progress bar and "Step 1 of 3".

## Could not express / missing from the questions
- Story adventure / action-adventure / RPG as a type of game. Overworld exploring, a dungeon, a boss.
- Items that unlock new areas (key items / gating), the heart of the genre. The document never mentions them.
- Light sword combat, enemies, health. The monster question is the only combat question and it is about "hunters".
- A companion character (fairy). Characters offers only Fortnite characters / creatures / robots / shadows.
- A win condition like "beat the final boss" or "finish the quest". Only Escape / Solve it / No win. (No lose, either;
  my game has no timer.)
- Story structure: chapters, quests, villagers who give you jobs, dialogue, a save point.
- "A big overworld" - world shape had "A hub with branches", which was close but not quite.
- "I'm not sure" on game logic and assets (I had to take the Best guess).
- Combining two tones or two characters (single select).

## UI and design problems
- Art style second step (Cartoon and comic etc.): tiles are too narrow, words wrap mid-word ("Cel-shade d toon"), tags
  stack and overflow the small card; looks broken. Fortnite look sub-step does the same but is a bit cleaner.
- Tone screen: 18 small tiles, tight spacing, my clicks hit neighbours; the description appears far below the grid.
  The suggestion banner and the row of "Use this" help, but the wrong click was too easy.
- Camera / Controls / Win / Characters: the explanation line only appears when pointing at a tile (hover), not for
  "Move and look" until you point; the instruction "Point at one to read what it means" is not obvious on a phone/touch.
- "Best guess" and "Usual" tags are small and blue; the big "Best guess for Escape Room" banner on Win/Tone/Art style/World
  screens is clear, but the guesses did not take into account my earlier choices.
- Pictures that don't match: "Real world" shows a ruined street with a soldier; "Simple shapes" shows a shooter in a desert;
  these art-family photos all look like shooters (and a kart racer for "Made by hand"). Not what I expect from "cosy" or "story".
- Colours screen: "Use these" lives in the "Pick your own" tile, so it looks like a confirm button for the whole page. Easy to
  click by mistake. The scary warning about "objective and danger colours" appeared even though I had not edited colours.
- "How the game looks" overview: 8 tiles, mixed "BEST GUESS" badges all over; the "Go through each one" vs "These look right"
  buttons are ok but I did not know which was needed.
- Name screen has no visible "Next"; Enter is the only way besides picking an idea or skipping.
- Experience level is pre-selected, so it looks done; must click it to continue.
- Document: very long single page; the top box with dropdowns and the list of Change buttons are fine, but the document
  itself is a wall of text. "Rewrite the hook" etc. buttons are not explained. Empty open questions ("Who is it for...")
  look unfinished. Sign-off area is at the very bottom with no jump link.
- Tab/window reflow when options change (button moved up by ~14px after choosing) made a click miss.
- The footer ("Guide data loaded... Dev mode off / Go to admin page") appears on some screens and is confusing for a normal user.

## How the final document matched my idea: score 2 out of 5
Right: solo player, hub with branches, 1 hour plus, over-the-shoulder camera, fairy-tale forest setting, cosy toy-box look,
colours (moss green, bark brown, lantern amber), key locations (cottage, tower, bridge), story clues = yes, Devices only.
Wrong or missing:
- It is an Escape Room: "Players are locked in... escape before time runs out", core loop "Locked In / Search For Clues /
  Solve Puzzles / Unlock The Next Room", LOSE = "Time runs out", "The timer ticks louder near the end". My game has no timer.
- Pillar says "Talk it through. No player holds the whole answer" even though I said one player; contradicts "On your own".
- "Wolf grey: The threat... appears only when the timer reaches its last stretch" - I said no monster that hunts me.
- Win says "Crack the last puzzle, or name the culprit" (detective wording, not a hero's quest).
- No sword combat, no enemies, no items that open new areas, no fairy companion, no overworld, no dungeon structure.
- Tone line ended as "Feel like a hero" because of my click (not what the document should say for "quiet, magical"), plus the
  art direction first said "vast, heavy, solemn" when I accidentally had Grand and serious. The text did update after Change.
- "Brand: Original game" in the list: I never saw a Brand question.
- "Where does it sit among the islands... how will it make money" is left as an open box: business wording I don't understand.
It reads like a polished escape-room plan with a forest skin, not like Ocarina of Time.

## Would I finish / use it again?
I finished because I was testing. As a real first-timer I would have quit at the "Under maintenance" game type screens (step 3 to 5),
or at least felt it was not for my game. I would try it again once there is a Story / Adventure type, mostly because the
look and setting questions are enjoyable and the document looks professional. I would not trust the "Best guess" tags.

## Top 5 things I would fix
1. Add a Story Adventure / Action-Adventure (RPG-ish) game type, and do not show greyed "Under maintenance" types as normal tiles
   (hide them, or label "Coming soon" in plain words on the tile).
2. Make the "Best guess"/"Usual" and the document use my earlier answers (solo, no timer, no monster, quiet tone), and remove
   escape-room-only wording (timer, locked in, "Talk it through", "name the culprit") when it doesn't apply. Ask for win and lose
   in my own terms ("beat the boss", "finish the quest", "no lose").
3. Fix the narrow art-style tiles (broken word wrapping) and give the Tone screen bigger tiles plus a visible "You picked X, Next"
   confirm; add confirmation on every pick or an undo, because adjacent tiles are too easy to mis-click.
4. Remove jargon on screen or explain it in a sentence: Verse, MCP, devices, assets, blockout, prefabs, meshes, HUD, "Brand
   template", "BUSINESS", "NEEDS CUSTOM WORK", "†". Add "I'm not sure" to Game logic and Assets.
5. Let me say what is in my game: companion character, enemies and light combat, key items that unlock areas, big overworld.
   Allow more than one character choice, and replace the war-photo art-family pictures with ones that look like friendly games.
