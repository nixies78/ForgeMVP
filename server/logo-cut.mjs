/**
 * logo-cut.mjs - six logos out of one picture, and a logo in one ink for a dark or a pale ground (2026-12-31).
 *
 * The artist draws six logos on one see-through sheet, three across and two down (logo-draw.mjs). They are cut apart by their shapes and not along
 * straight lines: near shapes are joined into logos first and only then given a space, so a wide word keeps its last letters and a brush stroke may lean over. A logo in one ink becomes pure white on nothing: the page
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
/* How much nearer a loose piece must be to its own logo than to the next one. Anything closer to even is not guessed at: both are drawn again. */
const SURE = 1.35;
/**
 * Which logo each shape belongs to. A logo is often wider than its space, and then its last letters stand in the space next to it: so shapes are first
 * joined to what is nearest to them, letters on one line before anything else, and only then does a group get a space. shapes: { size, sx, sy, x0, x1, y0,
 * y1, hue, vivid }; of: the shape at each point. Gives { at: [space of each shape], torn: [spaces where it is not clear] }.
 */
function groupShapes(shapes, of, W, H, cw, ch, n, cols) {
  const m = shapes.length, size = W * H, from = new Int32Array(size).fill(-1), line = new Int32Array(size);
  const at = shapes.map((c) => (c ? Math.min(Math.round(n / cols) - 1, (c.sy / c.size / ch) | 0) * cols + Math.min(cols - 1, (c.sx / c.size / cw) | 0) : -1)), torn = new Set();
  if (n === 1) return { at, torn };
  /* From every shape outwards, all at once: where two meet is the shortest way between them. */
  let head = 0, tail = 0;
  for (let i = 0; i < size; i += 1) if (of[i] && shapes[of[i]].size >= 6) { from[i] = i; line[tail++] = i; }
  while (head < tail) {
    const i = line[head++], x = i % W, y = (i / W) | 0;
    for (const k of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y ? i - W : -1, y < H - 1 ? i + W : -1]) if (k >= 0 && from[k] < 0) { from[k] = from[i]; line[tail++] = k; }
  }
  const gap = new Map(), meet = (i, k) => {
    const a = from[i], b = from[k]; if (a < 0 || b < 0) return;
    const p = of[a], r = of[b]; if (p === r) return;
    const d = Math.hypot(a % W - b % W, ((a / W) | 0) - ((b / W) | 0)), key = p < r ? p * m + r : r * m + p;
    if (!(gap.get(key) <= d)) gap.set(key, d);
  };
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { const i = y * W + x; if (x < W - 1) meet(i, i + 1); if (y < H - 1) meet(i, i + W); }
  /* Letters of about one height on one line belong together even when they stand far apart; black does not belong with a colour. */
  const cost = (a, b, d) => {
    const ha = a.y1 - a.y0 + 1, hb = b.y1 - b.y0 + 1, over = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0), tall = Math.max(ha, hb), small = Math.min(ha, hb);
    let v = d;
    if (tall < small * 1.7 && over > small * 0.6 && tall < ch * 0.6) v *= 0.6;
    if (a.vivid !== b.vivid) v *= 2;
    else if (a.vivid) { const t = Math.abs(a.hue - b.hue); if (Math.min(t, 360 - t) > 60) v *= 1.3; }
    return v;
  };
  const edges = [...gap].map(([key, d]) => { const a = Math.floor(key / m), b = key % m; return { a, b, v: cost(shapes[a], shapes[b], d) }; }).sort((p, q) => p.v - q.v);
  /* The heart of each space: what has its middle well inside it, or else the biggest thing there. */
  const root = shapes.map((_, i) => i), find = (i) => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; }, heart = new Map();
  for (let k = 0; k < n; k += 1) {
    const mine = []; let most = 0;
    shapes.forEach((c, i) => { if (c && at[i] === k && c.size >= 6) { mine.push(i); if (!most || c.size > shapes[most].size) most = i; } });
    if (!most) continue;
    const mid = mine.filter((i) => { const c = shapes[i], x = (c.sx / c.size / cw) % 1, y = (c.sy / c.size / ch) % 1; return x > 0.27 && x < 0.73 && y > 0.2 && y < 0.8; });
    const all = mid.length ? mid : [most];
    for (const i of all) root[find(i)] = find(all[0]);
    heart.set(find(all[0]), k);
  }
  /* Nearest first. Two groups that each have a heart are two logos, and stay two. */
  const kept = [];
  for (const e of edges) {
    const a = find(e.a), b = find(e.b); if (a === b) continue;
    const ka = heart.get(a), kb = heart.get(b);
    if (ka !== undefined && kb !== undefined) { if (ka !== kb) kept.push(e); continue; }
    if (ka === undefined && kb === undefined) { root[a] = b; continue; }
    /* A loose group finds its logo: remember what is in it, to ask below how near the next logo was. */
    const [loose, own, k] = ka === undefined ? [a, b, ka ?? kb] : [b, a, ka], part = [];
    shapes.forEach((c, i) => { if (c && c.size >= 6 && find(i) === loose) part.push(i); });
    kept.push({ join: part, v: e.v, k });
    root[loose] = own;
  }
  const last = shapes.map((c, i) => { const k = c && heart.get(find(i)); return k === undefined ? at[i] : k; });
  for (const j of kept) {
    if (!j.join) continue;
    const part = new Set(j.join), mass = j.join.reduce((s, i) => s + shapes[i].size, 0); let near = null;
    for (const e of edges) { const p = part.has(e.a), r = part.has(e.b); if (p === r) continue; const o = p ? e.b : e.a; if (last[o] !== j.k && (!near || e.v < near.v)) near = { v: e.v, k: last[o] }; }
    if (!near || near.v >= Math.max(j.v, 2) * SURE) continue;
    /* A speck of worn ink that could be either's stays where it stands: it is no letter. */
    if (mass < cw * ch * 0.0008) { j.join.forEach((i) => { last[i] = at[i]; }); continue; }
    torn.add(j.k); torn.add(near.k);
  }
  return { at: last, torn };
}

/**
 * The logos on a see-through sheet, left to right and top to bottom: [{ png } or { why }] for each space.
 * why: 'empty' (nothing there), 'joined' (it touches the one next to it, or a piece could belong to either), 'cut' (it runs off the picture). null when the picture is not see-through.
 */
export function cutSheet(buf, cols = 3, rows = 2) {
  const im = readRgb(buf);
  if (!im || im.n !== 4) return null;
  const { w, h, px } = im, q = 2, W = Math.ceil(w / q), H = Math.ceil(h / q), on = new Uint8Array(W * H);
  let full = 0;
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (px[(y * w + x) * 4 + 3] > SEEN) { on[(y >> 1) * W + (x >> 1)] = 1; full += 1; }
  if (full > w * h * 0.8) return null;
  /* Every separate shape, with its colour and how much of it is in the middle of each space. */
  const of = new Int32Array(W * H), shapes = [null], stack = new Int32Array(W * H), cw = W / cols, ch = H / rows, n = cols * rows;
  for (let s = 0; s < W * H; s += 1) {
    if (!on[s] || of[s]) continue;
    const id = shapes.length, c = { size: 0, sx: 0, sy: 0, x0: W, x1: 0, y0: H, y1: 0, by: new Uint32Array(n), heart: new Uint32Array(n) }, sum = [0, 0, 0, 0];
    let top = 0; stack[top++] = s; of[s] = id;
    while (top) {
      const i = stack[--top], x = i % W, y = (i / W) | 0, k = Math.min(rows - 1, (y / ch) | 0) * cols + Math.min(cols - 1, (x / cw) | 0), fx = (x / cw) % 1, fy = (y / ch) % 1, o = (Math.min(h - 1, y * q) * w + Math.min(w - 1, x * q)) * 4;
      c.size += 1; c.sx += x; c.sy += y; c.by[k] += 1; if (fx > 0.25 && fx < 0.75 && fy > 0.2 && fy < 0.8) c.heart[k] += 1;
      for (let j = 0; j < 3; j += 1) sum[j] += px[o + j] * px[o + 3]; sum[3] += px[o + 3];
      if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      for (let dy = -1; dy < 2; dy += 1) for (let dx = -1; dx < 2; dx += 1) { const X = x + dx, Y = y + dy, t = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && on[t] && !of[t]) { of[t] = id; stack[top++] = t; } }
    }
    const [r, g, b] = sum.map((v) => v / (sum[3] || 1)), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo;
    c.vivid = d > 45; c.hue = !d ? 0 : (60 * (hi === r ? (g - b) / d : hi === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 360) % 360;
    shapes.push(c);
  }
  const { at, torn } = groupShapes(shapes, of, W, H, cw, ch, n, cols), box = Array.from({ length: n }, () => null), why = Array(n).fill('');
  for (const k of torn) why[k] = 'joined';
  for (let s = 1; s < shapes.length; s += 1) {
    const c = shapes[s]; c.at = at[s];
    if (c.size < 6) continue;
    /* One shape that fills the middle of two spaces is two logos that touch. One that only leans over is not, unless it takes much of the next space. */
    if (n > 1) for (let k = 0; k < n; k += 1) if (k !== c.at && (c.heart[k] > cw * ch * 0.012 || c.by[k] > cw * ch * 0.12)) { why[k] = 'joined'; why[c.at] = 'joined'; }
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
