/**
 * compress.mjs - response compression and cache rules for the static file server (server.js), 2026-12-08.
 *
 * Text files (pages, scripts, styles, data, SVG) are sent Brotli or gzip compressed when the browser accepts it, which cuts
 * them by about four fifths. The compressed copy is made once per file version and kept in memory (the key includes the file's
 * ETag, so an edited file gets a fresh copy). Pictures, fonts and video are already compressed and are sent as they are,
 * but with a cache lifetime so a repeat visit does not ask for them again.
 */

import zlib from 'node:zlib';

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.md', '.xml', '.map']);
const MEDIA = new Set(['.webp', '.png', '.jpg', '.jpeg', '.gif', '.ico', '.woff2', '.woff', '.mp4', '.webm', '.avif']);
const MIN_BYTES = 1024;
const CACHE_LIMIT_BYTES = 64 * 1024 * 1024;

export const isCompressible = (ext) => COMPRESSIBLE.has(ext);

/** 'br', 'gzip' or null, from an Accept-Encoding header (a q of 0 means refused). */
export function pickEncoding(header) {
  const wanted = {};
  for (const part of String(header || '').split(',')) {
    const [name, ...params] = part.trim().toLowerCase().split(';');
    if (!name) continue;
    const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
    wanted[name] = q ? Number(q.slice(2)) : 1;
  }
  if (wanted.br > 0) return 'br';
  if (wanted.gzip > 0 || wanted['x-gzip'] > 0) return 'gzip';
  return null;
}

/** True when this file should be sent compressed to this request: a text type, big enough to be worth it, not a range request. */
export function shouldCompress(ext, size, req) {
  return isCompressible(ext) && size >= MIN_BYTES && !req.headers.range && pickEncoding(req.headers['accept-encoding']) !== null;
}

/** The cache lifetime for a file type. Code and data revalidate every time (an ETag makes that a cheap 304); media is kept. */
export function cacheControlFor(ext) {
  return MEDIA.has(ext) ? 'public, max-age=3600, stale-while-revalidate=86400' : 'no-cache';
}

const store = new Map();
let stored = 0;

/** The compressed bytes of `buffer` under `enc`, made once per `key`. */
export function compressed(key, buffer, enc) {
  const k = `${enc}|${key}`;
  const hit = store.get(k);
  if (hit) return hit;
  const out = enc === 'br'
    ? zlib.brotliCompressSync(buffer, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buffer.length } })
    : zlib.gzipSync(buffer, { level: 6 });
  if (stored + out.length > CACHE_LIMIT_BYTES) { store.clear(); stored = 0; }
  store.set(k, out);
  stored += out.length;
  return out;
}
