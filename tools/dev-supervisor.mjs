/**
 * ForgeMVP - local always-on dev server.
 *
 * Runs `server.js --live` and keeps it running:
 *   - edits under public/ refresh open pages (server.js does that with --live);
 *   - an edit to server.js or anything in server/ restarts the server, and open pages refresh once it is back.
 *     The new code is loaded in a side process first: if it does not load, the running server carries on with the
 *     old code, so a half-finished edit does not take the site down;
 *   - .local/settings.ini can also hold GENMEDIA_BASE_URL (the AI service's address, not kept in the repository).
 *     The key is never read from there: it comes only from the environment;
 *   - a crash restarts the server after a short pause, backing off if it keeps failing;
 *   - a clean exit (for example "port already in use: another copy is running")
 *     stops the supervisor too, so logon never piles up duplicate copies.
 *
 * Started hidden at logon by autostart-forgemvp.vbs when .local/settings.ini has
 * LIVE=1. Output goes to .local/server.log, since there is no window to read it in.
 *
 *   node tools/dev-supervisor.mjs [--open]
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = path.join(ROOT, 'server.js');
const LOCAL_DIR = path.join(ROOT, '.local');
const LOG_FILE = path.join(LOCAL_DIR, 'server.log');
const MAX_LOG_BYTES = 2 * 1024 * 1024;

fs.mkdirSync(LOCAL_DIR, { recursive: true });
try {
  if (fs.statSync(LOG_FILE).size > MAX_LOG_BYTES) fs.renameSync(LOG_FILE, LOG_FILE + '.old');
} catch {
  // No log yet.
}
const log = fs.createWriteStream(LOG_FILE, { flags: 'a' });
const note = (message) => {
  const line = `[${new Date().toISOString()}] supervisor: ${message}\n`;
  log.write(line);
  process.stdout.write(line);
};

/** The AI service's address from .local/settings.ini, unless the environment already has one. */
function aiAddress() {
  if (process.env.GENMEDIA_BASE_URL) return {};
  try {
    const line = /^\s*GENMEDIA_BASE_URL\s*=\s*(\S+)/im.exec(fs.readFileSync(path.join(LOCAL_DIR, 'settings.ini'), 'utf8'));
    return line ? { GENMEDIA_BASE_URL: line[1] } : {};
  } catch {
    return {};
  }
}

let child = null;
let retry = null;
let restarting = false;
let failures = 0;
let firstStart = true;

function start() {
  clearTimeout(retry);
  const args = [SERVER, '--live'];
  if (firstStart && process.argv.includes('--open')) args.push('--open');
  firstStart = false;

  const startedAt = Date.now();
  child = spawn(process.execPath, args, { cwd: ROOT, env: { ...process.env, ...aiAddress() }, windowsHide: true });
  child.stdout.pipe(log, { end: false });
  child.stderr.pipe(log, { end: false });
  note(`started server (pid ${child.pid}) on port ${process.env.PORT || 8080}`);

  child.on('exit', (code, signal) => {
    child = null;
    if (restarting) {
      restarting = false;
      start();
      return;
    }
    if (code === 0) {
      note('server exited cleanly - stopping the supervisor');
      log.end(() => process.exit(0));
      return;
    }
    // A server that ran for a while before failing resets the backoff.
    failures = Date.now() - startedAt > 60000 ? 1 : failures + 1;
    const delay = Math.min(30000, 1000 * 2 ** (failures - 1));
    note(`server stopped (code ${code}, signal ${signal}) - restarting in ${delay / 1000}s`);
    retry = setTimeout(start, delay);
  });
}

function restart(reason) {
  note(`${reason} - restarting server`);
  if (child) {
    restarting = true;
    child.kill();
  } else {
    start();
  }
}

/**
 * The size and modified time of every server file. A watch event is not proof of an edit: on Windows just reading a
 * file can raise one, so a restart (which reads them all) would set off the next.
 */
function serverStamp() {
  const files = fs.readdirSync(path.join(ROOT, 'server'), { recursive: true }).map((f) => path.join(ROOT, 'server', f));
  return [SERVER, ...files]
    .map((f) => {
      try {
        const st = fs.statSync(f);
        return st.isDirectory() ? '' : `${f}|${st.size}|${st.mtimeMs}`;
      } catch {
        return '';
      }
    })
    .join('\n');
}

/** Whether the code on disk loads at all; server.js does not start listening when it is only imported. */
function loads(done) {
  const code = 'import(process.argv[1]).then(() => process.exit(0), (e) => { console.error(String(e && e.stack || e)); process.exit(1); })';
  execFile(process.execPath, ['-e', code, pathToFileURL(SERVER).href], { cwd: ROOT, windowsHide: true, timeout: 20000 }, (err, out, errText) => done(!err, errText));
}

let stamp = serverStamp();
let debounce = null;
function changed() {
  clearTimeout(debounce);
  debounce = setTimeout(() => {
    const now = serverStamp();
    if (now === stamp) return;
    stamp = now;
    loads((ok, why) => {
      if (stamp !== now) return; // edited again meanwhile: that edit has its own check
      if (ok) restart('server code changed');
      else note(`server code changed but does not load yet - keeping the running server\n${why}`);
    });
  }, 500);
}
// Watch the folders, not the files: editors and git often replace a file (write a new one, rename it
// over the old one), which ends a watch on the file itself.
fs.watch(ROOT, (event, filename) => {
  if (filename === 'server.js') changed();
});
fs.watch(path.join(ROOT, 'server'), { recursive: true }, changed);

const stop = () => {
  note('stop requested');
  child?.kill();
  log.end(() => process.exit(0));
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

start();
