/**
 * colour.js - colour maths for the look pages, and recolouring a picture to a palette in the page itself, so no new picture is needed.
 *
 * A palette here is a list: dark, main, light, highlight, second, extra. The last three may be missing.
 * A picture is shown in one of three ways: 'full' (its own colours), 'limited' (every colour becomes one of the palette's) or
 * 'single' (greys, with one colour on the few things that were the most colourful). The ready-made pictures of screens.js carry their own
 * panels for where a colour goes, so there it is never a guess.
 */
export const C = (() => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const rgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((x) => x + x).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('').toUpperCase();
  const lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }
  const GAM = new Uint8ClampedArray(4097); for (let i = 0; i <= 4096; i++) { const c = i / 4096; GAM[i] = Math.round(255 * (c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055)); }
  const gam = (c) => GAM[c <= 0 ? 0 : c >= 1 ? 4096 : (c * 4096) | 0];
  function lab(r, g, b, o) { r = lin[r]; g = lin[g]; b = lin[b]; const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); o[0] = .2104542553 * l + .793617785 * m - .0040720468 * s; o[1] = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s; o[2] = .0259040371 * l + .7827717662 * m - .808675766 * s; return o; }
  function unlab(L, A, B, d, i) { const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3; d[i] = gam(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s); d[i + 1] = gam(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s); d[i + 2] = gam(-.0041960863 * l - .7034186147 * m + 1.707614701 * s); }
  const labOf = (h) => lab(...rgb(h), [0, 0, 0]);
  const fromLab = (L) => { const d = [0, 0, 0]; unlab(L[0], L[1], L[2], d, 0); return hex(...d); };
  const mix = (a, b, t) => { const x = labOf(a), y = labOf(b); return fromLab(x.map((v, i) => v + (y[i] - v) * t)); };
  const lum = (h) => { const [r, g, b] = rgb(h); return .2126 * lin[r] + .7152 * lin[g] + .0722 * lin[b]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const on = (bg, dark = '#101014', light = '#FFFFFF') => contrast(bg, light) >= contrast(bg, dark) ? light : dark;
  const toHsv = (h) => { const [r, g, b] = rgb(h).map((v) => v / 255), x = Math.max(r, g, b), d = x - Math.min(r, g, b); let H = 0; if (d) H = x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return [H * 60, x ? d / x : 0, x]; };
  const fromHsv = (H, s, v) => { const f = (n) => { const k = (n + H / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return hex(f(5) * 255, f(3) * 255, f(1) * 255); };
  const chroma = (h) => { const l = labOf(h); return Math.hypot(l[1], l[2]); };

  /* A palette is a list: dark, main, light, highlight, second, extra. Short ones are filled in. */
  function roles(c) { const [dark, main, light, accent, second, extra] = c, few = !accent; return { dark, main, light, accent: accent || mix(main, light, .42), second: second || mix(main, few ? dark : light, .4), extra: extra || accent || main, few, hasSecond: !!second }; }
  function fromForge(p) { const c = p.c, s = [c.background, c.panel, c.text].sort((a, b) => lum(a) - lum(b)); return { id: p.id, name: p.name, line: p.line, tags: p.tags, c: [s[0], c.main, s[2], c.accent, c.secondary] }; }
  function traits(c) { const r = roles(c), t = new Set(); if (c.length > 3 && chroma(r.main) < .02) r.main = r.accent; const m = labOf(r.main), a = labOf(r.accent), warm = (l) => l[1] * .7 + l[2]; const w = warm(m) + warm(a) * .8; if (w > .12) t.add('warm'); if (w < .02) t.add('cool'); const ch = (chroma(r.main) + chroma(r.accent)) / 2; if (ch > .165) t.add('bright'); if (ch < .105) t.add('muted'); if (labOf(r.dark)[0] < .22 && m[0] < .62) t.add('dark'); if (m[0] > .66 || labOf(r.dark)[0] > .33) t.add('light'); return t; }

  const imgs = {}; const load = (src) => imgs[src] || (imgs[src] = new Promise((ok, no) => { let left = 3; const go = () => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => left-- ? setTimeout(go, 400) : (delete imgs[src], no(new Error(src))); i.src = src; }; go(); }));
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const stats = {};
  function measure(src, d) { if (stats[src]) return stats[src]; const L = [], Ch = [], o = [0, 0, 0]; let A = 0, B = 0; const step = Math.max(4, (d.length / 4 / 9000 | 0) * 4); for (let i = 0; i < d.length; i += step) { lab(d[i], d[i + 1], d[i + 2], o); L.push(o[0]); Ch.push(Math.hypot(o[1], o[2])); A += o[1]; B += o[2]; } L.sort((a, b) => a - b); Ch.sort((a, b) => a - b); const q = (a, p) => a[Math.min(a.length - 1, a.length * p | 0)], n = Math.hypot(A, B) || 1; return stats[src] = { lo: q(L, .01), hi: q(L, .992), c95: q(Ch, .95), a: A / n, b: B / n, grey: q(Ch, .95) < .03 }; }
  function grade(d, st, c) {
    const r = roles(c), D = labOf(r.dark), M = labOf(r.main), W = labOf(r.light), X = labOf(r.accent), Y = labOf(r.second), span = Math.max(.2, W[0] - D[0]), N = 256;
    const ramp = (m) => { const o = new Float32Array(N * 3), p = clamp((m[0] - D[0]) / span, .25, .78); for (let i = 0; i < N; i++) { const t = i / (N - 1), [u, v, k] = t < p ? [D, m, t / p] : [m, W, (t - p) / (1 - p)], e = t < p ? k ** .8 : k ** 1.15; for (let j = 0; j < 3; j++) o[i * 3 + j] = u[j] + (v[j] - u[j]) * e; } return o; };
    const rm = ramp(M), rx = ramp(X), ry = ramp(Y), o = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) {
      lab(d[i], d[i + 1], d[i + 2], o); const t = clamp((o[0] - st.lo) / (st.hi - st.lo)), ch = Math.hypot(o[1], o[2]); let wx = 0, wy = 0;
      if (!r.few && !st.grey) { const away = 1 - (o[1] * st.a + o[2] * st.b) / (ch + .004); wx = ss(.62, 1.02, ch / st.c95) * ss(.38, .62, t); if (r.hasSecond) wy = ss(.45, 1.1, away) * ss(.018, .05, ch) * (1 - wx * .5); else wx = Math.max(wx, ss(.7, 1.3, away) * ss(.03, .07, ch) * .8); } else if (st.grey && r.hasSecond) wy = ss(.45, .8, t) * .5;
      const s = Math.max(1, wx + wy); wx /= s; wy /= s; const wm = 1 - wx - wy, k = ((t * (N - 1)) | 0) * 3, L = D[0] + span * t;
      unlab(L * .72 + .28 * (rm[k] * wm + rx[k] * wx + ry[k] * wy), rm[k + 1] * wm + rx[k + 1] * wx + ry[k + 1] * wy, rm[k + 2] * wm + rx[k + 2] * wx + ry[k + 2] * wy, d, i);
    }
  }
  /* The limited pictures are drawn in parts: how light it is, what is dangerous, what you pick up. Each part gets its own colour. */
  function parts(c) { const [dark, main, light, accent, second] = c, few = !accent, danger = accent || main; const far = (a, b) => { const x = labOf(a), y = labOf(b); return Math.hypot(x[0] - y[0], (x[1] - y[1]) * 2, (x[2] - y[2]) * 2); };
    const lift = (h) => labOf(h)[0] - labOf(dark)[0] < .3 ? mix(h, light, .35) : h, pickup = second ? lift(second) : !few && chroma(main) > .045 && far(main, accent) > .22 ? lift(main) : mix(danger, light, .62); const w = labOf(few ? mix(dark, light, .38) : main), d = labOf(dark), k = few ? 1 : .6, ch = (chroma(main) > .13 ? .6 : .8); const mid = fromLab([d[0] + (w[0] - d[0]) * k, w[1] * ch, w[2] * ch]); return { dark, light, danger: lift(danger), pickup, mid }; }
  /* Single colour: true greys, and the one colour where the picture was at its most colourful. */
  function gradeOne(d, st, colours) {
    const pop = colours[3] && labOf(colours[3]), o = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) {
      lab(d[i], d[i + 1], d[i + 2], o); const t = clamp((o[0] - st.lo) / (st.hi - st.lo)), ch = Math.hypot(o[1], o[2]), L = .1 + .86 * t;
      const w = pop && !st.grey ? ss(1.02, 1.5, ch / st.c95) * ss(.3, .6, t) : 0;
      if (w > .02) unlab(L + (pop[0] - L) * w * .55, pop[1] * w, pop[2] * w, d, i); else unlab(L, 0, 0, d, i);
    }
  }
  const ramp3 = (a, m, b, p = .5) => { const o = new Float32Array(768); for (let i = 0; i < 256; i++) { const t = i / 255, [u, v, k] = t < p ? [a, m, t / p] : [m, b, (t - p) / (1 - p)]; for (let j = 0; j < 3; j++) o[i * 3 + j] = u[j] + (v[j] - u[j]) * k; } return o; };
  function paintParts(x, im, colours, w, h) {
    const H = im.height / 3, get = (n) => { x.drawImage(im, 0, H * n, im.width, H, 0, 0, w, h); return x.getImageData(0, 0, w, h); }, T = get(0), R = get(1).data, B = get(2).data, d = T.data, q = parts(colours), P = labOf(q.danger), Q = labOf(q.pickup), ra = ramp3(labOf(q.dark), labOf(q.mid), labOf(q.light));
    for (let i = 0; i < d.length; i += 4) { let r = R[i] / 255, b = B[i] / 255; const s = r + b; if (s > 1) { r /= s; b /= s; } const g = 1 - r - b, k = d[i] * 3; unlab(ra[k] * g + P[0] * r + Q[0] * b, ra[k + 1] * g + P[1] * r + Q[1] * b, ra[k + 2] * g + P[2] * r + Q[2] * b, d, i); }
    x.putImageData(T, 0, 0);
  }
  /* Single colour: true black, white and grey, and one colour on a few things. The picture is two parts: how light it is, and where the colour goes. */
  function paintPop(x, im, colours, w, h) {
    const H = im.height / 2, get = (n) => { x.drawImage(im, 0, H * n, im.width, H, 0, 0, w, h); return x.getImageData(0, 0, w, h); }, T = get(0), K = get(1).data, d = T.data, pop = colours[3], P = pop && labOf(pop), ra = ramp3([.06, 0, 0], P || [.86, 0, 0], P ? [1, P[1] * .12, P[2] * .12] : [1, 0, 0]);
    for (let i = 0; i < d.length; i += 4) { const g = d[i], m = K[i] / 255; if (m > .02) { const k = g * 3, r = [0, 0, 0]; unlab(ra[k], ra[k + 1], ra[k + 2], r, 0); for (let j = 0; j < 3; j++) d[i + j] = g + (Math.min(255, r[j]) - g) * m; } else d[i + 1] = d[i + 2] = g; }
    x.putImageData(T, 0, 0);
  }
  /* A ready-made picture for one range (screens.js) is stored as panels of 16:9 under each other: three for limited, two for single. */
  const panels = (im) => Math.round((im.height * 16) / (im.width * 9));
  const cache = new Map(); let plain = false;
  /* Draw src into the canvas. mode: 'full', 'limited' or 'single'. */
  async function paint(cv, src, colours, w, h, mode = colours ? 'limited' : 'full') {
    if (mode === 'full') colours = null;
    const key = [src, colours ? colours.join() : '', mode, w].join('|'), want = cv._want = key; let made = cache.get(key);
    if (!made) {
      const im = await load(src); made = document.createElement('canvas'); made.width = w; made.height = h; const x = made.getContext('2d', { willReadFrequently: true });
      const s = Math.max(w / im.width, h / im.height), draw = () => x.drawImage(im, (w - im.width * s) / 2, (h - im.height * s) / 2, im.width * s, im.height * s), ready = { limited: 3, single: 2 }[mode], split = ready && panels(im) === ready;
      if (split) { try { (mode === 'single' ? paintPop : paintParts)(x, im, colours || [], w, h); } catch { x.clearRect(0, 0, w, h); x.drawImage(im, 0, 0, im.width, im.height / ready, 0, 0, w, h); } }
      else draw();
      if (colours && !split) {
        try { if (plain) throw 0; const id = x.getImageData(0, 0, w, h); (mode === 'single' ? gradeOne : grade)(id.data, measure(src, id.data), colours); x.putImageData(id, 0, 0); }
        catch { plain = true; const r = roles(colours); x.filter = 'grayscale(1) contrast(1.1)'; draw(); x.filter = 'none'; if (mode !== 'single') { x.globalCompositeOperation = 'color'; x.fillStyle = r.main; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; } }
      }
      cache.set(key, made); if (cache.size > 160) cache.delete(cache.keys().next().value);
    }
    if (cv._want !== want) return; cv.width = w; cv.height = h; cv.getContext('2d').drawImage(made, 0, 0); cv.classList.add('in');
  }
  /* The strongest colours in a picture, sorted dark to light, as a palette. */
  async function fromPicture(src, n) {
    const im = await load(src), cv = document.createElement('canvas'); cv.width = 96; cv.height = 54; const x = cv.getContext('2d'); x.drawImage(im, 0, 0, 96, 54); const d = x.getImageData(0, 0, 96, 54).data, P = []; for (let i = 0; i < d.length; i += 4) P.push(lab(d[i], d[i + 1], d[i + 2], [0, 0, 0]));
    const dist = (a, b) => (a[0] - b[0]) ** 2 + 3 * ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2); let K = [P[0]]; while (K.length < n + 2) { let best = P[0], bd = -1; for (const p of P) { const e = Math.min(...K.map((k) => dist(k, p))); if (e > bd) { bd = e; best = p; } } K.push(best); }
    for (let q = 0; q < 8; q++) { const s = K.map(() => [0, 0, 0, 0]); for (const p of P) { let j = 0, b = 9; K.forEach((k, i) => { const e = dist(k, p); if (e < b) { b = e; j = i; } }); s[j][0] += p[0]; s[j][1] += p[1]; s[j][2] += p[2]; s[j][3]++; } K = K.map((k, i) => s[i][3] ? [s[i][0] / s[i][3], s[i][1] / s[i][3], s[i][2] / s[i][3]] : k); }
    K.sort((a, b) => a[0] - b[0]); const dark = K.shift(), light = K.pop(); K.sort((a, b) => Math.hypot(b[1], b[2]) - Math.hypot(a[1], a[2])); const [acc, main, sec] = K; return [dark, main || acc, light, acc, sec].slice(0, n).filter(Boolean).map(fromLab);
  }
  return { clamp, rgb, hex, mix, lum, contrast, on, toHsv, fromHsv, labOf, fromLab, chroma, roles, parts, fromForge, traits, paint, fromPicture, load };
})();
