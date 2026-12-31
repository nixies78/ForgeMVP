/**
 * feedback-review.js - the review page (feedback.html) for the team's feedback list (server/feedback.mjs).
 *
 * The designer's step between "someone said something" and "Claude fixes it": read what was asked, look
 * at the page it was about (a live preview with the element that was pointed at outlined), rewrite it as
 * a clear instruction, then approve it onto the to-do list or reject it. The to-do list is what Claude
 * works through (`node tools/feedback.mjs todo`), and items Claude has fixed show here with what was done.
 *
 * Every change needs the team code, which is entered once and kept in this browser. All text is set with
 * textContent: notes come from anyone, so nothing in them is ever treated as markup.
 */

const API = 'api/feedback';
const NAME_KEY = 'forge.feedback.name';
const CODE_KEY = 'forge.feedback.code';
const STATUS_LABEL = { review: 'For review', todo: 'To do', fixed: 'Fixed', rejected: 'Rejected' };

const $ = (id) => document.getElementById(id);
const store = {
  get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* fine */ } }
};
const el = (tag, props = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, '');
    else if (v !== false && v != null) node.setAttribute(k, v);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false).map((c) => (typeof c === 'string' ? document.createTextNode(c) : c)));
  return node;
};

let state = { items: [], counts: {}, filter: 'review' };

$('who').value = store.get(NAME_KEY);
$('code').value = store.get(CODE_KEY);
/* The name is remembered as it is typed (2026-12-08), the same key the pop-out on every page uses, so a name given on
 * either is already there on the other. The team code is still kept only when "Open" is pressed. */
$('who').addEventListener('input', () => store.set(NAME_KEY, $('who').value.trim()));
$('auth').addEventListener('submit', (e) => {
  e.preventDefault();
  store.set(NAME_KEY, $('who').value.trim());
  store.set(CODE_KEY, $('code').value.trim());
  load();
});

async function call(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', 'X-Forge-Team-Code': store.get(CODE_KEY) }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function say(message, bad = false) {
  $('status').replaceChildren(message ? el('div', { class: `notice${bad ? ' bad' : ''}`, text: message }) : '');
}

async function load() {
  if (!store.get(CODE_KEY)) {
    say('Enter the team code to see the list.');
    return;
  }
  try {
    const data = await call('');
    state.items = data.items;
    state.counts = data.counts;
    say('');
    render();
  } catch (error) {
    say(`Could not load the list: ${error.message}`, true);
  }
}

function render() {
  $('tabs').replaceChildren(
    ...Object.entries(STATUS_LABEL).map(([status, label]) =>
      el('button', { type: 'button', 'aria-pressed': String(state.filter === status), onclick: () => { state.filter = status; render(); } }, `${label} (${state.counts[status] || 0})`)
    )
  );
  const items = state.items
    .filter((x) => x.status === state.filter)
    .sort((a, b) => (state.filter === 'fixed' || state.filter === 'rejected' ? b.createdAt.localeCompare(a.createdAt) : a.createdAt.localeCompare(b.createdAt)));
  $('list').replaceChildren(...(items.length ? items.map(card) : [el('p', { class: 'empty', text: `Nothing ${STATUS_LABEL[state.filter].toLowerCase()} right now.` })]));
}

const fmt = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

function card(item) {
  const instruction = el('textarea', { 'aria-label': 'What should actually be done', placeholder: 'Rewrite it as a clear instruction for whoever fixes it (optional - the original note is used if this is empty).' }, item.instruction || '');
  const note = el('input', { type: 'text', maxlength: '2000', placeholder: item.status === 'todo' ? 'What was done (for "Mark fixed")' : 'A note (needed to reject)', style: 'flex:1;min-width:14rem' });
  const preview = el('div');
  const targetSrc = item.target && item.target.image && item.target.image.src;

  const act = async (action, extra = {}) => {
    const by = store.get(NAME_KEY);
    if (!by) return say('Add your name at the top first, so the history says who did it.', true);
    if (action === 'reject' && !note.value.trim()) return say('Say why it is rejected, in the note box.', true);
    try {
      await call(`/${item.id}`, { method: 'POST', body: JSON.stringify({ action, by, instruction: instruction.value, note: note.value, ...extra }) });
      say(`${item.id}: ${action === 'approve' ? 'approved onto the to-do list' : action === 'reject' ? 'rejected' : action === 'fix' ? 'marked fixed' : action === 'reopen' ? 'reopened' : 'saved'}.`);
      await load();
    } catch (error) {
      say(`${item.id}: ${error.message}`, true);
    }
  };

  const buttons = {
    review: [
      el('button', { class: 'primary', type: 'button', onclick: () => act('approve') }, 'Approve to to-do list'),
      el('button', { type: 'button', onclick: () => act('edit') }, 'Save the rewrite'),
      el('button', { class: 'danger', type: 'button', onclick: () => act('reject') }, 'Reject')
    ],
    todo: [
      el('button', { type: 'button', onclick: () => act('edit') }, 'Save the rewrite'),
      el('button', { class: 'primary', type: 'button', onclick: () => act('fix') }, 'Mark fixed')
    ],
    fixed: [el('button', { type: 'button', onclick: () => act('reopen') }, 'Reopen')],
    rejected: [el('button', { type: 'button', onclick: () => act('reopen') }, 'Reopen onto the to-do list')]
  }[item.status];

  return el(
    'article',
    { class: 'item' },
    el('div', { class: 'item-head' },
      el('b', { text: item.id }),
      el('span', { class: `chip ${item.status}`, text: STATUS_LABEL[item.status] }),
      el('span', { class: 'meta', text: `${item.author} · ${fmt(item.createdAt)}` })
    ),
    el('div', { class: 'asked', text: item.text }),
    el('div', { class: 'ctx' },
      el('span', {}, 'Page: ', el('a', { href: pageAddress(item.page.path), target: '_blank', rel: 'noopener', text: item.page.path })),
      item.page.screen ? el('span', {}, 'Screen: ', el('code', { text: item.page.screen })) : null,
      item.page.heading ? el('span', { text: `Heading: "${item.page.heading}"` }) : null,
      item.page.viewport ? el('span', { text: `Window: ${item.page.viewport}` }) : null,
      item.target ? el('span', {}, 'Pointed at: ', el('code', { text: item.target.selector }), item.target.text ? ` "${item.target.text.slice(0, 120)}"` : '') : null
    ),
    item.images && item.images.length
      ? el('div', { class: 'thumbs' }, ...item.images.slice(0, 16).map((img) =>
          el('figure', { class: img.src === targetSrc ? 'is-target' : '' }, el('img', { src: img.src.replace(/^\//, ''), alt: img.alt || '', loading: 'lazy' }), el('figcaption', { text: img.src.split('/').pop().split('?')[0] }))))
      : null,
    item.status === 'fixed' && item.fixed ? el('p', { class: 'meta', text: `Fixed by ${item.fixed.by} on ${fmt(item.fixed.at)}${item.fixed.note ? `: ${item.fixed.note}` : ''}${item.fixed.commit ? ` (${item.fixed.commit})` : ''}` }) : null,
    item.status === 'rejected' && item.rejected ? el('p', { class: 'meta', text: `Rejected by ${item.rejected.by} on ${fmt(item.rejected.at)}: ${item.rejected.note}` }) : null,
    item.status === 'review' || item.status === 'todo'
      ? el('div', {}, el('span', { class: 'fieldlabel', text: 'What should actually be done' }), instruction)
      : item.instruction ? el('div', {}, el('span', { class: 'fieldlabel', text: 'Instruction' }), el('div', { class: 'asked', text: item.instruction })) : null,
    el('div', { class: 'actions' },
      ...buttons,
      item.status === 'review' || item.status === 'todo' ? note : null,
      el('button', { type: 'button', onclick: () => togglePreview(item, preview) }, 'Look at the page')
    ),
    preview,
    el('details', {}, el('summary', { class: 'meta', text: 'History' }), el('ul', { class: 'history' }, ...item.history.map((h) => el('li', { text: `${fmt(h.at)} · ${h.by} · ${h.action}${h.note ? ` - ${h.note}` : ''}` }))))
  );
}

/** The address of a noted page, always inside this site whatever was sent: a "javascript:" address never reaches a link or the preview. */
function pageAddress(path) {
  return `./${String(path || '').replace(/^[\\/]+/, '')}`;
}

/** A live preview of the page the note is about, scrolled to and outlining the element pointed at. */
function togglePreview(item, holder) {
  if (holder.firstChild) {
    holder.replaceChildren();
    return;
  }
  const frame = el('iframe', { class: 'preview', src: pageAddress(item.page.path), title: `Preview of ${item.page.path}` });
  frame.addEventListener('load', () => {
    if (!item.target || !item.target.selector) return;
    /* The app keeps some state in the session, so a screen deep in the flow may not reproduce from the
     * address alone: when the element is not there, the preview simply shows the page. */
    setTimeout(() => {
      try {
        const node = frame.contentDocument.querySelector(item.target.selector);
        if (node) {
          node.style.outline = '3px solid #26BBFF';
          node.style.outlineOffset = '3px';
          node.scrollIntoView({ block: 'center' });
        }
      } catch {
        /* a page that cannot be reached into is still shown */
      }
    }, 800);
  });
  holder.replaceChildren(frame);
}

load();
