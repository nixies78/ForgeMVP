// KitView: draws the HUD, pause menu, pop-up and map of a UI kit at 1280x720 from the kit's own SVG parts and icon masks,
// in the creator's colour tokens. Used for the overlay on every screen and for the previews on the UI style screen.
(function () {
  'use strict';
  const KL = window.KitLib;
  const HALO = '0 0 3px #000,0 1px 3px #000,0 0 9px rgba(0,0,0,.75)';
  const rgba = (hex, a) => 'rgba(' + KL.hexRgb(hex).join(',') + ',' + a + ')';
  const W = 1280, H = 720;
  const cache = new Map();
  const sig = c => KL.ROLES.map(r => c[r]).join('');
  const enc = s => encodeURIComponent(s).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29');
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function onColor(hex) { const n = parseInt(hex.slice(1), 16), l = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * l((n >> 16) & 255) + 0.7152 * l((n >> 8) & 255) + 0.0722 * l(n & 255) > 0.4 ? '#111' : '#fff'; }

  // ---------- parts as CSS images (cached by kit, part, size, colours) ----------
  function makeX(kit, m) {
    const c = Object.assign({ life: KL.LIFE }, m.colors), shape = m.shape || 'between', csig = sig(c);
    const X = { kit, c, m, shape, ink: kit.ink ? c[kit.ink] : c.text, inkD: kit.inkDialog ? c[kit.inkDialog] : (kit.ink ? c[kit.ink] : c.text) };
    X.U = (id, w, h, o) => {
      w = Math.round(w); h = Math.round(h);
      const key = [kit.id, id, w, h, csig, shape, JSON.stringify(o || {})].join('|');
      let u = cache.get(key);
      if (!u) {
        if (cache.size > 2500) cache.clear();
        u = "url('data:image/svg+xml;utf8," + enc(KL.partSvg(kit, id, w, h, KL.colorResolver(c), Object.assign({ shape }, o))) + "')";
        cache.set(key, u);
      }
      return u;
    };
    return X;
  }
  const iconUrl = (kit, name, size) => '/kits/' + kit.id + '/icons/' + name + (size <= 64 ? '_64' : '') + '.png';
  const mask = (X, name, size, color, extra) => '<i class="kv-mask" style="width:' + size + 'px;height:' + size + 'px;background:' + color + ';-webkit-mask-image:url(' + iconUrl(X.kit, name, size) + ');mask-image:url(' + iconUrl(X.kit, name, size) + ');' + (X.kit.icons.pixel ? 'image-rendering:pixelated;' : '') + (extra || '') + '"></i>';
  const T = (txt, style) => '<span class="kv-t"' + (style ? ' style="' + style + '"' : '') + '>' + esc(txt) + '</span>';

  // colours used for words: the caller may lend readable versions (m.inks, and m.paperInks for the kits whose frames are pale paper;
  // mock-screens.js), else the palette's own
  const onPaper = (X, part) => Boolean(part === 'dialog' ? X.kit.inkDialog || X.kit.ink : X.kit.ink);
  const inksFor = (X, part) => (onPaper(X, part) && X.m.paperInks) || X.m.inks || X.c;
  const ink = (X, role, part) => inksFor(X, part)[role] || X.c[role];

  // ---------- frames ----------
  function ornCorners(X, w, h, part) {
    const o = X.kit.orn.find(x => x.id === 'corner'); if (!o) return '';
    const s = Math.round(o.size * (part === 'dialog' ? 1.15 : Math.min(1, h / 150 + 0.3)));
    const base = 'position:absolute;width:' + s + 'px;height:' + s + 'px;background:' + X.c[o.role] + ';-webkit-mask:url(/kits/' + X.kit.id + '/' + o.file + ') left top/contain no-repeat;mask:url(/kits/' + X.kit.id + '/' + o.file + ') left top/contain no-repeat;pointer-events:none;';
    return [['left:-2px;top:-2px', ''], ['right:-2px;top:-2px', 'transform:scaleX(-1)'], ['left:-2px;bottom:-2px', 'transform:scaleY(-1)'], ['right:-2px;bottom:-2px', 'transform:scale(-1,-1)']].map(p => '<i class="kv-orn" data-roles="' + o.role + '" style="' + base + p[0] + ';' + p[1] + '"></i>').join('');
  }
  const padOf = (X, part) => Math.round(KL.sliceOf(X.kit, part) * 0.5) + 8;
  // a framed box; inner is HTML. ink = the text colour used on this frame
  function boxed(X, part, w, h, inner, o) {
    o = o || {};
    const pad = o.pad != null ? o.pad : padOf(X, part);
    const col = o.color || (part === 'dialog' ? X.inkD : X.ink);
    const orn = (part === 'panel' || part === 'dialog') && o.orn !== false ? ornCorners(X, w, h, part) : '';
    return '<div class="kv-box" data-roles="panel" style="width:' + w + 'px;height:' + h + 'px;background:' + X.U(part, w, h, o.p) + ';color:' + col + '">' + orn + '<div class="kv-in" style="padding:' + pad + 'px;color:' + col + (X.m.lettering && onPaper(X, part) ? ';--kv-shadow:none;text-shadow:none' : '') + '">' + inner + '</div></div>';
  }
  const abs = (pos, inner, extra) => '<div class="kv-el" style="' + pos + ';' + (extra || '') + '">' + inner + '</div>';
  const frameH = (X, part, contentH) => contentH + 2 * padOf(X, part);

  // ---------- bars ----------
  function bar(X, w, frac, role, h) {
    h = h || 40;
    return '<div class="kv-bar" data-roles="' + role + '" style="width:' + w + 'px;height:' + h + 'px;background:' + X.U('bar_frame', w, h) + '"><div class="kv-fill" style="background:' + X.U('bar_fill', w, h, { role }) + ';clip-path:inset(0 ' + ((1 - frac) * 100).toFixed(1) + '% 0 0)"></div></div>';
  }
  const lbl = (txt, val, extra) => '<div class="kv-lbl" style="' + (extra || '') + '"><span>' + esc(txt) + '</span><b>' + esc(val) + '</b></div>';
  const LBL = 28;

  // ---------- HUD elements: each returns {w,h,html} (html is the inside of the element; the caller positions it) ----------
  function healthEl(X, cfg) {
    const k = X.kit, w = cfg.w, c = X.c, st = cfg.style;
    switch (st) {
      case 'hair': return { w, h: LBL + 40, html: lbl('Health', '86 / 100', 'padding:0 14px') + bar(X, w, 0.72, 'life', 40) };
      case 'tube': { const ch = LBL + 40; return { w, h: frameH(X, 'panel', ch), box: 'panel', html: lbl('Health', '86 / 100') + bar(X, w - 2 * padOf(X, 'panel'), 0.72, 'life', 40) }; }
      case 'hearts': {
        const hs = k.id === 'pixel' ? 52 : 50, hh = k.id === 'pixel' ? 44 : hs;   // pixel hearts: 13x11 cells of 4px
        const hearts = [1, 1, 1, 0.5, 0].map(v => k.id === 'pixel'
          ? '<i class="kv-heart" style="width:' + hs + 'px;height:' + hh + 'px;background:' + X.U('heart', hs, hh, { state: v === 1 ? 'full' : v === 0.5 ? 'half' : 'empty' }) + '"></i>'
          : '<span class="kv-hwrap" style="width:' + hs + 'px;height:' + hs + 'px">' + mask(X, 'health', hs, KL.mixHex(c.life, '#000000', 0.62), 'opacity:.9;position:absolute;left:0;top:0;filter:drop-shadow(0 0 2px rgba(255,255,255,.55)) drop-shadow(0 2px 2px rgba(0,0,0,.6))') + '<span style="position:absolute;left:0;top:0;width:' + hs * v + 'px;height:' + hs + 'px;overflow:hidden">' + mask(X, 'health', hs, c.life, 'filter:drop-shadow(0 0 2px rgba(255,255,255,.6)) drop-shadow(0 2px 2px rgba(0,0,0,.5))') + '</span></span>');
        return { w, h: hh + 4, html: '<div class="kv-row" data-roles="life" style="gap:6px">' + hearts.join('') + '</div>' };
      }
      case 'line': return { w, h: 28, html: bar(X, w, 0.72, 'life', 28) };   // Quiet: just the bar, no title, no number, no panel
      case 'slab': return { w, h: 64, html: '<div class="kv-row" style="gap:10px;align-items:center">' + mask(X, 'health', 54, c.life, 'filter:drop-shadow(3px 3px 0 #000)') + '<div style="width:' + (w - 64) + 'px">' + lbl('Health', '86', 'font-size:1.15em;height:22px') + bar(X, w - 64, 0.72, 'life', 40) + '</div></div>' };
      case 'fort': {
        const row = (icon, col, frac, role, num) => '<div class="kv-row" style="gap:10px;height:40px">' + mask(X, icon, 34, col, 'filter:drop-shadow(0 0 2px #000) drop-shadow(2px 2px 0 #000)') + '<div style="flex:1">' + bar(X, w - 110, frac, role, 30) + '</div><b class="kv-fnum">' + num + '</b></div>';
        return { w, h: 92, html: row('shield', c.text, 0.6, 'secondary', '60') + '<div style="height:8px"></div>' + row('health', c.life, 0.86, 'success', '86') };
      }
      case 'slant': {
        // one framed status block: shield above health, tight and aligned
        const iw = w - 2 * padOf(X, 'panel');
        return { w, h: frameH(X, 'panel', 22 + 20 + 26 + 34), box: 'panel', html: lbl('Shield', '40', 'font-size:.9em;height:22px') + bar(X, iw, 0.4, 'secondary', 20) + lbl('Health', '86', 'height:26px;margin-top:2px') + bar(X, iw, 0.72, 'life', 34) };
      }
      case 'slant_old': return { w, h: LBL + 36 + 4 + 36, html: lbl('Shield', '40', 'font-size:.9em;height:22px;opacity:.85') + bar(X, w, 0.4, 'secondary', 34).replace('data-roles="secondary"', 'data-roles="secondary"') + lbl('Health', '86', 'height:26px;margin-top:2px') + bar(X, w, 0.72, 'life', 36) };
      case 'cells': { const ch = LBL + 36; return { w, h: frameH(X, 'panel', ch), box: 'panel', html: lbl('HP // ', '086') + bar(X, w - 2 * padOf(X, 'panel'), 0.72, 'life', 36) }; }
      case 'pill': return { w, h: 60, html: '<div class="kv-row" style="gap:6px;align-items:center"><span class="kv-badge" data-roles="warning" style="background:' + c.warning + ';border-color:' + c.text + '">' + mask(X, 'health', 34, onColor(c.warning)) + '</span><div style="width:' + (w - 66) + 'px;margin-left:-10px">' + bar(X, w - 56, 0.72, 'life', 46) + '</div></div>' };
      case 'pillcard': { const ch = LBL + 40; return { w, h: frameH(X, 'panel', ch), box: 'panel', html: lbl('Health', '86') + bar(X, w - 2 * padOf(X, 'panel'), 0.72, 'life', 40) }; }
      default: return { w, h: 70, html: lbl('Health', '86') + bar(X, w, 0.72, 'life', 40) };
    }
  }
  function ammoEl(X, cfg) {
    const c = X.c, w = cfg.w, st = cfg.style, pad = padOf(X, 'panel');
    const big = '<div class="kv-bigammo"><b>24</b><small>/ 90</small></div>';
    switch (st) {
      case 'hair2': return { w, h: LBL + 34, html: lbl('Ammo', '24 / 90', 'padding:0 14px;font-size:.85em') + bar(X, w, 0.6, 'secondary', 34) };
      case 'tube2': return { w, h: LBL + 40, html: lbl('Ammo', '24 / 90') + bar(X, w, 0.6, 'secondary', 40) };
      case 'ring': { const s = 88, r = 34, circ = 2 * Math.PI * r; return { w: s, h: s, html: '<svg width="' + s + '" height="' + s + '" viewBox="0 0 88 88" data-roles="secondary"><circle cx="44" cy="44" r="' + r + '" fill="' + c.panel + '" fill-opacity=".45" stroke="' + c.text + '" stroke-opacity=".3" stroke-width="9"/><circle cx="44" cy="44" r="' + r + '" fill="none" stroke="' + c.secondary + '" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + (circ * 0.62).toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 44 44)"/></svg><b class="kv-ringnum">24</b>' }; }
      case 'line2': return { w, h: 28, html: '<div style="' + 'background:' + rgba(KL.mixHex(X.c.panel, '#000000', 0.55), 0.5) + ';box-shadow:0 0 0 8px ' + rgba(KL.mixHex(X.c.panel, '#000000', 0.55), 0.5) + ';border-radius:8px;' + '">' + bar(X, w, 0.6, 'secondary', 28) + '</div>' };
      case 'big': { const ch = 92; return cfg.frame === 'panel' ? { w, h: frameH(X, 'panel', ch), box: 'panel', html: big + bar(X, w - 2 * pad, 0.6, 'secondary', 30) } : { w, h: 96, html: big + bar(X, w, 0.6, 'secondary', 34) }; }
      case 'pill2': return { w, h: 52, html: '<div class="kv-row" style="gap:6px;align-items:center"><span class="kv-badge" data-roles="secondary" style="width:46px;height:46px;background:' + c.secondary + ';border-color:' + c.text + '">' + mask(X, 'ammo', 28, onColor(c.secondary)) + '</span><div style="margin-left:-10px">' + bar(X, w - 46, 0.6, 'secondary', 40) + '</div></div>' };
      case 'pillcard2': return { w, h: LBL + 40, html: lbl('Ammo', '24 / 90') + bar(X, w, 0.6, 'secondary', 40) };
      case 'pixbar': return { w, h: LBL + 36, html: lbl('Ammo', '24') + bar(X, w, 0.6, 'secondary', 36) };
      default: return { w, h: 70, html: lbl('Ammo', '24 / 90') + bar(X, w, 0.6, 'secondary', 40) };
    }
  }
  function objectiveEl(X, cfg) {
    const c = X.c, k = X.kit, w = cfg.w;
    const head = '<div class="kv-row kv-ot"><i class="kv-dia" data-roles="accent" style="background:' + c.accent + '"></i><b>Objective</b><span class="kv-cnt">1 / 3</span></div>';
    const goal = X.m.goal || ['First goal done', 'The next goal goes here'];
    const lines = '<div class="kv-ol"><span class="kv-tick" data-roles="success" style="color:' + ink(X, 'success') + '">✓</span> ' + esc(goal[0]) + '</div><div class="kv-ol" style="padding-left:1.4em">' + esc(goal[1]) + '</div>' + (goal[2] ? '<div class="kv-ol kv-dist" data-roles="accent" style="color:' + ink(X, 'accent') + ';padding-left:1.4em">' + esc(goal[2]) + '</div>' : '');
    const inner = head + (cfg.swash ? swash(X, w) : '') + lines;
    const ch = 36 + (goal[2] ? 3 : 2) * 30;
    if (cfg.frame === 'none') return { w, h: ch, html: '<div style="border-radius:12px;background:' + rgba(KL.mixHex(X.c.panel, '#000000', 0.4), 0.5) + ';box-shadow:0 0 0 8px ' + rgba(KL.mixHex(X.c.panel, '#000000', 0.4), 0.5) + ';text-align:' + (cfg.align || 'left') + ';text-shadow:' + (k.font.shadow || HALO) + '">' + head + (cfg.swash ? swash(X, w) : X.U('divider', w, 24) ? '<div class="kv-div" style="width:' + w + 'px;background:' + X.U('divider', w, 24) + '"></div>' : '') + lines + '</div>' };
    return { w, h: frameH(X, 'panel', ch), box: 'panel', html: inner };
  }
  function swash(X, w) { const o = X.kit.orn.find(x => x.id === 'swash'); return o ? '<i class="kv-swash" data-roles="' + o.role + '" style="width:' + Math.min(w, 220) + 'px;height:34px;background:' + X.c[o.role] + ';-webkit-mask:url(/kits/' + X.kit.id + '/' + o.file + ') left center/contain no-repeat;mask:url(/kits/' + X.kit.id + '/' + o.file + ') left center/contain no-repeat"></i>' : ''; }
  function timerEl(X, cfg) {
    const big = cfg.big ? 'font-size:1.5em;' : '';
    if (cfg.frame === 'strip') { const w = cfg.big ? 250 : 240, h = 58; return { w, h, box: 'strip', html: '<div class="kv-timer" style="' + big + '"><b>02:41</b><span>Score 1,250</span></div>', pad: 8 }; }
    return { w: 200, h: 56, html: '<div class="kv-timer" style="' + big + 'text-align:' + (cfg.align || 'left') + ';justify-content:' + (cfg.align === 'right' ? 'flex-end' : 'flex-start') + '"><b>02:41</b><span>Score 1,250</span></div>' };
  }
  function compassEl(X, cfg) {
    const w = cfg.w, h = 58;
    const cells = ['W', '·', '·', 'N', '·', '◆', '·', 'E'].map(t => t === '◆' ? '<span class="kv-mk" data-roles="accent" style="color:' + X.c.accent + '">◆<small>120 m</small></span>' : '<span' + (t === 'N' ? ' class="kv-cn"' : '') + '>' + t + '</span>').join('');
    return { w, h, box: 'strip', html: '<div class="kv-compass' + (X.kit.ticks ? ' kv-ticks' : '') + '"' + (cfg.big ? ' style="font-size:1.75em;font-weight:900;height:52px"' : '') + '>' + cells + '</div>', pad: 8, color: X.c.text };
  }
  function promptEl(X, cfg) {
    const kc = '<i class="kv-key" data-roles="accent" style="background:' + X.U('keycap', 64, 64) + ';color:' + (X.kit.keyInk ? X.c[X.kit.keyInk] : onColor(X.c.accent)) + ';text-shadow:' + HALO + '">E</i>';
    if (cfg.frame === 'mini') { const a = X.c.accent; return { w: 210, h: 34, html: '<div class="kv-row" style="gap:8px;justify-content:center;height:34px;padding:0 12px;background:' + rgba(KL.mixHex(X.c.panel, '#000000', 0.5), 0.78) + ';' + (X.kit.ticks ? 'clip-path:polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%);border-bottom:1px solid ' + a + ';box-shadow:0 0 6px ' + rgba(a, 0.5) + ';' : 'border-radius:9px;border:1px solid ' + rgba(a, 0.7) + ';') + 'font-size:.8em;letter-spacing:.06em;text-shadow:' + HALO + ';' + (X.kit.ticks ? 'text-transform:uppercase' : '') + '"><i class="kv-key" data-roles="accent" style="width:24px;height:24px;font-size:.8em;text-shadow:' + HALO + ';background:' + X.U('keycap', 64, 64) + ';color:' + (X.kit.keyInk ? X.c[X.kit.keyInk] : onColor(a)) + '">E</i>' + T(X.m.prompt || 'Use this') + '</div>' }; }
    if (cfg.frame === 'strip') return { w: 350, h: 76, box: 'strip', pad: 10, html: '<div class="kv-row" style="gap:12px;justify-content:center;height:56px">' + kc + T(X.m.prompt || 'Use this') + '</div>' };
    return { w: 290, h: 56, html: '<div class="kv-row kv-scrim" style="gap:12px;justify-content:center;height:56px;border-radius:10px;background:' + rgba(KL.mixHex(X.c.panel, '#000000', 0.45), 0.82) + ';text-shadow:' + (X.kit.font.shadow || HALO) + '">' + kc + T(X.m.prompt || 'Use this') + '</div>' };
  }
  function mapSvg(c) {
    return '<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" width="100%" height="100%"><rect width="100" height="100" fill="' + c.background + '"/><path d="M-5 70 C20 55 30 80 55 62 S90 40 105 45" fill="none" stroke="' + c.main + '" stroke-width="9" opacity=".45"/><path d="M10 -5 L22 40 L18 70 L40 105 M-5 30 L50 36 L105 22 M60 -5 L55 36 L72 105" fill="none" stroke="' + c.secondary + '" stroke-width="3.2" stroke-linecap="round"/><rect x="62" y="48" width="14" height="10" fill="' + c.secondary + '" opacity=".55"/><rect x="26" y="14" width="10" height="9" fill="' + c.secondary + '" opacity=".55"/><circle cx="74" cy="22" r="5.5" fill="' + c.warning + '"/><path d="M78 66 l2.4 6 6.2.4 -4.8 4 1.6 6 -5.4 -3.4 -5.4 3.4 1.6 -6 -4.8 -4 6.2 -.4z" fill="' + c.accent + '"/><path d="M38 62 l7 14 -7 -4 -7 4z" fill="' + c.text + '" stroke="' + c.panel + '" stroke-width="1.4" transform="rotate(-20 38 68)"/></svg>';
  }
  function mapEl(X, cfg, shape) {
    const s = cfg.s, part = shape === 'circle' ? 'map_round' : 'map_square', inset = X.kit.hud.map.inset || (X.kit.id === 'pixel' ? 18 : 20);
    const clip = shape === 'circle' ? 'border-radius:50%' : 'border-radius:' + (X.shape === 'curvy' ? 26 : X.kit.id === 'pixel' || X.kit.id === 'arcade' ? 0 : 14) + 'px';
    return { w: s, h: s, html: '<div class="kv-map" data-roles="background" style="' + (cfg.ghost ? 'opacity:.8' : '') + '"><div class="kv-mapin" style="inset:' + inset + 'px;' + clip + '">' + mapSvg(X.c) + '</div><div class="kv-mapfr" style="background:' + X.U(part, s, s) + '"></div></div>' };
  }
  const SLOTS = ['gun', 'shield', 'gem', 'key', 'quest'];
  const GUN = 'url("data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="#fff" d="M4 18h46l4 4h6v12h-8l-2 3H36l-2 10c-.4 2-2 3-4 3h-6c-2.4 0-4-2-3.4-4.4L24 37H10c-3.3 0-6-2.7-6-6z"/></svg>') + '")';
  function slotsEl(X, cfg) {
    const SLOT_ICONS = X.m.lettering && X.m.combat === false ? ['key', 'shield', 'gem', 'quest', 'health'] : SLOTS;
    const k = X.kit, s = cfg.size, g = cfg.gap || 8, n = cfg.n || { quiet: 3, arcade: 5, pixel: 5 }[k.id] || 4, keys = cfg.nums ? ['1', '2', '3', '4', '5'] : ['Q', 'E', 'R', 'F', 'G'], CAP = cfg.caption ? 34 : 0;
    const one = (i, x, y, sz) => {
      const ready = i === 0, cool = i === 2;
      const w = sz || s, ic = Math.round(w * 0.5);
      return '<div class="kv-slot' + (cool ? ' cool' : '') + '" data-roles="panel' + (ready ? ' accent' : '') + '" style="left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + w + 'px;background:' + X.U('slot', w, w) + (cfg.tilt ? ';transform:rotate(' + [-4, 3, -2, 4, -3][i] + 'deg)' : '') + '">' +
        (ready ? '<i class="kv-ready" style="background:' + X.U('slot_ready', w, w) + '"></i>' : '') + (SLOT_ICONS[i] === 'gun' ? '<i class="kv-mask" style="width:' + ic + 'px;height:' + ic + 'px;background:' + (ready ? X.c.accent : X.c.text) + ';-webkit-mask-image:' + GUN + ';mask-image:' + GUN + ';-webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;position:absolute;left:' + (w - ic) / 2 + 'px;top:' + (w - ic) / 2 + 'px"></i><b class="kv-amc" style="color:' + X.c.text + '">24</b>' : mask(X, SLOT_ICONS[i], ic, ready ? ink(X, 'accent') : X.m.lettering ? X.ink : X.c.text, 'position:absolute;left:' + (w - ic) / 2 + 'px;top:' + (w - ic) / 2 + 'px')) + '<em style="color:' + X.c.text + '">' + (cool ? '8' : keys[i]) + '</em></div>' + (CAP ? '<span class="kv-cap" style="left:' + (x - 14) + 'px;top:' + (y + w + 4) + 'px;width:' + (w + 28) + 'px"><b>' + keys[i] + '</b> ' + (SLOT_ICONS[i] === 'gun' ? 'Gun' : KL.ICON_LABEL[SLOT_ICONS[i]].split(' ')[0]) + '</span>' : '');
    };
    let html = '', W2, H2;
    if (cfg.arrange === 'diamond' || cfg.arrange === 'cross') {
      const d = s * (cfg.arrange === 'diamond' ? 0.62 : 0.6); W2 = H2 = s + 2 * d;
      const pts = [[d, 0], [0, d], [2 * d, d], [d, 2 * d]]; // top, left, right, bottom
      html = [0, 1, 2, 3].map(i => one(i, pts[i][0], pts[i][1])).join('');
    } else if (cfg.arrange === 'col') { W2 = s; H2 = n * s + (n - 1) * g; html = [...Array(n)].map((_, i) => one(i, 0, i * (s + g))).join(''); }
    else {
      const off = cfg.arrange === 'hexrow' ? Math.round(s * 0.3) : 0, step = cfg.arrange === 'hexrow' ? s * 0.88 + g : s + g;
      W2 = Math.round((n - 1) * step + s); H2 = s + off + CAP;
      html = [...Array(n)].map((_, i) => one(i, Math.round(i * step), i % 2 && off ? off : 0)).join('');
    }
    return { w: W2, h: H2, html: '<div class="kv-slots" style="width:' + W2 + 'px;height:' + H2 + 'px">' + html + '</div>' };
  }

  // ---------- HUD ----------
  // ONE place for the screen-edge rule: anything a kit places within `near` px of an edge is pulled to the same small safe margin, so every kit hugs the edges and leaves the centre clear
  const SAFE = { left: 26, right: 26, top: 14, bottom: 28, near: 64 };
  const edge = pos => pos.replace(/(left|right|top|bottom):(\d+)px/g, (m, side, v) => (+v <= SAFE.near ? side + ':' + SAFE[side] + 'px' : m));
  function put(X, key, el, cfg, extra) {
    if (!el) return '';
    const inner = el.box ? boxed(X, el.box, el.w, el.h, el.html, { pad: el.pad, color: el.color }) : el.html;
    return abs(edge(cfg.pos), inner, 'width:' + el.w + 'px;height:' + el.h + 'px;' + (extra || '')).replace('class="kv-el"', 'class="kv-el kv-el-' + key + '"');
  }
  // ---------- Fortnite native: a copy of the standard Fortnite HUD, laid out from the reference screenshot (746x415 reference px -> 1280x720) ----------
  const FK = 1280 / 746;
  const fp = n => Math.round(n * FK);
  const FT = 'font-family:"Burbank Big Condensed","Arial Narrow Bold",Impact,"Franklin Gothic Heavy",sans-serif;font-weight:900;color:#fff;text-shadow:0 0 2px #000,0 1px 3px #000,1px 1px 0 #000,-1px -1px 0 #000;';
  const fabs = (x, y, w, h, inner, extra) => '<div style="position:absolute;left:' + fp(x) + 'px;top:' + fp(y) + 'px;' + (w ? 'width:' + fp(w) + 'px;' : '') + (h ? 'height:' + fp(h) + 'px;' : '') + FT + (extra || '') + '">' + inner + '</div>';
  const fbar = (x, y, w, h, frac, col, col2) => fabs(x, y, w, h, '<div style="position:absolute;inset:0;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.35)"></div><div style="position:absolute;left:1px;top:1px;bottom:1px;width:calc(' + (frac * 100) + '% - 2px);background:linear-gradient(' + col2 + ',' + col + ')"></div>');
  const BUILD = [['<path d="M6 30 V8 H34 V30Z"/>'], ['<path d="M4 24 L20 10 L36 24 L20 34Z"/>'], ['<path d="M6 32 H14 V24 H22 V16 H30 V8 H34 V32Z"/>'], ['<path d="M4 30 L20 6 L36 30Z"/>']];
  function fortNative(X) {
    const m = X.m, els = m.els || [], has = x => els.includes(x), combat = m.combat !== false;
    let o = '';
    // top left: name and a thin health line
    o += fabs(18, 27, 120, 12, 'Player', 'font-size:' + fp(8) + 'px;line-height:1;letter-spacing:.02em');
    o += fbar(18, 38, 88, 4, 0.76, '#6ed03a', '#a0ee60');
    // top centre: compass with degrees
    const comp = [['210', 300, 0], ['SW', 328, 1], ['240', 354, 0], ['255', 379, 0], ['W', 403, 2], ['285', 428, 0], ['300', 453, 0], ['NW', 478, 1]];
    o += fabs(369, 3, 0, 0, '▼', 'font-size:' + fp(6) + 'px;line-height:1;transform:translateX(-50%)') + fabs(369, 9, 0, 0, '250', 'font-size:' + fp(7) + 'px;line-height:1;transform:translateX(-50%)');
    o += comp.map(c => fabs(c[1], c[2] === 2 ? 11 : 17, 0, 0, c[0], 'transform:translateX(-50%);line-height:1;font-size:' + fp(c[2] === 2 ? 15 : c[2] === 1 ? 9 : 6) + 'px;' + (c[2] === 0 ? 'opacity:.85' : ''))).join('');
    // top right: minimap, location, fps, counters
    const mapC = { background: '#b5cf86', main: '#86a856', secondary: '#e9e3c4', text: '#fff', accent: '#e8453c', panel: '#333', warning: '#e8453c', success: '#4caf50' };
    o += fabs(628, 12, 109, 108, '<div style="position:absolute;inset:0;border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.5)">' + mapSvg(mapC) + '</div><div style="position:absolute;right:' + fp(4) + 'px;bottom:' + fp(3) + 'px;font-size:' + fp(8) + 'px;line-height:1;letter-spacing:.04em;color:#fff">LONEL</div>');
    o += fabs(560, 10, 62, 10, '104 FPS', 'font-size:' + fp(6.5) + 'px;line-height:1;text-align:right');
    o += fabs(636, 124, 100, 12, '<span style="display:inline-flex;gap:' + fp(7) + 'px;align-items:center;background:rgba(0,0,0,.35);padding:0 ' + fp(4) + 'px;border-radius:3px"><span>◷ 1:26</span><span>☻ 9</span><span>☠ 5</span></span>', 'font-size:' + fp(8) + 'px;line-height:' + fp(11) + 'px');
    // right middle: materials, ammo boxes, build pieces
    const res = [['#b88a4a', '969'], ['#c8644c', '871'], ['#9aa4b0', '8']];
    o += res.map((r, i) => fabs(668 + i * 24, 250, 22, 34, '<div style="width:' + fp(18) + 'px;height:' + fp(16) + 'px;margin:0 auto;background:' + r[0] + ';border:1px solid rgba(0,0,0,.6);border-radius:2px;box-shadow:inset 0 -3px 0 rgba(0,0,0,.25)"></div><div style="text-align:center;font-size:' + fp(7.5) + 'px;line-height:1;margin-top:' + fp(3) + 'px">' + r[1] + '</div>')).join('');
    const am = [['#53c445', '16', 'Q'], ['#e3893a', '2', 'C'], ['#8e5bd0', '1', '']];
    o += am.map((a, i) => fabs(668 + i * 24, 290, 22, 28, '<div style="position:relative;width:' + fp(19) + 'px;height:' + fp(19) + 'px;margin:0 auto;background:rgba(0,0,0,.5);border:1px solid ' + a[0] + ';box-shadow:inset 0 -' + fp(6) + 'px 0 ' + a[0] + '55"><span style="position:absolute;right:2px;bottom:0;font-size:' + fp(7) + 'px;line-height:1">' + a[1] + '</span></div><div style="text-align:center;font-size:' + fp(5.5) + 'px;line-height:1;margin-top:' + fp(2) + 'px;opacity:.9">' + a[2] + '</div>')).join('');
    o += fabs(624, 336, 14, 20, '✥', 'font-size:' + fp(11) + 'px;line-height:1;opacity:.9');
    o += BUILD.map((b, i) => fabs(640 + i * 24, 333, 24, 26, '<svg viewBox="0 0 40 40" width="' + fp(21) + '" height="' + fp(21) + '" fill="#5ec1ff" fill-opacity=".85" stroke="#fff" stroke-width="2" stroke-linejoin="round">' + b[0] + '</svg>')).join('');
    // bottom: shield and health, numbers on the left
    if (combat || has('health')) {
      o += fabs(296, 368, 30, 10, '<span style="display:flex;justify-content:flex-end;gap:' + fp(3) + 'px"><span>100</span><span style="opacity:.6">|</span><span style="opacity:.8">100</span></span>', 'font-size:' + fp(7) + 'px;line-height:' + fp(9) + 'px');
      o += fabs(296, 378, 30, 10, '<span style="display:flex;justify-content:flex-end;gap:' + fp(3) + 'px"><span>76</span><span style="opacity:.6">|</span><span style="opacity:.8">100</span></span>', 'font-size:' + fp(7) + 'px;line-height:' + fp(9) + 'px');
      o += fbar(330, 368, 128, 8, 1, '#2f8ff0', '#6cc0ff') + fbar(330, 378, 128, 9, 0.76, '#5cc02a', '#9be85a');
    }
    // bottom right: hotbar of six slots (pickaxe + five items) with key numbers
    const hb = [['#7b3fb8', 'quest', ''], ['#3a7a3a', 'ammo', '322'], ['#2f8fe0', 'gem', '1'], ['#4a4a4a', 'ammo', '136'], ['#2f7fc0', 'ammo', '312'], ['#4b6aa8', 'shield', '']];
    if (has('abilities') || has('ammo') || true) o += hb.map((s, i) => fabs(522 + i * 36, 362, 33, 40, '<div style="position:relative;width:' + fp(33) + 'px;height:' + fp(33) + 'px;background:linear-gradient(rgba(0,0,0,.2),' + s[0] + '99);border:' + (i === 5 ? 2 : 1) + 'px solid ' + (i === 5 ? '#fff' : 'rgba(255,255,255,.55)') + ';box-shadow:inset 0 -' + fp(6) + 'px 0 ' + s[0] + '88">' + mask(X, s[1], fp(22), '#fff', 'position:absolute;left:' + fp(5.5) + 'px;top:' + fp(4) + 'px;filter:drop-shadow(0 1px 1px #000)') + (s[2] ? '<span style="position:absolute;right:2px;bottom:0;font-size:' + fp(7) + 'px;line-height:1">' + s[2] + '</span>' : '') + '</div><div style="margin:' + fp(3) + 'px auto 0;width:' + fp(9) + 'px;height:' + fp(9) + 'px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.4);font-size:' + fp(6) + 'px;line-height:' + fp(9) + 'px;text-align:center">' + (i + 1) + '</div>')).join('');
    // centre: tiny crosshair and the item prompt
    if ((m.camera || 'third') !== 'top' && (m.camera || 'third') !== 'side') o += fabs(359, 202, 22, 22, '', 'border:1.5px solid rgba(255,255,255,.85);border-radius:50%;box-shadow:0 0 2px #000');
    if (has('prompts')) o += fabs(404, 205, 150, 24, '<span style="display:inline-flex;align-items:center;gap:' + fp(5) + 'px"><span style="width:' + fp(19) + 'px;height:' + fp(19) + 'px;border:2px solid #fff;border-radius:50%;background:rgba(0,0,0,.55);display:inline-grid;place-items:center;font-size:' + fp(9) + 'px;line-height:1">E</span><span style="font-size:' + fp(9) + 'px;background:rgba(0,0,0,.35);padding:' + fp(2) + 'px ' + fp(5) + 'px;border-radius:3px;border-bottom:' + fp(1.5) + 'px solid #4aa3ff">Open Chest</span></span>');
    return o;
  }

  function hudHTML(X) {
    if (X.kit.native && !X.m.lettering) return fortNative(X);   // the Fortnite copy has its own fixed colours and lettering
    const k = X.kit, m = X.m, H_ = k.hud, els = m.els || [], mm = m.mm || 'none', has = x => els.includes(x);
    let o = '';
    if (has('health')) { o += put(X, 'health', healthEl(X, H_.health), H_.health); if (m.combat !== false && H_.boss && !m.goal && !m.chips) o += bossEl(X, H_.boss); }
    if (has('ammo') && m.combat !== false) o += put(X, 'ammo', ammoEl(X, H_.ammo), H_.ammo);
    if (has('objective')) o += put(X, 'objective', objectiveEl(X, H_.objective), H_.objective);
    if (has('timer')) o += put(X, 'timer', timerEl(X, H_.timer), H_.timer);
    if (mm === 'circle' || mm === 'square') o += put(X, 'map', mapEl(X, H_.map, mm), H_.map);
    if (mm === 'compass') o += put(X, 'compass', compassEl(X, { w: H_.compass.w }), H_.compass);
    if (has('abilities')) o += put(X, 'slots', slotsEl(X, H_.slots), H_.slots);
    if (has('prompts')) o += put(X, 'prompt', promptEl(X, H_.prompt), H_.prompt);
    const cam = m.camera || 'third';
    if ((cam === 'first' || cam === 'third') && (has('ammo') || cam === 'first')) o += '<div class="kv-ret" data-roles="accent" style="width:' + H_.reticle + 'px;height:' + H_.reticle + 'px;background:' + X.U('reticle', 128, 128) + '"></div>';
    return '<div class="kv-hud">' + (m.board ? boardHTML(X) : '') + o + '</div>';
  }
  // a board of pieces in the palette's colours, for the games played on one
  function boardHTML(X) {
    const c = X.c, s = 74, g = 8, cols = 7, rows = 6, w = cols * (s + g) + 28, h = rows * (s + g) + 28;
    const roles = ['main', 'secondary', 'accent', 'success', 'warning'], shape = ['50%', '16px', '50% 50% 16px 16px', '26px 6px 26px 6px', '10px'];
    const piece = i => { const r = (i * 7 + Math.floor(i / cols) * 3) % 5; return '<i style="width:' + s + 'px;height:' + s + 'px;border-radius:' + shape[r] + ';background:' + c[roles[r]] + ';box-shadow:inset 0 -9px 0 rgba(0,0,0,.2),inset 0 7px 0 rgba(255,255,255,.28)"></i>'; };
    return '<div style="position:absolute;left:' + (W - w) / 2 + 'px;top:' + (H - h - 34) + 'px;width:' + w + 'px;height:' + h + 'px;padding:18px;border-radius:26px;background:' + c.panel + 'e0;display:grid;grid-template-columns:repeat(' + cols + ',' + s + 'px);gap:' + g + 'px">' + [...Array(cols * rows)].map((_, i) => piece(i)).join('') + '</div>';
  }
  // ---------- the HUD of the creator's own game (m.own: [{ kind, label, value }], m.ownGoal): only what that game has, in this kit's own parts ----------
  const TOP = ['team-scores', 'timer', 'round', 'score'], LOW = ['health', 'lives', 'progress'];
  function share(value, d) { const n = (String(value).match(/[\d.]+/g) || []).map(Number); if (/%/.test(value) && n.length) return Math.min(1, n[0] / 100); return n.length > 1 && n[1] > 0 ? Math.min(1, n[0] / n[1]) : d; }
  // a story: who is talking and their line, and what can be answered; a card game: the cards in hand
  const TELL = {
    talk: (X, h, at) => at('left:150px;bottom:26px', 980, 170, boxed(X, 'dialog', 980, 170, '<div style="height:114px;display:flex;flex-direction:column;justify-content:center;gap:6px;line-height:1.2"><b style="font-size:27px;color:' + inksFor(X, 'dialog').main + '">' + esc(X.m.speaker || 'Who is talking') + '</b><span style="font-size:24px">Their line goes here, one or two sentences at a time.</span></div>', { pad: 28, color: inksFor(X, 'dialog').text })),
    choices: (X, h, at) => at('right:60px;top:220px', 400, 236, ['Say what you think', 'Ask about it', 'Say nothing'].map((t, n) => btn(X, t, n ? 'secondary' : 'accent', 400, 66, n ? '' : 'hover', 'margin:0 0 14px;font-size:.95em')).join('')),
    cards: (X, h, at) => at('left:330px;bottom:14px', 620, 180, '<div class="kv-row" style="gap:12px;justify-content:center">' + [0, 1, 2, 3, 4].map(n => '<div style="width:112px;height:168px;transform:translateY(' + Math.abs(n - 2) * 8 + 'px) rotate(' + (n - 2) * 4 + 'deg)">' + '<div style="box-sizing:border-box;width:112px;height:168px;border-radius:12px;padding:12px;background:' + X.c.panel + ';border:3px solid ' + (n === 2 ? X.c.accent : X.c.secondary) + ';box-shadow:0 4px 10px rgba(0,0,0,.4)"><i style="display:block;height:74px;border-radius:6px;background:' + X.c.main + ';opacity:.55"></i></div></div>').join('') + '</div>')
  };
  function ownHud(X) {
    const c = X.c, seen = {}, zones = { top: [], right: [], low: [] };
    let o = '';
    const at = (i, pos, w, h, inner) => abs(pos, inner, 'width:' + w + 'px;height:' + h + 'px').replace('class="kv-el"', 'class="kv-el kv-own-' + i + '"');
    const card = (h, w) => boxed(X, 'strip', w, 84, '<div style="height:68px;display:flex;flex-direction:column;justify-content:center;align-items:center;line-height:1.1;white-space:nowrap;overflow:hidden"><small style="font-size:17px;opacity:.85">' + esc(h.label) + '</small><b style="font-size:30px;color:' + ink(X, 'text') + '">' + esc(h.value || '') + '</b></div>', { pad: 8, color: ink(X, 'text') });
    const wide = h => Math.max(150, Math.min(330, 56 + Math.max(String(h.label).length * 10, String(h.value || '').length * 18)));
    (X.m.own || []).forEach((h, i) => {
      if (TELL[h.kind]) { o += TELL[h.kind](X, h, (pos, w, h_, inner) => at(i, pos, w, h_, inner)); return; }
      if (h.kind === 'objective' || h.kind === 'minimap' || h.kind === 'prompt') { if (seen[h.kind]) return; seen[h.kind] = 1; }
      if (h.kind === 'objective') { const t = X.m.ownGoal || h.value || h.label, two = t.length > 26, H_ = two ? 118 : 88; o += at(i, 'left:26px;top:18px', 400, H_, boxed(X, 'strip', 400, H_, '<div style="padding:2px 10px;height:' + (H_ - 16) + 'px;display:flex;flex-direction:column;justify-content:center;line-height:1.15"><small style="font-size:17px;color:' + ink(X, 'accent') + '">' + esc(h.label) + '</small><b style="font-size:25px">' + esc(t) + '</b></div>', { pad: 8, color: ink(X, 'text') })); }
      else if (h.kind === 'minimap') { o += at(i, 'right:26px;top:18px', 170, 170, mapEl(X, { s: 170 }, 'square').html); }
      else if (h.kind === 'prompt') { const p = String(h.value || h.label), w = Math.max(240, Math.min(520, 130 + p.length * 15)); o += at(i, 'left:' + (W - w) / 2 + 'px;bottom:' + ((X.m.own || []).some(q => q.kind === 'talk' || q.kind === 'cards') ? 216 : 120) + 'px', w, 76, boxed(X, 'strip', w, 76, '<div class="kv-row" style="gap:12px;justify-content:center;height:56px"><i class="kv-key" style="background:' + X.U('keycap', 64, 64) + ';color:' + (X.kit.keyInk ? c[X.kit.keyInk] : onColor(c.accent)) + ';text-shadow:' + HALO + '">E</i>' + T(p, 'font-size:24px;white-space:nowrap') + '</div>', { pad: 10, color: ink(X, 'text') })); }
      else (TOP.includes(h.kind) && zones.top.length < 3 ? zones.top : LOW.includes(h.kind) ? zones.low : zones.right).push([h, i]);
    });
    const goal = seen.objective ? 440 : 26, total = zones.top.reduce((n, z) => n + wide(z[0]) + 14, -14);
    let x = Math.max(goal, (W - total) / 2);
    zones.top.forEach(z => { const w = wide(z[0]); o += at(z[1], 'left:' + x + 'px;top:18px', w, 84, card(z[0], w)); x += w + 14; });
    let y = seen.minimap ? 204 : 18;
    zones.right.forEach(z => { const w = wide(z[0]); if (x > W - 26 - w && y < 110) y = 116; o += at(z[1], 'right:26px;top:' + y + 'px', w, 84, card(z[0], w)); y += 96; });
    let b = (X.m.own || []).some(h => h.kind === 'talk') ? 214 : (X.m.own || []).some(h => h.kind === 'cards') ? 210 : 28;
    zones.low.forEach(z => {
      const h = z[0], n = Number((String(h.value).match(/\d+/) || [])[0]);
      if (h.kind === 'lives' && n > 0 && n <= 6) { o += at(z[1], 'left:26px;bottom:' + b + 'px', 330, 78, '<div style="font-size:20px;height:26px;text-shadow:' + HALO + '">' + esc(h.label) + '</div><div class="kv-row" style="gap:6px">' + [...Array(n)].map(() => mask(X, 'health', 44, c.life, 'filter:drop-shadow(0 2px 2px rgba(0,0,0,.6))')).join('') + '</div>'); b += 92; }
      else { o += at(z[1], 'left:26px;bottom:' + b + 'px', 360, 74, '<div class="kv-lbl" style="font-size:20px;text-shadow:' + HALO + '"><span>' + esc(h.label) + '</span><b>' + esc(h.value || '') + '</b></div>' + bar(X, 360, share(h.value, 0.7), h.kind === 'health' ? 'life' : 'main', 40)); b += 88; }
    });
    return '<div class="kv-hud">' + o + '</div>';
  }
  function bossEl(X, cfg) {
    const w = cfg.w;
    return abs(edge(cfg.pos), '<div class="kv-lbl" style="justify-content:center;gap:12px;height:24px"><span>The boss</span></div>' + bar(X, w, 0.82, 'warning', 36), 'width:' + w + 'px;height:62px');
  }

  // ---------- buttons and menus ----------
  function btnText(X, role) {
    const k = X.kit, c = X.c;
    if (k.btnFilled === 'all' || (k.btnFilled === 'accent' && role !== 'secondary')) { const col = c[role]; return onColor(k.btnShade ? KL.shadeHex(col, k.btnShade) : col); }
    return c.text;
  }
  function btn(X, label, role, w, h, state, style) {
    const part = state === 'hover' ? 'button_hover' : state === 'pressed' ? 'button_pressed' : 'button';
    return '<div class="kv-btn" data-roles="' + role + '" style="width:' + w + 'px;height:' + h + 'px;background:' + X.U(part, w, h, { role }) + ';color:' + btnText(X, role) + ';' + (X.m.lettering && btnText(X, role) === '#111' ? 'text-shadow:none;' : '') + (style || '') + '"><span>' + esc(label) + '</span></div>';
  }
  const ITEMS = [['Resume', 'accent', 'hover'], ['Settings', 'secondary'], ['Photo mode', 'secondary'], ['Quit to lobby', 'warning']];
  const tabs = (X, color) => '<div class="kv-tabs"><span class="on" data-roles="main" style="border-color:' + X.c.main + '">Game</span><span>Controls</span><span>Audio</span></div>';

  function menuHTML(X) {
    const k = X.kit, c = X.c, mt = k.menu.type, w = k.menu.w;
    const title = '<div class="kv-title" data-roles="main" style="color:' + (mt === 'panel' || mt === 'terminal' || mt === 'side' || mt === 'card' ? c.main : mt === 'scroll' || mt === 'paper' ? X.inkD : c.text) + '">' + (mt === 'terminal' ? '// ' : '') + 'Paused</div>';
    const bh = k.id === 'arcade' ? 84 : k.id === 'sticker' ? 74 : 58;
    switch (mt) {
      case 'slabs': {
        const rows = ITEMS.map((it, i) => abs('left:' + (80 + i * 26) + 'px;top:' + (250 + i * (bh + 16)) + 'px', btn(X, it[0], it[1], w, bh, it[2], 'justify-content:flex-start;padding-left:46px;font-size:1.35em'), 'width:' + w + 'px;height:' + bh + 'px')).join('');
        return abs('left:80px;top:96px', '<div class="kv-title" style="font-size:3.2em;line-height:1;color:' + c.text + '">Paused</div><div class="kv-ttl-bar" data-roles="accent" style="background:' + c.accent + '"></div>', 'width:520px;height:120px') + rows;
      }
      case 'list': {
        const rows = ITEMS.map((it, i) => abs('left:120px;top:' + (290 + i * 64) + 'px', btn(X, it[0], it[1], 330, 52, it[2], 'justify-content:flex-start;padding-left:22px;opacity:' + (it[2] ? 1 : 0.8)), 'width:330px;height:52px')).join('');
        return abs('left:0;top:0', '', 'width:560px;height:720px;background:' + X.U('dialog', 560, 720)) + abs('left:120px;top:150px', title + tabs(X), 'width:420px;height:120px') + rows;
      }
      case 'side': {
        const rows = ITEMS.map((it, i) => abs('left:40px;top:' + (250 + i * 76) + 'px', btn(X, it[0], it[1], w - 80, 60, it[2], 'justify-content:flex-start;padding-left:34px'), 'width:' + (w - 80) + 'px;height:60px')).join('');
        return abs('left:0;top:0', '', 'width:' + w + 'px;height:720px;background:' + X.U('dialog', w, 720)) + abs('left:44px;top:62px', title + tabs(X), 'width:' + (w - 80) + 'px;height:120px') + rows;
      }
      case 'pills': {
        const rows = ITEMS.map((it, i) => abs('left:' + (W / 2 - 190) + 'px;top:' + (250 + i * 92) + 'px;transform:rotate(' + [-2, 1.5, -1.5, 2][i] + 'deg)', btn(X, it[0], it[1], 380, 74, it[2], 'font-size:1.2em'), 'width:380px;height:74px')).join('');
        return abs('left:' + (W / 2 - 170) + 'px;top:96px;transform:rotate(-3deg)', boxed(X, 'strip', 340, 100, '<div class="kv-title" style="font-size:2.3em;text-align:center;line-height:1.1">Paused!</div>', { pad: 10, color: c.text }), 'width:340px;height:100px') + rows;
      }
      default: { // panel, scroll, paper, terminal, card: a centred framed dialog with a button column
        const part = 'dialog', pad = padOf(X, part), bw = w - 2 * pad - 20, n = ITEMS.length;
        const inner = title + tabs(X) + '<div class="kv-gap"></div>' + ITEMS.map(it => btn(X, mt === 'terminal' ? '> ' + it[0].toUpperCase() : it[0], it[1], bw, bh, it[2], 'margin:0 auto 10px')).join('');
        const ch = 56 + 44 + 18 + n * (bh + 10), h = ch + 2 * pad + (mt === 'scroll' ? 24 : 0);
        return abs('left:' + (W - w) / 2 + 'px;top:' + (H - h) / 2 + 'px', boxed(X, part, w, h, inner, { pad: pad + (mt === 'scroll' ? 12 : 0), color: X.inkD }), 'width:' + w + 'px;height:' + h + 'px');
      }
    }
  }
  function popupHTML(X) {
    const k = X.kit, c = X.c, w = k.popup.w, part = 'dialog', pad = padOf(X, part) + 6, inW = w - 2 * pad, tx = X.inkD;
    const bw = (inW - 16) / 2, bh = k.id === 'arcade' ? 70 : 56;
    const P = X.m.popup || { title: 'A message', text: 'What just happened, and what to do next.', button: 'OK' };
    const inner = '<div class="kv-row kv-phead" data-roles="main"><b style="color:' + (X.m.lettering ? inksFor(X, part).main : c.main) + '">' + esc(P.title) + '</b></div><div class="kv-div" style="width:' + inW + 'px;background:' + X.U('divider', inW, 24) + '"></div>' +
      '<p class="kv-q" style="height:132px;overflow:hidden">' + esc(P.text) + '</p>' +
      '<div class="kv-row" style="gap:16px;margin-top:14px;justify-content:center">' + btn(X, P.button || 'OK', 'accent', bw, bh, 'hover') + '</div>';
    const h = 56 + 24 + 140 + bh + 14 + 2 * pad;
    return abs('left:' + (W - w) / 2 + 'px;top:' + (H - h) / 2 + 'px', boxed(X, part, w, h, inner, { pad, color: tx }), 'width:' + w + 'px;height:' + h + 'px');
  }
  // the title screen: the game name over the backdrop, then Play / Options / Quit in the kit's own buttons
  function titleHTML(X) {
    const c = X.c, bw = 340, bh = X.kit.id === 'arcade' ? 78 : 60;
    const name = esc(X.m.gameName || 'Your Game');
    const items = [['Play', 'accent', 'hover'], ['Options', 'secondary'], ['Quit', 'secondary']];
    const head = '<div class="kv-title" data-roles="main" style="font-size:' + (3.4 * ((X.m.lettering || {}).size || 1)).toFixed(2) + 'em;line-height:1.05;text-align:center;color:' + ((X.m.inks || {}).title || c.main) + ';text-shadow:0 3px 0 ' + c.background + ',0 0 24px ' + c.accent + '66">' + name + '</div>' +
      '<div class="kv-ttl-bar" data-roles="accent" style="background:' + c.accent + ';margin:14px auto 0;width:220px"></div>';
    if (X.m.logoBox) { const L = X.m.logoBox; return abs('left:' + (W - L.w) / 2 + 'px;top:' + L.y + 'px', '<div class="kv-title" style="width:' + L.w + 'px;height:' + L.h + 'px"></div>', 'width:' + L.w + 'px') + rowsAt(320); }
    return abs('left:0;top:90px', head, 'width:' + W + 'px;text-align:center') + rowsAt(330);
    function rowsAt(top) { return items.map((it, i) => abs('left:' + (W - bw) / 2 + 'px;top:' + (top + i * (bh + 16)) + 'px', btn(X, it[0], it[1], bw, bh, it[2]), 'width:' + bw + 'px;height:' + bh + 'px')).join('') + abs('left:0;top:' + (H - 52) + 'px', '<small style="color:' + c.text + ';opacity:.7">Version 0.1</small>', 'width:' + W + 'px;text-align:center'); }
  }
  // ---------- the four mock-ups of the Colours page (mock-screens.js): title, main menu, results; the HUD is hudHTML ----------
  // the title in the chosen lettering: its size follows the length of the name, its finish the lettering
  function bigTitle(X, size, color, on) {
    const L = X.m.lettering || {}, name = String(X.m.gameName || 'Your game');
    const edge = onColor(color) === '#fff' ? '#ffffff' : on, k = Math.max(2, Math.round(size / 26));
    const fin = L.finish === 'pop' ? '-webkit-text-stroke:' + k * 2 + 'px ' + edge + ';paint-order:stroke fill;text-shadow:0 ' + Math.round(k * 1.6) + 'px 0 ' + X.c.accent + ',0 ' + k * 3 + 'px ' + k * 3 + 'px rgba(0,0,0,.45);'
      : L.finish === 'glow' ? 'text-shadow:0 0 ' + k + 'px ' + X.c.accent + ',0 0 ' + k * 6 + 'px ' + X.c.accent + ',0 2px 2px ' + on + ';'
      : L.finish === 'cut' ? '-webkit-text-stroke:' + Math.max(2, k) + 'px ' + on + ';paint-order:stroke fill;text-shadow:0 ' + k + 'px 0 ' + KL.mixHex(color, '#000000', 0.55) + ',0 ' + k * 2 + 'px ' + k * 2 + 'px rgba(0,0,0,.5);'
      : 'text-shadow:0 2px 10px ' + on + ',0 0 26px ' + on + ';';
    return '<div class="kv-title kv-big" data-roles="main" style="height:auto;line-height:1.08;text-wrap:balance;font-size:' + size + 'px;color:' + color + ';' + fin + '">' + esc(name) + '</div>';
  }
  const fitName = (X, most, wide, lines) => { const L = X.m.lettering || {}, n = Math.max(4, String(X.m.gameName || 'Your game').length); const two = lines > 1 && n > 11; return Math.round(Math.min(most, (wide * (two ? 1.75 : 1)) / (n * 0.62)) * (L.size || 1)); };
  function splashHTML(X) {
    const inks = X.m.inks || {}, c = X.c, size = fitName(X, 168, 1080, 2);
    return '<div class="kv-splash">' + bigTitle(X, size, inks.title || c.main, c.background) + '<div class="kv-ttl-bar" data-roles="accent" style="background:' + c.accent + ';margin:26px auto 0;width:220px"></div></div>' +
      abs('left:0;top:' + (H - 118) + 'px', '<span class="kv-press" style="color:' + (inks.ground || c.text) + '">Press any button</span>', 'width:' + W + 'px;text-align:center');
  }
  function mainHTML(X) {
    const k = X.kit, c = X.c, inks = X.m.inks || {}, D = inksFor(X, 'dialog'), lead = k.id === 'arcade' ? 24 : 0, bw = 400, bh = k.id === 'arcade' || k.id === 'sticker' ? 74 : 62;
    const items = [['Play', 'accent', 'hover'], ['Levels', 'secondary'], ['Settings', 'secondary'], ['Quit', 'warning']];
    const rows = items.map((it, i) => abs('left:76px;top:' + (262 + i * (bh + 18)) + 'px', btn(X, it[0], it[1], bw, bh, it[2]), 'width:' + bw + 'px;height:' + bh + 'px')).join('');
    const w = 560, pad = padOf(X, 'dialog') + 6, inW = w - 2 * pad, h = 214 + 2 * pad + lead;
    const inner = '<div style="height:' + lead + 'px"></div><div class="kv-row" style="justify-content:space-between;align-items:baseline"><b class="kv-h" style="color:' + D.main + '">Carry on</b><small>Saved today</small></div>' +
      '<div class="kv-div" style="width:' + inW + 'px;background:' + X.U('divider', inW, 24) + '"></div>' +
      '<div class="kv-ol" style="margin-top:6px">Level 3 of 12</div>' + bar(X, inW, 0.27, 'main', 36) +
      '<div class="kv-ol" style="margin-top:8px"><span class="kv-tick" style="color:' + D.success + '">✓</span> New level open</div>';
    return abs('left:76px;top:64px', bigTitle(X, fitName(X, 92, 1000, 1), inks.title || c.main, c.background), 'width:1130px;height:150px;display:flex;align-items:center') + rows +
      abs('left:' + (W - w - 76) + 'px;top:262px', boxed(X, 'dialog', w, h, inner, { pad, color: inksFor(X, 'dialog').text }), 'width:' + w + 'px;height:' + h + 'px');
  }
  function resultsHTML(X) {
    const c = X.c, inks = inksFor(X, 'dialog'), lead = X.kit.id === 'arcade' ? 24 : 0, w = 680, pad = padOf(X, 'dialog') + 10, inW = w - 2 * pad, bh = 62, bw = (inW - 18) / 2, res = X.m.results || { done: 'Level complete', rows: [] };
    const star = on => '<svg width="58" height="58" viewBox="0 0 24 24" style="filter:drop-shadow(0 2px 2px rgba(0,0,0,.4))"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.1L12 17.9l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z" fill="' + (on ? c.accent : 'none') + '" stroke="' + (on ? inks.accent : inks.text) + '" stroke-width="1.2" stroke-linejoin="round"/></svg>';
    const inner = '<div style="height:' + lead + 'px"></div><div class="kv-title" style="text-align:center;font-size:' + Math.round(62 * ((X.m.lettering || {}).size || 1)) + 'px;height:76px;line-height:76px;white-space:nowrap;color:' + inks.main + '">' + esc(res.done) + '</div>' +
      '<div class="kv-row" style="justify-content:center;gap:16px;height:72px">' + star(1) + star(1) + star(0) + '</div>' +
      res.rows.map((r, i) => '<div class="kv-row" style="justify-content:space-between;height:46px;' + (i ? 'border-top:1px solid ' + inks.text + '33' : '') + '"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>').join('') +
      '<div style="height:38px;text-align:center;color:' + inks.success + '">New best!</div>' +
      '<div class="kv-row" style="gap:18px;margin-top:8px">' + btn(X, 'Next', 'accent', bw, bh, 'hover') + btn(X, 'Main menu', 'secondary', bw, bh) + '</div>';
    const h = 76 + 72 + res.rows.length * 46 + 38 + 8 + bh + 2 * pad + lead;
    return abs('left:' + (W - w) / 2 + 'px;top:' + (H - h) / 2 + 'px', boxed(X, 'dialog', w, h, inner, { pad, color: inksFor(X, 'dialog').text }), 'width:' + w + 'px;height:' + h + 'px');
  }

  // a short pop-up toast at the top centre, in the colour of its role (accent / success / warning)
  function toastHTML(X, t) {
    const c = X.c, col = c[t.role] || c.accent, w = 460, h = 76;
    const inner = '<div class="kv-row" style="gap:14px;justify-content:center;height:100%"><span data-roles="' + t.role + '" style="width:30px;height:30px;border-radius:50%;background:' + col + ';color:' + onColor(col) + ';display:inline-flex;align-items:center;justify-content:center;font-weight:700">' + (t.icon || '!') + '</span><b style="color:' + col + '">' + esc(t.text) + '</b></div>';
    return abs('left:' + (W - w) / 2 + 'px;top:' + (t.top || 96) + 'px', boxed(X, 'strip', w, h, inner, { pad: 8, color: c.text }), 'width:' + w + 'px;height:' + h + 'px');
  }
  function mapViewHTML(X) {
    const w = 900, h = 580, part = 'dialog', pad = padOf(X, part) + 4, tx = X.inkD, c = X.c, inW = w - 2 * pad;
    const inner = '<div class="kv-title" data-roles="main" style="color:' + c.main + ';font-size:1.5em;height:44px">Map</div><div class="kv-bigmap" style="width:' + inW + 'px;height:' + (h - 2 * pad - 96) + 'px;border:2px solid ' + c.text + '55">' + mapSvg(c) + '</div><div class="kv-row" style="gap:28px;margin-top:10px;font-size:.85em;color:' + tx + '"><span><i class="kv-ld" style="background:' + tx + '"></i>You</span><span data-roles="accent"><i class="kv-ld" style="background:' + c.accent + ';transform:rotate(45deg);border-radius:0"></i>Objective</span><span data-roles="warning"><i class="kv-ld" style="background:' + c.warning + '"></i>Danger</span></div>';
    return abs('left:' + (W - w) / 2 + 'px;top:' + (H - h) / 2 + 'px', boxed(X, part, w, h, inner, { pad, color: tx }), 'width:' + w + 'px;height:' + h + 'px');
  }

  // whole layer for one view. view: play | menu | popup | map
  function html(kit, m) {
    const X = makeX(kit, m), c = X.c;
    const f = kit.font, lightText = KL.hexRgb(c.text).reduce((a, b) => a + b, 0) > 400;
    const style = 'font-family:' + (m.lettering ? m.lettering.text : f.css) + ';font-weight:' + f.weight + ';text-transform:' + f.transform + ';letter-spacing:' + f.spacing + ';font-style:' + (f.style || 'normal') + ';font-size:' + Math.max(25, Math.round(29 * f.size)) + 'px;color:' + c.text + ';' + (f.shadow ? '--kv-shadow:' + f.shadow + ';' : lightText ? '--kv-shadow:' + HALO + ';' : '') + (f.noSmooth ? '-webkit-font-smoothing:none;font-smooth:never;' : '');
    const L = m.lettering;
    /* the chosen lettering: one face for titles and buttons (style-kit.css, .is-lettered), one for the rest */
    const lettered = L ? 'font-weight:' + L.textWeight + ';text-transform:none;letter-spacing:normal;font-style:normal;font-size:' + Math.round(27 * L.textSize) + 'px;--kv-tf:' + L.title + ';--kv-tw:' + L.weight + ';--kv-ts:' + L.size + ';--kv-tc:' + (L.caps ? 'uppercase' : 'none') + ';--kv-ti:' + (L.slant ? 'italic' : 'normal') + ';' : '';
    const view = m.view || 'play';
    let body = m.own ? ownHud(X) : hudHTML(X);
    const OWN = { splash: splashHTML, main: mainHTML, results: resultsHTML };
    if (view === 'title') body = '<div class="kv-dim" style="background:linear-gradient(' + c.background + 'a6,' + c.background + 'e6)"></div>' + titleHTML(X);
    else if (OWN[view]) body = '<div class="kv-dim" style="background:' + (view === 'splash' ? 'radial-gradient(75% 60% at 50% 44%,' + c.background + 'd9,' + c.background + '66)' : view === 'main' ? 'linear-gradient(90deg,' + c.background + 'eb,' + c.background + '8c)' : c.background + 'b8') + '"></div>' + OWN[view](X);
    else if (view === 'play' && m.toast) body += toastHTML(X, m.toast);
    else if (view !== 'play') {
      const dim = 'background:' + c.background + 'b8';
      body = '<div style="opacity:.35;position:absolute;inset:0">' + body + '</div><div class="kv-dim" style="' + dim + '"></div>' + (view === 'menu' ? menuHTML(X) : view === 'popup' ? popupHTML(X) : mapViewHTML(X));
    }
    return '<div class="kv kvk-' + kit.id + (L ? ' is-lettered' : '') + '" style="' + style + lettered + '">' + body + '</div>';
  }

  // ---------- mounting (scales the 1280x720 layer into any box) ----------
  function mount(host) {
    host.classList.add('kv-host');
    const layer = document.createElement('div'); layer.className = 'kv-layer'; host.appendChild(layer);
    const fit = () => { const w = host.clientWidth || 640; layer.style.transform = 'scale(' + (w / W) + ')'; };
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(host);
    return { set(kit, m) { layer.innerHTML = html(kit, m); fit(); }, layer, el: host };
  }
  const part = (kit, id, w, h, m) => makeX(kit, m).U(id, w, h);
  window.KitView = { SAFE, html, mount, part, onColor, W, H };
})();
