/**
 * versioning.mjs - versioned URLs, long caching and module preloading for the production server (2026-12-08).
 *
 * WHY: every script, style sheet and data file used to be marked "check again every time". Each check is a full round
 * trip (about 0.2 s from the UK to the live site), and a page's scripts import more scripts, so the browser found them one
 * level at a time. Slow because of waiting, not because of size.
 *
 * WHAT (none of it touches the files on disk, and it is off for the local --live server so editing stays instant):
 *  1. A build id: a short hash of the name, size and time of every text file under public/. It changes when any file
 *     changes, so a new deploy gets a new id and nothing stale is ever reused.
 *  2. Pages, scripts and styles are sent with ?v=<build id> on their own address: the HTML's script and link tags,
 *     and each script's import lines and quoted .json addresses. A request carrying ?v= is answered with
 *     "public, max-age=31536000, immutable": the browser keeps it a year and never asks again. The HTML itself stays
 *     "no-cache", so a new page (with new ids) is always picked up.
 *  3. Each page gets <link rel="modulepreload"> for every module it will import (found by reading the import lines), and
 *     a preload for its two fonts, so the browser fetches the whole graph at once instead of one level per round trip.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const TEXT = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg']);
const SKIP_DIRS = new Set(['_media', 'covers', 'images', 'node_modules']);
const FONTS = ['/assets/fonts/inter-latin-variable.woff2', '/assets/fonts/inter-tight-latin-variable.woff2'];
const IMMUTABLE = 'public, max-age=31536000, immutable';

/** Short hash of the name, size and time of every text file under `dir` (media folders are skipped). */
export function computeBuildId(dir) {
  const h = crypto.createHash('sha1');
  const walk = (d) => {
    let entries = [];
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    entries.sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p); continue; }
      if (!TEXT.has(path.extname(e.name).toLowerCase())) continue;
      const st = fs.statSync(p);
      h.update(`${path.relative(dir, p)}|${st.size}|${Math.floor(st.mtimeMs)}\n`);
    }
  };
  walk(dir);
  return h.digest('hex').slice(0, 10);
}

const isRelative = (s) => /^(\.{1,2}\/|\/)/.test(s) && !s.includes('?') && !/^\/\//.test(s);

/** Adds ?v= to the import lines of a script and to its quoted .json addresses. */
export function versionScript(source, v) {
  const add = (spec) => `${spec}?v=${v}`;
  return source
    .replace(/(\bfrom\s*)(['"])([^'"\n]+\.m?js)\2/g, (m, a, q, s) => (isRelative(s) ? `${a}${q}${add(s)}${q}` : m))
    .replace(/(\bimport\s*)(['"])([^'"\n]+\.m?js)\2/g, (m, a, q, s) => (isRelative(s) ? `${a}${q}${add(s)}${q}` : m))
    .replace(/(\bimport\s*\(\s*)(['"])([^'"\n]+\.m?js)\2/g, (m, a, q, s) => (isRelative(s) ? `${a}${q}${add(s)}${q}` : m))
    .replace(/(['"])((?:\.{0,2}\/)?[A-Za-z0-9_@./-]*\/[A-Za-z0-9_@./-]*\.json)\1/g, (m, q, s) => `${q}${add(s)}${q}`)
    /* a library file address built from a name: `data/library/${file}` */
    .replace(/`([^`\n]*data\/(?:library|architecture)\/\$\{[A-Za-z_]+\}(?:\.json)?)`/g, (m, s) => '`' + add(s) + '`')
    /* a fetch that forces a re-check on every call would defeat the year-long cache of a versioned address */
    .replace(/,\s*\{\s*cache:\s*'no-cache'\s*\}\s*\)/g, ')');
}

/** Adds ?v= to the page's own script and style addresses, and the modulepreload and font links. */
export function versionHtml(html, v, { preloads = [], fonts = [] } = {}) {
  let out = html.replace(/(\b(?:src|href)=)(["'])([^"'?#]+\.(?:m?js|css))\2/g, (m, a, q, s) => (/^(https?:)?\/\//.test(s) ? m : `${a}${q}${s}?v=${v}${q}`));
  const links = [
    ...fonts.map((f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="${f}">`),
    ...preloads.map((p) => `<link rel="modulepreload" href="${p}?v=${v}">`)
  ].join('\n');
  if (links) out = out.includes('</head>') ? out.replace('</head>', `${links}\n</head>`) : links + out;
  return out;
}

const IMPORT_RE = /(?:\bfrom\s*|\bimport\s*|\bimport\s*\(\s*)(['"])([^'"\n]+\.m?js)\1/g;

/** The static module graph below `entry` (a public-relative path), found by reading the import lines. */
export function moduleGraph(publicDir, entry) {
  const seen = new Set();
  const visit = (rel) => {
    if (seen.has(rel)) return;
    let src;
    try { src = fs.readFileSync(path.join(publicDir, rel), 'utf8'); } catch { return; }
    seen.add(rel);
    /* only static imports: a dynamic import() is loaded when it is needed, not at page load */
    const staticRe = /(?:^|[\s;}])(?:import|export)\b[^'"()]*?\bfrom\s*(['"])([^'"\n]+\.m?js)\1|(?:^|[\s;])import\s*(['"])([^'"\n]+\.m?js)\3/gm;
    let m;
    while ((m = staticRe.exec(src))) {
      const spec = m[2] || m[4];
      if (!isRelative(spec)) continue;
      const next = spec.startsWith('/') ? spec.slice(1) : path.posix.normalize(path.posix.join(path.posix.dirname(rel), spec));
      visit(next);
    }
  };
  visit(entry);
  return [...seen];
}

/** The module scripts a page loads: [public-relative path]. */
export function pageModules(publicDir, htmlPath, html) {
  const base = path.posix.dirname(path.relative(publicDir, htmlPath).split(path.sep).join('/'));
  const out = [];
  const re = /<script\b[^>]*type=["']module["'][^>]*\bsrc=["']([^"'?#]+)["']/g;
  let m;
  while ((m = re.exec(html))) {
    if (/^(https?:)?\/\//.test(m[1])) continue;
    out.push(m[1].startsWith('/') ? m[1].slice(1) : path.posix.normalize(path.posix.join(base === '.' ? '' : base, m[1])));
  }
  return out;
}

/** The versioner for one public folder: build id, the text transforms and the cache rule. */
export function createVersioner(publicDir) {
  const v = computeBuildId(publicDir);
  const graphs = new Map();
  return {
    v,
    /** The page text, versioned, with modulepreload links for the whole module graph. */
    html(htmlPath, html) {
      let pre = graphs.get(htmlPath);
      if (!pre) {
        const set = new Set();
        for (const entry of pageModules(publicDir, htmlPath, html)) for (const rel of moduleGraph(publicDir, entry)) set.add(`/${rel}`);
        pre = [...set];
        graphs.set(htmlPath, pre);
      }
      const fonts = /css\/tokens\.css/.test(html) ? FONTS : [];
      return versionHtml(html, v, { preloads: pre, fonts });
    },
    script: (source) => versionScript(source, v),
    /** Cache-Control for a request: this build's ?v= address is kept for a year; any other build's is not (its content may differ). */
    cacheControl(url) {
      return (/[?&]v=([0-9a-f]{6,})/.exec(url || '') || [])[1] === v ? IMMUTABLE : null;
    }
  };
}
