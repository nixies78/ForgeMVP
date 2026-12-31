/**
 * feedback-widget.js - the "Feedback" pop-out on the right-hand side of every Forge page.
 *
 * The server adds this script to every page it serves (server.js, injectFeedback), so the app, the
 * randomiser, the chat, the admin page and every mock-up all carry it without each page asking for it.
 *
 * A note records, without anyone having to type it: the page's address and title, the screen it is on,
 * its heading, the window size, every image on view (by file path, so nobody has to send a screenshot),
 * and - with "Point at something" - the exact element or image the note is about. The author's name is
 * remembered in this browser. "For review" sends the note to the review page (feedback.html) for a
 * designer to approve, rewrite or reject; unticked, it goes straight onto the to-do list.
 *
 * Everything is drawn inside a shadow root, so no page's styles can reach it and it cannot reach theirs.
 */

const NAME_KEY = 'forge.feedback.name';
const REVIEW_KEY = 'forge.feedback.forReview';
const API = new URL('/api/feedback', location.origin).href;

const storage = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch { /* the note still sends */ }
  }
};

/* ------------------------------------------------------------------------------------------------ */
/* What the page says about itself                                                                  */
/* ------------------------------------------------------------------------------------------------ */

/** A selector that finds this element again: its id if it has one, else a short path of tags and classes. */
export function selectorFor(el) {
  if (!el || el.nodeType !== 1) return '';
  const parts = [];
  let node = el;
  while (node && node.nodeType === 1 && node !== document.documentElement && parts.length < 6) {
    if (node.id) {
      parts.unshift(`#${CSS.escape(node.id)}`);
      break;
    }
    let part = node.tagName.toLowerCase();
    const classes = [...node.classList].filter((c) => !/^is-|^has-|hover|active|focus/.test(c)).slice(0, 2);
    if (classes.length) part += classes.map((c) => `.${CSS.escape(c)}`).join('');
    const parent = node.parentElement;
    if (parent) {
      const same = [...parent.children].filter((c) => c.tagName === node.tagName);
      if (same.length > 1) part += `:nth-of-type(${same.indexOf(node) + 1})`;
    }
    parts.unshift(part);
    node = node.parentElement;
  }
  return parts.join(' > ');
}

/**
 * The file an image really is. The reel icons are drawn as three colour masks (tycoon.mask-dark.webp,
 * -main, -light) over one icon file, tycoon.webp: a note about the icon is about that file.
 */
export function realImage(src) {
  return String(src || '').replace(/\.mask-(dark|main|light)\.webp(\?.*)?$/, '.webp');
}

/** The image an element shows - an <img>, or a CSS background or mask - on it or inside it. */
function imageOf(el) {
  if (!el || !el.getAttribute) return null;
  const img = el.tagName === 'IMG' ? el : el.querySelector && el.querySelector('img');
  if (img && (img.currentSrc || img.src)) return { src: img.currentSrc || img.src, alt: img.alt || '', width: img.naturalWidth, height: img.naturalHeight };
  const styled = (el.getAttribute('style') || '').includes('url(') ? el : el.querySelector && el.querySelector('[style*="url("]');
  const match = styled && (styled.getAttribute('style') || '').match(/url\((['"]?)([^'")]+)\1\)/);
  if (!match) return null;
  const labelled = styled.closest('[aria-label]');
  return { src: realImage(new URL(match[2], location.href).href), alt: el.getAttribute('aria-label') || (labelled ? labelled.getAttribute('aria-label') : '') };
}

/**
 * Whether an element can actually be seen: on screen, and the thing drawn at its centre is it (or part of
 * the same picture). That rules out what a reel's strip holds above and below its window, and anything
 * covered by something else.
 */
function onView(el) {
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return false;
  if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
  /* Its centre has to be inside every box that clips it - a reel's window, a scrolling list - so what a
   * reel holds above and below the glass does not count as on view. */
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (/(hidden|clip|auto|scroll)/.test(`${style.overflowX} ${style.overflowY}`)) {
      const box = node.getBoundingClientRect();
      if (x < box.left || x > box.right || y < box.top || y > box.bottom) return false;
    }
  }
  return true;
}

/** Every image on view: <img> elements and inline-style backgrounds and masks, one entry per file. */
export function imagesOnPage(root = document) {
  const seen = new Set();
  const out = [];
  const add = (entry) => {
    if (!entry || !entry.src || seen.has(entry.src) || entry.src.startsWith('data:')) return;
    seen.add(entry.src);
    out.push(entry);
  };
  for (const img of root.querySelectorAll('img')) {
    if (img.closest('[data-forge-feedback]') || !onView(img)) continue;
    if (img.currentSrc || img.src) add({ src: img.currentSrc || img.src, alt: img.alt || '', width: img.naturalWidth, height: img.naturalHeight });
  }
  for (const el of root.querySelectorAll('[style*="url("]')) {
    if (el.closest('[data-forge-feedback]') || !onView(el)) continue;
    add(imageOf(el));
  }
  return out.slice(0, 40);
}

function pageContext() {
  const screen = document.getElementById('screen');
  const h1 = document.querySelector('#screen-title, main h1, h1');
  return {
    path: `${location.pathname}${location.search}${location.hash}`,
    title: document.title,
    screen: (screen && screen.dataset.screen) || '',
    /* innerText, not textContent: a heading set as two blocks ("Roll for a" / "starting point.") reads with
     * the space between them. */
    heading: h1 ? (h1.innerText || h1.textContent).trim().replace(/\s+/g, ' ').slice(0, 200) : '',
    viewport: `${innerWidth}×${innerHeight}`
  };
}

function describeTarget(el) {
  if (!el) return null;
  return {
    selector: selectorFor(el),
    tag: el.tagName.toLowerCase(),
    text: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('alt') || '').trim().replace(/\s+/g, ' ').slice(0, 200),
    image: imageOf(el)
  };
}

/* ------------------------------------------------------------------------------------------------ */
/* The pop-out                                                                                      */
/* ------------------------------------------------------------------------------------------------ */

const CSS_TEXT = `
:host { all: initial; }
* { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
.tab {
  position: fixed; right: 0; top: 50%; transform: translateY(-50%); z-index: 2147483000;
  writing-mode: vertical-rl; background: #26BBFF; color: #101014; border: 0; cursor: pointer;
  font-size: 13px; font-weight: 700; letter-spacing: .06em; padding: 14px 8px; border-radius: 8px 0 0 8px;
  box-shadow: 0 6px 20px rgba(0,0,0,.35);
}
.tab:hover { background: #69D0FF; }
.tab:focus-visible, button:focus-visible, input:focus-visible, textarea:focus-visible { outline: 2px solid #69D0FF; outline-offset: 2px; }
.panel {
  position: fixed; right: 0; top: 0; bottom: 0; width: min(380px, 100vw); z-index: 2147483001;
  background: #18181C; color: #ECECF1; border-left: 1px solid #343437; box-shadow: -12px 0 40px rgba(0,0,0,.45);
  display: flex; flex-direction: column; gap: 14px; padding: 18px 18px 16px; overflow-y: auto;
  font-size: 14px; line-height: 1.45;
}
.panel[hidden], .tab[hidden] { display: none; }
.head { display: flex; align-items: center; justify-content: space-between; }
h2 { margin: 0; font-size: 16px; font-weight: 800; }
.close { background: none; border: 0; color: #A3A3AE; font-size: 22px; cursor: pointer; line-height: 1; padding: 2px 6px; }
label { display: grid; gap: 6px; font-size: 12px; color: #A3A3AE; text-transform: uppercase; letter-spacing: .06em; }
input[type=text], textarea {
  width: 100%; background: #101014; color: #ECECF1; border: 1px solid #343437; border-radius: 8px;
  padding: 9px 10px; font-size: 14px; text-transform: none; letter-spacing: 0;
}
textarea { min-height: 130px; resize: vertical; }
.row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.btn { border: 1px solid #343437; background: #202024; color: #ECECF1; border-radius: 999px; padding: 8px 14px; font-size: 13px; cursor: pointer; }
.btn:hover { border-color: #69D0FF; }
.btn.primary { background: #26BBFF; color: #101014; border-color: #26BBFF; font-weight: 700; }
.btn[disabled] { opacity: .5; cursor: default; }
.target[hidden] { display: none; }
.target { background: #202024; border: 1px solid #343437; border-radius: 8px; padding: 8px 10px; font-size: 12px; color: #C9C9D1; display: flex; gap: 8px; align-items: flex-start; }
.target code { color: #69D0FF; word-break: break-all; }
.target button { margin-left: auto; background: none; border: 0; color: #A3A3AE; cursor: pointer; font-size: 16px; }
.check { display: flex; gap: 8px; align-items: flex-start; text-transform: none; letter-spacing: 0; font-size: 13px; color: #ECECF1; }
.check input { margin-top: 3px; }
.hint { font-size: 12px; color: #A3A3AE; margin: 0; }
.status { font-size: 13px; min-height: 1.4em; margin: 0; }
.status.ok { color: #4FD18B; }
.status.err { color: #F25A5A; }
.ctx { font-size: 12px; color: #A3A3AE; border-top: 1px solid #343437; padding-top: 10px; }
.ctx summary { cursor: pointer; }
.ctx ul { padding-left: 16px; margin: 6px 0 0; word-break: break-all; }
a { color: #69D0FF; }
@media print { .tab, .panel { display: none !important; } }
`;

function mount() {
  if (document.querySelector('[data-forge-feedback]')) return;
  const host = document.createElement('div');
  host.setAttribute('data-forge-feedback', '');
  document.body.append(host);
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = CSS_TEXT;
  root.append(style);

  const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (v === true) node.setAttribute(k, '');
      else if (v !== false && v != null) node.setAttribute(k, v);
    }
    node.append(...children.filter(Boolean));
    return node;
  };

  let target = null;

  const tab = el('button', { class: 'tab', type: 'button', 'aria-expanded': 'false', text: 'Feedback', onclick: () => open() });
  const name = el('input', { type: 'text', maxlength: '60', placeholder: 'e.g. Ed or Flavio', autocomplete: 'name' });
  name.value = storage.get(NAME_KEY) || '';
  /* Remembered as it is typed (2026-12-08): saving only when a note sent meant a name typed before a failed send, or
   * before moving to another page, had to be typed again. The review page reads the same key. */
  name.addEventListener('input', () => storage.set(NAME_KEY, name.value.trim()));
  const text = el('textarea', { maxlength: '4000', placeholder: 'What should change? Be as specific as you like: "make this image warmer", "this question needs a second option"…' });
  const targetBox = el('div', { class: 'target', hidden: true });
  const forReview = el('input', { type: 'checkbox' });
  forReview.checked = storage.get(REVIEW_KEY) !== 'false';
  forReview.addEventListener('change', () => storage.set(REVIEW_KEY, String(forReview.checked)));
  const send = el('button', { class: 'btn primary', type: 'button', text: 'Send', onclick: () => submit() });
  const status = el('p', { class: 'status', role: 'status' });
  const ctxList = el('ul');
  const ctx = el('details', { class: 'ctx' }, el('summary', { text: 'What gets recorded with your note' }), ctxList);

  const panel = el(
    'section',
    { class: 'panel', role: 'dialog', 'aria-label': 'Send feedback', hidden: true },
    el('div', { class: 'head' }, el('h2', { text: 'Feedback on this page' }), el('button', { class: 'close', type: 'button', 'aria-label': 'Close', text: '×', onclick: () => close() })),
    el('label', {}, 'Your name', name),
    el('label', {}, 'What would you like changed?', text),
    el('div', { class: 'row' }, el('button', { class: 'btn', type: 'button', text: 'Point at something', onclick: () => pick() })),
    targetBox,
    el('label', { class: 'check' }, forReview, el('span', {}, el('b', { text: 'For review' }), document.createTextNode(' - a designer checks it before it goes on the to-do list. Untick to send it straight to the list.'))),
    el('div', { class: 'row' }, send, el('a', { href: '/feedback.html', target: '_blank', rel: 'noopener', text: 'Review page' })),
    status,
    ctx
  );
  root.append(tab, panel);

  function renderContext() {
    const page = pageContext();
    const images = imagesOnPage();
    ctxList.replaceChildren(
      el('li', { text: `Page: ${page.path}` }),
      page.screen ? el('li', { text: `Screen: ${page.screen}` }) : null,
      page.heading ? el('li', { text: `Heading: ${page.heading}` }) : null,
      el('li', { text: `Window: ${page.viewport}` }),
      el('li', { text: `${images.length} image${images.length === 1 ? '' : 's'} on the page, by file name` })
    );
  }

  function renderTarget() {
    targetBox.hidden = !target;
    if (!target) return;
    const what = target.image && target.image.src ? new URL(target.image.src).pathname : target.selector;
    targetBox.replaceChildren(
      el('span', {}, document.createTextNode('Pointing at: '), el('code', { text: what }), target.text ? document.createTextNode(` "${target.text.slice(0, 80)}"`) : null),
      el('button', { type: 'button', 'aria-label': 'Stop pointing at it', text: '×', onclick: () => { target = null; renderTarget(); } })
    );
  }

  function open() {
    panel.hidden = false;
    tab.hidden = true;
    tab.setAttribute('aria-expanded', 'true');
    renderContext();
    (name.value ? text : name).focus();
  }
  function close() {
    panel.hidden = true;
    tab.hidden = false;
    tab.setAttribute('aria-expanded', 'false');
    tab.focus();
  }
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  /* ---- "Point at something": the next click on the page picks an element instead of using it ---- */
  function pick() {
    panel.hidden = true;
    const outline = document.createElement('div');
    outline.style.cssText = 'position:fixed;pointer-events:none;z-index:2147482999;border:2px solid #26BBFF;background:rgba(38,187,255,.12);border-radius:4px;transition:all .05s;';
    const banner = document.createElement('div');
    banner.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483002;background:#101014;color:#ECECF1;border:1px solid #26BBFF;border-radius:999px;padding:8px 16px;font:600 13px system-ui,sans-serif;';
    banner.textContent = 'Click the thing your note is about. Esc to cancel.';
    document.body.append(outline, banner);
    const move = (e) => {
      const t = e.target;
      if (!t || t === document.body || host.contains(t)) return;
      const r = t.getBoundingClientRect();
      Object.assign(outline.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    };
    const done = (picked) => {
      document.removeEventListener('mousemove', move, true);
      document.removeEventListener('click', click, true);
      document.removeEventListener('keydown', key, true);
      outline.remove();
      banner.remove();
      if (picked) {
        target = describeTarget(picked);
        renderTarget();
      }
      open();
    };
    const click = (e) => {
      if (host.contains(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      done(e.target);
    };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); done(null); } };
    document.addEventListener('mousemove', move, true);
    document.addEventListener('click', click, true);
    document.addEventListener('keydown', key, true);
  }

  async function submit() {
    const author = name.value.trim();
    if (!author) { setStatus('Add your name first, so the team knows who asked.', 'err'); name.focus(); return; }
    if (text.value.trim().length < 3) { setStatus('Say what you would like changed.', 'err'); text.focus(); return; }
    storage.set(NAME_KEY, author);
    storage.set(REVIEW_KEY, String(forReview.checked));
    send.disabled = true;
    setStatus('Sending…');
    try {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ author, text: text.value, forReview: forReview.checked, page: pageContext(), target, images: imagesOnPage() })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      text.value = '';
      target = null;
      renderTarget();
      setStatus(`Logged as ${data.item.id}${data.item.status === 'review' ? ', for review' : ', on the to-do list'}. Thanks!`, 'ok');
    } catch (error) {
      setStatus(`That did not send: ${error.message}. Your note is still here; try again.`, 'err');
    } finally {
      send.disabled = false;
    }
  }
  function setStatus(message, kind = '') {
    status.textContent = message;
    status.className = `status ${kind}`;
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
}
