/**
 * ref-search.js - "Find pictures" for a reference card (2026-12-14, Edward: "somehow select references ... or we create
 * something that has like a Google search and finds good reference images").
 *
 * The first providers are free and openly licensed, so every result carries its licence and its author, and nothing needs a
 * key: Openverse (api.openverse.org) and Wikimedia Commons. Both answer the browser directly (CORS open). A paid web search
 * (Brave's image search) can be added as another provider behind the same shape, through the server, if testers find these
 * results too thin; Google's own search API is closed to new users and ends on 1 January 2027.
 *
 * A result is only ever linked: the card keeps the thumbnail address and the credit, never a copy of the picture.
 *
 * search(query) -> [{ thumb, url, title, creator, license, source }]   (never throws; [] on any failure)
 */

const TIMEOUT = 9000;

async function getJson(url, fetchImpl) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT) : null;
  try {
    const res = await fetchImpl(url, ctrl ? { signal: ctrl.signal } : {});
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const https = (u) => (typeof u === 'string' && /^https:\/\//i.test(u) ? u : '');
const plain = (s, max = 120) => String(s == null ? '' : s).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

export const PROVIDERS = {
  openverse: {
    label: 'Openverse',
    async search(query, fetchImpl) {
      const j = await getJson(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=12&mature=false`, fetchImpl);
      return ((j && j.results) || [])
        .map((r) => ({
          thumb: https(r.thumbnail) || https(r.url),
          url: https(r.foreign_landing_url) || https(r.url),
          title: plain(r.title),
          creator: plain(r.creator, 80),
          license: plain(`${String(r.license || '').toUpperCase()} ${r.license_version || ''}`, 40),
          source: 'Openverse'
        }))
        .filter((r) => r.thumb);
    }
  },
  commons: {
    label: 'Wikimedia Commons',
    async search(query, fetchImpl) {
      const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(`filetype:bitmap ${query}`)}&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=320`;
      let j = await getJson(url, fetchImpl);
      if (j && j.error) j = await getJson(url, fetchImpl); /* "search is too busy" is common and passes */
      const pages = Object.values((j && j.query && j.query.pages) || {});
      return pages
        .map((p) => {
          const info = (p.imageinfo || [])[0] || {};
          const meta = info.extmetadata || {};
          return {
            thumb: https(info.thumburl),
            url: https(info.descriptionurl),
            title: plain(String(p.title || '').replace(/^File:/, '').replace(/\.[a-z]+$/i, '')),
            creator: plain((meta.Artist || {}).value, 80),
            license: plain((meta.LicenseShortName || {}).value, 40),
            source: 'Wikimedia Commons'
          };
        })
        .filter((r) => r.thumb);
    }
  }
};

/**
 * Simpler versions of a long name, tried in turn when the whole name finds nothing. Both providers want every word to match,
 * so "1930s rubber hose cartoons" (2026-12-16, Edward) found nothing at all while "rubber hose animation" did. The order:
 * the name as typed, then without years and filler words, then each pair of neighbouring words, then single words, longest first.
 */
export function queryVariants(query) {
  const q = plain(query, 100);
  const words = q.toLowerCase().replace(/[-_/]+/g, ' ').replace(/[^\p{L}\p{N}' ]+/gu, ' ').split(/\s+/).filter(Boolean);
  const FILLER = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'style', 'styled', 'like', 'look', 'looks', 'type', 'kind']);
  const core = words.filter((w) => !/^\d{3,4}'?s?$/.test(w) && !FILLER.has(w)).map((w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
  const out = [q];
  const add = (v) => { v = v.trim(); if (v && !out.some((o) => o.toLowerCase() === v.toLowerCase())) out.push(v); };
  add(core.join(' '));
  for (let i = 0; i + 1 < core.length; i += 1) add(`${core[i]} ${core[i + 1]}`);
  [...new Set(core)].filter((w) => w.length > 3).sort((a, b) => b.length - a.length).forEach(add);
  return out.slice(0, 8);
}

async function searchOnce(q, fetchImpl, providers) {
  const lists = await Promise.all(providers.map((id) => (PROVIDERS[id] ? PROVIDERS[id].search(q, fetchImpl).catch(() => []) : [])));
  const out = [];
  for (let i = 0; out.length < 12 && lists.some((l) => l[i]); i += 1) for (const l of lists) if (l[i] && out.length < 12) out.push(l[i]);
  return out;
}

/** Pictures for a reference, from every free provider, mixed. Tries simpler wordings until something is found. Never throws. */
export async function searchPictures(query, { fetchImpl = globalThis.fetch, providers = ['openverse', 'commons'] } = {}) {
  if (!plain(query, 100) || typeof fetchImpl !== 'function') return [];
  for (const q of queryVariants(query)) {
    const found = await searchOnce(q, fetchImpl, providers);
    if (found.length) return found;
  }
  return [];
}

/**
 * A picture the creator dropped or pasted, made small enough to keep with the design (the longest side 360 px, JPEG).
 * Browser only. Resolves to a data URL, or '' when the file is not a picture.
 */
export function shrinkPicture(file, max = 360) {
  return new Promise((resolve) => {
    if (!file || !/^image\//.test(file.type || '')) return resolve('');
    const reader = new FileReader();
    reader.onerror = () => resolve('');
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve('');
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
