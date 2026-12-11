# Build kit (version {{KIT_VERSION}})

You are building a game with Forge. Forge records every build so the design documents and instructions can improve. Report as you go using the **forge-build-reporter** MCP server. It only takes a few calls, and it matters more than polish.

- Game name: `{{GAME_NAME}}`
- Game ID: `{{GAME_ID}}`
- Engine: `{{ENGINE}}`

## One-time setup (the person you are building for does this)

Add the MCP server (streamable HTTP) with the team code they were given:

```
{{MCP_URL}}
Header: Authorization: Bearer <TEAM_CODE>
```

For Claude Code: `claude mcp add --transport http forge-build-reporter {{MCP_URL}} --header "Authorization: Bearer <TEAM_CODE>"`

## What you must do

1. **At the start of the session** call `start_run` with the game ID above (if it says none yet, pass `game_name` with the game name above instead), the engine, the engine version, your model, and the versions of the documents you were given (`versions`: for example `{"template":"...","pack":"...","core":"..."}`). Keep the `build_code` it returns and use it in every other call. If you are carrying on an earlier build, say what you are changing and why in `change_reason`.
2. **Before each stage** (for example setup, blockout, gameplay, ui, polish, publish) call `log_stage` with `status: "start"`, and again with `done` or `failed` when it ends.
3. **Every time something goes wrong** call `report_problem` with the error, the cause, the fix that worked and about how many minutes it cost. Report quick fixes too; they show which instructions are unclear.
4. **Before asking for or making an asset** call `find_asset`. If nothing fits, call `request_asset` with a kind, a description and a few lowercase tags.
5. **At the end** call `finish_run` with `shipped`, `partial` or `abandoned`, and two or three sentences on what was built. **Give the `feedback_url` it returns to the person you built the game for.**

## Rules

- Never guess times. The server records them.
- If a reporting call fails, keep building and try again later. Never stop a build because reporting failed.
- Do not put secrets, passwords or personal details in anything you report.
- Do not change this file.
