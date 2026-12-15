# Pipeline pilot: guide -> GDD and tech spec -> agent build in UEFN -> AI review (2026-12-14)

The first end-to-end test of Forge's pipeline, on two game-jam games built in UEFN with Verse on Scene Graph.

| Game | File | Game ID (live build loop) | Win rule | Main component |
|---|---|---|---|---|
| Coin Rush | `coin-rush.json` | G-YY6NSPUJ | first to 20, else most coins at 90 s | `fg_pickup_component` |
| Tile Drop | `tile-drop.json` | G-AGCGTZ74 | last standing, 120 s cap | `fg_falling_tile_component` |

## The pieces

- **Engine pack:** `buildloop/kit/packs/uefn/` (uefn-pack 0.1.0): `PACK.md` (rules, layout, stages, the only devices
  allowed), `API.md` (the Verse and Scene Graph API checked against Epic's docs and the 44.00 release notes, each line
  marked DOC or CHECK), `REVIEW.md` (the AI review), and eight Verse templates (bootstrap device, game manager with
  Timer/Target/LastStanding rounds, HUD, teleport, helpers, markers, pickup, falling tile). Recorded in the build loop's
  change log. **The templates have not been compiled yet**: the first build is their first compile.
- **Kit maker:** `node tools/pilot-kit.mjs support/pilot/<game>.json` walks the live guide route with the file's
  answers (jam depth: 12 pages), builds the design document from the record (`gdd-pro.js`), and writes the kit to
  `.local/pilot/<game>/`: `AGENTS.md` (the build-loop kit with a start-here preface), `CLAUDE.md`, `GDD.md`,
  `TECH-SPEC.md`, `uefn-pack/`, `REVIEW.md`, `PLAYTEST.md`, `ED-STEPS.md` (what the person does), `game.json`.
- **Registration:** `node tools/pilot-register.mjs <files> [--pack-change]` stores each game (document and answers) in
  the live build loop and rebuilds the kit with its game ID. Uses `.local/buildloop.code`; never prints it.
- **Tests:** `tests/uefn-pack.test.mjs` (in npm test): pack files, template versions, no file importing both SpatialMath
  modules, `<final_super>` on components, every `fg_` name defined, both pilots produce full kits.

## What the pilot already found (before any build)

1. **Jam depth switches on modules the game does not use.** With 12 pages answered, the architecture resolves 18-19
   modules (Shop, Currency, Racing, Inventory, Health...) because unasked questions keep their defaults. The kit works
   around it with `tech.buildModules` ("build only these"). Fix in the questions: at a depth that does not ask a
   question, its default should switch nothing on.
2. **"What do players earn, buy or unlock?" has no "nothing" answer**, so every jam game gets upgrades and an economy
   in the document. Corrected in each pilot's `notes`.
3. **Player count and session length are the setup's, not the game's**: "lobby" becomes 5-16 players and a 10-30 or
   15-45 minute session. A jam has no page to say "8 players, 90-second rounds".
4. **The sketch-depth design document leaves out the v2 sections** (Kind of game, The basics, Systems...). The kit
   appends the guide's answers (`routeSummary`) to `GDD.md`.
5. **The document is still device-shaped** ("Devices placed", "Built with devices and Forge UI kits", the device
   timeline), while builds now use Verse and Scene Graph. The tech spec overrides it; the document should follow.
6. **Coin Rush has no close Fortnite setup in the Party pack** (it lands on "minigame collection"). Tile Drop fits
   "elimination party game" once the rules page says rounds end by elimination.

## Still to do

- Ed builds one game in UEFN with Claude Code (`.local/pilot/<game>/ED-STEPS.md`), then runs the review.
- Fold every compiler correction back into the pack as 0.1.x, and re-run `pilot-register.mjs --pack-change`.
- Store AI reviews in the build loop (today `REVIEW-RESULT.md` is a file, and pack corrections go in as
  `report_problem` with stage "review"): needs a small server change and a redeploy.

## Production pilot: Coin Rush: Sky Temple (14 Dec 2026)

After the first build (a working greybox arena, "nowhere near" the goal), Ed asked what the agent can make to
production level in UEFN, and to pick the lowest-lift game and generate what is needed to build it.

**What the agent can do in UEFN** (the editor's AI tools, listed on Ed's 44.00 editor; uefn-pack 0.2.0 PACK.md section
9): edit and build Verse; edit Scene Graph entities and prefabs; place playsets and assets; search the Fortnite library
by meaning and install free or owned Fab content; make meshes, materials, Niagara effects, MetaSounds and UMG widgets;
start a play session, play it with simulated input, read the Verse output, take screenshots and MP4 recordings; check
memory and project size. What it cannot do: a custom menu before joining (Fortnite has none), custom characters and
animation at quality, buying anything, testing with several real players.

**Candidates, lowest lift first:**

1. **Obstacle-course race (chosen).** One linear level dressed from the Fortnite library's jungle temple kit; Fortnite
   characters and camera; rules the agent can test alone (checkpoints, hazards, a finish); a small UI. Risk: moving
   platforms carrying players (unchecked), UMG-from-Verse (unchecked), sound from Scene Graph (unchecked).
2. **Party elimination arena (Tile Drop).** Less level, but "last standing" needs several real players to test, so the
   agent cannot prove it alone; less of a production showcase.
3. **Co-op wave survival.** Needs enemy AI, weapons (devices or items) and balance: the highest lift.

Weak fits for UEFN today: card games, management, story RPGs, strategy (heavy custom UI and data).

Files: `coin-rush-pro.json` (guide answers at production depth plus the look), `coin-rush-pro/` (art direction, level
design, asset list with verified library paths, UI and lobby, sound and effects, quality gate). Registered as
G-SEJB27DE. Kit: `node tools/pilot-kit.mjs support/pilot/coin-rush-pro.json --game-id G-SEJB27DE`.

**Guide findings from the production walk** (to fix in the guide):

7. No "none" answer for the platformer pack's special moves (took Dash).
8. The GDD's art chapter uses the library text for the setting ("jungle": a dark rainforest floor under a canopy) over
   the creator's own setting words.
9. Image prompts for a "common enemy" and "a character you add" are written even with no enemies and no added
   characters; the style block cuts the creator's look words mid-word ("co;").
10. The screens chapter is generic (objective panel, quit button, "Storybook ornate" style) and ignores the HUD contents
    picked (timer, progress, personal best).
11. "Up to 10 players" and "a weekend" timeline at production depth, from the setup and timeAvailable defaults.

## Bellreach: a sky climb at the level of Only Up (14 Dec 2026)

Ed: "maybe only up is a good idea... break down what that game is like and then use our system to create something
which is of that level", Fortnite assets first. Bellreach is an original sky-climb (no copied names, levels or objects):
a ~600 m tower of tangled Fortnite places (jungle temple, village, shipwreck, cranes, balloons, a floating temple) with a
golden bell at the top; no checkpoints on the climb, the cloud sea returns you to your last zone banner, progress kept
when you leave. Files: `bellreach.json`, `bellreach/` (GENRE-BREAKDOWN, JUDGE-AGAINST, LEVEL-DESIGN, ASSETS with
verified library paths by zone, ART-DIRECTION, UI-AND-LOBBY, AUDIO-FX, QUALITY-GATE). The game manager template gained
OpenSession (no rounds, per-player run time, height and best height, a saved resume point, Restart).

Asset sourcing: `support/assets/fortnite-library-seed.json` (37 library assets verified on Ed's editor) seeds a Forge
asset catalogue; the options and the proposed guide question are in the Claude Doc "Where Forge gets game assets".
