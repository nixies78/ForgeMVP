/**
 * ForgeMVP - zero-dependency static web server.
 *
 * Serves the `public/` folder. Run with:  npm start   (or  node server.js)
 * Override the port with:                 set PORT=8080 && npm start
 *
 * The site is plain static HTML/CSS/JS (no build step), so the same `public/`
 * folder can be deployed as-is to Google Cloud (Cloud Run / Firebase Hosting /
 * a GCS bucket) when you turn on continuous deployment.
 *
 * Cloud Run contract: the port comes from $PORT (falling back to 8080), the
 * socket binds 0.0.0.0 so the platform's sidecar can reach it, /healthz answers
 * for probes, and SIGTERM is handled explicitly - `node` runs as PID 1 in the
 * container, where a signal with no handler is ignored and the platform would
 * have to SIGKILL the container mid-request.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { CHAT_PATH, createDesignChatHandler } from './server/design-chat.mjs';
import { FEEDBACK_PATH, createFeedbackHandler } from './server/feedback.mjs';
import { BUSINESS_PATH, createBusinessHandler } from './server/business-fill.mjs';
import { GDD_WRITE_PATH, createGddWriteHandler } from './server/gdd-write.mjs';
import { GDD_FRONT_PATH, createGddFrontHandler } from './server/gdd-front.mjs';
import { GDD_CHECK_PATH, createGddCheckHandler } from './server/gdd-sheet.mjs';
import { GDD_EDIT_PATH, createGddEditHandler } from './server/gdd-edit.mjs';
import { DESCRIBE_ANSWERS_PATH, createDescribeAnswersHandler } from './server/describe-answers.mjs';
import { CHARACTER_SKETCH_PATH, createCharacterSketchHandler } from './server/character-sketch.mjs';
import { LOGO_PATH, createLogoHandler } from './server/logo-draw.mjs';
import { WORLD_READ_PATH, createWorldReadHandler } from './server/world-read.mjs';
import { SCENE_IDEAS_PATH, createSceneIdeasHandler } from './server/scene-ideas.mjs';
import { TITLE_PICTURES_PATH, createTitlePicturesHandler } from './server/title-pictures.mjs';
import { CAST_READ_PATH, createCastReadHandler } from './server/cast-read.mjs';
import { TITLE_IDEAS_PATH, createTitleIdeasHandler } from './server/title-ideas.mjs';
import { IDEA_QUESTIONS_PATH, createIdeaQuestionsHandler } from './server/idea-questions.mjs';
import { CHARACTER_IDEAS_PATH, createCharacterIdeasHandler } from './server/character-ideas.mjs';
import { TEST_RUNS_PATH, createTestRunsHandler } from './server/test-runs.mjs';
import { createPinGate } from './server/pin-gate.mjs';
import { createVersioner } from './server/versioning.mjs';
import { VERSION_PATH, createVersion, injectVersion } from './server/version.mjs';
import { shouldCompress, pickEncoding, compressed, cacheControlFor } from './server/compress.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * One question to one of the handlers below. What goes wrong in it is that question's answer and a line in the log, never the end of the server:
 * on 30 December one bad line in the drawing stopped it for everybody, and the page of somebody else said that the AI did not answer.
 */
export function answered(handler, req, res) {
  return Promise.resolve().then(() => handler(req, res)).catch((e) => {
    console.error(`[server] ${String(req.url || '').split('?')[0]} failed:`, (e && e.stack) || e);
    if (res.headersSent) { res.end(); return; }
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: false, reason: 'failed' }));
  });
}

/** The design chat's handler, made on the first chat request (see createServer). */
let chatHandler = null;
let businessHandler = null;
let gddWriteHandler = null;
let gddFrontHandler = null;
let gddCheckHandler = null;
let gddEditHandler = null;
let describeAnswersHandler = null;
let worldReadHandler = null;
let sceneIdeasHandler = null;
let characterIdeasHandler = null;
let castReadHandler = null;
let ideaQuestionsHandler = null;
let titleIdeasHandler = null;
let characterSketchHandler = null;
let logoHandler = null;
let titlePicturesHandler = null;
/** The feedback list's handler (server/feedback.mjs), made on first use. */
let feedbackHandler = null;
let testRunsHandler = null;

/** The feedback pop-out, added to every page the app serves (public/js/feedback-widget.js). */
export const FEEDBACK_SNIPPET = '<script type="module" src="/js/feedback-widget.js"></script>';

/** Put the feedback pop-out's script just before </body>. */
export function injectFeedback(html) {
  if (html.includes('feedback-widget.js')) return html;
  const at = html.lastIndexOf('</body>');
  return at === -1 ? html + FEEDBACK_SNIPPET : html.slice(0, at) + FEEDBACK_SNIPPET + html.slice(at);
}

export const PUBLIC_DIR = path.join(__dirname, 'public');

/** Cloud Run injects PORT; 8080 is the documented fallback. */
export const DEFAULT_PORT = 8080;
export const DEFAULT_HOST = '0.0.0.0';

/** Resolve the port from the environment the same way everywhere. */
export function resolvePort(env = process.env) {
  const fromEnv = Number(env.PORT);
  return Number.isInteger(fromEnv) && fromEnv > 0 && fromEnv < 65536 ? fromEnv : DEFAULT_PORT;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  // Video and audio. These matter more than their size suggests: every response below carries
  // `X-Content-Type-Options: nosniff`, and a browser that is told a video is
  // `application/octet-stream` will not play it — it does not sniff the bytes past a nosniff
  // header. Without these entries each walkthrough video answered 200 with the wrong type, the
  // player raised an error, and the page fell back to its "video slot" placeholder with the file
  // sitting right there on disk.
  '.mp4': 'video/mp4',
  '.m4v': 'video/x-m4v',
  '.webm': 'video/webm',
  '.ogv': 'video/ogg',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
};

/** Resolve a request URL to a file inside PUBLIC_DIR, or null if it escapes. */
export function resolveRequestPath(urlPath, publicDir = PUBLIC_DIR) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(urlPath, 'http://localhost').pathname);
  } catch {
    return null;
  }

  if (pathname.endsWith('/')) pathname += 'index.html';
  if (pathname === '') pathname = '/index.html';

  const target = path.resolve(publicDir, '.' + pathname);
  const root = path.resolve(publicDir);
  const rel = path.relative(root, target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null; // path traversal attempt
  return target;
}

/** Strong validator, so a revalidating browser only refetches what really changed. */
export function makeEtag(stat) {
  return `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
}

/** Whether the client's If-None-Match already matches our ETag. */
export function etagMatches(ifNoneMatch, etag) {
  if (!ifNoneMatch || !etag) return false;
  return ifNoneMatch
    .split(',')
    .map((part) => part.trim())
    .some((part) => part === etag || part === '*');
}

/**
 * One byte range out of a `Range: bytes=…` header, or null when there is nothing to honour.
 *
 * Only the three forms a media player actually sends are understood — `bytes=start-end`,
 * `bytes=start-` and `bytes=-suffix` — and only as a single range, which is all a browser ever asks
 * for a video. Anything else, including a range that starts past the end of the file, is answered
 * with the whole file: a full 200 is a correct response to a range this server will not serve, and
 * it is what a player sends for its first request anyway.
 */
export function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if (!match) return null;
  const [, from, to] = match;
  if (from === '' && to === '') return null;

  let start;
  let end;
  if (from === '') {
    /* `bytes=-500`: the last 500 bytes. This is the request that matters most for video, because an
     * MP4 keeps its index at the end of the file — without it a player has to download the whole
     * video before it can read a single frame, which on a 260 MB walkthrough looks like a video that
     * simply does not load. */
    const suffix = Number(to);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(from);
    end = to === '' ? size - 1 : Number(to);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  }

  if (start >= size || start > end) return null;
  return { start, end: Math.min(end, size - 1) };
}

/** Liveness payload for Cloud Run / monitoring probes. */
export function healthPayload() {
  return {
    status: 'ok',
    service: 'forgemvp',
    uptimeSeconds: Math.round(process.uptime()),
  };
}

/**
 * Live reload (local development only, off unless --live is passed).
 *
 * Every HTML page gets a tiny script that asks /__livereload for the current
 * version (boot id + change count) about once a second, and refreshes the page
 * when it changes: a file under public/ changed, or the server restarted after a
 * server.js edit. Cloud Run never passes --live, so production pages are served
 * byte-for-byte as they are on disk.
 *
 * Why polling and not a held-open EventSource: browsers allow only six HTTP/1.1
 * connections per host, and an EventSource holds one for as long as the tab is
 * open. With six or more tabs on the site every slot was taken, so new pages and
 * images queued for minutes. A poll is a short request that frees its slot at once,
 * and hidden tabs do not poll at all.
 */
export const LIVE_RELOAD_PATH = '/__livereload';
export const LIVE_RELOAD_INTERVAL_MS = 1000;
export const LIVE_RELOAD_SNIPPET =
  '<script>(function(){var seen=null;function check(){if(document.hidden)return;' +
  'fetch("' +
  LIVE_RELOAD_PATH +
  '",{cache:"no-store"}).then(function(r){return r.ok?r.text():null;}).then(function(v){' +
  'if(!v)return;if(seen&&v!==seen){location.reload();return;}seen=v;}).catch(function(){});}' +
  'check();setInterval(check,' +
  LIVE_RELOAD_INTERVAL_MS +
  ');document.addEventListener("visibilitychange",check);})();</script>';

/** Put the live-reload script just before </body>, or at the end if there is none. */
export function injectLiveReload(html) {
  const at = html.lastIndexOf('</body>');
  return at === -1 ? html + LIVE_RELOAD_SNIPPET : html.slice(0, at) + LIVE_RELOAD_SNIPPET + html.slice(at);
}

/** A file's content stamp (modified time and size), or null when it is not there. */
function contentStamp(file) {
  try {
    const s = fs.statSync(file);
    return s.isDirectory() ? 'dir' : `${s.mtimeMs}:${s.size}`;
  } catch {
    return null;
  }
}

function createLiveReload(publicDir) {
  const bootId = Date.now().toString(36);
  let changes = 0;
  let changedAt = 0;
  let timer = null;
  let watcher = null;
  let root = publicDir;

  // A watch event is not proof of an edit. On Windows the first read of a file in
  // an hour updates its last-access time, and fs.watch reports that as a "change":
  // so serving a page's images and scripts bumped the version, and every open page
  // reloaded itself just after loading. Each event is checked against the file's
  // modified time and size, and only a real edit, a new file or a deleted one counts.
  const stamps = new Map();
  const pending = new Set();
  let unknown = false;

  const settle = () => {
    let changed = unknown;
    unknown = false;
    for (const rel of pending) {
      const now = contentStamp(path.join(root, rel));
      if (now === 'dir') continue; // folders change when their files do; those events come too
      if (stamps.get(rel) !== now) changed = true;
      if (now === null) stamps.delete(rel);
      else stamps.set(rel, now);
    }
    pending.clear();
    if (changed) {
      changes += 1;
      changedAt = Date.now();
    }
  };

  try {
    // Watch the real path: on Windows a short 8.3 path (C:\Users\EDWARD~1\...)
    // makes libuv's recursive watcher abort the whole process on the first event.
    root = fs.realpathSync.native(publicDir);
    for (const rel of fs.readdirSync(root, { recursive: true })) {
      const stamp = contentStamp(path.join(root, rel));
      if (stamp && stamp !== 'dir') stamps.set(rel, stamp);
    }
    watcher = fs.watch(root, { recursive: true }, (event, filename) => {
      if (filename) pending.add(path.normalize(String(filename)));
      else unknown = true; // the platform did not say which file: assume an edit
      // Editors and git write several files in a burst: wait for it to settle.
      clearTimeout(timer);
      timer = setTimeout(settle, 150);
    });
  } catch (err) {
    console.error(`  Live reload could not watch ${publicDir}: ${err.message}`);
  }

  return {
    /** When an edit was last seen (ms), or 0 when there has been none since the server started. */
    changedAt: () => changedAt,
    handle(req, res) {
      const body = `${bootId}.${changes}`;
      res.writeHead(200, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'no-store',
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    },
    close() {
      clearTimeout(timer);
      watcher?.close();
    },
  };
}

export function createServer(publicDir = PUBLIC_DIR, { live = false, feedback = false, sitePin = process.env.SITE_PIN, versioned = false, version = false, buildFile } = {}) {
  /* Versioned URLs, year-long caching and module preloading (server/versioning.mjs): production only. */
  const ver = versioned && !live ? createVersioner(publicDir) : null;
  /* The PIN gate (server/pin-gate.mjs): on by default; SITE_PIN overrides the PIN or, as off, switches it off. A --live
   * (local development) server leaves it off unless SITE_PIN is set. */
  const pinGate = createPinGate({ pin: live && !sitePin ? 'off' : sitePin });
  const liveReload = live ? createLiveReload(publicDir) : null;
  /* When this copy last changed, for the line at the foot of every page (server/version.mjs). */
  const versionNow = version
    ? createVersion({ targets: [publicDir, path.join(__dirname, 'server'), path.join(__dirname, 'server.js')], buildFile, watched: () => (liveReload ? liveReload.changedAt() : 0) })
    : null;
  const server = http.createServer((req, res) => {
    // Probes must not touch the filesystem or the static cache logic.
    let pathname = '';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch {
      pathname = '';
    }
    if (pinGate && pinGate.handle(req, res, pathname)) return;
    if (pathname === '/healthz') {
      const body = JSON.stringify(healthPayload());
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'no-store',
      });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    if (versionNow && pathname === VERSION_PATH) {
      const body = JSON.stringify(versionNow());
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    if (liveReload && pathname === LIVE_RELOAD_PATH) {
      liveReload.handle(req, res);
      return;
    }
    /* The AI design chat's one server route (server/design-chat.mjs). Created on first use, so a server
     * that is never asked for it never loads the catalogue for it. */
    /* The admin's Test runs report (server/test-runs.mjs): answers this computer only. */
    if (pathname === TEST_RUNS_PATH || pathname.startsWith(`${TEST_RUNS_PATH}/`)) {
      testRunsHandler = testRunsHandler || createTestRunsHandler();
      answered(testRunsHandler, req, res);
      return;
    }
    if (pathname === FEEDBACK_PATH || pathname.startsWith(`${FEEDBACK_PATH}/`)) {
      feedbackHandler = feedbackHandler || createFeedbackHandler();
      answered(feedbackHandler, req, res);
      return;
    }
    /* The AI business case and the AI-drafted design document (server/business-fill.mjs, server/gdd-write.mjs): text through
     * GenMedia, the key held by this process only, results cached under .local/cache. */
    if (pathname === BUSINESS_PATH) {
      businessHandler = businessHandler || createBusinessHandler({ cacheFile: path.join(__dirname, '.local', 'cache', 'business-fill.json') });
      answered(businessHandler, req, res);
      return;
    }
    if (pathname === GDD_EDIT_PATH) {
      gddEditHandler = gddEditHandler || createGddEditHandler();
      answered(gddEditHandler, req, res);
      return;
    }
    if (pathname === DESCRIBE_ANSWERS_PATH) {
      describeAnswersHandler = describeAnswersHandler || createDescribeAnswersHandler();
      answered(describeAnswersHandler, req, res);
      return;
    }
    /* The place, the people and the look, read from the two boxes of the design walk (server/world-read.mjs). */
    if (pathname === WORLD_READ_PATH) {
      worldReadHandler = worldReadHandler || createWorldReadHandler();
      answered(worldReadHandler, req, res);
      return;
    }
    /* Four suggestions under each box of "Set the scene" (server/scene-ideas.mjs). Text only. */
    if (pathname === SCENE_IDEAS_PATH) {
      sceneIdeasHandler = sceneIdeasHandler || createSceneIdeasHandler();
      answered(sceneIdeasHandler, req, res);
      return;
    }
    /* Four ideas for a character or an enemy, to click (server/character-ideas.mjs). Text only. */
    if (pathname === CHARACTER_IDEAS_PATH) {
      characterIdeasHandler = characterIdeasHandler || createCharacterIdeasHandler();
      answered(characterIdeasHandler, req, res);
      return;
    }
    /* Who is who in one sentence of characters (server/cast-read.mjs). Text only. */
    if (pathname === CAST_READ_PATH) {
      castReadHandler = castReadHandler || createCastReadHandler();
      answered(castReadHandler, req, res);
      return;
    }
    /* One or two questions about how this game's special idea works (server/idea-questions.mjs). Text only. */
    if (pathname === IDEA_QUESTIONS_PATH) {
      ideaQuestionsHandler = ideaQuestionsHandler || createIdeaQuestionsHandler();
      answered(ideaQuestionsHandler, req, res);
      return;
    }
    /* Six names for the game, each with a reason (server/title-ideas.mjs). Text only. */
    if (pathname === TITLE_IDEAS_PATH) {
      titleIdeasHandler = titleIdeasHandler || createTitleIdeasHandler();
      answered(titleIdeasHandler, req, res);
      return;
    }
    /* Six quick sketches of the creator's character (server/character-sketch.mjs). It costs money: off unless FORGE_SKETCHES=on, or --live. */
    if (pathname === CHARACTER_SKETCH_PATH) {
      characterSketchHandler = characterSketchHandler || createCharacterSketchHandler({ local: live });
      answered(characterSketchHandler, req, res);
      return;
    }
    /* Nine logos, more like one of them, and the finished one (server/logo-draw.mjs). It costs money: off unless FORGE_LOGOS=on, or --live. */
    if (pathname === LOGO_PATH) {
      logoHandler = logoHandler || createLogoHandler({ local: live });
      answered(logoHandler, req, res);
      return;
    }
    /* May the page show a title's Wikipedia picture? Off unless FORGE_TITLE_PICTURES=on, or --live (server/title-pictures.mjs). */
    if (pathname === TITLE_PICTURES_PATH) {
      titlePicturesHandler = titlePicturesHandler || createTitlePicturesHandler({ local: live });
      answered(titlePicturesHandler, req, res);
      return;
    }
    /* The finished document read once against what the creator said (server/gdd-sheet.mjs). */
    if (pathname === GDD_CHECK_PATH) {
      gddCheckHandler = gddCheckHandler || createGddCheckHandler({ cacheFile: path.join(__dirname, '.local', 'cache', 'gdd-check.json') });
      answered(gddCheckHandler, req, res);
      return;
    }
    /* The document's front page in the game's own terms (server/gdd-front.mjs): one short AI call at the end. */
    if (pathname === GDD_FRONT_PATH) {
      gddFrontHandler = gddFrontHandler || createGddFrontHandler({ cacheFile: path.join(__dirname, '.local', 'cache', 'gdd-front.json') });
      answered(gddFrontHandler, req, res);
      return;
    }
    if (pathname === GDD_WRITE_PATH) {
      gddWriteHandler = gddWriteHandler || createGddWriteHandler({ cacheFile: path.join(__dirname, '.local', 'cache', 'gdd-write.json') });
      answered(gddWriteHandler, req, res);
      return;
    }
    if (pathname === CHAT_PATH) {
      chatHandler = chatHandler || createDesignChatHandler();
      answered(chatHandler, req, res);
      return;
    }

    const target = resolveRequestPath(req.url || '/', publicDir);

    if (!target) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('400 Bad Request');
      return;
    }

    fs.stat(target, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          '<!doctype html><meta charset="utf-8"><title>404 - ForgeMVP</title>' +
            '<body style="font-family:system-ui;background:#0e1116;color:#e8ecf1;padding:48px">' +
            '<h1>404 - Not found</h1><p>No page at <code>' +
            escapeHtml(req.url || '/') +
            '</code>.</p><p><a style="color:#63b3ff" href="/">Back to the home page</a> ' +
            '&middot; <a style="color:#63b3ff" href="/admin.html">Admin</a></p></body>'
        );
        return;
      }

      const ext = path.extname(target).toLowerCase();
      /* A page the server adds scripts to is not the file on disk, so its validator has to say which
       * scripts went in: otherwise a browser holding the page from before they were added is told "not
       * modified" and keeps the old copy, without the feedback pop-out. */
      const rewrites = ver && (ext === '.html' || ext === '.js' || ext === '.mjs');
      const current = versionNow && ext === '.html' ? versionNow() : null;
      const injected = (ext === '.html' ? `${feedback ? 'f' : ''}${liveReload ? 'l' : ''}` : '') + (current ? `t${Date.parse(current.time).toString(36)}` : '') + (rewrites ? `v${ver.v}` : '');
      /* Text files go out Brotli or gzip compressed when the browser accepts it; the ETag says which, so a 304 matches the copy the browser holds. */
      const enc = shouldCompress(ext, stat.size, req) ? pickEncoding(req.headers['accept-encoding']) : null;
      const baseEtag = injected ? makeEtag(stat).replace(/"$/, `-${injected}"`) : makeEtag(stat);
      const etag = enc ? baseEtag.replace(/"$/, `-${enc}"`) : baseEtag;
      const headers = {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        // no-cache (NOT no-store): the browser must revalidate every time, but with a
        // strong ETag an unchanged file answers 304 instead of resending the body.
        // Sending no-cache without a validator is what lets a browser heuristically
        // reuse a stale page script, which looks exactly like broken code.
        'Cache-Control': (ver && ext !== '.html' && ver.cacheControl(req.url)) || cacheControlFor(ext),
        ETag: etag,
        ...(shouldCompress(ext, stat.size, { headers: { 'accept-encoding': 'gzip' } }) ? { Vary: 'Accept-Encoding' } : {}),
        'X-Content-Type-Options': 'nosniff',
      };

      if (etagMatches(req.headers['if-none-match'], etag)) {
        res.writeHead(304, headers);
        res.end();
        return;
      }

      if (((liveReload || feedback || current) && ext === '.html') || rewrites) {
        fs.readFile(target, 'utf8', (readErr, html) => {
          if (readErr) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('500 Could not read file');
            return;
          }
          let body = feedback && ext === '.html' ? injectFeedback(html) : html;
          if (current) body = injectVersion(body, current);
          if (liveReload && ext === '.html') body = injectLiveReload(body);
          if (rewrites) body = ext === '.html' ? ver.html(target, body) : ver.script(body);
          let out = Buffer.from(body, 'utf8');
          if (enc) { out = compressed(`${target}|${etag}`, out, enc); headers['Content-Encoding'] = enc; }
          headers['Content-Length'] = out.length;
          res.writeHead(200, headers);
          res.end(req.method === 'HEAD' ? undefined : out);
        });
        return;
      }

      /* A video is served over a range, and it has to be. Without `Accept-Ranges: bytes` the only
       * request a player can make is for the whole file, so a 260 MB walkthrough either buffers from
       * byte zero or - because an MP4 keeps its index at the end - cannot be read at all. The range
       * is answered with 206 and only the bytes asked for, which is what makes seeking work. */
      if (enc) {
        fs.readFile(target, (readErr, raw) => {
          if (readErr) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('500 Could not read file');
            return;
          }
          const out = compressed(`${target}|${etag}`, raw, enc);
          headers['Content-Encoding'] = enc;
          headers['Content-Length'] = out.length;
          res.writeHead(200, headers);
          res.end(req.method === 'HEAD' ? undefined : out);
        });
        return;
      }
      headers['Accept-Ranges'] = 'bytes';
      const range = parseRange(req.headers.range, stat.size);
      if (range) {
        headers['Content-Range'] = `bytes ${range.start}-${range.end}/${stat.size}`;
        headers['Content-Length'] = range.end - range.start + 1;
        res.writeHead(206, headers);
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(target, { start: range.start, end: range.end }).pipe(res);
        return;
      }

      headers['Content-Length'] = stat.size;
      res.writeHead(200, headers);
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      fs.createReadStream(target).pipe(res);
    });
  });
  if (liveReload) server.on('close', () => liveReload.close());
  return server;
}

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

/**
 * Turn a listen failure into something a human can act on.
 * Pure, so it can be tested without stubbing process.exit.
 */
export function describeListenError(err, port) {
  if (err?.code === 'EADDRINUSE') {
    return {
      alreadyRunning: true,
      message:
        `Port ${port} is already in use - ForgeMVP looks like it is already running, so this second copy will stop. ` +
        `Open http://localhost:${port}/admin.html instead of starting another one.`,
    };
  }
  if (err?.code === 'EACCES') {
    return {
      alreadyRunning: false,
      message: `Permission denied binding port ${port}. Try another one, e.g. set PORT=8080 && npm start`,
    };
  }
  return { alreadyRunning: false, message: `Could not start the server: ${err?.message || err}` };
}

/**
 * Graceful shutdown. Cloud Run sends SIGTERM before every scale-down and deploy,
 * then SIGKILLs after the grace period. `node` is PID 1 in the container, and a
 * PID 1 process ignores signals it has no handler for - so without this, in-flight
 * requests are dropped on every deploy.
 *
 * `exit` is injectable so the behaviour can be unit tested.
 */
export function installGracefulShutdown(server, { exit = (code) => process.exit(code), timeoutMs = 8000, log = console.log } = {}) {
  let stopping = false;

  const shutdown = (signal) => {
    if (stopping) return;
    stopping = true;
    log(`  ${signal} received - finishing in-flight requests, then stopping.`);
    server.close(() => exit(0));
    // Keep-alive connections would otherwise hold the process open.
    server.closeIdleConnections?.();
    // Backstop if a request never finishes; unref'd so it cannot delay a clean exit.
    setTimeout(() => exit(0), timeoutMs).unref?.();
  };

  const onTerm = () => shutdown('SIGTERM');
  const onInt = () => shutdown('SIGINT');
  process.on('SIGTERM', onTerm);
  process.on('SIGINT', onInt);

  return {
    dispose() {
      process.removeListener('SIGTERM', onTerm);
      process.removeListener('SIGINT', onInt);
    },
  };
}

export function startServer({ port = resolvePort(), host = process.env.HOST || DEFAULT_HOST, open = false, live = false } = {}) {
  /* The feedback pop-out is part of the running app, locally and on Cloud Run. createServer() leaves it
   * off by default, so a server built for a test serves files exactly as they are on disk. */
  const server = createServer(PUBLIC_DIR, { live, feedback: process.env.FEEDBACK_WIDGET !== 'off', versioned: process.env.FORGE_VERSIONED !== 'off', version: true });

  server.on('error', (err) => {
    const info = describeListenError(err, port);
    console.error('');
    console.error(`  ${info.message}`);
    console.error('');
    // The logon auto-start racing an already-running server is normal, not a failure:
    // open the browser anyway, then leave quietly.
    if (info.alreadyRunning) {
      if (open) openBrowser(`http://localhost:${port}/admin.html`);
      process.exit(0);
    }
    process.exit(1);
  });

  /* Node closes a quiet connection after 5 seconds, just when a browser may be sending the next request on it, and that file is lost. Longer than the
   * load balancer in front of the site keeps one, so it is never this side that hangs up. */
  server.keepAliveTimeout = 620_000;
  server.headersTimeout = 630_000;

  server.listen(port, host, () => {
    const actual = server.address().port;
    console.log('');
    console.log('  ForgeMVP is running');
    console.log('  -------------------');
    console.log(`  Home page : http://localhost:${actual}/`);
    console.log(`  Admin page: http://localhost:${actual}/admin.html`);
    console.log(`  Chat test : http://localhost:${actual}/chat.html`);
    console.log(`  Health    : http://localhost:${actual}/healthz`);
    if (live) console.log('  Live reload is on: open pages refresh when a file in public/ changes.');
    for (const addr of lanAddresses()) {
      console.log(`  On your network (others can open this): http://${addr}:${actual}/`);
    }
    console.log('');
    console.log('  Use these http:// addresses, not the file:// path - browsers block the');
    console.log('  page scripts when a page is opened straight from disk.');
    console.log('');
    console.log('  Press Ctrl+C to stop.');
    console.log('');
    // Only reported as openable once the socket is genuinely listening, so no race.
    if (open) openBrowser(`http://localhost:${actual}/admin.html`);
  });

  installGracefulShutdown(server);
  return server;
}

/** Hand a URL to the OS default browser. Best-effort - never throws. */
export function openBrowser(url) {
  const commands = {
    win32: ['cmd', ['/c', 'start', '', url]],
    darwin: ['open', [url]],
  };
  const [command, args] = commands[process.platform] || ['xdg-open', [url]];
  try {
    spawn(command, args, { detached: true, stdio: 'ignore' }).unref();
    return true;
  } catch {
    return false;
  }
}

function lanAddresses() {
  const found = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) found.push(net.address);
    }
  }
  return found;
}

// Only auto-start when executed directly, not when imported by a test.
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  startServer({ open: process.argv.includes('--open'), live: process.argv.includes('--live') });
}
