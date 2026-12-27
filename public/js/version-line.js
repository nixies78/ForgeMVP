/**
 * version-line.js - when Forge last changed, on every page (the server adds this script: server/version.mjs).
 *
 *  1. A small line in the footer: "Updated 27 Dec, 21:24", or "Local copy" with the time of the last file change.
 *     Clicking it opens What's new (data/whats-new.json).
 *  2. "A new version is ready. Refresh" when the live site is updated while a page is open. It never reloads by itself.
 *  3. Words typed but not yet saved are put back after any refresh of the same page. They are kept in this tab only
 *     and removed as soon as they are back.
 */
const tag = document.querySelector('script[data-forge-version]');
const mine = tag ? tag.dataset.forgeVersion : '';
const local = Boolean(tag && 'local' in tag.dataset);
const CHECK_MS = 60_000;

/** "27 Dec, 21:24" in the reader's own time. */
export const shortTime = (iso, timeZone) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(new Date(iso));
const shortDay = (day) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(day));

/** Only a later build counts: during a release the old and new versions both answer for a short while. */
export const isNewer = (theirs, ours) => Date.parse(theirs) > Date.parse(ours);

const CSS_TEXT = `
:host { all: initial; }
* { box-sizing: border-box; font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif; }
.line { display: inline-flex; align-items: center; gap: 8px; margin: 0; padding: 4px 0; border: 0; background: none; color: #B9B9C3; font-size: 13px; line-height: 20px; cursor: pointer; white-space: nowrap; }
.line u { text-underline-offset: 3px; }
.line:hover { color: #FFFFFF; }
.line.floating { position: fixed; left: 10px; bottom: 10px; z-index: 2147482000; padding: 4px 10px; border-radius: 999px; background: #18181C; border: 1px solid #4A4A50; font-size: 12px; }
.local { background: #FFC53D; color: #101014; border-radius: 4px; padding: 0 7px; font-weight: 700; }
button:focus-visible, a:focus-visible { outline: 2px solid #69D0FF; outline-offset: 2px; }
dialog { color-scheme: dark; width: min(560px, calc(100vw - 32px)); max-height: min(720px, calc(100vh - 48px)); padding: 0; border: 1px solid #4A4A50; border-radius: 12px; background: #18181C; color: #ECECF1; }
dialog::backdrop { background: rgba(0, 0, 0, .6); }
.head { position: sticky; top: 0; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px; background: #18181C; border-bottom: 1px solid #343437; }
h2 { margin: 0; font-size: 18px; }
.close { width: 36px; height: 36px; border: 0; background: none; color: #ECECF1; font-size: 22px; line-height: 1; cursor: pointer; }
.body { padding: 4px 20px 20px; font-size: 14px; line-height: 1.5; }
.when { margin: 12px 0 0; color: #B9B9C3; }
ul { list-style: none; margin: 0; padding: 0; }
li { padding: 14px 0; border-bottom: 1px solid #343437; }
li:last-child { border-bottom: 0; }
li b { display: block; font-size: 15px; }
li small { display: block; color: #B9B9C3; font-size: 13px; }
a { color: #69D0FF; }
.notice { position: fixed; top: 76px; left: 50%; transform: translateX(-50%); z-index: 2147482500; display: flex; align-items: center; gap: 12px; max-width: calc(100vw - 24px); padding: 8px 8px 8px 16px; border-radius: 999px; background: #18181C; color: #ECECF1; border: 1px solid #26BBFF; box-shadow: 0 8px 28px rgba(0, 0, 0, .5); font-size: 14px; }
.notice .go { border: 0; border-radius: 999px; background: #26BBFF; color: #101014; font-size: 14px; font-weight: 700; padding: 6px 14px; cursor: pointer; }
.notice .close { width: 30px; height: 30px; font-size: 18px; }
@media print { .line, .notice { display: none; } }
`;

function el(name, props = {}, ...children) {
  const node = document.createElement(name);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

/** A place of our own in the page: no page style reaches in and none leaks out. */
function shadow(parent) {
  const host = el('div', { 'data-forge-version-line': '' });
  host.style.cssText = 'display:inline-block;margin:0 8px;';
  parent.append(host);
  const root = host.attachShadow({ mode: 'open' });
  root.append(el('style', { text: CSS_TEXT }));
  return root;
}

async function openWhatsNew(root) {
  let dialog = root.querySelector('dialog');
  if (!dialog) {
    const body = el('div', { class: 'body' });
    dialog = el('dialog', { 'aria-labelledby': 'title' },
      el('div', { class: 'head' }, el('h2', { id: 'title', text: 'What\'s new' }), el('button', { class: 'close', type: 'button', 'aria-label': 'Close', text: '×', onclick: () => dialog.close() })),
      body);
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    root.append(dialog);
    const when = el('p', { class: 'when', text: local ? `Local copy on this computer. A file last changed ${shortTime(mine)}.` : `This version went up ${shortTime(mine)}.` });
    body.append(when);
    try {
      const { changes } = await (await fetch('/data/whats-new.json')).json();
      body.append(el('ul', {}, ...changes.map((c) => el('li', {},
        el('small', { text: shortDay(c.date) }), el('b', { text: c.title }), document.createTextNode(`${c.text} `),
        el('small', {}, 'Where to look: ', c.link ? el('a', { href: c.link, text: c.where }) : c.where)))));
    } catch {
      body.append(el('p', { text: 'The list could not be loaded. Close this and try again.' }));
      dialog.addEventListener('close', () => dialog.remove(), { once: true });
    }
  }
  if (!dialog.open && dialog.isConnected) dialog.showModal();
}

function showLine() {
  const footer = document.querySelector('.sh-footer-inner') || [...document.querySelectorAll('footer')].pop();
  const root = shadow(footer || document.body);
  const line = el('button', { class: footer ? 'line' : 'line floating', type: 'button', 'aria-haspopup': 'dialog', title: `${new Date(mine).toLocaleString()} - see what's new`, onclick: () => openWhatsNew(root) });
  if (local) line.append(el('span', { class: 'local', text: 'Local copy' }), el('u', { text: `Changed ${shortTime(mine)}` }));
  else line.append(el('u', { text: `Updated ${shortTime(mine)}` }));
  if (footer) line.style.color = getComputedStyle(footer).color; // the footers differ: some are light
  root.append(line);
}

/* ---- a newer version while the page is open (the local copy refreshes itself, so it never needs this) ---- */
function watchForNewer() {
  let told = mine;
  let root = null;
  let last = Date.now();
  async function check() {
    if (document.hidden) return;
    last = Date.now();
    try {
      const res = await fetch('/api/version', { cache: 'no-store' });
      if (!res.ok) return;
      const { time } = await res.json();
      if (!isNewer(time, told)) return;
      told = time;
      root = root || shadow(document.body);
      root.querySelector('.notice')?.remove();
      const box = el('div', { class: 'notice', role: 'status' }, el('span', { text: 'A new version is ready.' }),
        el('button', { class: 'go', type: 'button', text: 'Refresh', onclick: () => location.reload() }),
        el('button', { class: 'close', type: 'button', 'aria-label': 'Not now', text: '×', onclick: () => box.remove() }));
      root.append(box);
    } catch { /* offline, or between versions: ask again later */ }
  }
  setInterval(check, CHECK_MS);
  document.addEventListener('visibilitychange', () => { if (Date.now() - last > 5000) check(); });
}

/* ---- words typed but not saved, kept over a refresh ---- */
const KEEP = 'forge.typed';
const TEXT_FIELD = 'textarea, input[type=text], input[type=search], input[type=url], input[type=number], input:not([type])';
const nameOf = (f) => f.id || f.name || f.getAttribute('aria-label') || f.placeholder || '';

/** Every text field, including those in the Feedback pop-out. */
const fields = () => [document, ...[...document.querySelectorAll('[data-forge-feedback]')].map((h) => h.shadowRoot)].filter(Boolean).flatMap((r) => [...r.querySelectorAll(TEXT_FIELD)]);
/** The fields that share a name, so the second "Name" box is told from the first. */
const alike = (f) => fields().filter((x) => x.tagName === f.tagName && nameOf(x) === nameOf(f));

function keepTyping() {
  const typed = new Set();
  const place = () => location.pathname + location.search + location.hash;
  let back = [];
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEEP) || 'null');
    sessionStorage.removeItem(KEEP);
    if (kept && kept.place === place() && performance.getEntriesByType('navigation')[0]?.type === 'reload') back = kept.items;
  } catch { /* storage is off: nothing to put back */ }

  const restore = () => {
    back = back.filter((item) => {
      const field = fields().filter((f) => f.tagName === item.tag && nameOf(f) === item.name)[item.n];
      if (!field) return true;
      if (typed.has(field)) return false;
      field.value = item.value;
      typed.add(field);
      field.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      if (item.focus) field.focus();
      return false;
    });
  };
  if (back.length) {
    restore();
    /* The guide draws its question after its data arrives, so a field can appear a little later. */
    const until = Date.now() + 15_000;
    const timer = setInterval(() => { restore(); if (!back.length || Date.now() > until) clearInterval(timer); }, 200);
  }

  document.addEventListener('input', (e) => { const f = e.composedPath()[0]; if (f.matches?.(TEXT_FIELD) && f.autocomplete !== 'one-time-code') typed.add(f); }, true);
  addEventListener('pagehide', () => {
    const items = [...typed].filter((f) => f.isConnected && f.value).map((f) => ({ tag: f.tagName, name: nameOf(f), n: alike(f).indexOf(f), value: f.value, focus: f.getRootNode().activeElement === f }));
    try { if (items.length || back.length) sessionStorage.setItem(KEEP, JSON.stringify({ place: place(), items: [...items, ...back] })); } catch { /* storage is off or full */ }
  });
}

if (mine) {
  keepTyping();
  /* A page shown inside another page (the mock-up previews) leaves the line to the page around it. */
  if (window.top === window) {
    showLine();
    if (!local) watchForNewer();
  }
}
