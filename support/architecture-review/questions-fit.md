# Guide questions v2: fit against the laid-out games

Written by `node tools/questions-fit.mjs --write` (questions 2.0.0-draft, model 1.3.0-draft). The basic and shape questions are
answered by hand, as someone describing the game would (`public/data/architecture/question-answers.json`), and the
genre pack is ranked from those answers alone. The other questions get the answer whose picks best match the
game's layout, with its own pack chosen, so the module, strategy and settings figures show what the questions can
express, not how a beginner would answer them.

- **Games:** 61 (21 round files, 40 wave games).
- **Modules:** 98% of each game's modules picked on average; 90% of the picked modules are in the layout.
- **Strategies:** 85% picked on average.
- **Settings:** 99% of each game's catalogue settings land on a value the game uses.
- **Genre pack:** the game's own pack ranks first for 55 games and in the top three for 61.
- **Spec settings:** 61 of the 61 games that reported missing settings have at least one of them answered by a spec setting.

## Modules the answers miss most

levels (4), procgen (3), combat (3), triggers (2), reveals (2), encounters (2), relationships (2), teams (2), grid (1), tilemap (1), waves (1), groups (1), turns (1), win (1), mystery (1)

## Modules the answers add that layouts left out

progression (12), zones (9), objectives (8), interaction (7), pickups (5), inventory (4), levels (4), groups (4), resets (4), vitals (4), win (4), mystery (3), economy (3), difficulty (3), procgen (3)

## Settings that miss

save (3), view (1)

## Per game

| Game | Pack (rank) | Asked | Modules | Precision | Strategies | Settings | Missed modules |
|---|---|---|---|---|---|---|---|
| Among Us | social-deduction (1) | 48 | 94% | 89% | 100% | 100% | triggers |
| Beat Saber | rhythm (1) | 43 | 100% | 83% | 100% | 100% |  |
| Celeste | platformer (1) | 45 | 100% | 76% | 100% | 100% |  |
| Civilization VI (Claude layout) | turn-strategy (1) | 52 | 100% | 96% | 86% | 89% |  |
| Civilization VI | turn-strategy (1) | 51 | 90% | 83% | 50% | 100% | grid, reveals |
| Disco Elysium | story-rpg (1) | 49 | 100% | 91% | 67% | 100% |  |
| EA Sports FC style football | sports (1) | 50 | 100% | 92% | 86% | 100% |  |
| Factorio | build-sandbox (1) | 52 | 100% | 93% | 80% | 100% |  |
| Fortnite Battle Royale | battle-royale (1) | 52 | 100% | 85% | 100% | 89% |  |
| Hades | action-roguelike (1) | 49 | 100% | 96% | 100% | 89% |  |
| Kingdom Rush | tower-defence (1) | 50 | 100% | 95% | 86% | 89% |  |
| Mario Kart 8 (style) | racing (1) | 48 | 100% | 100% | 60% | 100% |  |
| Minecraft | build-sandbox (1) | 53 | 100% | 88% | 100% | 100% |  |
| Phasmophobia | horror-stealth (1) | 51 | 100% | 96% | 86% | 100% |  |
| Rocket League | sports (1) | 46 | 100% | 92% | 100% | 100% |  |
| Slay the Spire | card-game (2) | 46 | 100% | 91% | 80% | 100% |  |
| Stardew Valley | life-sim (1) | 51 | 90% | 100% | 100% | 100% | levels, procgen, combat |
| Street Fighter 6 | fighting (1) | 50 | 100% | 83% | 100% | 100% |  |
| Tetris | board-puzzle (1) | 43 | 100% | 50% | 100% | 100% |  |
| The Sims 4 | life-sim (1) | 46 | 96% | 96% | 100% | 100% | levels |
| World of Warcraft | shared-world (1) | 53 | 100% | 91% | 100% | 100% |  |
| Animal Crossing: New Horizons | life-sim (1) | 49 | 96% | 96% | 100% | 100% | levels |
| Baldur's Gate 3 | story-rpg (2) | 55 | 100% | 96% | 86% | 100% |  |
| Candy Crush Saga | board-puzzle (1) | 43 | 100% | 87% | 100% | 100% |  |
| Cities: Skylines | management (1) | 42 | 100% | 85% | 100% | 100% |  |
| Clash Royale | card-game (2) | 52 | 100% | 95% | 67% | 100% |  |
| Dark Souls III | action-rpg (1) | 51 | 100% | 82% | 100% | 100% |  |
| Dead by Daylight | horror-stealth (1) | 50 | 96% | 79% | 86% | 100% | procgen |
| Fall Guys | party (1) | 47 | 100% | 95% | 78% | 100% |  |
| Hearthstone | card-game (1) | 48 | 100% | 83% | 100% | 100% |  |
| Hollow Knight | platformer (1) | 46 | 95% | 90% | 100% | 100% | encounters |
| League of Legends | rts-moba (1) | 49 | 100% | 100% | 100% | 100% |  |
| Overwatch 2 | team-shooter (1) | 50 | 100% | 81% | 83% | 100% |  |
| Papers, Please | puzzle-adventure (3) | 45 | 100% | 77% | 100% | 100% |  |
| Pokemon Red and Blue | story-rpg (3) | 55 | 96% | 88% | 75% | 100% | tilemap |
| Portal 2 | puzzle-adventure (1) | 49 | 100% | 83% | 100% | 100% |  |
| RimWorld | management (1) | 46 | 93% | 100% | 100% | 100% | relationships, encounters |
| StarCraft II | rts-moba (1) | 50 | 96% | 96% | 88% | 100% | waves |
| Vampire Survivors | action-roguelike (1) | 48 | 95% | 91% | 100% | 100% | levels |
| XCOM 2 | turn-strategy (1) | 50 | 97% | 97% | 63% | 100% | teams |
| The Legend of Zelda: Breath of the Wild | action-rpg (1) | 50 | 100% | 100% | 75% | 100% |  |
| Balatro | card-game (1) | 43 | 100% | 93% | 50% | 100% |  |
| Clash of Clans | rts-moba (1) | 52 | 100% | 100% | 80% | 100% |  |
| Counter-Strike 2 | team-shooter (1) | 49 | 100% | 95% | 83% | 100% |  |
| Crusader Kings III | management (1) | 44 | 92% | 85% | 60% | 100% | teams, groups |
| Doom Eternal | action-rpg (1) | 46 | 100% | 96% | 67% | 100% |  |
| Football Manager | management (1) | 43 | 94% | 94% | 33% | 100% | turns |
| Genshin Impact | action-rpg (1) | 51 | 95% | 73% | 100% | 100% | procgen |
| Grand Theft Auto V | action-rpg (1) | 55 | 100% | 100% | 70% | 100% |  |
| Hitman 3 | horror-stealth (1) | 48 | 95% | 95% | 75% | 100% | combat |
| It Takes Two | platformer (1) | 54 | 95% | 95% | 100% | 100% | triggers |
| Kerbal Space Program | build-sandbox (1) | 43 | 95% | 90% | 67% | 100% | win |
| Monster Hunter: World | action-rpg (1) | 52 | 100% | 100% | 88% | 100% |  |
| Outer Wilds | puzzle-adventure (1) | 47 | 100% | 94% | 75% | 100% |  |
| Overcooked! 2 | party (1) | 47 | 100% | 81% | 100% | 100% |  |
| Pokemon GO | shared-world (1) | 51 | 100% | 96% | 63% | 100% |  |
| Sea of Thieves | shared-world (1) | 50 | 96% | 81% | 83% | 100% | relationships |
| Super Mario Odyssey | platformer (1) | 50 | 95% | 95% | 100% | 100% | combat |
| Undertale | story-rpg (2) | 50 | 100% | 91% | 71% | 100% |  |
| The Witcher 3: Wild Hunt | action-rpg (1) | 52 | 92% | 82% | 67% | 100% | reveals, mystery |
| Wordle | board-puzzle (1) | 40 | 100% | 80% | 100% | 100% |  |
