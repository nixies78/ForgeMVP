/* Colour maths ported from ColorHarmony (its js/color.js and support/logic.md) so the guide does not depend on that server. The maths is unchanged; only the wrapper is a module. */
export const CM = (function () {
  'use strict';
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const mod = (x, n) => ((x % n) + n) % n;

  /* ---------- hex / RGB / HSB ---------- */
  function hexToRgb(hex) {
    let h = String(hex).trim().replace(/^#/, '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
  }
  function rgbToHex({ r, g, b }) {
    const p = n => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');
    return ('#' + p(r) + p(g) + p(b)).toUpperCase();
  }
  // h 0..360, s 0..1, v 0..1
  function rgbToHsv({ r, g, b }) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = 60 * mod((g - b) / d, 6);
      else if (max === g) h = 60 * ((b - r) / d + 2);
      else h = 60 * ((r - g) / d + 4);
    }
    return { h: mod(h, 360), s: max === 0 ? 0 : d / max, v: max };
  }
  function hsvToRgb({ h, s, v }) {
    h = mod(h, 360);
    const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
  }
  const hsvToHex = hsv => rgbToHex(hsvToRgb(hsv));
  const hexToHsv = hex => { const rgb = hexToRgb(hex); return rgb && rgbToHsv(rgb); };

  /* ---------- hue models ----------
     "Wheel angle" is what you see on the wheel. "Hue" is the screen (RGB/HSB) hue.
     RYB (artist) wheel: piecewise-linear remap between these anchor angles. */
  const RYB_ANGLE = [0, 60, 120, 180, 240, 300, 360];  // red, orange, yellow, green, blue, violet, red
  const RGB_HUE = [0, 30, 60, 120, 240, 285, 360];
  function interp(x, from, to) {
    x = mod(x, 360);
    for (let i = 0; i < from.length - 1; i++) {
      if (x <= from[i + 1]) return to[i] + ((x - from[i]) / (from[i + 1] - from[i])) * (to[i + 1] - to[i]);
    }
    return to[to.length - 1];
  }
  const wheelToHue = (angle, model) => model === 'rgb' ? mod(angle, 360) : mod(interp(angle, RYB_ANGLE, RGB_HUE), 360);
  const hueToWheel = (hue, model) => model === 'rgb' ? mod(hue, 360) : mod(interp(hue, RGB_HUE, RYB_ANGLE), 360);

  /* ---------- harmony rules ----------
     Each slot: dh = hue offset in wheel degrees from the base, s = saturation multiplier,
     v = brightness added. The base slot is always (0, 1, 0). */
  const N = 0.08; // "neutral" = very pale tint of the base hue
  const slot = (dh, s, v) => ({ dh, s, v });
  const HARMONIES = [
    { id: 'analogous', label: 'Analogous', baseIndex: 2,
      desc: 'Neighbours on the wheel, 30° apart. Calm and cohesive.',
      slots: [slot(-60, 1, 0), slot(-30, 1, 0), slot(0, 1, 0), slot(30, 1, 0), slot(60, 1, 0)] },
    { id: 'monochromatic', label: 'Monochromatic', baseIndex: 2,
      desc: 'One hue, five brightness/saturation steps.',
      slots: [slot(0, 1, -0.5), slot(0, 1, -0.25), slot(0, 1, 0), slot(0, 0.55, 0.1), slot(0, 0.2, 0.3)] },
    { id: 'triad', label: 'Triad', baseIndex: 1,
      desc: 'Three hues 120° apart, plus a dark and a pale tone.',
      slots: [slot(0, 1, -0.38), slot(0, 1, 0), slot(120, 1, 0), slot(240, 1, 0), slot(0, N, 1)] },
    { id: 'complementary', label: 'Complementary', baseIndex: 1,
      desc: 'The base and its exact opposite (180°, a touch lighter so the two do not shimmer), with a dark shade of each and a pale neutral.',
      slots: [slot(0, 1, -0.38), slot(0, 1, 0), slot(0, N, 1), slot(180, 1, 0.16), slot(180, 1, -0.38)] },
    { id: 'split', label: 'Split complementary', baseIndex: 1,
      desc: 'The base plus the two hues either side of its opposite (150° and 210°), a dark shade and a pale neutral.',
      slots: [slot(0, 1, -0.38), slot(0, 1, 0), slot(0, N, 1), slot(150, 1, 0), slot(210, 1, 0)] },
    { id: 'square', label: 'Square', baseIndex: 0,
      desc: 'Four hues 90° apart, plus a pale neutral.',
      slots: [slot(0, 1, 0), slot(90, 1, 0), slot(180, 1, 0), slot(270, 1, 0), slot(0, N, 1)] },
    { id: 'compound', label: 'Compound', baseIndex: 1,
      desc: 'Base with both neighbours (±30°), and the two hues beside its opposite (150° and 210°).',
      slots: [slot(-30, 1, 0), slot(0, 1, 0), slot(30, 1, 0), slot(150, 1, 0), slot(210, 1, 0)] },
    { id: 'shades', label: 'Shades', baseIndex: 2,
      desc: 'Same hue and saturation, five evenly spaced brightness steps.',
      slots: [slot(0, 1, -0.3), slot(0, 1, -0.15), slot(0, 1, 0), slot(0, 1, 0.15), slot(0, 1, 0.3)] },
    { id: 'custom', label: 'Custom', baseIndex: 1,
      desc: 'Every handle moves on its own.',
      slots: [slot(0, 1, 0), slot(0, 1, 0), slot(0, 1, 0), slot(0, 1, 0), slot(0, 1, 0)] },
  ];
  const getRule = id => HARMONIES.find(h => h.id === id) || HARMONIES[0];

  // colour of a swatch {h: wheel angle, s, v}
  const swatchHex = (sw, model) => hsvToHex({ h: wheelToHue(sw.h, model), s: sw.s, v: sw.v });

  function buildPalette(base, ruleId, model) {
    return getRule(ruleId).slots.map(sl => {
      const p = { h: mod(base.h + sl.dh, 360), s: clamp(base.s * sl.s, 0, 1), v: clamp(base.v + sl.v, 0, 1) };
      p.hex = swatchHex(p, model);
      return p;
    });
  }
  // Which base would make slot `idx` look like `sw`?
  function baseFromSlot(ruleId, idx, sw) {
    const sl = getRule(ruleId).slots[idx];
    return { h: mod(sw.h - sl.dh, 360), s: sl.s > 0 ? clamp(sw.s / sl.s, 0, 1) : sw.s, v: clamp(sw.v - sl.v, 0, 1) };
  }

  /* ---------- contrast (WCAG 2.x) ---------- */
  function luminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function contrast(a, b) {
    const la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  const lstar = hex => { const y = luminance(hex); return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; };
  const INK = '#111318', PAPER = '#FFFFFF';
  function textOn(hex) {
    const cw = contrast(hex, PAPER), cb = contrast(hex, INK);
    return cw >= cb ? { color: PAPER, ratio: cw } : { color: INK, ratio: cb };
  }
  const grade = r => r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'AA large' : 'Fail';

  /* ---------- "does it work together?" ---------- */
  const hueDist = (a, b) => { const d = mod(a - b, 360); return Math.min(d, 360 - d); };

  function hueClusters(hues, tol) {
    const s = hues.slice().sort((a, b) => a - b), groups = [];
    s.forEach(h => {
      const g = groups[groups.length - 1];
      if (g && h - g[g.length - 1] <= tol) g.push(h); else groups.push([h]);
    });
    if (groups.length > 1 && (groups[0][0] + 360) - groups[groups.length - 1].slice(-1)[0] <= tol) {
      groups[0] = groups.pop().concat(groups[0]);
    }
    return groups.map(g => mod(g[0], 360));
  }
  function ruleOffsets(rule) {
    const set = [];
    rule.slots.forEach(s => { if (!set.some(o => hueDist(o, s.dh) < 1)) set.push(mod(s.dh, 360)); });
    return set;
  }
  // best classic harmony for a set of hue-group centres
  function bestFit(centres) {
    let best = null;
    HARMONIES.filter(h => h.id !== 'custom').forEach(rule => {
      const offs = ruleOffsets(rule);
      centres.forEach(anchor => {
        let dev = 0;
        centres.forEach(c => { dev = Math.max(dev, Math.min(...offs.map(o => hueDist(c, anchor + o)))); });
        offs.forEach(o => { dev = Math.max(dev, Math.min(...centres.map(c => hueDist(c, anchor + o)))); });
        if (!best || dev < best.dev - 1e-9) best = { rule, dev, anchor };
      });
    });
    return best;
  }

  // palette: [{h (wheel angle), s, v, hex}]
  function analyse(palette) {
    const checks = [];
    const chroma = palette.filter(p => p.s >= 0.2 && p.v >= 0.2);
    const centres = hueClusters(chroma.map(p => p.h), 12);

    // 1. Hue relationship
    if (centres.length === 0) {
      checks.push({ id: 'hue', status: 'warn', title: 'Hue', text: 'No clearly coloured swatches, so there is no hue relationship to judge.' });
    } else {
      const fit = bestFit(centres);
      const sorted = centres.slice().sort((a, b) => a - b);
      const gaps = sorted.length < 2 ? [] : sorted.map((h, i) => Math.round(mod(sorted[(i + 1) % sorted.length] - h, 360)));
      const gapText = gaps.length ? 'Gaps between hues: ' + gaps.map(g => g + '°').join(' · ') + '. ' : 'One hue only. ';
      const dev = Math.round(fit.dev);
      let status, text;
      if (fit.dev <= 6) { status = 'ok'; text = gapText + 'Fits ' + fit.rule.label.toLowerCase() + (dev ? ' (within ' + dev + '°).' : ' exactly.'); }
      else if (fit.dev <= 15) { status = 'warn'; text = gapText + 'Close to ' + fit.rule.label.toLowerCase() + ', but ' + dev + '° off.'; }
      else { status = 'bad'; text = gapText + 'Does not match a classic harmony (closest: ' + fit.rule.label.toLowerCase() + ', ' + dev + '° off).'; }
      checks.push({ id: 'hue', status, title: 'Hue', text, fit, gaps });
    }

    // 2. Lightness spread (CIE L*)
    const L = palette.map(p => lstar(p.hex));
    const spread = Math.max(...L) - Math.min(...L);
    checks.push({ id: 'light', status: spread >= 45 ? 'ok' : spread >= 25 ? 'warn' : 'bad', title: 'Lightness spread', spread,
      text: spread >= 45 ? 'Good range from dark to light (' + Math.round(spread) + ' points of 100).'
        : spread >= 25 ? 'Fairly narrow range (' + Math.round(spread) + ' points). Add a darker or lighter tone.'
          : 'Almost the same lightness (' + Math.round(spread) + ' points). It will look flat.' });

    // 3. Best readable pair
    let bestPair = null;
    for (let i = 0; i < palette.length; i++) for (let j = i + 1; j < palette.length; j++) {
      const r = contrast(palette[i].hex, palette[j].hex);
      if (!bestPair || r > bestPair.ratio) bestPair = { i, j, ratio: r };
    }
    checks.push({ id: 'contrast', status: bestPair.ratio >= 4.5 ? 'ok' : bestPair.ratio >= 3 ? 'warn' : 'bad', title: 'Contrast', pair: bestPair,
      text: 'Best text-on-background pair: ' + bestPair.ratio.toFixed(1) + ':1 (' + grade(bestPair.ratio) + ').' });

    // 4. Opposite strong colours at the same brightness shimmer
    const strong = palette.map((p, i) => ({ ...p, i, L: L[i] })).filter(p => p.s >= 0.6 && p.v >= 0.55);
    const clashes = [];
    for (let a = 0; a < strong.length; a++) for (let b = a + 1; b < strong.length; b++) {
      if (hueDist(strong[a].h, strong[b].h) >= 120 && Math.abs(strong[a].L - strong[b].L) < 10) clashes.push([strong[a].i, strong[b].i]);
    }
    const hasOpposites = strong.some((p, a) => strong.some((q, b) => b > a && hueDist(p.h, q.h) >= 120));
    if (hasOpposites) {
      checks.push({ id: 'vibe', status: clashes.length ? 'warn' : 'ok', title: 'Shimmer', clashes,
        text: clashes.length
          ? 'Swatch ' + clashes.map(c => (c[0] + 1) + ' and ' + (c[1] + 1)).join('; ') + ' are strong opposites at the same brightness. Side by side they can vibrate. Darken one or use it as a small accent.'
          : 'Strong opposite colours differ enough in brightness to sit side by side.' });
    }

    const bad = checks.filter(c => c.status === 'bad').length, warn = checks.filter(c => c.status === 'warn').length;
    const verdict = bad ? { status: 'bad', text: 'Needs tweaks' } : warn ? { status: 'warn', text: 'Works with care' } : { status: 'ok', text: 'Works together' };
    return { checks, verdict };
  }

  return {
    clamp, mod, hexToRgb, rgbToHex, rgbToHsv, hsvToRgb, hsvToHex, hexToHsv,
    wheelToHue, hueToWheel, HARMONIES, getRule, swatchHex, buildPalette, baseFromSlot,
    luminance, contrast, lstar, textOn, grade, hueDist, hueClusters, bestFit, analyse, INK, PAPER,
  };
})();
