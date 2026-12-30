/**
 * title-peek.js - what a title under "What should it look like?" looks like (2026-12-30, the owner: "I don't want to store a database of the images for
 * everything, so it would need to be generated on the fly as a sort of pop-up, which is referencing an image from another source").
 *
 *   searchUrl(title)     an image search for it, for the small link on every title
 *   findPicture(title)   the picture of its Wikipedia page, asked for when a title is pointed at, or null
 *   createPeek(...)      the pop-up itself
 *
 * Only a title Forge suggested and its kind are ever sent, never the creator's words. A picture is shown and forgotten: it is remembered until the
 * page is closed, and never saved, put in the document or given to an AI. A wrong picture is worse than none, so the page has to be that title and
 * that kind, and logos and icons are left out.
 */
const KIND = { game: 'video game', film: 'film', tv: 'TV series', book: 'book' };
/** What Wikipedia's one line about a page says when it is about that kind. */
const IS = {
  game: /\bgames?\b/i,
  film: /\b(film|movie)\b/i,
  tv: /\b(series|television|tv|anime|miniseries|sitcom|cartoon|show)\b/i,
  book: /\b(book|novel|novella|comics?|comic book|manga|graphic|picture book|poem|epic|tale|story|stories|fable|codex|encyclopa?edia|webcomic)\b/i
};
/* "2019 film based on the game" is a film. */
const NOT = { game: /\b(film|television|tv series|soundtrack|company|studio|character|esports|tournament|franchise accessories)\b/i, film: /\b(soundtrack|video game|character|studio|company)\b/i, tv: /\b(soundtrack|video game|character|episode|channel|network)\b/i, book: /\b(film|television|video game|soundtrack|character|album|award)\b/i };

const say = (t) => (t.k === 'book' && t.by ? `${t.t} ${t.by} illustrations` : `${t.t} ${KIND[t.k]} art style`);
export const searchUrl = (t) => `https://www.google.com/search?${new URLSearchParams({ tbm: 'isch', q: say(t) })}`;

const key = (t) => String(t || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^(the|a|an) /, '');
/** "Journey (2012 video game)" is Journey. */
const bareTitle = (t) => String(t || '').replace(/\s*\([^)]*\)\s*$/, '');
const inBrackets = (t) => (/\(([^)]*)\)\s*$/.exec(String(t || '')) || [])[1] || '';
export function isThatTitle(page, t) {
  const a = key(bareTitle(page.title)), b = key(t.t);
  if (!a || !b) return false;
  /* The title itself, or the title with what follows its colon left off on one side: never "The Fall of ..." for The Fall. */
  const head = (x) => key(bareTitle(x).split(/:| [–-] /)[0]);
  if (a !== b && head(page.title) !== b && a !== head(t.t)) return false;
  const about = `${inBrackets(page.title)} ${page.description || ''}`;
  return IS[t.k].test(about) && !NOT[t.k].test(inBrackets(page.title) || page.description || '');
}
/** A logo, an icon or a scrap says nothing about how it looks. A book with a famous illustrator needs a picture by them. */
export function isPictureOfIt(page, t) {
  const file = String(page.pageimage || ''), th = page.thumbnail;
  if (!th || !/^https:\/\/upload\.wikimedia\.org\//.test(th.source || '') || /\.svg$|\blogo|logo\b|icon\b|\bicon|wordmark|title[ _]?card|signature|flag of/i.test(file.replace(/[_-]+/g, ' ')) || /\.svg/i.test(th.source)) return false;
  if (!(th.width >= 120 && th.height >= 120) || th.width > th.height * 2.3) return false;
  if (t.k !== 'book' || !t.by) return true;
  return /\b(poem|epic|poetry)\b/i.test(page.description || '') ? key(file).includes(key(t.by).split(' ').pop()) : true;
}

const kept = new Map();
/* Wikipedia limits how much one place may ask. When it says wait, nothing at all is asked until then. */
let holdUntil = 0;
const BUSY = 'busy';
const busy = () => Object.assign(new Error('Wikipedia asked us to wait'), { code: BUSY });
const id = (t) => `${t.t}|${t.k}`;
export const knownPicture = (t) => kept.get(id(t));
/** { src, page, title } or null. One question a title, remembered for this visit; a failed one may be asked again. */
export async function findPicture(t, { fetchImpl = fetch, signal, now = Date.now } = {}) {
  if (kept.has(id(t))) return kept.get(id(t));
  if (now() < holdUntil) throw busy();
  const url = `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: `${t.t} ${KIND[t.k]}`, gsrlimit: '5', prop: 'pageimages|description|info', inprop: 'url', piprop: 'thumbnail|name', pithumbsize: '330', pilicense: 'any' })}`;
  const res = await fetchImpl(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (res.status === 429) { const s = Number(res.headers && res.headers.get('retry-after')); holdUntil = now() + Math.min(Math.max(s || 0, 15), 300) * 1000; throw busy(); }
  if (!res.ok) throw new Error(`Wikipedia answered ${res.status}`);
  const pages = Object.values(((await res.json()).query || {}).pages || {}).sort((a, b) => a.index - b.index);
  /* The page that is this title; its picture or none, never the picture of the next one. Its exact name comes before a longer one (Mad Max before
     Mad Max: Fury Road), and where two of a kind share the name (two films called Ghost in the Shell) nobody can say which was meant. */
  const those = pages.filter((p) => isThatTitle(p, t)), exact = those.filter((p) => key(bareTitle(p.title)) === key(t.t)), pick = exact.length ? exact : those;
  const page = pick.length === 1 ? pick[0] : null;
  const got = page && isPictureOfIt(page, t) ? { src: page.thumbnail.source, width: page.thumbnail.width, height: page.thumbnail.height, title: page.title, page: /^https:\/\/en\.wikipedia\.org\//.test(page.fullurl || '') ? page.fullurl : `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}` } : null;
  kept.set(id(t), got);
  return got;
}

/** How long one points at a title before it is asked for, so that passing over the row asks nothing. */
export const PEEK_WAIT = 350;
const PIC_W = 222, PIC_H = 240;
/**
 * The pop-up, one for the page. `h` makes elements, `link(title)` makes the search link. It stands above both rows, so it covers
 * no title. open(anchor, title, { wait }) and close().
 */
export function createPeek({ h, fetchImpl }) {
  let box = null, timer = null, leaving = null, run = 0, at = null, stop = null;
  const settle = () => { clearTimeout(timer); clearTimeout(leaving); timer = leaving = null; };
  const close = () => { settle(); run += 1; if (!box) return; if (stop) stop.abort(); stop = null; if (at) at.removeAttribute('aria-describedby'); at = null; if (box) { box.remove(); box = null; } document.removeEventListener('keydown', onKey, true); document.removeEventListener('pointerdown', onDown, true); window.removeEventListener('scroll', close); };
  function onKey(e) { if (e.key === 'Escape' && box) { e.preventDefault(); e.stopPropagation(); const back = box.contains(document.activeElement) ? at : null; close(); if (back) back.focus({ preventScroll: true }); } }
  function onDown(e) { if (box && !box.contains(e.target) && !(at && at.parentElement && at.parentElement.contains(e.target))) close(); }
  const leave = () => { clearTimeout(timer); clearTimeout(leaving); leaving = setTimeout(close, 300); };
  /* On the way up to it from the lower row the mouse crosses another title: that one is not opened once it has arrived. */
  const stay = settle;
  /* Above both rows, so it covers no title; below them only where there is no room above. */
  function place(anchor) {
    const rows = (anchor.closest('.g-scene-titles') || anchor).getBoundingClientRect(), a = anchor.getBoundingClientRect(), b = box.getBoundingClientRect();
    const above = rows.top - b.height - 8, below = rows.bottom + 8;
    const top = above >= 4 || below + b.height > window.innerHeight - 4 ? above : below;
    box.style.top = `${Math.round(Math.max(4, top))}px`;
    box.style.left = `${Math.round(Math.max(8, Math.min(a.left, window.innerWidth - b.width - 8)))}px`;
  }
  function show(anchor, t) {
    close();
    const mine = (run += 1);
    at = anchor;
    const body = h('div', { class: 'g-peek-body' }), foot = h('p', { class: 'g-peek-foot' });
    box = h('div', { class: 'g-peek', id: 'walk-title-peek', role: 'group', 'aria-label': `A picture of ${t.t}`, on: { mouseenter: stay, mouseleave: leave } }, body, foot);
    document.body.append(box);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', close, { passive: true });
    const out = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);
    const paint = (got, why) => {
      if (mine !== run || !box) return;
      const none = (e, words = 'No picture found') => { if (mine !== run || !box) return; body.replaceChildren(h('p', { class: 'g-peek-none', role: 'status' }, words)); foot.replaceChildren(out(searchUrl(t), 'Search for images')); place(anchor); };
      if (why === 'wait') { body.replaceChildren(h('div', { class: 'g-peek-wait', role: 'status' }, h('span', { class: 'g-spinner' }), h('span', { class: 'g-sr-only' }, 'Looking for a picture'))); foot.replaceChildren(document.createTextNode(`Looking for ${t.t}`)); place(anchor); return; }
      if (!got) { none(null, why); return; }
      /* Its size is known before it is there, so nothing moves when it comes. */
      const by = Math.min(PIC_W / got.width, PIC_H / got.height, 1);
      const img = h('img', { src: got.src, alt: `${got.title}, from its Wikipedia page`, style: `width:${Math.round(got.width * by)}px;height:${Math.round(got.height * by)}px`, referrerpolicy: 'no-referrer', on: { error: none } });
      body.replaceChildren(img);
      foot.replaceChildren(document.createTextNode('From Wikipedia: '), out(got.page, got.title));
      place(anchor);
    };
    const known = knownPicture(t);
    if (known !== undefined) { paint(known); return; }
    paint(null, 'wait');
    stop = new AbortController();
    const mineStop = stop, slow = setTimeout(() => mineStop.abort(), 6000);
    findPicture(t, { fetchImpl: fetchImpl || ((...a) => fetch(...a)), signal: stop.signal }).then((got) => paint(got), (e) => paint(null, e && e.code === BUSY ? 'Wikipedia is busy, try again in a moment' : e && e.name !== 'AbortError' ? 'Couldn’t reach Wikipedia' : undefined)).finally(() => clearTimeout(slow));
  }
  return {
    open: (anchor, t, { wait = PEEK_WAIT } = {}) => { if (at === anchor && box) { stay(); return; } settle(); if (wait) timer = setTimeout(() => { if (anchor.isConnected) show(anchor, t); }, wait); else show(anchor, t); },
    leave, close,
    /** Anything of the pop-up in use? Focus that moves into it does not close it. */
    has: (el) => Boolean(box && el && box.contains(el)),
    isOpen: (anchor) => Boolean(box) && (!anchor || at === anchor)
  };
}
