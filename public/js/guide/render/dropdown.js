/**
 * A dropdown the app draws itself, because the browser's cannot be styled.
 *
 * The owner, on the two fields the sign-off keeps: "the dropdown itself also looks ugly in that grey and default
 * blue mouse hover on the item", and then, having found the component in the library: "I found the dropdown in
 * screenshot in the dev pages, so I want to replicate that in terms of looks -- corner radiuses, padding (gap
 * between hovered item and dropdown panel), padding of the dropdown when closed (distance of the icon from the
 * right), mouse hover color".
 *
 * A native <select> hands its open list to the operating system, and the list arrives with its own grey sheet,
 * its own system-blue highlight and its own row heights, none of which a page may touch. So the field is a
 * button and the list is a listbox this app paints, to the shape of the library's own dropdown - the product
 * selector on the Epic dev pages:
 *
 *   - the sheet is a panel with a 12px corner and the rows inset from its edge by the gap the owner pointed at;
 *   - a row is 40px, the height the library calls its standard;
 *   - the row under the pointer or the arrow keys lightens by the library's own hover fill, the value published
 *     as "Hover fill for nav rows and dropdown items" - a lightening, not a repaint, which leaves the accent
 *     free to mean "chosen": that row keeps the accent and carries a tick, so "this one" is never read as "the
 *     pointer is here";
 *   - the chevron points down while the list is shut and up while it is open, as the library's does, and sits
 *     inside the field's own 16px of padding rather than against the border.
 *
 * It also settles the owner's third complaint. Clicking the field draws no ring at all, because a button
 * clicked with a pointer is not :focus-visible - a native select opens its list on click and is, so the ring
 * appeared on every glance at the field ("as soon as i click the dropdown, the outline appears").
 *
 * Every value above is a token (--fn-dropdown-* in tokens.css) rather than a number written here, so the widget
 * can be restyled for another flavour without being rewritten.
 *
 * Focus never leaves the button: the row under it is named by aria-activedescendant. A listbox that moved focus
 * into itself would be holding it there the moment the screen re-rendered around it.
 */
import { h, icon } from '../dom.js';

let seq = 0;

/**
 * Where a step lands, wrapping at both ends. The one piece of a list's behaviour that is arithmetic rather than
 * DOM, kept out here so a test can hold it still.
 */
export function stepped(from, delta, count) {
  if (count <= 0) return -1;
  return (((from + delta) % count) + count) % count;
}

/** The next row whose label starts with a typed letter, searching on from `from` and then wrapping. -1 if none. */
export function nextMatch(labels, letter, from) {
  const wanted = String(letter).toLowerCase();
  const starts = (label) => String(label).toLowerCase().startsWith(wanted);
  for (let i = from + 1; i < labels.length; i += 1) if (starts(labels[i])) return i;
  for (let i = 0; i <= from && i < labels.length; i += 1) if (starts(labels[i])) return i;
  return -1;
}

/**
 * One dropdown. `options` are {value, label} pairs and the first is normally the empty "Not given"; `value` is
 * the current one; `onChange` is handed the new value and only ever fires on a real change, as a <select>'s
 * does.
 */
export function dropdown({ value, options, ariaLabel, onChange }) {
  const items = options.map((o) => ({ value: o.value, label: o.label }));
  const id = `g-dd-${(seq += 1)}`;
  let chosen = Math.max(0, items.findIndex((o) => o.value === value));
  let active = chosen;
  let open = false;
  let sheet = null;
  let rows = [];

  const valueEl = h('span', { class: 'g-dropdown-value' }, items[chosen] ? items[chosen].label : '');
  const trigger = h(
    'button',
    {
      type: 'button',
      class: 'g-input g-dropdown-trigger',
      'aria-label': ariaLabel,
      role: 'combobox',
      'aria-haspopup': 'listbox',
      'aria-controls': `${id}-list`,
      'aria-expanded': 'false',
      on: { click: toggle, keydown: onKey }
    },
    valueEl,
    h('span', { class: 'g-dropdown-chevron', 'aria-hidden': 'true' }, icon('chevronDown', 18))
  );
  const root = h('div', { class: 'g-dropdown' }, trigger);

  function rowFor(item, index) {
    const cells = [h('span', { class: 'g-dropdown-item-label' }, item.label)];
    if (index === chosen) cells.push(h('span', { class: 'g-dropdown-check', 'aria-hidden': 'true' }, icon('check', 14)));
    return h(
      'div',
      {
        id: `${id}-opt-${index}`,
        class: `g-dropdown-item${index === chosen ? ' is-chosen' : ''}${index === active ? ' is-active' : ''}`,
        role: 'option',
        'aria-selected': index === chosen ? 'true' : 'false',
        on: { pointerenter: () => setActive(index), click: () => choose(index) }
      },
      ...cells
    );
  }

  function toggle() {
    if (open) close(false);
    else openSheet(chosen);
  }

  function openSheet(start) {
    if (open) return;
    open = true;
    active = Math.max(0, Math.min(start, items.length - 1));
    sheet = h(
      'div',
      {
        id: `${id}-list`,
        class: 'g-dropdown-sheet',
        role: 'listbox',
        'aria-label': ariaLabel,
        /* A pointer going down inside the list must not take focus off the button that owns the list. */
        on: { pointerdown: (e) => e.preventDefault() }
      },
      ...items.map(rowFor)
    );
    root.appendChild(sheet);
    rows = [...sheet.querySelectorAll('.g-dropdown-item')];
    document.addEventListener('pointerdown', onOutside, true);
    place();
    paint();
  }

  /* A field near the foot of the window opens its list upward rather than off the screen. */
  function place() {
    root.classList.remove('is-above');
    const box = trigger.getBoundingClientRect();
    const height = sheet.offsetHeight;
    if (window.innerHeight - box.bottom < height + 12 && box.top > height + 12) root.classList.add('is-above');
  }

  function close(refocus) {
    if (!open) return;
    open = false;
    document.removeEventListener('pointerdown', onOutside, true);
    if (sheet && sheet.parentNode === root) root.removeChild(sheet);
    sheet = null;
    rows = [];
    paint();
    if (refocus) trigger.focus();
  }

  function onOutside(e) {
    if (!root.contains(e.target)) close(false);
  }

  function setActive(index) {
    if (index < 0 || index >= items.length || index === active) return;
    active = index;
    rows.forEach((row, i) => row.classList.toggle('is-active', i === index));
    if (open) trigger.setAttribute('aria-activedescendant', `${id}-opt-${index}`);
    /* `nearest` keeps the scrolling inside the list: the sheet is the nearest scrollable ancestor of its rows,
     * so a row arriving from below scrolls the list and not the page the reader is standing on. */
    if (rows[index]) rows[index].scrollIntoView({ block: 'nearest' });
  }

  function choose(index) {
    const item = items[index];
    if (!item) return;
    const changed = item.value !== value;
    chosen = index;
    valueEl.textContent = item.label;
    close(true);
    if (changed) onChange(item.value);
  }

  function paint() {
    root.classList.toggle('is-open', open);
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) trigger.setAttribute('aria-activedescendant', `${id}-opt-${active}`);
    else trigger.removeAttribute('aria-activedescendant');
  }

  function onKey(e) {
    const key = e.key;
    if (!open) {
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
        e.preventDefault();
        openSheet(key === 'ArrowUp' ? items.length - 1 : chosen);
      }
      return;
    }
    if (key === 'ArrowDown') { e.preventDefault(); setActive(stepped(active, 1, items.length)); return; }
    if (key === 'ArrowUp') { e.preventDefault(); setActive(stepped(active, -1, items.length)); return; }
    if (key === 'Home') { e.preventDefault(); setActive(0); return; }
    if (key === 'End') { e.preventDefault(); setActive(items.length - 1); return; }
    if (key === 'Enter' || key === ' ') { e.preventDefault(); choose(active); return; }
    if (key === 'Escape') { e.preventDefault(); close(true); return; }
    if (key === 'Tab') { close(false); return; }
    if (key && key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const at = nextMatch(items.map((o) => o.label), key, active);
      if (at >= 0) setActive(at);
    }
  }

  paint();
  return root;
}
