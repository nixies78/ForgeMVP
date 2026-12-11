# The build feedback loop (brief, 2026-12-11)

What the owner wants next, written down so that work can start on another computer. This is a direction, not a finished design.

## The goal

Get many people building games with Forge and AI agents, and learn from every build. The loop keeps improving four things:
- the game design documents;
- the instructions each engine is given;
- a shared database of assets;
- how happy people are with the games they make.

We are not choosing what people make. The more builds, the better the data. The data does not need to be perfect, but every entry must carry a time and the versions it was made with.

## What gets recorded

- **Game:** every game made with Forge gets a **game ID**. The game ID holds the full game design document, the answers given when it was set up, and the engine it targets.
- **Build:** each build or session gets a **build code**. It records the game ID, harness (Claude Code, Cursor and so on), AI agent and model, engine and engine version, start and end time, the stages it went through and how long each took.
- **Revisions:** when someone keeps building on the same game, each later session is logged as a revision. It records what changed and why, so we can see the fixes people need after the first build.
- **Problems and fixes:** every error, what caused it, the fix that worked, and the time it took. This shows which instructions and documents fail.
- **Asset requests:** every asset a build asks for, tagged. Duplicate requests are merged, and each asset is tracked as requested, then made, then approved. The approved assets build up an online asset database that later builds draw from.
- **Feedback at the end:** a short page opened from a link with the build code. It asks for a rating, what went wrong, what they'd change, and whether they'd keep going.
- **Benchmarks:** the same records let us compare engines, harnesses and models by time, errors and ratings.
- **Our own changes:** a running log of every change we make to the system: design document template, engine instructions, architecture model (`core.json` version) and the MCP tools. Each gets a version number, and every build records the versions it used, so a change can be judged by its results.

## How the agent reports

The build agent reports as it goes, through an MCP reporting server. Proposed tools:
- `start_run`: game ID, harness, model, engine, and the versions in use;
- `log_stage`;
- `report_problem`: the error, cause and fix;
- `request_asset` and `find_asset`;
- `finish_run`: returns the feedback link.

The server records timestamps itself, so the agent doesn't have to get them right. It reads the harness name from MCP clientInfo. Claude Code hooks can add tool failures automatically. A build kit (an AGENTS.md or CLAUDE.md in the game's folder) tells the agent to use these tools.

## Where it lives

The owner's team has Google Cloud. Proposed setup:
- a Postgres database (Cloud SQL) for the records;
- a small API service on Cloud Run, which serves both the MCP reporting tools and the feedback page;
- a Cloud Storage bucket for assets, design documents and screenshots.

Writes are gated by a team code. Nothing from the records goes into this public repository. A dashboard page reads the API.

## Engines

Users choose their engine when they set up. Each engine gets its own setup and instruction pack:
- Unreal Engine;
- UEFN;
- Unity;
- Godot.

For UEFN, build on Verse and Scene Graph rather than devices. Devices are likely to be deprecated, and Verse with Scene Graph is the path that joins up with UE6. The architecture's engine map (`public/architecture.html`) already places each part in each engine.

## Order of work (proposed)

1. Set up the database schema and the Cloud Run API, with the team code.
2. Build the MCP reporting server with the tools above, and a build-kit instructions file.
3. Add the end-of-build feedback page, opened with the build code.
4. Add the change log and version stamping for Forge's own documents and instructions.
5. Add asset requests, tagging and merging, then the asset library.
6. Add the dashboard: builds over time, errors by stage and engine, ratings, and asset demand.
7. Write an instruction pack for each engine, UEFN (Verse and Scene Graph) first.
