/**
 * logo-cut.mjs - six logos out of one picture, and a logo in one ink for a dark or a pale ground (2026-12-31).
 *
 * The artist draws six logos on one see-through sheet, three across and two down (logo-draw.mjs). They are cut apart by their shapes and not along
 * straight lines, so a brush stroke may lean over into the next space without losing its end. A logo in one ink becomes pure white on nothing: the page
 * turns it black by itself where the ground is pale. No dependencies: small PNG reading and writing. No network.
 */
import zlib from 'node:zlib';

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

const SEEN = 40;
/**
 * The logos on a see-through sheet, left to right and top to bottom: [{ png } or { why }] for each space.
 * why: 'empty' (nothing there), 'joined' (it touches the one next to it), 'cut' (it runs off the picture). null when the picture is not see-through.
 */
export function cutSheet(buf, cols = 3, rows = 2) {
  const im = readRgb(buf);
  if (!im || im.n !== 4) return null;
  const { w, h, px } = im, q = 2, W = Math.ceil(w / q), H = Math.ceil(h / q), on = new Uint8Array(W * H);
  let full = 0;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (px[(y * w + x) * 4 + 3] > SEEN) { on[(y >> 1) * W + (x >> 1)] = 1; full += 1; }
  if (full > w * h * 0.8) return null;
  /* Every separate shape, with the space its middle is in. */
  const of = new Int32Array(W * H), shapes = [null], stack = new Int32Array(W * H), cw = W / cols, ch = H / rows, n = cols * rows;
  for (let s = 0; s < W * H; s += 1) {
    if (!on[s] || of[s]) continue;
    const id = shapes.length, c = { size: 0, sx: 0, sy: 0, x0: W, x1: 0, y0: H, y1: 0, by: new Uint32Array(n) };
    let top = 0; stack[top++] = s; of[s] = id;
    while (top) {
      const i = stack[--top], x = i % W, y = (i / W) | 0;
      c.size += 1; c.sx += x; c.sy += y; c.by[Math.min(rows - 1, (y / ch) | 0) * cols + Math.min(cols - 1, (x / cw) | 0)] += 1;
      if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      for (let dy = -1; dy < 2; dy += 1) for (let dx = -1; dx < 2; dx += 1) { const X = x + dx, Y = y + dy, k = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && on[k] && !of[k]) { of[k] = id; stack[top++] = k; } }
    }
    c.at = Math.min(rows - 1, (c.sy / c.size / ch) | 0) * cols + Math.min(cols - 1, (c.sx / c.size / cw) | 0);
    shapes.push(c);
  }
  const box = Array.from({ length: n }, () => null), why = Array(n).fill('');
  for (const c of shapes.slice(1)) {
    if (c.size < 6) continue;
    /* One shape with a good part of itself in two spaces, or wider than a space can hold, is two logos that touch. */
    const wide = c.x1 - c.x0 > cw * 1.3 || c.y1 - c.y0 > ch * 1.3;
    if (n > 1) c.by.forEach((v, k) => { if (k !== c.at && v > c.size * (wide ? 0.08 : 0.3) && v > cw * ch * 0.01) { why[k] = 'joined'; why[c.at] = 'joined'; } });
    if (c.size > 40 && (!c.x0 || !c.y0 || c.x1 >= W - 1 || c.y1 >= H - 1)) why[c.at] = why[c.at] || 'cut';
    const b = box[c.at] || (box[c.at] = { x0: W, x1: 0, y0: H, y1: 0 });
    b.x0 = Math.min(b.x0, c.x0); b.x1 = Math.max(b.x1, c.x1); b.y0 = Math.min(b.y0, c.y0); b.y1 = Math.max(b.y1, c.y1);
  }
  return box.map((b, k) => {
    if (why[k]) return { why: why[k] };
    if (!b || (b.x1 - b.x0) * (b.y1 - b.y0) < cw * ch * 0.02) return { why: 'empty' };
    const pad = 16, X = Math.max(0, b.x0 * q - pad), Y = Math.max(0, b.y0 * q - pad), wide = Math.min(w, (b.x1 + 1) * q + pad) - X, high = Math.min(h, (b.y1 + 1) * q + pad) - Y, out = new Uint8Array(wide * high * 4);
    for (let y = 0; y < high; y += 1) for (let x = 0; x < wide; x += 1) {
      const i = ((Y + y) * w + X + x) * 4;
      if (!px[i + 3]) continue;
      /* Its own shapes and their soft edges, and nothing of a neighbour that leans in. */
      const gx = (X + x) >> 1, gy = (Y + y) >> 1; let mine = false;
      for (let dy = -1; dy < 2 && !mine; dy += 1) for (let dx = -1; dx < 2; dx += 1) { const s = gx + dx >= 0 && gy + dy >= 0 && gx + dx < W && gy + dy < H ? shapes[of[(gy + dy) * W + gx + dx]] : null; if (s && s.at === k && s.size >= 6) { mine = true; break; } }
      if (mine) out.set(px.subarray(i, i + 4), (y * wide + x) * 4);
    }
    return { png: writePng({ w: wide, h: high, n: 4, px: out }) };
  });
}

/* Half see-through dirt the artist left becomes nothing, and nearly solid letters become solid. */
const firm = (a) => Math.max(0, Math.min(255, Math.round((a - 90) * 2.32)));

/** A flat logo in colour, with clean edges and no smudges round it. null when it cannot be read. */
export function solid(buf) {
  const im = readRgb(buf);
  if (!im || im.n !== 4) return null;
  for (let i = 3; i < im.px.length; i += 4) im.px[i] = firm(im.px[i]);
  return writePng(im);
}

/** A logo in one ink as white on nothing: paper that was filled in white is see-through again. null when it cannot be read. One that came out pale already is left pale. */
export function oneInk(buf) {
  const im = readRgb(buf);
  if (!im || im.n !== 4) return null;
  const { px } = im, out = new Uint8Array(px.length), light = (i) => (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) / 255;
  let dark = 0, all = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) { all += 1; if (light(i) < 0.5) dark += 1; }
  const pale = dark < all * 0.12;
  for (let i = 0; i < px.length; i += 4) { if (!px[i + 3]) continue; const v = light(i); out[i] = out[i + 1] = out[i + 2] = 255; out[i + 3] = firm(px[i + 3] * (pale ? v : 1 - v) * 1.05); }
  return writePng({ w: im.w, h: im.h, n: 4, px: out });
}

/** A white logo in one ink as the same in black, still on nothing. */
export function onBlack(buf) {
  const im = readRgb(buf);
  if (!im || im.n !== 4) return buf;
  for (let i = 0; i < im.px.length; i += 4) im.px[i] = im.px[i + 1] = im.px[i + 2] = 0;
  return writePng(im);
}

/** A flat logo on white paper, one in one ink as black: on nothing the artist does not see it, or misses what is cut out of a letter. The picture itself when it cannot be read. */
export function onPaper(buf, ink = true) {
  const im = readRgb(buf);
  if (!im || im.n !== 4) return buf;
  const px = new Uint8Array(im.w * im.h * 3);
  for (let p = 0; p < im.w * im.h; p += 1) { const a = im.px[p * 4 + 3]; for (let k = 0; k < 3; k += 1) px[p * 3 + k] = ink ? 255 - a : Math.round((im.px[p * 4 + k] * a) / 255 + 255 - a); }
  return writePng({ w: im.w, h: im.h, n: 3, px });
}
