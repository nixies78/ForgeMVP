# The Forge asset library

A shared catalogue of assets that builds can place without searching from scratch. It sits on top of the UEFN editor's own
semantic search: the editor finds candidates, the library remembers what worked, where it fits and on which UEFN version it
was last seen working. It lives in the build loop's database (tables `library_assets` and `library_events`,
`buildloop/migrations/002_asset_library.sql`); the code is `buildloop/src/library.mjs`.

## What one entry holds

| Field | Example |
| --- | --- |
| path | `/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_ChurchBell_cb66d2eb` (what `AddToSceneFromAsset` takes) |
| engine, source, licence | uefn; fortnite-library (later fab-free, fab-owned, made-in-build, team, with a licence) |
| kind, theme, title, tags | playset-prop; props; "Golden church bell"; bell, gold |
| zones | where in a level it fits: start-area, landmark, platform, climb-path, wall, roof, backdrop, decor, goal, effect, moving, hazard |
| genres | which games it suits: sky-climb, obby, race, adventure, exploration, party, pvp, tycoon, roleplay, survival, horror |
| size, size_m, memory_kb | rough class xs-xl (our judgement); measured bounds in metres and memory cost, filled in by builds |
| notes | how to use it well ("hide its purple underglow") |
| status, verified_version | verified on 44.00 (see below) |
| use_count, score, flags | how often builds placed it, the 1-5 "how it looked" average, problem reports |

Every change is also an event (`library_events`): who (build code or a person), what, on which engine version, and why. The
library page shows it per entry.

## How it fills itself

1. **The seed**: `fortnite-library-seed.json`, 37 assets checked on Ed's 44.00 editor plus 6 from the Bellreach list not yet
   placed. Load or refresh it with `node tools/asset-library.mjs import`. Importing is safe to repeat: it adds new paths and
   tags and raises checked versions, and never downgrades anything.
2. **Every build**: the kit (`buildloop/kit/AGENTS.md` 1.1) tells the agent to call `find_asset` before searching the editor,
   `report_library_asset used` when it places one, and `add_library_asset` for anything new it finds and places. The UEFN pack
   says the same in its toolset map.
3. **Sweeps**: a one-off agent session per theme (search the editor, place, add) grows it past what games happen to need.

## Status, and what happens when UEFN changes

| Status | Meaning | Found by `find_asset`? |
| --- | --- | --- |
| verified | seen to load and place; `verified_version` is the newest UEFN version that happened on | yes, ranked first |
| unverified | added or imported but not yet seen placing | yes |
| flagged | loads, but a build said its information was wrong or it was too heavy | yes, with the note |
| broken | reported missing or broken on a version at least as new as its last check | no (only with `include: all`) |
| retired | a person took it out, optionally naming its replacement | no |

The rules that keep it right without anyone babysitting it:

- An entry is **stale** for a build when the build's UEFN version is newer than the entry's `verified_version`. It is still
  offered, marked `stale: true`; the agent's `used` or `works` report re-verifies it for the new version.
- A `missing` or `broken` report on the newest version hides the entry. A report from an **older** editor than its last check
  changes nothing (history only), so one person on an old install can't break it for everyone.
- A later `works` report on that version or newer brings a broken entry back. Only a person brings back a retired one.
- `wrong-info` carries the right tags, size or caption in `details`; they are merged in and the entry is flagged for a look.

## Upkeep

**When a UEFN version ships** (roughly every few weeks):

1. `node tools/asset-library.mjs recheck 45.00` (the new version) writes `.local/asset-recheck-45.00.md`: every entry not yet
   seen working on that version, with a ready prompt for an agent with the UEFN editor tools. Builds re-verify what they use
   anyway; the recheck is for the rest. Run it in a blank project, not in a game being built.
2. Open the library page (`/library.html` on the build loop, team code), filter by status **broken**, and retire what stayed
   missing, naming the replacement path in "use instead".

**Every week or two**: `node tools/asset-library.mjs stats` for what builds flagged and added; fix wrong entries on the page.
Then `node tools/asset-library.mjs export` writes `support/assets/fortnite-library.json`, the copy kept in git (paths, tags and
checks only: no build or person data), so the library survives a lost database and can be re-imported anywhere.

**When the vocabulary changes** (a new zone or genre word): add it to `ZONE_WORDS` / `GENRE_WORDS` in
`buildloop/src/library.mjs` (they are the suggestions the tools show agents; other words are still accepted).

**When it gets big**: search reads every entry of an engine into memory, fine to a few thousand. Past that, move the
filtering into SQL in `library.mjs` (the `(engine, status)` index is there) and add a GIN index on `tags`.

**Other engines**: entries are keyed by engine (`uefn:<path>`), so an Unreal Engine or Fab catalogue is the same table with
`engine: unreal`; `find_asset` searches the build's own engine.

## Putting it live (the redeploy)

The library needs the build loop redeployed: the new migration runs on start (`BUILDLOOP_AUTO_MIGRATE=1`), and the six old
tools keep their names and arguments, so builds already running carry on. See `buildloop/MIGRATION.md`, "Asset library
(tools 1.1.0)".
