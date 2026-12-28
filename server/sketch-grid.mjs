/**
 * sketch-grid.mjs - reads a sheet of character sketches and finds the figures on it (2026-12-27), so it can be cut into buttons.
 *
 * A sheet is good only when it holds the right number of separate figures, one to a cell of the grid, with clear white between them.
 * Anything else (two figures touching, one missing, a figure cut off by the edge) is refused, and the caller asks for another.
 *
 * No dependencies: a small PNG reader (8 bits, not interlaced, which is what the image service sends) and a flood fill.
 */
import zlib from 'node:zlib';

const MAX_PIXELS = 12e6;

/** { width, height, light } where `light` is each pixel's darkest channel (255 is white; see-through counts as white). Null when it is not a PNG this can read. */
export function readPng(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 60 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  let at = 8, width = 0, height = 0, channels = 0;
  const data = [];
  while (at + 12 <= buf.length) {
    const size = buf.readUInt32BE(at);
    const type = buf.toString('latin1', at + 4, at + 8);
    const body = buf.subarray(at + 8, at + 8 + size);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4);
      channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[body[9]] || 0;
      if (body[8] !== 8 || !channels || body[12] !== 0 || !width || !height || width * height > MAX_PIXELS) return null;
    } else if (type === 'IDAT') data.push(body);
    else if (type === 'IEND') break;
    at += 12 + size;
  }
  if (!width || !data.length) return null;
  const stride = width * channels;
  let raw;
  try { raw = zlib.inflateSync(Buffer.concat(data), { maxOutputLength: (stride + 1) * height + 1024 }); } catch { return null; }
  if (raw.length < (stride + 1) * height) return null;
  const light = new Uint8Array(width * height);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const line = Uint8Array.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i += 1) {
      const a = i >= channels ? line[i - channels] : 0;
      const b = prev[i];
      const c = i >= channels ? prev[i - channels] : 0;
      if (filter === 1) line[i] += a;
      else if (filter === 2) line[i] += b;
      else if (filter === 3) line[i] += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        line[i] += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
    }
    for (let x = 0; x < width; x += 1) {
      const i = x * channels;
      const v = channels >= 3 ? Math.min(line[i], line[i + 1], line[i + 2]) : line[i];
      const alpha = channels === 4 ? line[i + 3] : channels === 2 ? line[i + 1] : 255;
      light[y * width + x] = alpha === 255 ? v : 255 - Math.round(((255 - v) * alpha) / 255);
    }
    prev = line;
  }
  return { width, height, light };
}

/** How the figures are laid out: two rows, or one for three or fewer. */
export const gridFor = (count) => (count <= 3 ? { rows: 1, cols: count } : { rows: 2, cols: Math.ceil(count / 2) });

/**
 * The figures on a sheet: { ok: true, boxes: [{ x, y, w, h, hide? }] in pixels, left to right then down } or { ok: false, why }.
 * Works on a small copy: a square is ink when anything in it is darker than near-white.
 */
export function findFigures(img, count) {
  if (!img) return { ok: false, why: 'not a picture this can read' };
  const { width, height, light } = img;
  const { rows, cols } = gridFor(count);
  const step = Math.max(1, Math.round(width / 320));
  const W = Math.floor(width / step), H = Math.floor(height / step);
  const ink = new Uint8Array(W * H);
  let total = 0;
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    let dark = 0;
    for (let j = 0; j < step; j += 1) for (let i = 0; i < step; i += 1) if (light[(y * step + j) * width + x * step + i] < 222) dark += 1;
    if (dark * 6 >= step * step) { ink[y * W + x] = 1; total += 1; }
  }
  if (total === W * H && !light.some((v) => v > 60)) return { ok: false, black: true, why: 'a black picture' };
  if (total > W * H * 0.7) return { ok: false, why: 'the background is not white' };
  /* Joined-up ink is one part; small gaps (a held stick, an open line) are bridged by looking two squares away. */
  const part = new Int32Array(W * H).fill(-1);
  const parts = [];
  const queue = [];
  for (let s = 0; s < W * H; s += 1) {
    if (!ink[s] || part[s] >= 0) continue;
    const id = parts.length;
    const p = { n: 0, x0: W, y0: H, x1: 0, y1: 0 };
    parts.push(p);
    part[s] = id;
    queue.push(s);
    while (queue.length) {
      const q = queue.pop();
      const x = q % W, y = (q - x) / W;
      p.n += 1;
      p.x0 = Math.min(p.x0, x); p.x1 = Math.max(p.x1, x); p.y0 = Math.min(p.y0, y); p.y1 = Math.max(p.y1, y);
      for (let j = -2; j <= 2; j += 1) for (let i = -2; i <= 2; i += 1) {
        const nx = x + i, ny = y + j;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = ny * W + nx;
        if (ink[k] && part[k] < 0) { part[k] = id; queue.push(k); }
      }
    }
  }
  const cellH = H / rows, cellW = W / cols;
  /* A beetle on six legs is a figure too, so low ones count; a hat or a drone is lighter than this. */
  const tall = parts.filter((p) => p.y1 - p.y0 > cellH * 0.22 && p.n > cellH * cellW * 0.03);
  /* A pet beside its owner is a second figure in the same place: it goes with the bigger one, if every place still has its own and the two
     are not the same size. */
  const pets = [];
  if (tall.length > count) {
    const size = (p) => (p.x1 - p.x0 + 1) * (p.y1 - p.y0 + 1);
    const place = (p) => Math.min(rows - 1, Math.floor((p.y0 + p.y1) / 2 / cellH)) * cols + Math.min(cols - 1, Math.floor((p.x0 + p.x1) / 2 / cellW));
    const mains = new Map();
    for (const p of [...tall].sort((a, b) => size(b) - size(a))) { const m = mains.get(place(p)); if (!m) mains.set(place(p), p); else if (size(p) < size(m) * 0.75) pets.push([p, m]); }
    if (mains.size === count && mains.size + pets.length === tall.length) for (const [p] of pets) tall.splice(tall.indexOf(p), 1);
    else pets.length = 0;
  }
  if (tall.length !== count) return { ok: false, why: `${tall.length} separate figures, not ${count}` };
  const cells = new Array(count).fill(null);
  /* An odd number leaves the last row short, so its cells are read in order, not by place. */
  const ordered = [...tall].sort((a, b) => Math.floor((a.y0 + a.y1) / 2 / cellH) - Math.floor((b.y0 + b.y1) / 2 / cellH) || a.x0 - b.x0);
  for (const [i, p] of ordered.entries()) {
    if (Math.floor((p.y0 + p.y1) / 2 / cellH) !== Math.floor(i / cols)) return { ok: false, why: 'the figures are not in rows' };
    if (p.x1 - p.x0 > cellW * 1.45 || p.y1 - p.y0 > cellH * 1.12) return { ok: false, why: 'a figure is too big for its place' };
    if (p.x0 <= 0 || p.y0 <= 0 || p.x1 >= W - 1 || p.y1 >= H - 1) return { ok: false, why: 'a figure runs off the edge' };
    cells[i] = { ...p, ids: [parts.indexOf(p)] };
    for (const [q, m] of pets) if (m === p) Object.assign(cells[i], { x0: Math.min(cells[i].x0, q.x0), y0: Math.min(cells[i].y0, q.y0), x1: Math.max(cells[i].x1, q.x1), y1: Math.max(cells[i].y1, q.y1), ids: [...cells[i].ids, parts.indexOf(q)] });
  }
  /* A loose piece (a floating hat, a drone) goes with the figure it is nearest to, when it is close. */
  for (const p of parts) {
    if (tall.includes(p) || p.n < 6 || pets.some(([q]) => q === p)) continue;
    const gap = (c) => Math.max(c.x0 - p.x1, p.x0 - c.x1, c.y0 - p.y1, p.y0 - c.y1, 0);
    const near = cells.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    if (gap(near) > cellW * 0.12) continue;
    const grown = { x0: Math.min(near.x0, p.x0), y0: Math.min(near.y0, p.y0), x1: Math.max(near.x1, p.x1), y1: Math.max(near.y1, p.y1) };
    if (!cells.some((c) => c !== near && meets(c, grown))) { Object.assign(near, grown); near.ids.push(parts.indexOf(p)); }
  }
  /* A sword that reaches over the next one's tail: the boxes overlap though the figures do not touch. A little of that is painted out of
     each cut (hide); a lot of it is not a clean sheet. */
  const size = (c) => (c.x1 - c.x0 + 1) * (c.y1 - c.y0 + 1);
  for (let i = 0; i < count; i += 1) for (let j = i + 1; j < count; j += 1) {
    const [c, d] = [cells[i], cells[j]];
    if (!meets(c, d)) continue;
    const both = (Math.min(c.x1, d.x1) - Math.max(c.x0, d.x0) + 1) * (Math.min(c.y1, d.y1) - Math.max(c.y0, d.y0) + 1);
    if (both > Math.min(size(c), size(d)) * 0.3) return { ok: false, why: 'a cut would go through a figure' };
  }
  /* A little white round each, never reaching into the next one's box. */
  const pad = Math.round(W * 0.012);
  /** The squares of other figures inside this box, with their soft edges, as strips to paint white. Never this figure's own ink. */
  const hidden = (c, b) => {
    const others = new Set(cells.filter((o) => o !== c && meets(o, b)).flatMap((o) => o.ids));
    if (!others.size) return {};
    const hide = [];
    for (let y = b.y0; y <= b.y1; y += 1) {
      let from = -1;
      for (let x = b.x0; x <= b.x1 + 1; x += 1) {
        let theirs = false;
        if (x <= b.x1 && !(ink[y * W + x] && c.ids.includes(part[y * W + x]))) for (let j = -2; j <= 2 && !theirs; j += 1) for (let i = -2; i <= 2 && !theirs; i += 1) {
          const nx = x + i, ny = y + j;
          if (nx >= 0 && ny >= 0 && nx < W && ny < H && ink[ny * W + nx] && others.has(part[ny * W + nx])) theirs = true;
        }
        if (theirs && from < 0) from = x;
        if (!theirs && from >= 0) { hide.push([(from - b.x0) * step, (y - b.y0) * step, (x - from) * step, step]); from = -1; }
      }
    }
    return hide.length ? { hide } : {};
  };
  const boxes = cells.map((c) => {
    const room = (p) => !cells.some((o) => o !== c && meets(o, p));
    let b = { x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1 };
    for (let k = 0; k < pad; k += 1) for (const [side, d] of [['x0', -1], ['y0', -1], ['x1', 1], ['y1', 1]]) {
      const next = { ...b, [side]: b[side] + d };
      if (next.x0 >= 0 && next.y0 >= 0 && next.x1 < W && next.y1 < H && room(next)) b = next;
    }
    return { x: b.x0 * step, y: b.y0 * step, w: (b.x1 - b.x0 + 1) * step, h: (b.y1 - b.y0 + 1) * step, ...hidden(c, b) };
  });
  return { ok: true, boxes };
}
const meets = (a, b) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;
