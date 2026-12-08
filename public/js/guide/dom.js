/**
 * Safe DOM construction — the only way this app is allowed to build markup.
 *
 * v1 built every screen by assigning a template literal to `innerHTML`, which meant user-supplied
 * game names and JSON strings (which intentionally contain `<b>` markup) went straight into the
 * document, and into `onclick="..."` attributes. A game name containing a quote broke the handler.
 *
 * So this module never produces a string of markup. `h()` builds real nodes and treats every string it
 * is given as text, and `richText()` is the one place allowed to interpret markup — and only a
 * two-tag subset of it, with everything else escaping to literal text.
 */

/** Create an element. Children may be nodes, strings (added as text) or arrays thereof. */
export function h(tag, props = null, ...children) {
  const el = document.createElement(tag);
  applyProps(el, props);
  append(el, children);
  return el;
}

/** Create an SVG element. Same contract as h(), for namespaced tags. */
export function svg(tag, props = null, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'text') el.textContent = String(value);
      else el.setAttribute(key, String(value));
    }
  }
  append(el, children);
  return el;
}

function applyProps(el, props) {
  if (!props) return;
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;

    if (key === 'class') el.className = String(value);
    else if (key === 'text') el.textContent = String(value);
    // Event handlers are attached as listeners. Never as attribute strings.
    else if (key === 'on') for (const [type, fn] of Object.entries(value)) el.addEventListener(type, fn);
    else if (key === 'dataset') for (const [k, v] of Object.entries(value)) el.dataset[k] = String(v);
    else if (key === 'value' && 'value' in el) el.value = String(value);
    else if (value === true) el.setAttribute(key, '');
    else el.setAttribute(key, String(value));
  }
}

function append(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

/** A document fragment from a list of nodes, for callers that want to build up children. */
export function frag(...children) {
  const f = document.createDocumentFragment();
  append(f, children);
  return f;
}

/** Replace every child of `parent` with `children`. */
export function fill(parent, ...children) {
  parent.replaceChildren();
  append(parent, children);
  return parent;
}

/**
 * Render a string that may contain limited inline markup.
 *
 * The reference data contains deliberate `<b>` and `<i>` runs ("<b>Fortnite's own library</b> —
 * every standard gallery…"). Everything else about those strings is untrusted, so this parses a
 * two-tag subset and emits text nodes for the rest: an unknown tag, a stray `<`, an attribute, a
 * `<script>` or a quote all end up as visible literal characters rather than markup. There is no
 * HTML parsing anywhere in this app.
 */
export function richText(value) {
  const source = value === null || value === undefined ? '' : String(value);
  const fragment = document.createDocumentFragment();
  const pattern = /<\/?([bi])\s*>/gi;
  let cursor = 0;
  let open = null;
  let match;

  while ((match = pattern.exec(source)) !== null) {
    const before = source.slice(cursor, match.index);
    push(before);
    const closing = match[0].startsWith('</');
    const tag = match[1].toLowerCase();
    if (closing) {
      if (open && open.tagName.toLowerCase() === tag) open = open.parentNode === fragment ? null : open.parentNode;
      else push(match[0]); // a stray closing tag is shown as written
    } else if (open) {
      push(match[0]); // nested bold inside bold is not a thing; show it literally
    } else {
      open = document.createElement(tag);
      fragment.append(open);
    }
    cursor = match.index + match[0].length;
  }
  push(source.slice(cursor));

  return fragment;

  function push(str) {
    if (!str) return;
    (open || fragment).append(document.createTextNode(str));
  }
}

/** An inline SVG icon, built as nodes. Icons are decoration; labels carry the meaning. */
export function icon(name, size = 16) {
  const paths = {
    arrow: 'M5 12h14M13 6l6 6-6 6',
    arrowLeft: 'M19 12H5M11 18l-6-6 6-6',
    check: 'M4 12.5l5 5L20 6.5',
    chevron: 'M9 6l6 6-6 6',
    /* The same chevron turned a quarter turn, because a list opens downward: the library's own dropdown shows
     * one pointing down while it is shut and up while it is open, and the widget rotates this one to get there. */
    chevronDown: 'M6 9l6 6 6-6',
    close: 'M6 6l12 12M18 6L6 18',
    /* A spanner: the sign on a game type that is under maintenance (screens/gametype.js). */
    wrench: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
    play: 'M8 5.5v13l11-6.5z',
    /* Two crossing arrows: "Show me others" on the name screen. */
    shuffle: ['M16 3h5v5', 'M4 20 21 3', 'M21 16v5h-5', 'M15 15l6 6', 'M4 4l5 5'],
    plus: 'M12 5v14M5 12h14',
    /* The floppy disk: the body with its cut corner, the shutter at the top, the label at the foot. */
    save: ['M6 3h8l4 4v14H6z', 'M9 3v5h6V3', 'M9 13h6v6H9'],
    /* A pencil: the saved games' Rename action. Same stroke discipline as the set - 24 viewBox, no fill. */
    pencil: ['M12 20h9', 'M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z'],
    /* A bin: the saved games' Delete action. Outline only, no interior grooves, because at 16px the
     * grooves close up into a smudge. */
    bin: ['M3 6h18', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6', 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'],
    /* A page with its corner turned: the document the two downloads produce, drawn on the same 6-to-18 page
     * the floppy above uses so the two read as one family. The format is deliberately not in the glyph - at
     * 16px the three letters of "PDF" would be four pixels tall - so the control keeps it in its title and the
     * file that arrives is named `.pdf` already. */
    document: ['M6 3h7l5 5v13H6z', 'M13 3v5h5'],
    /* A chain link. It is one shape made of two arcs, and a single `d` cannot hold it without the two
     * overlapping into a blob at the join, which is why an icon here may be several paths. */
    link: [
      'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71',
      'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'
    ],
    /* The box with an arrow leaving it: the mark that says a link opens somewhere else, and the one every
     * browser and documentation site already uses for it. Three paths because the box is open at the
     * corner the arrow leaves through. */
    external: ['M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6', 'M15 3h6v6', 'M10 14 21 3']
  };
  const shape = paths[name] || paths.chevron;
  const drawn = (Array.isArray(shape) ? shape : [shape]).map((d) => svg('path', { d }));
  return svg(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: size,
      height: size,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      focusable: 'false'
    },
    ...drawn
  );
}

/** Pluralise a count for a label: `plural(1, 'device')` → "1 device". */
export function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}
