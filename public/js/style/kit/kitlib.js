// UI kit library: shared by the page (window.KitLib) and the build tool (node). No DOM in here.
// A kit is a set of part generators. Each draws an SVG at ANY size from colour TOKENS (role + shade), so the same code
// makes the live preview (your colours), the files in public/kits/<kit>/ (default colours) and the greyscale masks.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KitLib = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ROLES = ['main', 'secondary', 'accent', 'background', 'panel', 'text', 'warning', 'success'];
  const kits = {}, order = [];
  const register = k => { kits[k.id] = k; order.push(k.id); return k; };

  // ---------- colour tokens ----------
  const TOK = /⟦([a-z]+)\|(-?[\d.]+)⟧/g;
  const T = (role, shade) => '⟦' + role + '|' + (shade || 0) + '⟧'; // the "C" function the generators use
  const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgbHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const shadeHex = (hex, s) => { const c = hexRgb(hex), t = s > 0 ? 255 : 0, k = Math.abs(s); return rgbHex(c.map(v => v + (t - v) * k)); };
  const mixHex = (a, b, k) => { const x = hexRgb(a), y = hexRgb(b); return rgbHex(x.map((v, i) => v + (y[i] - v) * k)); };
  const paint = (svg, resolve) => svg.replace(TOK, (m, r, s) => resolve(r, +s));
  const LIFE = '#e0323c';   // health/life colour: not one of the 8 colour-set roles, always red unless the creator sets one
  const colorResolver = colors => (r, s) => shadeHex(colors[r] || (r === 'life' ? LIFE : '#ff00ff'), s);
  const rolesIn = svg => { const set = new Set(); svg.replace(TOK, (m, r) => { set.add(r); return m; }); return ROLES.concat(['life']).filter(r => set.has(r)); };
  // greyscale mask of ONE role: that role's tokens become white (darker shades become grey), every other token is transparent
  const maskResolver = role => (r, s) => (r === role ? rgbHex([1, 2, 3].map(() => 255 * (s < 0 ? 1 + s : 1))) : 'rgba(0,0,0,0)');

  // ---------- svg helpers ----------
  const n2 = v => +(+v).toFixed(2);
  const svgWrap = (w, h, inner) => '<svg xmlns="http://www.w3.org/2000/svg" width="' + n2(w) + '" height="' + n2(h) + '" viewBox="0 0 ' + n2(w) + ' ' + n2(h) + '">' + inner + '</svg>';
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  // rounded or cut rectangle path; corners = [tl,tr,br,bl]: positive = cut by that much, negative = round by that radius
  function box(x, y, w, h, c) {
    c = c || [0, 0, 0, 0];
    const a = i => Math.abs(c[i]), cut = i => c[i] > 0, rnd = i => c[i] < 0;
    const [tl, tr, br, bl] = [0, 1, 2, 3].map(a);
    let d = 'M' + n2(x + tl) + ' ' + n2(y);
    d += ' L' + n2(x + w - tr) + ' ' + n2(y);
    d += rnd(1) ? ' A' + tr + ' ' + tr + ' 0 0 1 ' + n2(x + w) + ' ' + n2(y + tr) : cut(1) ? ' L' + n2(x + w) + ' ' + n2(y + tr) : '';
    d += ' L' + n2(x + w) + ' ' + n2(y + h - br);
    d += rnd(2) ? ' A' + br + ' ' + br + ' 0 0 1 ' + n2(x + w - br) + ' ' + n2(y + h) : cut(2) ? ' L' + n2(x + w - br) + ' ' + n2(y + h) : '';
    d += ' L' + n2(x + bl) + ' ' + n2(y + h);
    d += rnd(3) ? ' A' + bl + ' ' + bl + ' 0 0 1 ' + n2(x) + ' ' + n2(y + h - bl) : cut(3) ? ' L' + n2(x) + ' ' + n2(y + h - bl) : '';
    d += ' L' + n2(x) + ' ' + n2(y + tl);
    d += rnd(0) ? ' A' + tl + ' ' + tl + ' 0 0 1 ' + n2(x + tl) + ' ' + n2(y) : cut(0) ? ' L' + n2(x + tl) + ' ' + n2(y) : '';
    return d + 'Z';
  }
  // shape language: native = the kit's own corner design; the creator's shape choice reshapes it
  // between = as designed; curvy = rounded; hard = cut; odd = lopsided
  function corners(shape, native, unit, w, h) {
    const u = Math.max(unit || 6, 2), m = Math.min(w, h);
    const cap = v => Math.min(v, m * 0.3);
    switch (shape) {
      case 'curvy': return native.map(v => -cap(Math.max(Math.abs(v) * 1.5, u * 2.2)));
      case 'hard': return native.map(v => cap(Math.max(Math.abs(v), u * 1.2)));
      case 'odd': return [cap(u * 3.4), -cap(u * 0.8), cap(u * 3.4), -cap(u * 0.8)];
      default: return native;
    }
  }
  const dashes = (x1, y1, x2, y2, n) => { let d = ''; for (let i = 0; i <= n; i++) { const t = i / n; d += 'M' + n2(x1 + (x2 - x1) * t) + ' ' + n2(y1 + (y2 - y1) * t) + 'l0 0'; } return d; };
  const noise = (id, freq, octaves, seed) => '<filter id="' + id + '" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="' + freq + '" numOctaves="' + (octaves || 2) + '" seed="' + (seed || 3) + '" result="n"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0 0"/></filter>';

  // gradients and glow filters: grad('g', [[0,C('main'),1],[1,C('main',-.4),1]], 'v'|'h'|'d'), rgrad('r', stops), glow('f', 4)
  const grad = (id, stops, dir) => {
    const v = dir === 'h' ? 'x1="0" y1="0" x2="1" y2="0"' : dir === 'd' ? 'x1="0" y1="0" x2="1" y2="1"' : 'x1="0" y1="0" x2="0" y2="1"';
    return '<linearGradient id="' + id + '" ' + v + '>' + stops.map(s => '<stop offset="' + s[0] + '" stop-color="' + s[1] + '" stop-opacity="' + (s[2] == null ? 1 : s[2]) + '"/>').join('') + '</linearGradient>';
  };
  const rgrad = (id, stops) => '<radialGradient id="' + id + '" cx="0.5" cy="0.5" r="0.5">' + stops.map(s => '<stop offset="' + s[0] + '" stop-color="' + s[1] + '" stop-opacity="' + (s[2] == null ? 1 : s[2]) + '"/>').join('') + '</radialGradient>';
  const glow = (id, sd) => '<filter id="' + id + '" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur in="SourceGraphic" stdDeviation="' + sd + '" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
  const shadow = (id, dx, dy, sd, op) => '<filter id="' + id + '" x="-20%" y="-20%" width="150%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="' + sd + '"/><feOffset dx="' + dx + '" dy="' + dy + '" result="o"/><feComponentTransfer><feFuncA type="linear" slope="' + op + '"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
  const poly = pts => 'M' + pts.map(p => n2(p[0]) + ' ' + n2(p[1])).join(' L') + 'Z';
  const hexPath = (cx, cy, r, flat) => poly([0, 1, 2, 3, 4, 5].map(i => { const a = Math.PI / 3 * i + (flat ? 0 : Math.PI / 6); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }));
  const circle = (cx, cy, r, extra) => '<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(r) + '" ' + (extra || '') + '/>';
  const rect = (x, y, w, h, extra) => '<rect x="' + n2(x) + '" y="' + n2(y) + '" width="' + n2(w) + '" height="' + n2(h) + '" ' + (extra || '') + '/>';
  const path = (d, extra) => '<path d="' + d + '" ' + (extra || '') + '/>';
  const defs = s => '<defs>' + s + '</defs>';
  // pixel-art helper: bitmap rows of chars -> crisp rects. rows: array of strings, map: {char: colourToken}
  const pixels = (x, y, px, rows, map) => { let s = '<g shape-rendering="crispEdges">'; rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = map[r[i]]; if (c) s += '<rect x="' + (x + i * px) + '" y="' + (y + j * px) + '" width="' + px + '" height="' + px + '" fill="' + c + '"/>'; } }); return s + '</g>'; };

  // ---------- part sizes (the contract every kit follows; sizes are the exported source size) ----------
  const PART_CONTRACT = [
    { id: 'panel', w: 256, h: 192, nine: true, use: 'HUD boxes, objective, timer, prompt backing' },
    { id: 'dialog', w: 320, h: 320, nine: true, use: 'Pause menu and pop-up frame' },
    { id: 'strip', w: 256, h: 56, nine: true, use: 'Compass strip, timer, prompt pill' },
    { id: 'bar_frame', w: 384, h: 40, nine: true, use: 'Bar background and frame (health, shield, ammo)' },
    { id: 'bar_fill', w: 384, h: 40, nine: false, use: 'Bar fill, drawn at full width and cropped to the value' },
    { id: 'slot', w: 128, h: 128, nine: false, use: 'Ability slot' },
    { id: 'slot_ready', w: 128, h: 128, nine: false, use: 'Overlay when an ability is ready (glow or ring)' },
    { id: 'map_round', w: 256, h: 256, nine: false, use: 'Round minimap frame (transparent hole)' },
    { id: 'map_square', w: 256, h: 256, nine: false, use: 'Square minimap frame (transparent hole)' },
    { id: 'button', w: 256, h: 64, nine: true, use: 'Button, normal' },
    { id: 'button_hover', w: 256, h: 64, nine: true, use: 'Button, hovered or selected' },
    { id: 'button_pressed', w: 256, h: 64, nine: true, use: 'Button, pressed' },
    { id: 'keycap', w: 64, h: 64, nine: false, use: 'Key prompt cap' },
    { id: 'divider', w: 256, h: 24, nine: false, use: 'Divider line between menu sections' },
    { id: 'reticle', w: 128, h: 128, nine: false, use: 'Crosshair' },
    { id: 'marker', w: 64, h: 64, nine: false, use: 'Objective marker' },
    { id: 'damage_flash', w: 512, h: 288, nine: false, use: 'Screen-edge flash when hurt (fade it with an overlay)' }
  ];
  const ICON_NAMES = ['health', 'shield', 'ammo', 'key', 'gem', 'quest', 'warning', 'pin'];
  const ICON_LABEL = { health: 'Health', shield: 'Shield', ammo: 'Ammo', key: 'Key', gem: 'Gem (currency)', quest: 'Quest', warning: 'Warning', pin: 'Map pin' };

  // ---------- part rendering ----------
  // opts: { shape, role, state, frac, ... }. resolve: (role, shade) => colour. Returns a complete svg string.
  function partSvg(kit, id, w, h, resolve, o) {
    const p = kit.parts[id];
    if (!p) throw new Error(kit.id + ' has no part ' + id);
    const spec = PART_CONTRACT.find(x => x.id === id);
    w = w || spec.w; h = h || spec.h;
    return svgWrap(w, h, splitGlow(paint(p(w, h, T, Object.assign({ shape: 'between' }, o)), resolve)));
  }
  // a gradient fill and a glow filter on one element makes banding in some renderers: draw the fill and the glowing stroke as two elements
  function splitGlow(svg) {
    return svg.replace(/<(path|rect|circle) ([^>]*?)\/>/g, (m, tag, a) => {
      if (!/fill="url\(#/.test(a) || !/filter="url\(#/.test(a) || !/ stroke="/.test(' ' + a)) return m;
      const fillOnly = a.replace(/\s*filter="[^"]*"/, '').replace(/\s*stroke(-width|-dasharray|-linecap|-opacity)?="[^"]*"/g, '');
      const strokeOnly = a.replace(/fill="[^"]*"/, 'fill="none"');
      return '<' + tag + ' ' + fillOnly + '/><' + tag + ' ' + strokeOnly + '/>';
    });
  }
  // the margins a 9-slice needs (pixels at source size); kits can override per part with kit.slice
  const sliceOf = (kit, id) => (kit.slice && kit.slice[id]) || 24;

  return { LIFE, grad, rgrad, glow, shadow, poly, hexPath, circle, rect, path, defs, pixels, register, kits, order, ROLES, T, TOK, hexRgb, rgbHex, shadeHex, mixHex, paint, colorResolver, maskResolver, rolesIn, svgWrap, n2, esc, box, corners, dashes, noise, PART_CONTRACT, ICON_NAMES, ICON_LABEL, partSvg, sliceOf };
});
