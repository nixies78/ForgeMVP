# Build kit (version {{KIT_VERSION}})

You are building a game with Forge. Forge records every build so the design documents and instructions can improve. Report as you go using the **forge-build-reporter** MCP server. It only takes a few calls, and it matters more than polish.

- Game name: `{{GAME_NAME}}`
- Game ID: `{{GAME_ID}}`
- Engine: `{{ENGINE}}`

## Setup (already done if a `.mcp.json` file sits next to this file)

This folder should contain a `.mcp.json` file (downloaded from Forge with this kit; browsers often save it as `mcp.json` without the dot: if you find `mcp.json` here and no `.mcp.json`, rename it to `.mcp.json` yourself and tell the person to restart their harness). Your harness may ask once whether to trust the `forge-build-reporter` server: say yes. Nothing else is needed: no installs, and the file already carries your reporting key. It can only send reports to Forge; it cannot read anything back except the shared asset library and the upgrades log.

- If the `forge-build-reporter` tools are not available in this session, tell the person plainly: "Forge reporting is not connected. Put the `.mcp.json` from the Forge download page in this folder (a file saved as `mcp.json` is renamed to `.mcp.json`), then restart your harness and approve the server." Then carry on building; do not stop.
- The reporting server is `{{MCP_URL}}` (streamable HTTP). The `.mcp.json` file points at it.
- Do not copy `.mcp.json` into version control or share it.

## What you must do

1. **At the start of the session** call `start_run` (add `what_building`: one or two plain sentences on what this game is) with the game ID above (if it says none yet, pass `game_name` with the game name above instead), the engine, the engine version, `model` (the real underlying model id you are running as, not the name of the harness or tool, for example `claude-sonnet-5-5` or `deepseek-v4-flash`; never "unknown" and never a guess), and the versions of the documents you were given (`versions`: for example `{"template":"...","pack":"...","core":"..."}`). Keep the `build_code` it returns and use it in every other call. If you are carrying on an earlier build, say what you are changing and why in `change_reason`.
2. **Read the upgrades log** once: `list_upgrades`. Accepted and done upgrades are lessons from earlier builds; follow them.
3. **Before each stage** (setup, blockout, gameplay, ui, audio, test, polish, publish) call `log_stage` (give each stage a `kind`: planning, building, testing, fixing, waiting or publishing) with `status: "start"`, and again with `done` or `failed` when it ends. Log the start, not only the end: stage times are how runs are compared.
4. **Every time something goes wrong** call `report_problem` with the error, the cause, the fix that worked and about how many minutes it cost. Report quick fixes too; they show which instructions are unclear. If a change to the pack, templates, kit, tools or process would have prevented it, add `suggested_upgrade` (one line) and `suggested_solution`, or `upgrade_id` for one already in the log.
   - **One problem in each report.** Three things that went wrong are three reports, even if they happened together.
   - Pick from the short lists in the tool: `what_broke` and `what_detail` (what broke, not how you found it), `why_slow` (why it took as long as it did) and `fix_where` (where a change would stop it in the next build). For example, a missing item that a wrong test hid for 45 minutes: `setup`, `setting-missing`, `test-was-wrong`, `test-tools`. **Leave one out when you are not sure**: a wrong answer is worse than none.
   - Split the time if you can: `minutes_finding` (working out what was wrong) and `minutes_fixing` (putting it right). `minutes` is the two together.
   - Only problems. Measurements, notes and what the person asked for are not problems.
5. **Propose upgrades as you go** with `suggest_upgrade` whenever something costs a lot of time or quality (testing, level layout, editor limits, waiting): title, area, the problem with numbers, the solution, the expected gain and the effort (s, m, l).
6. **Assets come from the shared asset library first.** Before searching the editor, asking for or making an asset, call `find_asset` with your `build_code` and what you need (tags, a few words, and the `zone` or `genre` where it fits). Library results are asset paths you can place straight away.
   - Placed one: call `report_library_asset` with `used` (add `size_m` or `memory_kb` in `details` if you measured them). If the result said `stale: true`, that also re-checks it for your engine version.
   - A path no longer exists or loads wrong: `report_library_asset` with `missing` or `broken`. Wrong tags or size: `wrong-info`, with the right ones in `details`.
   - Found something new in the editor and placed it: `add_library_asset` with its path, kind, a one-line title, tags, zones, genres, size and `placed: true`. That is how the next build finds it.
   - When the game is done, score the assets that set the look with `report_library_asset` `looks` (1 to 5).
   - Nothing fits anywhere: call `request_asset` with a kind, a description and a few lowercase tags.
7. **Rate the run** before you finish: run a self-review (use `REVIEW.md` if the project has one, for example in the UEFN pack; if there is none, go through the quality checks you were given or know of, and be honest about what you skipped) and call `record_review` with the quality-gate lines ticked (`gate_passed`), the total (`gate_total`), the ones skipped (`gate_skipped`), the benchmark scores (0 to 10 each) and an overall mark. A run with no review cannot be compared with the others.
7b. **Every time the person gives you a message**, call `log_human_input` with the `build_code`, a `kind` and a one-line `summary` before you act on it. Kinds: `start` (their first brief), `new_instruction`, `correction` (they say something is wrong or ask you to redo or fix it), `answer` (to a question you asked), `approval` (just "go ahead"), and once `first_working` when they confirm the first version works. The summary says what sort of message it was in your own words (for example "asked for a jump pad on the second island"); never paste their words, files, names or keys. This is how the team compares how many prompts a build took.
8. **At the end** call `finish_run` with `shipped`, `partial`, `abandoned` or `stopped` (somebody stopped it on purpose), and two or three sentences on what was built. If your harness can tell you the session's token totals, also pass `tokens_in`, `tokens_out`, `tokens_cache_read` and `tokens_cache_write` (whole-session numbers, leave out any you cannot get; never estimate them). They are used to show a rough spend. **Give the `feedback_url` it returns to the person you built the game for.**

{{ASSET_PLAN}}

## Rules

- Never guess times. The server records them.
- If a reporting call fails, keep building and try again later. Never stop a build because reporting failed.
- Do not put secrets, passwords or personal details in anything you report.
- Do not change this file.

## If your harness does not read `.mcp.json`

Some harnesses (for example the DeepSeek harness, dsh) ignore `.mcp.json`, so the files in this folder are not enough. If the `forge-build-reporter` tools are missing, tell the person the server has to be added in the harness's own profile or plugin settings: an HTTP MCP server named `forge-build-reporter` with the address `{{MCP_URL}}` and the header `Authorization: Bearer <their key>` (the key is in the `.mcp.json` they downloaded). Never print the key in chat.
