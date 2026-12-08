/**
 * gdd-pro-art.js - the cover picture of the design document, drawn from shapes (no image files, no model).
 *
 * `coverArt(category, seed, colours)` returns a list of flat shapes in a unit box (0..1 across, 0..1 down), so one drawing
 * serves the screen (SVG) and the PDF (vector). The motif follows the game's category (a moon over a dark wood for
 * horror, climbing platforms for a platformer, chevrons for a racer ...) and the colours are the game's own palette,
 * so every game gets its own cover, the same game always gets the same one, and nothing is ever fetched or generated.
 *
 * Shapes: { k: 'rect', x, y, w, h, c } | { k: 'disc', x, y, r, c } | { k: 'poly', pts: [[x, y], ...], c }, `c` a #rrggbb colour.
 * `o` (0..1) is an opacity the screen uses; the PDF has none and blends the colour towards `bg` instead (see `flatten`).
 */

function rng(seed) {
  let h = 2166136261;
  for (const ch of String(seed || 'forge')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const parse = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  const n = m ? parseInt(m[1], 16) : 0x808080;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (rgb) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
/** Mix two colours: t = 0 is `a`, t = 1 is `b`. */
export const mix = (a, b, t) => { const x = parse(a), y = parse(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
export const luminance = (hex) => { const [r, g, b] = parse(hex).map((v) => v / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** A colour for text on `bg`: white or near-black, whichever reads. */
export const onColour = (bg) => (luminance(bg) > 0.55 ? '#14161a' : '#ffffff');

/** The motif each category uses. */
export const MOTIFS = {
  combat: 'crosshair', survival_horror: 'moon', adventure_rpg: 'peaks', social_roleplay: 'circles', sim_tycoon: 'skyline',
  platforming: 'steps', puzzle_mystery: 'tiles', party_minigames: 'confetti', sports_racing: 'chevrons', strategy_defense: 'grid'
};

/**
 * @param {string} category  a game category id
 * @param {string} seed      the game's name, so each game's cover is its own
 * @param {{bg,a,b,c}} colours  background and three accents (hex)
 */
export function coverArt(category, seed, colours) {
  const r = rng(`${category}|${seed}`);
  const { bg, a, b, c } = colours;
  const out = [{ k: 'rect', x: 0, y: 0, w: 1, h: 1, c: bg }];
  const motif = MOTIFS[category] || 'peaks';
  const jitter = (v, s = 0.04) => v + (r() - 0.5) * s;

  if (motif === 'moon') {
    out.push({ k: 'disc', x: jitter(0.68, 0.1), y: jitter(0.3, 0.06), r: 0.17, c: mix(bg, a, 0.85) });
    out.push({ k: 'disc', x: 0.72, y: 0.27, r: 0.15, c: mix(bg, a, 0.18) });
    for (let i = 0; i < 4; i += 1) out.push({ k: 'rect', x: 0, y: 0.5 + i * 0.07, w: 1, h: 0.05, c: mix(bg, b, 0.1 + i * 0.05) });
    for (let i = 0; i < 14; i += 1) {
      const x = i / 13, h = 0.18 + r() * 0.3, w = 0.025 + r() * 0.02;
      out.push({ k: 'poly', pts: [[x - w * 2, 1], [x, 1 - h], [x + w * 2, 1]], c: mix(bg, '#000000', 0.55 + r() * 0.3) });
    }
  } else if (motif === 'crosshair') {
    for (let i = 0; i < 5; i += 1) out.push({ k: 'poly', pts: [[0.1 + i * 0.22, 0], [0.2 + i * 0.22, 0], [-0.1 + i * 0.22, 1], [-0.2 + i * 0.22, 1]], c: mix(bg, b, 0.08 + (i % 2) * 0.06) });
    const cx = jitter(0.5, 0.1), cy = 0.42;
    out.push({ k: 'disc', x: cx, y: cy, r: 0.27, c: mix(bg, a, 0.2) }, { k: 'disc', x: cx, y: cy, r: 0.2, c: bg }, { k: 'disc', x: cx, y: cy, r: 0.13, c: mix(bg, a, 0.5) }, { k: 'disc', x: cx, y: cy, r: 0.05, c: a });
    out.push({ k: 'rect', x: cx - 0.34, y: cy - 0.008, w: 0.68, h: 0.016, c: c }, { k: 'rect', x: cx - 0.008, y: cy - 0.34, w: 0.016, h: 0.68, c: c });
  } else if (motif === 'peaks') {
    out.push({ k: 'disc', x: jitter(0.7, 0.16), y: 0.3, r: 0.1, c: c });
    for (let layer = 0; layer < 3; layer += 1) {
      const base = 0.62 + layer * 0.12, col = mix(bg, layer === 2 ? a : b, 0.25 + layer * 0.3);
      let x = -0.1;
      while (x < 1.1) {
        const w = 0.28 + r() * 0.2, h = 0.22 + r() * 0.2 - layer * 0.05;
        out.push({ k: 'poly', pts: [[x, 1.02], [x + w / 2, base - h], [x + w, 1.02]], c: col });
        x += w * 0.6;
      }
      out.push({ k: 'rect', x: 0, y: base + 0.02, w: 1, h: 1, c: col });
    }
  } else if (motif === 'circles') {
    for (let i = 0; i < 7; i += 1) out.push({ k: 'disc', x: 0.12 + i * 0.12 + jitter(0, 0.06), y: 0.5 + Math.sin(i * 1.3 + r()) * 0.22, r: 0.1 + r() * 0.13, c: mix(bg, [a, b, c][i % 3], 0.35 + r() * 0.4) });
  } else if (motif === 'skyline') {
    out.push({ k: 'disc', x: 0.78, y: 0.24, r: 0.09, c });
    let x = 0.02;
    while (x < 0.98) {
      const w = 0.07 + r() * 0.07, h = 0.2 + r() * 0.45;
      out.push({ k: 'rect', x, y: 1 - h, w, h, c: mix(bg, [a, b][Math.floor(r() * 2)], 0.35 + r() * 0.4) });
      for (let wy = 1 - h + 0.04; wy < 0.96; wy += 0.07) out.push({ k: 'rect', x: x + w * 0.2, y: wy, w: w * 0.18, h: 0.02, c: mix(bg, c, 0.8) });
      x += w + 0.012;
    }
  } else if (motif === 'steps') {
    for (let i = 0; i < 6; i += 1) out.push({ k: 'rect', x: 0.06 + i * 0.14 + jitter(0, 0.03), y: 0.82 - i * 0.12, w: 0.2, h: 0.06, c: mix(bg, [a, b, c][i % 3], 0.8) });
    out.push({ k: 'disc', x: 0.81, y: 0.12, r: 0.04, c });
    for (let i = 0; i < 9; i += 1) out.push({ k: 'disc', x: r(), y: r() * 0.7, r: 0.006 + r() * 0.012, c: mix(bg, '#ffffff', 0.5) });
  } else if (motif === 'tiles') {
    const n = 5;
    for (let gy = 0; gy < n; gy += 1) for (let gx = 0; gx < n; gx += 1) {
      const on = r() > 0.45;
      out.push({ k: 'rect', x: 0.1 + gx * 0.16, y: 0.1 + gy * 0.16, w: 0.14, h: 0.14, c: on ? mix(bg, [a, b, c][(gx + gy) % 3], 0.8) : mix(bg, a, 0.1) });
    }
  } else if (motif === 'confetti') {
    for (let i = 0; i < 40; i += 1) {
      const x = r(), y = r(), s = 0.02 + r() * 0.05, col = [a, b, c][i % 3];
      if (i % 3 === 0) out.push({ k: 'disc', x, y, r: s / 2, c: col });
      else if (i % 3 === 1) out.push({ k: 'rect', x, y, w: s, h: s * 0.6, c: col });
      else out.push({ k: 'poly', pts: [[x, y], [x + s, y + s * 0.3], [x + s * 0.3, y + s]], c: col });
    }
  } else if (motif === 'chevrons') {
    for (let i = 0; i < 7; i += 1) {
      const x = -0.1 + i * 0.17, col = mix(bg, [a, b, c][i % 3], 0.5 + (i % 2) * 0.3);
      out.push({ k: 'poly', pts: [[x, 0.1], [x + 0.18, 0.1], [x + 0.36, 0.5], [x + 0.18, 0.9], [x, 0.9], [x + 0.18, 0.5]], c: col });
    }
  } else {
    const n = 7;
    for (let gy = 0; gy < n; gy += 1) for (let gx = 0; gx < n; gx += 1) {
      const wob = (gx % 2) * 0.06;
      out.push({ k: 'disc', x: 0.1 + gx * 0.13, y: 0.12 + gy * 0.12 + wob, r: 0.045, c: r() > 0.7 ? [a, b, c][(gx + gy) % 3] : mix(bg, a, 0.22) });
    }
    out.push({ k: 'poly', pts: [[0.5, 0.2], [0.62, 0.5], [0.5, 0.8], [0.38, 0.5]], c: mix(bg, c, 0.75) });
  }
  return out;
}

/** The same shapes as an SVG string, for the screen. */
export function artSvg(shapes, { title = '' } = {}) {
  const f = (n) => Math.round(n * 1000) / 10;
  const body = shapes.map((s) => {
    if (s.k === 'rect') return `<rect x="${f(s.x)}" y="${f(s.y)}" width="${f(s.w)}" height="${f(s.h)}" fill="${s.c}"/>`;
    if (s.k === 'disc') return `<circle cx="${f(s.x)}" cy="${f(s.y)}" r="${f(s.r)}" fill="${s.c}"/>`;
    return `<polygon points="${s.pts.map(([x, y]) => `${f(x)},${f(y)}`).join(' ')}" fill="${s.c}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${String(title).replace(/[<>&"]/g, '')}">${body}</svg>`;
}
