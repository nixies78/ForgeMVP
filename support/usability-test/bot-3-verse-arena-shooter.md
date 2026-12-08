# Usability test, bot 3: Verse programmer arena shooter

## Persona and game idea

34, professional developer, several UEFN islands shipped, writes Verse daily. Efficient, a bit sceptical, hates hand-holding.

My game: competitive 4v4 arena shooter. Small symmetrical map, round-based, first to 7 round wins. Weapons bought each round with credits earned in the round. Ranked ladder later. Minimal HUD, realistic-but-stylised look, serious/tense tone. I write the game logic in Verse myself.

Route: "Answer Questions". Window 1457x718, storage cleared first. About 19 distinct screens and roughly 25 clicks to reach the document.

## Screen trail with think-aloud

1. `#/home` "Ready to make a game?" Three big cards: Answer Questions / Randomise / Chat with AI. Clear enough. The "How do players win?" mini-demo on the first card is a nice touch. I clicked "Start questions". Slightly odd that the card has a separate "Start questions" control inside it (I had to find the exact bit to click).
2. `#/category` "What type of game do you want to make?" (step 1 of 3). Six tiles. I took Combat. Fine. There is a "Turn on dev mode to see all 97" line, which is vague: 97 what?
3. `#/gametype` "Which one exactly?" Ten Combat types. The ones I want (Team Elimination, Objective Shooter) have a small wrench icon and their descriptions say "Under maintenance: not built yet". Only Box Fights has no wrench. That is a bad moment: I am 3 clicks in and told the thing I need is "not built". I clicked Team Elimination anyway and it let me through, so the warning is misleading, or the screen reader text is leaking. The visible wrench has no label. I could not tell if I was getting a half-baked result.
4. `#/q/loadout` "How do players get their weapons?" (question 1 of 3). Two choices: Fixed loadout / Scavenge from the map. My game is neither: it is a buy phase with credits each round. I picked Fixed loadout as the nearest. No "I'm not sure" or "Something else" here, unlike later screens.
5. `#/q/respawns` "What happens when a player is eliminated?" Respawns allowed / Out for the round. Easy, picked Out for the round. Good fit.
6. `#/q/zone` "How does the play area work?" Fixed boundary / Shrinking zone. Hit Back here on purpose. Back worked, took me to the previous question with my answer kept and ticked, and a "Next" button appeared. Good. Clicked Next, then Fixed boundary.
7. `#/camera` "How does the camera see the player?" First person / Over the shoulder (BEST GUESS) / Top-down / Isometric. I picked First person. The "Best guess" tag on Over the shoulder was reasonable for Fortnite but wrong for a tac shooter. It never says "third person" anywhere. The blurb explains each when pointed at. Fine and quick.
8. `#/win` "How does a player win?" A big "Best guess for Team Elimination: Last one standing / Use this" bar, then groups "Beat the others" and "Something else". I picked "Win the most rounds" ("Short rounds, best of a series."). Close enough, but nothing lets me say "first to 7".
9. `#/shape` "How a Team Elimination might play". Seven tiles in a row (who vs whom, player count, world shape, session length, camera, controls, win), each with a Best guess tag. This is the best screen in the tool for an expert: one glance, change only what is wrong. I opened "5-10 players" (dropdown: One player, 2-4, 5-10, 10-20, 20-50). My 8 fits in 5-10 but I could not say "4v4". I opened Controls: the only option was "Move and look", which is not a choice at all, and the little popup overlapped the "These look right" button. Clicked "These look right".
10. `#/setting` "Where is it set?" (Part 2, How it looks). Eleven categories with a picture and a one-liner each. The breadcrumb now reads "Home > Team Elimination > Brand template > Part 2 ..." where "Brand template" means nothing to me and I never chose it. I picked Modern day.
11. `#/setting/modern-day` Nine places. No warehouse, bunker, rooftop or "industrial arena" here. I took Office tower (stacked identical floors is a decent symmetrical map idea).
12. `#/tone` "How should it feel to play?" A Best guess bar (Brutal but fair) plus 5 mood groups. "Sweaty and competitive" is exactly mine, and "Tense, then sudden" is also mine, but I can only pick one. I picked Sweaty and competitive. Wording is fine, a bit gamer-brochure.
13. `#/artfamily` "What should it look like?" Pictures loaded late, so for a second I saw empty dark tiles. When they loaded, some did not match their label: "Made by hand" shows a cartoon go-kart racer, "Simple shapes" shows a soldier on an orange sunset (looks nothing like low-poly or minimal). I picked Real world.
14. `#/artstyle` "Which kind of 'Real world'?" Three tiny tiles, text breaks mid-word ("Photo real", "Groun ded", "Cine matic"), each with a yellow "NEEDS CUSTOM WORK" tag. Tiles are far smaller than on the previous screen, so it looks broken. "Needs custom work" is vague for a dev: what work? The help line says "Hard ones can still be picked: the design document says what you would get", which is reassuring. A dagger symbol is mentioned but I never saw one. I picked Grounded (nearest to "realistic-but-stylised").
15. `#/colours` "Which colours?" Nine palette presets plus "Pick your own". The six roles are ground, structure, light, signal, objective, danger. There is no team A / team B colour, which matters a lot in 4v4. A red warning sat at the bottom before I chose anything ("The danger colour is too close to the ground colour...") and the Back button was half cut off below the fold at this window height. I picked Cold and clean.
16. `#/look` "How the game looks" summary of eight tiles (art style, colours, light, characters, world, menus, HUD, finish) with Best guess / Ready in UEFN tags and two buttons: "Go through each one" and "These look right". Great for speed. I changed Light (Bright midday was wrong for tense) to Overcast. Choosing Overcast bounced me straight back to the summary. Good. Note it also showed fog options on the light screen with UEFN detail ("Day Sequence fixed at night, sunlight off, skylight low"). That is the first text that talked to me like a UEFN person.
17. `#/characters` "Who is in the game, and what do they look like?" Two rows. I picked "Different look per role or team" (what I want, team outfits) and "No other characters". Then "Done". Fine.
18. `#/name` "Name your game". Typed "Hard Line", Enter. Suggestions are "Elevator Music" (silly), "Corporate Team Elimination" (serious), "The Hundredth Floor" (epic). Jokey and tied to my chosen setting. Cute, harmless. "Skip, name it later" exists, good.
19. `#/experience` "What's your experience level with UEFN?" This is asked at the very END (about you, 1 of 4), after I had answered everything. Complete beginner is preselected. I picked Expert. Small print: "For now only Complete beginner changes the walkthrough; the other levels take the same, shorter route." So choosing Expert did nothing visible to the questions I had already been through, and all the earlier screens were the same beginner wording. Asking this first would let experts skip.
20. `#/team` "Who is building it?" Just me / Two or three / Four or more. Fine, Just me.
21. `#/logic` "How do you want to program the game logic?" Devices only / Verse myself (BEST GUESS) / MCP helps me / AI writes it / AI and my own code. Good, clear and dev-literate. Verse myself was already guessed, which was a little bit magic (from Expert?).
22. `#/assets` "How do you want to create the assets?" Fortnite and Epic / Buy or import / Fortnite plus bought / AI creates them / AI and Fortnite mix. I picked Fortnite plus bought.
23. `#/signoff` Design document "Hard Line". Edit panel at the top (name, who is building, time available, game logic, assets as dropdowns) and a "Change" button next to every answer. Then the document in six numbered sections plus sign-off.
    - Used Change on "How do players get their weapons?": it took me back to that question with my answer ticked ("3 answers given - 0 questions left") and a Next button; Next returned me to the document. Worked fine.
    - Used Change on Tone (Sweaty -> Tense, then sudden): back on the doc the art direction paragraph was rewritten ("Mostly dark, lit in small pools with deep gloom...") and the Light line silently changed to "Overcast, light fog". My Overcast/no fog choice was overridden without telling me, and "Overcast" light (flat grey) now sits beside a paragraph about deep gloom pools. They contradict each other.
    - The "Want another? Try ..." title suggestion line changes after every edit ("Stapler Stampede" after the tone change). Mildly funny, not useful.

## Confusing

- "Under maintenance: not built yet" on the exact game type I needed, yet it lets you through. I did not know if I was getting generic content.
- "Brand template" in the breadcrumb, and "Brand: Original game" in the document. I never answered a brand question.
- "Needs custom work" / "Ready in UEFN" / "Best guess" / "Usual": "Best guess" appears on nearly every tile in the summaries, which dilutes it. When almost everything is a best guess, it tells me nothing. I did not see a "Usual" tag at all in this run.
- Controls only has one option, so the tile suggests I can change something I cannot.
- "Time available: A weekend (best guess)" in the doc. A pro doing a ranked shooter does not have a weekend. Where did that guess come from? Why is it not on a screen of its own?
- Whole numbers: 5-10 players is a range, not a team format.

## Made sense / worked

- Back keeps answers and the Next button appears. Change returns to the doc cleanly.
- The two summary screens ("How a Team Elimination might play" and "How the game looks") with "These look right" are the right shape for an expert. That is my fast route.
- Question wording on loadout, respawn, play area, camera and win is short and direct.
- The tone list is rich and the "Sweaty and competitive" option is spot on.
- Logic screen speaks dev language. Light screen shows real UEFN specifics.
- Device list in the doc gives concrete device settings (Round Settings "Last Standing Wins", End Game wiring advice, Team Settings "Respawn Type: Wave"), which are actually useful.
- Progress bar and "Step X of Y" labels are clear.

## Could not express / missing from the questions

- Economy: credits earned per round and bought loadouts. "Fixed loadout" vs "Scavenge" has no third option like "Choose or buy at a round start". This is core to my game.
- Round structure: first to 7, best-of, round timer, side swaps, warmup/buy phase, overtime. Win only offers "Win the most rounds".
- Team size: 4v4 exactly; symmetrical map; two-sided objectives; spectate after death.
- Ranked ladder / matchmaking / persistent stats. Nothing about saved progression or leaderboards.
- Weapon design and TTK, hit registration, damage model, recoil. Nothing on guns at all beyond fixed vs scavenge.
- "Minimal HUD": the HUD step came as a best guess with 6 elements shown; I never got to pick it. Mostly fine.
- Team colours (blue vs orange) in the palette.
- Verse: I said "Verse myself" and the document does not change at all: no Verse section, no list of what is Verse vs device, no mention of Round / Score managers I would script.
- Camera: no "third person shoulder swap" or "first person hands only" nuance; fine, but "First person" came with "Move and look" only and no mention of aim, shoot, reload, buy menu.

## UI and design problems

- Art style family tiles load late: blank dark tiles for about a second.
- Several picture mismatches (Made by hand shows a kart racer; Simple shapes shows a soldier at sunset).
- Art style sub-screen: tiny tiles, mid-word breaks ("Photo/real", "Groun/ded", "Cine/matic"), and the tags are bigger than the pictures.
- Colours screen: Back button cut off below the fold; red warning visible before I chose anything; hard to see which preset is selected.
- Controls dropdown popup overlaps the "These look right" button on the shape screen.
- Experience level asked last, defaults to Complete beginner.
- Breadcrumb "Brand template" and truncated crumbs ("Part 1 · How it plays · Questi...") look sloppy.
- Sticky header at 718px high eats a lot of the screen on the document; in the document the sticky breadcrumb overlaps content while scrolling.
- Text size is small in the device list and the "Point at one to read what it means" hint. On hover-only help, which a keyboard user cannot get easily.
- The Feedback tab on the right edge sits on top of content at this width.
- The document top block (a form with dropdowns) is cramped, and the document is very long to scroll. Systems group is collapsed by default, so the interesting part is hidden.

## How the final document matched my idea: score 2 of 5

What was right: first person, out for the round, teams, fixed boundary, office tower setting, sweaty/tense tone, realistic grounded look, a decent colour palette and art direction paragraph, a useful device list.

What was wrong or missing:
- Section 01 Core loop says "Spawn With Your Team / Find Weapons / Fight The Other Team / Hold Map Control". I never said anything about finding weapons. It is a buy phase game, and there is no map control.
- WIN says "Your team is the last one standing", but section 04 says "Win the most rounds in a best-of series". Two different win conditions in one document. LOSE says "Your team gets wiped" which is a round loss, not a match loss.
- The summary line is generic: "Squad vs. squad combat - teams fight until one side is wiped or hits the score target."
- Section 03 Level design is an empty heading. Section 02 text leaked prop-hunt wording ("for example hiders or the infected").
- "Who is it for, and why will they come back?" and "Where does it sit among the islands people already play, and how will it make money" are blank prompts with no help for me.
- Time available "A weekend" is a made-up default.
- Art direction contradicts light (see tone change above).
- No Verse content, no economy device (credits / vending / item granter) in the 8 devices, no timer, no first-to-7 scoring spec beyond Score Manager generic text.
- No number of rounds, no map symmetry guidance.

## Would I finish / use it again?

I finished, but only because I was testing. As an expert I would use it once to quickly produce a one-page brief for a team, not for design thinking. I would not use it again for this game until it can express a buy-phase economy, round scoring and Verse ownership. The fast summary screens are good. The beginner hand-holding, the mismatch between what I said and what the document says, and the empty sections would stop me trusting the output.

## Top 5 things I would fix

1. Make the document consistent with the answers: one win condition (round wins, first to N), no "find weapons" if I chose a loadout, no prop-hunt wording, no contradictory light vs tone. Fill or remove the empty Level design section.
2. Ask experience level FIRST, and for Expert offer a one-screen quick route (the summary screens are almost that already). Also add "Something else / I'm not sure" and a free-text note on every question, so I can say "buy each round with credits, first to 7, 4v4".
3. Be honest about "Under maintenance: not built yet" game types: label it visibly, say what I will get, and do not let a wrench icon pretend it is fine.
4. Fix the art-style screens: lazy-loaded pictures, wrong pictures (Made by hand, Simple shapes), tiny tiles and broken word wraps on the sub-style screen, the half-hidden Back on Colours, the Controls popup covering the button, and the "Brand template" breadcrumb.
5. Make my "Verse myself" and "Fortnite plus bought" choices change the output: a Verse vs device split for the systems section, economy and round devices, a team colour pair, and a real team format (4v4, rounds to win) instead of a "5-10 players" range and "A weekend" guess.
