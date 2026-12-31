/**
 * Smoke tests for the static server: path safety plus real HTTP fetches of the
 * three pages. Run:  node tests/server.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { readFile, writeFile, mkdtemp, rm, utimes } from 'node:fs/promises';

import {
  createServer,
  describeListenError,
  resolveRequestPath,
  injectLiveReload,
  LIVE_RELOAD_PATH,
  LIVE_RELOAD_SNIPPET,
  PUBLIC_DIR,
} from '../server.js';

/* The PIN gate (server/pin-gate.mjs) is on by default; these tests are about something else. */
process.env.SITE_PIN = 'off';

const ROOT = path.dirname(PUBLIC_DIR);

/* ----------------------------- path resolution ----------------------------- */

test('resolveRequestPath maps the routes we care about', () => {
  assert.equal(resolveRequestPath('/'), path.join(PUBLIC_DIR, 'index.html'));
  assert.equal(resolveRequestPath('/admin.html'), path.join(PUBLIC_DIR, 'admin.html'));
  assert.equal(resolveRequestPath('/chat.html'), path.join(PUBLIC_DIR, 'chat.html'));
  assert.equal(resolveRequestPath('/js/../js/admin.js'), path.join(PUBLIC_DIR, 'js', 'admin.js'));
  assert.equal(resolveRequestPath('/%61dmin.html'), path.join(PUBLIC_DIR, 'admin.html'));
});

test('resolveRequestPath refuses to escape the public folder', () => {
  // Plain ".." is already collapsed by URL parsing, so it lands inside public/ (and 404s).
  assert.equal(resolveRequestPath('/../../server.js'), path.join(PUBLIC_DIR, 'server.js'));
  // Percent-encoded traversal is decoded after parsing and must be rejected.
  assert.equal(resolveRequestPath('/..%2f..%2fserver.js'), null);
  assert.equal(resolveRequestPath('/..%2f..%2f..%2fWindows%2fwin.ini'), null);
  assert.equal(resolveRequestPath('/js/..%2f..%2fpackage.json'), null);
});

/* ----------------------------- real HTTP ----------------------------- */

test('the server serves every page and asset with the right content type', async (t) => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const cases = [
    ['/', 'text/html', /UEFN Game Guide/],
    ['/', 'text/html', /css\/guide\.css/],
    ['/', 'text/html', /js\/guide\/app\.js/],
    ['/data/uefn_device_logic.json', 'application/json', /"game_types"/],
    ['/index.html', 'text/html', /href="admin\.html"/],
    ['/admin.html', 'text/html', /OpenRouter API key/],
    ['/admin.html', 'text/html', /choose the llm/i],
    ['/chat.html', 'text/html', /Chat test/],
    ['/css/styles.css', 'text/css', /--accent/],
    ['/js/config.js', 'text/javascript', /deepseek\/deepseek-v4\.1-flash/],
    ['/js/openrouter.js', 'text/javascript', /chat\/completions/],
    ['/js/admin.js', 'text/javascript', /testConnection/],
    ['/js/chat.js', 'text/javascript', /chatStream/],
    ['/assets/logo.svg', 'image/svg+xml', /<svg/],
    ['/assets/admin-logo.svg', 'image/svg+xml', /<svg/],
  ];

  for (const [pathname, type, bodyMatch] of cases) {
    const res = await fetch(base + pathname);
    const body = await res.text();
    assert.equal(res.status, 200, `${pathname} should load`);
    assert.ok(res.headers.get('content-type').includes(type), `${pathname} content type was ${res.headers.get('content-type')}`);
    assert.match(body, bodyMatch, `${pathname} contents`);
    // Must revalidate (no-cache + a strong ETag) rather than being blindly reused.
    assert.match(res.headers.get('cache-control'), /no-cache/, `${pathname} must revalidate`);
    assert.ok(res.headers.get('etag'), `${pathname} must carry an ETag or edits can go unseen`);
  }
});

test('every page links the admin page from its header', async (t) => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const home = await (await fetch(`${base}/`)).text();
  /* The header logo is the reset to the start of the guide (the architecture spec is explicit about
   * this); Admin, the header's one action, is the library's secondary control as of 1.2.0, and the mark is
   * the app's own component as of 1.2.1, when the legacy pill class stopped being drawn around it. */
  assert.match(home, /<a class="sh-logo" href="#\/home"/, 'the home page logo resets to the start of the guide');
  assert.match(home, /<img src="assets\/logo_epic\.svg"/, 'the header mark is the Epic logo 1.2.1 names');
  assert.match(home, /<a class="sh-btn sh-btn-secondary[^"]*" href="admin\.html"/, 'the Admin action reaches the admin page');
  /* The footer's system status carries the plain admin link, in the wording the spec gives it. */
  assert.match(home, /href="admin\.html"[^>]*>Go to admin page</, 'home page has a plain admin link');

  const admin = await (await fetch(`${base}/admin.html`)).text();
  /* The admin and chat pages take the shared shell header too now: the mark is the app's own component,
     one logo (no duplicate Home), and the same hamburger as every other page. */
  assert.match(admin, /<a class="sh-logo" href="index\.html"/, 'admin page logo links home');

  const chat = await (await fetch(`${base}/chat.html`)).text();
  assert.match(chat, /<a class="sh-logo" href="index\.html"/, 'chat page logo links home');
});

test('unknown paths return a helpful 404', async (t) => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const res = await fetch(`${base}/nope.html`);
  assert.equal(res.status, 404);
  assert.match(await res.text(), /Back to the home page/);
});

test('a video is served as video, over a byte range', async (t) => {
  /* One bug from the reader's side: a walkthrough step whose video was sitting right there in
   * public/videos/ showed "Video slot — drop the file in videos/ with exactly this name" instead of a
   * player. It was two faults in the same response. The file went out as
   * `application/octet-stream`, and this server sets `X-Content-Type-Options: nosniff` on everything,
   * so the browser was not allowed to sniff past that and refused the media. And it went out whole and
   * only whole — no `Accept-Ranges` — which is what stops a player seeking, and what makes an MP4 whose
   * index sits at the end of the file unreadable without downloading every byte of it first. On a
   * 260 MB walkthrough that is indistinguishable from a video that never loads. */
  const dir = await mkdtemp(path.join(os.tmpdir(), 'forge-video-'));
  const bytes = Buffer.from('0123456789abcdef');
  await writeFile(path.join(dir, 'clip.mp4'), bytes);
  const server = createServer(dir);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  /* This test makes six requests over one keep-alive connection, and `close()` alone waits for it to go
   * idle — three seconds of a suite that otherwise runs in one. */
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });

  const whole = await fetch(`${base}/clip.mp4`);
  assert.equal(whole.status, 200);
  assert.equal(whole.headers.get('content-type'), 'video/mp4', 'a video served as octet-stream cannot play past nosniff');
  assert.equal(whole.headers.get('accept-ranges'), 'bytes', 'a player has to be told it may ask for part of the file');

  const part = await fetch(`${base}/clip.mp4`, { headers: { Range: 'bytes=4-7' } });
  assert.equal(part.status, 206, 'a ranged request is answered with the range');
  assert.equal(part.headers.get('content-range'), `bytes 4-7/${bytes.length}`);
  assert.equal(await part.text(), '4567');

  /* The suffix form is the one that matters most, because it is how a player reads the index at the end
   * of an MP4 without fetching the video to find it. */
  const tail = await fetch(`${base}/clip.mp4`, { headers: { Range: 'bytes=-4' } });
  assert.equal(tail.status, 206);
  assert.equal(tail.headers.get('content-range'), `bytes 12-15/${bytes.length}`);
  assert.equal(await tail.text(), 'cdef');

  /* Anything this server will not serve is answered with the whole file rather than refused: a full 200
   * is a correct response to a range it does not understand, and a 416 would be a player with nothing. */
  for (const header of ['bytes=99-', 'bytes=abc', 'bytes=8-2', 'bytes=-']) {
    const res = await fetch(`${base}/clip.mp4`, { headers: { Range: header } });
    assert.equal(res.status, 200, `${header} should fall back to the whole file`);
    assert.equal((await res.text()).length, bytes.length, `${header} should send the whole file`);
  }
});

test('live reload is off by default, so production pages are served untouched', async (t) => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const html = await (await fetch(`${base}/`)).text();
  assert.equal(html, await readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8'));
  assert.equal((await fetch(`${base}${LIVE_RELOAD_PATH}`)).status, 404);
});

test('with live reload on, pages get the reload script and changes are announced', async (t) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'forge-live-'));
  await writeFile(path.join(dir, 'index.html'), '<!doctype html><body><p>hi</p></body>');
  const server = createServer(dir, { live: true });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });

  const res = await fetch(`${base}/`);
  const html = await res.text();
  assert.ok(html.includes(LIVE_RELOAD_SNIPPET + '</body>'), 'the script goes just before </body>');
  assert.equal(Number(res.headers.get('content-length')), Buffer.byteLength(html));

  const poll = async () => {
    const r = await fetch(`${base}${LIVE_RELOAD_PATH}`);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    return r.text();
  };
  const before = await poll();
  assert.match(before, /^\w+\.\d+$/, 'the version is the boot id and a change count');
  assert.equal(await poll(), before, 'nothing changed, so the version is stable');

  await writeFile(path.join(dir, 'index.html'), '<!doctype html><body><p>changed</p></body>');
  const deadline = Date.now() + 5000;
  let after = before;
  while (after === before && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    after = await poll();
  }
  assert.notEqual(after, before, 'a file change bumps the version, so open pages reload');
});

test('live reload ignores a file being read, and reloads only for a real edit', async (t) => {
  // On Windows the first read of a file in an hour updates its last-access time, and
  // fs.watch reports that as a change: serving a page's images reloaded every open page.
  const dir = await mkdtemp(path.join(os.tmpdir(), 'forge-live-'));
  const file = path.join(dir, 'icon.webp');
  await writeFile(file, 'picture');
  const written = new Date(Math.floor(Date.now() / 1000) * 1000); // whole seconds, so it survives being set again
  await utimes(file, written, written);
  const server = createServer(dir, { live: true });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });
  const poll = async () => (await fetch(`${base}${LIVE_RELOAD_PATH}`)).text();
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const before = await poll();
  await utimes(file, new Date(Date.now() + 60_000), written); // last-access time only, as a read does
  await (await fetch(`${base}/icon.webp`)).arrayBuffer();
  await wait(600);
  assert.equal(await poll(), before, 'a read is not an edit: open pages stay put');

  await writeFile(file, 'a new picture');
  const deadline = Date.now() + 5000;
  let after = before;
  while (after === before && Date.now() < deadline) {
    await wait(50);
    after = await poll();
  }
  assert.notEqual(after, before, 'a real edit still reloads');
});

test('live reload never holds a connection open', async (t) => {
  // Browsers allow six connections per host: a held-open stream per tab starved
  // every other request once six tabs were open.
  const dir = await mkdtemp(path.join(os.tmpdir(), 'forge-live-'));
  const server = createServer(dir, { live: true });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });
  const res = await fetch(`http://127.0.0.1:${server.address().port}${LIVE_RELOAD_PATH}`);
  assert.doesNotMatch(res.headers.get('content-type'), /event-stream/);
  assert.ok(res.headers.get('content-length'), 'a complete, sized response, so the socket is freed');
  await res.text();
  assert.doesNotMatch(LIVE_RELOAD_SNIPPET, /EventSource/);
  assert.match(LIVE_RELOAD_SNIPPET, /document\.hidden/, 'hidden tabs do not poll');
});

test('injectLiveReload works with and without a closing body tag', () => {
  assert.equal(injectLiveReload('<p>a</p></body></html>'), '<p>a</p>' + LIVE_RELOAD_SNIPPET + '</body></html>');
  assert.equal(injectLiveReload('<p>a</p>'), '<p>a</p>' + LIVE_RELOAD_SNIPPET);
});

test('a revalidated request gets 304, so unchanged files are not resent', async (t) => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const first = await fetch(`${base}/js/config.js`);
  const etag = first.headers.get('etag');
  await first.text();
  assert.ok(etag, 'the first response must expose an ETag');

  const second = await fetch(`${base}/js/config.js`, { headers: { 'If-None-Match': etag } });
  assert.equal(second.status, 304, 'an unchanged file must answer 304');
  assert.equal((await second.text()).length, 0, 'a 304 must not carry a body');

  // A stale validator must still get the real content.
  const third = await fetch(`${base}/js/config.js`, { headers: { 'If-None-Match': '"stale"' } });
  assert.equal(third.status, 200);
  assert.ok((await third.text()).length > 0);
});

test('the Admin link in the markup matches the admin page filename', async (t) => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const home = await (await fetch(`${base}/`)).text();

  /* The header's Admin action is the admin entry point, and its target has to be a real file. */
  const target = home.match(/class="sh-btn sh-btn-secondary[^"]*" href="([^"]+)"/)?.[1];
  assert.ok(target, 'the home page header carries an Admin action');

  const res = await fetch(`${base}/${target}`);
  await res.text();
  assert.equal(res.status, 200, 'the Admin action target exists');

  /* The logo no longer names a file: it resets to the start of the guide, so there is nothing to 404. */
  const logo = home.match(/<a class="sh-logo" href="([^"]+)"/)?.[1];
  assert.equal(logo, '#/home', 'the logo is a reset to the home route');
  /* The mark it draws, on the other hand, is a real file, and it is the one 1.2.1 names. */
  const mark = home.match(/<img src="(assets\/logo_epic\.svg)"/)?.[1];
  assert.ok(mark, 'the header draws the Epic mark');
  const markRes = await fetch(`${base}/${mark}`);
  assert.equal(markRes.status, 200, 'the Epic mark is served');
});

test('every element id the page scripts look up exists in its markup', async () => {
  const pairs = [
    ['js/admin.js', 'admin.html'],
    ['js/chat.js', 'chat.html'],
    ['js/guide/app.js', 'index.html'],
  ];

  for (const [script, page] of pairs) {
    const js = await readFile(path.join(PUBLIC_DIR, script), 'utf8');
    const html = await readFile(path.join(PUBLIC_DIR, page), 'utf8');

    const ids = [...js.matchAll(/(?:el|getElementById)\(\s*'([^']+)'\s*\)/g)].map((m) => m[1]);
    assert.ok(ids.length > 0, `${script} should look up element ids`);

    for (const id of new Set(ids)) {
      assert.ok(html.includes(`id="${id}"`), `${page} is missing id="${id}" required by ${script}`);
    }
  }
});

test('the pages load their scripts as ES modules', async () => {
  for (const page of ['index.html', 'admin.html', 'chat.html']) {
    const html = await readFile(path.join(PUBLIC_DIR, page), 'utf8');
    assert.match(html, /<link rel="stylesheet" href="css\/styles\.css"/, `${page} loads the stylesheet`);
    // index.html's app is the guide, whose module lives under js/guide/.
    assert.match(html, /<script type="module" src="js\/[a-z/]+\.js"(?: onerror="[^"]+")?><\/script>/, `${page} loads a module script`);
  }
});

/* ------------- regression guards for the file:// trap ------------- */

test('every page detects being opened from disk and warns the user', async () => {
  for (const page of ['index.html', 'admin.html', 'chat.html']) {
    const html = await readFile(path.join(PUBLIC_DIR, page), 'utf8');
    // A plain (non-module) inline script, because module scripts never run on file://.
    assert.match(
      html,
      /location\.protocol === 'file:' \? 'opened-from-disk' : 'served-over-http'/,
      `${page} must detect the file:// protocol with an inline script`
    );
    assert.match(html, /class="status warn local-server-warning"/, `${page} must contain the warning banner`);
    assert.match(html, /href="http:\/\/localhost:8080\//, `${page} must link to the servable URL`);
    assert.match(html, /install-startup\.bat/, `${page} must tell the user about the one-time installer`);
  }
});

test('the banner is hidden when the page is served over http', async () => {
  const css = await readFile(path.join(PUBLIC_DIR, 'css', 'styles.css'), 'utf8');
  assert.match(css, /\.local-server-warning \{ display: none; \}/);
  assert.match(css, /html\.opened-from-disk \.local-server-warning \{ display: block; \}/);
});

test('admin, chat and the guide detect a module that never loaded', async () => {
  const pages = [
    ['index.html', 'js/guide/app.js'],
    ['admin.html', 'js/admin.js'],
    ['chat.html', 'js/chat.js'],
  ];

  for (const [page, script] of pages) {
    const html = await readFile(path.join(PUBLIC_DIR, page), 'utf8');
    const js = await readFile(path.join(PUBLIC_DIR, script), 'utf8');

    assert.match(html, /id="scriptFailure"/, `${page} needs the "scripts did not load" notice`);
    assert.match(html, /document\.documentElement\.dataset\.appReady !== 'true'/, `${page} needs the watchdog`);
    assert.match(
      html,
      /document\.getElementById\('scriptFailure'\)/,
      `${page} watchdog must reveal #scriptFailure`
    );
    assert.ok(html.includes('id="scriptFailure"') && html.includes("getElementById('scriptFailure')"),
      `${page} watchdog target must exist in the same page`);
    assert.match(js, /document\.documentElement\.dataset\.appReady = 'true'/, `${script} must flag itself as ready`);
  }
});

test('start.bat launches the server with a browser and no install step', async () => {
  const bat = await readFile(path.join(ROOT, 'start.bat'), 'utf8');
  assert.match(bat, /node server\.js --open/, 'start.bat runs the server in open mode');
  assert.match(bat, /where node/i, 'start.bat checks that Node is installed');
  assert.match(bat, /cd \/d "%~dp0"/, 'start.bat works from any working directory');
});

test('describeListenError turns a busy port into advice, not a crash', () => {
  const busy = describeListenError(Object.assign(new Error('listen EADDRINUSE'), { code: 'EADDRINUSE' }), 8080);
  assert.equal(busy.alreadyRunning, true);
  assert.match(busy.message, /already in use/);
  assert.match(busy.message, /http:\/\/localhost:8080\/admin\.html/);

  const denied = describeListenError(Object.assign(new Error('listen EACCES'), { code: 'EACCES' }), 80);
  assert.equal(denied.alreadyRunning, false);
  assert.match(denied.message, /Permission denied/);

  assert.equal(describeListenError(new Error('boom'), 8080).alreadyRunning, false);
  assert.match(describeListenError(new Error('boom'), 8080).message, /boom/);
});

test('the logon launcher starts a hidden server and opens the admin page', async () => {
  const vbs = await readFile(path.join(ROOT, 'autostart-forgemvp.vbs'), 'utf8');

  assert.match(vbs, /\\server\.js"""/, 'launcher runs server.js by default');
  assert.match(vbs, /command & " --open"/, 'launcher opens the page unless OPEN=0');
  assert.match(vbs, /Setting\("PORT", "8080"\)/, 'the port defaults to 8080 without local settings');
  assert.match(vbs, /\\tools\\dev-supervisor\.mjs/, 'LIVE=1 runs the always-on dev supervisor');
  assert.match(vbs, /, 0, False/, 'the server window is hidden and not waited on');
  assert.match(vbs, /GetParentFolderName\(WScript\.ScriptFullName\)/, 'repo folder is derived from the script location');
  assert.match(vbs, /where node/, 'launcher looks up node.exe on PATH');
  assert.match(vbs, /%ProgramFiles%\\nodejs\\node\.exe/, 'launcher falls back to the default install path');
  assert.match(vbs, /MsgBox/, 'launcher reports a missing Node.js install');
  // "file://" may appear in the comments explaining why this exists; a real file URL
  // (file:///C:/...) must never be a target.
  assert.doesNotMatch(vbs, /file:\/\/\//, 'the launcher must never use a file:// path');
});

test('the installer registers the launcher in Startup and adds a desktop shortcut', async () => {
  const bat = await readFile(path.join(ROOT, 'install-startup.bat'), 'utf8');

  assert.match(bat, /%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Startup/, 'writes into the per-user Startup folder');
  assert.match(bat, /CreateShortcut\('%LNK%'\)/, 'creates the Startup shortcut');
  assert.match(bat, /TargetPath = 'wscript\.exe'/, 'the shortcut runs the launcher via wscript');
  assert.match(bat, /autostart-forgemvp\.vbs/, 'the shortcut points at the launcher in the repo, so later edits still apply');
  assert.match(bat, /set "LABEL=ForgeMVP Admin"/, 'the desktop shortcut is named ForgeMVP Admin by default');
  assert.match(bat, /URLFILE=%DESKTOP%\\%LABEL%\.url/, 'creates a desktop shortcut');
  assert.match(bat, /set "URLHOST=localhost"/, 'defaults to localhost');
  assert.match(bat, /set "PORT=8080"/, 'defaults to port 8080');
  assert.match(bat, /set "PAGE=admin\.html"/, 'defaults to the admin page');
  assert.match(bat, /SERVERURL=http:\/\/%URLHOST%:%PORT%\/%PAGE%/, 'the desktop shortcut opens the served page');
  assert.match(bat, /\.local\\settings\.ini/, 'reads per-copy settings');
  assert.match(bat, /TESTMODE/, 'supports a dry run so the installer can be checked safely');
  assert.doesNotMatch(bat, /file:\/\/\//, 'the installer must never use a file:// path');
});

test('a hand-start reads the same settings file as the logon entry', async () => {
  // start.bat ran `node server.js --open` whatever .local/settings.ini said, so the one setting that
  // changes how a copy behaves - LIVE, which refreshes open pages when a file under public/ changes -
  // was honoured at logon and ignored the moment the server was started by hand from this file.
  const bat = await readFile(path.join(ROOT, 'start.bat'), 'utf8');

  assert.match(bat, /\.local\\settings\.ini/, 'reads per-copy settings');
  assert.match(bat, /set "PORT=8080"/, 'defaults to port 8080');
  assert.match(bat, /if "%LIVE%"=="1"/, 'honours LIVE from the settings file');
  assert.match(bat, /node tools\\dev-supervisor\.mjs/, 'LIVE=1 runs the supervisor, which passes --live');
  assert.match(bat, /node server\.js --open/, 'and otherwise the plain server still opens the browser');
  assert.doesNotMatch(bat, /file:\/\/\//, 'never a file:// path');
});

test('the uninstaller removes both shortcuts', async () => {
  const bat = await readFile(path.join(ROOT, 'uninstall-startup.bat'), 'utf8');
  assert.match(bat, /del "%LNK%"/, 'removes the Startup shortcut');
  assert.match(bat, /del "%URLFILE%"/, 'removes the desktop shortcut');
});

test('a file:// page hands over to the server instead of dead-ending', async () => {
  const rescue = await readFile(path.join(PUBLIC_DIR, 'js', 'local-server-check.js'), 'utf8');

  assert.match(rescue, /location\.protocol !== 'file:'/, 'does nothing when already served over http');
  assert.match(rescue, /mode: 'no-cors'/, 'probes the server without needing CORS headers');
  assert.match(rescue, /location\.replace\(target\)/, 'redirects to the working URL when the server answers');
  assert.match(rescue, /not answering|did not answer/, 'explains the problem when the server is down');
  assert.doesNotMatch(rescue, /^\s*import\s/m, 'must stay a classic script: modules never load on file://');
});

test('every page loads the rescue script and names a probe target', async () => {
  for (const page of ['index.html', 'admin.html', 'chat.html']) {
    const html = await readFile(path.join(PUBLIC_DIR, page), 'utf8');
    assert.match(html, /<script src="js\/local-server-check\.js"><\/script>/, `${page} loads the rescue script`);
    assert.doesNotMatch(html, /<script type="module" src="js\/local-server-check\.js">/, `${page} must load it as a classic script`);
    assert.match(html, /id="probeNote"/, `${page} needs somewhere to report the probe result`);
    assert.match(html, /install-startup\.bat/, `${page} must tell the user about the one-time installer`);
  }
});

test('the mockups that cannot work from disk hand over to the server too', async () => {
  /* These are the mockups with a real dependency on an origin: the randomiser loads its logic as
   * an ES module and fetches its JSON, the questions page fetches its data. A browser blocks both
   * on file://, so double-clicking either one left a styled, dead page - the worst kind, because
   * everything looks fine until nothing responds. */
  for (const page of ['concepts/randomiser-1-slots/index.html', 'concepts/questions-1-default/index.html']) {
    const html = await readFile(path.join(PUBLIC_DIR, page), 'utf8');
    assert.match(
      html,
      /<script src="\.\.\/\.\.\/js\/local-server-check\.js"><\/script>/,
      `${page} loads the rescue script`
    );
  }

  /* And the rescue has to name the page, not just its file name. A mockup sits two folders down,
   * so the old last-segment redirect answered file:///.../questions-1-default/index.html with
   * http://localhost:8080/index.html - the home page, not the mockup. */
  const rescue = await readFile(path.join(PUBLIC_DIR, 'js', 'local-server-check.js'), 'utf8');
  assert.match(rescue, /function pagePath\(\)/, 'the rescue works out where the page lives');
  assert.match(rescue, /origin \+ '\/' \+ pagePath\(\)/, 'the redirect is built from that full path');
});
