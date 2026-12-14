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
