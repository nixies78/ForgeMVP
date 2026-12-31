/**
 * gdd-scene-render.js - draws the document's three screen mock-ups on the SAME pictures the Style stage uses (2026-12-08).
 * Browser only.
 *
 * It follows the Style stage's scene exactly (public/js/style/scene.js): the backdrop picture for the game's art style and
 * setting (public/scenes), graded by the art style and the light, the palette tint, the character picture for the camera, and the
 * UI kit drawn live over it by the same KitView code, in the game's own colours. The result is one canvas per screen (1280 x 720 times
 * `scale`), so the page shows it and the PDF carries it as a JPEG, and both match.
 *
 * Each callout of the spec (gdd-mockups.js) is found on the drawn interface (by the kit's own element class) and given a numbered
 * marker just outside its corner, so a marker never covers what it points at. A callout whose element is not on the screen is left out
 * of the picture and stays in the list.
 */

import { sceneModel } from './style/style.js';
import { loadKits, loadManifest } from './style/kit-loader.js';
import { letteringById, letteringCss, letteringStyle } from './lettering.js';
import { toastTone } from './gdd-own.js';
import { inksOf, paperInksOf } from './mock-screens.js';
import { placedRecord } from './style/style.js';
import { mockSpec, MOCK_W, MOCK_H } from './gdd-mockups.js';
import { paleThere, turned } from './look/logo-picture.js';

/** Where a logo goes on the title screen. */
const LOGO = { w: 720, h: 250, y: 44 };
const FIG = {
  fp: { h: 0.34, left: null, mid: false },
  third: { h: 0.44, left: 0.28, mid: false },
  side: { h: 0.36, left: 0.28, mid: false },
  top: { h: 0.26, left: null, mid: true },
  iso: { h: 0.26, left: null, mid: true }
};
const KIT_CAMERA = { 'first-person': 'first', 'over-the-shoulder': 'third', 'top-down': 'top', 'side-on': 'side', isometric: 'top', fixed: 'top', 'no-character': 'none' };
const images = new Map();
const loadImage = (src) => {
  if (!images.has(src)) {
    images.set(src, new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    }));
  }
  return images.get(src);
};
let kitCss = null;
const loadKitCss = () => kitCss || (kitCss = fetch('/css/style-kit.css').then((r) => (r.ok ? r.text() : '')).catch(() => ''));

/**
 * The chosen lettering as font rules with the font files inside them, since a picture may not fetch anything: only the plain Latin part, a
 * few tens of kilobytes. '' when Google Fonts cannot be reached: the mock-ups then keep the kit's own lettering.
 */
const faces = new Map();
function letteringFaces(pair) {
  if (!faces.has(pair.id)) faces.set(pair.id, (async () => {
    const quick = { signal: AbortSignal.timeout(6000) };
    const css = await (await fetch(letteringCss([pair]), quick)).text();
    const latin = css.split('/* ').filter((x) => x.startsWith('latin */')).map((x) => x.slice('latin */'.length).split('/*')[0].trim());
    return (await Promise.all(latin.map(async (rule) => {
      const src = (rule.match(/url\(([^)]+)\)/) || [])[1];
      const bytes = new Uint8Array(await (await fetch(src, quick)).arrayBuffer());
      let text = '';
      for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return rule.replace(src, `data:font/woff2;base64,${btoa(text)}`);
    }))).join('\n');
  })().catch(() => { faces.delete(pair.id); return ''; }));
  return faces.get(pair.id);
}

/** A picture inside a drawing cannot fetch another one, so the kit's icons (the hearts of a game with lives) are put in as they are. Without this they were blank. */
const icons = new Map();
async function withIcons(html) {
  const paths = [...new Set(html.match(/\/kits\/[\w-]+\/icons\/[\w-]+\.png/g) || [])];
  await Promise.all(paths.map(async (path) => {
    if (icons.has(path)) return;
    try {
      const got = await fetch(path, { signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined });
      if (!got.ok) return;
      icons.set(path, `data:image/png;base64,${btoa(String.fromCharCode(...new Uint8Array(await got.arrayBuffer())))}`);
    } catch { /* drawn without it */ }
  }));
  return paths.reduce((out, path) => (icons.has(path) ? out.replaceAll(path, icons.get(path)) : out), html);
}

/** The elements a HUD shows when the creator ticked few or none: enough to look like a real game screen. */
const baseEls = (els) => (els.length ? els : ['health', 'objective', 'timer', 'prompts']);

/** The Fortnite-native kit draws its HUD without the kit's element classes (a copy of the real Fortnite layout), so its callouts use these
 *  boxes, taken from that layout (the reference is 746 x 415 and is scaled by 1280 / 746). */
const NATIVE_HUD = { health: [566, 631, 224, 30], ammo: [896, 621, 372, 69], minimap: [1078, 20, 187, 185], timer: [1093, 213, 172, 21], prompts: [693, 352, 257, 41], reticle: [616, 347, 38, 38], stat: [24, 40, 150, 30] };

/** Where each callout's element is on the drawn interface (a CSS selector inside the layer). */
const SELECTORS = {
  hud: { health: ['.kv-el-health'], ammo: ['.kv-el-ammo'], objective: ['.kv-el-objective'], timer: ['.kv-el-timer'], minimap: ['.kv-el-map, .kv-el-compass'], prompts: ['.kv-el-prompt'], stat: ['.fx-chips'], reticle: ['.kv-ret'] },
  title: { logo: ['.kv-title'], play: ['.kv-btn', 0], options: ['.kv-btn', 1], quit: ['.kv-btn', 2], credit: ['small', -1] },
  popup: { dialog: ['.kv-q', 0, '.kv-box'], ptitle: ['.kv-q'], confirm: ['.kv-btn'], toast: ['.fx-toast .kv-box, .fx-toast .kv-el'] }
};

/** The element a callout names, found in the off-screen layer: [selector, index (default 0, -1 = last), closest ancestor selector]. */
function findNode(probe, spec) {
  if (!spec) return null;
  const all = [...probe.querySelectorAll(spec[0])];
  const node = all[(spec[1] ?? 0) < 0 ? all.length - 1 : (spec[1] ?? 0)] || null;
  return node && spec[2] ? node.closest(spec[2]) : node;
}

function serialise(htmlString) {
  const box = document.createElement('div');
  box.innerHTML = htmlString; // trusted: produced by the UI kit code from the creator's picks, never from user text
  /* some kit font stacks put raw quotes inside a style attribute, which the HTML parser turns into junk attribute names; they are not
     valid XML, so drop them (the real stage ignores them too: its font-family simply ends at the first comma). */
  box.querySelectorAll('*').forEach((el) => [...el.attributes].forEach((a) => { if (!/^[A-Za-z_][\w.-]*$/.test(a.name)) el.removeAttribute(a.name); }));
  return new XMLSerializer().serializeToString(box);
}

/** The creator's own world picture, whole and as it was drawn: it is in their look already, so it is not graded again. No picture: their colours. */
async function paintOwn(ctx, m, own, scale) {
  const w = MOCK_W * scale;
  const h = MOCK_H * scale;
  const img = own.picture ? await loadImage(own.picture) : null;
  if (img) {
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    ctx.drawImage(img, (w - img.naturalWidth * k) / 2, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
    return;
  }
  const t = ctx.createLinearGradient(0, 0, 0, h);
  t.addColorStop(0, m.roles.panel);
  t.addColorStop(1, m.roles.background);
  ctx.fillStyle = t;
  ctx.fillRect(0, 0, w, h);
}

async function paintBackdrop(ctx, m, scale) {
  const w = MOCK_W * scale;
  const h = MOCK_H * scale;
  const img = m.backdrop ? await loadImage(m.backdrop) : null;
  const pix = m.recipe.pix;
  ctx.fillStyle = m.roles.background;
  ctx.fillRect(0, 0, w, h);
  if (!img) return false;
  const tw = pix || 960;
  const th = Math.round((tw * 9) / 16);
  const small = document.createElement('canvas');
  small.width = tw;
  small.height = th;
  const sc = small.getContext('2d');
  const ar = img.naturalWidth / img.naturalHeight;
  const target = tw / th;
  let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
  if (ar > target) { sw = sh * target; sx = (img.naturalWidth - sw) / 2; } else { sh = sw / target; sy = (img.naturalHeight - sh) / 2; }
  sc.imageSmoothingEnabled = !pix;
  sc.drawImage(img, sx, sy, sw, sh, 0, 0, tw, th);
  const filter = [m.recipe.css, m.light.css].filter(Boolean).join(' ');
  ctx.save();
  if (filter) ctx.filter = filter;
  ctx.imageSmoothingEnabled = !pix;
  ctx.drawImage(small, 0, 0, w, h);
  ctx.restore();
  return true;
}

function paintWash(ctx, m, scale) {
  const w = MOCK_W * scale;
  const h = MOCK_H * scale;
  if (m.light.wash) { ctx.fillStyle = m.light.wash; ctx.fillRect(0, 0, w, h); }
  if (m.fog) { ctx.fillStyle = `rgba(235,240,248,${m.fog})`; ctx.fillRect(0, 0, w, h); }
  if (m.light.vignette) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  const t = ctx.createLinearGradient(0, 0, 0, h);
  t.addColorStop(0, m.roles.main);
  t.addColorStop(0.7, m.roles.background);
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = t;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

async function paintFigure(ctx, m, scale) {
  if (!m.figure) return;
  const img = await loadImage(m.figure);
  const spec = FIG[m.figureCam];
  if (!img || !spec) return;
  const W = MOCK_W * scale;
  const H = MOCK_H * scale;
  const ih = H * spec.h;
  const iw = ih * (img.naturalWidth / img.naturalHeight);
  const x = spec.left != null ? W * spec.left : (W - iw) / 2;
  const y = spec.mid ? (H - ih) / 2 : H - ih - W * 0.02;
  ctx.save();
  ctx.filter = `drop-shadow(0 0 ${Math.round(0.5 * W / 100)}px ${m.roles.accent})`;
  ctx.drawImage(img, x, y, iw, ih);
  ctx.restore();
}

/** The stat chips (score, round, money) as one strip of kit-drawn cards across the top centre. */
function chipsHtml(lib, kit, model, ids, KitView) {
  const shown = ids.slice(0, 4);
  if (!shown.length) return '';
  const cells = shown.map((id, i) => {
    const [label, value] = lib.style.statChips[id];
    return `<div style="position:absolute;left:${640 - shown.length * 110 + i * 220}px;top:18px;width:210px;height:52px;background-size:100% 100%;display:flex;flex-direction:column;justify-content:center;align-items:center;color:${model.colors.text};background-image:${KitView.part(kit, 'strip', 210, 52, model)}"><small style="font-size:11px;opacity:.8">${label}</small><b style="font-size:18px">${value}</b></div>`;
  }).join('');
  return `<div class="fx-chips" style="position:absolute;left:${640 - shown.length * 110}px;top:18px;width:${shown.length * 220}px;height:52px">${''}</div>${cells}`;
}

/**
 * One screen as a canvas. `id` is 'hud' | 'title' | 'popup'. Resolves { canvas, marks: [{ n, x, y }] } or null when there is
 * no style data. Never throws for a missing picture: the scene falls back to the nearest one the Style stage would use.
 */
export async function renderMock({ lib, record, name = 'Your Game', id, scale = 1, callouts = [], own = null }) {
  const [{ KitView, KitLib }, manifest, css] = await Promise.all([loadKits(), loadManifest(), loadKitCss()]);
  const m = sceneModel(lib, placedRecord(lib, record), manifest);
  const pair = letteringById(record.lettering);
  const fontCss = pair ? await letteringFaces(pair) : '';
  if (!m || !KitView || !KitLib) return null;
  const kit = KitLib.kits[m.kit] || KitLib.kits.clean;
  const canvas = document.createElement('canvas');
  canvas.width = MOCK_W * scale;
  canvas.height = MOCK_H * scale;
  const ctx = canvas.getContext('2d');
  if (own) await paintOwn(ctx, m, own, scale);
  else {
    await paintBackdrop(ctx, m, scale);
    paintWash(ctx, m, scale);
    if (id === 'hud') await paintFigure(ctx, m, scale);
  }

  const logo = id === 'title' && own && own.logo ? await loadImage(own.logo) : null;
  const els = baseEls(m.els);
  const mm = m.minimap === 'none' ? 'none' : m.minimap;
  const model = { colors: m.roles, shape: 'between', els, mm, combat: m.combat, camera: KIT_CAMERA[record.camera] || 'third', view: id === 'hud' ? 'play' : id, gameName: name, ...(logo ? { logoBox: LOGO } : {}), ...(own && own.speaker ? { speaker: own.speaker } : {}), ...(own ? { own: own.words.mute ? own.hud.map((x) => ({ ...x, label: '' })) : own.hud, ownGoal: own.words.goal, popup: own.words.popup } : {}), ...(pair && fontCss ? { lettering: letteringStyle(pair), inks: inksOf(m.roles), paperInks: paperInksOf(m.roles) } : {}) };
  let layerHtml = KitView.html(kit, own && id === 'popup' && !own.words.popup ? { ...model, view: 'play' } : model);
  const extra = [];
  if (id === 'hud' && !own && m.stats.length) extra.push(chipsHtml(lib, kit, model, m.stats, KitView));
  if (id === 'popup' && (!own || own.words.toast)) {
    /* the kit's own toast, taken from its gameplay layer, so the notification looks like the kit's */
    const t = KitView.html(kit, { ...model, view: 'play', els: [], mm: 'none', own: null, toast: { text: own ? own.words.toast : 'Goal done', ...toastLook(own ? own.words.toast : 'done'), top: own ? 118 : 96 } });
    const cut = t.indexOf('<div class="kv-hud"></div>');
    if (cut >= 0) extra.push(`<div class="fx-toast" style="position:absolute;inset:0">${t.slice(cut + '<div class="kv-hud"></div>'.length, t.lastIndexOf('</div>'))}</div>`);
  }
  if (extra.length) layerHtml = layerHtml.replace(/<\/div>$/, `${extra.join('')}</div>`);

  layerHtml = await withIcons(layerHtml);

  /* measure where the elements are: the same markup, laid out off screen with the kit's own style sheet */
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:-20000px;top:0;width:1280px;height:720px;pointer-events:none;visibility:hidden';
  probe.innerHTML = `<div class="kv-layer" style="position:absolute;left:0;top:0;width:1280px;height:720px">${layerHtml}</div>`;
  document.body.append(probe);
  if (fontCss) { const own = document.createElement('style'); own.textContent = fontCss; probe.prepend(own); if (document.fonts) await Promise.race([document.fonts.load(`40px ${letteringStyle(pair).title}`), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}); }
  const base = probe.getBoundingClientRect();
  const marks = [];
  const sel = SELECTORS[id] || {};
  for (const c of callouts) {
    const node = findNode(probe, own && id === 'hud' ? [`.kv-${c.id}`] : sel[c.id]);
    const r = node ? node.getBoundingClientRect() : null;
    if (r && r.width > 2) marks.push({ n: c.n, x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height });
    else if (kit.native && !own && id === 'hud' && NATIVE_HUD[c.id]) { const [x, y, w, h] = NATIVE_HUD[c.id]; marks.push({ n: c.n, x, y, w, h }); }
  }
  probe.remove();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${MOCK_W}" height="${MOCK_H}"><foreignObject width="${MOCK_W}" height="${MOCK_H}"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${MOCK_W}px;height:${MOCK_H}px;overflow:hidden"><style>${fontCss}${css.replace(/</g, '')}</style><div style="position:absolute;left:0;top:0;width:${MOCK_W}px;height:${MOCK_H}px">${serialise(layerHtml)}</div></div></foreignObject></svg>`;
  const overlay = await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  if (overlay) ctx.drawImage(overlay, 0, 0, canvas.width, canvas.height);
  /* Their own logo, where the name would be. */
  if (logo) {
    const k = Math.min((LOGO.w * scale) / logo.naturalWidth, (LOGO.h * scale) / logo.naturalHeight), w = logo.naturalWidth * k, h = logo.naturalHeight * k;
    const x = (canvas.width - w) / 2, y = LOGO.y * scale + (LOGO.h * scale - h) / 2;
    /* One in one ink is white, and black where the picture is pale. */
    const pale = own.logoInk && paleThere(canvas, x / canvas.width, y / canvas.height, w / canvas.width, h / canvas.height) ? await turned(own.logo).then(loadImage, () => null) : null;
    ctx.drawImage(pale || logo, x, y, w, h);
  }

  if (m.recipe.scan) {
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    for (let y = 0; y < canvas.height; y += 3 * scale) ctx.fillRect(0, y, canvas.width, scale);
  }
  if (m.recipe.bars) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height * 0.09); ctx.fillRect(0, canvas.height * 0.91, canvas.width, canvas.height * 0.09); }

  /* numbered markers, placed fully outside the element they name (left, above, right, then below), never on top of each other */
  const R = 15 * scale;
  const W = canvas.width;
  const H = canvas.height;
  const placed = [];
  const clash = (cx, cy) => placed.some((p) => Math.hypot(p.x - cx, p.y - cy) < R * 2.2);
  const inside = (cx, cy) => cx >= R + 3 && cx <= W - R - 3 && cy >= R + 3 && cy <= H - R - 3;
  for (const k of marks) {
    const x = k.x * scale, y = k.y * scale, w = k.w * scale, h = k.h * scale, g = R + 4 * scale;
    const options = [[x - g, y + Math.min(h / 2, R)], [x + Math.min(w / 2, R), y - g], [x + w + g, y + Math.min(h / 2, R)], [x + Math.min(w / 2, R), y + h + g], [x - g, y - g]];
    let spot = options.find(([cx, cy]) => inside(cx, cy) && !clash(cx, cy));
    if (!spot) { spot = [Math.min(Math.max(x - g, R + 3), W - R - 3), Math.min(Math.max(y - g, R + 3), H - R - 3)]; while (clash(spot[0], spot[1])) spot[1] += R * 2.2; }
    const [cx, cy] = spot;
    placed.push({ x: cx, y: cy });
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3 * scale;
    ctx.strokeStyle = '#14161a';
    ctx.stroke();
    ctx.fillStyle = '#14161a';
    ctx.font = `800 ${Math.round(17 * scale)}px "Trebuchet MS","Segoe UI",Arial,sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(k.n), cx, cy + scale);
  }
  return { canvas, marks, m };
}

const toastLook = (text) => { const role = toastTone(text); return { role, icon: role === 'success' ? '✓' : role === 'warning' ? '!' : '•' }; };

/** All three screens for a game. { hud, title, popup } each { canvas, marks } (or missing when it could not be drawn). */
export async function renderMockups({ lib, record, name, scale = 1, own = null }) {
  const spec = mockSpec(lib, record, own);
  const out = {};
  for (const s of spec.screens) {
    try {
      const r = await renderMock({ lib, record, name, id: s.id, scale, callouts: s.callouts, own });
      if (r) out[s.id] = r;
    } catch (e) { /* the page keeps the framed placeholder for this screen */ }
  }
  return out;
}

/** JPEG bytes for the PDF: { Mockhud: { width, height, data }, ... } at 2x (2560 x 1440). */
export async function mockJpegs({ lib, record, name, own = null }) {
  const shots = await renderMockups({ lib, record, name, scale: 2, own });
  const out = {};
  for (const [id, r] of Object.entries(shots)) {
    try {
      const blob = await new Promise((resolve) => r.canvas.toBlob(resolve, 'image/jpeg', 0.9));
      if (blob) out[`Mock${id}`] = { width: r.canvas.width, height: r.canvas.height, data: new Uint8Array(await blob.arrayBuffer()) };
    } catch (e) { /* tainted or failed: left out */ }
  }
  return out;
}
