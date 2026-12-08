// Recolourable randomiser reel icons (pairs with reel-icon.css).
//
// imagePath is the path the page already uses for an entry's image, e.g.
//   '../_media/randomiser/flavours/vampires.webp'
// The three masks sit next to it: vampires.mask-dark.webp, .mask-main.webp, .mask-light.webp.

const ROLES = ['dark', 'main', 'light'];
const escAttr = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** HTML for one recolourable icon. Colours come from --icon-dark / --icon-main / --icon-light. */
export function reelIconHTML(imagePath, label = '') {
  const layers = maskPaths(imagePath).map((path, i) => {
    const url = escAttr(path);
    return `<span class="${ROLES[i]}" style="-webkit-mask-image:url('${url}');mask-image:url('${url}')"></span>`;
  }).join('');
  return `<span class="reel-icon" role="img" aria-label="${escAttr(label)}">${layers}</span>`;
}

/** Resolves true if the icon exists (checks the full-colour file), so the page can keep its placeholder otherwise. */
export function iconExists(imagePath) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = imagePath;
  });
}

/* ---------- Check once, then answer from the cache ---------- */

/** imagePath -> true (icon exists) / false (keep the placeholder). Shared by every reel on the page. */
const known = new Map();

/* ---------- The manifest: which icons exist, and the version of their files ---------- */

/** The icon list written by tools/icon-manifest.mjs. One small file replaces a "does it exist?" request per icon. */
const MANIFEST_URL = new URL('../_media/randomiser/icons.json', import.meta.url).href;
let manifest = null;

/** 'any/path/randomiser/flavours/pirates.webp' -> 'flavours/pirates' (null when the path is not under randomiser/). */
const keyOf = imagePath => {
  const i = imagePath.lastIndexOf('/randomiser/');
  return i < 0 ? null : imagePath.slice(i + '/randomiser/'.length).replace(/\.webp$/, '');
};

/** The three mask paths that sit next to an icon's full-colour file; with the manifest's version when it is known, so
 *  the browser can keep each mask for a year (the version changes whenever a mask file does). */
export const maskPaths = imagePath => ROLES.map(role => {
  const url = imagePath.replace(/\.webp$/, `.mask-${role}.webp`);
  return manifest && keyOf(imagePath) ? `${url}?v=${manifest.v}` : url;
});

/**
 * Learns which icons exist, once, when the reels are built, and caches the answers so a spin never asks again.
 * Normally that is ONE request (the manifest), after which nothing is checked per icon. If the manifest is missing the
 * old way is used: one request per icon for its "main" mask. Either way the masks are then loaded and decoded quietly
 * while the browser is idle, so the first spin finds them ready and shows no empty frames.
 */
export async function checkIcons(entries) {
  const paths = [...new Set(entries.map(e => e?.image).filter(Boolean))].filter(p => !known.has(p));
  if (!manifest) {
    try {
      const res = await fetch(MANIFEST_URL);
      if (res.ok) {
        const data = await res.json();
        manifest = { v: String(data.v || ''), set: new Set(data.icons || []) };
        if (!manifest.v) manifest = null;
      }
    } catch { manifest = null; }
  }
  await Promise.all(paths.map(async path => {
    const key = keyOf(path);
    const ok = manifest && key ? manifest.set.has(key) : await iconExists(maskPaths(path)[1]);
    known.set(path, ok);
  }));
  warmIcons(paths.filter(p => known.get(p)));
}

const warmed = new Set();
const idle = typeof requestIdleCallback === 'function' ? requestIdleCallback : fn => setTimeout(fn, 60);

/** Loads and decodes every mask of the given icons a few at a time while the page is idle. */
export function warmIcons(paths) {
  const queue = paths.flatMap(p => maskPaths(p)).filter(url => !warmed.has(url));
  queue.forEach(url => warmed.add(url));
  const step = () => {
    const batch = queue.splice(0, 6);
    if (!batch.length) return;
    Promise.all(batch.map(url => {
      const img = new Image();
      img.crossOrigin = 'anonymous';   /* the same kind of request CSS mask-image makes, so the two share one cached copy */
      img.src = url;
      return (img.decode ? img.decode() : Promise.resolve()).catch(() => {});
    })).then(() => idle(step));
  };
  idle(step);
}

/** True only for an icon checkIcons() found. Anything unchecked or missing keeps its placeholder. */
export const hasIcon = imagePath => known.get(imagePath) === true;
