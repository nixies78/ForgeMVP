/**
 * logo-picture.js - logos as pictures, made in the page: a drawn one with its empty edges cut off and made small enough to keep with the game,
 * and a lettered one (an SVG) turned into a picture with its lettering inside, so the design document can show it.
 */
const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) });
async function open(src) { const im = new Image(); im.src = src; await im.decode(); return im; }

/** A logo in one ink is kept white, for a dark ground. This is the same one in black, for a pale ground. */
export async function turned(src, type = 'image/webp') {
  const im = await open(src), c = canvas(im.naturalWidth, im.naturalHeight), g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = '#0C0C0E'; g.fillRect(0, 0, c.width, c.height);
  return c.toDataURL(type, 0.92);
}
/** Is this part of a painted picture so pale that a white logo would be lost on it? x, y, w, h: parts of one. */
export function paleThere(cv, x, y, w, h) {
  try {
    const c = canvas(48, 27), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(cv, cv.width * x, cv.height * y, cv.width * w, cv.height * h, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    return sum / (d.length / 4) > 0.62;
  } catch { return false; }
}

/** The ground a logo can be seen on: dark for a pale one, pale for a dark one. A pale logo was gone on the white document (2026-12-31). */
export function groundOf(im) {
  try {
    const c = canvas(80, 80 * (im.naturalHeight / im.naturalWidth || 0.5)), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; n += 1; }
    return n && sum / n < 0.3 ? '#F2EFE8' : '#16161A';
  } catch { return '#16161A'; }
}

/** The part of a picture that is not empty: { x, y, w, h }. */
function edges(im) {
  const k = Math.min(1, 400 / im.naturalWidth), c = canvas(im.naturalWidth * k, im.naturalHeight * k), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y += 1) for (let x = 0; x < c.width; x += 1) if (d[(y * c.width + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { x: 0, y: 0, w: im.naturalWidth, h: im.naturalHeight };
  const x = Math.max(0, x0 - 1) / k, y = Math.max(0, y0 - 1) / k;
  return { x, y, w: Math.min(im.naturalWidth - x, (x1 - x0 + 3) / k), h: Math.min(im.naturalHeight - y, (y1 - y0 + 3) / k) };
}
function webp(im, e, width) { const k = Math.min(1, width / e.w, (width * 0.7) / e.h), c = canvas(e.w * k, e.h * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, e.x, e.y, e.w, e.h, 0, 0, c.width, c.height); return c.toDataURL('image/webp', 0.88); }

/** { small: for the page of nine, large: for the title screen and the document, full: the picture as it came } */
export async function cutLogo(src, width = 1000) { const im = await open(src), e = edges(im); return { small: webp(im, e, 460), large: webp(im, e, width), full: src }; }

/** Any logo as a PNG with a little room round it, to send as the one to work from. */
export async function pngOf(src, width = 1024) { const im = await open(src), k = Math.min(1, width / im.naturalWidth), c = canvas(im.naturalWidth * k + 60, im.naturalHeight * k + 60); c.getContext('2d').drawImage(im, 30, 30, c.width - 60, c.height - 60); return c.toDataURL('image/png'); }

const faces = new Map();
/** The lettering's own file, inside a style rule. The game's name is never sent: the whole face is asked for. */
function faceRule(family) {
  if (!faces.has(family)) faces.set(family, (async () => {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}&display=block`)).text();
    const all = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*\{[^}]*?url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)], url = (all.find((m) => m[1] === 'latin') || all.at(-1) || [])[2];
    if (!url) return '';
    const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${btoa(s)}) format('woff2')}`;
  })().catch(() => ''));
  return faces.get(family);
}
/** A lettered logo as a picture. svg: markup from logo.js. */
export async function pictureOfLettering(svg, family, width = 1000) {
  const [, , , w, h] = /viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg).map(Number);
  const k = Math.min(width / w, (width * 0.7) / h), rule = await faceRule(family);
  const whole = svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * k)}" height="${Math.round(h * k)}" `).replace('<defs>', `<defs><style>${rule}</style>`);
  const im = await open(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(whole)}`);
  /* Some browsers draw the first time before the lettering inside has been read. */
  await new Promise((done) => { setTimeout(done, 120); });
  const c = canvas(w * k, h * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  const out = await open(c.toDataURL('image/png'));
  return webp(out, edges(out), width);
}
