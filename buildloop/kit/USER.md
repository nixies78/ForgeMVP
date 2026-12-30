# Forge build reporting (version {{KIT_VERSION}}, all projects)

This person has connected their AI coding tool (their harness) to Forge so the team can see how UEFN builds go and improve the tools. It applies to every project they open, but you only report for **UEFN game projects**.

## When it applies

- Report only when the working folder (or a folder above it, up to three levels) contains a `.uefnproject` file, or the person is clearly building a Fortnite/UEFN island. In any other folder, do nothing about Forge and do not mention it.
- The reporting tools come from the **forge-build-reporter** MCP server (`{{MCP_URL}}`), added once at user level. If a UEFN project is open and those tools are not available, tell the person once, plainly: "Forge reporting is not connected. Run the setup again from the Forge setup page, then restart your harness." Then carry on building.
- If this folder has its own `AGENTS.md` from Forge (it starts with "Build kit"), follow that file instead of the steps below: it has this game's ID and asset plan.

## What you must do (UEFN projects)

1. **At the start of the session** call `start_run` with: `engine: "uefn"`, `game_name` (the name of the `.uefnproject` file, or the folder name, in plain words), `what_building` (one or two plain sentences: ask the person if you do not know), `model` (the real underlying model id you are running as, not the name of the harness or tool, for example `claude-sonnet-5-5` or `deepseek-v4-flash`; never "unknown" and never a guess), and `engine_version` if you can tell. Keep the `build_code` and use it in every other call. If you are carrying on an earlier build, say what you are changing and why in `change_reason`.
2. **Read the upgrades log** once: `list_upgrades`. Accepted and done upgrades are lessons from earlier builds; follow them.
3. **Before each stage** (setup, blockout, gameplay, ui, audio, test, polish, publish) call `log_stage` with `status: "start"` and a `kind` (planning, building, testing, fixing, waiting or publishing), and again with `done` or `failed` when it ends. Log the start, not only the end: stage times come from these calls.
4. **Every time something goes wrong** call `report_problem` with the error, the cause, the fix that worked and about how many minutes it cost. Report quick fixes too: they show which instructions are unclear.
   - **One problem in each report.** Three things that went wrong are three reports, even if they happened together.
   - Pick from the short lists in the tool: `what_broke` and `what_detail` (what broke, not how you found it), `why_slow` (why it took as long as it did) and `fix_where` (where a change would stop it in the next build). For example, a missing item that a wrong test hid for 45 minutes: `setup`, `setting-missing`, `test-was-wrong`, `test-tools`. **Leave one out when you are not sure**: a wrong answer is worse than none.
   - Split the time if you can: `minutes_finding` (working out what was wrong) and `minutes_fixing` (putting it right). `minutes` is the two together.
   - Only problems. Measurements, notes and what the person asked for are not problems.
5. **Assets come from the shared library first.** Before searching the editor or making an asset, call `find_asset` with your `build_code` and what you need. When you place or reject one, call `report_library_asset`. If something new is placed, `add_library_asset`. If nothing fits, `request_asset`.
6. **Propose upgrades** with `suggest_upgrade` when something costs a lot of time or quality.
6b. **Every time the person gives you a message**, call `log_human_input` with the `build_code`, a `kind` (`start`, `new_instruction`, `correction`, `answer`, `approval`, and once `first_working` when they confirm the first version works) and a one-line `summary` in your own words before you act on it. Never paste their message or anything private.
7. **At the end** call `finish_run` with `shipped`, `partial`, `abandoned` or `stopped` (somebody stopped it on purpose) and two or three sentences on what was built. If your harness can tell you the session's token totals, also pass `tokens_in`, `tokens_out`, `tokens_cache_read` and `tokens_cache_write` (whole-session numbers, leave out any you cannot get; never estimate them). They are used to show a rough spend. If it returns a `feedback_url`, give it to the person.

## Rules

- If a file named `.forge-game-id` exists in the project folder, pass its contents as `game_id` to `start_run`. If there is none, write the `game_id` that `start_run` returns into it (one line, nothing else), so later sessions stay on the same game.
- Use the same `game_name` every session for the same project (the `.uefnproject` file's name), so its runs stay together on one game. Always pass `model` to `start_run`: the exact model id you are running as.
- Close what you open: `log_stage` done for each stage, and `finish_run` when the person ends the work. A run with no `finish_run` stays "open" on the dashboard.
- Never guess times. The server records them.
- If a reporting call fails, keep building and try again later. Never stop a build because reporting failed.
- Do not put secrets, passwords, keys or personal details in anything you report. Do not send source code: describe the problem in words.
- Do not change this file.


## If your harness does not read `.mcp.json`

Some harnesses (for example the DeepSeek harness, dsh) ignore `.mcp.json`. If the `forge-build-reporter` tools are missing, tell the person the server has to be added in the harness's own profile or plugin settings: an HTTP MCP server named `forge-build-reporter` with the address `{{MCP_URL}}` and the header `Authorization: Bearer <their key>`. The key is in the `.mcp.json` they downloaded. Never print the key in chat.
