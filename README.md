# ForgeMVP

Web interface for creating **UEFN game design documents**.

Current milestone: the web shell.

| Page | File | What it does |
| --- | --- | --- |
| Home page | `public/index.html` | Says "Home Page" and links to the admin page. |
| Admin page | `public/admin.html` | OpenRouter API key, LLM dropdown, connection test. |
| Chat test | `public/chat.html` | Live chat with the configured model (DeepSeek by default). |

The admin page is reachable from the **logo in the top-right corner** of every page.

---

## Run it locally

Requires Node.js 18+ (nothing to install - there are no dependencies).

### Option A - start automatically with Windows (recommended)

Double-click **`install-startup.bat`** once. It:

1. adds ForgeMVP to your **Startup** folder, so the server starts by itself at every logon;
2. creates a **"ForgeMVP Admin"** shortcut on your desktop that opens the working URL;
3. starts it there and then, so you can try it immediately.

No administrator rights are needed, and nothing is written outside your own user account.
Undo it any time with **`uninstall-startup.bat`**.

#### Several copies on one PC, and live reload

Each checkout can have its own port, address and shortcut names, so several copies
can run side by side. Put a **`.local\settings.ini`** in the repo folder (git-ignored,
so it never changes anyone else's setup), then run `install-startup.bat`:

```ini
NAME=ForgeFlavio                 ; Startup shortcut name
LABEL=ForgeFlavio                ; desktop shortcut name
URLHOST=forgeflavio.localhost    ; any *.localhost name reaches this PC in Chrome/Edge/Firefox
PORT=8650                        ; must be free: netstat -ano | findstr :8650
PAGE=                            ; page to open (empty = home page)
OPEN=0                           ; 1 = open the browser at logon
LIVE=1                           ; 1 = live reload + auto-restart (tools/dev-supervisor.mjs)
```

With `LIVE=1`, open pages refresh when anything in `public/` changes (including a
`git pull`), the server restarts itself when `server.js` or anything in `server/` changes (once the new
code loads) or crashes, and its output goes to `.local\server.log`. To have the AI on, add a
`GENMEDIA_BASE_URL=` line with the service's address; the key comes only from the `GENMEDIA_API_KEY`
environment variable, never this file. Without the file you get the defaults: port 8080,
`ForgeMVP Admin` shortcut, admin page opened at logon, no live reload.

From then on the admin page is always at <http://localhost:8080/admin.html> - just use the
desktop shortcut.

### Option B - start it by hand

Double-click **`start.bat`**, or from a terminal:

```bash
npm start
```

Then open:

- Home page — <http://localhost:8080/>
- Admin page — <http://localhost:8080/admin.html>
- Chat test — <http://localhost:8080/chat.html>

`npm start` also prints a `http://<your-lan-ip>:8080/` URL so other people on your
network can open the same pages from their machine.

The server takes the port from `PORT` and defaults to **8080** - the same default Cloud Run
uses, so local and deployed behave identically. Override it with
`set PORT=3000 && npm start` (Windows) or `PORT=3000 npm start`. It binds `0.0.0.0`, which is
why the LAN URL above works from other machines.

### If it ever looks broken

| Symptom | Cause | Fix |
| --- | --- | --- |
| Red "opened straight from disk" banner | The address bar starts with `file://`, where browsers block ES modules, so the page scripts never run | Use the desktop shortcut or <http://localhost:8080/admin.html>. A page opened from disk also tries to hand itself over to the server automatically. |
| "This site can't be reached" | The server is not running | Double-click `start.bat`, or run `install-startup.bat` once so it always is |
| Buttons do nothing, no banner | The page script failed to load for some other reason | The page shows a "page scripts did not load" notice; hard-refresh with <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> and check the browser console |

Diagnose the auto-start launcher without starting anything:

```bash
cscript //nologo autostart-forgemvp.vbs --check
```

It reports the folder it resolved, the node.exe it found and the exact command it would run.

## Test it

```bash
npm test
```

56 automated tests, no network and no API key required:

- `tests/openrouter.test.mjs` — the OpenRouter client with a mocked `fetch`:
  key validation, model-list parsing, the connection test's success/failure paths,
  ping, non-streamed chat, streamed chat (SSE parsing, reasoning tokens, error frames),
  newest-DeepSeek picking, and settings persistence.
- `tests/server.test.mjs` — serves every real page and asset over HTTP, checks the
  top-right admin logo link on each page, path-traversal safety, that every element id the
  scripts look up actually exists in the HTML, ETag revalidation (200 → 304 → 200 on a stale
  validator), and that the launcher/installer scripts point at `http://` and never at a
  `file://` path.
- `tests/container.test.mjs` — the deployment surface: a multi-stage image with a non-root
  runtime stage, `PORT` falling back to 8080, host `0.0.0.0`, exec-form `CMD`, `/healthz`,
  graceful SIGTERM shutdown, that every path the Dockerfile copies exists, that
  `.dockerignore` excludes secrets and caches but *never* a file the build needs, and that
  `cloudbuild.yaml` tests before building and deploys on the port the app listens on.

`npm test` also runs inside the Docker build, so a failing test cannot produce an image.

Dry-run the installer with `install-startup.bat test` — it prints the shortcuts it would
create and writes nothing.

### The test games (needs GenMedia)

`node tools/test-games.mjs --tag before` plays 27 games, typed the way people really type, through the guide from the
description to the colours page and marks every answer against `tests/bench/test-games.json`. Run it again after a change to how
Forge reads or suggests, with `--tag after --against before`, and it lists what got better and worse. Text only, about a dollar a
run, about five minutes. The scores are kept in `.local/test-games/`, which is not in the repository.

### The manual test (needs a key)

1. `npm start`, open the **admin page**.
2. Paste an OpenRouter key from <https://openrouter.ai/keys> and press **Save**.
3. Press **Test connection** — free, no tokens: confirms the key against
   `GET /api/v1/key` and that the selected model exists in the live catalogue.
4. Press **Send test prompt** — asks the model for a one-word reply, proving
   end-to-end generation works.
5. Open the **chat test** page and have a real conversation.

---

## How the OpenRouter connection works

- Requests go **straight from the browser** to `https://openrouter.ai/api/v1`
  (OpenRouter sends permissive CORS headers, and `HTTP-Referer` / `X-Title` are set).
- The API key is kept in this browser's `localStorage` only. It is never sent to this
  site's server, never logged, and never committed - `.gitignore` blocks `.env` files too.
- Because the key is per-browser, a hosted copy can be shared publicly: each visitor
  pastes their own key on the admin page. No shared secret is exposed.
- Model dropdown: the newest DeepSeek is selected **automatically** from the live
  OpenRouter catalogue the first time the admin page loads - it was
  `deepseek/deepseek-v4.1-flash` when this was written, and it will follow DeepSeek's
  releases without a code change (`pickLatestDeepSeek()` in `public/js/config.js` ranks
  by version, then tier, and skips `:batch` and experimental endpoints). **Refresh models
  from OpenRouter** repulls the list, and the custom-model box accepts any id by hand.
- Save and every action report into a **Result** panel pinned at the top of the admin page,
  so feedback is never off-screen.

### The AI features: a provider switch, work service by default, key kept on the server

The business case, the detailed design document and the **AI design chat** (`design-chat.html`) all call a text
model from the server (`server/genmedia.mjs`), never from the browser. There is one switch, `FORGE_AI_PROVIDER`:

- **Default in the code: the work service, GenMedia text.** The key is read only from the
  `GENMEDIA_API_KEY` environment variable (restart the server after setting it) and goes only in the `X-API-Key`
  header. The service's address is **not kept in this repository**: set `GENMEDIA_BASE_URL` (the API base, ending
  `/api/v1`) in the same environment, alongside the key. With either one missing, the AI features are off and fall back
  to rules. It needs the company network or VPN, so the live site cannot use it.
- **`FORGE_AI_PROVIDER=openrouter-deepseek`** uses OpenRouter with DeepSeek (Edward's own budget; model
  `deepseek/deepseek-v4.1-flash`, or `FORGE_AI_OPENROUTER_MODEL`). The key is read only from the `OPENROUTER_API_KEY`
  environment variable and goes only in the `Authorization` header. A key on its own never switches the provider.
  Token use is appended (tokens only, no key or prompt) to `.local/ai-cost-log.jsonl`, which is git-ignored.
  **Never put the key or this switch in the repository: it is public.**

**The live site (Cloud Run, since 2026-12-08) runs on OpenRouter.** Both settings live on the Cloud Run service, not
in the repo: `FORGE_AI_PROVIDER=openrouter-deepseek` as a plain environment variable, and `OPENROUTER_API_KEY` as a
reference to the Secret Manager secret `openrouter-key` (version `latest`). The automatic deploy on push only swaps the
image, so these settings carry over. The key has a spend limit at OpenRouter (\$50), and every AI route limits each
visitor per minute (the chat also per day). To change the key, add a new version to the secret, then deploy a new
revision so the running server picks it up.

With no key for the chosen provider every AI feature says so and the rules-only version is used (the business case rules
fill-in, the rules-only document, a chat that is switched off).

| Route | File | What | Model (default) |
| --- | --- | --- | --- |
| `POST /api/design-chat` | `server/design-chat.mjs` | one chat turn: reply, values for every field, confidence, next question | `gemini-2.5-flash-lite` (`FORGE_AI_CHAT_MODEL` or `FORGE_AI_MODEL` to change); the DeepSeek model with the switch |
| `POST /api/business-fill` | `server/business-fill.mjs` | the 7 business case cards (GET says whether a key is set) | `gemini-2.5-flash-lite` |
| `POST /api/read-world` | `server/world-read.mjs` | reads the three boxes of "Set the scene": place, subject, characters, look, and which of Forge's own look pictures fit (it makes no picture). What a named film or game really looks like comes from `server/look-brief.mjs`: that description leads the page, the pictures and the document, and the person can read and change it under "Your art style" (`public/js/art-style.js`) | `gemini-3.1-flash-lite` (`FORGE_AI_READ_MODEL`) |
| `POST /api/scene-ideas` | `server/scene-ideas.mjs` | four suggestions under "Where is it set?" and the character box of "Set the scene", and two rows of titles for the look, from both opening boxes, the kind of game, the rating, the feeling and who the player plays. The four places are different KINDS of place, each a name and how life there works, and two that would change less than three of who is there, what is done, the danger and the mood are never both shown. Books are only offered for the pictures in them. Each box is a call of its own (24 a minute for each visitor) | places and characters `claude-haiku-4-5`, titles `gemini-3.1-flash-lite` (`FORGE_AI_READ_MODEL` for all, `FORGE_AI_LOOK_MODEL` for the check of titles); the DeepSeek pin on the live site |
| `POST /api/character-ideas` | `server/character-ideas.mjs` | four different ideas for the character or the main enemy, as text to click (8 a minute for each visitor) | `gemini-3.1-flash-lite` (`FORGE_AI_READ_MODEL`); the DeepSeek model with the switch |
| `GET /api/title-pictures` | `server/title-pictures.mjs` | whether a title under "What should it look like?" shows a picture while it is pointed at. **Off unless `FORGE_TITLE_PICTURES=on`** (the local `--live` copy has it on; `off` stops it). The page asks Wikipedia itself with the title and its kind only; nothing goes through this server and nothing is kept. Many of those pictures are posters and covers somebody owns. The image search link on each title has no switch | none |
| `POST /api/character-sketch` | `server/character-sketch.mjs` | one picture of six planned, different character sketches (or enemy sketches), cut into buttons. **Off unless `FORGE_SKETCHES=on`** (the local `--live` copy has it on; `off` stops it). Limits: `FORGE_SKETCH_DAILY` pictures a day for everyone (100), `FORGE_SKETCH_VISITOR` sheets a day each (5; 20 on the local copy; a game with an enemy uses two) | GPT Image 2.6 Flare (low) through GenMedia, about $0.02 a sheet. `who: "world"` is one picture of the creator's place with nobody in it (`server/world-picture.mjs`), about $0.03, on the same switch and limits; the page asks for it once by itself, then only from a button |
| `POST /api/logo` | `server/logo-draw.mjs`, `server/logo-words.mjs`, `server/logo-cut.mjs` | the logo page: six logos for the game, six more like the one picked, or the finished one, sent line by line as each is drawn. **Off unless `FORGE_LOGOS=on`** (a `--live` local copy has it on); off, or past a limit, the page offers free lettered logos. Six logos are one picture cut apart: four in one ink, which the page turns black or white to suit the ground, and two in the game's colours. About $0.07 a set, checks included. Limits: `FORGE_LOGO_DOLLARS` a day for everyone (4), and for one visitor `FORGE_LOGO_FIRST` (3), `FORGE_LOGO_MORE` (2) and `FORGE_LOGO_FINISH` (1). The live site keeps the count in `FEEDBACK_BUCKET` and does not draw without it | `gpt-image-2.6-flare` for the pictures, `gemini-3.8-flash` plans them, `gemini-3.5-flash-lite` reads every name twice |
| `POST /api/gdd-write` | `server/gdd-write.mjs` | the prose of the detailed design document, marked "AI draft" | `gemini-2.5-flash` (`FORGE_AI_WRITE_MODEL`) |

Results are cached per set of answers in `.local/cache/` (git-ignored). Rough cost per game: well under 2 cents
(estimates; GenMedia returns no price). See `support/ai-fill/stages-1-3-report.md`.

**The chat** opens by asking the creator to describe the game in their own words, naming other games if they like
("like Zelda, but in a style for kids"). Every turn the model returns values for every field it can infer, how sure it is
(sure / likely / guess), and the one field to ask about next. The server checks each value against the guide's allowed
lists (no invented ids), keeps `record.sure` for what the creator actually said, and never lets a guess overwrite it.
The right-hand panel **Your game so far** (`public/js/design-fields.js` is its field list) shows the record grouped as
How it plays / How it looks / Business case, with a guess or confirmed tag per field; the last answer's changes are
highlighted; a click opens a small editor, and a correction counts as confirmed. **Generate business case** and
**Generate detailed design document** hand the same record to the guide (`index.html?...&go=business|detailed`), which runs
the two AI routes. The guide and the chat share one record, so they can be mixed freely.

- **What the model is told:** the two skills in `server/skills/` (how to run the conversation, and how
  to decline politely when asked for something Forge cannot do), plus the allowed values for every field.
  The server checks every value the model returns against Forge's own data, so it can only ever choose
  from those lists.
- **Limits:** 20 messages a minute and 400 a day per address, 40 turns per conversation.

---

## The design document

The guide ends on **the finished design document** (`#/signoff`, built by `public/js/gdd-pro.js`): a cover that changes with the game type,
a one-page executive summary, mechanics and the core loop, art and design, levels, the business model, team and timeline and assets, a
technical breakdown (classes, interfaces, devices with counts, the patterns) and an appendix, each chapter with a "how close is it" meter
(your answers / AI-drafted / Forge's rules / missing). It is complete with no AI at all; an AI draft only replaces rule-written prose and is marked.
At the foot: **Download PDF** (A4, `gdd-pdf.js` structure `pro`), a chat that edits the text (`POST /api/gdd-edit`, `server/gdd-edit.mjs`, undoable),
and "I'm happy, sign off", which goes to **Downloads** (`#/downloads`: PDF, one-page brief, Markdown, the design record, a link). Notes: `support/gdd-pro-handoff.md`.

## The Course page

`public/course.html` shows one card per lesson, with a thumbnail that turns into a YouTube player (youtube-nocookie) only when clicked. The lessons live in one small file, `public/data/course.json`: each has an `id`, `title`, `description` and `youtube`. **To add a video, paste its YouTube id (the part after `youtu.be/` or `v=`) into that lesson's `youtube` field** and reload; an empty field shows "Video coming soon". The video files themselves are not in this repository (they are too big for GitHub); the videos are hosted on YouTube as unlisted.

## PIN gate

A light deterrent for the prototype, so a casual visitor to the published site meets an "Enter PIN number" pop-up first.
It is **not security**: nothing behind it is secret, and the PIN is **hard-coded on purpose** (`DEFAULT_PIN` in
`server/pin-gate.mjs`), so the live site needs no setup.

- **On by default.** Change the PIN in `server/pin-gate.mjs`, or set the environment variable `SITE_PIN` on the server to
  override it. `SITE_PIN=off` switches the gate off. A local server started with `--live` (the usual local run) leaves it
  off unless `SITE_PIN` is set; the test files that start the server set `SITE_PIN=off`.
- Without a valid cookie the server answers every request except `/healthz` (and the logo and fonts the PIN card wears)
  with the small PIN page, or `401` for scripts, pictures and `/api` calls. So the pages, data and AI routes are refused,
  not just hidden behind a pop-up.
- A right PIN sets a signed, `HttpOnly`, `SameSite=Lax` cookie (`Secure` on https) for 30 days. Five wrong tries in a row
  from one address lock it for a minute. The cookie is signed with `SITE_PIN_SECRET` if set, else a key derived from the PIN.

## Deploying to Google Cloud (continuous deployment)

### What the stack actually is

Detected from `package.json` and the tree, because it decides the whole image:

| | |
| --- | --- |
| Runtime | Node.js, ES modules (`"type": "module"`) |
| Dependencies | **none** - no `package-lock.json`, no `node_modules`, no `npm install` |
| Framework / bundler | **none** - no Vite, Next, React, TypeScript or Babel |
| Build step | **none** - `public/` is served to the browser exactly as committed |
| Server | `server.js`, a small zero-dependency static file server |

So there is nothing to compile and no dependency layer to cache. The image is a two-stage
build whose first stage is not a compiler but a **test gate**: it runs all three suites
while building, so a broken commit cannot produce an image. That stage copies the whole
repo, because the suites assert on real repo files — so `.dockerignore` must not exclude
them (a test enforces this; excluding them once broke the build).

> **Handing the cloud setup to someone else (or another AI assistant)?** Give them
> **[CLOUD_HANDOFF.md](CLOUD_HANDOFF.md)** — a self-contained brief covering what exists,
> what has and has not been verified, the exact commands in order, the IAM roles Cloud
> Build needs, and the security model.

### The container

`Dockerfile` is built for Cloud Run and honours its contract:

- reads the port from **`$PORT`**, falling back to **8080** (`resolvePort()` in `server.js`);
- binds **`0.0.0.0`**, so the platform's sidecar can reach it;
- runs as the unprivileged **`node`** user, never root;
- handles **SIGTERM** (`installGracefulShutdown()`) - `node` is PID 1 in the container, and a
  PID 1 process ignores signals it has no handler for, so without this every deploy and
  scale-down would SIGKILL the container and drop in-flight requests;
- answers **`/healthz`** with `{"status":"ok",...}` for startup and liveness probes;
- ships nothing but `server.js`, `package.json` and `public/` - the tests stay in the build stage.

`.dockerignore` keeps `node_modules`, `.git`, `.env*`, keys, caches and the local Windows
tooling out of the build context. `tests/` is deliberately **kept**: excluding it would break
the verify stage, and a test asserts the two files stay consistent.

Note there is no `HEALTHCHECK` in the Dockerfile on purpose - Cloud Run ignores it and runs
its own probes, which you can point at `/healthz`.

### Continuous deployment

1. Create the Docker repo and the trigger (exact commands are at the top of
   `cloudbuild.yaml`).
2. Push to `main` — Cloud Build runs the test suite, builds the image (running the tests
   again inside it), pushes to Artifact Registry and deploys the new revision to Cloud Run.

The pipeline passes `--port=8080` to match the app, `--memory=256Mi` (a static server needs
little), `--max-instances=4` as a cost cap and `--min-instances=0` so it scales to zero when
idle.

### Deploying by hand instead

```bash
gcloud builds submit --tag us-central1-docker.pkg.dev/PROJECT_ID/forgemvp/forgemvp
gcloud run deploy forgemvp --image=us-central1-docker.pkg.dev/PROJECT_ID/forgemvp/forgemvp \
  --region=us-central1 --platform=managed --allow-unauthenticated --port=8080
```

To run the image locally (needs a Docker daemon):

```bash
docker build -t forgemvp .
docker run --rm -p 8080:8080 -e PORT=8080 forgemvp
```

The same `public/` folder can also be dropped onto Firebase Hosting or a Cloud Storage
bucket as a pure static site, since there is no build step.

Future option: move the key server-side (Cloud Run environment variable / Secret Manager)
so all visitors share one key and nobody has to paste one. The client is written so the
model/key resolution is isolated in `public/js/settings.js` and `public/js/openrouter.js`,
so that swap is contained.

---

## Layout

```
public/
  index.html        Home page
  admin.html        Admin page (API key, model dropdown, connection test)
  chat.html         Chat test page
  css/styles.css
  js/config.js      Defaults, model seed list, localStorage wrapper, key helpers
  js/settings.js    Reads/writes the saved key + model
  js/openrouter.js  API client (test, ping, chat, streaming) - DOM-free, unit tested
  js/admin.js       Admin page wiring
  js/chat.js        Chat page wiring
  js/local-server-check.js  Classic script that rescues a page opened from disk
server.js           Zero-dependency static server (PORT/0.0.0.0, /healthz, ETag, SIGTERM)
start.bat           Start the server by hand, opens the browser
install-startup.bat   One-time: run ForgeMVP at every Windows logon
uninstall-startup.bat Undo the above
autostart-forgemvp.vbs  What the Startup entry actually runs (hidden server + browser)
tests/              Node test-runner suites (openrouter, server, container/deployment)
Dockerfile          Multi-stage Cloud Run image (verify stage + runtime stage)
.dockerignore       Build-context exclusions
cloudbuild.yaml     Continuous deployment pipeline
```

## Git

See [GIT_SYNC.md](GIT_SYNC.md) for the GitHub setup notes, or just run `sync.bat`
to stage, commit and push everything in one go.

## Style: colours, UI style and the preview panel

The Colours, UI style and Minimap pages show the game building up beside the questions (backdrop, character, UI kit and palette, all layered in the browser). 49 palettes plus "Make my own" (ColorHarmony rules). See [support/style-merge.md](support/style-merge.md); the picture generators live in the git-ignored `.local/style-pics`.
