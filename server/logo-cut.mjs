/**
 * logo-cut.mjs - takes the plain backdrop off a drawn logo, for a model that cannot make a see-through picture (2026-12-31, FLUX 3 Klein).
 *
 * The artist is asked for one flat, very strong colour the game does not use (backdropFor). How much of that colour is in a pixel then says how much
 * of the backdrop shows through it, so holes in letters and soft edges come out right, with nothing of the colour left in them:
 * a pixel is a mix of the logo and the backdrop, and the mix is taken apart. A glow painted on the backdrop is taken off with it: it would be a stain
 * on any other colour. No dependencies: small PNG reading and writing. No network.
 */
import zlib from 'node:zlib';

/* over(r, g, b): how much more of the backdrop's colour there is than a neutral pixel could have. */
export const BACKDROPS = {
  blue: { hex: '#0000FF', say: 'pure bright blue', over: (r, g, b) => b - Math.max(r, g), words: /\b(?:blue|navy|indigo|cobalt|azure|cyan|sky|sea|ocean|ice|icy|water)\b/i },
  green: { hex: '#00FF00', say: 'pure bright green', over: (r, g, b) => g - Math.max(r, b), words: /\b(?:green|lime|emerald|mint|olive|teal|jade|slime|leaf|leaves|leafy|grass|moss|vines?|jungle|forest)\b/i },
  magenta: { hex: '#FF00FF', say: 'pure bright magenta', over: (r, g, b) => Math.min(r, b) - g, words: /\b(?:pink|magenta|purple|violet|plum|lilac|lavender|mauve|fuchsia|rose)\b/i }
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** The backdrop that is furthest from the game's colours (a trace, as in a near black, does not count), and is not in the words the artist gets. Magenta comes last: this artist paints it as pink. */
export function backdropFor(palette = [], words = '') {
  const score = (k) => Math.max(0.12, ...palette.map((h) => BACKDROPS[k].over(...rgb(h)) / 255)) + (BACKDROPS[k].words.test(words) ? 0.35 : 0) + (k === 'magenta' ? 0.25 : 0);
  return Object.keys(BACKDROPS).sort((a, b) => score(a) - score(b))[0];
}

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, body) { const out = Buffer.alloc(12 + body.length); out.writeUInt32BE(body.length, 0); out.write(type, 4, 'latin1'); body.copy(out, 8); out.writeUInt32BE(crc(out.subarray(4, 8 + body.length)), 8 + body.length); return out; }

/** { w, h, n: 3 or 4 colours a pixel, px } or null when it is not a PNG this can read. */
export function readRgb(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 60 || buf.readUInt32BE(0) !== 0x89504e47 || buf[24] !== 8 || ![2, 6].includes(buf[25]) || buf[28] !== 0) return null;
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20), n = buf[25] === 6 ? 4 : 3, row = w * n, data = [];
  if (!w || !h || w * h > 12e6) return null;
  for (let at = 8; at + 12 <= buf.length;) { const size = buf.readUInt32BE(at); if (buf.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(buf.subarray(at + 8, at + 8 + size)); at += 12 + size; }
  let raw; try { raw = zlib.inflateSync(Buffer.concat(data), { maxOutputLength: (row + 1) * h + 1024 }); } catch { return null; }
  if (raw.length < (row + 1) * h) return null;
  const px = new Uint8Array(row * h);
  for (let y = 0; y < h; y += 1) {
    const kind = raw[y * (row + 1)], from = y * (row + 1) + 1, at = y * row;
    for (let i = 0; i < row; i += 1) {
      const a = i >= n ? px[at + i - n] : 0, b = y ? px[at + i - row] : 0, c = y && i >= n ? px[at + i - row - n] : 0;
      let v = raw[from + i];
      if (kind === 1) v += a; else if (kind === 2) v += b; else if (kind === 3) v += (a + b) >> 1;
      else if (kind === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[at + i] = v;
    }
  }
  return { w, h, n, px };
}
/** Pixels as a PNG, each row told from the one above so it packs small. */
export function writePng({ w, h, n, px }) {
  const row = w * n, raw = Buffer.alloc((row + 1) * h);
  for (let y = 0; y < h; y += 1) { raw[y * (row + 1)] = 2; for (let i = 0; i < row; i += 1) raw[y * (row + 1) + 1 + i] = px[y * row + i] - (y ? px[(y - 1) * row + i] : 0); }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, n === 4 ? 6 : 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

/** A see-through picture laid on middle grey and made smaller, so that white letters can be read. The picture itself when it cannot be read. */
export function onGrey(buf, step = 2, grey = 110) {
  const im = readRgb(buf);
  if (!im || im.n !== 4) return buf;
  const w = Math.floor(im.w / step), h = Math.floor(im.h / step), px = new Uint8Array(w * h * 3);
  for (let y = 0, o = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const i = (y * step * im.w + x * step) * 4, a = im.px[i + 3] / 255; for (let k = 0; k < 3; k += 1) px[o++] = Math.round(im.px[i + k] * a + grey * (1 - a)); }
  return writePng({ w, h, n: 3, px });
}

const EMPTY = 0.9, SOLID = 0.05, NEAR = 5, SOFT = 2;
/**
 * The logo without its backdrop, as a see-through PNG, or null when there is no such backdrop to take off (the artist painted a scene, or ran the logo
 * over the edges), so that the caller can have it drawn again.
 */
export function cutOut(buf, kind) {
  const im = readRgb(buf), { over } = BACKDROPS[kind] || BACKDROPS.green;
  if (!im) return null;
  const { w, h, n, px } = im, at = (x, y) => (y * w + x) * n;
  /* The backdrop as it was really painted: the middle value along the edges. */
  const edge = [];
  for (let x = 0; x < w; x += 2) edge.push(at(x, 1), at(x, h - 2));
  for (let y = 0; y < h; y += 2) edge.push(at(1, y), at(w - 2, y));
  const is = edge.filter((i) => over(px[i], px[i + 1], px[i + 2]) > 45);
  if (is.length < edge.length * 0.9) return null;
  const mid = (k) => { const v = is.map((i) => px[i + k]).sort((a, b) => a - b); return v[v.length >> 1]; };
  const back = [mid(0), mid(1), mid(2)], full = over(...back);
  if (full < 55) return null;
  const size = w * h, part = new Float32Array(size), far = new Uint8Array(size).fill(NEAR + 1), off = new Uint8Array(size).fill(9);
  /* Much darker than the backdrop is ink, an outline mostly, however much it leans to the backdrop's colour: it stays, without the tint. */
  const deep = Math.max(...back) * 0.42, ink = (i) => Math.max(px[i], px[i + 1], px[i + 2]) < deep;
  for (let p = 0; p < size; p += 1) { const i = p * n; part[p] = ink(i) ? 0 : Math.max(0, over(px[i], px[i + 1], px[i + 2]) / full); if (part[p] >= EMPTY) far[p] = 0; if (part[p] <= SOLID) off[p] = 0; }
  /* How many steps each pixel is from the backdrop: only next to it is a hint of its colour the backdrop's doing. */
  const spread = (far) => {
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const p = y * w + x; if (x && far[p - 1] + 1 < far[p]) far[p] = far[p - 1] + 1; if (y && far[p - w] + 1 < far[p]) far[p] = far[p - w] + 1; }
    for (let y = h - 1; y >= 0; y -= 1) for (let x = w - 1; x >= 0; x -= 1) { const p = y * w + x; if (x < w - 1 && far[p + 1] + 1 < far[p]) far[p] = far[p + 1] + 1; if (y < h - 1 && far[p + w] + 1 < far[p]) far[p] = far[p + w] + 1; }
  };
  spread(far); spread(off);
  /* Each pixel on an edge knows the nearest one well inside the shape: that is the colour the edge is made of. */
  const from = new Int32Array(size).fill(-1), step = new Uint8Array(size).fill(255);
  for (let p = 0; p < size; p += 1) if (far[p] >= 3 && part[p] <= 0.12) { from[p] = p; step[p] = 0; }
  const pull = (p, q) => { if (step[q] + 1 < step[p]) { step[p] = step[q] + 1; from[p] = from[q]; } };
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const p = y * w + x; if (x) pull(p, p - 1); if (y) pull(p, p - w); }
  for (let y = h - 1; y >= 0; y -= 1) for (let x = w - 1; x >= 0; x -= 1) { const p = y * w + x; if (x < w - 1) pull(p, p + 1); if (y < h - 1) pull(p, p + w); }
  const out = new Uint8Array(size * 4), tint = [[1, 2], [0, 2], [0, 1]], strong = back.map((v) => v > Math.min(...back) + full * 0.8);
  let seen = 0;
  for (let p = 0; p < size; p += 1) {
    const i = p * n, o = p * 4, see = part[p];
    if (see >= EMPTY) continue;
    let a = see <= SOLID || (far[p] > NEAR && see < 0.3) ? 1 : 1 - Math.min(1, see), c = null;
    if (far[p] <= 3 && from[p] >= 0 && step[p] <= 5) {
      const s = from[p] * n; let top = 0, low = 0, miss = 0;
      for (let k = 0; k < 3; k += 1) { const d = px[s + k] - back[k]; top += (px[i + k] - back[k]) * d; low += d * d; }
      const t = Math.max(0, Math.min(1, top / (low || 1)));
      for (let k = 0; k < 3; k += 1) miss = Math.max(miss, Math.abs(px[i + k] - (t * px[s + k] + (1 - t) * back[k])));
      /* Only when it really is a mix of those two: a thin outline in a third colour is left to the way below. */
      if (miss < 34) { a = t > 0.96 ? 1 : t; if (a < 1) c = [px[s], px[s + 1], px[s + 2]]; }
    }
    const keep = a < 1 ? a * Math.max(0, Math.min(1, 1 - (off[p] - SOFT) / 3)) : 1;
    if (keep < 0.03) continue;
    seen += 1;
    for (let k = 0; k < 3; k += 1) out[o + k] = c ? c[k] : Math.max(0, Math.min(255, Math.round((px[i + k] - (1 - a) * back[k]) / a)));
    if (ink(i)) for (let k = 0; k < 3; k += 1) if (strong[k]) out[o + k] = Math.min(out[o + k], Math.round((px[i + k] + 2 * Math.max(...tint[k].filter((q) => !strong[q]).map((q) => px[i + q]))) / 3));
    out[o + 3] = Math.round(keep * 255);
  }
  return seen > size * 0.03 ? writePng({ w, h, n: 4, px: out }) : null;
}
