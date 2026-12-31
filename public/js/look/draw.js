/**
 * draw.js - puts a drawing made by this folder on the page, and paints the pictures in it. The pages of the guide are built from nodes only
 * (tests/guide.test.mjs), so this is the one place where a drawing's markup becomes nodes. Never pass it anything a person typed: the
 * functions that make the markup put those words through their own e() or esc() first.
 */
import { C } from './colour.js';
import { paleThere } from './logo-picture.js';

/** The markup's one element. */
export function node(markup) {
  const holder = document.createElement('div');
  holder.innerHTML = markup;
  return holder.firstElementChild || holder;
}

/** Fill every canvas under root, the large ones first, a few at a time so the page never freezes. */
export async function paint(root) {
  const all = [...(root.querySelectorAll ? root.querySelectorAll('canvas[data-src]') : [])].sort((a, b) => b.dataset.w - a.dataset.w);
  let t = performance.now();
  for (const cv of all) {
    const { src, c, mode, logo } = cv.dataset, w = Number(cv.dataset.w);
    if (!src || src === 'null' || src === 'undefined') continue;
    try {
      if (logo) { const im = await C.load(src); await C.paint(cv, src, c.split(','), w, Math.round((w * im.height) / im.width), 'limited'); }
      else await C.paint(cv, src, c ? c.split(',') : null, w, Math.round((w * 9) / 16), mode);
    } catch { cv.classList.add('bad'); }
    if (performance.now() - t > 40) { await new Promise((done) => setTimeout(done)); t = performance.now(); }
  }
  /* A logo in one ink is white, and black where the picture behind it is pale. The single colour screens are darkened behind it. */
  for (const im of root.querySelectorAll ? root.querySelectorAll('.hlogo img.ink') : []) {
    const back = all.find((cv) => !cv.dataset.logo && Number(cv.dataset.w) > 300), small = im.closest('.hlogo.l');
    im.classList.toggle('turn', Boolean(back && !im.closest('.set-single') && (small ? paleThere(back, 0.03, 0.04, 0.27, 0.16) : paleThere(back, 0.17, 0.2, 0.66, 0.38))));
  }
}

/** A picture in the palette's colours, painted at once. */
export function picture(src, { c = null, mode = 'full', w = 240, alt = '' } = {}) {
  const cv = document.createElement('canvas');
  cv.className = 'pic';
  if (alt) { cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', alt); } else cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.dataset, { src: src || '', w: String(w), mode, ...(c ? { c: c.join() } : {}) });
  return cv;
}
